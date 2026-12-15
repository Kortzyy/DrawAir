"""Trains DrawAir's air-writing model: the letters A to Z and the digits 0 to 9.

Data: EMNIST (Cohen, Afshar, Tapson and van Schaik, 2017), the letters and
digits of NIST Special Database 19, in the copy that TensorFlow Federated
publishes on Google Cloud Storage. That copy also records who wrote each
character, so one writer in ten is held out completely and used only to
measure accuracy: the numbers say how the model does for someone new.

What the script does:
  1. downloads the data once and checks its MD5 checksum,
  2. normalises every character the way the app does (crop to the ink, scale
     the longer side to 20 pixels, centre it in a 28 x 28 frame),
  3. trains a small convolutional network on balanced classes with random
     distortions, so slanted, thick or thin writing is still read,
  4. converts it to TensorFlow Lite with float16 weights and adds the labels
     and input settings MediaPipe's Image Classifier needs,
  5. measures the converted model on the held-out writers and writes the
     numbers to ml/results.json.

Upper and lower case are one class (A and a are both "A"): the app has a case
switch, and many letters look the same in both cases anyway.

Usage, from the repository root:
  pip install -r ml/requirements.txt
  python ml/train.py --data-dir ml/data --out public/models/air_writing.tflite
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import lzma
import os
import shutil
import sqlite3
import time
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

DATA_URL = 'https://storage.googleapis.com/tff-datasets-public/emnist_all.sqlite.lzma'
DATA_MD5 = '9l8fthNNNkO7y6THKCGDRg=='  # base64, as Google Cloud Storage reports it

# The 36 classes, in output order. Lower-case letters are merged into these.
LABELS = list('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ')

# Character normalisation. src/writing/normalize.ts follows the same rules.
FRAME = 28  # model input, pixels
BOX = 20  # the longer side of the character after scaling
INK_THRESHOLD = 0.15  # pixels with less ink than this do not count for the bounding box

SEED = 20261214
HELD_OUT_WRITERS = 0.10
SAMPLES_PER_CLASS_PER_EPOCH = 6000


# --------------------------------------------------------------------------
# Data


def download(data_dir: Path) -> Path:
    """Downloads and unpacks the dataset once. Returns the SQLite file."""
    data_dir.mkdir(parents=True, exist_ok=True)
    packed = data_dir / 'emnist_all.sqlite.lzma'
    database = data_dir / 'emnist_all.sqlite'
    if database.exists():
        return database
    if not packed.exists():
        print(f'Downloading {DATA_URL} (170 MB)…', flush=True)
        partial = packed.with_suffix('.part')
        urllib.request.urlretrieve(DATA_URL, partial)
        partial.rename(packed)
    digest = hashlib.md5()
    with packed.open('rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            digest.update(chunk)
    if base64.b64encode(digest.digest()).decode() != DATA_MD5:
        raise SystemExit(f'{packed} does not match the published checksum. Delete it and run again.')
    print('Unpacking (4.7 GB)…', flush=True)
    with lzma.open(packed) as fin, database.with_suffix('.part').open('wb') as fout:
        shutil.copyfileobj(fin, fout, 1 << 22)
    database.with_suffix('.part').rename(database)
    return database


def to_class(emnist_label: int) -> int:
    """EMNIST "by class" label (0-9 digits, 10-35 A-Z, 36-61 a-z) to DrawAir's 36 classes."""
    return emnist_label if emnist_label < 36 else emnist_label - 26


def normalize(ink: np.ndarray) -> np.ndarray | None:
    """Crops a character to its ink, scales the longer side to BOX and centres it.

    `ink` is a 28 x 28 float array where 1 is full ink. Returns uint8 0-255
    with the strongest ink at 255, or None when there is no ink.
    """
    ys, xs = np.nonzero(ink > INK_THRESHOLD)
    if ys.size == 0:
        return None
    crop = ink[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].astype(np.float32)
    h, w = crop.shape
    scale = BOX / max(h, w)
    nh, nw = max(1, round(h * scale)), max(1, round(w * scale))
    resized = np.asarray(Image.fromarray(crop, mode='F').resize((nw, nh), Image.BILINEAR))
    frame = np.zeros((FRAME, FRAME), np.float32)
    top, left = (FRAME - nh) // 2, (FRAME - nw) // 2
    frame[top : top + nh, left : left + nw] = resized
    peak = frame.max()
    if peak <= 0:
        return None
    return np.clip(frame / peak * 255.0 + 0.5, 0, 255).astype(np.uint8)


def load(database: Path, cache: Path) -> dict[str, np.ndarray]:
    """Reads, normalises and caches every character with its class and writer."""
    if cache.exists():
        with np.load(cache) as data:
            return {k: data[k] for k in data.files}
    import tensorflow as tf

    spec = {
        'pixels': tf.io.FixedLenFeature([FRAME * FRAME], tf.float32),
        'label': tf.io.FixedLenFeature([1], tf.int64),
    }
    con = sqlite3.connect(f'file:{database}?mode=ro', uri=True)
    cursor = con.execute(
        "select client_id, serialized_example_proto from examples where split_name in ('all_train', 'all_test')"
    )
    images, labels, writers = [], [], []
    blank = 0
    while rows := cursor.fetchmany(50_000):
        parsed = tf.io.parse_example([r[1] for r in rows], spec)
        for (writer, _), pixels, label in zip(rows, parsed['pixels'].numpy(), parsed['label'].numpy()[:, 0]):
            image = normalize(1.0 - pixels.reshape(FRAME, FRAME))  # the dataset stores white paper as 1
            if image is None:
                blank += 1
                continue
            images.append(image)
            labels.append(to_class(int(label)))
            writers.append(writer)  # TensorFlow Federated gives each writer one client ID
        print(f'  normalised {len(images)} characters', flush=True)
    data = {'images': np.stack(images), 'labels': np.array(labels, np.int64), 'writers': np.array(writers)}
    np.savez(cache, **data)
    print(f'Normalised {len(images)} characters ({blank} blank ones skipped)', flush=True)
    return data


def split_by_writer(writers: np.ndarray) -> np.ndarray:
    """True for characters whose writer is held out for testing."""
    unique = np.unique(writers)
    rng = np.random.default_rng(SEED)
    held_out = set(rng.choice(unique, size=round(len(unique) * HELD_OUT_WRITERS), replace=False))
    return np.array([w in held_out for w in writers])


# --------------------------------------------------------------------------
# Training


def build_model():
    import keras

    inputs = keras.Input((FRAME, FRAME, 3), name='image')
    # MediaPipe passes RGB. The app draws white ink on black, so the three
    # channels are equal; a fixed 1 x 1 convolution averages them.
    x = keras.layers.Conv2D(
        1, 1, use_bias=False, trainable=False, kernel_initializer=keras.initializers.Constant(1 / 3), name='gray'
    )(inputs)

    def block(x, filters, name):
        for i in range(2):
            x = keras.layers.Conv2D(filters, 3, padding='same', use_bias=False, name=f'{name}_conv{i}')(x)
            x = keras.layers.BatchNormalization(name=f'{name}_bn{i}')(x)
            x = keras.layers.ReLU(name=f'{name}_relu{i}')(x)
        return keras.layers.MaxPooling2D(2, name=f'{name}_pool')(x)

    x = block(x, 32, 'b1')  # 14 x 14
    x = block(x, 64, 'b2')  # 7 x 7
    x = block(x, 128, 'b3')  # 3 x 3
    x = keras.layers.Flatten(name='flatten')(x)
    x = keras.layers.Dense(256, activation='relu', name='dense')(x)
    x = keras.layers.Dropout(0.4, name='dropout')(x)
    outputs = keras.layers.Dense(len(LABELS), activation='softmax', name='scores')(x)
    return keras.Model(inputs, outputs, name='drawair_air_writing')


def augment(images, seed):
    """Random slant, rotation, size, position and stroke thickness, for a batch of [n, 28, 28, 1] floats."""
    import tensorflow as tf

    n = tf.shape(images)[0]
    draws = iter(range(100))

    def uniform(shape, low, high):
        return tf.random.stateless_uniform(shape, seed=tf.stack([seed, next(draws)]), minval=low, maxval=high)

    angle = uniform([n], -0.20, 0.20)  # radians, about 11 degrees
    shear = uniform([n], -0.25, 0.25)
    scale = uniform([n], 0.85, 1.10)
    tx = uniform([n], -1.5, 1.5)
    ty = uniform([n], -1.5, 1.5)
    cos, sin = tf.cos(angle), tf.sin(angle)
    c = (FRAME - 1) / 2.0
    # Maps each output pixel back to the input: shear, rotate and scale about the centre, then shift.
    a0 = (cos + shear * sin) / scale
    a1 = (-sin + shear * cos) / scale
    b0 = sin / scale
    b1 = cos / scale
    a2 = c - a0 * (c + tx) - a1 * (c + ty)
    b2 = c - b0 * (c + tx) - b1 * (c + ty)
    zeros = tf.zeros_like(a0)
    out = tf.raw_ops.ImageProjectiveTransformV3(
        images=images,
        transforms=tf.stack([a0, a1, a2, b0, b1, b2, zeros, zeros], axis=1),
        output_shape=tf.constant([FRAME, FRAME]),
        fill_value=0.0,
        interpolation='BILINEAR',
        fill_mode='CONSTANT',
    )

    # Thicker strokes for a third of the batch, thinner for another third.
    choice = uniform([n, 1, 1, 1], 0.0, 1.0)
    thicker = tf.nn.max_pool2d(out, 2, 1, 'SAME')
    thinner = (out - tf.nn.max_pool2d(-out, 2, 1, 'SAME')) / 2.0
    out = tf.where(choice < 0.33, thicker, tf.where(choice > 0.67, thinner, out))

    # A little blur for half of the batch.
    kernel = tf.constant([[1.0, 2.0, 1.0], [2.0, 4.0, 2.0], [1.0, 2.0, 1.0]]) / 16.0
    blurred = tf.nn.conv2d(out, tf.reshape(kernel, [3, 3, 1, 1]), 1, 'SAME')
    out = tf.where(uniform([n, 1, 1, 1], 0.0, 1.0) < 0.5, blurred, out)

    peak = tf.reduce_max(out, axis=[1, 2, 3], keepdims=True)
    return tf.clip_by_value(out / tf.maximum(peak, 1e-3), 0.0, 1.0)


def train(images: np.ndarray, labels: np.ndarray, epochs: int):
    import keras
    import tensorflow as tf

    keras.utils.set_random_seed(SEED)
    rng = np.random.default_rng(SEED)

    # 5% of the training writers' characters check progress during training.
    order = rng.permutation(len(labels))
    val_idx = order[: len(order) // 20]
    in_training = np.ones(len(labels), bool)
    in_training[val_idx] = False
    by_class = [np.nonzero((labels == k) & in_training)[0] for k in range(len(LABELS))]
    batch = 256
    steps_per_epoch = len(LABELS) * SAMPLES_PER_CLASS_PER_EPOCH // batch

    def batches():
        # Every class gets the same number of characters in each epoch.
        step = 0
        for epoch in range(epochs):
            r = np.random.default_rng(SEED + epoch)
            picks = [r.choice(idx, SAMPLES_PER_CLASS_PER_EPOCH, replace=len(idx) < SAMPLES_PER_CLASS_PER_EPOCH) for idx in by_class]
            idx = r.permutation(np.concatenate(picks))
            for start in range(0, steps_per_epoch * batch, batch):
                chosen = idx[start : start + batch]
                yield images[chosen], labels[chosen], step
                step += 1

    def prepare(x, y, step):
        x = augment(tf.cast(x, tf.float32)[..., None] / 255.0, step)
        return tf.repeat(x, 3, axis=-1), y

    ds = tf.data.Dataset.from_generator(
        batches,
        output_signature=(
            tf.TensorSpec([batch, FRAME, FRAME], tf.uint8),
            tf.TensorSpec([batch], tf.int64),
            tf.TensorSpec([], tf.int64),
        ),
    )
    ds = ds.map(prepare, num_parallel_calls=tf.data.AUTOTUNE).prefetch(8)

    val_x = np.repeat(images[val_idx][..., None].astype(np.float32) / 255.0, 3, axis=-1)
    val_y = labels[val_idx]

    model = build_model()
    schedule = keras.optimizers.schedules.CosineDecay(2e-3, decay_steps=steps_per_epoch * epochs, alpha=0.02)
    model.compile(
        optimizer=keras.optimizers.Adam(schedule),
        loss=keras.losses.SparseCategoricalCrossentropy(),
        metrics=['accuracy'],
    )
    model.summary(print_fn=lambda line, **_: print(line))
    model.fit(ds, epochs=epochs, steps_per_epoch=steps_per_epoch, validation_data=(val_x, val_y), verbose=2)
    return model


# --------------------------------------------------------------------------
# Export and measurement


def min_parser_version(metadata: bytes) -> str:
    """The oldest metadata parser that reads `metadata`: 1.0.0, unless it uses a newer feature."""
    from mediapipe.tasks.metadata import metadata_schema_py_generated as fb

    model = fb.ModelMetadataT.InitFromObj(fb.ModelMetadata.GetRootAsModelMetadata(metadata, 0))
    files, units, newer = list(model.associatedFiles or []), [], []
    for graph in model.subgraphMetadata or []:
        files += graph.associatedFiles or []
        if any([graph.inputProcessUnits, graph.outputProcessUnits, graph.inputTensorGroups,
                graph.outputTensorGroups, graph.customMetadata]):
            newer.append('subgraph process units, tensor groups or custom metadata')
        for tensor in (graph.inputTensorMetadata or []) + (graph.outputTensorMetadata or []):
            files += tensor.associatedFiles or []
            units += tensor.processUnits or []
            if tensor.content and tensor.content.contentPropertiesType == fb.ContentProperties.AudioProperties:
                newer.append('audio properties')
    newer_files = (fb.AssociatedFileType.VOCABULARY, fb.AssociatedFileType.SCANN_INDEX_FILE)
    if any(f.type in newer_files or f.version for f in files):
        newer.append('a vocabulary, an index or a file version')
    if any(u.optionsType > fb.ProcessUnitOptions.ScoreThresholdingOptions for u in units):
        newer.append('tokenizer options')
    if newer:
        raise ValueError(f'The metadata uses features newer than version 1.0.0: {", ".join(newer)}')
    return '1.0.0'


def metadata_module():
    """MediaPipe's metadata module, which puts metadata into a TensorFlow Lite model.

    It imports a compiled module, _pywrap_metadata_version, that the mediapipe
    1.3.0 wheel leaves out. Its only job is to name the oldest metadata parser
    that reads the metadata, so min_parser_version() stands in for it.
    """
    import sys
    import types

    try:
        from mediapipe.tasks.cc.metadata.python import _pywrap_metadata_version  # noqa: F401
    except ImportError:
        package = 'mediapipe.tasks.cc.metadata.python'
        for name in ('mediapipe.tasks.cc', 'mediapipe.tasks.cc.metadata', package):
            sys.modules.setdefault(name, types.ModuleType(name))
        stand_in = types.ModuleType(f'{package}._pywrap_metadata_version')
        stand_in.GetMinimumMetadataParserVersion = min_parser_version
        sys.modules[stand_in.__name__] = stand_in
        sys.modules[package]._pywrap_metadata_version = stand_in
    from mediapipe.tasks.python.metadata import metadata

    return metadata


def add_metadata(tflite: bytes) -> bytes:
    """Adds what MediaPipe's Image Classifier needs: how to scale the picture, and each output's label.

    This is what MediaPipe's image classifier metadata writer adds. The writer
    itself is not used because, after adding the metadata, it also turns it
    into text with a library that needs a graphics driver.
    """
    import tempfile

    import flatbuffers

    metadata = metadata_module()
    from mediapipe.tasks.metadata import metadata_schema_py_generated as fb
    from mediapipe.tasks.python.metadata.metadata_writers import metadata_info, writer_utils

    with tempfile.TemporaryDirectory() as folder:
        labels = Path(folder) / 'labels.txt'
        labels.write_text('\n'.join(LABELS) + '\n')
        model = metadata_info.GeneralMd(
            name='DrawAir air writing',
            description='Reads one handwritten character: the digits 0-9 and the letters A-Z, upper and lower case together.',
            author='DrawAir',
            licenses='MIT',
        ).create_metadata()
        # The app gives MediaPipe a 28 x 28 picture with values 0-255. These
        # settings tell MediaPipe to divide by 255, as in training.
        image = metadata_info.InputImageTensorMd(
            name='image',
            description='The character, white on black, its longer side 20 pixels and centred in 28 x 28 pixels.',
            norm_mean=[0.0],
            norm_std=[255.0],
            color_space_type=fb.ColorSpaceType.RGB,
            tensor_type=writer_utils.get_input_tensor_types(tflite)[0],
        ).create_metadata()
        scores = metadata_info.ClassificationTensorMd(
            name='scores',
            description='The probability of each character.',
            label_files=[metadata_info.LabelFileMd(str(labels))],
            tensor_type=writer_utils.get_output_tensor_types(tflite)[0],
        ).create_metadata()
        graph = fb.SubGraphMetadataT()
        graph.inputTensorMetadata = [image]
        graph.outputTensorMetadata = [scores]
        model.subgraphMetadata = [graph]

        builder = flatbuffers.Builder(0)
        builder.Finish(model.Pack(builder), metadata.MetadataPopulator.METADATA_FILE_IDENTIFIER)
        populator = metadata.MetadataPopulator.with_model_buffer(tflite)
        populator.load_metadata_buffer(builder.Output())
        populator.load_associated_files([str(labels)])
        populator.populate()
        with_metadata = bytes(populator.get_model_buffer())
        del populator  # removes its temporary file now, not when Python exits
        return with_metadata


def export(model, out: Path) -> bytes:
    import tensorflow as tf

    try:
        converter = tf.lite.TFLiteConverter.from_keras_model(model)
    except Exception:  # some Keras versions need the SavedModel route
        saved = out.parent / '_saved_model'
        model.export(str(saved))
        converter = tf.lite.TFLiteConverter.from_saved_model(str(saved))
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    converter.target_spec.supported_types = [tf.float16]
    tflite = converter.convert()
    shutil.rmtree(out.parent / '_saved_model', ignore_errors=True)  # only made on the fallback route

    with_metadata = add_metadata(tflite)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(with_metadata)
    return with_metadata


def measure(tflite: bytes, images: np.ndarray, labels: np.ndarray) -> dict:
    """Accuracy of the converted model on held-out writers, overall and in the app's modes."""
    import tensorflow as tf

    interpreter = tf.lite.Interpreter(model_content=tflite)
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]
    chunk = 2048
    interpreter.resize_tensor_input(inp['index'], [chunk, FRAME, FRAME, 3])
    interpreter.allocate_tensors()
    parts = []
    for start in range(0, len(images), chunk):
        x = np.zeros((chunk, FRAME, FRAME, 3), np.float32)
        part = images[start : start + chunk]
        x[: len(part)] = np.repeat(part[..., None].astype(np.float32) / 255.0, 3, axis=-1)  # as MediaPipe divides by 255
        interpreter.set_tensor(inp['index'], x)
        interpreter.invoke()
        parts.append(interpreter.get_tensor(out['index'])[: len(part)].copy())
    scores = np.concatenate(parts)

    def top(scores_subset, k):
        return np.argsort(-scores_subset, axis=1)[:, :k]

    is_digit = labels < 10
    letters = np.arange(10, 36)
    digits = np.arange(10)
    top3 = top(scores, 3)
    letter_pred = letters[np.argmax(scores[~is_digit][:, letters], axis=1)]
    letter_top3 = letters[top(scores[~is_digit][:, letters], 3)]
    digit_pred = digits[np.argmax(scores[is_digit][:, digits], axis=1)]
    digit_top3 = digits[top(scores[is_digit][:, digits], 3)]

    def mistakes(true: np.ndarray, predicted: np.ndarray) -> dict[str, int]:
        """The most common wrong first guesses, as 'written→read': count."""
        counts: dict[str, int] = {}
        for t, p in zip(true[predicted != true], predicted[predicted != true]):
            key = f'{LABELS[t]}→{LABELS[p]}'
            counts[key] = counts.get(key, 0) + 1
        return dict(sorted(counts.items(), key=lambda kv: -kv[1])[:15])

    pred = top3[:, 0]
    per_class = {
        LABELS[k]: round(float(np.mean(pred[labels == k] == k)), 4) for k in range(len(LABELS)) if np.any(labels == k)
    }
    letters_mode_per_class = {
        LABELS[k]: round(float(np.mean(letter_pred[labels[~is_digit] == k] == k)), 4) for k in letters
    }
    return {
        'characters': int(len(labels)),
        'all_36_classes': {
            'top1': round(float(np.mean(pred == labels)), 4),
            'top3': round(float(np.mean(np.any(top3 == labels[:, None], axis=1))), 4),
            'most_common_mistakes': mistakes(labels, pred),
        },
        'letters_mode': {
            'characters': int((~is_digit).sum()),
            'top1': round(float(np.mean(letter_pred == labels[~is_digit])), 4),
            'top3': round(float(np.mean(np.any(letter_top3 == labels[~is_digit][:, None], axis=1))), 4),
            'most_common_mistakes': mistakes(labels[~is_digit], letter_pred),
        },
        'digits_mode': {
            'characters': int(is_digit.sum()),
            'top1': round(float(np.mean(digit_pred == labels[is_digit])), 4),
            'top3': round(float(np.mean(np.any(digit_top3 == labels[is_digit][:, None], axis=1))), 4),
            'most_common_mistakes': mistakes(labels[is_digit], digit_pred),
        },
        'per_class_top1': per_class,
        'letters_mode_per_class_top1': letters_mode_per_class,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--data-dir', type=Path, default=Path('ml/data'))
    parser.add_argument('--out', type=Path, default=Path('public/models/air_writing.tflite'))
    parser.add_argument('--results', type=Path, default=Path('ml/results.json'))
    parser.add_argument('--epochs', type=int, default=12)
    parser.add_argument(
        '--export-only', action='store_true', help='convert and measure the model saved by an earlier run, without training'
    )
    args = parser.parse_args()

    started = time.time()
    database = download(args.data_dir)
    data = load(database, args.data_dir / 'normalized.npz')
    test = split_by_writer(data['writers'])
    print(f'Training on {np.sum(~test)} characters, testing on {np.sum(test)} from {len(np.unique(data["writers"][test]))} unseen writers', flush=True)

    # The trained network is kept with the data (not in git), so a failed
    # conversion can be retried with --export-only instead of training again.
    keras_path = args.data_dir / 'air_writing.keras'
    if args.export_only:
        import keras

        model = keras.models.load_model(keras_path)
        previous = json.loads(args.results.read_text()) if args.results.exists() else {}
        training_minutes = previous.get('training_minutes')  # of the run that trained the network
    else:
        model = train(data['images'][~test], data['labels'][~test], args.epochs)
        model.save(keras_path)
        training_minutes = round((time.time() - started) / 60, 1)
    tflite = export(model, args.out)
    results = measure(tflite, data['images'][test], data['labels'][test])
    results = {
        'model': str(args.out),
        'model_bytes': len(tflite),
        'model_sha256': hashlib.sha256(tflite).hexdigest(),
        'data': DATA_URL,
        'held_out_writers': int(len(np.unique(data['writers'][test]))),
        'training_minutes': training_minutes,
        **results,
    }
    args.results.write_text(json.dumps(results, indent=2, ensure_ascii=False) + '\n')
    print(json.dumps({k: v for k, v in results.items() if 'per_class' not in k}, indent=2, ensure_ascii=False))


if __name__ == '__main__':
    main()

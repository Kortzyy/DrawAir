"""Checks how wide the app should draw a letter's lines for the model.

The model learned from scanned handwriting, but the app gives it lines drawn
on a canvas with a fixed width (writingConfig.modelLineWidth in
src/config/drawair.config.ts). This script turns held-out writers' characters
into drawn lines the way the app would: it thins each character to a
one-pixel skeleton, places the skeleton like src/writing/normalize.ts does,
draws it with round lines of a given width, and measures the model's accuracy
for several widths.

Run it after ml/train.py, from the repository root:
  python ml/check_line_width.py --data-dir ml/data --model public/models/air_writing.tflite
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
import numpy as np

from train import BOX, FRAME, LABELS, split_by_writer

SUPERSAMPLE = 8  # lines are drawn this many times larger, then scaled down, for smooth edges
UPSAMPLE = 4  # characters are thinned at this many times their size, for a smoother skeleton
SHIFT = 4  # OpenCV takes positions and sizes in 1/16 pixel with this, so widths are exact


def skeleton_points(image: np.ndarray) -> np.ndarray:
    """The centre line of a character's ink, as (x, y) points in 28-pixel units."""
    big = cv2.resize(image, (FRAME * UPSAMPLE, FRAME * UPSAMPLE), interpolation=cv2.INTER_LINEAR)
    _, binary = cv2.threshold(big, 127, 255, cv2.THRESH_BINARY)
    thin = cv2.ximgproc.thinning(binary, thinningType=cv2.ximgproc.THINNING_ZHANGSUEN)
    ys, xs = np.nonzero(thin)
    return np.stack([(xs + 0.5) / UPSAMPLE, (ys + 0.5) / UPSAMPLE], axis=1).astype(np.float32)


def draw_like_the_app(points: np.ndarray, line_width: float) -> np.ndarray:
    """Places the points as normalize.ts does and draws them with round lines."""
    lo, hi = points.min(axis=0), points.max(axis=0)
    extent = float(max(hi - lo))
    scale = (BOX - line_width) / extent if extent > 0 else 1.0
    placed = (points - (lo + hi) / 2) * scale + FRAME / 2
    size = FRAME * SUPERSAMPLE
    canvas = np.zeros((size, size), np.uint8)
    unit = SUPERSAMPLE * (1 << SHIFT)
    radius = max(1, round(line_width / 2 * unit))
    for x, y in placed * unit:
        cv2.circle(canvas, (int(round(x)), int(round(y))), radius, 255, -1, lineType=cv2.LINE_AA, shift=SHIFT)
    return cv2.resize(canvas, (FRAME, FRAME), interpolation=cv2.INTER_AREA)


def accuracy(interpreter, images: np.ndarray, labels: np.ndarray) -> dict:
    inp = interpreter.get_input_details()[0]
    out = interpreter.get_output_details()[0]
    x = np.repeat(images[..., None].astype(np.float32) / 255.0, 3, axis=-1)
    interpreter.resize_tensor_input(inp['index'], list(x.shape))
    interpreter.allocate_tensors()
    interpreter.set_tensor(inp['index'], x)
    interpreter.invoke()
    scores = interpreter.get_tensor(out['index'])
    is_digit = labels < 10
    letters, digits = np.arange(10, 36), np.arange(10)
    letter_scores = scores[~is_digit][:, letters]
    digit_scores = scores[is_digit][:, digits]
    letter_top3 = letters[np.argsort(-letter_scores, axis=1)[:, :3]]
    digit_top3 = digits[np.argsort(-digit_scores, axis=1)[:, :3]]
    return {
        'letters_top1': round(float(np.mean(letter_top3[:, 0] == labels[~is_digit])), 4),
        'letters_top3': round(float(np.mean(np.any(letter_top3 == labels[~is_digit][:, None], axis=1))), 4),
        'digits_top1': round(float(np.mean(digit_top3[:, 0] == labels[is_digit])), 4),
        'digits_top3': round(float(np.mean(np.any(digit_top3 == labels[is_digit][:, None], axis=1))), 4),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--data-dir', type=Path, default=Path('ml/data'))
    parser.add_argument('--model', type=Path, default=Path('public/models/air_writing.tflite'))
    parser.add_argument('--per-class', type=int, default=150, help='characters per class to test')
    parser.add_argument('--widths', type=float, nargs='+', default=[2.0, 2.4, 2.8, 3.2, 3.6, 4.0, 4.4])
    args = parser.parse_args()

    import tensorflow as tf

    with np.load(args.data_dir / 'normalized.npz') as data:
        images, labels, writers = data['images'], data['labels'], data['writers']
    test = split_by_writer(writers)
    rng = np.random.default_rng(7)
    picks = np.concatenate(
        [rng.choice(np.nonzero(test & (labels == k))[0], args.per_class, replace=False) for k in range(len(LABELS))]
    )
    skeletons = [skeleton_points(images[i]) for i in picks]
    keep = [i for i, s in enumerate(skeletons) if len(s) > 0]
    picks = picks[keep]
    skeletons = [skeletons[i] for i in keep]
    interpreter = tf.lite.Interpreter(model_path=str(args.model))

    report = {
        'characters': int(len(picks)),
        'scanned (as in training)': accuracy(interpreter, images[picks], labels[picks]),
    }
    for width in args.widths:
        drawn = np.stack([draw_like_the_app(s, width) for s in skeletons])
        report[f'drawn, line width {width}'] = accuracy(interpreter, drawn, labels[picks])
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()

# Models

DrawAir serves its models from this folder, so the app never downloads them from another server at runtime.

| File | Source | License | SHA-256 |
| --- | --- | --- | --- |
| `hand_landmarker.task` | [MediaPipe Hand Landmarker, float16, version 1](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) | Apache-2.0 | `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1` |
| `air_writing.tflite` | DrawAir's letter reader, made by [`ml/train.py`](../../ml/train.py) from EMNIST (see [`ml/README.md`](../../ml/README.md)) | MIT, like DrawAir | `1d45c3161d90e37e093fb5d1422c69237894e4731c33838d79f7d8d7a873d13d` |

To check a file after downloading or training it again:

```bash
sha256sum public/models/hand_landmarker.task public/models/air_writing.tflite
```

Training again can give a slightly different `air_writing.tflite`, with a different checksum; `ml/results.json`
records the checksum of the model that was measured.

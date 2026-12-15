# The letter reader

Air Writing reads each character with DrawAir's own small neural network,
[`public/models/air_writing.tflite`](../public/models/air_writing.tflite). This folder has the script that made it and
the numbers that say how well it reads. The website does not use Python: the browser runs the finished model with
MediaPipe's Image Classifier, from DrawAir's own files.

## What it reads

36 characters: the digits 0 to 9 and the letters A to Z. A capital letter and its small letter are one class (A and a
are both "A"), because many letters look the same in both cases. In the app, ABC, abc and 123 choose which of the 36
the guesses come from and the case that is typed.

The model's input is a 28 × 28 picture of the character, white on black, with the character's longer side filling 20
pixels in the middle. Its output is a score for each of the 36 characters.

## The data

The model learned from **EMNIST** (Cohen, Afshar, Tapson and van Schaik, 2017), the handwritten letters and digits of
**NIST Special Database 19** (Grother and Hanaoka, National Institute of Standards and Technology,
[doi:10.18434/T4H01C](https://doi.org/10.18434/T4H01C)). The script downloads the version of EMNIST that TensorFlow
Federated publishes, which comes from the LEAF benchmark (Caldas and others, 2018) and records who wrote each
character: 749,068 characters by 3,400 people.

The data is not part of this repository and is not redistributed: `ml/train.py` downloads it from Google's server and
checks its checksum. As NIST asks, NIST is acknowledged here as the source of the data; NIST's terms are at
[nist.gov/open/license](https://www.nist.gov/open/license).

## How it was trained

[`train.py`](train.py) does everything, in one run:

1. Downloads the data (170 MB, unpacked to 4.7 GB) and checks its MD5 checksum.
2. Prepares every character like the app does: crops it to its ink, scales the longer side to 20 pixels and centres
   it in a 28 × 28 picture.
3. Holds out one writer in ten, 340 people, completely. Their characters are only used at the end, to measure
   accuracy, so the numbers below say how the model does for someone it has never seen.
4. Trains a small convolutional network (three blocks of two 3 × 3 convolutions, then one hidden layer; about 590,000
   weights) for 12 rounds. Each round shows every character class equally often, 6,000 times, so rare letters are
   learned as well as common ones. Every character is randomly slanted, turned, resized, moved, thickened, thinned or
   blurred a little first, so the model copes with untidy writing.
5. Converts the network to TensorFlow Lite with 16-bit weights (1.2 MB) and adds the labels and input settings
   MediaPipe's Image Classifier needs. (MediaPipe's own metadata writer is not used as is: in mediapipe 1.3.0 it is
   missing a module and needs a graphics driver, so the script puts the same metadata together itself.)
6. Measures the converted model on the held-out writers and saves the numbers in [`results.json`](results.json).

It ran in 43 minutes on a cloud computer's processor (no graphics card), with the packages in
[`requirements.txt`](requirements.txt).

## How well it reads

On 73,554 characters by the 340 held-out writers:

| Mode in the app | Right first time | Right one among the 3 guesses |
| --- | --- | --- |
| ABC or abc (letters only) | 95.4 % | 99.8 % |
| 123 (digits only) | 99.6 % | 99.97 % |
| All 36 at once (not used by the app) | 90.1 % | 99.6 % |

The last row shows why the app asks for letters or digits: on their own, 0 and O, 1 and I, 2 and Z, or 5 and S often
look the same. Among letters, almost half of the mistakes left are I and L mixed up, because a single straight line can
be either. G and Q come next.

These characters were written on paper and scanned. In the app, a character written in the air is drawn as smooth
lines of one width instead, so [`check_line_width.py`](check_line_width.py) redraws held-out characters that way, from
their centre lines, at several widths:

| Lines | Letters: right first time | Letters: among 3 guesses | Digits: right first time | Digits: among 3 guesses |
| --- | --- | --- | --- | --- |
| Scanned, as in training | 95.2 % | 99.8 % | 99.9 % | 100.0 % |
| Drawn 2.0 pixels wide | 82.6 % | 95.4 % | 95.8 % | 98.9 % |
| Drawn 2.4 pixels wide | 83.3 % | 95.4 % | 95.6 % | 99.0 % |
| Drawn 2.8 pixels wide | 83.8 % | 95.5 % | 95.6 % | 99.1 % |
| Drawn 3.2 pixels wide | 84.0 % | 95.8 % | 96.1 % | 99.1 % |
| **Drawn 3.6 pixels wide** | 84.4 % | 96.3 % | 96.7 % | 99.3 % |
| Drawn 4.0 pixels wide | 84.1 % | 96.0 % | 96.1 % | 99.3 % |
| Drawn 4.4 pixels wide | 81.6 % | 94.8 % | 94.8 % | 99.1 % |

(5,400 held-out characters, 150 of each.)

Redrawn characters are harder for the model than scanned ones, and closer to what the app gives it. The app draws
lines 3.6 pixels wide (`writingConfig.modelLineWidth` in
[`src/config/drawair.config.ts`](../src/config/drawair.config.ts)), the width read best: 84 % of letters and 97 % of
digits right first time, and 96 % and 99 % among the three guesses.

Air writing adds difficulties of its own: the fingertip shakes, and lines are drawn without seeing them on paper. That
is why the app shows three guesses, and a wrong character can be fixed by pressing the right one.

## Run it yourself

You need Python 3.13 and about 8 GB of free disk space and memory. From the repository root:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r ml/requirements.txt
python ml/train.py --data-dir ml/data --out public/models/air_writing.tflite
python ml/check_line_width.py --data-dir ml/data --model public/models/air_writing.tflite
```

`ml/data/` is ignored by git. The trained network is also saved there, as `air_writing.keras`, so if converting it
fails, `python ml/train.py --data-dir ml/data --export-only` converts and measures it again without training. Training
uses fixed random seeds, but TensorFlow on another computer can still give a slightly different model and numbers.

## References

- G. Cohen, S. Afshar, J. Tapson and A. van Schaik, "EMNIST: an extension of MNIST to handwritten letters", 2017,
  [arXiv:1702.05373](https://arxiv.org/abs/1702.05373).
- P. Grother and K. Hanaoka, "NIST Special Database 19: Handprinted Forms and Characters", 2nd edition, NIST, 2016,
  [doi:10.18434/T4H01C](https://doi.org/10.18434/T4H01C).
- S. Caldas and others, "LEAF: A Benchmark for Federated Settings", 2018,
  [arXiv:1812.01097](https://arxiv.org/abs/1812.01097).

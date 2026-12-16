# Gestures

How DrawAir reads your hand and turns it into drawing and writing, in plain words. Every number below lives in
[`src/config/drawair.config.ts`](../src/config/drawair.config.ts), next to a comment that says what it does, so
behaviour can be tuned in one place.

## The four poses

| Pose | Hand shape | What it does |
| --- | --- | --- |
| **Draw** | Only your index finger up | Draws a line under your fingertip, or erases when the eraser is picked. |
| **Point and press** | Index and middle fingers up | Moves a pointer. Hold it on a button for 0.6 s (`dwellConfig.pressMs`, changeable in Settings) to press it. |
| **Pause** | Open hand, or any other shape | Lifts the pen, so you can move without drawing. |
| **Clear** | Closed fist, thumb resting on your fingers | Hold it for 1.2 s (`commandConfig.fistHoldMs`) while a red ring fills, and the canvas clears. An Undo button then shows for 6 s (`commandConfig.toastMs`). Settings can give the fist another job (see [Settings](#settings)). |

Taking your hand out of view ends the line you were drawing.

In **Air Writing** the same four poses write instead of draw: Draw writes a line of a letter, Pause lifts the pen
between a letter's lines, and the fist deletes instead of clearing (see [Air Writing](#air-writing) below).

Only your **drawing hand** makes gestures. It is your right hand unless you switch it in Settings, and the choice is
remembered. The other hand is drawn faded and does nothing. When only one hand is in view, it is the drawing hand
whichever hand it is, because MediaPipe's left/right label can be wrong for a single hand at the edge of the picture.

The thumb only matters for the fist. Pointing with your thumb sticking out still draws.

## How a finger counts as raised

MediaPipe gives 21 points for each hand, in 3D, measured from the hand itself rather than from the picture. DrawAir
reads every finger from those 3D points:

- A finger is **raised** when its middle joint is nearly straight, bending less than 45°
  (`gestureConfig.raisedMaxBendDeg`), and its tip is farther from your wrist than that middle joint by at least 0.1
  palm lengths (`gestureConfig.raisedMinExtension`). A palm length is the distance from your wrist to the base of your
  middle finger.
- A **fist** is all four fingers folded with the thumb tip within 0.55 palm lengths (`gestureConfig.fistThumbMaxGap`)
  of the index or middle finger. A thumbs-up also has four folded fingers, but its thumb sticks out, so it counts as
  Pause and never clears the canvas.

Because distances are measured in palm lengths, the result is the same for a small or large hand, close to the camera
or far from it. Because the points are 3D, a finger reads the same whether it points up, sideways or at the camera.

These limits come from MediaPipe's own output on real photos of hands. There, raised fingers bent 36° at most and
reached at least 0.24 palm lengths past the middle joint; folded fingers bent at least 72° and ended at least 0.18 palm
lengths short of it. The thumb sat 0.18 palm lengths from the fingers in a fist and 1.04 in a thumbs-up. Each limit sits
well between the two, and [`src/gestures/pose.test.ts`](../src/gestures/pose.test.ts) checks those real hands, also
turned and scaled.

## Clean starts and stops

- **A new pose has to hold.** It takes over only after 100 ms (`gestureConfig.holdMs`), so a single misread frame can
  neither start nor stop a line.
- **No hooks at the ends of lines.** While a new pose is waiting to take over, the fingertip's positions are held back.
  If the new pose wins, those positions belonged to your fingers changing shape: they are dropped from the end of the
  line being finished, or they become the start of the line being started. If it was only a flicker, they are added to
  the line as usual.
- **Short dropouts are forgiven.** MediaPipe sometimes misses a frame or two. The line ends only once the drawing hand
  has been out of view for 250 ms (`gestureConfig.lostHandMs`).
- **The pen stays with its hand.** While a hand is drawing, pointing or holding a fist, it keeps the pen even if
  MediaPipe swaps its left/right label for a moment. It is recognised by where its wrist is: a wrist that jumps more
  than 0.2 frame widths between frames (`gestureConfig.maxHandJump`) is treated as a different hand.

## Smoothing

A fingertip seen by a webcam shakes a little from frame to frame. DrawAir steadies it with the One Euro filter
(Casiez, Roussel and Vogel, CHI 2012), in [`src/smoothing/oneEuro.ts`](../src/smoothing/oneEuro.ts). The filter
smooths strongly when the fingertip moves slowly, which removes the shake, and lightly when it moves fast, which avoids
lag.

Settings offers three strengths (`smoothingConfig`); Medium is the default.

| Value | Less | Medium | More | Effect |
| --- | --- | --- | --- | --- |
| `minCutoffHz` | 2.4 | 1.2 | 0.6 | How firmly a slow or still fingertip is steadied. Lower is steadier, but slow movements trail a little more. |
| `beta` | 10 | 6 | 3 | How quickly smoothing lets go as the fingertip speeds up. Higher means less lag on fast strokes, but more shake. |
| `speedCutoffHz` | 1 | 1 | 1 | Smoothing of the speed estimate itself. |

Positions are measured in picture heights before smoothing, so these values work the same at any camera resolution.
The filter uses the speed of the fingertip as a whole, not each direction on its own, so a line is smoothed the same way
whichever way it goes.

## Pressing buttons

With two fingers up, the pointer follows your index fingertip and the button under it lights up. A ring fills around
the pointer; when it is full, after 0.6 s (`dwellConfig.pressMs`; 0.4 or 0.9 s in Settings), the button is pressed
once. To press it again, move
off and back on. A pointer within 12 screen pixels of a button (`dwellConfig.hitSlopPx`) still counts as on it, which
makes small buttons easier to hit. Sliding across buttons, such as the colour swatches, does not press them.

## Lines and history

- Line widths are a share of the drawing's height: Thin 0.6 %, Medium 1.2 % and Thick 2.4 % (`inkConfig.sizes`). The
  eraser is three times wider than the brush at the same size (`inkConfig.eraserScale`).
- Fingertip positions closer together than 0.15 % of the drawing's height are skipped (`inkConfig.minPointGap`), which
  keeps long lines light without changing their shape. Lines are drawn as smooth curves through the points.
- Lines are stored as points, not pixels, so the drawing stays sharp when the window is resized. The eraser is stored
  the same way, as a line that removes ink, so undo and redo work one line at a time, eraser lines included.
- Undo keeps the last 100 steps (`inkConfig.maxUndo`). Clearing the canvas is one step, so Undo brings everything back.

## Where the tools are

The drawing tools, and the writing tools in Air Writing, sit on the side of the screen where your drawing hand appears:
on the right for a right hand in the mirrored view, on the left for a left hand. Your hand reaches them without
crossing your body or leaving the camera's view. On narrow screens they move to a bar along the bottom.

Messages and the hand tutorial sit just under the top bar. To point at the bottom edge of the screen, your fingertip
has to be at the bottom edge of the camera's picture, where the rest of your hand is out of view and tracking fails.
Near the top, your hand stays in view below the fingertip.

## Air Writing

Switch to **Write** in the top bar, or press W. Air Writing types one character at a time.

1. **Choose what to write** in the tools: ABC for capital letters, abc for small letters, or 123 for digits. The choice
   narrows the guesses, so a written 0 becomes the letter O under ABC and the digit 0 under 123, and it sets the case.
2. **Write one character** in the box in the middle, with your index finger up. Between its lines, open your hand to
   lift the pen and move to where the next line starts. Letters like A, E or 4 take several lines.
3. **Pause.** When the pen has stayed up for 1 s (`writingConfig.letterPauseMs`; 0.7 or 1.4 s in Settings), a bar
   along the bottom of the box has filled and the character is read. It appears in the text bar along the bottom of
   the screen, and its lines disappear, ready for the next one. Starting a new line before the bar is full adds it to
   the same character.
4. **Fix a misread character.** The model's three best guesses (`writingConfig.guesses`) for the last character show
   under the box, with how sure it is of each. The first one was typed; press another to swap it in.
5. **Space, Delete, Copy, Download and Clear** are in the tools. Holding a fist for 0.7 s (`writingConfig.deleteHoldMs`) deletes
   the last character, or the lines of a character you have not finished. Clear asks for nothing but shows Undo for
   6 s.

Writing lines are 1.6 % of the picture's height wide (`writingConfig.lineShare`). A character smaller than 4 % of the
picture's height (`writingConfig.minLetterShare`) is taken for a twitch of the finger and is not typed; a message says
to write it bigger.

### How a character is read

The character's lines are drawn white on black into a 28 × 28 picture, the way the model learned to see characters:
the longer side of the lines fills 20 pixels, centred, drawn 3.6 pixels wide (`writingConfig.modelLineWidth`). DrawAir's
own model then scores all 36 characters, 0 to 9 and A to Z, and the guesses come from the chosen set. The model runs in
your browser with MediaPipe's Image Classifier, the same runtime as the hand tracking. [`ml/README.md`](../ml/README.md)
explains how it was trained and how accurate it is.

Capital and small letters are one class for the model (A and a are both "A"), because many letters look the same in
both cases. The ABC and abc buttons decide the case that is typed.

## Keyboard

The keyboard works alongside your hands.

| Key | Action |
| --- | --- |
| W | Switch between Draw and Write |
| B | Brush (Draw) |
| E | Eraser (Draw) |
| Ctrl+Z (⌘Z on a Mac) | Undo (Draw) |
| Ctrl+Shift+Z or Ctrl+Y (⇧⌘Z on a Mac) | Redo (Draw) |
| Ctrl+S (⌘S on a Mac) | Save to the gallery (Draw) |
| F | Full screen, and back |
| Space | Space (Write) |
| Backspace | Delete the last character (Write) |
| Esc | Close the colour, size or export list, the help, or Settings |

## Settings

Settings change how gestures work, and apply at once, so you can try a change with your hand.

| Setting | Choices | What changes |
| --- | --- | --- |
| Hand detection sensitivity | Low, Medium, High | The confidence MediaPipe needs to report a hand: 0.7, 0.5 or 0.3 (`trackingConfig.confidence`). High finds hands in dim light or farther away, but can mistake other things for a hand. |
| Smoothing | Less, Medium, More | The One Euro filter's values (see [Smoothing](#smoothing)). |
| Press by pointing: hold time | 0.4, 0.6 or 0.9 s | How long the pointer rests on a button to press it (`dwellConfig.pressMs`). |
| Fist in Draw mode | Clear, Undo, Save, Off | What a held fist does. Clear asks for the longest hold, 1.2 s, as it removes the most; Undo 0.7 s; Save 0.9 s (`commandConfig.fistHoldMs`). With Off, a fist does nothing and the status says Fist is off. |
| Write mode: pause before a letter is read | 0.7, 1 or 1.4 s | How long the pen stays up before a letter is read (`writingConfig.letterPauseMs`). |

In Write mode the fist always deletes the last character, whatever the Draw mode setting.

## The hand tutorial

The tutorial is offered once, when hand tracking is first ready, and is always in Settings and the help. Each of its
five steps is done by doing it, as MediaPipe sees it:

1. **Show your drawing hand:** any hand shape, seen for 0.5 s (`tutorialConfig.holdMs`).
2. **Draw a line** at least 12 % of the picture's height long (`tutorialConfig.minLineShare`).
3. **Lift the pen:** an open hand, for 0.5 s.
4. **Press a button by pointing:** two fingers on the Press me button until its ring fills.
5. **Clear with a fist:** held until the red ring fills (1.2 s).

Lines drawn in the tutorial are practice: they go into a drawing of their own, which the fist clears, and your real
drawing is left alone. Skip tutorial ends it at any time.

## Low-light boost

An optional step, switched on in Settings, that brightens each camera frame before MediaPipe looks for hands. It is
in [`src/lowlight/`](../src/lowlight/), and its numbers are in `lowLightConfig`.

1. The frame is shrunk to 640 pixels wide (`lowLightConfig.width`), as MediaPipe looks for hands in small pictures
   anyway, and sent to a worker running OpenCV.js.
2. Its brightness is blurred slightly (3 × 3), so that camera noise does not change the gain from pixel to pixel.
3. **Exposure:** the whole frame is brightened until its bright end, the level only 1 % of pixels are above, reaches
   150 out of 255 (`lowLightConfig.exposureTarget`). A bright frame is left alone.
4. **Local contrast:** OpenCV's CLAHE, with a clip limit of 2 on 8 × 8 tiles (`lowLightConfig.clipLimit` and
   `tiles`), works out how much each part of the frame should be raised.
5. Each pixel's red, green and blue are multiplied by the same gain, between 1 and 8 (`lowLightConfig.maxGain`), so
   colours keep their saturation. Evening out only the brightness was tried first: it washed the colours out and did
   not help detection.

OpenCV.js is about 13 MB, so it loads only when the boost is switched on, and gives up after 120 s
(`lowLightConfig.loadTimeoutMs`). A frame that has not come back within 2 s (`lowLightConfig.frameTimeoutMs`) stops
the boost, and tracking goes on without it.

Measured on test videos of a hand, darkened on purpose: at one darkness MediaPipe found the hand in 46 % of frames
with the boost and in none without it; in a darker video, in none either way; in normal light, in all of them either
way. The boost took 12 to 17 ms a frame. A real dim room, with a real webcam's noise and its own exposure, may differ.

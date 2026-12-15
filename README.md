# DrawAir

**Your Hands. Your Canvas. No Touch Required.**

DrawAir lets you draw and write in the air with your hands, using only your webcam and your browser. Hand tracking
runs on your own device with Google's open-source [MediaPipe](https://ai.google.dev/edge/mediapipe), and so does
DrawAir's own letter reader, so your video never leaves it.

> **Status: early preview.** Drawing in the air and writing letters and digits in the air (typed as text) work today.
> Saving and exporting come next.

## How to use it

Open the workspace, allow the camera and raise your drawing hand (the right one, unless you switch it in the top bar)
about an arm's length from the camera. The top bar switches between **Draw** and **Write** (or press W), and **Help**
shows the gestures at any time.

### Draw

| Pose | Hand shape | What it does |
| --- | --- | --- |
| Draw | Only your index finger up | Draws under your fingertip, or erases with the eraser |
| Point and press | Index and middle fingers up | Moves a pointer; hold it on a button for 0.6 s to press it |
| Pause | Open hand | Lifts the pen so you can move without drawing |
| Clear | Closed fist | Hold for 1.2 s while a red ring fills; Undo brings the drawing back |

Taking your hand out of view ends the line. The keyboard works too: B brush, E eraser, Ctrl+Z undo, Ctrl+Shift+Z or
Ctrl+Y redo (⌘ on a Mac).

### Write

Air Writing types one character at a time into a text bar along the bottom of the screen.

1. Pick ABC (capital letters), abc (small letters) or 123 (digits) in the tools.
2. Write one character in the box with your index finger. Open your hand between its lines to lift the pen.
3. Pause for a second. The character is read and typed, and its lines disappear.
4. If it was misread, press one of the other two guesses shown under the box.

Space, Delete, Copy and Clear are in the tools, and a fist held for 0.7 s deletes the last character. On the keyboard,
Space and Backspace work too. [docs/gestures.md](docs/gestures.md) explains how poses and letters are read and every
number behind them.

## What works now

- Drawing in the air with your index finger. Lines start and end cleanly: a new pose must hold for 100 ms, and the
  points from your fingers changing shape are kept off the ends of lines.
- Fingertip smoothing with the One Euro filter, which steadies slow movements without making fast ones lag.
- Gestures read from MediaPipe's 3D hand points, so they work whether your finger points up, sideways or at the
  camera, for any hand size and distance.
- A toolbar you can use with your hand (hover with two fingers to press), the mouse or the keyboard: brush, eraser,
  8 colours, 3 line sizes, undo, redo and clear. Clearing with a fist is confirmed by a 1.2 s hold and can be undone.
  It sits on the side where your drawing hand is, so your hand reaches it without crossing your body.
- Air Writing: letters and digits written in the air become typed text, read by DrawAir's own model in your browser.
  The three best guesses for each character are offered, capital or small letters and digits are chosen with one
  button, and the text can be copied. Tested on handwriting from 340 people it never saw, the model reads 95.4 % of
  letters and 99.6 % of digits right first time. Redrawn the way the app draws air writing, that is 84 % and 97 %, and
  the right character is among the three guesses 96 % and 99 % of the time ([ml/README.md](ml/README.md)).
- Choice of drawing hand, remembered with your colour and size. The other hand is shown faded and does nothing.
- Webcam access with a clear permission screen and a specific explanation for every camera problem
  (blocked, missing, busy, unplugged, insecure page, unsupported browser).
- Tracking of both hands: 21 points per hand, a skeleton overlay, the index fingertip highlighted and a Left/Right label.
- A live performance counter whose numbers are all measured in your browser: tracking and camera frame rates,
  detection time per frame, latency from camera capture to the overlay being drawn (where the browser reports capture
  times) and whether MediaPipe runs on the GPU or the CPU. It shows the tracking rate and opens for the rest.
- Mirror view (on by default) and a camera picker when you have more than one camera. Both are remembered.
- A gesture guide that shows itself when no hand has been in view for a moment, and from the Help button at any time.

## Privacy

- No accounts, no backend, no analytics. DrawAir is a static website.
- The camera image is processed in the browser and is never uploaded. Letters are read in the browser too.
- MediaPipe's web library normally sends usage statistics (not images) to Google. DrawAir's Content Security Policy
  only allows connections to DrawAir's own address, so the browser blocks those reports.
- Settings are saved in your browser's local storage.
- Your drawing and your text exist only in the open tab: reloading or closing the tab loses them. Saving and exporting
  come in a later step.

## Tech stack

| Part | Choice |
| --- | --- |
| App | React 19, TypeScript, Vite |
| Hand tracking | MediaPipe Tasks Vision (Hand Landmarker), served from this site, no CDN |
| Letter reading | DrawAir's own small neural network, trained with TensorFlow on EMNIST and run with MediaPipe's Image Classifier |
| State | Zustand |
| Icons and fonts | Lucide, Space Grotesk and DM Sans (self-hosted) |
| Tests | Vitest |
| Hosting | Vercel (free Hobby plan), static files only |

## Run it yourself

You need Node.js 22.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # production build in dist/
npm run preview    # serve dist/ with the same security headers as Vercel
```

Browsers only give camera access to `https://` pages and to `localhost`.

## Project layout

```
src/
  app/          routes and the app shell
  camera/       webcam access and its error handling
  vision/       MediaPipe hand tracking and the per-frame loop
  gestures/     reading a hand's pose and choosing the drawing hand
  smoothing/    the One Euro filter for the fingertip
  interaction/  turning poses into drawing, pointing and the fist command
  drawing/      lines, the eraser, undo and redo, and painting them
  writing/      Air Writing: the pause that ends a letter, reading it, the typed text
  overlay/      drawing the hand skeleton and the pointer on screen
  mapping/      camera coordinates to screen coordinates (cover and mirror)
  metrics/      the measured frame rates and timings
  screens/      Home and Workspace
  design/       design tokens and global styles
  config/       every tunable number in one place
docs/           how gestures work, in plain words
ml/             how the letter reader was trained, with the script and its measured accuracy
public/models/  the hand tracking and letter models (see its README for sources and checksums)
```

## Credits and licenses

DrawAir is released under the [MIT License](LICENSE).

- MediaPipe Tasks Vision and the Hand Landmarker model: Apache License 2.0, by Google. The runtime is shipped with its
  license and notice files.
- The letter reader was trained on EMNIST (Cohen, Afshar, Tapson and van Schaik, 2017), which is derived from NIST
  Special Database 19. See [ml/README.md](ml/README.md).
- Lucide icons: ISC License.
- Space Grotesk and DM Sans fonts: SIL Open Font License 1.1, via Fontsource.

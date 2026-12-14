# DrawAir

**Your Hands. Your Canvas. No Touch Required.**

DrawAir lets you draw and write in the air with your hands, using only your webcam and your browser. Hand tracking
runs on your own device with Google's open-source [MediaPipe](https://ai.google.dev/edge/mediapipe), so your video
never leaves it.

> **Status: early preview.** Hand tracking and drawing in the air with gestures work today. Writing letters and numbers
> in the air (recognised into typed text) comes next, then saving and exporting your drawings.

## How to draw

Open the workspace, allow the camera and raise your drawing hand (the right one, unless you switch it in the top bar)
about an arm's length from the camera.

| Pose | Hand shape | What it does |
| --- | --- | --- |
| Draw | Only your index finger up | Draws under your fingertip, or erases with the eraser |
| Point and press | Index and middle fingers up | Moves a pointer; hold it on a button for 0.6 s to press it |
| Pause | Open hand | Lifts the pen so you can move without drawing |
| Clear | Closed fist | Hold for 1.2 s while a red ring fills; Undo brings the drawing back |

Taking your hand out of view ends the line. The keyboard works too: B brush, E eraser, Ctrl+Z undo, Ctrl+Shift+Z or
Ctrl+Y redo (⌘ on a Mac). [docs/gestures.md](docs/gestures.md) explains how poses are read and every number behind them.

## What works now

- Drawing in the air with your index finger. Lines start and end cleanly: a new pose must hold for 100 ms, and the
  points from your fingers changing shape are kept off the ends of lines.
- Fingertip smoothing with the One Euro filter, which steadies slow movements without making fast ones lag.
- Gestures read from MediaPipe's 3D hand points, so they work whether your finger points up, sideways or at the
  camera, for any hand size and distance.
- A toolbar you can use with your hand (hover with two fingers to press), the mouse or the keyboard: brush, eraser,
  8 colours, 3 line sizes, undo, redo and clear. Clearing with a fist is confirmed by a 1.2 s hold and can be undone.
- Choice of drawing hand, remembered with your colour and size. The other hand is shown faded and does nothing.
- Webcam access with a clear permission screen and a specific explanation for every camera problem
  (blocked, missing, busy, unplugged, insecure page, unsupported browser).
- Tracking of both hands: 21 points per hand, a skeleton overlay, the index fingertip highlighted and a Left/Right label.
- A live performance counter whose numbers are all measured in your browser: tracking and camera frame rates,
  detection time per frame, latency from camera capture to the overlay being drawn (where the browser reports capture times) and whether MediaPipe
  runs on the GPU or the CPU.
- Mirror view (on by default) and a camera picker when you have more than one camera. Both are remembered.

## Privacy

- No accounts, no backend, no analytics. DrawAir is a static website.
- The camera image is processed in the browser and is never uploaded.
- MediaPipe's web library normally sends usage statistics (not images) to Google. DrawAir's Content Security Policy
  only allows connections to DrawAir's own address, so the browser blocks those reports.
- Settings are saved in your browser's local storage.
- Your drawing exists only in the open tab: reloading or closing the tab loses it. Saving and exporting come in a later
  step.

## Tech stack

| Part | Choice |
| --- | --- |
| App | React 19, TypeScript, Vite |
| Hand tracking | MediaPipe Tasks Vision (Hand Landmarker), served from this site, no CDN |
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
  overlay/      drawing the hand skeleton and the pointer on screen
  mapping/      camera coordinates to screen coordinates (cover and mirror)
  metrics/      the measured frame rates and timings
  screens/      Home and Workspace
  design/       design tokens and global styles
  config/       every tunable number in one place
docs/           how gestures work, in plain words
public/models/  the hand tracking model (see its README for source and checksum)
```

## Credits and licenses

DrawAir is released under the [MIT License](LICENSE).

- MediaPipe Tasks Vision and the Hand Landmarker model: Apache License 2.0, by Google. The runtime is shipped with its
  license and notice files.
- Lucide icons: ISC License.
- Space Grotesk and DM Sans fonts: SIL Open Font License 1.1, via Fontsource.

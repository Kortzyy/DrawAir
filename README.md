# DrawAir

**Your Hands. Your Canvas. No Touch Required.**

DrawAir lets you draw and write in the air with your hands, using only your webcam and your browser. Hand tracking
runs on your own device with Google's open-source [MediaPipe](https://ai.google.dev/edge/mediapipe), and so does
DrawAir's own letter reader, so your video never leaves it.

> **Status: preview.** Drawing and writing in the air, a gallery of saved drawings, PNG export and offline use work
> today, the layout and accessibility have had a polish, and the app has been tested: 382 unit tests, a checklist for
> testing by hand, and measured speed and memory ([docs/testing.md](docs/testing.md),
> [docs/performance.md](docs/performance.md)). Preparing the GitHub page comes next.

## How to use it

Open the workspace, allow the camera and raise your drawing hand (the right one, unless you switch it in Settings)
about an arm's length from the camera. The first time, DrawAir offers a hand tutorial: five short steps, each done by
making the gesture, in about a minute. The top bar switches between **Draw** and **Write** (or press W), and **Help**
shows the gestures at any time.

### Draw

| Pose | Hand shape | What it does |
| --- | --- | --- |
| Draw | Only your index finger up | Draws under your fingertip, or erases with the eraser |
| Point and press | Index and middle fingers up | Moves a pointer; hold it on a button for 0.6 s to press it |
| Pause | Open hand | Lifts the pen so you can move without drawing |
| Clear | Closed fist | Hold for 1.2 s while a red ring fills; Undo brings the drawing back |

Settings can make the fist undo or save instead, or switch it off, and change the press time from 0.4 to 0.9 s.
Taking your hand out of view ends the line. The keyboard works too: B brush, E eraser, Ctrl+Z undo, Ctrl+Shift+Z or
Ctrl+Y redo, Ctrl+S save (⌘ on a Mac) and F full screen.

### Write

Air Writing types one character at a time into a text bar along the bottom of the screen.

1. Pick ABC (capital letters), abc (small letters) or 123 (digits) in the tools.
2. Write one character in the box with your index finger. Open your hand between its lines to lift the pen.
3. Pause for a second. The character is read and typed, and its lines disappear.
4. If it was misread, press one of the other two guesses shown under the box.

Space, Delete, Copy, Download (a .txt file) and Clear are in the tools, and a fist held for 0.7 s deletes the last
character. On the keyboard, Space and Backspace work too. [docs/gestures.md](docs/gestures.md) explains how poses and
letters are read and every number behind them.

### Save, export and the gallery

- **Save** (or Ctrl+S) puts the drawing in your gallery. Saving again updates the same drawing, and the button says
  Saved while there is nothing new.
- **Export** downloads the drawing as a PNG, 1920 pixels on its longer side, on a transparent, white or dark
  background. The lines are redrawn at that size, so they stay sharp.
- **New drawing** starts over. If the drawing has changes that are not in the gallery, DrawAir asks first.
- The **Gallery** shows your saved drawings, newest first, with a preview of each: open one to keep drawing on it,
  download it as a PNG, or delete it (Undo brings it back).
- The drawing and the text you are working on are also kept as you go, so a reload or a closed tab loses nothing.

### Settings

Changes apply at once, so you can try them with your hand, and are remembered in this browser.

- **Camera:** which camera, mirror view, the camera picture on or off (with a dark or white background instead; your
  hand is still tracked and shown).
- **Hand tracking:** the drawing hand, how readily a hand is detected, how strongly the fingertip is smoothed, and the
  low-light boost.
- **Gestures:** the press time, the fist's job in Draw mode, and the pause before a written letter is read.
- **Drawing:** brush colour and size, and the background of the gallery's PNG downloads.

### Offline and installing

After a visit with a connection, DrawAir works without one, gallery included. The browser keeps the app from the first
visit, and each large file the first time it is used: the hand tracking when the camera first starts, the letter model
when Write mode is first opened, and OpenCV when the low-light boost is first switched on. So to write offline, open
Write mode once while online. Browsers can also install DrawAir as an app. When a new version is out, a message offers
to reload into it.

### Low-light boost

In a dim room, switch on **Low-light boost** in Settings. It downloads OpenCV.js the first time (about 13 MB) and runs
it in a separate worker. Each camera frame is brightened before MediaPipe looks for hands: the whole frame first, like a
camera's auto exposure, then its dark parts more, as much as OpenCV's CLAHE (contrast-limited adaptive histogram
equalization) would raise them. Red, green and blue get the same gain, so skin keeps its colour. The performance panel
shows its time as Boost.

Tested on a video of a hand darkened on purpose, MediaPipe found the hand in 46 % of frames with the boost and in none
without it. In a darker video it found none either way, and in normal light it made no difference. The boost took 12 to
17 ms a frame there. These are test videos, not a real dim room: it helps in a dim room, not in the dark.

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
- A gallery of saved drawings in this browser, with previews, PNG downloads, delete with undo, and a question before
  unsaved changes would be lost. The open drawing and text are kept as you work.
- PNG export with a transparent, white or dark background, and the typed text as a .txt file.
- Works offline once used, installs as an app (PWA), and offers to reload when an update is out.
- Settings for detection sensitivity, smoothing, press time, the fist's job, the pause before a letter is read, the
  camera picture and the backgrounds.
- A five-step hand tutorial, offered on the first visit, where each step is done by making the gesture.
- Full screen (F), and a switch for the camera picture.
- The optional low-light boost, with OpenCV.js in a worker, loaded only when it is switched on.
- Choice of drawing hand, remembered with your colour and size. The other hand is shown faded and does nothing.
- Webcam access with a clear permission screen and a specific explanation for every camera problem
  (blocked, missing, busy, unplugged, insecure page, unsupported browser).
- Tracking of both hands: 21 points per hand, a skeleton overlay, the index fingertip highlighted and a Left/Right label.
- A live performance counter whose numbers are all measured in your browser: tracking and camera frame rates,
  detection time per frame, latency from camera capture to the overlay being drawn (where the browser reports capture
  times) and whether MediaPipe runs on the GPU or the CPU. It shows the tracking rate and opens for the rest.
  **Measure for 30 s** sums up half a minute of drawing (the average and slowest frame rate, typical and 95th-percentile
  times) and copies the result as a row for [docs/performance.md](docs/performance.md).
- Mirror view (on by default) and a camera picker when you have more than one camera. Both are remembered.
- A gesture guide that shows itself when no hand has been in view for a moment, and from the Help button at any time.

## Accessibility

- Every control works with a mouse and the keyboard, and shows a focus ring when reached with the keyboard. In the
  workspace, most buttons can also be pressed by pointing at them with two fingers. Drawing and writing themselves need
  a hand in front of the camera.
- Buttons that show only an icon show their name under them on hover, on keyboard focus and while a hand points at
  them, before the press. Screen readers read every button's name.
- The panels over the camera picture are dark enough for their text to stay readable over a white wall or the white
  background: at least 4.7:1, and 13:1 for white text.
- In Windows high contrast mode, chosen options, switches, the button a hand points at and the colour swatches stay
  visible.
- Most movement takes 150 to 300 ms, and it stops when the system asks for reduced motion. The bar that fills before
  a written letter is read keeps filling, as it shows time.
- Messages such as "Canvas cleared" stay while the mouse, the keyboard or a hand is on them.
- The workspace fits windows from 320 px wide, and short laptop windows: the side tools get smaller, then take two
  columns, and on narrow screens they move to a bar along the bottom.

## Privacy

- No accounts, no backend, no analytics. DrawAir is a static website.
- The camera image is processed in the browser and is never uploaded. Letters are read in the browser too.
- MediaPipe's web library normally sends usage statistics (not images) to Google. DrawAir's Content Security Policy
  only allows connections to DrawAir's own address, so the browser blocks those reports.
- Settings are saved in your browser's local storage, and your drawings and text in its IndexedDB storage. They stay
  in this browser on this device: clearing the site's data deletes them.
- The low-light boost loads OpenCV.js from DrawAir's own address. OpenCV.js needs `unsafe-eval` to start, so only its
  worker file gets a security policy that allows it. That worker may load scripts only from DrawAir and connect
  nowhere; the page keeps its strict policy.

## Tech stack

| Part | Choice |
| --- | --- |
| App | React 19, TypeScript, Vite |
| Hand tracking | MediaPipe Tasks Vision (Hand Landmarker), served from this site, no CDN |
| Letter reading | DrawAir's own small neural network, trained with TensorFlow on EMNIST and run with MediaPipe's Image Classifier |
| State | Zustand |
| Saving | IndexedDB through idb; settings in localStorage |
| Offline | A Workbox service worker, made by vite-plugin-pwa |
| Low-light boost | OpenCV.js 5 (CLAHE) in a Web Worker, loaded only when switched on |
| Icons and fonts | Lucide, Space Grotesk and DM Sans (self-hosted) |
| Tests | Vitest, with V8 coverage |
| Hosting | Vercel (free Hobby plan), static files only |

## Run it yourself

You need Node.js 22.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run coverage   # unit tests, and which lines they run (coverage/index.html)
npm run build      # production build in dist/
npm run preview    # serve dist/ with the same security headers as Vercel
```

Browsers only give camera access to `https://` pages and to `localhost`.

`npm run dev` and `npm run build` first copy the MediaPipe and OpenCV runtimes from `node_modules` into `public/`
([scripts/copy-runtime-files.mjs](scripts/copy-runtime-files.mjs)). Those copies are not committed.

`npm audit` reports 4 moderate advisories, in `glob` and `minimatch`. They come with `workbox-build`, which only runs
while the service worker is built; none of it is in the site that browsers download. The fix `npm audit` offers is to
go back to `workbox-build` 7.3.0, which it calls a breaking change, so it is not applied.

## Project layout

```
src/
  app/          routes and the app shell
  camera/       webcam access and its error handling
  vision/       MediaPipe hand tracking and the per-frame loop
  gestures/     reading a hand's pose and choosing the drawing hand
  smoothing/    the One Euro filter for the fingertip
  interaction/  turning poses into drawing, pointing and the fist command
  drawing/      lines, the eraser, undo and redo, painting them, and PNG export
  writing/      Air Writing: the pause that ends a letter, reading it, the typed text
  storage/      saving in this browser (IndexedDB): the gallery, and the open drawing and text
  gallery/      saving to the gallery, exporting, and the question before unsaved changes are lost
  lowlight/     the optional low-light boost: OpenCV in a worker
  tutorial/     the hand tutorial
  ui/           messages, dialogs, settings fields and full screen
  overlay/      drawing the hand skeleton and the pointer on screen
  mapping/      camera coordinates to screen coordinates (cover and mirror)
  metrics/      the measured frame rates and timings
  screens/      Home, Workspace and Gallery
  design/       design tokens and global styles
  config/       every tunable number in one place
docs/           how gestures work, how DrawAir is tested, and its measured speed and memory
ml/             how the letter reader was trained, with the script and its measured accuracy
scripts/        copies the MediaPipe and OpenCV runtimes into public/ before each build
public/models/  the hand tracking and letter models (see its README for sources and checksums)
public/icons/   the app icons used when DrawAir is installed
```

## Credits and licenses

DrawAir is released under the [MIT License](LICENSE).

- MediaPipe Tasks Vision and the Hand Landmarker model: Apache License 2.0, by Google. The runtime is shipped with its
  license and notice files.
- The letter reader was trained on EMNIST (Cohen, Afshar, Tapson and van Schaik, 2017), which is derived from NIST
  Special Database 19. See [ml/README.md](ml/README.md).
- OpenCV.js (the @techstark/opencv-js build of OpenCV): Apache License 2.0. Shipped with its license file.
- Workbox, through vite-plugin-pwa: MIT License. idb: ISC License.
- Lucide icons: ISC License.
- Space Grotesk and DM Sans fonts: SIL Open Font License 1.1, via Fontsource.

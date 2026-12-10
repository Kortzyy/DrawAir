# DrawAir

**Your Hands. Your Canvas. No Touch Required.**

DrawAir lets you draw and write in the air with your hands, using only your webcam and your browser. Hand tracking
runs on your own device with Google's open-source [MediaPipe](https://ai.google.dev/edge/mediapipe), so your video
never leaves it.

> **Status: early preview.** Hand tracking works today. Air drawing, gestures, and writing letters and numbers in the
> air (recognised into typed text) are being added step by step.

## What works now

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
  overlay/      drawing the hand skeleton on screen
  mapping/      camera coordinates to screen coordinates (cover and mirror)
  metrics/      the measured frame rates and timings
  screens/      Home and Workspace
  design/       design tokens and global styles
  config/       every tunable number in one place
public/models/  the hand tracking model (see its README for source and checksum)
```

## Credits and licenses

DrawAir is released under the [MIT License](LICENSE).

- MediaPipe Tasks Vision and the Hand Landmarker model: Apache License 2.0, by Google. The runtime is shipped with its
  license and notice files.
- Lucide icons: ISC License.
- Space Grotesk and DM Sans fonts: SIL Open Font License 1.1, via Fontsource.

# Testing

How DrawAir is tested: the unit tests that run on every push, and the checklist for testing by hand in each browser
before a release. The speed and memory numbers are in [performance.md](performance.md).

## Unit tests

```bash
npm test            # 382 tests, a few seconds, no browser or camera needed
npm run coverage    # the same, and which lines they ran (coverage/index.html, not committed)
```

They run with [Vitest](https://vitest.dev) in Node.js. GitHub Actions runs them on every push, after the type check
and lint and before the build ([.github/workflows/ci.yml](../.github/workflows/ci.yml)).

The tests check behaviour with numbers chosen to catch a real mistake, not only that the code runs. Where a rule has
many cases, the tests try all of them, or a few hundred random ones from a fixed seed, so a failure can be repeated.

### Gestures (`src/gestures`)

- Every combination of raised and folded fingers, 16 of them, with the thumb tucked or held out: only the index finger
  draws, index and middle point, all four folded with the thumb tucked make the fist, and the other 27 hands, the open
  hand among them, lift the pen. The hands are built from bones and joint angles
  ([`syntheticHand.ts`](../src/gestures/syntheticHand.ts)), so a test can bend a finger by an exact amount.
- The same 32 hands turned in 40 random directions, from half to twice the size and moved anywhere in front of the
  camera, give the same pose and measure the same bends and distances.
- The limits: a finger bent 1° less than `raisedMaxBendDeg` counts as raised and 1° more does not, a finger folded at
  the knuckle back towards the wrist is not raised even though it is straight, and a reading exactly at a limit
  counts as within it.
- Real MediaPipe output for real photos ([`sampleHands.ts`](../src/gestures/sampleHands.ts)): pointing, two fingers,
  a fist, a thumbs-up (not a fist) and open hands, each with a clear margin around every limit.
- The drawing hand: the preferred label wins, a hand in the middle of a line keeps the pen while it stays close, a hand
  that jumped farther than `maxHandJump` does not, and when both hands carry the same label the choice follows how
  sure MediaPipe is of each.

### Smoothing (`src/smoothing`)

- A still fingertip stays exactly still, at 15, 30 and 60 frames per second.
- Every Smoothing setting removes at least 40% of the jitter of a resting fingertip at each of those frame rates.
- A brisk stroke, one frame width per second, is trailed by about the same distance at 15 and at 60 frames per second
  (a filter that worked per frame would trail four times as far at 15), and by less than 2% of the frame with the
  default setting.
- Less, Medium and More are in the order their names say: more smoothing is steadier and trails further.
- A stroke turned to any direction or moved anywhere in the frame is smoothed the same way.
- A frame with an older timestamp is ignored, and new settings take effect from the next frame.

### Mapping (`src/mapping`)

On 200 random camera and window sizes, phones held upright included:

- the camera picture covers the whole window, centred, with one side exactly fitting;
- both directions are scaled alike, so a circle drawn in the air stays a circle on screen;
- every point maps to the screen and back to where it started, mirrored or not;
- the part of the camera picture that shows is its middle, with the window's shape.

A window that has not been laid out yet gives a finite point instead of dividing by zero.

### Letter reading (`src/writing`)

- The picture the model reads: 28 × 28 pixels, black, with the letter's lines in white at the model's line width
  whatever their own colour and width, eraser lines left out, centred, its longer side filling the box. The same
  letter written at a quarter, half or twice the size, elsewhere on screen, gives the same picture.
- A letter smaller than 4% of the picture's height is ignored with a message, one exactly at the limit is read, and
  the best guess is typed in the chosen set (ABC, abc or 123).
- When the model or the canvas fails, the text so far is kept and a message asks for the letter again.
- The model is loaded once, from DrawAir's own files and on the processor, and loaded again after a failed attempt.
  Its scores become the three best guesses within the chosen set.

### Hand tracking (`src/vision`)

- Each new camera frame is analysed once, with the times the browser gives; browsers without per-frame callbacks
  analyse a repaint only when the video has moved on.
- Detection waits for a picture, and an error in detection or drawing stops the loop and is reported once.
- With the low-light boost, the brighter copy is analysed and closed afterwards, frames that arrive meanwhile are
  skipped, a failed boost falls back to the plain frame, and a copy that comes back after the loop stopped is closed.
- The engine: the graphics card when there is a real one, the processor straight away when the graphics are emulated
  in software (as in a virtual machine), and the processor after a graphics card failure, with the reason shown.
  MediaPipe gets whole, strictly increasing timestamps.
- Closing the tracker twice does not drop the newer one that took its place. (This test found a bug, now fixed.)

### Measuring (`src/metrics`)

The numbers "Measure for 30 s" reports ([performance.md](performance.md)): frame rates, the slowest second, medians
and 95th percentiles, latencies from a clock the browser did not sync left out, the camera's own frame rate from the
browser's frame count, and the names of the browser, system and graphics card from what the browser reports.

### The rest

Drawing and its undo history, the controller that turns poses into lines and button presses, the press by pointing,
the pause that ends a letter, the typed text, saved settings, saving in IndexedDB, the gallery's files, messages,
routes, the tutorial's steps, camera errors and the low-light boost's state each have their own tests.

### Coverage

`npm run coverage` measured, for this version:

| Part | Lines the tests run |
| --- | --- |
| Gestures | 98% (the one line left is the data for the guide's hand icons) |
| Smoothing | 100% |
| Mapping | 100% |
| Letter reading | 100% of reading a letter; 86% of `src/writing` with the React hook that loads the model |
| Hand tracking | 100% of the loop, the tracker and the graphics check; the React hook that runs them has no unit tests |
| Measuring | 96% |
| Whole app | 40% |

The screens and React hooks are not unit tested. They are checked in a real browser: by hand with the checklist
below, and during development by scripts that drove Chromium with a fake camera playing a video of a real hand,
tracked by the real MediaPipe. Those scripts and their 170 MB video are not part of the repository.

## Manual test checklist

Before a release, in each browser you have: Chrome, Edge and Firefox on Windows, and Safari on a Mac if you have one.
About 20 minutes per browser. Use the Vercel link, so the test covers the real site, and copy the table at the end
to note what you found.

### Start

- [ ] The home page loads, and **Start drawing** opens the workspace.
- [ ] The browser asks for the camera. After Allow, your picture shows, mirrored.
- [ ] Block the camera in the address bar and reload: the screen explains how to allow it. Allow it again.
- [ ] The hand tutorial is offered. Do its five steps with your hand.

### Draw

- [ ] Index finger up draws under your fingertip, and the line keeps up with your hand.
- [ ] Two fingers up moves the pointer without drawing. Holding it on a button fills a ring and presses it.
- [ ] An open hand lifts the pen.
- [ ] A fist held while the red ring fills clears the drawing, and Undo brings it back. (This is the default; the
      "Fist in Draw mode" setting can make it undo, save or do nothing instead.)
- [ ] Brush, eraser, the colours, the sizes, undo, redo and clear work by pointing, with the mouse, and with the keys
      (B, E, Ctrl+Z, Ctrl+Shift+Z or Ctrl+Y).
- [ ] With both hands in view, only the drawing hand draws. Switch the drawing hand in Settings and try again.

### Write

- [ ] W, or the Write button, switches to Air Writing. Write H, then I: each letter is typed after the pause.
- [ ] When a letter is misread, pressing one of the other guesses replaces it.
- [ ] ABC, abc and 123 change what is typed. Space, Delete, Copy (paste it somewhere), Download (a .txt file), Clear
      and its Undo work.
- [ ] A fist held for a moment deletes the last character.

### Save, export and the gallery

- [ ] Save (or Ctrl+S) says "Saved to your gallery.", and the drawing is in the gallery.
- [ ] Export gives a PNG with each background: transparent, white and dark. Open them.
- [ ] New asks first when the drawing has unsaved changes.
- [ ] In the gallery: open a drawing and keep drawing on it, download it, delete it, and Undo.
- [ ] Reload the page: the drawing and the typed text are still there.

### Settings

- [ ] Each setting takes effect at once and is still set after a reload. Reset settings puts them back.
- [ ] In a dim room, the low-light boost brightens the picture and the hand is found more often. Switch it off again.

### Offline and installing

- [ ] After one visit with the Internet on, in which Write mode was opened once, switch Wi-Fi off and reload. Drawing,
      writing and saving still work.
- [ ] Install DrawAir from the address bar and open it from the Start menu or desktop.

### Speed and memory

- [ ] Open the performance numbers, press **Measure for 30 s** and draw meanwhile. Copy the result into the table in
      [performance.md](performance.md).
- [ ] Draw and write for 15 minutes without reloading. Tracking stays at the rate it started with, and the browser's
      task manager (Shift+Esc in Chrome and Edge) shows the tab's memory leveling off rather than climbing all the time.

### Accessibility

- [ ] With the keyboard alone, Tab reaches every button in the top bar, the tools and Settings, the focus ring shows,
      and Esc closes panels and menus.
- [ ] In Windows high contrast (Settings, Accessibility, Contrast themes), chosen options and the button a hand points
      at stay visible.
- [ ] At 200% zoom nothing is cut off.
- [ ] With Narrator (Windows key + Ctrl + Enter), buttons read their names.

### Results

| Date | Browser | Everything passed? | Notes |
| --- | --- | --- | --- |
| | | | |

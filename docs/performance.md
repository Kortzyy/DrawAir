# Performance

How fast DrawAir follows a hand, and how its memory behaves over a long session. Every number here was measured,
in a browser, with the real hand tracking; none is estimated. How DrawAir is tested is in [testing.md](testing.md).

## What the numbers mean

The performance panel (the gauge at the bottom of the workspace) shows these live, and **Measure for 30 s** sums them
up over half a minute:

| Number | What it is |
| --- | --- |
| Tracking | Camera frames analysed for hands each second. Each new frame is analysed once, so this can reach the camera's own rate but never pass it. |
| Slowest second | The fewest frames analysed in any whole second of the measurement. A stall shows here even when the average looks fine. |
| Camera | Frames the camera delivers each second, counted by the browser. |
| Detection | Time MediaPipe takes to find the hands in one frame. |
| Boost | Time the low-light boost takes to brighten one frame, when it is on. |
| Latency | Time from the moment the browser says the camera captured a frame to the hand's skeleton being drawn for it. The screen's own delay in showing the drawing comes on top: up to 17 ms at 60 Hz, more on some monitors. Browsers that do not say when frames were captured show n/a. |
| Hand in view | Share of the analysed frames in which a hand was found. Detection takes longer when it has to search a frame for a new hand, so this helps compare results. |
| Median and 95% | The middle time of all the frames, and the time 95 of every 100 frames stayed under. |
| Engine | GPU when MediaPipe runs on the graphics card, CPU when it runs on the processor. |

## Measure it yourself

1. Open [draw-air.vercel.app](https://draw-air.vercel.app) in the browser you want to test, start drawing and allow the
   camera. Plug the laptop in, as battery saving slows the processor, and close video calls and other heavy tabs.
2. Open the performance numbers (the gauge at the bottom of the workspace), and press **Measure for 30 s**.
3. Draw with your drawing hand in view for the 30 seconds, as you normally would.
4. Press **Copy result** and paste the row at the end of the table below. Measure twice in each browser, as a
   background task can spoil one run.

## Your laptop

Paste the rows from **Copy result** here.

| Date | Browser | Graphics | Engine | Camera | Tracking fps (slowest second) | Detection ms (95%) | Latency ms (95%) | Hand in view |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

## The cloud test machine

DrawAir was built on a cloud server, not a laptop. These are its numbers, from **Measure for 30 s** three times
in a row with nothing else running. They show what DrawAir does on a slow setup, not what to expect on your laptop.

- **The machine:** 4 processor cores (Intel Xeon at 2.3 GHz), 16 GB of memory, Linux, and Chromium 158 running without
  a screen (headless). It has no graphics card: Chromium imitates one in software (SwiftShader), so DrawAir ran
  MediaPipe on the processor.
- **The camera:** a fake camera playing a 640 × 360 video at 30 frames per second, made from a real photo of a hand,
  which the real MediaPipe tracked. In each 17 seconds of the video the hand draws a wave and a circle, then is out of
  the picture for 10 seconds, so it was in view in only about a fifth of the frames.
- **The window:** 1440 × 900.

| Date | Browser | Graphics | Engine | Camera | Tracking fps (slowest second) | Detection ms (95%) | Latency ms (95%) | Hand in view |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-12-18 | Chrome 158 (headless), Linux | Vulkan 1.3.0 (SwiftShader Device (Subzero)) | CPU | 640 × 360, 30 fps | 19.2 (11) | 34 (88) | 56 (108) | 20% |
| 2026-12-18 | Chrome 158 (headless), Linux | Vulkan 1.3.0 (SwiftShader Device (Subzero)) | CPU | 640 × 360, 30 fps | 19.2 (10) | 34 (85) | 58 (108) | 23% |
| 2026-12-18 | Chrome 158 (headless), Linux | Vulkan 1.3.0 (SwiftShader Device (Subzero)) | CPU | 640 × 360, 30 fps | 19.5 (11) | 33 (85) | 58 (107) | 22% |

Tracking ran at about 19 frames per second, so DrawAir analysed about two of every three camera frames. Half the
frames took 34 ms or less to analyse, but some took much longer: 95 of every 100 stayed under 85 to 88 ms, and the
slowest second analysed only 10 or 11 frames. For half the frames the skeleton was drawn within 56 to 58 ms of the
camera capturing them, and for 95 of every 100 within 108 ms.

## Long-session memory check

DrawAir ran for 33 minutes without a reload, on the cloud machine above with the same fake camera. A script used it
the way a person might, again and again: drawing all the time, saving about once a minute, starting a new drawing
every 2 minutes, Write mode for 35 seconds every 3 minutes, Settings and Help every 4 minutes, the gallery and back
every 5 minutes (which stops the camera and starts it again), and the low-light boost on for 30 seconds every
7 minutes. Every 2 minutes it had the browser clear out unused memory (garbage collection), then took a reading:

| | Tab's memory | JavaScript heap | Page elements | Event listeners | Cameras on |
| --- | --- | --- | --- | --- | --- |
| At the start | 407 MB | 4.7 MB | 398 | 216 | 1 |
| From 2 to 33 minutes (16 readings) | 984 to 1,015 MB | 8.9 to 10.9 MB | 396 to 534 | 230 to 374 | 1 |
| At 33 minutes | 1,004 MB | 10.9 MB | 404 | 230 | 1 |
| Then on the home page | 1,015 MB | 10.5 MB | 512 | 184 | 0 |

The tab's memory is the memory of the tab's browser process, as the operating system counts it. Chrome's task manager
(Shift+Esc) counts it in another way, so its numbers will not match these.

What it found:

- **The tab's memory levelled off.** It rose in the first minutes, as hand tracking started and Write mode loaded the
  letter reader, then stayed between 984 and 1,015 MB for the remaining 30 minutes.
- **Most of it is the browser's own working memory.** A separate run looked inside the tab's process. About 515 MB
  was shared memory, which Chromium uses to pass data between its own processes. It filled up during the first
  minute of hand tracking, also with the camera picture hidden, then stayed the same. Another 144 MB was the
  browser's own program. MediaPipe's working memory was 66 MB for hand tracking and 18 MB for the letter reader, and
  the page's JavaScript took about 10 MB. This machine does all its graphics in software, so a laptop with a graphics
  card will show different numbers.
- **The JavaScript heap grew 2 MB in 30 minutes, and none of it is your drawings or text.** In another run, heap
  snapshots taken 4 minutes apart showed where it goes. Most of it is code that the browser compiles into faster
  versions as it runs, which grew less and less as the session went on. The rest is a table inside MediaPipe's
  graphics code. It gains a slot for every graphics object MediaPipe creates, and MediaPipe creates some for every
  camera frame, so the table grows by about 2 MB an hour at this frame rate. A reload clears it.
- **The camera always stopped when it was not needed.** None was on in the gallery or on the home page, and each of
  the 7 times it started, the one before had stopped.
- **The low-light boost stopped completely** each time it was switched off: its background worker ended.
- **Page elements and event listeners did not pile up.** Their numbers went up and down as panels opened and closed.
- **Tracking did not slow down.** It ran at 15 to 28 frames per second at the readings, higher or lower with where
  the video was, from the first reading to the last.
- **No errors** appeared in 33 minutes, apart from the browser blocking MediaPipe's usage reports, as DrawAir's
  security policy intends (see Privacy in the [README](../README.md#privacy)).

## What makes tracking faster or slower

- **The graphics card.** MediaPipe is usually faster on a graphics card than on the processor, and it leaves the
  processor free for the rest of the page. DrawAir uses the graphics card when the browser has a real one. In a
  browser without hardware graphics, as on the test machine above or in a virtual machine, the graphics card is only
  imitated in software and is slower than the processor, so DrawAir uses the processor and the panel's Engine says why.
- **The camera's frame rate.** Tracking can never be faster than the camera. Many webcams lower their frame rate in
  dim light to expose each frame longer, which slows tracking too. The Camera number shows when that happens.
- **The low-light boost.** It adds its own time to every frame. On a fast laptop that costs little; on a slow one it
  can lower the tracking rate.
- **Power saving.** Laptops on battery, or in a power saving mode, slow the processor and graphics card down.
- **Other work.** A video call, a game or many open tabs share the same processor and graphics card.

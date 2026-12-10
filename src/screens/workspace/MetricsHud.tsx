import { formatFps, formatMs } from '../../metrics/format.ts'
import type { MetricsSnapshot } from '../../metrics/trackingMeter.ts'
import type { Delegate } from '../../vision/handTracker.ts'

interface Props {
  metrics: MetricsSnapshot
  engine: { delegate: Delegate; cpuReason: string | null } | null
}

/** Live performance numbers, all measured in this browser. Refreshed twice a second. */
export function MetricsHud({ metrics, engine }: Props) {
  const running = metrics.trackingFps !== null
  // Some browsers do not report when the camera captured a frame.
  const latency = running && metrics.latencyMs === null ? 'n/a' : formatMs(metrics.latencyMs)
  return (
    <section className="hud glass" aria-label="Performance, measured live">
      <dl className="hud__list">
        <div className="hud__item" title="Camera frames analysed for hands each second">
          <dt>Tracking</dt>
          <dd>{formatFps(metrics.trackingFps)}</dd>
        </div>
        <div className="hud__item" title="Frames your camera delivers each second">
          <dt>Camera</dt>
          <dd>{formatFps(metrics.cameraFps)}</dd>
        </div>
        <div className="hud__item" title="Average time MediaPipe takes to find hands in one frame">
          <dt>Detection</dt>
          <dd>{formatMs(metrics.detectMs)}</dd>
        </div>
        <div
          className="hud__item"
          title={
            latency === 'n/a'
              ? 'This browser does not report when the camera captured each frame'
              : 'Average time from the camera capturing a frame to the skeleton being drawn'
          }
        >
          <dt>Latency</dt>
          <dd>{latency}</dd>
        </div>
        <div
          className="hud__item"
          title={engine?.cpuReason ?? 'Where MediaPipe runs: on the graphics card (GPU) or the processor (CPU)'}
        >
          <dt>Engine</dt>
          <dd>{engine?.delegate ?? '–'}</dd>
        </div>
      </dl>
    </section>
  )
}

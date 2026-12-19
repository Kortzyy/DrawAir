import { ChevronUp, Gauge } from 'lucide-react'
import { useId } from 'react'
import { formatFps, formatMs } from '../../metrics/format.ts'
import type { MetricsSnapshot } from '../../metrics/trackingMeter.ts'
import { useSettings } from '../../state/settingsStore.ts'
import type { Delegate } from '../../vision/handTracker.ts'
import type { MeasurementState } from '../../vision/useHandTracking.ts'
import { MeasurePanel } from './MeasurePanel.tsx'

interface Props {
  metrics: MetricsSnapshot
  engine: { delegate: Delegate; cpuReason: string | null } | null
  measurement: MeasurementState
  onMeasure: () => void
  onClearMeasurement: () => void
}

/**
 * Live performance numbers, all measured in this browser and refreshed twice
 * a second. Folded to the tracking rate until opened.
 */
export function MetricsHud({ metrics, engine, measurement, onMeasure, onClearMeasurement }: Props) {
  const open = useSettings((s) => s.statsOpen)
  const setOpen = useSettings((s) => s.setStatsOpen)
  const listId = useId()
  const running = metrics.trackingFps !== null
  // Some browsers do not report when the camera captured a frame.
  const latency = running && metrics.latencyMs === null ? 'n/a' : formatMs(metrics.latencyMs)
  return (
    <section className={`hud glass${open ? ' hud--open' : ''}`} aria-label="Performance, measured live">
      <button
        type="button"
        className="hud__toggle"
        aria-expanded={open}
        aria-controls={listId}
        title={open ? 'Hide the performance numbers' : 'Show the performance numbers'}
        onClick={() => setOpen(!open)}
      >
        <Gauge size={16} aria-hidden="true" />
        <span className="hud__summary">
          <span className="sr-only">Performance: </span>
          {formatFps(metrics.trackingFps)}
        </span>
        <ChevronUp size={16} aria-hidden="true" className="hud__chevron" />
      </button>
      {open && (
        <dl id={listId} className="hud__list">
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
          {metrics.boostMs !== null && (
            <div className="hud__item" title="Average time the low-light boost takes to brighten one frame">
              <dt>Boost</dt>
              <dd>{formatMs(metrics.boostMs)}</dd>
            </div>
          )}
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
      )}
      {open && (
        <MeasurePanel
          measurement={measurement}
          canMeasure={running && engine !== null}
          onStart={onMeasure}
          onClear={onClearMeasurement}
        />
      )}
    </section>
  )
}

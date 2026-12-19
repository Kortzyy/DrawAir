import { Copy, Square, Timer, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { metricsConfig } from '../../config/drawair.config.ts'
import { type MeasurementReport, reportLines, reportRow } from '../../metrics/measurementReport.ts'
import { showToast } from '../../ui/toastStore.ts'
import type { MeasurementState } from '../../vision/useHandTracking.ts'

interface Props {
  measurement: MeasurementState
  /** False until tracking runs, as there is nothing to measure yet. */
  canMeasure: boolean
  onStart: () => void
  onClear: () => void
}

const SECONDS = Math.round(metricsConfig.measureMs / 1000)

/**
 * "Measure" in the performance panel: records tracking for 30 seconds, then
 * shows the numbers and copies them as one row of the table in
 * docs/performance.md, so results from different browsers can be compared.
 */
export function MeasurePanel({ measurement, canMeasure, onStart, onClear }: Props) {
  const resultId = useId()
  const mainRef = useRef<HTMLButtonElement>(null)
  const rowRef = useRef<HTMLTextAreaElement>(null)
  const running = measurement.phase === 'running'
  const report = measurement.phase === 'done' ? measurement.report : null
  // The result whose copy was refused, shown in a text box to copy by hand.
  const [manualFor, setManualFor] = useState<MeasurementReport | null>(null)
  const manualCopy = report !== null && manualFor === report
  useEffect(() => {
    if (manualCopy) rowRef.current?.select()
  }, [manualCopy])

  const copy = async () => {
    if (!report) return
    try {
      if (!navigator.clipboard) throw new Error('No clipboard access')
      await navigator.clipboard.writeText(reportRow(report))
      showToast('Result copied. Paste it into the table in docs/performance.md.')
    } catch {
      // The clipboard can be refused: show the row, selected, to copy by hand.
      setManualFor(report)
      showToast('The result is selected below. Copy it with your keyboard.')
    }
  }

  return (
    <div className="hud__measure">
      {/* Read out when a measurement starts, stops and ends, not on every tick. */}
      <p className="sr-only" aria-live="polite">
        {running && `Measuring for ${SECONDS} seconds.`}
        {report && 'Measurement done.'}
        {measurement.phase === 'stopped' && 'Measurement stopped.'}
      </p>

      <div className="hud__actions">
        {report && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={copy}>
            <Copy size={16} aria-hidden="true" />
            Copy result
          </button>
        )}
        {/* One button starts and stops, so keyboard focus stays on it. */}
        <button
          ref={mainRef}
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={!running && !canMeasure}
          title={
            running
              ? 'Stop without a result'
              : canMeasure
                ? `Record the numbers for ${SECONDS} seconds and sum them up`
                : 'Available once tracking runs'
          }
          onClick={running ? onClear : onStart}
        >
          {running ? <Square size={16} aria-hidden="true" /> : <Timer size={16} aria-hidden="true" />}
          {running ? 'Stop' : report ? 'Measure again' : `Measure for ${SECONDS} s`}
        </button>
        {report && (
          <button
            type="button"
            className="btn btn--ghost btn--sm hud__close"
            aria-label="Close the result"
            title="Close the result"
            onClick={() => {
              onClear()
              mainRef.current?.focus()
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {measurement.phase === 'running' && (
        <div className="hud__running">
          <progress
            className="hud__progress"
            max={1}
            value={measurement.progress}
            aria-label={`Measuring, ${measurement.secondsLeft} seconds left`}
          />
          <span className="hud__note">
            {measurement.secondsLeft} s left. Keep your hand in view and draw as usual.
          </span>
        </div>
      )}

      {measurement.phase === 'stopped' && (
        <p className="hud__note" role="status">
          Tracking stopped before the {SECONDS} seconds were up, so there is no result. Try again once it runs.
        </p>
      )}

      {report && (
        <section className="hud__result" aria-labelledby={resultId}>
          <h3 id={resultId} className="hud__result-title">
            Measured for {Math.round(report.result.durationMs / 1000)} s
          </h3>
          <dl>
            {reportLines(report).map((line) => (
              <div key={line.label} className="hud__result-line">
                <dt>{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))}
          </dl>
          {manualCopy && (
            <textarea
              ref={rowRef}
              className="hud__row"
              readOnly
              rows={3}
              aria-label="The result, as a row for docs/performance.md"
              value={reportRow(report)}
            />
          )}
        </section>
      )}
    </div>
  )
}

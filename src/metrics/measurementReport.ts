// Turns a finished measurement into words: the lines shown in the
// performance panel, and one row for the table in docs/performance.md.

import type { Delegate } from '../vision/handTracker.ts'
import { browserOf, graphicsOf, systemOf } from './environment.ts'
import type { MeasurementResult, Spread } from './measurement.ts'

export interface MeasurementReport {
  /** When the measurement ended, on this computer's clock. */
  at: Date
  result: MeasurementResult
  browser: string
  system: string
  /** The graphics card's name, or null if the browser does not say. */
  graphics: string | null
  /** Where MediaPipe ran. */
  engine: Delegate
  /** The camera picture's size in pixels. */
  camera: { width: number; height: number }
}

export interface ReportContext {
  at: Date
  userAgent: string
  /** WebGL's renderer string (webglRendererName). */
  renderer: string | null
  engine: Delegate
  camera: { width: number; height: number }
}

export function buildReport(result: MeasurementResult, context: ReportContext): MeasurementReport {
  return {
    at: context.at,
    result,
    browser: browserOf(context.userAgent),
    system: systemOf(context.userAgent),
    graphics: graphicsOf(context.renderer),
    engine: context.engine,
    camera: context.camera,
  }
}

const fps = (value: number) => `${value.toFixed(1)} fps`
const ms = (value: number) => (value < 10 ? `${value.toFixed(1)} ms` : `${Math.round(value)} ms`)
const percent = (share: number) => `${Math.round(share * 100)}%`
const spread = (s: Spread | null, missing: string) => (s ? `${ms(s.median)}, 95% under ${ms(s.p95)}` : missing)

export interface ReportLine {
  label: string
  value: string
}

/** What the performance panel shows after a measurement. */
export function reportLines(report: MeasurementReport): ReportLine[] {
  const { result } = report
  const lines: ReportLine[] = [
    {
      label: 'Tracking',
      value:
        result.slowestSecond === null
          ? fps(result.trackingFps)
          : `${fps(result.trackingFps)}, slowest second ${result.slowestSecond}`,
    },
    { label: 'Detection', value: spread(result.detectMs, 'no frames') },
  ]
  if (result.boostMs) lines.push({ label: 'Boost', value: spread(result.boostMs, '') })
  lines.push(
    { label: 'Latency', value: spread(result.latencyMs, 'not reported by this browser') },
    { label: 'Hand in view', value: result.handShare === null ? 'no frames' : `${percent(result.handShare)} of frames` },
    { label: 'Setup', value: setupOf(report) },
  )
  return lines
}

function setupOf(report: MeasurementReport): string {
  const { width, height } = report.camera
  const camera = report.result.cameraFps === null ? `${width} × ${height}` : `${width} × ${height} at ${Math.round(report.result.cameraFps)} fps`
  return `${report.browser} on ${report.system}, ${report.engine}${report.graphics ? ` (${report.graphics})` : ''}, camera ${camera}`
}

/** The header of the table in docs/performance.md that reportRow fills. */
export const REPORT_TABLE_HEADER = [
  '| Date | Browser | Graphics | Engine | Camera | Tracking fps (slowest second) | Detection ms (95%) | Latency ms (95%) | Hand in view |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
].join('\n')

/** One row for the table in docs/performance.md. */
export function reportRow(report: MeasurementReport): string {
  const { result } = report
  const pair = (s: Spread | null) => (s ? `${round(s.median)} (${round(s.p95)})` : 'n/a')
  const camera = `${report.camera.width} × ${report.camera.height}${result.cameraFps === null ? '' : `, ${Math.round(result.cameraFps)} fps`}`
  const engine = result.boostMs ? `${report.engine} + low-light boost (${round(result.boostMs.median)} ms)` : report.engine
  const cells = [
    dateOf(report.at),
    `${report.browser}, ${report.system}`,
    report.graphics ?? 'not reported',
    engine,
    camera,
    `${result.trackingFps.toFixed(1)} (${result.slowestSecond ?? 'n/a'})`,
    pair(result.detectMs),
    pair(result.latencyMs),
    result.handShare === null ? 'n/a' : percent(result.handShare),
  ]
  return `| ${cells.map((c) => c.replaceAll('|', '/')).join(' | ')} |`
}

/** Milliseconds as written in the table: one decimal under 10, whole numbers above. */
function round(value: number): string {
  return value < 10 ? value.toFixed(1) : String(Math.round(value))
}

function dateOf(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
}

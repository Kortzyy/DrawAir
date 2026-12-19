import { describe, expect, it } from 'vitest'
import performanceDoc from '../../docs/performance.md?raw'
import type { MeasurementResult } from './measurement.ts'
import { REPORT_TABLE_HEADER, buildReport, reportLines, reportRow } from './measurementReport.ts'

const RESULT: MeasurementResult = {
  durationMs: 30_000,
  frames: 894,
  trackingFps: 29.8,
  slowestSecond: 28,
  cameraFps: 30.02,
  detectMs: { median: 12.43, p95: 18.91 },
  boostMs: null,
  latencyMs: { median: 47.6, p95: 61.2 },
  handShare: 0.873,
}

const CONTEXT = {
  // 19 December 2026, 2:45 in the morning, local time.
  at: new Date(2026, 11, 19, 2, 45),
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)',
  engine: 'GPU' as const,
  camera: { width: 1280, height: 720 },
}

describe('measurement report', () => {
  it('names the browser, system and graphics card', () => {
    expect(buildReport(RESULT, CONTEXT)).toMatchObject({
      browser: 'Edge 143',
      system: 'Windows',
      graphics: 'Intel(R) UHD Graphics 620',
      engine: 'GPU',
    })
  })

  it('writes the numbers for the panel in plain words', () => {
    expect(reportLines(buildReport(RESULT, CONTEXT))).toEqual([
      { label: 'Tracking', value: '29.8 fps, slowest second 28' },
      { label: 'Detection', value: '12 ms, 95% under 19 ms' },
      { label: 'Latency', value: '48 ms, 95% under 61 ms' },
      { label: 'Hand in view', value: '87% of frames' },
      { label: 'Setup', value: 'Edge 143 on Windows, GPU (Intel(R) UHD Graphics 620), camera 1280 × 720 at 30 fps' },
    ])
  })

  it('says when the browser gives no capture times, and shows the boost when it was on', () => {
    const lines = reportLines(
      buildReport({ ...RESULT, latencyMs: null, boostMs: { median: 8.24, p95: 11.6 }, cameraFps: null }, { ...CONTEXT, renderer: null }),
    )
    expect(lines).toContainEqual({ label: 'Latency', value: 'not reported by this browser' })
    expect(lines).toContainEqual({ label: 'Boost', value: '8.2 ms, 95% under 12 ms' })
    expect(lines.at(-1)).toEqual({ label: 'Setup', value: 'Edge 143 on Windows, GPU, camera 1280 × 720' })
  })

  it('fills one row of the table in docs/performance.md', () => {
    const row = reportRow(buildReport(RESULT, CONTEXT))
    expect(row).toBe(
      '| 2026-12-19 | Edge 143, Windows | Intel(R) UHD Graphics 620 | GPU | 1280 × 720, 30 fps | 29.8 (28) | 12 (19) | 48 (61) | 87% |',
    )
    // As many cells as the table has columns.
    const cells = (line: string) => line.split('|').length
    expect(cells(row)).toBe(cells(REPORT_TABLE_HEADER.split('\n')[0]))
  })

  it('marks what the browser did not report, and the boost when it was on', () => {
    const row = reportRow(
      buildReport(
        { ...RESULT, latencyMs: null, cameraFps: null, slowestSecond: null, boostMs: { median: 8.24, p95: 11.6 }, detectMs: { median: 4.26, p95: 6.04 } },
        { ...CONTEXT, renderer: null, engine: 'CPU' },
      ),
    )
    expect(row).toBe(
      '| 2026-12-19 | Edge 143, Windows | not reported | CPU + low-light boost (8.2 ms) | 1280 × 720 | 29.8 (n/a) | 4.3 (6.0) | n/a | 87% |',
    )
  })

  it('keeps the table intact whatever the graphics card is called', () => {
    const row = reportRow(buildReport(RESULT, { ...CONTEXT, renderer: 'Odd | GPU' }))
    expect(row.split('|')).toHaveLength(11)
  })

  it('fits the table in docs/performance.md', () => {
    // The copied rows are pasted there, so its columns must be the ones they fill.
    expect(performanceDoc.replaceAll('\r\n', '\n')).toContain(REPORT_TABLE_HEADER)
  })
})

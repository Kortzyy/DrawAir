// Names the browser, the system and the graphics card for a measurement
// report, so numbers from different browsers and computers can be told
// apart in docs/performance.md. Read from what the browser itself reports;
// nothing is sent anywhere.

/** The browser and its major version, such as "Chrome 143", from its user agent string. */
export function browserOf(userAgent: string): string {
  const rules: Array<[RegExp, string, string?]> = [
    // Browsers built on Chromium name themselves after "Chrome", so they come first.
    [/\bEdg(?:e|A|iOS)?\/(\d+)/, 'Edge'],
    [/\bOPR\/(\d+)/, 'Opera'],
    [/\bSamsungBrowser\/(\d+)/, 'Samsung Internet'],
    [/\bHeadlessChrome\/(\d+)/, 'Chrome', ' (headless)'],
    [/\bCriOS\/(\d+)/, 'Chrome'],
    [/\bFxiOS\/(\d+)/, 'Firefox'],
    [/\bFirefox\/(\d+)/, 'Firefox'],
    [/\bChrome\/(\d+)/, 'Chrome'],
    [/\bVersion\/(\d+(?:\.\d+)?).*\bSafari\//, 'Safari'],
  ]
  for (const [pattern, name, note = ''] of rules) {
    const match = pattern.exec(userAgent)
    if (match) return `${name} ${match[1]}${note}`
  }
  return 'Unknown browser'
}

/** The operating system, such as "Windows", from the user agent string. */
export function systemOf(userAgent: string): string {
  if (/Windows/.test(userAgent)) return 'Windows'
  if (/Android/.test(userAgent)) return 'Android'
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'iOS'
  if (/CrOS/.test(userAgent)) return 'ChromeOS'
  if (/Mac OS X|Macintosh/.test(userAgent)) return 'macOS'
  if (/Linux/.test(userAgent)) return 'Linux'
  return 'Unknown system'
}

/**
 * A short name for the graphics card, from WebGL's renderer string: for
 * example "Intel(R) UHD Graphics 620" from "ANGLE (Intel, Intel(R) UHD
 * Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)". Null when the
 * browser does not say.
 */
export function graphicsOf(renderer: string | null): string | null {
  if (!renderer) return null
  // Firefox rounds some names to a common model and says so.
  let name = renderer.replace(/,\s*or similar$/i, '').trim()
  const angle = /^ANGLE \((.*)\)$/.exec(name)
  if (angle) {
    // "ANGLE (vendor, device, backend)": the device is the part wanted.
    const parts = splitOutsideBrackets(angle[1])
    if (parts.length >= 2) name = parts[1]
  }
  name = name
    .replace(/^ANGLE Metal Renderer:\s*/i, '')
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/\s+Direct3D\d+.*$/i, '')
    .trim()
  return name || renderer
}

/** Splits at commas that are not inside brackets, trimming each part. */
function splitOutsideBrackets(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c === '(') depth++
    else if (c === ')') depth = Math.max(0, depth - 1)
    else if (c === ',' && depth === 0) {
      parts.push(text.slice(start, i).trim())
      start = i + 1
    }
  }
  parts.push(text.slice(start).trim())
  return parts
}

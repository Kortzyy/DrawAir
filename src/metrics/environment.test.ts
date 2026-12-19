import { describe, expect, it } from 'vitest'
import { browserOf, graphicsOf, systemOf } from './environment.ts'

// User agent strings as current browsers send them.
const AGENTS = {
  chromeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  edgeWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0',
  firefoxWindows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',
  operaWindows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 OPR/126.0.0.0',
  safariMac:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15',
  chromeAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  samsungAndroid:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36',
  chromeIphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1',
  firefoxLinux: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
  chromebook:
    'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  headless:
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/143.0.0.0 Safari/537.36',
}

describe('browserOf', () => {
  it.each([
    ['chromeWindows', 'Chrome 143'],
    ['edgeWindows', 'Edge 143'],
    ['firefoxWindows', 'Firefox 146'],
    ['operaWindows', 'Opera 126'],
    ['safariMac', 'Safari 26.1'],
    ['chromeAndroid', 'Chrome 143'],
    ['samsungAndroid', 'Samsung Internet 29'],
    ['chromeIphone', 'Chrome 143'],
    ['firefoxLinux', 'Firefox 146'],
    ['headless', 'Chrome 143 (headless)'],
  ] as const)('names %s as %s', (agent, name) => {
    expect(browserOf(AGENTS[agent])).toBe(name)
  })

  it('says so when it does not know the browser', () => {
    expect(browserOf('curl/8.5.0')).toBe('Unknown browser')
  })
})

describe('systemOf', () => {
  it.each([
    ['chromeWindows', 'Windows'],
    ['safariMac', 'macOS'],
    ['chromeAndroid', 'Android'],
    ['chromeIphone', 'iOS'],
    ['firefoxLinux', 'Linux'],
    ['chromebook', 'ChromeOS'],
  ] as const)('names the system of %s as %s', (agent, name) => {
    expect(systemOf(AGENTS[agent])).toBe(name)
  })

  it('says so when it does not know the system', () => {
    expect(systemOf('curl/8.5.0')).toBe('Unknown system')
  })
})

describe('graphicsOf', () => {
  it.each([
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'NVIDIA GeForce RTX 3060'],
    ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel(R) UHD Graphics 620'],
    ['ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'AMD Radeon(TM) Graphics'],
    ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'Apple M2'],
    ['ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6)', 'Mesa Intel(R) UHD Graphics 620 (KBL GT2)'],
    ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'Vulkan 1.3.0 (SwiftShader Device (Subzero))'],
    ['ANGLE (NVIDIA, NVIDIA GeForce GTX 980 Direct3D11 vs_5_0 ps_5_0), or similar', 'NVIDIA GeForce GTX 980'],
    ['Apple GPU', 'Apple GPU'],
    ['Mali-G78', 'Mali-G78'],
  ])('shortens %s to %s', (renderer, name) => {
    expect(graphicsOf(renderer)).toBe(name)
  })

  it('gives null when the browser does not say', () => {
    expect(graphicsOf(null)).toBeNull()
    expect(graphicsOf('')).toBeNull()
  })
})

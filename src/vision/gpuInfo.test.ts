import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSoftwareRenderer, webglRendererName } from './gpuInfo.ts'

describe('isSoftwareRenderer', () => {
  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
  ])('recognises the software renderer %s', (name) => {
    expect(isSoftwareRenderer(name)).toBe(true)
  })

  it.each([
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
    'Apple M2',
    'Mali-G78',
    'Adreno (TM) 650',
  ])('treats %s as a real GPU', (name) => {
    expect(isSoftwareRenderer(name)).toBe(false)
  })

  it('treats an unknown renderer as a real GPU', () => {
    expect(isSoftwareRenderer(null)).toBe(false)
  })
})

describe('webglRendererName', () => {
  // WebGL constants, as a browser defines them.
  const RENDERER = 0x1f01
  const UNMASKED_RENDERER_WEBGL = 0x9246

  /** A page whose canvas gives a WebGL 2 context reporting `plain`, and `unmasked` through the debug extension. */
  function page({ webgl2 = true, plain, unmasked }: { webgl2?: boolean; plain?: string; unmasked?: string }) {
    const loseContext = vi.fn()
    const gl = {
      RENDERER,
      getParameter: vi.fn((name: number) => (name === RENDERER ? plain : name === UNMASKED_RENDERER_WEBGL ? unmasked : null)),
      getExtension: vi.fn((name: string) => {
        if (name === 'WEBGL_lose_context') return { loseContext }
        if (name === 'WEBGL_debug_renderer_info' && unmasked !== undefined) return { UNMASKED_RENDERER_WEBGL }
        return null
      }),
    }
    const getContext = vi.fn((kind: string) => (kind === 'webgl2' && webgl2 ? gl : null))
    vi.stubGlobal('document', { createElement: () => ({ getContext }) })
    return { loseContext, getContext }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('gives null outside a browser', () => {
    expect(webglRendererName()).toBeNull()
  })

  it('gives null without WebGL 2', () => {
    page({ webgl2: false })
    expect(webglRendererName()).toBeNull()
  })

  it('takes the name a browser such as Firefox reports directly', () => {
    const { loseContext } = page({ plain: 'NVIDIA GeForce GTX 1650/PCIe/SSE2' })
    expect(webglRendererName()).toBe('NVIDIA GeForce GTX 1650/PCIe/SSE2')
    // The test context is let go at once, so it does not count against the page's limit.
    expect(loseContext).toHaveBeenCalledTimes(1)
  })

  it('asks the debug extension when Chromium reports its generic name', () => {
    const { loseContext } = page({ plain: 'WebKit WebGL', unmasked: 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)' })
    const name = webglRendererName()
    expect(name).toMatch(/SwiftShader/)
    expect(isSoftwareRenderer(name)).toBe(true)
    expect(loseContext).toHaveBeenCalledTimes(1)
  })

  it('keeps the generic name when the debug extension is blocked', () => {
    page({ plain: 'WebKit WebGL' })
    expect(webglRendererName()).toBe('WebKit WebGL')
    expect(isSoftwareRenderer('WebKit WebGL')).toBe(false)
  })
})

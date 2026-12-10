// Finds out whether the browser's WebGL runs on a real graphics card.
//
// When a browser has no usable GPU (a virtual machine, a blocked driver, or
// hardware acceleration switched off) it emulates one in software. MediaPipe's
// GPU path is then several times slower than its CPU path, so DrawAir uses the CPU.

const SOFTWARE_RENDERERS = /swiftshader|llvmpipe|softpipe|software|basic render driver/i

export function isSoftwareRenderer(rendererName: string | null): boolean {
  return rendererName !== null && SOFTWARE_RENDERERS.test(rendererName)
}

/** The WebGL renderer's name, or null if WebGL 2 is not available. */
export function webglRendererName(): string | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2')
  if (!gl) return null
  try {
    // Firefox reports the real name directly; Chromium-based browsers report a
    // generic name and need the debug extension.
    const plain = String(gl.getParameter(gl.RENDERER))
    if (!/^webkit webgl$/i.test(plain)) return plain
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : plain
  } finally {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}

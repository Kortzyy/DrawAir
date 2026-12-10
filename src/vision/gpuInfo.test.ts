import { describe, expect, it } from 'vitest'
import { isSoftwareRenderer } from './gpuInfo.ts'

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

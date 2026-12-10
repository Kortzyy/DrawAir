/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T

// The MediaPipe runtime is served from /mediapipe/<version>/ (see
// scripts/copy-mediapipe-wasm.mjs). The app reads the same version here, so the
// JavaScript and the WebAssembly files always come from one release.
const mediapipe = readJson<{ version: string }>('./node_modules/@mediapipe/tasks-vision/package.json')

// `vite preview` sends the same security headers as Vercel (vercel.json), so a
// local production check behaves like the deployed site.
interface VercelConfig {
  headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
}
const siteHeaders = Object.fromEntries(
  (readJson<VercelConfig>('./vercel.json').headers.find((rule) => rule.source === '/(.*)')?.headers ?? []).map(
    ({ key, value }) => [key, value],
  ),
)

// Vercel detects Vite, runs `npm run build` and serves the `dist/` folder.
// DrawAir is a fully static site: no server code, no API keys.
export default defineConfig({
  plugins: [react()],
  define: {
    __MEDIAPIPE_VERSION__: JSON.stringify(mediapipe.version),
  },
  preview: {
    headers: siteHeaders,
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})

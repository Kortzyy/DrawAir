// Copies MediaPipe's WebAssembly runtime from node_modules into public/,
// so the app serves it itself instead of loading it from a CDN.
// The files are generated from the installed package, so they are not committed.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pkgDir = join(root, 'node_modules', '@mediapipe', 'tasks-vision')
const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))

// Versioned folder: a new MediaPipe version gets a new URL, so browsers never
// mix an old .wasm file with a new .js loader.
const outDir = join(root, 'public', 'mediapipe', version)
// The runtime is Apache-2.0: its license and notice travel with it.
const files = ['wasm/vision_wasm_internal.js', 'wasm/vision_wasm_internal.wasm', 'LICENSE', 'NOTICE']

mkdirSync(outDir, { recursive: true })
for (const file of files) {
  const from = join(pkgDir, file)
  if (!existsSync(from)) {
    console.error(`MediaPipe file missing: ${from}. Run npm install first.`)
    process.exit(1)
  }
  copyFileSync(from, join(outDir, file.replace('wasm/', '')))
}
console.log(`MediaPipe ${version} runtime copied to public/mediapipe/${version}/`)

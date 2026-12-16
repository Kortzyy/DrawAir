// Copies the runtimes DrawAir serves itself from node_modules into public/,
// so the app never loads code from a CDN:
//   - MediaPipe's WebAssembly runtime, for hand tracking;
//   - OpenCV.js, for the optional low-light boost (loaded only when it is on).
// The files are generated from the installed packages, so they are not committed.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

/**
 * Copies `files` (paths inside the package) to public/<folder>/<version>/.
 * The folder is versioned: a new release gets a new URL, so browsers never mix
 * files from two releases and the files can be cached for good.
 */
function copyRuntime(packageName, folder, files) {
  const pkgDir = join(root, 'node_modules', ...packageName.split('/'))
  const { version } = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
  const outDir = join(root, 'public', folder, version)
  mkdirSync(outDir, { recursive: true })
  for (const [from, to] of files) {
    const source = join(pkgDir, from)
    if (!existsSync(source)) {
      console.error(`${packageName} file missing: ${source}. Run npm install first.`)
      process.exit(1)
    }
    copyFileSync(source, join(outDir, to))
  }
  console.log(`${packageName} ${version} copied to public/${folder}/${version}/`)
}

// Both are Apache-2.0: their license (and notice) travel with them.
copyRuntime('@mediapipe/tasks-vision', 'mediapipe', [
  ['wasm/vision_wasm_internal.js', 'vision_wasm_internal.js'],
  ['wasm/vision_wasm_internal.wasm', 'vision_wasm_internal.wasm'],
  ['LICENSE', 'LICENSE'],
  ['NOTICE', 'NOTICE'],
])
copyRuntime('@techstark/opencv-js', 'opencv', [
  ['dist/opencv.js', 'opencv.js'],
  ['LICENSE', 'LICENSE'],
])

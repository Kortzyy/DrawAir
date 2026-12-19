/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T

// MediaPipe's runtime is served from /mediapipe/<version>/ and OpenCV.js from
// /opencv/<version>/ (see scripts/copy-runtime-files.mjs). The app reads the
// same versions here, so it always asks for the files that were copied.
const mediapipe = readJson<{ version: string }>('./node_modules/@mediapipe/tasks-vision/package.json')
const opencv = readJson<{ version: string }>('./node_modules/@techstark/opencv-js/package.json')

/**
 * `vite preview` sends the same headers as Vercel (vercel.json), path by path,
 * so a local production check behaves like the deployed site. The sources in
 * vercel.json are written so that they also read as regular expressions.
 */
function vercelHeaders(): Plugin {
  interface VercelConfig {
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>
  }
  const rules = readJson<VercelConfig>('./vercel.json').headers.map((rule) => ({
    pattern: new RegExp(`^${rule.source}$`),
    headers: rule.headers,
  }))
  return {
    name: 'drawair:vercel-headers',
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURI((request.url ?? '/').split('?')[0])
        for (const rule of rules) {
          if (!rule.pattern.test(path)) continue
          for (const { key, value } of rule.headers) response.setHeader(key, value)
        }
        next()
      })
    },
  }
}

// Vercel detects Vite, runs `npm run build` and serves the `dist/` folder.
// DrawAir is a fully static site: no server code, no API keys.
export default defineConfig({
  plugins: [
    react(),
    vercelHeaders(),
    // Offline use and install. The service worker keeps the app itself from the
    // first visit, and the large files (hand tracking, the models, OpenCV) the
    // first time they are used, so a visit to the home page stays small.
    VitePWA({
      registerType: 'prompt',
      // Registered from the app (src/app/useAppUpdates.ts): the security policy
      // allows no inline scripts.
      injectRegister: false,
      // The icons are in the precache list already (globPatterns).
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'DrawAir – Virtual Air Drawing',
        short_name: 'DrawAir',
        description: 'Draw and write in the air with your hands, using your webcam and on-device hand tracking.',
        lang: 'en',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0A0E27',
        background_color: '#0A0E27',
        categories: ['art', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The manifest itself is added by the plugin.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Kept the first time they are used instead (see runtimeCaching).
        globIgnores: ['mediapipe/**', 'models/**', 'opencv/**'],
        // File names under assets/ carry a hash of their content already.
        dontCacheBustURLsMatching: /^assets\//,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // On the first visit, take over the page at once, so the files the
        // workspace loads next are kept too. Updates still wait for Reload.
        clientsClaim: true,
        runtimeCaching: [
          {
            // Versioned folders: a file there never changes.
            urlPattern: ({ sameOrigin, url }) =>
              sameOrigin && (url.pathname.startsWith('/mediapipe/') || url.pathname.startsWith('/opencv/')),
            handler: 'CacheFirst',
            options: {
              cacheName: 'drawair-runtimes',
              expiration: { maxEntries: 12, purgeOnQuotaError: true },
            },
          },
          {
            // The models keep their names when they are updated: use the kept
            // copy at once, and fetch a fresh one for next time.
            urlPattern: ({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith('/models/'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'drawair-models',
              expiration: { maxEntries: 8, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
  define: {
    __MEDIAPIPE_VERSION__: JSON.stringify(mediapipe.version),
    __OPENCV_VERSION__: JSON.stringify(opencv.version),
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
    // npm run coverage: which lines the unit tests run (docs/testing.md).
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // The tests themselves, and the data and stand-ins only they use.
      exclude: [
        'src/**/*.test.ts',
        'src/gestures/sampleHands.ts',
        'src/gestures/syntheticHand.ts',
        'src/drawing/recordingContext.ts',
      ],
      reporter: ['text-summary', 'html'],
    },
  },
})

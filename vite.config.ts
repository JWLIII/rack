import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';

// The site is served from https://<user>.github.io/<repo>/, so assets use that base path.
// Plate lives on the same address under /plate/, so everything here is scoped to our own path.
const base = process.env.BASE_PATH || '/rack/';

export default defineConfig({
  base,
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['icons/*.png', 'splash/*.png'],
      manifest: {
        id: base,
        name: 'Rack',
        short_name: 'Rack',
        description: 'Plan and track workouts',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f2f2f7',
        theme_color: '#f2f2f7',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Our own cache prefix. Workbox also adds the /rack/ scope to every cache name and only
        // ever cleans up caches for its own scope, so Plate's caches are never touched.
        cacheId: 'rack',
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'],
        globIgnores: ['splash/**'],
        navigateFallback: 'index.html',
        runtimeCaching: []
      }
    })
  ],
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: { include: ['tests/**/*.test.ts'], environment: 'happy-dom' }
});

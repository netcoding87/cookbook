import 'dotenv/config'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { TanStackNitroPWAPlugin } from '@vite-pwa/tanstack/vite/nitro'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    // Applies pending migrations before the production server answers.
    nitro({ plugins: ['./src/db/migrate-on-start.plugin.ts'] }),
    tanstackStart(),
    react(),
    TanStackNitroPWAPlugin({
      devOptions: { enabled: false },
      // The app is online-only: no navigate fallback and no runtime caching,
      // so authenticated APIs, ElectricSQL sync, and /share/* responses are
      // never intercepted or stored by the service worker.
      generateSW: { navigateFallback: null },
      manifest: {
        background_color: '#ffffff',
        display: 'standalone',
        icons: [
          { sizes: '64x64', src: 'pwa-64x64.png', type: 'image/png' },
          { sizes: '192x192', src: 'pwa-192x192.png', type: 'image/png' },
          { sizes: '512x512', src: 'pwa-512x512.png', type: 'image/png' },
          {
            purpose: 'maskable',
            sizes: '512x512',
            src: 'maskable-icon-512x512.png',
            type: 'image/png',
          },
        ],
        lang: 'de',
        name: 'Cookbook',
        short_name: 'Cookbook',
        start_url: '/',
        theme_color: '#ca6041',
      },
      registerType: 'autoUpdate',
    }),
  ],
  resolve: { tsconfigPaths: true },
  server: { port: 5371 },
})

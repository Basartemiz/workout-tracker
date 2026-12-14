import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative base so the same build works on Vercel (/) and GitHub Pages (/repo-name/).
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Antrenman',
        short_name: 'Antrenman',
        description: 'Workout, progressive overload and body-weight tracker',
        lang: 'tr',
        // No start_url on purpose: the home-screen app then opens at the exact address it was added from (WebKit
        // and Chrome use the page's address when start_url is missing), so a ?sync= link survives "Add to Home
        // Screen" on iPhone. Set to undefined because the plugin would otherwise fill in its own start_url.
        start_url: undefined,
        scope: '.',
        display: 'standalone',
        background_color: '#111827',
        theme_color: '#111827',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})

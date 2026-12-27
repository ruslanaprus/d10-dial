import { svelte } from '@sveltejs/vite-plugin-svelte';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const pages = mode === 'pages';
  const base = pages ? '/d10-dial/' : '/';
  return {
    base,
    build: {
      outDir: pages ? 'dist-pages' : 'dist',
      license: { fileName: 'third-party-notices.txt' }
    },
    plugins: [svelte(), VitePWA({
      registerType: 'prompt',
      // The Workbox glob below already covers every icon in the production build.
      includeManifestIcons: false,
      manifest: {
        id: base, name: 'D10 — Decimal Dial', short_name: 'D10',
        description: 'A quieter measure of your day. Your personal, offline decimal clock.',
        theme_color: '#f4f1e9', background_color: '#f4f1e9',
        display: 'standalone', start_url: base, scope: base,
        icons: [
          { src: base + 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: base + 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: base + 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}', 'third-party-notices.txt'],
        navigateFallback: base + 'index.html'
      }
    })],
    test: { include: ['src/**/*.test.ts'] }
  };
});

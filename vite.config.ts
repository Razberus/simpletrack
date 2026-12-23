import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { CHANGELOG } from './src/domain/changelog';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  base: '/simpletrack/',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    {
      // Описание версии для окна «Вышла новая версия»; в офлайн-кэш не входит.
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(CHANGELOG[0]) });
      },
    },
    VitePWA({
      registerType: 'prompt',
      manifest: {
        name: 'SimpleTrack',
        short_name: 'SimpleTrack',
        description: 'Личный дневник питания',
        lang: 'ru',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#ffffff',
        theme_color: '#1b7f4b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png}'] },
    }),
  ],
});

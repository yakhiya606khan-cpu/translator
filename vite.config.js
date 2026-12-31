import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/translator/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Smart Voice & WhatsApp Translator',
        short_name: 'Translator',
        description: 'Exact Voice Typing & Manual Translate App with Roman Urdu, Sahi Urdu & WhatsApp Bridge',
        theme_color: '#4f46e5',
        background_color: '#f0f4ff',
        display: 'standalone',
        orientation: 'any',
        start_url: '/translator/',
        scope: '/translator/',
        icons: [
          {
            src: 'icon.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          },
          {
            src: 'icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ]
});
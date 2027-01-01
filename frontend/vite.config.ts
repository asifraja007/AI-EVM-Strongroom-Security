import { defineConfig } from 'vitest/config'
import { brand } from './src/config/brand'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// Use the same public identity in the initial HTML, installed app and React.
const manifest = JSON.stringify({
  name: brand.name,
  short_name: brand.name,
  description: brand.description,
  theme_color: brand.theme,
  background_color: brand.theme,
  display: 'standalone',
  start_url: '/',
  icons: [{ src: brand.symbol, sizes: 'any', type: 'image/svg+xml' }],
})
const identity: Plugin = {
  name: 'app-identity',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace(/{{(\w+)}}/g, (_, key: keyof typeof brand) => brand[key]),
  },
  configureServer(server) {
    server.middlewares.use('/manifest.webmanifest', (_req, res) => {
      res.setHeader('Content-Type', 'application/manifest+json')
      res.end(manifest)
    })
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest })
  },
}
const port = process.env.MAT_TEST_PORT || '8000'
const proxy = {
  '/api': 'http://127.0.0.1:' + port,
  '/ws': { target: 'ws://127.0.0.1:' + port, ws: true },
}
export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [identity, react(), tailwindcss()],
  optimizeDeps: {
    entries: ['src/main.tsx', 'src/**/*.tsx'],
    include: [
      'zustand',
      'zustand/middleware',
      'react-hook-form',
      '@hookform/resolvers/zod',
      '@radix-ui/react-dialog',
      'recharts',
    ],
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.{ts,tsx}'] },
})

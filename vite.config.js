import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Fixed port so Django's CORS setting (backend/.env) matches it.
  // 5180, not Vite's usual 5173: another project on this machine uses 5173.
  server: {
    port: 5180,
    strictPort: true,
    // Vite passes /api calls on to Django, so the browser only ever talks to
    // this one address. That lets a single tunnel link (see below) reach both.
    proxy: { '/api': { target: 'http://127.0.0.1:8001', changeOrigin: true } },
    // Allow visits through a temporary Cloudflare tunnel link (*.trycloudflare.com).
    allowedHosts: ['.trycloudflare.com'],
  },
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Fixed port so Django's CORS setting (backend/.env) matches it.
  // 5180, not Vite's usual 5173: another project on this machine uses 5173.
  server: {
    port: 5180,
    strictPort: true,
    // With VITE_API_URL empty, Vite passes /api calls on to Django on port 8001
    // (start it with: python manage.py runserver 8001). No public tunnel hosts are
    // allowed here: the dev site must not be reachable from the internet.
    proxy: { '/api': { target: 'http://127.0.0.1:8001', changeOrigin: true } },
  },
})

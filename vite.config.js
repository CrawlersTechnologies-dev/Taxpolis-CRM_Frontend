import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Fixed port so Django's CORS setting (backend/.env) matches it.
  // 5180, not Vite's usual 5173: another project on this machine uses 5173.
  server: { port: 5180, strictPort: true },
})

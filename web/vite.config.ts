import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// `npm run dev` proxies the API to a running dashboard/server.py (default port 8765, override with MRS_API).
const api = process.env.MRS_API || 'http://127.0.0.1:8765'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  base: '/',
  server: { proxy: { '/api': api, '/files': api, '/sfiles': api } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 },
})

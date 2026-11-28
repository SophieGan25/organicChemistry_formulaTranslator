import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // relative asset paths, so the same build works at any URL (GitHub Pages serves under /<repo>/)
  base: './',
  plugins: [react()],
})

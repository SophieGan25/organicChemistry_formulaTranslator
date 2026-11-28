import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // relative asset paths, so the same build works at any URL (GitHub Pages serves under /<repo>/)
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    // the isomer tests check time limits, so test files must not compete for the CPU
    fileParallelism: false,
  },
})

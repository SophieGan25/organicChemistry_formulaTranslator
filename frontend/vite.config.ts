import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'
import { cpSync } from 'node:fs'

// the JSME drawing editor is served from the app's own files (public/jsme), never from another server
cpSync('node_modules/jsme-editor', 'public/jsme', { recursive: true })

// https://vite.dev/config/
export default defineConfig({
  // relative asset paths, so the same build works at any URL (GitHub Pages serves under /<repo>/)
  base: './',
  plugins: [react(), tailwindcss()],
  test: {
    // the isomer tests check time limits, so test files must not compete for the CPU
    fileParallelism: false,
    // e2e/ holds the Playwright tests (npm run e2e)
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
})

/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: './',
  server: {
    host: true,        // 0.0.0.0: todas las interfaces de red
    port: 8800,
    strictPort: true,  // si 8800 está ocupado, falla en vez de cambiar de puerto
  },
  preview: {           // igual para `npm run preview` (versión compilada)
    host: true,
    port: 8800,
    strictPort: true,
  },
  test: { environment: 'node' },
})

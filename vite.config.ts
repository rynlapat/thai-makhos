import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [svelte()],
  build: { outDir: 'dist' },
  server: { proxy: { '/api': { target: 'http://localhost:8790', ws: true } } },
})

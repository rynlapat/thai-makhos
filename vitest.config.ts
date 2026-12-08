import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', environment: 'node', include: ['shared/**/*.test.ts'] } },
      { plugins: [svelte()], test: { name: 'web', environment: 'node', include: ['src/**/*.test.ts'] } },
    ],
  },
})

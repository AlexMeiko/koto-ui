import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  root: resolve(__dirname, 'playground'),
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      'koto-ui': resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5178,
  },
})

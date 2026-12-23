import { resolve } from 'node:path'
import vue from '@vitejs/plugin-vue'
import dts from 'vite-plugin-dts'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue(),
    dts({
      include: ['src/**/*.ts', 'src/**/*.d.ts', 'src/**/*.vue'],
      exclude: ['src/**/*.spec.ts'],
      outDir: 'dist',
      tsconfigPath: './tsconfig.json',
      copyDtsFiles: true,
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        'core/index': resolve(__dirname, 'src/core/index.ts'),
        'chat/index': resolve(__dirname, 'src/chat/index.ts'),
        'markdown/index': resolve(__dirname, 'src/markdown/index.ts'),
        'theme/index': resolve(__dirname, 'src/theme/index.ts'),
        'ui/index': resolve(__dirname, 'src/ui/index.ts'),
        resolver: resolve(__dirname, 'src/resolver.ts'),
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    rollupOptions: {
      external: (id) =>
        id === 'vue'
        || id === 'dompurify'
        || id === 'katex'
        || id === 'lucide-vue-next'
        || id === 'markdown-it'
        || id === 'shiki'
        || id.startsWith('shiki/')
        || id.startsWith('katex/'),
      output: {
        assetFileNames: (assetInfo) => {
          if (assetInfo.names?.some((n) => n.endsWith('.css'))) {
            return 'style.css'
          }
          return 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
})

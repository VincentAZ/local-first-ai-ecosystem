import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Builds a classic (non-module) bundle so the result can be inlined into one HTML file
// that opens straight from disk (file://), where browsers refuse to load module scripts.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist-standalone',
    modulePreload: false,
    chunkSizeWarningLimit: 2500,
    // Inline every asset (the fonts) so no separate files or network requests are needed.
    assetsInlineLimit: 10_000_000,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'assets/app.js',
        assetFileNames: 'assets/app[extname]',
      },
    },
  },
})

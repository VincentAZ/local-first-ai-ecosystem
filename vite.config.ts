import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative base + fixed asset names so the build can be hosted from any folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 2500,
    // Inline every asset (the fonts) so no separate files or network requests are needed.
    assetsInlineLimit: 10_000_000,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/app[extname]',
      },
    },
  },
})

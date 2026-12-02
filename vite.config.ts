import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths work on GitHub Pages (/DigDigMars/), locally, and inside Capacitor.
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});

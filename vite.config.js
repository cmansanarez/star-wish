import { defineConfig } from 'vite';

export default defineConfig({
  // Relative URLs, so the card works from any folder on any static host.
  base: './',
  build: {
    target: 'es2020',
    // Keep compiled code apart from the hand-editable assets/ folder.
    assetsDir: 'app',
    chunkSizeWarningLimit: 800
  }
});

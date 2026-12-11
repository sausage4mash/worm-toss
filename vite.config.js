import { defineConfig } from 'vite';

// Allow browsers to keep Three.js cached across game updates.
export default defineConfig({
  // Keep asset paths valid at both the site root and /worm-toss/.
  base: './',
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three'] } }
    }
  }
});

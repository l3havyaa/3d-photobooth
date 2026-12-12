import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    // Keep hashed build output away from /public/assets (served as-is).
    assetsDir: '_app',
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] },
      },
    },
  },
  worker: { format: 'es' },
});

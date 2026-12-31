import { defineConfig } from 'vite';

// Hive 3D is served by FreeHive at /hive3d/. The dev server proxies API calls
// to a running FreeHive dashboard (default http://127.0.0.1:8787).
const apiTarget = process.env.FH_WEB_ORIGIN || 'http://127.0.0.1:8787';

export default defineConfig({
  base: '/hive3d/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    target: 'es2020',
  },
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});

import { defineConfig } from 'vite';

// A separate offline build: no Cloudflare worker, routes, AI or deployment.
export default defineConfig({
  define: {
    __LEO_AI_ENABLED__: 'false',
    __LEO_BUILD__: JSON.stringify({ branch: 'android', commit: process.env.GITHUB_SHA ?? 'local', builtAt: new Date().toISOString() }),
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.1.0'),
  },
  build: {
    outDir: 'mobile/android/www',
    emptyOutDir: true,
    chunkSizeWarningLimit: 1200,
  },
});

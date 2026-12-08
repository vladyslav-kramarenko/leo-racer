import { defineConfig } from 'vite';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig(({ command, isPreview }) => {
  // AI is an opt-in local development feature; production builds can never enable it.
  const aiDev = command === 'serve' && !isPreview && process.env.LEO_AI_DEV === '1';
  // The public production build is indexable. Local and DEV builds keep the source noindex.
  const ciBranch = process.env.WORKERS_CI_BRANCH;
  const indexable = command === 'build' && !process.env.CLOUDFLARE_ENV && (!ciBranch || ciBranch === 'main');
  return {
    plugins: [
      cloudflare({ configPath: aiDev ? 'wrangler.ai-dev.jsonc' : 'wrangler.jsonc' }),
      {
        name: 'leo-robots',
        transformIndexHtml(html: string) {
          return indexable
            ? html.replace('name="robots" content="noindex, nofollow"', 'name="robots" content="index, follow, max-image-preview:large"')
            : html;
        },
      },
    ],
    define: {
      __LEO_BUILD__: JSON.stringify({ branch: ciBranch ?? process.env.GITHUB_HEAD_REF ?? process.env.GITHUB_REF_NAME ?? 'local',
        commit: process.env.WORKERS_CI_COMMIT_SHA ?? process.env.GITHUB_SHA ?? 'unknown', builtAt: new Date().toISOString() }),
      __LEO_AI_ENABLED__: JSON.stringify(aiDev),
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0.0.0'),
    },
    build: {
      chunkSizeWarningLimit: 1200,
    },
  };
});

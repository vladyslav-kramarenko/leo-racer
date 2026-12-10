import { error } from './http';
import { handleHealth } from './routes/health';
interface PublicEnv { ASSETS: Fetcher }
const DEV_HOST = 'dev.leo-racer.kramarenko.info';
const devAiAgents = ['OAI-SearchBot', 'GPTBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'Amazonbot'];
const devRobots = devAiAgents.map(agent => `User-agent: ${agent}\nDisallow: /\n`).join('\n') + '\nUser-agent: *\nAllow: /\n';
/** Public release has no AI provider, database or drawing upload route. */
export default {
  async fetch(request: Request, env: PublicEnv): Promise<Response> {
    const { pathname, hostname } = new URL(request.url);
    // DEV-only advisory crawl policy. Googlebot can still read HTML noindex.
    if (hostname === DEV_HOST && pathname === '/robots.txt' && (request.method === 'GET' || request.method === 'HEAD')) {
      return new Response(request.method === 'HEAD' ? null : devRobots, {
        headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
      });
    }
    if (pathname === '/api/v1/health' && request.method === 'GET') return handleHealth();
    if (pathname.startsWith('/api/')) return error(404, 'not_found', 'Not found.');
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<PublicEnv>;

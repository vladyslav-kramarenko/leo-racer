import { error } from './http';
import { handleHealth } from './routes/health';
interface PublicEnv { ASSETS: Fetcher }
const PROD_HOST = 'leo-racer.kramarenko.info';
const productionRobots = 'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://leo-racer.kramarenko.info/sitemap.xml\n';
const productionSitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>https://leo-racer.kramarenko.info/</loc></url>\n</urlset>\n';
const DEV_HOST = 'dev.leo-racer.kramarenko.info';
const devAiAgents = ['OAI-SearchBot', 'GPTBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Meta-ExternalAgent', 'Meta-ExternalFetcher', 'Amazonbot'];
const devRobots = devAiAgents.map(agent => `User-agent: ${agent}\nDisallow: /\n`).join('\n') + '\nUser-agent: *\nAllow: /\n';
/** Public release has no AI provider, database or drawing upload route. */
export default {
  async fetch(request: Request, env: PublicEnv): Promise<Response> {
    const { pathname, hostname } = new URL(request.url);
    if (pathname === '/sitemap.xml' || pathname === '/robots.txt') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
      }
      if (pathname === '/sitemap.xml') {
        if (hostname !== PROD_HOST) return new Response(null, { status: 404 });
        return new Response(request.method === 'HEAD' ? null : productionSitemap, {
          headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        });
      }
      if (hostname === PROD_HOST) {
        return new Response(request.method === 'HEAD' ? null : productionRobots, {
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        });
      }
    }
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

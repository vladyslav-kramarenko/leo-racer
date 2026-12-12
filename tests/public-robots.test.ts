import { describe, expect, it, vi } from 'vitest';
import worker from '../worker/public';

const assets = () => {
  const fetch = vi.fn(async (_request: Request) => new Response('asset response'));
  const env = { ASSETS: { fetch } } as unknown as Parameters<typeof worker.fetch>[1];
  return { env, fetch };
};

describe('DEV crawler policy', () => {
  it('limits AI crawlers on the exact DEV host without denying Googlebot', async () => {
    const { env, fetch } = assets();
    const response = await worker.fetch(new Request('https://dev.leo-racer.kramarenko.info/robots.txt'), env);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/plain');
    const robots = await response.text();
    expect(robots).toContain('User-agent: OAI-SearchBot\nDisallow: /');
    expect(robots).toContain('User-agent: GPTBot\nDisallow: /');
    expect(robots).toContain('User-agent: *\nAllow: /');
    expect(robots).not.toContain('User-agent: Googlebot\nDisallow: /');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('supports HEAD without returning a body', async () => {
    const { env } = assets();
    const response = await worker.fetch(new Request('https://dev.leo-racer.kramarenko.info/robots.txt', { method: 'HEAD' }), env);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('');
  });

  it('does not replace production robots or normal DEV assets', async () => {
    const { env, fetch } = assets();
    for (const url of ['https://leo-racer.kramarenko.info/robots.txt', 'https://dev.leo-racer.kramarenko.info/']) {
      const request = new Request(url);
      expect(await (await worker.fetch(request, env)).text()).toBe('asset response');
      expect(fetch).toHaveBeenCalledWith(request);
    }
  });
});

/** Adult-only, anonymous feedback. Fail closed unless all server bindings exist. */
export interface FeedbackEnv {
  FEEDBACK_SITE_KEY?: string;
  FEEDBACK_SECRET_KEY?: string;
  FEEDBACK_FROM?: string;
  FEEDBACK_EMAIL?: { send(message: { to: string; from: string; subject: string; text: string }): Promise<unknown> };
  FEEDBACK_LIMIT?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}
const RECIPIENT = 'contact@kramarenko.info';
const HOSTS = new Set(['leo-racer.kramarenko.info', 'dev.leo-racer.kramarenko.info']);
const CATEGORIES = ['experience', 'bug', 'wheel', 'idea', 'other'];
const DEVICES = ['', 'desktop', 'tablet', 'phone', 'other'];
const CONTROLS = ['', 'keyboard', 'wheel', 'tilt', 'gamepad', 'touch', 'other'];
const MAX_BYTES = 8192;
function reply(status: number, data: object): Response {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
function configured(env: FeedbackEnv): boolean {
  return Boolean(env.FEEDBACK_SITE_KEY && env.FEEDBACK_SECRET_KEY && env.FEEDBACK_FROM && env.FEEDBACK_EMAIL && env.FEEDBACK_LIMIT);
}
export function feedbackConfig(request: Request, env: FeedbackEnv): Response {
  if (!HOSTS.has(new URL(request.url).hostname) || !configured(env)) return reply(503, { error: 'unavailable' });
  return reply(200, { sitekey: env.FEEDBACK_SITE_KEY });
}
async function boundedJson(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('Content-Length')) > MAX_BYTES || !request.body) throw new Error('invalid size');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0; let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BYTES) { await reader.cancel(); throw new Error('invalid size'); }
      text += decoder.decode(value, { stream: true });
    }
    const parsed: unknown = JSON.parse(text + decoder.decode());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('invalid JSON');
    return parsed as Record<string, unknown>;
  } finally { reader.releaseLock(); }
}
export async function handleFeedback(request: Request, env: FeedbackEnv): Promise<Response> {
  const url = new URL(request.url);
  if (!HOSTS.has(url.hostname) || !configured(env)) return reply(503, { error: 'unavailable' });
  if (request.headers.get('Origin') !== url.origin || request.headers.get('Content-Type')?.split(';')[0].trim() !== 'application/json') return reply(403, { error: 'invalid request' });
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return reply(403, { error: 'invalid request' });
  try {
    // The Cloudflare limiter uses the IP transiently; it is not included in emails or stored by the app.
    if (!(await env.FEEDBACK_LIMIT!.limit({ key: ip })).success) return reply(429, { error: 'rate limited' });
    let data: Record<string, unknown>;
    try { data = await boundedJson(request); } catch { return reply(400, { error: 'invalid request' }); }
    const { adult, category, device, controls, message, website, token } = data;
    if (adult !== true || website !== '' || typeof category !== 'string' || !CATEGORIES.includes(category) ||
        typeof device !== 'string' || !DEVICES.includes(device) || typeof controls !== 'string' || !CONTROLS.includes(controls) ||
        typeof message !== 'string' || message.trim().length < 10 || message.length > 1500 ||
        typeof token !== 'string' || !token || token.length > 2048) return reply(400, { error: 'invalid request' });
    const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', body: new URLSearchParams({ secret: env.FEEDBACK_SECRET_KEY!, response: token }),
    });
    if (!verify.ok) return reply(503, { error: 'verification unavailable' });
    const result = await verify.json() as { success?: boolean; hostname?: string; action?: string };
    if (result.success !== true || result.hostname !== url.hostname || result.action !== 'parent_feedback') return reply(403, { error: 'verification failed' });
    await env.FEEDBACK_EMAIL!.send({
      to: RECIPIENT, from: env.FEEDBACK_FROM!,
      subject: '[Leo Racer Feedback] ' + category,
      text: ['Source: ' + url.hostname, 'Topic: ' + category, 'Device: ' + (device || 'not specified'), 'Controls: ' + (controls || 'not specified'), '', message.trim()].join('\n'),
    });
    return reply(200, { ok: true });
  } catch { return reply(503, { error: 'temporarily unavailable' }); }
}

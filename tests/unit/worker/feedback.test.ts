import { describe, expect, it, vi, afterEach } from 'vitest';
import { handleFeedback, feedbackConfig, type FeedbackEnv } from '../../../worker/routes/feedback';
const host = 'leo-racer.kramarenko.info';
const origin = 'https://' + host;
const valid = { adult: true, message: 'Please add more buses.', website: '', token: 'token' };
function request(body: object, requestOrigin = origin): Request {
  return new Request(origin + '/api/v1/feedback', { method: 'POST', headers: { Origin: requestOrigin, 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.1' }, body: JSON.stringify(body) });
}
function setup(success = true) {
  const send = vi.fn(async () => ({}));
  const env: FeedbackEnv = { FEEDBACK_SITE_KEY: 'site', FEEDBACK_SECRET_KEY: 'secret', FEEDBACK_FROM: 'sender@example.com', FEEDBACK_EMAIL: { send }, FEEDBACK_LIMIT: { limit: async () => ({ success }) } };
  return { env, send };
}
afterEach(() => vi.unstubAllGlobals());
describe('protected parent feedback', () => {
  it('fails closed without bindings', async () => { expect((await handleFeedback(request(valid), {})).status).toBe(503); expect(feedbackConfig(request(valid), {}).status).toBe(503); });
  it('rejects bots, children, invalid origin and oversized input', async () => {
    const { env, send } = setup();
    expect((await handleFeedback(request({ ...valid, website: 'spam' }), env)).status).toBe(400);
    expect((await handleFeedback(request({ ...valid, adult: false }), env)).status).toBe(400);
    expect((await handleFeedback(request(valid, 'https://other.example'), env)).status).toBe(403);
    expect((await handleFeedback(request({ ...valid, message: 'a'.repeat(9000) }), env)).status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });
  it('rejects rate-limited requests', async () => { const { env, send } = setup(false); expect((await handleFeedback(request(valid), env)).status).toBe(429); expect(send).not.toHaveBeenCalled(); });
  it('requires successful verification with matching action and hostname', async () => {
    const { env, send } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: true, hostname: 'other.example', action: 'parent_feedback' })));
    expect((await handleFeedback(request(valid), env)).status).toBe(403); expect(send).not.toHaveBeenCalled();
  });
  it('sends only to the fixed recipient after verification', async () => {
    const { env, send } = setup();
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: true, hostname: host, action: 'parent_feedback' })));
    expect((await handleFeedback(request(valid), env)).status).toBe(200);
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'contact@kramarenko.info', subject: '[Leo Racer Feedback]' }));
    expect(JSON.stringify(send.mock.calls)).not.toContain('192.0.2.1');
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ text: 'Source: ' + host + '\n\nPlease add more buses.' }));
  });
});

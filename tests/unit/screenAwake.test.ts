import { describe, expect, it, vi } from 'vitest';
import { ScreenAwake } from '../../src/game/ScreenAwake';

class FakeLock extends EventTarget {
  released = false;
  type = 'screen' as const;
  onrelease = null;
  async release() {
    this.released = true;
    this.dispatchEvent(new Event('release'));
  }
}
const settle = async () => { await Promise.resolve(); await Promise.resolve(); };
describe('screen wake lock', () => {
  it('keeps one lock during play, releases at pause, reacquires on resume', async () => {
    const first = new FakeLock();
    const next = new FakeLock();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(next);
    const status = vi.fn();
    const screen = new ScreenAwake(request, status);
    screen.setActive(true);
    screen.setActive(true);
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
    expect(status).toHaveBeenLastCalledWith('active');
    screen.setActive(false);
    expect(first.released).toBe(true);
    expect(status).toHaveBeenLastCalledWith('idle');
    screen.setActive(true);
    await settle();
    expect(request).toHaveBeenCalledTimes(2);
    expect(status).toHaveBeenLastCalledWith('active');
  });

  it('releases a pending lock if the game goes into background', async () => {
    const lock = new FakeLock();
    let finish!: (lock: FakeLock) => void;
    const request = vi.fn(() => new Promise<FakeLock>(resolve => { finish = resolve; }));
    const screen = new ScreenAwake(request, vi.fn());
    screen.setActive(true);
    screen.setActive(false);
    finish(lock);
    await settle();
    expect(lock.released).toBe(true);
  });

  it('handles browser revocation and permits a later retry', async () => {
    const lock = new FakeLock();
    const request = vi.fn().mockResolvedValueOnce(lock).mockResolvedValueOnce(new FakeLock());
    const status = vi.fn();
    const screen = new ScreenAwake(request, status);
    screen.setActive(true);
    await settle();
    await lock.release();
    expect(status).toHaveBeenLastCalledWith('released');
    screen.retry();
    await settle();
    expect(status).toHaveBeenLastCalledWith('active');
  });

  it('does not break play when the API is missing or permission is denied', async () => {
    const status = vi.fn();
    new ScreenAwake(undefined, status).setActive(true);
    expect(status).toHaveBeenLastCalledWith('unsupported');
    const screen = new ScreenAwake(vi.fn().mockRejectedValue(new Error('Denied')), status);
    screen.setActive(true);
    await settle();
    expect(status).toHaveBeenLastCalledWith('unavailable');
  });
});

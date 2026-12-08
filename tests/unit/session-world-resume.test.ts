import { describe, expect, it } from 'vitest';
import { SessionManager } from '../../src/session/SessionManager';

describe('world change session continuity', () => {
  it('keeps elapsed active time across repeated world changes', () => {
    const session = new SessionManager(5);
    session.start(123);
    session.tick(120_000, true);
    const next = new SessionManager(5);
    next.restoreAfterWorldChange(session.snapshot());
    next.start(456);
    expect(next.remainingMs()).toBe(180_000);
    expect(next.snapshot().startedAt).toBe(123);
    next.tick(20_000, true);
    const third = new SessionManager(5);
    third.restoreAfterWorldChange(next.snapshot());
    expect(third.remainingMs()).toBe(160_000);
    expect(third.tick(160_000, true)).toBe('ending');
  });

  it('preserves ending and finished rather than starting a new session', () => {
    const session = new SessionManager(5, 1000);
    session.start();
    session.tick(300_000, true);
    session.tick(400, true);
    const next = new SessionManager(5, 1000);
    next.restoreAfterWorldChange(session.snapshot());
    expect(next.phase).toBe('ending');
    expect(next.endingProgress()).toBeCloseTo(0.4);
    expect(next.tick(600, true)).toBe('finished');
    const third = new SessionManager(5);
    third.restoreAfterWorldChange(next.snapshot());
    third.start();
    expect(third.phase).toBe('finished');
    third.restart();
    expect(third.remainingMs()).toBe(300_000);
  });

  it('honours a lower limit instead of granting new time', () => {
    const session = new SessionManager(10);
    session.start();
    session.tick(360_000, true);
    const next = new SessionManager(5);
    next.restoreAfterWorldChange(session.snapshot());
    expect(next.phase).toBe('ending');
    expect(next.remainingMs()).toBe(0);
  });
});

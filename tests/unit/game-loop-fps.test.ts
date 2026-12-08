import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../../src/game/GameLoop';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('GameLoop frame-rate measurement', () => {
  it('reports 5 FPS for 200 ms frames while limiting simulation steps', () => {
    let callback: FrameRequestCallback = () => {};
    const render = vi.fn();
    vi.spyOn(performance, 'now').mockReturnValue(0);
    vi.stubGlobal('document', { visibilityState: 'visible' });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { callback = cb; return 1; });
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const loop = new GameLoop(render);
    loop.start();
    for (let now = 200; now <= 1000; now += 200) callback(now);
    expect(loop.getFps()).toBe(5);
    expect(render).toHaveBeenLastCalledWith(0.1, 1000);
    loop.stop();
  });
});

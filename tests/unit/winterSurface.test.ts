import { describe, expect, it } from 'vitest';
import { periodicNoise, winterPixels, winterVisualEnabled } from '../../src/world/winterSurface';

describe('winter visual experiment', () => {
  it('repeats continuously in both directions', () => {
    for (const u of [-0.07, 0, 0.13, 0.99]) for (const v of [-0.3, 0.53, 1]) {
      expect(periodicNoise(u, v, 12, 79)).toBeCloseTo(periodicNoise(u + 1, v - 1, 12, 79), 10);
    }
  });
  it('generates deterministic opaque tiles within the existing texture budgets', () => {
    const snow = winterPixels(256, 256);
    const road = winterPixels(256, 512, 0.15);
    expect(snow.length).toBe(256 * 256 * 4);
    expect(road.length).toBe(256 * 512 * 4);
    expect(road).toEqual(winterPixels(256, 512, 0.15));
    for (const data of [snow, road]) {
      expect(data.filter((_, i) => i % 4 === 3).every(a => a === 255)).toBe(true);
    }
    expect(new Set(snow.filter((_, i) => i % 4 === 0)).size).toBeGreaterThan(15);
    for (let y = 0; y < 512; y += 11) {
      const row = y * 256 * 4;
      expect(road[row] - road[row + 128 * 4]).toBeGreaterThan(60);
    }
  });
  it('is scoped to Winter and can be disabled independently of GPU quality', () => {
    expect(winterVisualEnabled('winter', '?graphics=low')).toBe(true);
    expect(winterVisualEnabled('winter', '?visual=classic')).toBe(false);
    expect(winterVisualEnabled('city', '')).toBe(false);
  });
});

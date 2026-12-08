import { describe, expect, it } from 'vitest';
import { createMountainRange } from '../../src/world/mountains';
import { getPreset } from '../../src/world/presets';

describe('faceted alpine horizon', () => {
  it.each(['nature', 'sea-to-sky', 'winter', 'city', 'farm', 'construction'])('adds bounded deterministic relief in High for %s', (id) => {
    const hills = getPreset(id).sky.hills;
    const low = createMountainRange(hills, 195, 25);
    const high = createMountainRange(hills, 195, 25, true);
    const repeat = createMountainRange(hills, 195, 25, true);
    try {
      const p = high.getAttribute('position');
      expect(p.count / 3).toBe(25 * 32 * 19);
      expect(p.count).toBeGreaterThan(low.getAttribute('position').count);
      expect(high.getAttribute('color').count).toBe(p.count);
      expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(p.array)).toEqual(Array.from(repeat.getAttribute('position').array));
      high.computeBoundingBox();
      expect(high.boundingBox!.min.y).toBe(-1);
      expect(high.boundingBox!.max.y).toBeLessThanOrEqual(hills.height[1]);
    } finally {
      low.dispose(); high.dispose(); repeat.dispose();
    }
  });

  it.each(['sea-to-sky', 'nature', 'winter'])('builds a bounded, deterministic mesh for %s', (id) => {
    const hills = getPreset(id).sky.hills;
    const a = createMountainRange(hills, 195);
    const b = createMountainRange(hills, 195);
    try {
      const p = a.getAttribute('position');
      const c = a.getAttribute('color');
      const n = a.getAttribute('normal');
      // Alpine relief adds two 24-triangle bands per peak; other worlds retain the legacy mesh.
      expect(p.count / 3).toBe(46 * (hills.alpineRelief ? 108 : 60));
      expect(c.count).toBe(p.count);
      expect(n.count).toBe(p.count);
      expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(n.array).every(Number.isFinite)).toBe(true);
      expect(Array.from(p.array)).toEqual(Array.from(b.getAttribute('position').array));
      a.computeBoundingBox();
      expect(a.boundingBox!.min.y).toBe(-1);
      expect(a.boundingBox!.max.y).toBeLessThanOrEqual(hills.height[1]);
      expect(new Set(Array.from(c.array)).size).toBeGreaterThan(10);
    } finally {
      a.dispose();
      b.dispose();
    }
  });
});

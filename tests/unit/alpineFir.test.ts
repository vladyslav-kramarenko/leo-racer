import { describe, expect, it } from 'vitest';
import { buildPropModel } from '../../src/world/props';
import { firTier } from '../../src/world/firGeometry';

describe('Nature fir quality', () => {
  it('produces bounded closed tier geometry with finite normals', () => {
    const g = firTier(1.8, 1.6, 2);
    const p = g.getAttribute('position');
    const n = g.getAttribute('normal');
    expect(p.count / 3).toBe(180);
    expect(n.count).toBe(p.count);
    for (let i = 0; i < p.count; i++) {
      expect(Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))).toBe(true);
      expect(Number.isFinite(n.getX(i) + n.getY(i) + n.getZ(i))).toBe(true);
    }
    g.dispose();
  });

  it('adds branch geometry in High without increasing the number of animated meshes', () => {
    const low = buildPropModel('alpinePine');
    const high = buildPropModel('alpinePine', true);
    expect(high.parts?.length).toBe(low.parts?.length);
    const triangles = high.parts![0].geometry.getAttribute('position').count / 3;
    expect(triangles).toBeGreaterThan(low.parts![0].geometry.getAttribute('position').count / 3);
    expect(triangles).toBeLessThan(1400);
  });

  it('adds detail to bridge trees without changing the crossing footprint or elk animation', () => {
    const low = buildPropModel('wildlifeBridge');
    const high = buildPropModel('wildlifeBridge', true);
    expect(high.placementExclusion).toEqual(low.placementExclusion);
    expect(high.parts?.length).toBe(low.parts?.length);
    expect(high.body.getAttribute('position').count).toBeGreaterThan(low.body.getAttribute('position').count);
  });
});

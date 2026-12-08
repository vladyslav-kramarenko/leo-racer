import { describe, expect, it } from 'vitest';
import { alpinePropClear } from '../../src/world/AlpineScenery';
import { nature } from '../../src/world/presets/nature';
import { buildPropModel } from '../../src/world/props';
import { buildTrafficGeometries, HALF_WIDTH } from '../../src/traffic/TrafficVehicle';
import { wildlife, type WildlifeKind } from '../../src/world/wildlife';

describe('Nature v2', () => {
  it('keeps props off the glacial lake and allows them on the other side', () => {
    expect(alpinePropClear(224, -30, 1)).toBe(false);
    expect(alpinePropClear(224, 30, 1)).toBe(true);
    expect(alpinePropClear(224, -7, 0.5)).toBe(true);
    expect(alpinePropClear(100, -30, 1)).toBe(true);
    expect(alpinePropClear(224 - 320, -30, 1)).toBe(false);
  });

  it('builds finite, nonempty geometry for each wildlife model and the spruce', () => {
    const kinds: WildlifeKind[] = ['elk', 'moose', 'bear', 'bighorn', 'wolf'];
    for (const model of [...kinds.map(wildlife), buildPropModel('alpinePine')]) {
      for (const g of [model.body, ...(model.parts ?? []).map(p => p.geometry)]) {
        g.computeBoundingBox();
        expect(g.getAttribute('position').count).toBeGreaterThan(0);
        expect(Array.from(g.getAttribute('position').array).every(Number.isFinite)).toBe(true);
        expect(g.boundingBox?.isEmpty()).toBe(false);
        g.dispose();
      }
    }
  });

  it('provides geometry and positive clearance for every Nature traffic kind', () => {
    const geometries = buildTrafficGeometries(nature.traffic.vehicles);
    for (const kind of new Set(nature.traffic.vehicles)) {
      expect(HALF_WIDTH[kind]).toBeGreaterThan(0);
      const variants = geometries.get(kind);
      expect(variants?.length).toBeGreaterThan(0);
      for (const geometry of variants ?? []) {
        expect(geometry.getAttribute('position').count).toBeGreaterThan(0);
        expect(Array.from(geometry.getAttribute('position').array).every(Number.isFinite)).toBe(true);
        geometry.dispose();
      }
    }
  });
});

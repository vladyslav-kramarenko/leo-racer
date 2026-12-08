import { describe, expect, it } from 'vitest';
import { alpinePropClear, alpineGroundHeight } from '../../src/world/AlpineScenery';
import { nature } from '../../src/world/presets/nature';
import { getPreset, listPresets } from '../../src/world/presets';
import { buildColoredGeometry, ico } from '../../src/world/geometry';
import { buildPropModel } from '../../src/world/props';
import { buildTrafficGeometries, HALF_WIDTH } from '../../src/traffic/TrafficVehicle';
import { wildlife, type WildlifeKind } from '../../src/world/wildlife';

describe('Nature v2', () => {
  it('opts only Nature into the alpine rendering experiment', () => {
    expect(listPresets().filter(p => p.alpineScenery).map(p => p.id)).toEqual(['nature']);
    expect(getPreset('nature').traffic.polishedMaterials).toBe(true);
    expect(listPresets().filter(p => p.traffic.polishedMaterials).map(p => p.id)).toEqual(['nature']);
  });

  it('preserves smooth primitive normals without adding triangles', () => {
    const flat = buildColoredGeometry([{ geometry: ico(1, 2), color: '#fff' }]);
    const smooth = buildColoredGeometry([{ geometry: ico(1, 2), color: '#fff' }], true);
    try {
      expect(smooth.getAttribute('position').count).toBe(flat.getAttribute('position').count);
      expect(Array.from(smooth.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
      expect(Array.from(smooth.getAttribute('normal').array)).not.toEqual(Array.from(flat.getAttribute('normal').array));
    } finally {
      flat.dispose();
      smooth.dispose();
    }
  });

  it('keeps props off the glacial lake and allows them on the other side', () => {
    expect(alpinePropClear(224, -30, 1)).toBe(false);
    expect(alpinePropClear(224, 30, 1)).toBe(true);
    expect(alpinePropClear(224, -7, 0.5)).toBe(true);
    expect(alpinePropClear(100, -30, 1)).toBe(true);
    expect(alpinePropClear(224 - 320, -30, 1)).toBe(false);
  });

  it('keeps the road, lake side and wildlife crossing flat while raising the forest hills', () => {
    expect(alpineGroundHeight(224, 6.5)).toBe(0);
    expect(alpineGroundHeight(224, -30)).toBe(0);
    expect(alpineGroundHeight(100, 40)).toBe(0);
    expect(alpineGroundHeight(224, 40)).toBeGreaterThan(0);
    expect(alpineGroundHeight(224, 98)).toBe(0);
    for (let s = -320; s <= 640; s += 5) {
      for (let d = 0; d <= 100; d += 5) {
        const y = alpineGroundHeight(s, d);
        expect(Number.isFinite(y) && y >= 0 && y <= 10).toBe(true);
      }
    }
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

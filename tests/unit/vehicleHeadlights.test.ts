import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { VehicleHeadlights } from '../../src/world/VehicleHeadlights';
import { getPreset } from '../../src/world/presets';

describe('night headlamps', () => {
  it('uses a bounded visual effect, not additional dynamic lights', () => {
    const lamps = new VehicleHeadlights();
    for (const kind of ['bus', ...getPreset('city').traffic.vehicles] as const) {
      lamps.configure(kind);
      expect(lamps.group.children).toHaveLength(5);
      expect(lamps.group.children.some(o => o instanceof THREE.Light)).toBe(false);
      for (const child of lamps.group.children) {
        expect(child.position.z).toBeLessThan(0);
        expect(Number.isFinite(child.position.y)).toBe(true);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { conePose, touchesCone, CONE_FALL_SECONDS, type ConeState, type ConeBus } from '../../src/world/coneContact';
import { CONFIG } from '../../src/game/config';
import { getPreset } from '../../src/world/presets';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';

const cone = (d = 4): ConeState => ({ s: 10, d, scale: 1, yaw: 0, elapsed: -1, side: Math.sign(d), push: 1.8 });
const bus = (d = 2.8): ConeBus => ({ s: 6, d, yaw: 0, previousS: 5.5, previousD: d, previousYaw: 0, speed: 8 });

describe('construction cone knockdowns', () => {
  it('allows contact on either road edge, but not normal central driving', () => {
    expect(touchesCone(cone(), bus())).toBe(true);
    expect(touchesCone(cone(-4), bus(-2.8))).toBe(true);
    expect(touchesCone(cone(), bus(0))).toBe(false);
    expect(touchesCone(cone(), { ...bus(), speed: 0 })).toBe(false);
    expect(touchesCone({ ...cone(), elapsed: 0 }, bus())).toBe(false);
  });

  it('slides and falls outward, then remains stable on the ground', () => {
    for (const side of [-1, 1]) {
      const c = cone(side * 4);
      const start = conePose({ ...c, elapsed: 0 });
      const end = conePose({ ...c, elapsed: CONE_FALL_SECONDS });
      expect(start.d).toBe(c.d);
      expect(start.y).toBe(0);
      expect(Math.abs(end.d)).toBeGreaterThan(Math.abs(c.d));
      expect(Math.abs(end.tilt)).toBeCloseTo(Math.PI / 2);
      expect(end.y).toBeCloseTo(0.29);
      expect(conePose({ ...c, elapsed: 10 })).toEqual(end);
    }
  });

  it('knocks down a reachable instance only once and resets recycled cones', () => {
    const p = getPreset('construction');
    const spawner = new ObjectSpawner(new RoadGenerator(p.road.curve), p.props, 1);
    spawner.populate(0, 0);
    const s = CONFIG.world.chunkLength / (2 * p.props.shoulderCones);
    const d = CONFIG.road.halfWidth + CONFIG.road.shoulderWidth + (p.props.shoulderDistance ?? -1.6);
    const hit: ConeBus = { s: s - 3.5, previousS: s - 4, d: d - 1.2, previousD: d - 1.2, yaw: 0, previousYaw: 0, speed: 8 };
    expect(spawner.updateCones(0.1, hit)).toBe(1);
    expect(spawner.updateCones(0.1, hit)).toBe(0);
    spawner.populate(0, 0);
    expect(spawner.updateCones(0.1, hit)).toBe(1);
  });
});

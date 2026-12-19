import { describe, expect, it } from 'vitest';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { getPreset } from '../../src/world/presets';
import { trafficImpact, snowballPose, SNOWMAN_FALL_SECONDS } from '../../src/world/snowmanContact';
import { snowmanFragments } from '../../src/world/winterProps';

describe('snowmen', () => {
  it('splits into three independent sections that settle on the ground', () => {
    const sections = snowmanFragments();
    expect(sections).toHaveLength(3);
    const state = { s: 20, d: 5.7, scale: 1, yaw: 0, side: 1, push: 2, elapsed: SNOWMAN_FALL_SECONDS };
    const poses = sections.map((g, i) => {
      expect(g.getAttribute('position').count).toBeGreaterThan(0);
      g.dispose();
      const pose = snowballPose(state, i);
      expect(pose.d).toBeGreaterThan(state.d);
      expect(snowballPose({ ...state, elapsed: 10 }, i)).toEqual(pose);
      return pose;
    });
    expect(poses.map(p => p.y)).toEqual([0.75, 0.55, 0.4]);
    expect(new Set(poses.map(p => p.d)).size).toBe(3);
  });
  const car = { active: true, s: 8, previousS: 7, d: 5.6, previousD: 5.6, yaw: 0, previousYaw: 0, halfWidth: 1, halfLength: 2 };
  it('breaks once for traffic without sounding a player bump', () => {
    const preset = getPreset('winter');
    const spawner = new ObjectSpawner(new RoadGenerator(preset.road.curve), preset.props, 1);
    spawner.populate(0, 0);
    expect(spawner.updateSnowmen(0.1, undefined, [car])).toBe(0);
    expect(spawner.updateSnowmen(0.1, { ...car, speed: 6 })).toBe(0);
    spawner.populate(0, 0);
    expect(spawner.updateSnowmen(0.1, { ...car, speed: 6 }, [car])).toBe(1);
  });

  it('handles oncoming sweeps, near misses, stopped and inactive vehicles', () => {
    const target = { s: 10, d: 5.7, scale: 1, yaw: 0, side: 1, push: 2, elapsed: 1 };
    const speed = trafficImpact(target, [{ ...car, previousS: 14, s: 6 }], 0.1);
    expect(speed).toBeLessThan(0);
    expect(snowballPose({ ...target, direction: Math.sign(speed) }, 0).s).toBeLessThan(10);
    expect(trafficImpact(target, [
      { ...car, d: 3.8, previousD: 3.8 },
      { ...car, previousS: car.s },
      { ...car, active: false },
    ], 0.1)).toBe(0);
  });

  it('hits each reachable snowman once and resets on recycle', () => {
    const preset = getPreset('winter');
    const spawner = new ObjectSpawner(new RoadGenerator(preset.road.curve), preset.props, 1);
    const hit = { s: 6.5, previousS: 6, d: 5, previousD: 5, yaw: 0, previousYaw: 0, speed: 6 };
    spawner.populate(0, 0);
    expect(spawner.updateSnowmen(0.1, hit)).toBe(1);
    expect(spawner.updateSnowmen(0.1, hit)).toBe(0);
    spawner.populate(0, 0);
    expect(spawner.updateSnowmen(0.1, hit)).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { stepTraffic, touchesVehicle, type TrafficContactState } from '../../src/traffic/softContact';
import { VehicleController } from '../../src/driving/VehicleController';

const car = (patch: Partial<TrafficContactState> = {}): TrafficContactState => ({
  s: 7, d: -1.8, laneD: -1.8, speed: -6, halfWidth: 1, halfLength: 2.5,
  overtaking: false, speedScale: 1, contactSide: 0, contactActive: false, ...patch,
});

describe('gentle traffic contact', () => {
  it('separates a head-on encounter, keeps the car moving and reports contact only once', () => {
    const v = car();
    let hits = 0, previousS = 0;
    for (let i = 1; i <= 180; i++) {
      const s = i * 8.3 / 60;
      const result = stepTraffic(v, { s, previousS, d: -1.8, speed: 8.3 }, 1 / 60);
      if (result.contact) hits++;
      // A rotated car can overlap the old axis-aligned bounding box without
      // intersecting the bus. Test the actual oriented footprint, allowing skin.
      expect(touchesVehicle(v.d + 1.8, v.s - s, 0, v.yaw ?? 0, v.halfWidth - 0.15, v.halfLength - 0.15)).toBe(false);
      previousS = s;
    }
    expect(hits).toBe(1);
    expect(v.s).toBeLessThan(previousS);
  });

  it('moves aside early for a quickly approaching bus', () => {
    const v = car({ s: 58 });
    stepTraffic(v, { s: 0, previousS: 0, d: -1.8, speed: 25 }, 0.1);
    expect(v.d).not.toBe(-1.8);
  });

  it('resolves a side swipe without jumping longitudinally', () => {
    const v = car({ s: 1, d: -0.1 });
    const result = stepTraffic(v, { s: 0.1, previousS: 0, d: 0, speed: 8.3 }, 0.02);
    expect(result.contact).toBe(true);
    expect(Math.abs(v.d)).toBeGreaterThanOrEqual(2.35);
    expect(Math.abs(v.s - 1)).toBeLessThan(0.2);
  });

  it('detects a rotated bumper corner before the centres overlap laterally', () => {
    expect(touchesVehicle(2.8, 3.5, 0.35, 0, 1, 2.5)).toBe(true);
    expect(touchesVehicle(2.8, 3.5, 0, 0, 1, 2.5)).toBe(false);
  });

  it('does not trigger on a normal parallel pass with a clear gap', () => {
    expect(touchesVehicle(3.2, 0, 0, 0, 1, 2.5)).toBe(false);
    expect(touchesVehicle(2.4, 0, 0, 0, 1, 2.5)).toBe(true);
  });

  it('detects a brief side touch even if avoidance clears it within the frame', () => {
    const v = car({ s: 0, d: -2.4 });
    const hit = stepTraffic(v, { s: 0.2, previousS: 0, d: 0, previousD: 0, speed: 8.3 }, 0.1);
    expect(hit.contact).toBe(true);
  });

  it('never reverses or permanently slows the bus', () => {
    const v = new VehicleController();
    const speed = v.state.speed;
    v.softBump();
    expect(v.state.speed).toBeCloseTo(speed * 0.75);
    for (let i = 0; i < 120; i++) v.update(1 / 60, 0);
    expect(v.state.speed).toBeCloseTo(speed);
    v.state.speed = 25;
    v.softBump();
    expect(v.state.speed).toBe(21);
    v.state.speed = 0;
    v.softBump();
    expect(v.state.speed).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';
import { Autopilot } from '../../src/driving/Autopilot';
import { VehicleController, shoulderSpeedScale } from '../../src/driving/VehicleController';
import { CONFIG } from '../../src/game/config';

const { hardLimit, softLimit, speed } = CONFIG.driving;

function drive(v: VehicleController, seconds: number, steering: (t: number) => number, dt = 1 / 60): number {
  let maxAbs = 0;
  for (let t = 0; t < seconds; t += dt) {
    const s = v.update(dt, steering(t));
    maxAbs = Math.max(maxAbs, Math.abs(s.lateralOffset));
    expect(Number.isFinite(s.lateralOffset)).toBe(true);
  }
  return maxAbs;
}

describe('lane limits (impossible to fail)', () => {
  it('holding full right for one minute never exceeds the hard boundary', () => {
    const v = new VehicleController();
    const maxAbs = drive(v, 60, () => 1);
    expect(maxAbs).toBeLessThanOrEqual(hardLimit + 1e-9);
    expect(v.state.lateralOffset).toBeGreaterThan(softLimit * 0.9);
  });

  it('holding full left for one minute never exceeds the hard boundary', () => {
    const v = new VehicleController();
    expect(drive(v, 60, () => -1)).toBeLessThanOrEqual(hardLimit + 1e-9);
  });

  it('keeps moving forward at constant speed no matter what', () => {
    const v = new VehicleController();
    drive(v, 30, (t) => (Math.floor(t * 3) % 2 ? 1 : -1));
    expect(v.state.speed).toBe(speed);
    expect(v.state.progress).toBeCloseTo(30 * speed, 0);
  });

  it('frantic left-right steering stays inside the corridor', () => {
    const v = new VehicleController();
    expect(drive(v, 60, (t) => Math.sign(Math.sin(t * 17)))).toBeLessThanOrEqual(hardLimit + 1e-9);
  });

  it('steering matters: the vehicle does move sideways', () => {
    const v = new VehicleController();
    drive(v, 1, () => 1);
    expect(v.state.lateralOffset).toBeGreaterThan(1.5);
  });

  it('drifts back from the boundary after release', () => {
    const v = new VehicleController();
    drive(v, 10, () => 1);
    drive(v, 3, () => 0);
    expect(v.state.lateralOffset).toBeLessThanOrEqual(softLimit + 0.05);
  });

  it('ignores garbage input and huge frame times', () => {
    const v = new VehicleController();
    v.update(Number.NaN, Number.NaN);
    v.update(1000, 50);
    v.update(-5, -50);
    expect(Math.abs(v.state.lateralOffset)).toBeLessThanOrEqual(hardLimit);
    expect(Number.isFinite(v.state.progress)).toBe(true);
    expect(Math.abs(v.state.yaw)).toBeLessThanOrEqual(CONFIG.driving.maxYaw);
  });
});

describe('accelerator boost', () => {
  const run = (v: VehicleController, braking: boolean, multiplier: number) => {
    for (let i = 0; i < 1200; i++) v.update(1 / 60, 1, braking, multiplier);
  };

  it('smoothly reaches triple speed only while held and returns after release', () => {
    const v = new VehicleController();
    v.update(1 / 60, 0, false, 3);
    expect(v.state.speed).toBeGreaterThan(speed);
    expect(v.state.speed).toBeLessThan(speed * 3);
    run(v, false, 3);
    expect(v.state.speed).toBe(speed * 3);
    expect(Math.abs(v.state.lateralOffset)).toBeLessThanOrEqual(hardLimit);
    run(v, false, 1);
    expect(v.state.speed).toBe(speed);
  });

  it('braking wins over the accelerator and session stop remains effective', () => {
    const v = new VehicleController();
    run(v, false, 3);
    run(v, true, 3);
    expect(v.state.speed).toBe(0);
    v.setCruiseScale(0);
    run(v, false, 3);
    expect(v.state.speed).toBe(0);
  });

  it('supports intermediate pedal speeds and clamps invalid multipliers', () => {
    const v = new VehicleController();
    for (const multiplier of [1.5, 2.25, 3]) {
      run(v, false, multiplier);
      expect(v.state.speed).toBe(speed * multiplier);
    }
    run(v, false, 100);
    expect(v.state.speed).toBe(speed * 3);
    run(v, false, NaN);
    expect(v.state.speed).toBe(speed);
  });
});

describe('braking', () => {
  const step = 1 / 60;
  const run = (v: VehicleController, seconds: number, steering: number, braking: boolean) => {
    for (let t = 0; t < seconds; t += step) v.update(step, steering, braking);
  };

  it('eases to a full stop, never jumps and never reverses', () => {
    const v = new VehicleController();
    let prev = v.state.speed;
    for (let t = 0; t < 3; t += step) {
      v.update(step, 0, true);
      expect(v.state.speed).toBeLessThanOrEqual(prev);
      expect(prev - v.state.speed).toBeLessThanOrEqual(CONFIG.driving.brakeDecel * step + 1e-9);
      expect(v.state.speed).toBeGreaterThanOrEqual(0);
      prev = v.state.speed;
    }
    expect(v.state.speed).toBe(0);
    expect(v.state.braking).toBe(true);
    const stoppedAt = v.state.progress;
    run(v, 5, 0, true);
    expect(v.state.progress).toBe(stoppedAt);
  });

  it('stops within ~1.5 s from cruising speed', () => {
    const v = new VehicleController();
    run(v, 1.5, 0, true);
    expect(v.state.speed).toBe(0);
  });

  it('drives on again after release, back to cruising speed', () => {
    const v = new VehicleController();
    run(v, 3, 0, true);
    run(v, 0.5, 0, false);
    expect(v.state.speed).toBeGreaterThan(0);
    expect(v.state.braking).toBe(false);
    run(v, 3, 0, false);
    expect(v.state.speed).toBe(speed);
  });

  it('a stopped bus does not slide sideways, even at full lock', () => {
    const v = new VehicleController();
    run(v, 3, 0, true);
    const offset = v.state.lateralOffset;
    run(v, 5, 1, true);
    expect(Math.abs(v.state.lateralOffset - offset)).toBeLessThan(0.01);
    expect(Math.abs(v.state.yaw)).toBeLessThanOrEqual(CONFIG.driving.maxYaw);
  });

  it('mashing brake and steering for a minute stays inside the corridor', () => {
    const v = new VehicleController();
    let maxAbs = 0;
    for (let t = 0; t < 60; t += step) {
      v.update(step, Math.sign(Math.sin(t * 5)), Math.sin(t * 1.3) > 0);
      maxAbs = Math.max(maxAbs, Math.abs(v.state.lateralOffset));
    }
    expect(maxAbs).toBeLessThanOrEqual(hardLimit + 1e-9);
  });
});

describe('autopilot', () => {
  it('keeps the vehicle near the centre with gentle variation', () => {
    const v = new VehicleController();
    const ap = new Autopilot(CONFIG.autopilot, 1);
    let maxAbs = 0;
    let maxSteerDelta = 0;
    let prev: number | null = null;
    for (let t = 0; t < 120; t += 1 / 60) {
      const steer = ap.getSteering({
        timeSec: t,
        dtSec: 1 / 60,
        lateralOffset: v.state.lateralOffset,
        lateralVelocity: v.state.lateralVelocity,
        curvatureAhead: 0,
      });
      if (prev !== null) maxSteerDelta = Math.max(maxSteerDelta, Math.abs(steer - prev));
      prev = steer;
      v.update(1 / 60, steer);
      if (t > 3) maxAbs = Math.max(maxAbs, Math.abs(v.state.lateralOffset));
    }
    expect(maxAbs).toBeLessThan(softLimit);
    expect(maxAbs).toBeGreaterThan(0.2); // not perfectly robotic
    expect(maxSteerDelta).toBeLessThan(0.05); // no abrupt steering
  });

  it('recovers from the boundary', () => {
    const v = new VehicleController();
    drive(v, 5, () => -1);
    const ap = new Autopilot(CONFIG.autopilot, 1);
    for (let t = 0; t < 8; t += 1 / 60) {
      v.update(1 / 60, ap.getSteering({ timeSec: t, dtSec: 1 / 60, lateralOffset: v.state.lateralOffset, lateralVelocity: v.state.lateralVelocity, curvatureAhead: 0 }));
    }
    expect(Math.abs(v.state.lateralOffset)).toBeLessThan(1.5);
  });
});

describe('Nature shoulder driving', () => {
  it('can cruise on the shoulder without being pulled to the asphalt', () => {
    const v = new VehicleController(CONFIG.driving, CONFIG.natureBoundary);
    v.state.lateralOffset = 5.0;
    drive(v, 12, () => 0);
    expect(v.state.lateralOffset).toBeCloseTo(5, 4);
    expect(v.state.speed).toBeCloseTo(speed * shoulderSpeedScale(5), 4);
  });
  it('softly returns to the shoulder after sustained outward steering', () => {
    for (const side of [-1, 1]) {
      const v = new VehicleController(CONFIG.driving, CONFIG.natureBoundary);
      expect(drive(v, 15, () => side)).toBeLessThanOrEqual(CONFIG.natureBoundary.hardLimit + 1e-9);
      expect(Math.abs(v.state.lateralOffset)).toBeGreaterThan(5.8);
      drive(v, 5, () => 0);
      expect(Math.abs(v.state.lateralOffset)).toBeLessThanOrEqual(5.81);
      expect(Math.abs(v.state.lateralOffset)).toBeGreaterThan(4);
    }
  });
  it('slows on both shoulders and returns to full speed on asphalt', () => {
    expect(shoulderSpeedScale(0)).toBe(1);
    expect(shoulderSpeedScale(5.1)).toBeCloseTo(0.7);
    expect(shoulderSpeedScale(-5.1)).toBeCloseTo(0.7);
    expect(shoulderSpeedScale(7)).toBeCloseTo(0.5);
  });
});


describe('shared shoulder and solid farm fences', () => {
  it('permits stable slow shoulder cruising on both sides', () => {
    for (const side of [-1, 1]) {
      const v = new VehicleController(CONFIG.driving, CONFIG.shoulderBoundary);
      v.state.lateralOffset = 5.1 * side;
      drive(v, 10, () => 0);
      expect(v.state.lateralOffset).toBeCloseTo(5.1 * side, 5);
      expect(v.state.speed).toBeCloseTo(speed * 0.7, 5);
      expect(drive(v, 10, () => side)).toBeLessThanOrEqual(CONFIG.shoulderBoundary.hardLimit + 1e-9);
      drive(v, 5, () => 0);
      expect(Math.abs(v.state.lateralOffset)).toBeLessThanOrEqual(CONFIG.shoulderBoundary.softLimit + 0.01);
      expect(Math.abs(v.state.lateralOffset)).toBeGreaterThan(4);
    }
  });

  it('never lets the angled bus through the farm fence, including fast steering', () => {
    const fenceOffset = 7.5;
    for (const side of [-1, 1]) {
      const v = new VehicleController(CONFIG.driving, { ...CONFIG.shoulderBoundary, fenceOffset });
      for (let i = 0; i < 1800; i++) {
        const s = v.update(1/60, side, false, i < 600 ? 3 : 1);
        const edge = Math.abs(s.lateralOffset) + 1.35 * Math.abs(Math.cos(s.yaw)) + 4.3 * Math.abs(Math.sin(s.yaw));
        expect(edge).toBeLessThanOrEqual(fenceOffset - 0.15 + 1e-9);
      }
      drive(v, 4, () => 0);
      expect(Math.abs(v.state.lateralOffset)).toBeGreaterThan(4);
      expect(Math.abs(v.state.lateralOffset)).toBeLessThanOrEqual(CONFIG.shoulderBoundary.softLimit + 0.01);
    }
  });
});

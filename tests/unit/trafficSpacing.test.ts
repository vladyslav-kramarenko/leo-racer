import { describe, expect, it } from 'vitest';
import { passingClear, followingLimit, guardNpcMotion, npcOverlap, type TrafficBody } from '../../src/traffic/trafficSpacing';
const car = (s: number, d: number, speed: number): TrafficBody => ({
  active: true, s, d, speed, laneD: d, halfWidth: 1, halfLength: 2.5, yaw: 0,
  overtaking: speed > 10, speedScale: 1, contactSide: 0, contactActive: false,
});
describe('NPC clearance', () => {
  it('waits for approaching oncoming cars before overtaking', () => {
    const racer = car(-20, 1.8, 17);
    const bus = { s: 0, d: 0, previousS: -0.8, speed: 8 };
    const oncoming = car(45, -1.8, -7);
    expect(passingClear(racer, bus, [racer, oncoming])).toBe(false);
    oncoming.s = -60;
    expect(passingClear(racer, bus, [racer, oncoming])).toBe(true);
  });
  it('prevents a high speed car from crossing another car in a single step', () => {
    const racer = car(20, -1.8, 17), other = car(0, -1.8, -7);
    guardNpcMotion(racer, { s: -20, d: -1.8, yaw: 0 }, [racer, other], 0.1);
    expect(racer.s).toBeLessThan(-5);
    expect(npcOverlap(racer, other)).toBe(false);
  });
  it('reduces speed behind a slower car, not across a free lane', () => {
    const racer = car(0, 1.8, 17), other = car(8, 1.8, 5);
    expect(followingLimit(racer, [racer, other], 1.8)).toBeLessThan(17);
    other.d = -1.8;
    expect(followingLimit(racer, [racer, other], 1.8)).toBe(17);
  });
});

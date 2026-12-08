import { CONFIG } from '../game/config';
import { avoidanceTarget } from '../world/laneAvoidance';

export interface TrafficContactState {
  s: number;
  d: number;
  laneD: number;
  speed: number;
  halfWidth: number;
  halfLength: number;
  overtaking: boolean;
  speedScale: number;
  contactSide: number;
  contactActive: boolean;
}
export interface ContactBus {
  s: number;
  d: number;
  speed: number;
  previousS: number;
}
export interface TrafficStep {
  lateralSpeed: number;
  contact: boolean;
  side: number;
}

/** Small deterministic kinematic solver: no damage, no disappearance and no physics engine. */
export function stepTraffic(v: TrafficContactState, bus: ContactBus, seconds: number): TrafficStep {
  const dt = Math.min(0.1, Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  const lanes = CONFIG.lanes;
  const before = v.s - bus.previousS;
  const gap = 4.3 + v.halfLength;
  const clearance = 1.35 + v.halfWidth;
  const relativeClosing = Math.max(0, Math.sign(before || 1) * (bus.speed - v.speed));
  const ahead = Math.min(100, Math.max(lanes.lookAhead, gap + relativeClosing * 2.1));
  const behind = v.overtaking ? Math.max(45, Math.min(100, gap + relativeClosing * 2.1)) : lanes.lookBehind;
  const near = before >= -behind && before <= ahead;
  // Once a car has chosen a shoulder for a contact, do not zigzag across the bus.
  if (v.contactActive && Math.abs(before) > gap + 3) {
    v.contactActive = false;
    v.contactSide = 0;
  }
  const side = v.contactSide || Math.sign(v.d - bus.d) || Math.sign(v.laneD) || 1;
  const escape = side * Math.max(lanes.shoulderOffset, side * bus.d + clearance + 0.12);
  const target = v.contactActive ? escape : avoidanceTarget(
    { s: v.s, laneD: v.laneD, d: v.d, busS: bus.s, busD: bus.d, clearance },
    { ...lanes, lookAhead: ahead, lookBehind: behind },
  );
  const threatened = near && Math.abs(v.d - bus.d) < clearance + 0.65 &&
    (relativeClosing > 0 || v.contactActive);
  const desiredScale = v.contactActive ? 0.35 : threatened ? 0.62 : 1;
  v.speedScale += (desiredScale - v.speedScale) * (1 - Math.exp(-4 * dt));
  const oldD = v.d;
  const maxStep = (v.contactActive ? 5.2 : lanes.dodgeSpeed) * dt;
  v.d += Math.max(-maxStep, Math.min(maxStep, target - v.d));
  v.s += v.speed * v.speedScale * dt;
  const after = v.s - bus.s;
  const longitudinalContact = Math.min(before, after) < gap && Math.max(before, after) > -gap;
  let contact = false;
  if (longitudinalContact && Math.abs(v.d - bus.d) < clearance) {
    contact = !v.contactActive;
    v.contactActive = true;
    v.contactSide = side;
    v.speedScale = Math.min(v.speedScale, 0.45);
    if (Math.abs(before) < gap * 0.65 && Math.sign(before) === Math.sign(after)) {
      // A side-swipe: separate sideways, not by teleporting ahead of the bus.
      v.d = bus.d + side * clearance;
    } else {
      // A frontal/rear encounter: keep the bumpers apart until there is room to pass.
      v.s = bus.s + (Math.sign(before) || Math.sign(after) || 1) * gap;
    }
  }
  return { lateralSpeed: dt > 0 ? (v.d - oldD) / dt : 0, contact, side };
}

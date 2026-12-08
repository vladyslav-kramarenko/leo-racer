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
  yaw?: number;
}
export interface ContactBus {
  s: number;
  d: number;
  speed: number;
  previousS: number;
  previousD?: number;
  yaw?: number;
  previousYaw?: number;
  /** Optional longitudinal stop line for this traffic vehicle. */
  stopAt?: number;
  /** Traffic planner may choose a safe lane and speed. */
  targetD?: number;
  speedLimit?: number;
}
export interface TrafficStep {
  lateralSpeed: number;
  contact: boolean;
  side: number;
}

const BUS_HALF_WIDTH = 1.35;
const BUS_HALF_LENGTH = 4.3;
const CONTACT_SKIN = 0.10;

function extent(width: number, length: number, yaw: number) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return { d: width * c + length * s, s: length * c + width * s };
}

/** SAT on two oriented rectangular footprints in road coordinates (d, s). */
export function touchesVehicle(
  d: number, s: number, busYaw: number, carYaw: number, carWidth: number, carLength: number,
): boolean {
  const bx = Math.cos(busYaw), by = -Math.sin(busYaw);
  const fx = -by, fy = bx;
  const cx = Math.cos(carYaw), cy = -Math.sin(carYaw);
  const gx = -cy, gy = cx;
  for (const [x, y] of [[bx, by], [fx, fy], [cx, cy], [gx, gy]]) {
    const busRadius = BUS_HALF_WIDTH * Math.abs(x * bx + y * by) + BUS_HALF_LENGTH * Math.abs(x * fx + y * fy);
    const carRadius = carWidth * Math.abs(x * cx + y * cy) + carLength * Math.abs(x * gx + y * gy);
    if (Math.abs(d * x + s * y) > busRadius + carRadius + CONTACT_SKIN) return false;
  }
  return true;
}

/** Small deterministic kinematic solver: no damage, no disappearance and no physics engine. */
export function stepTraffic(v: TrafficContactState, bus: ContactBus, seconds: number): TrafficStep {
  const dt = Math.min(0.1, Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  const lanes = CONFIG.lanes;
  const before = v.s - bus.previousS;
  const busYaw = bus.yaw ?? 0;
  const oldYaw = v.yaw ?? 0;
  const busExtent = extent(BUS_HALF_WIDTH, BUS_HALF_LENGTH, busYaw);
  const oldExtent = extent(v.halfWidth, v.halfLength, oldYaw);
  const gap = Math.max(BUS_HALF_LENGTH + v.halfLength, busExtent.s + oldExtent.s);
  const clearance = Math.max(BUS_HALF_WIDTH + v.halfWidth, busExtent.d + oldExtent.d);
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
  const target = bus.stopAt !== undefined ? v.d : v.contactActive ? escape : bus.targetD ?? avoidanceTarget(
    { s: v.s, laneD: v.laneD, d: v.d, busS: bus.s, busD: bus.d, clearance },
    { ...lanes, lookAhead: ahead, lookBehind: behind },
  );
  const threatened = near && Math.abs(v.d - bus.d) < clearance + 0.65 &&
    (relativeClosing > 0 || v.contactActive);
  const desiredScale = Math.min(v.contactActive ? 0.35 : threatened ? 0.62 : 1,
    (bus.speedLimit ?? Math.abs(v.speed)) / Math.max(0.001, Math.abs(v.speed)));
  if (bus.stopAt === undefined) {
    v.speedScale += (desiredScale - v.speedScale) * (1 - Math.exp(-4 * dt));
  } else {
    // Brake toward the stop line, regardless of lateral clearance: neither lane may pass.
    const direction = Math.sign(v.speed) || 1;
    const remaining = Math.max(0, (bus.stopAt - v.s) * direction);
    const cap = Math.sqrt(2 * CONFIG.traffic.stopArm.deceleration * remaining);
    const cruise = Math.abs(v.speed);
    const current = cruise * v.speedScale;
    const targetSpeed = Math.min(cruise, cap);
    const next = Math.max(0, current + Math.max(-CONFIG.traffic.stopArm.deceleration * dt,
      Math.min(CONFIG.traffic.stopArm.deceleration * dt, targetSpeed - current)));
    v.speedScale = cruise > 0 ? Math.min(next, remaining / Math.max(dt, 1e-6)) / cruise : 0;
  }
  const oldD = v.d;
  const maxStep = (v.contactActive ? 5.2 : lanes.dodgeSpeed) * dt;
  v.d += Math.max(-maxStep, Math.min(maxStep, target - v.d));
  v.s += v.speed * v.speedScale * dt;
  const after = v.s - bus.s;
  const vd = dt > 0 ? (v.d - oldD) / dt : 0;
  const nextYaw = Math.sign(v.speed) * Math.max(-0.42, Math.min(0.42,
    Math.atan2(vd, Math.max(2, Math.abs(v.speed * v.speedScale)))));
  v.yaw = nextYaw;
  const startD = oldD - (bus.previousD ?? bus.d);
  const endD = v.d - bus.d;
  const oldBusYaw = bus.previousYaw ?? busYaw;
  // Sample the swept footprints before and after avoidance, including intermediate
  // positions. This catches corner/side touches that would disappear in one frame.
  const steps = Math.max(1, Math.min(24, Math.ceil((Math.abs(after - before) + Math.abs(endD - startD)) / 0.25)));
  let touched = false;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (touchesVehicle(startD + (endD - startD) * t, before + (after - before) * t,
      oldBusYaw + (busYaw - oldBusYaw) * t, oldYaw + (nextYaw - oldYaw) * t, v.halfWidth, v.halfLength)) {
      touched = true;
      break;
    }
  }
  const currentExtent = extent(v.halfWidth, v.halfLength, nextYaw);
  const separationD = Math.max(clearance, busExtent.d + currentExtent.d) + CONTACT_SKIN;
  const separationS = Math.max(gap, busExtent.s + currentExtent.s) + CONTACT_SKIN;
  let contact = false;
  if (touched) {
    contact = !v.contactActive;
    v.contactActive = true;
    v.contactSide = side;
    v.speedScale = Math.min(v.speedScale, 0.45);
    if (Math.abs(before) < gap * 0.65 && Math.sign(before) === Math.sign(after)) {
      // A side-swipe: separate sideways, not by teleporting ahead of the bus.
      v.d = bus.d + side * separationD;
    } else {
      // A frontal/rear encounter: keep the bumpers apart until there is room to pass.
      v.s = bus.s + (Math.sign(before) || Math.sign(after) || 1) * separationS;
    }
  }
  return { lateralSpeed: dt > 0 ? (v.d - oldD) / dt : 0, contact, side };
}

import { CONFIG } from '../game/config';
import type { TrafficContactState, ContactBus } from './softContact';

export type TrafficBody = TrafficContactState & { active: boolean };
type Pose = Pick<TrafficContactState, 's' | 'd' | 'yaw'>;

function extents(v: TrafficContactState, yaw = v.yaw ?? 0) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return { d: v.halfWidth * c + v.halfLength * s, s: v.halfLength * c + v.halfWidth * s };
}

/** Conservative road-space envelope, including turning corners. */
export function npcOverlap(a: TrafficContactState, b: TrafficContactState, padding = 0.12): boolean {
  const x = extents(a), y = extents(b);
  return Math.abs(a.d - b.d) < x.d + y.d + padding &&
    Math.abs(a.s - b.s) < x.s + y.s + padding;
}

/** Do not start a pass unless the full approach, pass and return window is clear. */
export function passingClear(v: TrafficBody, bus: ContactBus, others: readonly TrafficBody[]): boolean {
  const gain = v.speed - bus.speed;
  if (gain < 1.5) return false;
  const finish = bus.s + 4.3 + v.halfLength + 5;
  const duration = Math.max(0, finish - v.s) / gain + 2.0;
  const end = v.s + v.speed * duration;
  return !others.some(o => o !== v && o.active && (
    // Oncoming traffic takes priority. Reserve its future approach, not just the current gap.
    o.speed < 0 && o.s >= v.s - o.halfLength && o.s - Math.abs(o.speed) * duration <= end + 18 ||
    // A second overtaker or a slower car in the passing/merge corridor.
    o.speed > 0 && o.s >= v.s - 12 && o.s <= finish + bus.speed * duration + 12
      && (o.d < 0 || o.s > bus.s)
  ));
}

/** Gradual following/braking for traffic in the same swept lane. */
export function followingLimit(v: TrafficBody, others: readonly TrafficBody[], targetD: number): number {
  const dir = Math.sign(v.speed) || 1;
  let limit = Math.abs(v.speed);
  const own = extents(v);
  for (const o of others) {
    if (o === v || !o.active) continue;
    const ahead = (o.s - v.s) * dir;
    if (ahead <= 0) continue;
    const other = extents(o);
    const sideDistance = Math.min(Math.abs(o.d - v.d), Math.abs(o.d - targetD),
      o.d >= Math.min(v.d, targetD) && o.d <= Math.max(v.d, targetD) ? 0 : Infinity);
    if (sideDistance > own.d + other.d + 0.3) continue;
    const gap = Math.max(0, ahead - own.s - other.s - 2);
    const leadSpeed = Math.max(0, dir * o.speed * o.speedScale);
    const approachSpeed = Math.max(0, -dir * o.speed * o.speedScale);
    const safe = Math.max(0, leadSpeed + Math.sqrt(2 * CONFIG.traffic.stopArm.deceleration * gap) - approachSpeed);
    limit = Math.min(limit, safe);
  }
  return limit;
}

/** Last-resort swept check between every pair. Never cross a blocking NPC in one frame. */
export function guardNpcMotion(v: TrafficBody, old: Pose, others: readonly TrafficBody[], dt: number): void {
  const end = { s: v.s, d: v.d, yaw: v.yaw ?? 0 };
  const startYaw = old.yaw ?? 0;
  const steps = Math.max(1, Math.min(48, Math.ceil(Math.hypot(end.s - old.s, end.d - old.d) / 0.2)));
  const before = { ...v, ...old };
  const collides = () => others.some(o => {
    if (o === v || !o.active || !npcOverlap(v, o)) return false;
    if (!npcOverlap(before, o)) return true;
    // An overlap caused by the player's push may be escaped, never deepened.
    return Math.abs(v.s - o.s) <= Math.abs(old.s - o.s) && Math.abs(v.d - o.d) <= Math.abs(old.d - o.d);
  });
  let accepted = 0;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    v.s = old.s + (end.s - old.s) * t;
    v.d = old.d + (end.d - old.d) * t;
    v.yaw = startYaw + (end.yaw - startYaw) * t;
    if (collides()) break;
    accepted = t;
  }
  v.s = old.s + (end.s - old.s) * accepted;
  v.d = old.d + (end.d - old.d) * accepted;
  v.yaw = startYaw + (end.yaw - startYaw) * accepted;
  if (accepted < 1 && dt > 0) {
    // If forward movement is blocked, allow a clear sideways escape.
    const d = v.d, yaw = v.yaw;
    v.d = end.d;
    v.yaw = end.yaw;
    if (collides()) { v.d = d; v.yaw = yaw; }
    v.speedScale = Math.min(v.speedScale, Math.abs(v.s - old.s) / Math.max(1e-6, Math.abs(v.speed) * dt));
  }
}

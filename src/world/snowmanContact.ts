import type { ConeState } from './coneContact';

export const SNOWMAN_FALL_SECONDS = 1.65;
const RADII = [0.75, 0.55, 0.4];
const HEIGHTS = [0.65, 1.65, 2.42];

export interface SnowmanState extends ConeState {
  direction?: number;
}

export interface TrafficMotion {
  active: boolean;
  s: number;
  d: number;
  yaw: number;
  previousS: number;
  previousD: number;
  previousYaw: number;
  halfLength: number;
  halfWidth: number;
}

/** Sweep the moving vehicle's oriented footprint against the bottom snowball. */
export function trafficImpact(target: SnowmanState, vehicles: readonly TrafficMotion[], dt: number): number {
  const radius = RADII[0] * target.scale;
  for (const v of vehicles) {
    if (!v.active) continue;
    const reach = v.halfLength + v.halfWidth + radius;
    if (target.s < Math.min(v.s, v.previousS) - reach || target.s > Math.max(v.s, v.previousS) + reach) continue;
    const ds = v.s - v.previousS, dd = v.d - v.previousD;
    const travel = Math.hypot(ds, dd);
    if (!travel) continue;
    const steps = Math.min(24, Math.ceil(travel / 0.22));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const yaw = v.previousYaw + (v.yaw - v.previousYaw) * t;
      const x = target.d - v.previousD - dd * t, z = target.s - v.previousS - ds * t;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const across = Math.max(0, Math.abs(x * cos - z * sin) - v.halfWidth);
      const along = Math.max(0, Math.abs(x * sin + z * cos) - v.halfLength);
      if (across * across + along * along <= radius * radius) {
        return (ds < 0 ? -travel : travel) / dt;
      }
    }
  }
  return 0;
}

/** Three balls separate outward and forward, bounce gently, and stay on the ground. */
export function snowballPose(snowman: SnowmanState, index: number) {
  const t = Math.max(0, Math.min(1, snowman.elapsed / SNOWMAN_FALL_SECONDS));
  const slide = 1 - Math.pow(1 - t, 3);
  const settle = Math.min(1, t * 1.65);
  const radius = RADII[index];
  const bounce = Math.abs(Math.sin(Math.PI * 2 * settle)) * (1 - settle) * (0.18 + index * 0.18);
  const height = radius + (HEIGHTS[index] - radius) * Math.pow(1 - settle, 2) + bounce;
  const distance = snowman.push * [0.65, 1.05, 1.6][index];
  return {
    s: snowman.s + (snowman.direction ?? 1) * distance * [0.55, 1.15, 1.35][index] * slide,
    d: snowman.d + snowman.side * distance * slide,
    y: height * snowman.scale,
    yaw: snowman.yaw + snowman.side * slide * [1.6, 1.05, 0.75][index],
    roll: snowman.side * slide * [2.1, 0.25, 0.24][index],
  };
}

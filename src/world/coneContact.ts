import { touchesVehicle } from '../traffic/softContact';

export interface ConeState {
  s: number;
  d: number;
  scale: number;
  yaw: number;
  elapsed: number;
  side: number;
  push: number;
}

export interface ConeBus {
  s: number;
  d: number;
  yaw: number;
  previousS: number;
  previousD: number;
  previousYaw: number;
  speed: number;
}

/** Sample the bus's swept footprint, including glancing bumper and side contacts. */
export function touchesCone(cone: ConeState, bus: ConeBus, radius = 0.29): boolean {
  if (cone.elapsed >= 0 || bus.speed < 0.25 || Math.abs(cone.s - bus.s) > 12) return false;
  const steps = Math.max(1, Math.min(24, Math.ceil(Math.hypot(bus.s - bus.previousS, bus.d - bus.previousD) / 0.22)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = bus.previousS + (bus.s - bus.previousS) * t;
    const d = bus.previousD + (bus.d - bus.previousD) * t;
    const yaw = bus.previousYaw + (bus.yaw - bus.previousYaw) * t;
    if (touchesVehicle(cone.d - d, cone.s - s, yaw, 0, radius * cone.scale, radius * cone.scale)) return true;
  }
  return false;
}

export const CONE_FALL_SECONDS = 1.15;

/** A lightweight plastic cone tumbles outward and settles, with no rebound into traffic. */
export function conePose(cone: ConeState): { s: number; d: number; y: number; tilt: number; spin: number } {
  const t = Math.max(0, Math.min(1, cone.elapsed / CONE_FALL_SECONDS));
  const slide = 1 - Math.pow(1 - t, 3);
  const tip = Math.min(1, t * 2.2);
  const tilt = Math.PI / 2 * (1 - Math.pow(1 - tip, 2));
  const hop = 0.30 * cone.scale * Math.sin(Math.PI * Math.min(1, t * 2));
  return {
    s: cone.s + cone.push * 0.75 * slide,
    d: cone.d + cone.side * cone.push * slide,
    y: 0.29 * cone.scale * Math.sin(tilt) + hop,
    tilt: -cone.side * tilt,
    spin: cone.yaw * (1 - slide),
  };
}

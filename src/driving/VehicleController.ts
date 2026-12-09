import { CONFIG } from '../game/config';
import { approach, clamp } from '../input/SteeringState';
import { Gearbox } from './Gearbox';

type DrivingConfig = typeof CONFIG.driving;

export interface VehicleState {
  /** Distance travelled along the road, metres. */
  progress: number;
  /** Offset from the road centre, metres (positive = right). */
  lateralOffset: number;
  lateralVelocity: number;
  steering: number;
  speed: number;
  /** True while the brake is held. */
  braking: boolean;
  /** Visual yaw relative to the road direction, radians. */
  yaw: number;
}

/**
 * Deliberately simple kinematic model — no physics engine.
 * The vehicle cruises forward, with up to triple speed while accelerating; steering changes lateral offset,
 * which is confined by a soft boundary (gentle push-back) and a hard boundary (clamp).
 * Holding the brake eases the vehicle to a stop; releasing it always drives on again.
 * Nothing the child does can crash, flip or strand the vehicle.
 */
export class VehicleController {
  readonly gearbox = new Gearbox();
  readonly state: VehicleState;
  /** Runtime multiplier on cruise speed (session ending slows to 0). Never mutates config. */
  private cruiseScale = 1;

  constructor(private readonly cfg: DrivingConfig = CONFIG.driving,
    private readonly boundary: { softLimit: number; hardLimit: number; fenceOffset?: number } = cfg) {
    this.state = {
      progress: 0,
      lateralOffset: 0,
      lateralVelocity: 0,
      steering: 0,
      speed: cfg.speed,
      braking: false,
      yaw: 0,
    };
  }

  setCruiseScale(scale: number): void {
    this.cruiseScale = clamp(Number.isFinite(scale) ? scale : 1, 0, 1);
  }

  /** A toy-like bump: bounded slowdown, never a crash or reversal. */
  softBump(): void {
    this.state.speed = Math.max(0, this.state.speed - Math.min(this.state.speed * 0.25, 4));
  }

  getCruisingSpeed(): number {
    return this.cfg.speed * this.gearbox.getRatios().speed;
  }

  update(dtSec: number, steering: number, braking = false, speedMultiplier = 1): VehicleState {
    const s = this.state;
    const dt = clamp(Number.isFinite(dtSec) ? dtSec : 0, 0, 0.1);
    s.steering = clamp(Number.isFinite(steering) ? steering : 0, -1, 1);
    s.braking = braking === true;

    // Gentle braking and gentle pick-up; never reverses. Slowing to a lower target uses the brakes.
    const boost = clamp(Number.isFinite(speedMultiplier) ? speedMultiplier : 1, 1, 3);
    const surface = this.boundary.hardLimit > CONFIG.road.halfWidth ? shoulderSpeedScale(s.lateralOffset) : 1;
    const target = s.braking ? 0 : this.getCruisingSpeed() * this.cruiseScale * boost * surface;
    const rate = target < s.speed ? this.cfg.brakeDecel : this.cfg.acceleration;
    s.speed = approach(s.speed, target, rate * dt);
    s.progress += s.speed * dt;

    // Sideways motion scales with forward speed: a stopped bus cannot slide.
    const speedFactor = Math.min(1, s.speed / this.cfg.speed);

    // Lateral velocity follows steering smoothly.
    let targetVel = s.steering * this.cfg.maxLateralSpeed;

    // Soft boundary: outward motion fades out and a spring pulls back.
    const { fenceOffset } = this.boundary;
    // Account for the swinging front/rear corners near a solid fence.
    const yawExtent = 1.35 * Math.abs(Math.cos(s.yaw)) + 4.3 * Math.abs(Math.sin(s.yaw));
    const hardLimit = fenceOffset === undefined ? this.boundary.hardLimit : Math.min(this.boundary.hardLimit, fenceOffset - 0.15 - yawExtent);
    const softLimit = Math.min(this.boundary.softLimit, hardLimit - 0.45);
    const abs = Math.abs(s.lateralOffset);
    if (abs > softLimit) {
      const side = Math.sign(s.lateralOffset);
      const depth = clamp((abs - softLimit) / (hardLimit - softLimit), 0, 1);
      if (Math.sign(targetVel) === side) targetVel *= 1 - depth;
      targetVel -= side * this.cfg.softSpring * (abs - softLimit);
    }
    targetVel *= speedFactor;

    const k = 1 - Math.exp(-this.cfg.lateralResponse * dt);
    s.lateralVelocity += (targetVel - s.lateralVelocity) * k;
    s.lateralOffset += s.lateralVelocity * dt;

    // Hard boundary: never leave the safe corridor.
    if (Math.abs(s.lateralOffset) > hardLimit) {
      s.lateralOffset = Math.sign(s.lateralOffset) * hardLimit;
      if (Math.sign(s.lateralVelocity) === Math.sign(s.lateralOffset)) s.lateralVelocity = 0;
    }

    const yawTarget = clamp(Math.atan2(s.lateralVelocity, Math.max(s.speed, 1)) * 1.6, -this.cfg.maxYaw, this.cfg.maxYaw);
    s.yaw += (yawTarget - s.yaw) * (1 - Math.exp(-8 * dt));
    if (fenceOffset !== undefined) {
      const extent = 1.35 * Math.abs(Math.cos(s.yaw)) + 4.3 * Math.abs(Math.sin(s.yaw));
      const safe = Math.min(this.boundary.hardLimit, fenceOffset - 0.15 - extent);
      if (Math.abs(s.lateralOffset) > safe) {
        const side = Math.sign(s.lateralOffset);
        s.lateralOffset = side * safe;
        if (side * s.lateralVelocity > 0) s.lateralVelocity = 0;
        s.yaw *= Math.exp(-8 * dt);
      }
    }
    return s;
  }
}

/** Smooth surface transitions: the bus starts losing speed as its outer wheels leave asphalt. */
export function shoulderSpeedScale(offset: number): number {
  const d = Math.abs(offset);
  const smooth = (a: number, b: number) => { const t = clamp((d - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  return 1 - 0.30 * smooth(3.3, 5.1) - 0.20 * smooth(5.9, 7);
}

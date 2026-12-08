import { CONFIG } from '../game/config';
import { GEARS } from './Gearbox';

export type TransmissionMode = 'automatic' | 'manual';

export class AutomaticGearbox {
  private cleanSeconds = 0;
  private active = false;

  reset(): void {
    this.cleanSeconds = 0;
    this.active = false;
  }

  interrupt(): void {
    this.cleanSeconds = 0;
  }

  update(dt: number, gear: number, enabled: boolean, braking: boolean, offRoad: boolean, moving: boolean): number {
    if (!enabled) {
      this.reset();
      return gear;
    }
    if (braking && !moving) {
      this.interrupt();
      return 0;
    }
    if (!this.active || gear === 0) {
      this.active = true;
      this.cleanSeconds = 0;
      return 1;
    }
    if (braking || offRoad || !moving) {
      this.interrupt();
      return braking || !moving ? 1 : Math.min(gear, 2);
    }
    this.cleanSeconds += Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
    if (this.cleanSeconds + 1e-9 < CONFIG.automaticGearbox.shiftIntervalSec) return gear;
    this.cleanSeconds = 0;
    return Math.min(GEARS.length, gear + 1);
  }

  contact(gear: number): number {
    this.interrupt();
    return gear === 0 ? 0 : Math.max(1, gear - 1);
  }
}

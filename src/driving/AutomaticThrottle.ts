import { CONFIG } from '../game/config';

interface ThrottleConditions {
  enabled: boolean;
  braking: boolean;
  lateralOffset: number;
  roadLimit: number;
}

export class AutomaticThrottle {
  private cleanSeconds = 0;

  reset(): void {
    this.cleanSeconds = 0;
  }

  /** Only simulation time counts. Braking, leaving the lane or using a physical pedal resets the ramp. */
  update(dt: number, conditions: ThrottleConditions): number {
    if (!conditions.enabled || conditions.braking || !Number.isFinite(conditions.lateralOffset)
        || Math.abs(conditions.lateralOffset) >= conditions.roadLimit) {
      this.reset();
      return 1;
    }
    const { delaySec, rampSec, maxMultiplier } = CONFIG.automaticThrottle;
    this.cleanSeconds = Math.min(delaySec + rampSec,
      this.cleanSeconds + Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0)));
    const t = Math.max(0, Math.min(1, (this.cleanSeconds - delaySec) / rampSec));
    // Smoothstep avoids an abrupt change in acceleration at either endpoint.
    return 1 + (maxMultiplier - 1) * t * t * (3 - 2 * t);
  }
}

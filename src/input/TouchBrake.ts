import { CONFIG } from '../game/config';
import { KeyboardSteering } from './KeyboardInput';

export type TouchZone = 'reserved' | 'brake' | 'left' | 'right' | 'horn';
type TouchRect = { left: number; top: number; width: number; height: number };

/** Brake owns the entire bottom strip; steering uses only the outer thirds above it. */
export function touchZone(x: number, y: number, rect: TouchRect, steering: boolean,
  brakeZone: number = CONFIG.touch.brakeZone): TouchZone {
  const dx = x - rect.left, dy = y - rect.top;
  if (rect.width <= 0 || rect.height <= 0 || dx < 0 || dy < 0 || dx > rect.width || dy > rect.height) return 'reserved';
  if (dx <= CONFIG.parentMenu.cornerSize && dy <= CONFIG.parentMenu.cornerSize) return 'reserved';
  if (dy >= rect.height * (1 - brakeZone)) return 'brake';
  if (steering && dx < rect.width / 3) return 'left';
  if (steering && dx > rect.width * 2 / 3) return 'right';
  return 'horn';
}

/** Shared pointer routing keeps steering, brake and horn mutually exclusive
 * per finger. Different fingers may steer and brake simultaneously. */
export class TouchBrake {
  private readonly pointers = new Set<number>();
  private readonly turns = new Map<number, 'left' | 'right'>();
  private readonly steering = new KeyboardSteering();
  private enabled = true;
  private touchSteering = false;
  private listener: ((braking: boolean) => void) | null = null;
  private used = false;
  private hornListener: (() => void) | null = null;
  private steeringListener: ((direction: -1 | 0 | 1) => void) | null = null;

  constructor(private readonly zone: number = CONFIG.touch.brakeZone) {}

  attach(target: HTMLElement): () => void {
    const down = (e: PointerEvent) => {
      if (!this.enabled || e.button !== 0) return;
      const zone = touchZone(e.clientX, e.clientY, target.getBoundingClientRect(), this.touchSteering, this.zone);
      if (zone === 'reserved') return;
      if (zone === 'horn') {
        if (e.pointerType === 'touch' || e.pointerType === 'pen' || this.touchSteering) this.hornListener?.();
        return;
      }
      if (zone === 'brake') {
        this.pointers.add(e.pointerId);
        this.used = true;
        this.emit();
      } else {
        this.turns.set(e.pointerId, zone);
        this.syncSteering();
      }
      try { target.setPointerCapture(e.pointerId); } catch { /* Capture is best-effort. */ }
    };
    const up = (e: PointerEvent) => {
      if (this.pointers.delete(e.pointerId)) this.emit();
      if (this.turns.delete(e.pointerId)) this.syncSteering();
    };
    const reset = () => this.releaseAll();
    const preventMenu = (e: Event) => e.preventDefault();
    target.addEventListener('pointerdown', down);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) target.addEventListener(type, up);
    target.addEventListener('contextmenu', preventMenu);
    window.addEventListener('blur', reset);
    return () => {
      target.removeEventListener('pointerdown', down);
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) target.removeEventListener(type, up);
      target.removeEventListener('contextmenu', preventMenu);
      window.removeEventListener('blur', reset);
      this.releaseAll();
    };
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.releaseAll();
  }

  setSteeringEnabled(enabled: boolean): void {
    if (this.touchSteering === enabled) return;
    this.touchSteering = enabled;
    this.releaseAll();
  }

  isSteeringEnabled(): boolean { return this.touchSteering; }
  isSteeringHeld(): boolean { return this.enabled && this.touchSteering && this.turns.size > 0; }
  getSteering(): number { return this.enabled && this.touchSteering ? this.steering.getSteering() : 0; }
  update(dtMs: number): void { this.steering.update(dtMs); }
  onSteeringChange(listener: (direction: -1 | 0 | 1) => void): void { this.steeringListener = listener; }
  onHorn(listener: () => void): void { this.hornListener = listener; }
  onChange(listener: (braking: boolean) => void): void { this.listener = listener; }
  isBraking(): boolean { return this.enabled && this.pointers.size > 0; }
  wasUsed(): boolean { return this.used; }

  private syncSteering(): void {
    const values = [...this.turns.values()];
    const left = values.includes('left'), right = values.includes('right');
    this.steering.setKeys(left, right);
    this.steeringListener?.(left === right ? 0 : left ? -1 : 1);
  }

  private releaseAll(): void {
    const hadBrake = this.pointers.size > 0;
    this.pointers.clear();
    this.turns.clear();
    this.steering.reset();
    this.steeringListener?.(0);
    if (hadBrake) this.emit();
  }

  private emit(): void { this.listener?.(this.isBraking()); }
}

/** Pure helper: is the pointer inside the bottom brake zone of the element? */
export function isInZone(e: { clientY: number }, el: { getBoundingClientRect(): { top: number; height: number } }, zone: number): boolean {
  const rect = el.getBoundingClientRect();
  return e.clientY >= rect.top + rect.height * (1 - zone);
}

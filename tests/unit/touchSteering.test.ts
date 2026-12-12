import { afterEach, describe, expect, it, vi } from 'vitest';
import { TouchBrake, touchZone } from '../../src/input/TouchBrake';

const rect = { left: 10, top: 20, width: 600, height: 300 };
afterEach(() => vi.unstubAllGlobals());

describe('touch steering', () => {
  it('reserves parent corner, bottom brake strip and center horn in all orientations', () => {
    for (const r of [rect, { left: 10, top: 20, width: 300, height: 600 }]) {
      const zone = (x: number, y: number, enabled = true) =>
        touchZone(r.left + x * r.width, r.top + y * r.height, r, enabled);
      expect(zone(0.15, 0.4)).toBe('left');
      expect(zone(0.85, 0.4)).toBe('right');
      expect(zone(0.5, 0.4)).toBe('horn');
      expect(zone(0.15, 0.4, false)).toBe('horn');
      expect(zone(0.85, 0.4, false)).toBe('horn');
      for (const x of [0.1, 0.5, 0.9]) expect(zone(x, 0.9)).toBe('brake');
      expect(zone(0.01, 0.01)).toBe('reserved');
    }
  });

  it('smoothly steers while held, brakes independently, and clears canceled pointers', () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    const target = Object.assign(new EventTarget(), { getBoundingClientRect: () => rect, setPointerCapture: vi.fn() });
    const touch = new TouchBrake();
    const detach = touch.attach(target as unknown as HTMLElement);
    const horn = vi.fn();
    touch.onHorn(horn);
    const pointer = (type: string, id: number, x = 0.15, y = 0.4) =>
      target.dispatchEvent(Object.assign(new Event(type), { pointerId: id, pointerType: 'touch', button: 0,
        clientX: rect.left + x * rect.width, clientY: rect.top + y * rect.height }));
    pointer('pointerdown', 1);
    expect(horn).toHaveBeenCalledTimes(1);
    expect(touch.getSteering()).toBe(0);
    touch.setSteeringEnabled(true);
    pointer('pointerdown', 2);
    touch.update(210);
    expect(touch.getSteering()).toBeCloseTo(-0.5);
    touch.update(210);
    expect(touch.getSteering()).toBe(-1);
    expect(touch.isBraking()).toBe(false);
    pointer('pointerdown', 3, 0.9, 0.9);
    expect(touch.isBraking()).toBe(true);
    expect(touch.getSteering()).toBe(-1);
    pointer('pointerdown', 4, 0.85);
    touch.update(320);
    expect(touch.getSteering()).toBe(0);
    pointer('pointercancel', 2);
    touch.update(420);
    expect(touch.getSteering()).toBe(1);
    pointer('lostpointercapture', 4);
    touch.update(320);
    expect(touch.getSteering()).toBe(0);
    expect(touch.isBraking()).toBe(true);
    pointer('pointerup', 3);
    expect(touch.isBraking()).toBe(false);
    pointer('pointerdown', 5, 0.5);
    expect(horn).toHaveBeenCalledTimes(2);
    pointer('pointerdown', 6);
    touch.update(420);
    touch.setEnabled(false);
    expect(touch.getSteering()).toBe(0);
    expect(touch.isSteeringHeld()).toBe(false);
    touch.setEnabled(true);
    pointer('pointerdown', 7);
    touch.update(420);
    win.dispatchEvent(new Event('blur'));
    expect(touch.getSteering()).toBe(0);
    expect(touch.isSteeringHeld()).toBe(false);
    touch.setSteeringEnabled(false);
    pointer('pointerdown', 8, 0.85);
    expect(horn).toHaveBeenCalledTimes(3);
    detach();
  });
});

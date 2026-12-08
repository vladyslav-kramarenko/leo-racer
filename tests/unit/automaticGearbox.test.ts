import { describe, expect, it } from 'vitest';
import { AutomaticGearbox } from '../../src/driving/AutomaticGearbox';

describe('automatic gearbox', () => {
  const advance = (box: AutomaticGearbox, gear: number, seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) gear = box.update(0.1, gear, true, false, false, true);
    return gear;
  };

  it('starts at first gear and climbs one gear every seven seconds, capped at fifth', () => {
    const box = new AutomaticGearbox();
    let gear = box.update(0, 3, true, false, false, true);
    expect(gear).toBe(1);
    gear = advance(box, gear, 6);
    expect(gear).toBe(1);
    gear = advance(box, gear, 1);
    expect(gear).toBe(2);
    gear = advance(box, gear, 21);
    expect(gear).toBe(5);
    expect(advance(box, gear, 70)).toBe(5);
  });

  it('drops a gear after contact and restarts the clean driving timer', () => {
    const box = new AutomaticGearbox();
    box.update(0, 3, true, false, false, true);
    const gear = advance(box, 1, 27);
    expect(gear).toBe(4);
    expect(box.contact(gear)).toBe(3);
    expect(advance(box, 3, 6)).toBe(3);
    expect(advance(box, 3, 1)).toBe(4);
  });

  it('limits gears on the shoulder, downshifts on braking and ignores manual mode', () => {
    const box = new AutomaticGearbox();
    box.update(0, 3, true, false, false, true);
    expect(box.update(0.1, 5, true, false, true, true)).toBe(2);
    expect(box.update(0.1, 2, true, true, false, true)).toBe(1);
    expect(box.update(0.1, 4, false, false, false, true)).toBe(4);
    expect(box.update(0.1, 4, false, true, true, false)).toBe(4);
  });
});

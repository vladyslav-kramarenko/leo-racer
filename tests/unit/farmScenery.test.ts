import { describe, expect, it } from 'vitest';
import { buildPropModel } from '../../src/world/props';
import { farmHills, farmSkyDecor } from '../../src/world/FarmScenery';
import { getPreset } from '../../src/world/presets';

describe('farmstead clearance', () => {
  it.each([false,true])('keeps the full rotating rotor above the barn roof (high=%s)', (high) => {
    const barn=buildPropModel('barn',high);
    expect(barn.parts).toHaveLength(1);
    const rotor=barn.parts![0];
    expect(rotor.anim.type).toBe('spin');
    const p=rotor.geometry.getAttribute('position');
    let radius=0;
    for(let i=0;i<p.count;i++) radius=Math.max(radius,Math.hypot(p.getX(i),p.getY(i)));
    // Cupola top is y=8.675; every rotor angle must clear it.
    expect(rotor.pivot[1]-radius).toBeGreaterThan(9);
    expect(barn.placementExclusion).toBeDefined();
    barn.body.dispose();
    rotor.geometry.dispose();
  });
  it('places a reserved farmstead instead of randomly overlapping barns and mills', () => {
    const items=getPreset('farm').props.items;
    expect(items.find(p=>p.kind==='barn')?.every).toBeDefined();
    expect(items.some(p=>p.kind==='windmill')).toBe(false);
  });
  it('keeps the new horizon and sky geometry finite and compact', () => {
    const hills=farmHills();
    const p=hills.geometry.getAttribute('position');
    expect(p.count).toBeLessThan(150000);
    expect(Array.from(p.array).every(Number.isFinite)).toBe(true);
    hills.geometry.dispose();
    const sky=farmSkyDecor();
    expect(sky.children).toHaveLength(2);
  });
});

describe('High autumn tree', () => {
  it('uses one baked mesh with a detailed coloured crown and bounded footprint', () => {
    const low=buildPropModel('autumnTree');
    const high=buildPropModel('autumnTree',true);
    const p=high.body.getAttribute('position'), c=high.body.getAttribute('color'), n=high.body.getAttribute('normal');
    expect(high.parts).toBeUndefined();
    expect(p.count).toBeGreaterThan(low.body.getAttribute('position').count);
    expect(p.count/3).toBeLessThan(4000);
    expect(c.count).toBe(p.count);
    expect(n.count).toBe(p.count);
    expect(Array.from(n.array).every(Number.isFinite)).toBe(true);
    expect(new Set(Array.from(c.array)).size).toBeGreaterThan(100);
    high.body.computeBoundingBox();
    const b=high.body.boundingBox!;
    expect(b.min.y).toBeGreaterThan(-0.15);
    expect(b.max.y).toBeLessThan(7.5);
    expect(b.max.x-b.min.x).toBeLessThan(6);
    expect(high.tints!.length).toBeGreaterThan(1);
    low.body.dispose();
    high.body.dispose();
  });
});

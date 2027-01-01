import { describe, expect, it } from 'vitest';
import { PassengerFlypast, passengerJetGeometry } from '../../src/world/PassengerFlypast';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { construction } from '../../src/world/presets/construction';

describe('construction passenger flypast',()=>{
  it('has a compact original merged jet silhouette',()=>{
    const geometry=passengerJetGeometry();
    geometry.computeBoundingBox();
    const bounds=geometry.boundingBox!;
    expect(bounds.max.x-bounds.min.x).toBeGreaterThan(15);
    expect(bounds.max.z-bounds.min.z).toBeGreaterThan(15);
    expect(geometry.getAttribute('position').count/3).toBeLessThan(1400);
    geometry.dispose();
  });
  it('starts after six seconds, passes high above the district and waits before reusing the single mesh',()=>{
    const flight=new PassengerFlypast(new RoadGenerator(construction.road.curve),construction.passengerFlypast!,()=>0);
    const model=flight.group.children[0];
    flight.update(5,0);expect(flight.isFlying()).toBe(false);
    flight.update(1,0);expect(flight.isFlying()).toBe(true);
    const x=flight.group.position.x;
    flight.update(9,45);
    expect(flight.group.position.x).toBeGreaterThan(x);
    expect(flight.group.position.y).toBeGreaterThan(40);
    flight.update(9,90);expect(flight.group.visible).toBe(false);
    flight.update(41,300);expect(flight.isFlying()).toBe(false);
    flight.update(1,305);expect(flight.isFlying()).toBe(true);
    expect(flight.group.children[0]).toBe(model);
  });
});

import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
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
    const jet=flight.group.children[0];
    const model=jet.children[0];
    flight.update(5,0);expect(flight.isFlying()).toBe(false);
    flight.update(1,0);expect(flight.isFlying()).toBe(true);
    const x=jet.position.x;
    flight.update(9,45);
    expect(jet.position.x).toBeGreaterThan(x);
    expect(jet.position.y).toBeGreaterThan(40);
    flight.update(9,90);expect(flight.group.visible).toBe(false);
    flight.update(41,300);expect(flight.isFlying()).toBe(false);
    flight.update(1,305);expect(flight.isFlying()).toBe(true);
    expect(jet.children[0]).toBe(model);
  });
  it('leaves a white bounded trail in world coordinates, which survives the jet and fades',()=>{
    const flight=new PassengerFlypast(new RoadGenerator(construction.road.curve),construction.passengerFlypast!,()=>0);
    const jet=flight.group.children[0],trail=flight.group.children[1] as THREE.Points;
    flight.update(6,0);
    const position=trail.geometry.getAttribute('position'),color=trail.geometry.getAttribute('color') as THREE.BufferAttribute;
    const initial=position.getX(0);
    expect(trail.visible).toBe(true);expect(color.getW(0)).toBeGreaterThan(.6);
    for(let i=0;i<10;i++)flight.update(.1,i*.3);
    expect(position.getX(0)).toBe(initial);expect(color.getW(0)).toBeLessThan(.6);
    expect(position.count).toBe(192);
    for(let i=0;i<172;i++)flight.update(.1,15+i*.4);
    expect(jet.visible).toBe(false);expect(trail.visible).toBe(true);
    flight.update(6,90);expect(trail.visible).toBe(false);expect(flight.group.visible).toBe(false);
  });
});

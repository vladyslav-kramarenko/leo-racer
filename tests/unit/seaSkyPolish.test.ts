import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { wildlife } from '../../src/world/wildlife';
import { buildTrafficGeometries } from '../../src/traffic/TrafficVehicle';
import { getPreset } from '../../src/world/presets';
import { gondolaParkingParts, GONDOLA_PARKING } from '../../src/world/gondolaParking';
import { buildPropModel } from '../../src/world/props';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';

describe('bear, regional patrol and gondola parking', () => {
  it.each([false,true])('keeps a level bear torso and four animated legs (High=%s)', high => {
    const model=wildlife('bear',high);
    expect(model.parts).toHaveLength(5);
    expect(model.parts!.filter(p=>p.anim.type==='wildlifeStride')).toHaveLength(4);
    const p=model.body.getAttribute('position');
    let front=-Infinity, rear=-Infinity;
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i);
      if(z>0.3 && z<0.8)rear=Math.max(rear,p.getY(i));
      if(z< -0.3 && z> -0.8)front=Math.max(front,p.getY(i));
    }
    expect(Math.abs(front-rear)).toBeLessThan(0.20);
    for(const g of [model.body,...model.parts!.map(p=>p.geometry)]){
      expect(Array.from(g.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
      g.dispose();
    }
  });
  it('uses regional police geometry only in Sea to Sky with matching flash frames', () => {
    const preset=getPreset('sea-to-sky');
    expect(preset.traffic.bcPolice).toBe(true);
    expect(getPreset('city').traffic.bcPolice).not.toBe(true);
    const frames=buildTrafficGeometries(['police'],false,true).get('police')!;
    expect(frames).toHaveLength(2);
    expect(Array.from(frames[0].getAttribute('position').array)).toEqual(Array.from(frames[1].getAttribute('position').array));
    expect(Array.from(frames[0].getAttribute('color').array)).not.toEqual(Array.from(frames[1].getAttribute('color').array));
    for(const g of frames){
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y).toBeLessThan(2.6);
      expect(g.boundingBox!.max.z-g.boundingBox!.min.z).toBeLessThan(5.2);
      g.dispose();
    }
  });
  it.each([false,true])('places four cars inside five marked stalls, clear of the station and mountain (High=%s)',high=>{
    const parts=gondolaParkingParts(high);
    const cars=parts.filter(p=>p.preserveColor);
    expect(GONDOLA_PARKING.stalls).toBe(5);
    expect(cars).toHaveLength(4);
    for(const car of cars){
      car.geometry.computeBoundingBox();
      const b=car.geometry.boundingBox!;
      expect(b.min.x).toBeGreaterThan(GONDOLA_PARKING.minX);
      expect(b.max.x).toBeLessThan(GONDOLA_PARKING.maxX);
      expect(b.min.z).toBeGreaterThan(GONDOLA_PARKING.minZ);
      expect(b.max.z).toBeLessThan(GONDOLA_PARKING.maxZ);
    }
    parts.forEach(p=>p.geometry.dispose());
    const model=buildPropModel('gondola',high);
    expect(model.parts).toHaveLength(2);
    expect(model.placementExclusion?.[0]).toBeGreaterThan(44);
    model.body.dispose();model.parts?.forEach(p=>p.geometry.dispose());
  });
  it('keeps gondola landmarks populated behind the railway on curved chunks',()=>{
    const p=getPreset('sea-to-sky'), road=new RoadGenerator(p.road.curve);
    const spawner=new ObjectSpawner(road,p.props,1,undefined,undefined,undefined,false,false,p.freightRailway!.offset);
    const pool=(spawner as unknown as {pools:Map<string,{active:boolean[];mesh:THREE.InstancedMesh}>}).pools.get('gondola')!;
    let placed=0;
    for(const chunk of [4,17,30,43,56]){
      spawner.populate(0,chunk);
      if(pool.active.some(Boolean))placed++;
    }
    expect(placed).toBeGreaterThan(0);
  });
});

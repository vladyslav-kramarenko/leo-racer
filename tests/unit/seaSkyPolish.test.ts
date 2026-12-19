import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { wildlife } from '../../src/world/wildlife';
import { buildTrafficGeometries } from '../../src/traffic/TrafficVehicle';
import { getPreset } from '../../src/world/presets';
import { gondolaParkingParts, GONDOLA_PARKING } from '../../src/world/gondolaParking';
import { buildPropModel } from '../../src/world/props';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { railwayPropClear } from '../../src/world/railClearance';
import { CONFIG } from '../../src/game/config';

describe('bear, regional patrol and gondola parking', () => {
  it.each([false,true])('keeps a level bear torso and four animated legs (High=%s)', high => {
    const model=wildlife('bear',high);
    expect(model.parts).toHaveLength(5);
    expect(model.parts!.filter(p=>p.anim.type==='wildlifeStride')).toHaveLength(4);
    // The higher head and raised belly distinguish the reference model from the old squat bear.
    model.body.computeBoundingBox();
    expect(model.body.boundingBox!.min.y).toBeGreaterThan(0.5);
    const head=model.parts![0];
    head.geometry.computeBoundingBox();
    expect(head.geometry.boundingBox!.max.y+head.pivot[1]).toBeGreaterThan(2.3);
    expect(new Set(Array.from(model.body.getAttribute('color').array)).size).toBeGreaterThan(50);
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
    const parking=buildPropModel('gondolaParking',high);
    expect(parking.parts).toBeUndefined();
    expect(parking.placementExclusion).toEqual([24,20]);
    parking.body.dispose();
    model.body.dispose();model.parts?.forEach(p=>p.geometry.dispose());
  });
  it.each([false,true])('spawns a separate parking lot in the chunk after each gondola, behind the railway (High=%s)', high=>{
    const p=getPreset('sea-to-sky'), road=new RoadGenerator(p.road.curve);
    const station=p.props.items.find(x=>x.kind==='gondola')!;
    const parking=p.props.items.find(x=>x.kind==='gondolaParking')!;
    expect(parking.every?.chunks).toBe(station.every?.chunks);
    expect(parking.every?.offset).toBe((station.every?.offset??0)+1);
    const model=buildPropModel('gondolaParking',high);
    model.body.computeBoundingBox();
    const edge=CONFIG.road.halfWidth+CONFIG.road.shoulderWidth;
    // Test both ends of the random placement interval, not just one seed.
    for(let chunk=-8;chunk<150;chunk+=13)for(const fraction of [0.4,0.5,0.6]){
      const s=(chunk+fraction)*CONFIG.world.chunkLength;
      const f=road.frame(s);
      const yaw=Math.atan2(f.rx,f.rz);
      for(const d of [edge+parking.minDistance,edge+parking.maxDistance]){
        expect(railwayPropClear(road,p.freightRailway!.offset,s,d,1,yaw,model.body.boundingBox!)).toBe(true);
      }
    }
    model.body.dispose();
    const spawner=new ObjectSpawner(road,p.props,2,undefined,undefined,undefined,high,false,p.freightRailway!.offset);
    const pools=(spawner as unknown as {pools:Map<string,{active:boolean[];mesh:THREE.InstancedMesh}>}).pools;
    const stationPool=pools.get('gondola')!, lotPool=pools.get('gondolaParking')!;
    let placed=0;
    for(const chunk of [4,17,30,43,56]){
      spawner.populate(0,chunk);
      spawner.populate(1,chunk+1);
      expect(lotPool.active[0]).toBe(false);
      expect(lotPool.active[1]).toBe(true);
      if(stationPool.active[0])placed++;
    }
    expect(placed).toBeGreaterThan(0);
  });
});

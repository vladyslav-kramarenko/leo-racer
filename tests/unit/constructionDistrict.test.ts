import {describe,it,expect} from 'vitest';
import {ConstructionDistrict,districtKind,districtReserved,junctionGapClear} from '../../src/world/ConstructionDistrict';
import {RoadGenerator} from '../../src/world/RoadGenerator';
import {construction} from '../../src/world/presets/construction';
import type {TrafficManager} from '../../src/traffic/TrafficManager';
import * as THREE from 'three';

describe('construction district',()=>{
  it('reserves residential blocks and recurring intersections, not the quarry or trench',()=>{
    for(let n=-2;n<=2;n++) {
      expect(districtKind(8*n+6)).toBe('junction');
      expect(districtReserved(8*n+1)).toBe(false);
      expect(districtReserved(8*n+3)).toBe(false);
      expect(districtReserved(8*n+5)).toBe(true);
    }
  });
  it('yields to an accelerating bus and approaching vehicles in either lane',()=>{
    const s=260;
    expect(junctionGapClear(s,{s:230,speed:0},[])).toBe(false);
    expect(junctionGapClear(s,{s:185,speed:25},[])).toBe(false);
    expect(junctionGapClear(s,{s:150,speed:8},[])).toBe(true);
    expect(junctionGapClear(s,{s:280,speed:8},[])).toBe(true);
    for(const direction of [-1,1]) {
      expect(junctionGapClear(s,{s:120,speed:8},[{active:true,s:s-direction*22,speed:direction*10,halfLength:3}])).toBe(false);
      expect(junctionGapClear(s,{s:120,speed:8},[{active:true,s:s+direction*70,speed:direction*10,halfLength:3}])).toBe(true);
    }
  });
  it('waits on the side street, crosses in a clear gap, guards spawning and respects traffic off',()=>{
    const district=new ConstructionDistrict(new RoadGenerator(construction.road.curve),1);
    const geometry=new THREE.BoxGeometry(2,1,4);
    let density='normal';
    const traffic={getDensity:()=>density,crossingGeometry:()=>geometry,vehicleMotions:[]} as unknown as TrafficManager;
    district.assign(0,6);
    const car=(district.group.children[0] as THREE.Group).children[1] as THREE.Mesh;
    for(let i=0;i<120;i++)district.update(.1,{s:250,speed:8},traffic);
    expect(car.visible).toBe(true);expect(car.position.x).toBeCloseTo(-13,1);
    district.update(.1,{s:281,speed:8},traffic);
    expect(district.spawnClear(260)).toBe(false);
    for(let i=0;i<20;i++)district.update(.1,{s:281,speed:8},traffic);
    expect(car.position.x).toBeGreaterThan(0);
    density='off';district.update(.1,{s:281,speed:8},traffic);expect(car.visible).toBe(false);expect(district.spawnClear(260)).toBe(true);
    district.assign(0,1);expect(car.visible).toBe(false);
    expect(district.group.children).toHaveLength(1);
  });
});

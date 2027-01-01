import {describe,it,expect} from 'vitest';
import {ConstructionDistrict,districtKind,districtReserved,junctionGapClear} from '../../src/world/ConstructionDistrict';
import {CONSTRUCTION_BLOCKS,DISTRICT_CYCLE,QUARRY_CHUNK,TRENCH_CHUNK,districtBlock,districtShoulderSide} from '../../src/world/constructionPlan';
import {RoadGenerator} from '../../src/world/RoadGenerator';
import {construction} from '../../src/world/presets/construction';
import type {TrafficManager} from '../../src/traffic/TrafficManager';
import * as THREE from 'three';

describe('construction district',()=>{
  it('uses a deterministic district plan; roads separate blocks and large worksites have reserved footprint',()=>{
    expect(CONSTRUCTION_BLOCKS).toHaveLength(20);
    for(let n=-2;n<=2;n++) {
      for(const i of [2,6,10,16])expect(districtKind(DISTRICT_CYCLE*n+i)).toBe('junction');
      for(const i of [12,13,14])expect(districtBlock(DISTRICT_CYCLE*n+i)).not.toBe('junction');
      expect(districtBlock(DISTRICT_CYCLE*n+QUARRY_CHUNK)).toEqual(['green','quarry']);
      expect(districtBlock(DISTRICT_CYCLE*n+TRENCH_CHUNK)).toEqual(['trench','midrise']);
      expect(districtReserved(DISTRICT_CYCLE*n+1)).toBe(true);
    }
    expect(districtBlock(0)).toEqual(['townBuild','townhomes']);
    expect(districtBlock(1)).toEqual(['townBuild','towerPark']);
    expect(districtBlock(3)).toEqual(['towerBuild','midrise']);
    expect([0,1,3,8,13,16,19].map(districtShoulderSide)).toEqual([-1,-1,-1,-1,1,null,null]);
    expect(construction.props.items.every(p=>p.every&&districtKind(p.every.offset!)==='block')).toBe(true);
    expect(construction.props.perChunk).toEqual([0,0]);
  });
  it('constructs a visible tall finished tower and a separate ten-storey shell with bounded geometry',()=>{
    const district=new ConstructionDistrict(new RoadGenerator(construction.road.curve),1);
    const mesh=(district.group.children[0] as THREE.Group).children[0] as THREE.Mesh;
    district.assign(0,1);mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.max.y).toBeGreaterThan(32);
    expect(mesh.geometry.boundingBox!.max.y).toBeLessThan(37);
    district.assign(0,3);mesh.geometry.computeBoundingBox();
    expect(mesh.geometry.boundingBox!.max.y).toBeGreaterThan(28);
    const cache=new Set<THREE.BufferGeometry>();
    for(let i=-20;i<20;i++){
      district.assign(0,i);cache.add(mesh.geometry);
      expect(mesh.geometry.getAttribute('position').count/3).toBeLessThan(6500);
    }
    expect(cache.size).toBe(DISTRICT_CYCLE);
  });
  it('reuses animated fountain jets on the two water plazas and hides them on other parcels',()=>{
    const district=new ConstructionDistrict(new RoadGenerator(construction.road.curve),1);
    const fountain=(district.group.children[0] as THREE.Group).children[2] as THREE.Points;
    const traffic={getDensity:()=>'off',vehicleMotions:[]} as unknown as TrafficManager;
    const geometry=fountain.geometry;
    for(const i of [4,18,24]){
      district.assign(0,i);
      expect(fountain.visible).toBe(true);
      expect(fountain.geometry).toBe(geometry);
      expect(fountain.position.x).toBeCloseTo(17.6);
      const positions=geometry.getAttribute('position');
      const before=positions.getX(0);
      district.update(.22,{s:0,speed:0},traffic);
      expect(positions.getX(0)).not.toBe(before);
      expect(positions.count).toBeLessThan(500);
      expect(fountain.material).toBeInstanceOf(THREE.PointsMaterial);
    }
    for(const i of [1,2,15]){district.assign(0,i);expect(fountain.visible).toBe(false);}
    expect(districtBlock(15)).toEqual(['green','pondPark']);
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
    district.assign(0,2);
    const car=(district.group.children[0] as THREE.Group).children[1] as THREE.Mesh;
    for(let i=0;i<120;i++)district.update(.1,{s:90,speed:8},traffic);
    expect(car.visible).toBe(true);expect(car.position.x).toBeCloseTo(-13,1);
    district.update(.1,{s:121,speed:8},traffic);
    expect(district.spawnClear(100)).toBe(false);
    for(let i=0;i<20;i++)district.update(.1,{s:121,speed:8},traffic);
    expect(car.position.x).toBeGreaterThan(0);
    density='off';district.update(.1,{s:121,speed:8},traffic);expect(car.visible).toBe(false);expect(district.spawnClear(100)).toBe(true);
    district.assign(0,1);expect(car.visible).toBe(false);
    expect(district.group.children).toHaveLength(1);
  });
});

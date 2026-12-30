import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { ObjectSpawner } from '../../src/world/ObjectSpawner';
import { getPreset } from '../../src/world/presets';
import { railwayPropClear } from '../../src/world/railClearance';

describe('railway scenery clearance', () => {
  const p=getPreset('sea-to-sky');
  const road=new RoadGenerator(p.road.curve);
  const offset=p.freightRailway!.offset;
  it('rejects rocks on the railway but allows beach and forest scenery', () => {
    const bounds=new THREE.Box3(new THREE.Vector3(-1,0,-1),new THREE.Vector3(1,1,1));
    for(const s of [-80,0,40,180,420]){
      expect(railwayPropClear(road,offset,s,offset,1,0,bounds)).toBe(false);
      expect(railwayPropClear(road,offset,s,offset+2,1,0,bounds)).toBe(false);
      expect(railwayPropClear(road,offset,s,-11,1,0,bounds)).toBe(true);
      expect(railwayPropClear(road,offset,s,22,1,0,bounds)).toBe(true);
    }
  });
  it.each([false,true])('keeps generated rock and bush footprints off the track (high=%s)', high => {
    const spawner=new ObjectSpawner(road,p.props,1,undefined,undefined,undefined,high,false,offset);
    const pools=(spawner as unknown as {pools:Map<string,{mesh:THREE.InstancedMesh;active:boolean[]}>}).pools;
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
    let placed=0;
    for(let chunk=-2;chunk<30;chunk++){
      spawner.populate(0,chunk);
      for(const kind of ['rock','bush','log','flowers']){
        const pool=pools.get(kind)!;
        const bounds=pool.mesh.geometry.boundingBox!;
        for(let i=0;i<pool.active.length;i++){
          if(!pool.active[i])continue;
          placed++;
          pool.mesh.getMatrixAt(i,matrix);
          const inverse=matrix.clone().invert();
          for(let s=chunk*40-20;s<(chunk+1)*40+20;s+=1){
            const rail=road.point(s,offset);
            point.set(rail.x,0,rail.z).applyMatrix4(inverse);
            const gap=Math.hypot(Math.max(bounds.min.x-point.x,0,point.x-bounds.max.x),Math.max(bounds.min.z-point.z,0,point.z-bounds.max.z))*new THREE.Vector3().setFromMatrixScale(matrix).x;
            expect(gap).toBeGreaterThan(1.9);
          }
        }
      }
    }
    expect(placed).toBeGreaterThan(10);
  });
});

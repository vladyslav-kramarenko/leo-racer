import {describe,expect,it} from 'vitest';
import {CONSTRUCTION_VIEW} from '../../src/world/constructionView';
import {CONFIG} from '../../src/game/config';
import {getPreset} from '../../src/world/presets';
import {RoadGenerator} from '../../src/world/RoadGenerator';
import {TrafficManager} from '../../src/traffic/TrafficManager';

describe('Construction distant traffic',()=>{
  const preset=getPreset('construction');
  it('extends road and fog without increasing the traffic cap',()=>{
    expect(CONSTRUCTION_VIEW.chunksAhead*CONFIG.world.chunkLength+CONFIG.camera.distance).toBeGreaterThan(CONSTRUCTION_VIEW.fogFar);
    expect(CONSTRUCTION_VIEW.cameraFar).toBeGreaterThan(CONSTRUCTION_VIEW.fogFar);
    expect(CONSTRUCTION_VIEW.spawnRange[0]).toBeGreaterThan(CONSTRUCTION_VIEW.fogFar);
    const t=new TrafficManager(new RoadGenerator(preset.road.curve),preset.traffic,'normal',()=>.3);
    t.update(2,2,{s:0,d:0,speed:0});
    const v=t.vehicleMotions.find(v=>v.active)!;expect(v.s).toBeGreaterThan(280);
  });
  it('pre-seeds construction before the first frame, once, and respects Off',()=>{
    const road=new RoadGenerator(preset.road.curve),t=new TrafficManager(road,preset.traffic,'normal',()=>.3);
    t.seedInitial({s:50,d:0},0);t.seedInitial({s:50,d:0},0);
    expect(t.vehicleMotions.filter(v=>v.active).map(v=>v.s-50)).toEqual([...CONSTRUCTION_VIEW.initialDistances]);
    expect(t.activeCount()).toBeLessThanOrEqual(CONFIG.traffic.density.normal.max);
    const off=new TrafficManager(road,preset.traffic,'off',()=>.3);off.seedInitial({s:0,d:0},0);expect(off.activeCount()).toBe(0);
  });
  it('does not age-recycle a still-visible vehicle after 120 seconds',()=>{
    const t=new TrafficManager(new RoadGenerator(preset.road.curve),preset.traffic,'normal',()=>.3);
    t.seedInitial({s:0,d:0},0);const v=t.vehicleMotions.find(v=>v.active)!;
    Object.assign(v,{s:150,age:121,speed:1});t.update(.01,121,{s:0,d:0,speed:0});expect(v.active).toBe(true);
  });
});

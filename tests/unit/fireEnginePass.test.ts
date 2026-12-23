import { TrafficManager } from '../../src/traffic/TrafficManager';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { construction } from '../../src/world/presets/construction';
import { assert, test } from 'vitest';
test.each([false,true])("fire engine passes once, stop arm %s", (hold) => {
 const manager = new TrafficManager(new RoadGenerator(construction.road.curve),construction.traffic,'normal',()=>0.99);
 let s=0,pass=0,contact=0,behind=false,left=false,returned=false,stopped=false;
 manager.onPass(kind=>{assert.equal(kind,'fireEngine');pass++});
 manager.onContact(()=>contact++);
 for(let i=0;i<1800;i++){
  const t=i/60, stop=hold&&t>4&&t<15, speed=stop?0:8.3;
  s+=speed/60;
  manager.update(1/60,t,{s,d:1.8,speed,stopArmActive:stop});
  const truck=manager.vehicleMotions.find(v=>v.active);
  if(!truck) continue;
  if(stop){assert.ok(truck.s<s);if(t>14&&truck.speedScale<0.01)stopped=true}
  behind ||= truck.s<s-60; left ||= truck.d<0; returned ||= truck.s>s+20&&truck.d>1.6;
 }
 assert.ok(behind&&left&&pass===1&&!contact&&returned&&(!hold||stopped));
});

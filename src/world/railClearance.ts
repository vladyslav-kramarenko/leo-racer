import type { Box3 } from 'three';
import type { RoadGenerator } from './RoadGenerator';

/** Ballast is 3.8m wide. Extra clearance covers train overhang, curves and
 * gaps between the 2.5m samples. Called only when assigning a prop to a chunk. */
const CLEARANCE = 3.6;
export function railwayPropClear(road: RoadGenerator, offset: number, s: number, d: number,
  scale: number, yaw: number, bounds: Box3): boolean {
  const center = road.point(s,d);
  const c=Math.cos(yaw), sin=Math.sin(yaw);
  const radius=Math.hypot(Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x)),
    Math.max(Math.abs(bounds.min.z),Math.abs(bounds.max.z)))*scale;
  // The track can be slightly ahead/behind the road parameter on curves.
  const reach=radius+Math.abs(d)+Math.abs(offset)+CLEARANCE+3;
  const sample={x:0,z:0};
  for(let t=s-reach;t<=s+reach+2.5;t+=2.5){
    road.point(t,offset,sample);
    const dx=sample.x-center.x,dz=sample.z-center.z;
    if(dx*dx+dz*dz>(radius+CLEARANCE)**2)continue;
    const x=(c*dx-sin*dz)/scale,z=(sin*dx+c*dz)/scale;
    const gx=Math.max(bounds.min.x-x,0,x-bounds.max.x)*scale;
    const gz=Math.max(bounds.min.z-z,0,z-bounds.max.z)*scale;
    if(Math.hypot(gx,gz)<CLEARANCE)return false;
  }
  return true;
}

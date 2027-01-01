import type { RoadGenerator } from './RoadGenerator';

/** Endpoints of a road-relative strip cut by a transverse street. The cut is
 * solved in the street's local coordinate system, even on a curved main road. */
export function crossingCut(road:RoadGenerator,s0:number,length:number,d:number,halfWidth:number):readonly [number,number] {
  const frame=road.frame(s0+length/2);
  const solve=(target:number)=>{
    let lo=s0,hi=s0+length;
    for(let i=0;i<24;i++){
      const mid=(lo+hi)/2,p=road.point(mid,d);
      const along=(p.x-frame.x)*frame.fx+(p.z-frame.z)*frame.fz;
      if(along<target)lo=mid;else hi=mid;
    }
    return (lo+hi)/2;
  };
  return [solve(-halfWidth),solve(halfWidth)];
}

/** Reuse the same number of rows for a two-part strip; rows at the two
 * asphalt edges are independent, with no triangles connecting them. */
export function chunkStripS(row:number,segments:number,s0:number,length:number,cut?:readonly [number,number]):number {
  if(!cut)return s0+length*row/segments;
  const split=Math.floor(segments/2);
  return row<=split?s0+(cut[0]-s0)*row/split:cut[1]+(s0+length-cut[1])*(row-split-1)/(segments-split-1);
}

export function chunkStripIndices(segments:number,strips:number,cut:boolean):number[] {
  const result:number[]=[];
  for(let k=0;k<strips;k++)for(let i=0;i<segments;i++){
    if(cut&&i===Math.floor(segments/2))continue;
    const a=k*(segments+1)*2+i*2;
    result.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  return result;
}

import { describe, expect, it } from 'vitest';
import { crossingCut, chunkStripS, chunkStripIndices } from '../../src/world/roadCrossing';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { construction } from '../../src/world/presets/construction';
import { JUNCTION_HALF_WIDTH, districtCrossingHalfWidth } from '../../src/world/constructionPlan';

describe('physical Construction crossing openings',()=>{
  it('clips road, verge, sidewalk and curb exactly against the transverse street on all curves',()=>{
    const road=new RoadGenerator(construction.road.curve);
    for(const index of [-18,-14,-10,-4,2,6,10,16,22,26,30,36]){
      expect(districtCrossingHalfWidth(index)).toBe(JUNCTION_HALF_WIDTH);
      const s0=index*40,frame=road.frame(s0+20);
      for(const d of [-10.5,-10.25,-8.35,-6.5,6.5,8.35,10.25,10.5]){
        const cut=crossingCut(road,s0,40,d,JUNCTION_HALF_WIDTH);
        const along=(s:number)=>{const p=road.point(s,d);return (p.x-frame.x)*frame.fx+(p.z-frame.z)*frame.fz;};
        expect(along(cut[0])).toBeCloseTo(-JUNCTION_HALF_WIDTH,4);
        expect(along(cut[1])).toBeCloseTo(JUNCTION_HALF_WIDTH,4);
        const rows=Array.from({length:17},(_,i)=>chunkStripS(i,16,s0,40,cut));
        expect(rows[0]).toBe(s0);expect(rows[16]).toBe(s0+40);
        for(const [i,s] of rows.entries())expect(i<=8?along(s)<=-4.8+1e-5:along(s)>=4.8-1e-5).toBe(true);
      }
    }
    expect(districtCrossingHalfWidth(4)).toBeUndefined();
  });
  it('uses fixed pooled index buffers with no triangles bridging the gap',()=>{
    for(const strips of [1,6]){
      const normal=chunkStripIndices(16,strips,false),cut=chunkStripIndices(16,strips,true);
      expect(normal.length-cut.length).toBe(strips*6);
      for(let i=0;i<cut.length;i+=3){
        const rows=cut.slice(i,i+3).map(v=>Math.floor((v%34)/2));
        expect(Math.max(...rows)<=8||Math.min(...rows)>8).toBe(true);
      }
    }
  });
});

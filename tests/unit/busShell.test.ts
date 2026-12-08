import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { busShellGeometry } from '../../src/vehicle/BusShell';

describe('continuous school bus shell', () => {
  it('has a closed, outward-facing surface with a rounded rear roof', () => {
    const g = busShellGeometry();
    g.computeBoundingBox();
    const bounds = g.boundingBox!;
    expect(bounds.min.z).toBeCloseTo(-2.7);
    expect(bounds.max.z).toBeCloseTo(3.5);
    expect(bounds.max.x-bounds.min.x).toBeCloseTo(2.5);
    expect(bounds.max.y).toBeCloseTo(2.94);
    const p=g.getAttribute('position'), n=g.getAttribute('normal');
    expect(Array.from(n.array).every(Number.isFinite)).toBe(true);
    expect(g.index!.count/3).toBeLessThan(3500);
    const edges=new Map<string,number>();
    for(let i=0;i<g.index!.count;i+=3){
      const ids=[g.index!.getX(i),g.index!.getX(i+1),g.index!.getX(i+2)];
      for(let j=0;j<3;j++){
        const key=[ids[j],ids[(j+1)%3]].sort((a,b)=>a-b).join(':');
        edges.set(key,(edges.get(key)??0)+1);
      }
    }
    expect(Array.from(edges.values()).every(count=>count===2)).toBe(true);
    let backTop=-Infinity;
    for(let i=0;i<p.count;i++)if(Math.abs(p.getZ(i)-3.5)<1e-4)backTop=Math.max(backTop,p.getY(i));
    expect(backTop).toBeCloseTo(2.8);
    g.dispose();
  });

  it('retains a solid rear mounting surface behind the lights, sign and door', () => {
    const g=busShellGeometry();
    const material=new THREE.MeshBasicMaterial();
    const shell=new THREE.Mesh(g,material);
    const ray=new THREE.Raycaster();
    for(const [x,y] of [[0,2.51],[-0.96,2.49],[0.96,2.49],[-0.65,2.49],[0.65,2.49],[-0.96,1.20],[0.96,1.20],[0,1.5]]){
      ray.set(new THREE.Vector3(x,y,5),new THREE.Vector3(0,0,-1));
      const hit=ray.intersectObject(shell)[0];
      expect(hit).toBeDefined();
      expect(hit.point.z).toBeCloseTo(3.5,4);
    }
    g.dispose();material.dispose();
  });
});

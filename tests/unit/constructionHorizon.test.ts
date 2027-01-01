import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { constructionHorizon, constructionHorizonGeometry, constructionRidgeHeight } from '../../src/world/constructionHorizon';

describe('Construction layered woodland horizon',()=>{
  it('has a valley through the front and rear of the close foothills, distant relief behind it',()=>{
    expect(constructionRidgeHeight(2,Math.PI/2,150)).toBeLessThan(2);
    expect(constructionRidgeHeight(2,3*Math.PI/2,150)).toBeLessThan(2);
    expect(constructionRidgeHeight(2,0,150)).toBeGreaterThan(7);
    expect(constructionRidgeHeight(0,Math.PI/2,232)).toBeGreaterThan(15);
  });
  it('uses deterministic, bounded indexed terrain and trees in a single mobile-friendly mesh',()=>{
    const mesh=constructionHorizon(),geometry=mesh.geometry;
    expect(mesh.material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(mesh.name).toBe('construction-wooded-horizon');
    expect(geometry.index!.count/3).toBeLessThan(28000);
    expect(geometry.index!.count/3).toBeGreaterThan(12000);
    expect(geometry.boundingSphere!.radius).toBeLessThan(260);
    const position=geometry.getAttribute('position'),color=geometry.getAttribute('color'),other=constructionHorizonGeometry();
    expect(position.count).toBe(color.count);
    expect(Array.from(position.array).every(Number.isFinite)).toBe(true);
    expect(Array.from(color.array).every(Number.isFinite)).toBe(true);
    expect(Array.from(position.array)).toEqual(Array.from(other.getAttribute('position').array));
    expect(Array.from(geometry.index!.array)).toEqual(Array.from(other.index!.array));
    other.dispose();geometry.dispose();(mesh.material as THREE.Material).dispose();
  });
});

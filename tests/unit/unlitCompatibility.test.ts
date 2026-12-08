import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { UnlitCompatibility } from '../../src/game/UnlitCompatibility';

describe('Low graphics compatibility', () => {
  it('reuses unlit materials without losing texture, fog, transparency or live color', () => {
    const fallback = new UnlitCompatibility();
    const texture = new THREE.Texture();
    const source = new THREE.MeshLambertMaterial({ color: '#ecaa24', map: texture,
      vertexColors: true, transparent: true, opacity: 0.7, fog: true });
    const basic = fallback.material(source) as THREE.MeshBasicMaterial;
    expect(basic).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(basic.map).toBe(texture);
    expect(basic.vertexColors).toBe(true);
    expect(basic.transparent).toBe(true);
    expect(basic.opacity).toBe(0.7);
    expect(basic.fog).toBe(true);
    source.color.set('#ff0000');
    expect(basic.color.getHex()).toBe(0xff0000);
    expect(fallback.material(source)).toBe(basic);
    expect(fallback.material(basic)).toBe(basic);
  });

  it('covers Phong and Standard, including instanced and multi-material meshes', () => {
    const fallback = new UnlitCompatibility();
    const scene = new THREE.Scene();
    const geometry = new THREE.BoxGeometry();
    const lit = new THREE.MeshPhongMaterial();
    const originalBasic = new THREE.MeshBasicMaterial();
    const pooled = new THREE.InstancedMesh(geometry, lit, 2);
    const multi = new THREE.Mesh(geometry, [new THREE.MeshStandardMaterial(), originalBasic]);
    scene.add(pooled, multi);
    fallback.apply(scene);
    expect(pooled.material).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(multi.material[0]).toBeInstanceOf(THREE.MeshBasicMaterial);
    expect(multi.material[1]).toBe(originalBasic);
    const first = pooled.material;
    fallback.apply(scene);
    expect(pooled.material).toBe(first);
  });

  it('retains custom terrain shader hooks and distinguishes shader cache keys', () => {
    const fallback = new UnlitCompatibility();
    const source = new THREE.MeshLambertMaterial();
    source.customProgramCacheKey = () => 'ground-cutouts-2';
    const replacement = fallback.material(source);
    expect(replacement.onBeforeCompile).toBe(source.onBeforeCompile);
    expect(replacement.customProgramCacheKey()).toBe('leo-unlit:ground-cutouts-2');
  });
});

import { describe, it, expect } from 'vitest';
import { coastPolishEnabled, coastSky, COAST_HAZE_STOPS } from '../../src/world/coastPanorama';
import { CoastForest, coastTrees, COAST_TREES_PER_CHUNK } from '../../src/world/coastForest';
import { seaToSky } from '../../src/world/presets/seaToSky';
import { RoadGenerator } from '../../src/world/RoadGenerator';
import { CONFIG } from '../../src/game/config';
import * as THREE from 'three';

describe('coastal atmosphere', () => {
  it('matches the horizon and far-fog color, before the camera clip', () => {
    const sky = coastSky(seaToSky.sky);
    expect(sky.horizon).toBe(sky.fogColor);
    expect(sky.fogNear).toBeLessThan(sky.fogFar);
    expect(sky.fogFar).toBeLessThan(CONFIG.camera.far);
    expect(COAST_HAZE_STOPS.at(-1)).toEqual([1, 1]);
    expect(COAST_HAZE_STOPS.every((stop, i) => i === 0 || stop[1] > COAST_HAZE_STOPS[i - 1][1])).toBe(true);
  });
  it('isolates the new visual and preserves off/classic controls', () => {
    for (const param of ['', '?panorama=2k', '?panorama=4k']) expect(coastPolishEnabled('sea-to-sky', param)).toBe(true);
    for (const param of ['?panorama=classic', '?panorama=off']) expect(coastPolishEnabled('sea-to-sky', param)).toBe(false);
    expect(coastPolishEnabled('nature', '')).toBe(false);
  });
  it('generates deterministic bounded forest and maintains the landmark clearing', () => {
    for (let i = -40; i < 40; i++) {
      const trees = coastTrees(i);
      expect(trees).toEqual(coastTrees(i));
      const phase = ((i % 13) + 13) % 13;
      if (phase >= 3 && phase <= 6) expect(trees).toHaveLength(0);
      else expect(trees).toHaveLength(COAST_TREES_PER_CHUNK);
      for (const tree of trees) {
        expect(tree.offset).toBeGreaterThan(42);
        expect(tree.s).toBeGreaterThan(i * CONFIG.world.chunkLength);
        expect(tree.s).toBeLessThan((i + 1) * CONFIG.world.chunkLength);
      }
    }
  });
  it('reuses one fixed mesh when a populated chunk becomes a clearing and back', () => {
    const forest = new CoastForest(new RoadGenerator(seaToSky.road.curve), 2);
    const mesh = forest.mesh;
    const matrix = new THREE.Matrix4();
    forest.assign(1, 0);
    mesh.getMatrixAt(COAST_TREES_PER_CHUNK, matrix);
    expect(matrix.elements[0]).not.toBe(0);
    forest.assign(1, 4);
    mesh.getMatrixAt(COAST_TREES_PER_CHUNK, matrix);
    expect(matrix.elements[0]).toBe(0);
    forest.assign(1, 13);
    expect(forest.mesh).toBe(mesh);
    expect(mesh.count).toBe(COAST_TREES_PER_CHUNK * 2);
    mesh.getMatrixAt(COAST_TREES_PER_CHUNK, matrix);
    expect(matrix.elements[0]).not.toBe(0);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
});

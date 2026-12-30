import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { advanceWetness, rippleNormalTexture } from '../../src/world/alpineSurfaces';

describe('Nature High surfaces', () => {
  it('wets the road quickly and dries it gradually after rain', () => {
    const wet = advanceWetness(0, 1, 6);
    expect(wet).toBeGreaterThan(0.9);
    const afterRainbow = advanceWetness(wet, 0, 8);
    expect(afterRainbow).toBeGreaterThan(0.5);
    expect(afterRainbow).toBeLessThan(wet);
    expect(advanceWetness(wet, 0, 100)).toBeLessThan(0.001);
    expect(advanceWetness(wet, 0, 0)).toBe(wet);
    expect(advanceWetness(wet, 0, NaN)).toBe(wet);
  });

  it('keeps wetness within the valid range and independent of frame rate', () => {
    let wet = 0;
    for (let i = 0; i < 180; i++) wet = advanceWetness(wet, 1, 1 / 60);
    expect(wet).toBeCloseTo(advanceWetness(0, 1, 3), 8);
    expect(advanceWetness(0, 5, 100)).toBeLessThanOrEqual(1);
    expect(advanceWetness(1, -5, 100)).toBeGreaterThanOrEqual(0);
  });

  it('generates bounded, repeating tangent-space normals without canvas assets', () => {
    const texture = rippleNormalTexture(32);
    try {
      expect(texture.image.width).toBe(32);
      expect(texture.image.height).toBe(32);
      expect(texture.wrapS).toBe(THREE.RepeatWrapping);
      expect(texture.wrapT).toBe(THREE.RepeatWrapping);
      expect(texture.generateMipmaps).toBe(true);
      const data = texture.image.data;
      if (!data) throw new Error('Missing ripple texture data');
      expect(data.length).toBe(32 * 32 * 4);
      for (let i = 0; i < data.length; i += 4) {
        const x = data[i] / 127.5 - 1;
        const y = data[i + 1] / 127.5 - 1;
        const z = data[i + 2] / 127.5 - 1;
        expect(z).toBeGreaterThan(0.9);
        expect(Math.hypot(x, y, z)).toBeCloseTo(1, 2);
        expect(data[i + 3]).toBe(255);
      }
    } finally {
      texture.dispose();
    }
  });
});

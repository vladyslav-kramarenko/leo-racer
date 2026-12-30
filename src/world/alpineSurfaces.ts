import * as THREE from 'three';

/** Rain wets the asphalt quickly, then leaves a slowly drying surface after the rainbow. */
export function advanceWetness(current: number, rain: number, dt: number): number {
  const target = THREE.MathUtils.clamp(rain, 0, 1);
  const seconds = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const tau = target > current ? 1.8 : 14;
  return THREE.MathUtils.clamp(target + (current - target) * Math.exp(-seconds / tau), 0, 1);
}

/** Tileable procedural ripple normals, with no external asset or per-frame regeneration. */
export function rippleNormalTexture(size = 128): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size * Math.PI * 2;
    const v = y / size * Math.PI * 2;
    const dx = 0.17 * Math.cos(3 * u + 8 * v) + 0.08 * Math.cos(7 * u - 3 * v);
    const dy = 0.26 * Math.cos(3 * u + 8 * v) - 0.12 * Math.cos(7 * u - 3 * v);
    const n = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    data.set([Math.round(127.5 + 127.5 * dx / n), Math.round(127.5 + 127.5 * dy / n),
      Math.round(127.5 + 127.5 / n), 255], i);
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** One static cube capture of the actual skyline, not a second scene render every frame.
 * The horizon meshes follow the bus, so a capture at their original origin is reusable. */
export function captureAlpineHorizon(renderer: THREE.WebGLRenderer, sources: readonly THREE.Mesh[]): THREE.WebGLCubeRenderTarget {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c8dfe8');
  const materials: THREE.MeshBasicMaterial[] = [];
  for (const source of sources) {
    const original = Array.isArray(source.material) ? source.material[0] : source.material;
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true, side: original.side, fog: false, depthWrite: original.depthWrite,
    });
    materials.push(material);
    const mesh = new THREE.Mesh(source.geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = source.renderOrder;
    scene.add(mesh);
  }
  const target = new THREE.WebGLCubeRenderTarget(128, {
    generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const camera = new THREE.CubeCamera(0.5, 320, target);
  camera.position.y = 2;
  scene.add(camera);
  try {
    camera.update(renderer, scene);
  } catch (error) {
    target.dispose();
    throw error;
  } finally {
    materials.forEach(material => material.dispose());
  }
  return target;
}

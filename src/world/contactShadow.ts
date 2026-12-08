import * as THREE from 'three';
import { makeCanvas } from './geometry';

/** Shared soft projected contact shadow, independent of expensive shadow maps. */
export function contactShadowMaterial(): THREE.MeshBasicMaterial {
  const { canvas, ctx } = makeCanvas(64, 64);
  const gradient = ctx.createRadialGradient(32, 32, 3, 32, 32, 31);
  gradient.addColorStop(0, 'rgba(19,32,25,0.64)');
  gradient.addColorStop(0.48, 'rgba(19,32,25,0.38)');
  gradient.addColorStop(1, 'rgba(19,32,25,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

/** Unit horizontal plane, elongated by each instance according to its footprint. */
export function contactShadowGeometry(): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
}

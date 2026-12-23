import * as THREE from 'three';
import { CONFIG } from '../game/config';

/** Replace the distant mesh only after a valid image arrives. The existing
 * world update keeps this ring centred on the bus without rotating it. */
export function loadCoastPanorama(hills: THREE.Mesh, high: boolean): void {
  const choice = new URLSearchParams(window.location.search).get('panorama');
  if (choice === 'off') return;
  const width = choice === '2k' ? 1024 : choice === '4k' ? 2048 : high ? 2048 : 1024;
  const load = (size: number) => {
    new THREE.TextureLoader().load('/worlds/coast-' + size + '.webp', map => {
      map.colorSpace = THREE.SRGBColorSpace;
      // Two mirrored half turns give continuous seams and keep both joins
      // away from the forward view. No extra texture or second draw.
      map.wrapS = THREE.MirroredRepeatWrapping;
      map.repeat.x = 2;
      const radius = CONFIG.camera.far * 0.75;
      const ring = new THREE.CylinderGeometry(radius, radius, radius * 0.355,
        96, 1, true, Math.PI / 2);
      ring.translate(0, radius * 0.16, 0);
      hills.geometry.dispose();
      for (const material of [hills.material].flat()) material.dispose();
      hills.geometry = ring;
      hills.material = new THREE.MeshBasicMaterial({
        map, side: THREE.BackSide, alphaTest: 0.48, fog: false,
      });
      hills.name = 'coast-' + size;
    }, undefined, () => {
      if (size > 1024) load(1024);
      // On a second failure the original mountains stay in place.
    });
  };
  load(width);
}

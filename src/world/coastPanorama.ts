import * as THREE from 'three';
import { CONFIG } from '../game/config';
import type { SkyPreset } from './presets/types';

export function coastPolishEnabled(world: string, search: string): boolean {
  const choice = new URLSearchParams(search).get('panorama');
  return world === 'sea-to-sky' && choice !== 'off' && choice !== 'classic';
}

/** The distant scene and its sky share one atmospheric color. */
export function coastSky(sky: SkyPreset): SkyPreset {
  return { ...sky, horizon: '#abc6d4', fogColor: '#abc6d4', fogNear: 105, fogFar: 225 };
}

/** Increasing haze toward the base meets the fully fogged terrain/road. */
export const COAST_HAZE_STOPS = [
  [0, 0.35], [0.38, 0.43], [0.65, 0.62], [0.82, 0.83], [1, 1],
] as const;

/** Bake the atmospheric perspective at load, preserving the mountain silhouette alpha.
 * No extra render pass, fragment shader or extra GPU texture. */
function gradePanorama(source: THREE.Texture, fogColor: string): THREE.Texture {
  const image = source.image as HTMLImageElement;
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth || image.width;
  canvas.height = image.naturalHeight || image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width || !canvas.height) return source;
  ctx.drawImage(image, 0, 0);
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  for (const [at, alpha] of COAST_HAZE_STOPS) {
    gradient.addColorStop(at, fogColor + Math.round(alpha * 255).toString(16).padStart(2, '0'));
  }
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  source.dispose();
  return new THREE.CanvasTexture(canvas);
}

/** Replace the distant mesh only after a valid image arrives. The existing
 * world update keeps this ring centred on the bus without rotating it. */
export function loadCoastPanorama(hills: THREE.Mesh, high: boolean, fogColor: string, polished: boolean): void {
  const choice = new URLSearchParams(window.location.search).get('panorama');
  if (choice === 'off') return;
  const width = choice === '2k' ? 1024 : choice === '4k' ? 2048 : high ? 2048 : 1024;
  const load = (size: number) => {
    new THREE.TextureLoader().load('/worlds/coast-' + size + '.webp', source => {
      const map = polished ? gradePanorama(source, fogColor) : source;
      map.colorSpace = THREE.SRGBColorSpace;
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
        // Treat the ring as a sky layer. Even trees behind its geometric radius
        // must render in front; the ring never occludes the road or traffic.
        depthTest: !polished, depthWrite: !polished,
      });
      if (polished) hills.renderOrder = -0.5; // after sky (-1), before opaque world (0)
      hills.name = 'coast-' + size;
    }, undefined, () => {
      if (size > 1024) load(1024);
      // On a second failure the original mountains stay in place.
    });
  };
  load(width);
}

import * as THREE from 'three';

type LitMaterial = THREE.MeshLambertMaterial | THREE.MeshPhongMaterial | THREE.MeshStandardMaterial;

function isLit(material: THREE.Material): material is LitMaterial {
  return material instanceof THREE.MeshLambertMaterial ||
    material instanceof THREE.MeshPhongMaterial || material instanceof THREE.MeshStandardMaterial;
}

/** Low compatibility mode: reuse the working Basic shader, keeping textures,
 * vertex colours, fog, alpha and custom geometry/terrain cutouts intact. */
export class UnlitCompatibility {
  private readonly materials = new WeakMap<THREE.Material, THREE.MeshBasicMaterial>();

  material(source: THREE.Material): THREE.Material {
    if (!isLit(source)) return source;
    const cached = this.materials.get(source);
    if (cached) return cached;
    const replacement = new THREE.MeshBasicMaterial({
      color: source.color, map: source.map, vertexColors: source.vertexColors,
      side: source.side, fog: source.fog, transparent: source.transparent,
      opacity: source.opacity, alphaTest: source.alphaTest, depthWrite: source.depthWrite,
      depthTest: source.depthTest, polygonOffset: source.polygonOffset,
      polygonOffsetFactor: source.polygonOffsetFactor, polygonOffsetUnits: source.polygonOffsetUnits,
      alphaMap: source.alphaMap, blending: source.blending, toneMapped: source.toneMapped,
    });
    // Preserve live color changes made by the original object's controller.
    replacement.color = source.color;
    replacement.onBeforeCompile = source.onBeforeCompile;
    const sourceKey = source.customProgramCacheKey();
    replacement.customProgramCacheKey = () => 'leo-unlit:' + sourceKey;
    this.materials.set(source, replacement);
    return replacement;
  }

  apply(scene: THREE.Object3D): void {
    scene.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      if (Array.isArray(object.material)) {
        if (object.material.some(isLit)) object.material = object.material.map(m => this.material(m));
      } else if (isLit(object.material)) {
        object.material = this.material(object.material);
      }
    });
  }
}

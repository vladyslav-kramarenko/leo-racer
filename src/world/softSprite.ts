import * as THREE from 'three';

/** Small procedural round sprite, shared by the ambient particle effects.
 * No downloaded images or extra texture assets. Alpha falls softly at the edge. */
export function softSpriteTexture(size=32):THREE.DataTexture {
  const data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const r=Math.hypot((x+.5)*2/size-1,(y+.5)*2/size-1);
    const a=THREE.MathUtils.clamp((1-r)/.56,0,1);
    const i=(y*size+x)*4;
    data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(255*a*a*(3-2*a));
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

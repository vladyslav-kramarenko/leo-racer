import * as THREE from 'three';
import { CONFIG } from './config';
import { selectGraphicsMode, type GraphicsMode } from './graphicsMode';
import { UnlitCompatibility } from './UnlitCompatibility';

/** Owns the renderer, scene and camera; handles resize and pixel-ratio capping. */
export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly graphicsMode: GraphicsMode;
  private readonly pixelRatioCap: number;
  private readonly compatibility: UnlitCompatibility | null;

  constructor(private readonly container: HTMLElement, alpineLighting = false) {
    const search = window.location.search;
    const ua = navigator.userAgent;
    const initialMode = selectGraphicsMode(search, ua);
    this.renderer = new THREE.WebGLRenderer({ antialias: initialMode !== 'low', powerPreference: 'high-performance' });
    const gl = this.renderer.getContext();
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    this.graphicsMode = selectGraphicsMode(search, ua, gpu);
    this.pixelRatioCap = this.graphicsMode === 'low' ? 1 : CONFIG.renderer.maxPixelRatio;
    this.compatibility = this.graphicsMode === 'low' ? new UnlitCompatibility() : null;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = alpineLighting && this.graphicsMode === 'high';
    if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.id = 'game-canvas';
    this.renderer.domElement.dataset.graphicsMode = this.graphicsMode;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.5, CONFIG.camera.far);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  render(): void {
    this.compatibility?.apply(this.scene);
    this.renderer.render(this.scene, this.camera);
  }

  drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  triangles(): number {
    return this.renderer.info.render.triangles;
  }

  resolution(): { width: number; height: number } {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    return { width: size.x, height: size.y };
  }

  private readonly resize = (): void => {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelRatioCap));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  };
}

import * as THREE from 'three';
import { CONFIG } from './config';

/** Owns the renderer, scene and camera; handles resize and pixel-ratio capping. */
export class SceneManager {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly query = new URLSearchParams(window.location.search);
  private readonly mode = this.query.get('graphics') ?? 'original';
  private readonly basicMaterials = new WeakMap<THREE.Material, THREE.MeshBasicMaterial>();
  private readonly debugPanel: HTMLPreElement | null = this.query.has('gpuDebug') ? document.createElement('pre') : null;
  private readonly ratio = this.mode === 'original' ? CONFIG.renderer.maxPixelRatio : 1;

  constructor(private readonly container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.mode === 'original',
      powerPreference: 'high-performance',
      ...(this.mode === 'mediump' ? { precision: 'mediump' as const } : {}),
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.ratio));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.id = 'game-canvas';
    container.appendChild(this.renderer.domElement);
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER));
    const report = [`Mode: ${this.mode}`, `GPU: ${gpu}`, `WebGL: ${gl.getParameter(gl.VERSION)}`,
      `Fragment highp: ${gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? 'unknown'}`];
    if (this.debugPanel) {
      this.debugPanel.style.cssText = 'position:fixed;top:65px;left:5px;right:5px;z-index:9999;max-height:45vh;overflow:auto;background:#111d;color:white;font:11px monospace;white-space:pre-wrap;padding:8px;pointer-events:none';
      this.debugPanel.textContent = report.join('\n');
      container.appendChild(this.debugPanel);
      this.renderer.debug.onShaderError = (ctx, program, vs, fs) => {
        const error = [ctx.getProgramInfoLog(program), ctx.getShaderInfoLog(vs), ctx.getShaderInfoLog(fs)].filter(Boolean).join('\n');
        const message = 'Shader error: ' + (error || '(no driver log)');
        console.error(message);
        if (!report.includes(message) && report.length < 12) report.push(message);
        this.debugPanel!.textContent = report.join('\n').slice(0, 6000);
      };
    }
    this.renderer.domElement.dataset.graphicsMode = this.mode;

    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fov, 1, 0.5, CONFIG.camera.far);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  render(): void {
    if (this.mode === 'basic') {
      this.scene.traverse(object => {
        if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
        const source = object.material;
        if (!(source instanceof THREE.MeshLambertMaterial || source instanceof THREE.MeshPhongMaterial || source instanceof THREE.MeshStandardMaterial)) return;
        let replacement = this.basicMaterials.get(source);
        if (!replacement) {
          replacement = new THREE.MeshBasicMaterial({
            color: source.color, map: source.map, vertexColors: source.vertexColors,
            side: source.side, fog: source.fog, transparent: source.transparent,
            opacity: source.opacity, alphaTest: source.alphaTest, depthWrite: source.depthWrite,
            depthTest: source.depthTest, polygonOffset: source.polygonOffset,
            polygonOffsetFactor: source.polygonOffsetFactor, polygonOffsetUnits: source.polygonOffsetUnits,
          });
          // Preserve the terrain excavation shader hook when present.
          replacement.onBeforeCompile = source.onBeforeCompile;
          replacement.customProgramCacheKey = source.customProgramCacheKey;
          this.basicMaterials.set(source, replacement);
        }
        object.material = replacement;
      });
    }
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.ratio));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  };
}

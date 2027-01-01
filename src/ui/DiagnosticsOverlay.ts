import type { LiveDiagnostics } from '../diagnostics/Diagnostics';
import { h } from './dom';

/** Debug overlay — available from the Parent Menu and preview debug URLs. */
export class DiagnosticsOverlay {
  readonly el = h('pre', { class: 'diagnostics hidden', 'data-testid': 'diagnostics' });
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly source: () => LiveDiagnostics) {}

  mount(parent: HTMLElement): void {
    parent.append(this.el);
  }

  isVisible(): boolean {
    return this.timer !== null;
  }

  setVisible(visible: boolean): void {
    if (visible === this.isVisible()) return;
    this.el.classList.toggle('hidden', !visible);
    if (visible) {
      this.render();
      this.timer = setInterval(() => this.render(), 250);
    } else if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private render(): void {
    const d = this.source();
    const build = typeof __LEO_BUILD__ !== 'undefined' ? __LEO_BUILD__ : { branch: 'unknown', commit: 'unknown', builtAt: 'unknown' };
    const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
    const gpu = canvas?.dataset;
    this.el.textContent = [
      `branch         ${build.branch}`,
      `commit         ${build.commit.slice(0, 8)}`,
      `built          ${build.builtAt}`,
      `graphics       ${gpu?.graphicsMode ?? 'unknown'}`,
      `world assets   ${gpu?.assets ?? 'unknown'}`,
      `lighting       ${gpu?.lighting ?? 'unknown'}`,
      `shadows        ${gpu?.shadows ?? 'unknown'}`,
      `GPU            ${gpu?.gpu ?? 'unknown'}`,
      `WebGL          ${gpu?.webgl ?? 'unknown'}`,
      `fragment highp ${gpu?.fragmentHighp ?? 'unknown'}`,
      ...(gpu?.shaderErrors ? ['Shader errors:', gpu.shaderErrors, ''] : []),
      `FPS            ${d.fps}`,
      `resolution     ${d.resolution}`,
      `device DPR     ${d.devicePixelRatio}`,
      `render DPR     ${canvas && canvas.clientWidth ? (canvas.width / canvas.clientWidth).toFixed(2) : 'unknown'}`,
      `draw calls     ${d.drawCalls}`,
      `triangles      ${Math.round(d.triangles / 1000)}k`,
      ``,
      `input source   ${d.inputSource}`,
      `gamepad        ${d.gamepadId}`,
      `vibration      ${d.haptics}`,
      `steering axis  ${d.steeringAxis}`,
      `raw steering   ${d.rawSteering.toFixed(3)}`,
      `all axes       ${d.gamepadAxes}`,
      `brake pedal    ${d.pedalBrake}`,
      `accelerator    ${d.pedalThrottle}`,
      `transmission   ${gpu?.transmission ?? 'Manual'}`,
      `normalized     ${d.normalizedSteering.toFixed(3)}`,
      `tilt           ${d.tilt}`,
      `speed          ${d.speedKmh.toFixed(1)} km/h${d.braking ? ' (braking)' : ''}`,
      `gear           ${d.gear}`,
      ``,
      `mode           ${d.mode} (manual ${Math.round(d.manualWeight * 100)}%)`,
      `session        ${d.session}`,
      `screen awake   ${gpu?.wakeLock ?? 'unknown'}`,
      ``,
      `world          ${d.world}`,
      `world chunks   ${d.worldChunks}`,
      `active sprites ${d.activeSprites}`,
      `traffic        ${d.traffic}`,
      `contacts       ${gpu?.trafficContacts ?? '0'}`,
      ``,
      `version        ${d.appVersion}`,
    ].join('\n');
  }
}

import type { LiveDiagnostics } from '../diagnostics/Diagnostics';
import { h } from './dom';

/** Debug overlay — only reachable from the Parent Menu (or ?debug in development). */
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
    this.el.textContent = [
      `branch         ${build.branch}`,
      `commit         ${build.commit.slice(0, 8)}`,
      `built          ${build.builtAt}`,
      `graphics       ${document.getElementById('game-canvas')?.dataset.graphicsMode ?? 'unknown'}`,
      `FPS            ${d.fps}`,
      `resolution     ${d.resolution}`,
      `pixelRatio     ${d.devicePixelRatio}`,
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
      `normalized     ${d.normalizedSteering.toFixed(3)}`,
      `tilt           ${d.tilt}`,
      `speed          ${d.speedKmh.toFixed(1)} km/h${d.braking ? ' (braking)' : ''}`,
      `gear           ${d.gear}`,
      ``,
      `mode           ${d.mode} (manual ${Math.round(d.manualWeight * 100)}%)`,
      `session        ${d.session}`,
      ``,
      `world          ${d.world}`,
      `world chunks   ${d.worldChunks}`,
      `active sprites ${d.activeSprites}`,
      `traffic        ${d.traffic}`,
      ``,
      `version        ${d.appVersion}`,
    ].join('\n');
  }
}

import { h } from './dom';

const KEY = 'leo.showFps';

/** Tiny local-only performance HUD, independent of the full diagnostics panel. */
export class FpsOverlay {
  readonly el = h('div', { class: 'fps-overlay hidden', 'data-testid': 'fps-overlay' }, '— FPS');
  private timer: ReturnType<typeof setInterval> | null = null;
  private enabled = false;

  constructor(private readonly source: () => number) {
    try { this.enabled = localStorage.getItem(KEY) === '1'; } catch { /* Optional preference. */ }
  }

  mount(root: HTMLElement): void {
    root.append(this.el);
    this.sync();
    document.addEventListener('visibilitychange', () => this.sync());
  }

  isEnabled(): boolean { return this.enabled; }

  setEnabled(value: boolean): void {
    this.enabled = value;
    try { localStorage.setItem(KEY, value ? '1' : '0'); } catch { /* In-memory setting still works. */ }
    this.sync();
  }

  private sync(): void {
    const active = this.enabled && !document.hidden;
    this.el.classList.toggle('hidden', !active);
    if (active && this.timer === null) {
      this.render();
      this.timer = setInterval(() => this.render(), 1000);
    } else if (!active && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private render(): void {
    const fps = this.source();
    this.el.textContent = fps > 0 ? `${fps} FPS` : '— FPS';
    this.el.dataset.level = fps <= 0 ? 'unknown' : fps < 25 ? 'low' : fps < 50 ? 'medium' : 'high';
  }
}

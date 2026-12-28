/** Advanced by simulation time so pausing the game also pauses the countdown. */
export class StartLights {
  private elapsed = 0;
  private readonly signal = document.createElement('div');
  constructor(private readonly parent: HTMLElement) {
    this.signal.className = 'start-lights';
    this.signal.setAttribute('role', 'status');
    for (let i=0; i<3; i++) this.signal.append(document.createElement('span'));
    parent.append(this.signal);
    parent.classList.add('start-lights-active');
    this.show('red');
  }
  private show(color: string): void {
    this.signal.dataset.light = color;
    this.signal.setAttribute('aria-label', color);
  }
  get waiting(): boolean { return this.elapsed < 2.2; }
  remove(): void {
    this.signal.remove();
    this.parent.classList.remove('start-lights-active');
  }
  update(dt: number, ignite: () => void): 'wait' | 'go' | 'done' {
    const last = this.elapsed;
    this.elapsed += dt;
    if (last < 1 && this.elapsed >= 1) { this.show('yellow'); ignite(); }
    if (last < 2.2 && this.elapsed >= 2.2) this.show('green');
    if (this.elapsed >= 3.1) { this.remove(); return 'done'; }
    return this.elapsed < 2.2 ? 'wait' : 'go';
  }
}

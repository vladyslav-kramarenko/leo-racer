import { h } from './dom';

/** A short cartoon pop whenever the driver changes gear. */
export class GearIndicator {
  private readonly label = h('span', { class: 'gear-indicator-label', 'aria-hidden': 'true' }, 'GEAR');
  private readonly number = h('span', { class: 'gear-indicator-number' });
  readonly el = h('div', { class: 'gear-indicator hidden', role: 'status', 'data-testid': 'gear-indicator' },
    this.label, this.number);
  private timer: ReturnType<typeof setTimeout> | undefined;

  mount(parent: HTMLElement): void {
    parent.append(this.el);
  }

  show(gear: number, previous = gear): void {
    this.hide();
    this.number.textContent = String(gear);
    this.label.textContent = gear > previous ? 'GEAR ↑' : gear < previous ? 'GEAR ↓' : 'GEAR';
    this.el.dataset.direction = gear > previous ? 'up' : gear < previous ? 'down' : 'none';
    this.el.setAttribute('aria-label', `Gear ${gear}`);
    // Restart the pop even when several shifts arrive close together.
    void this.el.offsetWidth;
    this.el.classList.remove('hidden');
    this.timer = setTimeout(() => this.hide(), 1500);
  }

  hide(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.el.classList.add('hidden');
  }
}

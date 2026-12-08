import { h } from './dom';

/** A short cartoon pop whenever the driver changes gear. */
export class GearIndicator {
  private readonly label = h('span', { class: 'gear-indicator-label', 'aria-hidden': 'true' }, 'GEAR');
  private readonly number = h('span', { class: 'gear-indicator-number' });
  private readonly direction = h('span', { class: 'gear-indicator-direction', 'aria-hidden': 'true' },
    h('span', { class: 'gear-chevron' }), h('span', { class: 'gear-chevron' }));
  private readonly mascot = h('img', { class: 'gear-indicator-leo', src: '/images/leo-mascot.webp',
    alt: '', width: 320, height: 213, draggable: 'false', 'aria-hidden': 'true' });
  readonly el = h('div', { class: 'gear-indicator hidden', role: 'status', 'data-testid': 'gear-indicator' },
    this.mascot, h('div', { class: 'gear-indicator-board' }, this.direction, this.label, this.number));
  private timer: ReturnType<typeof setTimeout> | undefined;

  mount(parent: HTMLElement): void {
    this.mascot.addEventListener('error', () => this.mascot.classList.add('hidden'));
    parent.append(this.el);
  }

  show(gear: number, previous = gear): void {
    this.hide();
    this.number.textContent = String(gear);
    this.direction.classList.toggle('hidden', gear === previous);
    this.el.dataset.direction = gear > previous ? 'up' : gear < previous ? 'down' : 'none';
    this.el.setAttribute('aria-label', `Gear ${gear}`);
    this.el.setAttribute('data-shift-description', gear > previous ? 'Upshift' : gear < previous ? 'Downshift' : 'Current gear');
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

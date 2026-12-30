import { h } from './dom';

// Rounded single-line numerals with an independent outer outline. Unlike
// text-stroke, the outline cannot eat into the white glyph at small sizes.
const DIGITS: Record<number, string> = {
  0: 'M 14 52 V 12 H 27 C 42 12 42 33 27 33 H 14',
  1: 'M 15 20 L 25 12 V 52 M 15 52 H 35',
  2: 'M 12 22 C 12 8 36 8 36 22 C 36 32 12 43 12 52 H 37',
  3: 'M 13 17 C 21 7 36 11 36 22 C 36 29 30 32 23 32 C 31 32 38 36 38 44 C 38 57 20 59 11 49',
  4: 'M 29 12 L 10 39 H 39 M 30 12 V 52',
  5: 'M 36 12 H 15 L 13 31 C 28 24 38 32 38 43 C 38 57 21 59 11 49',
};
const SVG_NS = 'http://www.w3.org/2000/svg';

function makeDigitPath(stroke: string, width: number): SVGPathElement {
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', stroke);
  path.setAttribute('stroke-width', String(width));
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  return path;
}


/** A short cartoon pop whenever the driver changes gear. */
export class GearIndicator {
  private readonly label = h('span', { class: 'gear-indicator-label', 'aria-hidden': 'true' }, 'GEAR');
  private readonly outline = makeDigitPath('#302d28', 13);
  private readonly fill = makeDigitPath('#fffdf5', 8);
  private readonly number = h('span', { class: 'gear-indicator-number', 'aria-hidden': 'true' });
  private readonly direction = h('span', { class: 'gear-indicator-direction', 'aria-hidden': 'true' },
    h('span', { class: 'gear-chevron' }), h('span', { class: 'gear-chevron' }));
  private readonly mascot = h('img', { class: 'gear-indicator-leo', src: '/images/leo-mascot.webp',
    alt: '', width: 320, height: 213, draggable: 'false', 'aria-hidden': 'true' });
  readonly el = h('div', { class: 'gear-indicator hidden', role: 'status', 'data-testid': 'gear-indicator' },
    this.mascot, h('div', { class: 'gear-indicator-board' }, this.direction, this.label, this.number));
  private timer: ReturnType<typeof setTimeout> | undefined;

  mount(parent: HTMLElement): void {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 50 65');
    svg.setAttribute('width', '50');
    svg.setAttribute('height', '65');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.append(this.outline, this.fill);
    this.number.append(svg);
    this.mascot.addEventListener('error', () => this.mascot.classList.add('hidden'));
    parent.append(this.el);
  }

  show(gear: number, previous = gear): void {
    this.hide();
    const digit = DIGITS[gear] ?? DIGITS[1];
    this.outline.setAttribute('d', digit);
    this.fill.setAttribute('d', digit);
    this.number.dataset.gear = String(gear);
    this.direction.classList.toggle('hidden', gear === previous);
    this.el.dataset.direction = gear > previous ? 'up' : gear < previous ? 'down' : 'none';
    this.el.setAttribute('aria-label', gear === 0 ? 'Gear P' : `Gear ${gear}`);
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

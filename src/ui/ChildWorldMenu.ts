import { h } from './dom';
import { createWorldPicker, type WorldOption } from './WorldPicker';

/** One-tap location picker; no access to parent settings. */
export class ChildWorldMenu {
  readonly button: HTMLButtonElement;
  readonly el: HTMLElement;

  constructor(worlds: readonly WorldOption[], currentId: string,
    private readonly canOpen: () => boolean,
    private readonly onPause: (paused: boolean) => void,
    onSelect: (id: string) => void) {
    this.button = h('button', {
      class: 'child-world-trigger hidden', type: 'button', 'data-testid': 'child-world-trigger',
      'aria-label': 'Choose a world', 'aria-expanded': 'false',
    }, h('span', { class: 'child-world-icon', 'aria-hidden': 'true' }), h('span', { class: 'child-world-label' }, 'Worlds'));
    const close = h('button', {
      type: 'button', class: 'child-world-close', 'aria-label': 'Back to driving',
      'data-testid': 'child-world-close', onclick: () => this.close(),
    }, '×');
    this.el = h('div', { class: 'child-world-overlay hidden', 'data-testid': 'child-world-menu' },
      h('div', { class: 'child-world-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a world' },
        h('div', { class: 'child-world-heading' }, h('h2', {}, 'Choose a world'), close),
        createWorldPicker(worlds, currentId, (id) => { if (this.isOpen() && this.canOpen()) onSelect(id); }, 'child-world')));
    this.button.addEventListener('click', () => this.open());
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.close(); });
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen() || e.key !== 'Escape') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.close();
    }, true);
  }

  mount(root: HTMLElement): void { root.append(this.button, this.el); }
  isOpen(): boolean { return !this.el.classList.contains('hidden'); }
  setAvailable(available: boolean): void {
    if (!available) this.close();
    this.button.classList.toggle('hidden', !available);
  }
  open(): void {
    if (this.isOpen() || !this.canOpen()) return;
    this.el.classList.remove('hidden');
    this.button.setAttribute('aria-expanded', 'true');
    this.onPause(true);
    this.el.querySelector<HTMLButtonElement>('.child-world-close')?.focus();
  }
  close(): void {
    if (!this.isOpen()) return;
    this.el.classList.add('hidden');
    this.button.setAttribute('aria-expanded', 'false');
    this.onPause(false);
    this.button.focus();
  }
}

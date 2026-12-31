import { HORNS } from '../audio/horns';
import { CONFIG } from '../game/config';
import { PLAY_TIME_OPTIONS, playTimeLabel, type SessionPhase } from '../session/SessionState';
import { TRAFFIC_DENSITIES, type TrafficDensity } from '../traffic/TrafficManager';
import { clear, h } from './dom';
import type { TransmissionMode } from '../driving/AutomaticGearbox';

export type TiltStatus = 'on' | 'off' | 'unavailable';
export type MobileSteeringMode = 'auto' | 'tilt' | 'touch' | 'off';

export interface ParentMenuHost {
  pause(): void;
  resume(): void;
  isSoundOn(): boolean;
  setSound(on: boolean): void;
  defaultHorn(): number;
  setDefaultHorn(variant: number): void;
  previewHorn(): void;
  isFullscreen(): boolean;
  toggleFullscreen(): Promise<void>;
  isFpsVisible(): boolean;
  setFpsVisible(visible: boolean): void;
  isDiagnosticsVisible(): boolean;
  setDiagnosticsVisible(visible: boolean): void;
  exportDiagnostics(): void;
  copyDiagnostics(): Promise<boolean>;
  drawingCount(): number;
  playTimeMinutes(): number | null;
  setPlayTimeMinutes(minutes: number | null): void;
  sessionPhase(): SessionPhase;
  startAnotherSession(): void;
  transmission(): TransmissionMode | null;
  defaultTransmission(): TransmissionMode;
  setTransmission(mode: TransmissionMode | null): void;
  trafficDensity(): TrafficDensity;
  setTrafficDensity(density: TrafficDensity): void;
  tiltStatus(): TiltStatus;
  tiltSignal(): string;
  mobileSteering(): MobileSteeringMode;
  setMobileSteering(mode: MobileSteeringMode): Promise<TiltStatus>;
  recenterTilt(): void;
  resetTilt(): void;
  isTiltInverted(): boolean;
  setTiltInverted(inverted: boolean): void;
}

/** A sub-screen renders into the panel and returns an optional cleanup function. */
export type Screen = (panel: HTMLElement, back: () => void) => (() => void) | void;

export interface ParentMenuScreens {
  addDrawing: Screen;
  manageDrawings: Screen;
  calibrateWheel: Screen;
}

export const PRIVACY_NOTE = !__LEO_AI_ENABLED__
  ? 'No accounts, ads or analytics. Drawings are resized and stored in this browser only; they are not uploaded. You can delete them in Manage Drawings. AI processing is disabled in this public release.'
  :
  'Leo Racer collects no child data: no names, ages, photos, video, microphone or location. ' +
  'Drawings are stored only in this browser. A drawing sent for AI processing is resized and stripped of ' +
  'photo metadata first, then temporarily transmitted through the Leo Racer server to the AI service; ' +
  'Leo Racer does not store it. Only an anonymous install id is counted for the monthly AI limit.';

/**
 * Parent-only overlay. Opened by holding ESC for ~2 s (or long-pressing the top-left corner).
 * Gameplay pauses while it is open.
 */
export class ParentMenu {
  readonly el: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly confirmation: HTMLElement;
  private readonly declineButton: HTMLButtonElement;
  private cleanup: (() => void) | void = undefined;
  private openState = false;
  private inSubScreen = false;

  constructor(
    private readonly host: ParentMenuHost,
    private readonly screens: ParentMenuScreens,
  ) {
    this.panel = h('div', { class: 'panel parent-settings-panel', role: 'dialog', 'aria-label': 'Parent menu', 'aria-modal': 'true' });
    this.el = h('div', { class: 'parent-overlay parent-settings-overlay hidden', 'data-testid': 'parent-menu' }, this.panel);
    this.declineButton = h('button', {
      type: 'button', class: 'parent-confirm-no', 'data-testid': 'parent-confirm-no',
      onclick: () => this.close(),
    }, "No, I’m good");
    const yes = h('button', {
      type: 'button', class: 'parent-confirm-yes', 'data-testid': 'parent-confirm-yes',
      onclick: () => {
        if (!this.openState || this.confirmation.classList.contains('hidden')) return;
        this.confirmation.classList.add('hidden');
        this.el.classList.remove('hidden');
        this.showMain();
      },
    }, 'Yes');
    const mascot = h('img', {
      class: 'parent-confirm-leo', src: '/images/leo-mascot.webp',
      alt: '', width: 320, height: 213, draggable: 'false',
    });
    mascot.addEventListener('error', () => mascot.classList.add('hidden'));
    const confirmPanel = h('div', {
      class: 'parent-confirm-panel', role: 'dialog', 'aria-modal': 'true',
      'aria-labelledby': 'parent-confirm-title', 'aria-describedby': 'parent-confirm-description',
    }, mascot,
    h('div', { class: 'parent-confirm-copy' },
      h('h2', { id: 'parent-confirm-title' }, 'Are you sure?'),
      h('p', { id: 'parent-confirm-description' }, 'Open the parent menu?')),
    this.declineButton, yes);
    this.confirmation = h('div', {
      class: 'parent-overlay parent-confirm-overlay hidden', 'data-testid': 'parent-confirmation',
    }, confirmPanel);
    // Only a new backdrop press dismisses the confirmation, not the release
    // of the original long-press gesture that opened it.
    let backdropPress = false;
    this.confirmation.addEventListener('pointerdown', e => {
      backdropPress = e.target === this.confirmation;
      e.stopPropagation();
    });
    this.confirmation.addEventListener('pointercancel', () => { backdropPress = false; });
    this.confirmation.addEventListener('click', e => {
      if (backdropPress && e.target === this.confirmation) this.close();
      backdropPress = false;
    });
    this.confirmation.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      e.preventDefault();
      (document.activeElement === this.declineButton ? yes : this.declineButton).focus();
    });
  }

  mount(parent: HTMLElement): void {
    parent.append(this.el, this.confirmation);
  }

  isOpen(): boolean {
    return this.openState;
  }

  open(): void {
    if (this.openState) return;
    this.openState = true;
    this.host.pause();
    this.inSubScreen = false;
    this.confirmation.classList.remove('hidden');
    this.declineButton.focus();
  }

  close(): void {
    if (!this.openState) return;
    this.runCleanup();
    this.openState = false;
    this.el.classList.add('hidden');
    this.confirmation.classList.add('hidden');
    this.inSubScreen = false;
    this.host.resume();
    this.el.parentElement?.querySelector<HTMLButtonElement>('.parent-trigger')?.focus();
  }

  /** ESC while open: back out of a sub-screen, or close the menu. */
  back(): void {
    if (this.inSubScreen) this.showMain();
    else this.close();
  }

  private runCleanup(): void {
    if (typeof this.cleanup === 'function') this.cleanup();
    this.cleanup = undefined;
  }

  private show(screen: Screen): void {
    this.runCleanup();
    clear(this.panel);
    this.inSubScreen = true;
    this.panel.classList.remove('parent-settings-main');
    this.panel.scrollTop = 0;
    this.cleanup = screen(this.panel, () => this.showMain());
  }

  private showMain(): void {
    this.runCleanup();
    clear(this.panel);
    this.inSubScreen = false;
    this.panel.classList.add('parent-settings-main');
    this.panel.scrollTop = 0;
    const host = this.host;

    const button = (label: string, onClick: () => void, testId?: string, extraClass = '') =>
      h('button', { type: 'button', class: `menu-button ${extraClass}`, 'data-testid': testId, onclick: onClick }, label);

    const toggle = (get: () => boolean, set: (v: boolean) => void, labels: [string, string], testId?: string) => {
      const el = h('button', { type: 'button', class: 'toggle', 'aria-pressed': String(get()), 'data-testid': testId }, get() ? labels[0] : labels[1]);
      el.addEventListener('click', () => {
        const next = !get();
        set(next);
        el.textContent = next ? labels[0] : labels[1];
        el.setAttribute('aria-pressed', String(next));
      });
      return el;
    };

    const row = (label: string, control: HTMLElement, wide = false) => {
      if (control instanceof HTMLSelectElement && !control.hasAttribute('aria-label')) control.setAttribute('aria-label', label);
      return h('div', { class: 'row parent-setting-row' + (wide ? ' parent-setting-wide' : '') },
        h('span', { class: 'parent-setting-label' }, label), control);
    };

    // --- Session
    const phase = host.sessionPhase();
    const finished = phase === 'ending' || phase === 'finished';
    const playTime = h('select', { class: 'select', 'data-testid': 'play-time-select' });
    for (const minutes of PLAY_TIME_OPTIONS) {
      playTime.append(h('option', { value: minutes === null ? '' : String(minutes), selected: minutes === host.playTimeMinutes() }, playTimeLabel(minutes)));
    }
    playTime.addEventListener('change', () => host.setPlayTimeMinutes(playTime.value === '' ? null : Number(playTime.value)));

    const traffic = h('select', { class: 'select', 'data-testid': 'traffic-select' });
    for (const density of TRAFFIC_DENSITIES) {
      traffic.append(h('option', { value: density, selected: density === host.trafficDensity() }, density[0].toUpperCase() + density.slice(1)));
    }
    traffic.addEventListener('change', () => host.setTrafficDensity(traffic.value as TrafficDensity));

    const horn = h('select', { class: 'select', 'data-testid': 'horn-select', 'aria-label': 'Default horn' });
    HORNS.forEach((sound, index) => horn.append(h('option', { value: String(index), selected: index === host.defaultHorn() }, sound.name)));
    horn.addEventListener('change', () => host.setDefaultHorn(Number(horn.value)));

    // --- Phone/tablet steering. Keep the accelerometer default and offer an explicit backup.
    const mobileSteering = h('select', { class: 'select', 'data-testid': 'mobile-steering-select', 'aria-label': 'Phone / tablet steering' });
    const options: [MobileSteeringMode, string][] = [
      ['auto', 'Device default'], ['tilt', 'Tilt'], ['touch', 'Touch'], ['off', 'Off'],
    ];
    for (const [value, label] of options) mobileSteering.append(h('option', { value, selected: host.mobileSteering() === value }, label));
    const tiltStatus = h('span', { class: 'hint parent-tilt-status', 'data-testid': 'tilt-signal' });
    const recenter = button('Recenter Tilt Steering', () => host.recenterTilt(), 'recenter-tilt');
    const invert = toggle(() => host.isTiltInverted(), (v) => host.setTiltInverted(v), ['Yes', 'No'], 'invert-tilt');
    const resetStatus = h('span', { class: 'hint hidden', role: 'status' });
    const reset = button('Reset', () => {
      host.resetTilt();
      invert.textContent = 'No';
      invert.setAttribute('aria-pressed', 'false');
      resetStatus.textContent = 'Tilt reset to neutral.';
      resetStatus.classList.remove('hidden');
    }, 'reset-tilt', 'tilt-reset-button');
    recenter.addEventListener('click', () => resetStatus.classList.add('hidden'));
    const tiltControls = h('div', { class: 'parent-tilt-controls' }, h('div', { class: 'button-row tilt-calibration-row' }, recenter, reset),
      row('Invert tilt', invert), resetStatus);
    const renderTilt = () => {
      const mode = host.mobileSteering();
      const status = host.tiltStatus();
      mobileSteering.value = mode;
      tiltControls.classList.toggle('hidden', mode === 'touch' || mode === 'off');
      tiltStatus.textContent = mode === 'touch'
        ? 'Hold the left or right third to turn. Bottom strip brakes; center honks.'
        : mode === 'off' ? 'Phone / tablet steering disabled.'
        : status === 'unavailable' ? 'Tilt unavailable or permission denied. Choose Touch as a backup.'
        : host.tiltSignal() || (status === 'on' ? 'Tilt enabled.' : 'Tilt is off.');
    };
    renderTilt();
    const tiltTimer = setInterval(renderTilt, 250);
    const fullscreen = h('button', {
      type: 'button', class: 'toggle', 'data-testid': 'fullscreen-toggle', 'aria-label': 'Fullscreen',
    });
    const fullscreenStatus = h('p', { class: 'hint hidden', role: 'status', 'data-testid': 'fullscreen-status' });
    const renderFullscreen = () => {
      const active = host.isFullscreen();
      const supported = active || document.fullscreenEnabled;
      fullscreen.textContent = supported ? (active ? 'On' : 'Off') : 'Unavailable';
      fullscreen.setAttribute('aria-pressed', String(active));
      fullscreen.disabled = !supported;
    };
    const onFullscreenChange = () => {
      renderFullscreen();
      fullscreenStatus.classList.add('hidden');
    };
    renderFullscreen();
    document.addEventListener('fullscreenchange', onFullscreenChange);
    fullscreen.addEventListener('click', async () => {
      const before = host.isFullscreen();
      fullscreen.disabled = true;
      fullscreenStatus.classList.add('hidden');
      try {
        await host.toggleFullscreen();
      } finally {
        // Never show an optimistic state: the browser may reject the request
        // or leave fullscreen via its own controls.
        renderFullscreen();
        if (host.isFullscreen() === before) {
          fullscreenStatus.textContent = 'Fullscreen could not be changed in this browser.';
          fullscreenStatus.classList.remove('hidden');
        }
      }
    });
    this.cleanup = () => {
      clearInterval(tiltTimer);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
    mobileSteering.addEventListener('change', async () => {
      const mode = mobileSteering.value as MobileSteeringMode;
      const pending = host.setMobileSteering(mode);
      renderTilt();
      await pending;
      renderTilt();
    });

    const transmission = h('select', { class: 'select', 'data-testid': 'transmission-select', 'aria-label': 'Transmission' });
    transmission.append(
      h('option', { value: '', selected: host.transmission() === null }, 'Device default (' + host.defaultTransmission() + ')'),
      h('option', { value: 'automatic', selected: host.transmission() === 'automatic' }, 'Automatic'),
      h('option', { value: 'manual', selected: host.transmission() === 'manual' }, 'Manual'),
    );
    transmission.addEventListener('change', () => host.setTransmission(transmission.value === '' ? null : transmission.value as TransmissionMode));

    const copyStatus = h('span', { class: 'hint' });

    const mascot = h('img', { class: 'parent-settings-leo', src: '/images/leo-mascot.webp',
      width: 320, height: 213, alt: '', draggable: 'false' });
    mascot.addEventListener('error', () => mascot.classList.add('hidden'));
    const actions = h('div', { class: 'parent-settings-actions' },
      ...(finished ? [
        button('Start another session', () => {
          host.startAnotherSession();
          this.close();
        }, 'restart-session-button', 'primary'),
        button('Resume', () => this.close(), 'resume-button'),
      ] : [button('Resume', () => this.close(), 'resume-button', 'primary')]));
    const heading = h('header', { class: 'parent-settings-header' },
      h('div', { class: 'parent-settings-brand' }, mascot, h('h2', {}, 'Parent Menu')), actions);
    const settingsBody = h('div', { class: 'parent-settings-body', 'data-testid': 'parent-settings-body' },
      h('section', { class: 'parent-settings-card settings-play' },
        h('h3', {}, 'Play'),
        row('Play time', playTime),
        row('Transmission', transmission, true),
        row('Traffic', traffic),
        row('Sound', toggle(() => host.isSoundOn(), (v) => host.setSound(v), ['On', 'Off'], 'sound-toggle')),
        row('Default horn', horn, true),
        button('Preview horn', () => host.previewHorn(), 'preview-horn-button'),
        h('p', { class: 'hint' }, 'Used for touch and Space/H. Preview respects Sound On/Off.'),
        row('Fullscreen', fullscreen),
        fullscreenStatus,
      ),
      h('section', { class: 'parent-settings-card settings-steering' },
        h('h3', {}, 'Steering'),
        button('Calibrate Wheel', () => this.show(this.screens.calibrateWheel), 'calibrate-button'),
        row('Phone / tablet steering', mobileSteering, true),
        tiltStatus,
        tiltControls,
      ),
      h('section', { class: 'parent-settings-card settings-drawings' },
        h('h3', {}, 'Drawings'),
        button('Add Drawing', () => this.show(this.screens.addDrawing), 'add-drawing-button'),
        button(`Manage Drawings (${host.drawingCount()})`, () => this.show(this.screens.manageDrawings), 'manage-drawings-button'),
      ),
      h('section', { class: 'parent-settings-card settings-diagnostics' },
        h('h3', {}, 'Diagnostics'),
        row('Show FPS', toggle(() => host.isFpsVisible(), (v) => host.setFpsVisible(v), ['On', 'Off'], 'fps-toggle')),
        row('Overlay', toggle(() => host.isDiagnosticsVisible(), (v) => host.setDiagnosticsVisible(v), ['Shown', 'Hidden'])),
        h('div', { class: 'button-row' },
          button('Export diagnostics', () => host.exportDiagnostics(), 'export-diagnostics'),
          button('Copy', async () => {
            copyStatus.textContent = (await host.copyDiagnostics()) ? 'Copied.' : 'Copy failed.';
          }),
        ),
        copyStatus,
      ),
      h('section', { class: 'parent-settings-card settings-privacy' },
        h('h3', {}, 'Privacy'), h('p', { class: 'privacy' }, PRIVACY_NOTE)),
      h('p', { class: 'hint parent-settings-footer' }, `Leo Racer ${__APP_VERSION__} · Hold ESC for 2 seconds to open this menu.`),
    );
    this.panel.append(heading, settingsBody);
    this.panel.querySelector<HTMLButtonElement>('.menu-button.primary')?.focus();
  }
}

/**
 * Hidden parent gesture: hold ESC (or press-and-hold the top-left corner) for ~2 s.
 * A small ring shows progress while holding so a parent knows it is working.
 */
export class ParentGesture {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly button: HTMLButtonElement;
  private pointer: { id: number; x: number; y: number } | null = null;
  private keyboardHold = false;

  constructor(
    private readonly menu: ParentMenu,
    private readonly holdMs: number = CONFIG.parentMenu.holdMs,
  ) {
    const seconds = holdMs / 1000;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 36 36');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('parent-hold-ring');
    for (const cls of ['track', 'progress']) {
      const circle = document.createElementNS(svg.namespaceURI, 'circle');
      circle.setAttribute('cx', '18');
      circle.setAttribute('cy', '18');
      circle.setAttribute('r', '15');
      circle.setAttribute('pathLength', '100');
      circle.setAttribute('class', cls);
      svg.append(circle);
    }
    this.button = h('button', {
      type: 'button', class: 'parent-trigger', 'data-testid': 'parent-trigger',
      'aria-label': `Parent menu: hold for ${seconds} seconds, or hold Escape`,
      title: `Hold for ${seconds} seconds · Esc also works`,
    }, h('span', { class: 'parent-trigger-icon' }, svg, h('span', { 'aria-hidden': 'true', class: 'parent-gear' }, '⚙')),
    h('span', { class: 'parent-trigger-label' }, h('span', {}, 'Parents'), h('small', {}, `Hold ${seconds}s`)));
    this.button.style.setProperty('--hold-ms', `${holdMs}ms`);
  }

  attach(root: HTMLElement): void {
    root.append(this.button);
    this.button.addEventListener('contextmenu', (e) => e.preventDefault());
    this.button.addEventListener('click', (e) => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.menu.isOpen()) {
        if (!e.repeat) this.menu.back();
        return;
      }
      const buttonKey = e.target === this.button && (e.key === ' ' || e.key === 'Enter');
      if (e.key !== 'Escape' && !buttonKey) return;
      if (buttonKey) e.preventDefault();
      if (!e.repeat && !this.menu.isOpen() && !this.pointer) {
        this.keyboardHold = true;
        this.begin();
      }
    });
    window.addEventListener('keyup', (e) => {
      if (this.keyboardHold && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) this.cancel();
    });
    window.addEventListener('blur', () => this.cancel());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.cancel(); });

    const size = CONFIG.parentMenu.cornerSize;
    root.addEventListener('pointerdown', (e) => {
      if (this.menu.isOpen() || this.pointer || this.keyboardHold || e.button !== 0) return;
      if (!this.button.contains(e.target as Node) && !(e.clientX <= size && e.clientY <= size)) return;
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      this.begin();
    });
    window.addEventListener('pointermove', (e) => {
      const p = this.pointer;
      if (p?.id === e.pointerId && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 20) this.cancel();
    });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (e) => { if (this.pointer?.id === e.pointerId) this.cancel(); });
    }
    root.addEventListener('pointerleave', (e) => { if (this.pointer?.id === e.pointerId) this.cancel(); });
  }

  private begin(): void {
    this.button.classList.remove('holding');
    void this.button.offsetWidth;
    this.button.classList.add('holding');
    this.timer = setTimeout(() => {
      this.cancel();
      this.menu.open();
    }, this.holdMs);
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.pointer = null;
    this.keyboardHold = false;
    this.button.classList.remove('holding');
  }
}

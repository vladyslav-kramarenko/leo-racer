import './styles.css';
import { prepareScultaWorld } from './assets/scultaGeometry';
import { AudioManager } from './audio/AudioManager';
import { DrawingManager } from './drawings/DrawingManager';
import { effectiveCanMove } from './drawings/DrawingStorage';
import { Game } from './game/Game';
import { ScreenAwake } from './game/ScreenAwake';
import { TiltInput } from './input/TiltInput';
import { loadSettings, saveSettings } from './storage/settings';
import type { SessionState } from './session/SessionState';
import { ChildWorldMenu } from './ui/ChildWorldMenu';
import { DiagnosticsOverlay } from './ui/DiagnosticsOverlay';
import { createAddDrawingScreen, createManageDrawingsScreen } from './ui/DrawingDialog';
import { downloadJson, h } from './ui/dom';
import { EndScreen } from './ui/EndScreen';
import { GearIndicator } from './ui/GearIndicator';
import { ParentGesture, ParentMenu, type TiltStatus, type MobileSteeringMode } from './ui/ParentMenu';
import { StartScreen } from './ui/StartScreen';
import { TouchBrakeIndicator } from './ui/TouchBrakeIndicator';
import { createWheelSetupScreen } from './ui/WheelSetup';
import { getPreset, listPresets } from './world/presets';

const WORLD_RESUME_KEY = 'leo.resumeWorld';

function showFatal(root: HTMLElement, message: string): void {
  root.innerHTML = '';
  const box = document.createElement('div');
  box.className = 'fatal';
  box.textContent = message;
  root.append(box);
}

async function main(): Promise<void> {
  const root = document.getElementById('app')!;
  const params = new URLSearchParams(location.search);
  let settings = loadSettings();
  const preset = getPreset(settings.worldId);
  // Preview-only authored geometry is loaded by category before synchronous game setup.
  const hasScultaAssets = await prepareScultaWorld(preset);
  let resumedSession: SessionState | undefined;
  try {
    const stored = sessionStorage.getItem(WORLD_RESUME_KEY);
    sessionStorage.removeItem(WORLD_RESUME_KEY);
    if (stored) {
      const resume = JSON.parse(stored) as { worldId: string; session: SessionState };
      if (resume.worldId === preset.id) resumedSession = resume.session;
    }
  } catch { /* Storage may be unavailable. */ }
  const audio = new AudioManager();
  audio.setEnabled(settings.soundOn);

  let game: Game;
  try {
    game = new Game(root, preset, audio, {
      playTimeMinutes: settings.playTimeMinutes,
      trafficDensity: settings.trafficDensity,
      // Test hook: shorten the ending sequence in development only.
      endingDurationMs: import.meta.env.DEV && params.has('endingMs') ? Number(params.get('endingMs')) : undefined,
    });
  } catch (err) {
    console.error(err);
    showFatal(root, 'Leo Racer needs WebGL. Please try an up-to-date Chrome, Edge or Firefox.');
    return;
  }
  game.setTransmission(settings.transmission);
  game.setCalibration(settings.calibration);
  game.input.setDefaultHorn(settings.defaultHorn);
  game.input.tilt.setInverted(settings.tiltInvert);
  game.input.touchBrake.setSteeringEnabled(settings.touchSteering);
  game.boot();
  const gameCanvas = root.querySelector('canvas');
  if (gameCanvas) gameCanvas.dataset.assets = hasScultaAssets ? 'sculta' : 'legacy';

  // CREATE layer → WORLD: drawings become sprite sources.
  const drawings = new DrawingManager();
  drawings.subscribe((assets, added) => {
    game.setDrawings(
      assets.map((a) => ({ id: a.id, image: a.processedImage, moves: effectiveCanMove(a), frequency: a.frequency ?? 'normal' })),
    );
    if (added) game.showDrawingSoon(added.id);
  });
  void drawings.load();

  const screenAwake = new ScreenAwake(
    navigator.wakeLock?.request ? () => navigator.wakeLock.request('screen') : undefined,
    status => { const canvas = root.querySelector('canvas'); if (canvas) canvas.dataset.wakeLock = status; },
  );
  const diagnostics = new DiagnosticsOverlay(() => game.getLive());
  diagnostics.mount(root);

  const brakeIndicator = new TouchBrakeIndicator();
  brakeIndicator.mount(root);
  game.input.touchBrake.onChange((braking) => brakeIndicator.setVisible(braking));

  const touchSteeringGuide = h('div', { class: 'touch-steering-guide hidden', 'aria-hidden': 'true', 'data-testid': 'touch-steering-guide' },
    h('span', { class: 'touch-turn left' }, '❮'), h('span', { class: 'touch-turn right' }, '❯'));
  root.append(touchSteeringGuide);
  const syncTouchSteering = () => touchSteeringGuide.classList.toggle('hidden',
    !settings.touchSteering || game.isPaused() || game.session.phase !== 'running');
  game.input.touchBrake.onSteeringChange(direction => {
    touchSteeringGuide.dataset.direction = String(direction);
  });

  const gearIndicator = new GearIndicator();
  gearIndicator.mount(root);
  game.onGearChange((gear, previous) => gearIndicator.show(gear, previous));

  const endScreen = new EndScreen();
  endScreen.mount(root);
  game.onSessionPhase((phase) => {
    childWorldMenu.setAvailable(phase === 'running');
    if (phase !== 'running') gearIndicator.hide();
    if (phase === 'finished') endScreen.show();
    else if (phase === 'running') endScreen.hide();
    syncScreenAwake();
    syncTouchSteering();
  });

  // Tilt: automatic on touch-first devices unless the parent decided otherwise.
  let tiltFailed = false;
  const mobileSteering = (): MobileSteeringMode => settings.touchSteering ? 'touch' : settings.tiltEnabled === null ? 'auto' : settings.tiltEnabled ? 'tilt' : 'off';
  const wantsTilt = () => !settings.touchSteering && (settings.tiltEnabled ?? TiltInput.isTouchFirst());
  const enableTilt = async (): Promise<TiltStatus> => {
    if (!wantsTilt()) return 'off';
    const ok = await game.input.tilt.enable();
    if (!wantsTilt()) return 'off';
    tiltFailed = !ok;
    return ok ? 'on' : 'unavailable';
  };
  const tiltStatus = (): TiltStatus => (game.input.tilt.isEnabled() ? 'on' : tiltFailed ? 'unavailable' : 'off');
  const tiltSignal = () => {
    const tilt = game.input.tilt;
    if (!tilt.isEnabled()) return '';
    const source = tilt.getSignalSource();
    return source ? `${source === 'orientation' ? 'Orientation' : 'Accelerometer'}: ${tilt.getRelativeAngle().toFixed(0)}° · ${tilt.getAxisDiagnostics()}` : 'No sensor signal. Move the device or retry access.';
  };

  const collectDiagnostics = () =>
    game.metrics.export({
      drawings: drawings.list().length,
      inputSources: game.input.getUsedSources(),
      tiltUsed: game.input.getUsedSources().includes('tilt'),
      touchBrakeUsed: game.input.touchBrake.wasUsed(),
      takeovers: game.getTakeoverCounts(),
      sessionPhase: game.session.phase,
      playTimeMinutes: settings.playTimeMinutes,
      world: preset.id,
      live: game.getLive(),
      userAgent: navigator.userAgent,
    });

  const selectWorld = (id: string, resume = false) => {
    if (id === preset.id) return;
    if (resume) {
      // Never reload a running game if the session cannot be preserved.
      try {
        sessionStorage.setItem(WORLD_RESUME_KEY, JSON.stringify({ worldId: id, session: game.session.snapshot() }));
      } catch { return; }
    }
    settings = saveSettings({ worldId: id });
    if (loadSettings().worldId !== id) {
      if (resume) { try { sessionStorage.removeItem(WORLD_RESUME_KEY); } catch { /* Storage unavailable. */ } }
      return;
    }
    // Reload to rebuild the world with the selected preset.
    location.reload();
  };

  // Pause every browser/native WebView when the page is no longer visible.
  // Keep the parent and world menu pause reasons independent.
  let parentMenuPaused = false;
  let worldMenuPaused = false;
  let appHidden = document.hidden;
  const syncScreenAwake = () => screenAwake.setActive(!appHidden && !document.hidden && !parentMenuPaused && !worldMenuPaused && (game.session.phase === 'running' || game.session.phase === 'ending'));
  const syncPause = () => {
    const paused = parentMenuPaused || worldMenuPaused || appHidden;
    if (paused) gearIndicator.hide();
    game.setPaused(paused);
    syncTouchSteering();
    audio.setDucked(parentMenuPaused || worldMenuPaused);
    audio.setEnabled(settings.soundOn && !appHidden);
    audio.setBackgrounded(appHidden);
    syncScreenAwake();
  };
  const syncVisibility = () => {
    appHidden = document.hidden;
    syncPause();
  };
  document.addEventListener('visibilitychange', syncVisibility);
  window.addEventListener('pagehide', () => {
    appHidden = true;
    syncPause();
  });
  window.addEventListener('pageshow', syncVisibility);
  window.addEventListener('pointerdown', () => screenAwake.retry());
  window.addEventListener('keydown', () => screenAwake.retry());
  syncPause();

  const menu = new ParentMenu(
    {
      pause: () => {
        parentMenuPaused = true;
        childWorldMenu.close();
        syncPause();
      },
      resume: () => {
        parentMenuPaused = false;
        syncPause();
      },
      isSoundOn: () => settings.soundOn,
      setSound: (on) => {
        settings = saveSettings({ soundOn: on });
        audio.setEnabled(on && !appHidden);
      },
      defaultHorn: () => settings.defaultHorn,
      setDefaultHorn: (variant) => {
        settings = saveSettings({ defaultHorn: variant });
        game.input.setDefaultHorn(settings.defaultHorn);
      },
      previewHorn: () => {
        audio.start(preset.audio, Boolean(preset.santaSleigh));
        audio.horn(settings.defaultHorn);
      },
      isFullscreen: () => !!document.fullscreenElement,
      toggleFullscreen,
      isDiagnosticsVisible: () => diagnostics.isVisible(),
      setDiagnosticsVisible: (v) => diagnostics.setVisible(v),
      exportDiagnostics: () => downloadJson(`leo-racer-diagnostics-${Date.now()}.json`, collectDiagnostics()),
      copyDiagnostics: async () => {
        try {
          await navigator.clipboard.writeText(JSON.stringify(collectDiagnostics(), null, 2));
          return true;
        } catch {
          return false;
        }
      },
      drawingCount: () => drawings.list().length,
      playTimeMinutes: () => settings.playTimeMinutes,
      setPlayTimeMinutes: (minutes) => {
        settings = saveSettings({ playTimeMinutes: minutes });
        game.setPlayTimeMinutes(minutes);
      },
      sessionPhase: () => game.session.phase,
      startAnotherSession: () => game.restartSession(),
      transmission: () => settings.transmission,
      defaultTransmission: () => TiltInput.isTouchFirst() && !game.input.gamepad.getConnected() && game.input.getSource() !== 'keyboard' ? 'automatic' : 'manual',
      setTransmission: (mode) => {
        settings = saveSettings({ transmission: mode });
        game.setTransmission(mode);
      },
      trafficDensity: () => settings.trafficDensity,
      setTrafficDensity: (density) => {
        settings = saveSettings({ trafficDensity: density });
        game.setTrafficDensity(density);
      },
      tiltStatus,
      tiltSignal,
      mobileSteering,
      setMobileSteering: async (mode) => {
        settings = saveSettings({ touchSteering: mode === 'touch',
          tiltEnabled: mode === 'auto' ? null : mode === 'tilt' });
        game.input.touchBrake.setSteeringEnabled(settings.touchSteering);
        syncTouchSteering();
        if (!wantsTilt()) {
          game.input.tilt.disable();
          tiltFailed = false;
          return 'off';
        }
        return enableTilt();
      },
      recenterTilt: () => game.input.tilt.recenter(),
      resetTilt: () => {
        game.input.tilt.resetCalibration();
        settings = saveSettings({ tiltInvert: false });
        game.input.tilt.setInverted(false);
      },
      isTiltInverted: () => settings.tiltInvert,
      setTiltInverted: (inverted) => {
        settings = saveSettings({ tiltInvert: inverted });
        game.input.tilt.setInverted(inverted);
      },
    },
    {
      addDrawing: createAddDrawingScreen(drawings),
      manageDrawings: createManageDrawingsScreen(drawings),
      calibrateWheel: createWheelSetupScreen(game.input.gamepad, (cal) => {
        settings = saveSettings({ calibration: cal });
        game.setCalibration(settings.calibration);
      }),
    },
  );
  menu.mount(root);
  const childWorldMenu = new ChildWorldMenu(
    listPresets(), preset.id,
    () => game.session.phase === 'running' && !menu.isOpen() && !appHidden,
    (paused) => { worldMenuPaused = paused; syncPause(); },
    (id) => selectWorld(id, true),
  );
  childWorldMenu.mount(root);

  const startDriving = (fullscreen: boolean) => {
    // Request sensor access before fullscreen can consume the user activation.
    if (wantsTilt()) void enableTilt();
    audio.prepareStart();
    if (fullscreen) void toggleFullscreen();
    if (resumedSession) game.session.restoreAfterWorldChange(resumedSession);
    game.startDriving();
    syncTouchSteering();
    syncScreenAwake();
    childWorldMenu.setAvailable(game.session.phase === 'running');
    // Parent gestures only once driving started, so the start screen stays simple.
    new ParentGesture(menu).attach(root);
  };
  if (resumedSession) {
    startDriving(false);
    // Reload can suspend Web Audio; the next normal input unlocks it without a menu.
    const unlockAudio = () => {
      // Unlock during red/amber without starting the engine before ignition.
      audio.prepareStart();
      if (!game.isWaitingForStart()) audio.start(preset.audio, Boolean(preset.santaSleigh));
      if (wantsTilt()) void enableTilt();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
  } else {
    const start = new StartScreen((fullscreen) => {
      startDriving(fullscreen);
      start.hide();
    }, { worlds: listPresets(), currentId: preset.id, onSelect: selectWorld }, () => audio.mascotRoar());
    start.mount(root);
  }

  if (import.meta.env.DEV) {
    (window as unknown as { __leo: unknown }).__leo = {
      state: () => game.debugState(),
      live: () => game.getLive(),
      endSession: () => game.beginEndingSequence(),
    };
  }
  if (params.has('gpuDebug') || (params.has('debug') && (import.meta.env.DEV || (typeof __LEO_BUILD__ !== 'undefined' && __LEO_BUILD__.branch !== 'main')))) diagnostics.setVisible(true);
}

async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // Fullscreen is optional.
  }
}

void main();

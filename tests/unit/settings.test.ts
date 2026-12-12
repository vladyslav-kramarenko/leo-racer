import { DEFAULT_HORN } from '../../src/audio/horns';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WheelCalibration } from '../../src/input/SteeringState';
import { loadSettings, saveSettings } from '../../src/storage/settings';

const calibration: WheelCalibration = {
  gamepadId: 'Test Wheel', steeringAxis: 0, invertAxis: false,
  min: -1, center: 0, max: 1, deadzone: 0.04,
  brake: { axis: 1, released: 1, pressed: -1 },
  throttle: { axis: 2, released: 1, pressed: -1 },
  gearButtons: { up: 0, down: 1 },
  secondaryGearButtons: { up: 2, down: 3 },
};

function steeringOnly(): WheelCalibration {
  const steering = { ...calibration };
  delete steering.brake;
  delete steering.throttle;
  delete steering.gearButtons;
  delete steering.secondaryGearButtons;
  return steering;
}

describe('saved pedal defaults', () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('migrates the old coastal Nature selection and preserves an explicit new Nature choice', () => {
    values.set('leo.settings', JSON.stringify({ worldId: 'nature', calibration, soundOn: false }));
    const migrated = loadSettings();
    expect(migrated.worldId).toBe('sea-to-sky');
    expect(migrated.calibration).toEqual(calibration);
    expect(migrated.soundOn).toBe(false);
    saveSettings({ worldId: 'nature' });
    expect(loadSettings().worldId).toBe('nature');
    expect(loadSettings().worldCatalogVersion).toBe(2);
    saveSettings({ soundOn: true });
    expect(loadSettings().worldId).toBe('nature');
  });

  it('defaults to fifteen minutes without overriding saved parental preferences', () => {
    expect(loadSettings().playTimeMinutes).toBe(15);
    values.set('leo.settings', JSON.stringify({ soundOn: false }));
    expect(loadSettings().playTimeMinutes).toBe(15);
    saveSettings({ playTimeMinutes: null });
    expect(loadSettings().playTimeMinutes).toBeNull();
    saveSettings({ playTimeMinutes: 5 });
    expect(loadSettings().playTimeMinutes).toBe(5);
  });

  it('defaults to existing tilt behavior and persists explicit backup touch steering', () => {
    expect(loadSettings().touchSteering).toBe(false);
    saveSettings({ tiltEnabled: false, touchSteering: true });
    saveSettings({ soundOn: false });
    expect(loadSettings().touchSteering).toBe(true);
    expect(loadSettings().tiltEnabled).toBe(false);
    saveSettings({ tiltEnabled: true, touchSteering: false });
    expect(loadSettings().touchSteering).toBe(false);
    expect(loadSettings().tiltEnabled).toBe(true);
    values.set('leo.settings', JSON.stringify({ touchSteering: 'true' }));
    expect(loadSettings().touchSteering).toBe(false);
  });

  it('preserves explicit transmission preferences and defaults to device detection', () => {
    expect(loadSettings().transmission).toBeNull();
    saveSettings({ transmission: 'automatic' });
    saveSettings({ soundOn: false });
    expect(loadSettings().transmission).toBe('automatic');
    saveSettings({ transmission: 'manual' });
    expect(loadSettings().transmission).toBe('manual');
    saveSettings({ transmission: null });
    expect(loadSettings().transmission).toBeNull();
    values.set('leo.settings', JSON.stringify({ transmission: 'invalid' }));
    expect(loadSettings().transmission).toBeNull();
  });

  it('defaults to the bus horn and preserves valid choices across reloads', () => {
    expect(loadSettings().defaultHorn).toBe(DEFAULT_HORN);
    saveSettings({ defaultHorn: 0 });
    saveSettings({ soundOn: false });
    expect(loadSettings().defaultHorn).toBe(0);
    saveSettings({ defaultHorn: 999 });
    expect(loadSettings().defaultHorn).toBe(DEFAULT_HORN);
    values.set('leo.settings', JSON.stringify({ defaultHorn: '2' }));
    expect(loadSettings().defaultHorn).toBe(DEFAULT_HORN);
  });

  it('restores both pedals after loading and changing unrelated settings', () => {
    saveSettings({ calibration });
    saveSettings({ soundOn: false });
    expect(loadSettings().calibration).toEqual(calibration);
  });

  it('preserves pedals when steering is recalibrated', () => {
    saveSettings({ calibration });
    const steering = steeringOnly();
    const saved = saveSettings({ calibration: { ...steering, invertAxis: true } });
    expect(saved.calibration?.brake).toEqual(calibration.brake);
    expect(saved.calibration?.throttle).toEqual(calibration.throttle);
    expect(saved.calibration?.gearButtons).toEqual(calibration.gearButtons);
    expect(saved.calibration?.secondaryGearButtons).toEqual(calibration.secondaryGearButtons);
    expect(loadSettings().calibration?.invertAxis).toBe(true);
  });

  it('restores the default when general settings are missing or corrupt', () => {
    saveSettings({ calibration });
    values.delete('leo.settings');
    expect(loadSettings().calibration).toEqual(calibration);
    values.set('leo.settings', '{broken');
    expect(loadSettings().calibration).toEqual(calibration);
  });

  it('repairs steering-only settings using the saved pedal defaults', () => {
    saveSettings({ calibration });
    const steering = steeringOnly();
    values.set('leo.settings', JSON.stringify({ calibration: steering }));
    expect(loadSettings().calibration).toEqual(calibration);
  });

  it('honours an explicit reset and does not resurrect pedal defaults', () => {
    saveSettings({ calibration });
    saveSettings({ calibration: null });
    expect(loadSettings().calibration).toBeNull();
    values.delete('leo.settings');
    expect(loadSettings().calibration).toBeNull();
  });

  it('keeps the second set removed after reload and steering recalibration', () => {
    saveSettings({ calibration });
    saveSettings({ calibration: { ...calibration, secondaryGearButtons: null } });
    expect(loadSettings().calibration?.secondaryGearButtons).toBeNull();
    saveSettings({ calibration: steeringOnly() });
    expect(loadSettings().calibration?.secondaryGearButtons).toBeNull();
    expect(loadSettings().calibration?.gearButtons).toEqual(calibration.gearButtons);
  });

  it('does not apply another wheel’s pedal defaults', () => {
    saveSettings({ calibration });
    const steering = steeringOnly();
    saveSettings({ calibration: { ...steering, gamepadId: 'Other Wheel' } });
    expect(loadSettings().calibration?.brake).toBeUndefined();
    expect(loadSettings().calibration?.throttle).toBeUndefined();
  });
});

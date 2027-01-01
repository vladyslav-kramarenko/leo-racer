import { expect, test, type Page } from '@playwright/test';
import { CONFIG } from '../../src/game/config';
import { GEARS } from '../../src/driving/Gearbox';

interface LeoState {
  driving: boolean;
  paused: boolean;
  world: string;
  phase: 'idle' | 'running' | 'ending' | 'finished';
  elapsedActiveMs: number;
  traffic: number;
  progress: number;
  cameraHeight: number;
  cameraBehindBus: number;
  lateralOffset: number;
  speed: number;
  braking: boolean;
  steering: number;
  manualSteering: number;
  mode: 'manual' | 'autopilot';
  activeSprites: number;
  hornPresses: number;
}

const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __leo: { state(): LeoState } }).__leo.state());

// START now shifts P -> 1 and accelerates from rest. A single frame after
// clicking START is not a cruising-speed reference.
const FIRST_GEAR_CRUISE = CONFIG.driving.speed * GEARS[0].speed;
const liveGear = (page: Page) => page.evaluate(() =>
  (window as unknown as { __leo: { live(): { gear: string } } }).__leo.live().gear);

async function expectFirstGearCruise(page: Page): Promise<void> {
  await expect.poll(() => liveGear(page)).toMatch(/^1 \/ 5/);
  await expect.poll(async () => (await state(page)).speed, { timeout: 30_000 }).toBeCloseTo(FIRST_GEAR_CRUISE, 2);
  expect((await state(page)).braking).toBe(false);
}

async function expectBoost(page: Page): Promise<void> {
  await expect.poll(async () => (await state(page)).speed, { timeout: 30_000 }).toBeGreaterThan(FIRST_GEAR_CRUISE * 1.5);
  expect((await state(page)).braking).toBe(false);
  await expect.poll(() => liveGear(page)).toMatch(/^1 \/ 5/);
}

async function expectParked(page: Page): Promise<void> {
  await expect.poll(async () => {
    const { speed, braking } = await state(page);
    return { speed, braking };
  }, { timeout: 30_000 }).toEqual({ speed: 0, braking: true });
  await expect.poll(() => liveGear(page)).toMatch(/^P \/ 5/);
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

async function startCurrentDrive(page: Page): Promise<void> {
  await page.getByTestId('start-button').click();
  await expect(page.getByTestId('start-screen')).toBeHidden();
  // Driving assertions begin after every startup countdown, including reloads.
  await expect(page.locator('.start-lights')).toHaveCount(0, { timeout: 30_000 });
}

async function startDriving(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await startCurrentDrive(page);
}

async function openParentConfirmation(page: Page): Promise<void> {
  await page.keyboard.down('Escape');
  await page.waitForTimeout(2300);
  await page.keyboard.up('Escape');
  await expect(page.getByTestId('parent-confirmation')).toBeVisible();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
}
async function openParentMenu(page: Page): Promise<void> {
  await openParentConfirmation(page);
  await page.getByTestId('parent-confirm-yes').click();
  await expect(page.getByTestId('parent-menu')).toBeVisible();
}

/** A tiny generated drawing for the local-only drawing flow. */
async function drawingFile(page: Page): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 200;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 300, 200);
    g.fillStyle = '#e33';
    g.fillRect(60, 80, 180, 70);
    return c.toDataURL('image/png');
  });
  return { name: 'car.png', mimeType: 'image/png', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}

test('page loads with the start screen', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  await expect(page.getByText('LEO RACER')).toBeVisible();
  await expect(page).toHaveTitle('Leo Racer – Free Driving Game for Toddlers');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://leo-racer.kramarenko.info/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://leo-racer.kramarenko.info/images/leo-racer-share.jpg');
  const mascot = page.getByTestId('leo-mascot');
  await expect(mascot).toBeVisible();
  await expect.poll(() => mascot.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await expect(page.getByTestId('start-button')).toHaveText('START DRIVING');
  await expect(page.locator('#game-canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('world names stay inside their cards at narrow start-screen widths', async ({ page }) => {
  await page.goto('/');
  for (const viewport of [{ width: 320, height: 568 }, { width: 360, height: 740 }, { width: 390, height: 740 }, { width: 640, height: 360 }]) {
    await page.setViewportSize(viewport);
    const cards = page.locator('.start-worlds .world-card');
    await expect(cards).toHaveCount(6);
    expect(await cards.evaluateAll(els => els.every(el => {
      const card = el.getBoundingClientRect();
      const label = el.querySelector('span')!;
      const range = document.createRange();
      range.selectNodeContents(label);
      return [...range.getClientRects()].every(rect =>
        rect.left >= card.left + 2 && rect.right <= card.right - 2);
    }))).toBe(true);
  }
});

test('Leo reacts to taps without starting the game', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/');
  const mascot = page.getByTestId('leo-mascot-button');
  await mascot.evaluate((el) => {
    el.setAttribute('data-reactions', '0');
    el.addEventListener('animationstart', () => el.setAttribute('data-reactions', String(Number(el.getAttribute('data-reactions')) + 1)));
  });
  await mascot.click();
  await expect(mascot).toHaveAttribute('data-reactions', '1');
  await expect(page.getByTestId('start-screen')).toBeVisible();
  expect((await state(page)).driving).toBe(false);
  await expect(mascot).not.toHaveClass(/reacting/);
  await mascot.click();
  await expect(mascot).toHaveAttribute('data-reactions', '2');
  await startCurrentDrive(page);
  await expect(page.getByTestId('start-screen')).toBeHidden();
  expect((await state(page)).driving).toBe(true);
  expect(errors).toEqual([]);
});

test('Leo peeks behind the wordmark in portrait and landscape', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const mascot = page.getByTestId('leo-mascot');
    await expect(mascot).toBeVisible();
    const layout = await mascot.evaluate(img => {
      const title = document.querySelector<HTMLElement>('.start-brand .title')!;
      const mascotRect = img.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      const style = getComputedStyle(title);
      return {
        overlap: mascotRect.bottom - titleRect.top,
        coversBottom: titleRect.bottom >= mascotRect.bottom,
        titleInFront: Number(style.zIndex) > 0,
        opaque: style.backgroundColor === 'rgb(255, 244, 204)',
        centerAligned: Math.abs((mascotRect.left + mascotRect.right) - (titleRect.left + titleRect.right)) < 2,
        withinViewport: titleRect.left >= 0 && titleRect.right <= window.innerWidth,
      };
    });
    expect(layout.overlap).toBeGreaterThan(5);
    expect(layout.coversBottom && layout.titleInFront && layout.opaque && layout.centerAligned && layout.withinViewport).toBe(true);
  }
});

test('child world selection resumes driving while entrance selection keeps the start screen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  await page.goto('/');
  await Promise.all([page.waitForEvent('load'), page.getByTestId('world-farm').click({ noWaitAfter: true })]);
  await expect(page.getByTestId('start-button')).toBeVisible();
  await startCurrentDrive(page);
  await page.getByTestId('child-world-trigger').click();
  await Promise.all([page.waitForEvent('load'), page.getByTestId('child-world-nature').click({ noWaitAfter: true })]);
  await expect.poll(async () => (await state(page)).driving).toBe(true);
  expect((await state(page)).world).toBe('nature');
  await expect(page.getByTestId('start-screen')).toBeHidden();
  await openParentMenu(page);
  await page.reload();
  await expect(page.getByTestId('start-button')).toBeVisible();
  expect(errors).toEqual([]);
});

test('saved wheel can calibrate its brake pedal and brake after reload', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.addInitScript(() => {
    const axes = [0, 1, 1];
    Object.defineProperty(window, '__testWheelAxes', { value: axes });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{
      id: 'Test Wheel', index: 0, connected: true, axes, buttons: [],
    }] });
    if (!localStorage.getItem('leo.settings') && !localStorage.getItem('leo.defaultWheelCalibration')) {
      localStorage.setItem('leo.settings', JSON.stringify({
        transmission: 'manual', trafficDensity: 'off',
        calibration: { gamepadId: 'Test Wheel', steeringAxis: 0, invertAxis: false,
          min: -1, center: 0, max: 1, deadzone: 0.04 },
      }));
    }
  });
  const pedal = (value: number) => page.evaluate((pressed) => {
    (window as unknown as { __testWheelAxes: number[] }).__testWheelAxes[1] = pressed;
  }, value);
  const accelerator = (value: number) => page.evaluate((pressed) => {
    (window as unknown as { __testWheelAxes: number[] }).__testWheelAxes[2] = pressed;
  }, value);
  await startDriving(page);
  await expectFirstGearCruise(page);
  await openParentMenu(page);
  await page.getByTestId('calibrate-button').click();
  await page.getByRole('button', { name: 'Calibrate brake pedal', exact: true }).click();
  await page.getByRole('button', { name: 'Pedals released' }).click();
  await pedal(-1);
  const save = page.getByRole('button', { name: 'Save brake pedal', exact: true });
  await expect(save).toBeEnabled();
  await save.click();
  await expect(page.getByText('Brake axis 1: 100%')).toBeVisible();
  await pedal(1);
  await page.getByRole('button', { name: 'Calibrate accelerator pedal', exact: true }).click();
  await page.getByRole('button', { name: 'Pedals released' }).click();
  await accelerator(-1);
  const saveAccelerator = page.getByRole('button', { name: 'Save accelerator pedal', exact: true });
  await expect(saveAccelerator).toBeEnabled();
  await saveAccelerator.click();
  await expect(page.getByText('Accelerator axis 2: 100%')).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  // Release the accelerator used for calibration before resuming.
  await accelerator(1);
  await page.getByTestId('resume-button').click();
  await expectFirstGearCruise(page);
  await accelerator(-1);
  await expectBoost(page);
  await accelerator(1);
  await expectFirstGearCruise(page);
  // Brake must win even with the accelerator held.
  await accelerator(-1);
  await expectBoost(page);
  await pedal(-1);
  await expectParked(page);
  await accelerator(1);
  await pedal(1);
  await expectFirstGearCruise(page);
  // The separately saved default must survive a reset of general settings.
  // The init script deliberately does not reseed calibration when the backup exists.
  await page.evaluate(() => localStorage.removeItem('leo.settings'));
  await page.reload();
  await startCurrentDrive(page);
  const pedals = () => page.evaluate(() => {
    const { pedalBrake, pedalThrottle } =
      (window as unknown as { __leo: { live(): { pedalBrake: string; pedalThrottle: string } } }).__leo.live();
    return { pedalBrake, pedalThrottle };
  });
  await expect.poll(pedals).toEqual({ pedalBrake: 'axis 1: 0%', pedalThrottle: 'axis 2: 0%' });
  await expectFirstGearCruise(page);
  await accelerator(-1);
  await expectBoost(page);
  await pedal(-1);
  await expectParked(page);
  await accelerator(1);
  await pedal(1);
  await expectFirstGearCruise(page);
});

test('wheel gear bindings persist and shift once per press', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await page.addInitScript(() => {
    const buttons = Array<boolean>(6).fill(false);
    Object.defineProperty(window, '__gearButtons', { value: buttons });
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{
      id: 'Gear Wheel', index: 0, connected: true, axes: [0],
      buttons: buttons.map((pressed) => ({ pressed, value: Number(pressed), touched: pressed })),
    }] });
    if (!localStorage.getItem('leo.settings')) localStorage.setItem('leo.settings', JSON.stringify({
      calibration: { gamepadId: 'Gear Wheel', steeringAxis: 0, min: -1, center: 0, max: 1, invertAxis: false, deadzone: 0.04 },
    }));
  });
  const press = (index: number) => page.evaluate((button) => {
    const buttons = (window as unknown as { __gearButtons: boolean[] }).__gearButtons;
    buttons.fill(false);
    if (button >= 0) buttons[button] = true;
  }, index);
  const gear = () => page.evaluate(() => (window as unknown as { __leo: { live(): { gear: string } } }).__leo.live().gear);
  await startDriving(page);
  const cruise = (await state(page)).speed;
  await openParentMenu(page);
  await page.getByTestId('calibrate-button').click();
  await page.getByRole('button', { name: 'Assign gear buttons', exact: true }).click();
  await press(2);
  await expect(page.getByText('Release it, then press the wheel button for GEAR DOWN.')).toBeVisible();
  await press(-1);
  await press(3);
  await expect(page.getByRole('button', { name: 'Done', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await page.getByTestId('resume-button').click();
  await expect.poll(gear).toMatch(/^1 \/ 5/);
  await press(-1);
  await page.waitForTimeout(200);
  await press(2);
  await expect.poll(gear).toMatch(/^2 \/ 5/);
  await page.waitForTimeout(300);
  await expect.poll(gear).toMatch(/^2 \/ 5/);
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(cruise);
  await page.reload();
  await startCurrentDrive(page);
  await expect.poll(gear).toMatch(/^1 \/ 5/);
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { __leo: { live(): { gamepadId: string } } }).__leo.live().gamepadId,
  )).toBe('Gear Wheel');
  await press(2);
  await expect.poll(gear).toMatch(/^2 \/ 5/);
  await page.evaluate(() => (window as unknown as { __leo: { endSession(): void } }).__leo.endSession());
  await press(-1);
  await page.waitForTimeout(200);
  await press(3);
  await expect.poll(gear).toMatch(/^2 \/ 5/);
});

test('holding forward boosts speed, releasing restores cruise and brake overrides gas', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  // Isolate input and speed from automatic shifts and random traffic bumps.
  await page.addInitScript(() => {
    localStorage.setItem('leo.settings', JSON.stringify({ transmission: 'manual', trafficDensity: 'off' }));
  });
  await startDriving(page);
  await expectFirstGearCruise(page);
  await page.keyboard.down('ArrowUp');
  await expectBoost(page);
  await page.keyboard.up('ArrowUp');
  await expectFirstGearCruise(page);
  await page.keyboard.down('KeyW');
  await expectBoost(page);
  await page.keyboard.up('KeyW');
  await expectFirstGearCruise(page);
  await page.keyboard.down('ArrowUp');
  await expectBoost(page);
  await page.keyboard.down('ArrowDown');
  await expectParked(page);
  const stopped = await state(page);
  await page.waitForTimeout(500);
  expect((await state(page)).progress).toBe(stopped.progress);
  // Releasing only the brake must resume movement even with gas still held.
  await page.keyboard.up('ArrowDown');
  await expectBoost(page);
  await page.keyboard.up('ArrowUp');
  await expectFirstGearCruise(page);
});

test('START works: bus drives on autopilot with no child-facing UI', async ({ page }) => {
  const errors = trackErrors(page);
  await startDriving(page);
  const a = await state(page);
  await page.waitForTimeout(1000);
  const b = await state(page);
  expect(b.driving).toBe(true);
  expect(b.progress).toBeGreaterThan(a.progress);
  expect(b.mode).toBe('autopilot');
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  await expect(page.getByTestId('diagnostics')).toBeHidden();
  expect(errors).toEqual([]);
});

test('keyboard steers the vehicle and takes over from autopilot', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await startDriving(page);
  await page.waitForTimeout(300);
  const before = await state(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await state(page)).manualSteering, { timeout: 25_000 }).toBeGreaterThan(0.9);
  await expect.poll(async () => (await state(page)).lateralOffset, { timeout: 25_000 }).toBeGreaterThan(before.lateralOffset + 0.5);
  const during = await state(page);
  await page.keyboard.up('ArrowRight');
  expect(during.mode).toBe('manual');
  expect(during.manualSteering).toBeGreaterThan(0.9);
  expect(during.lateralOffset).toBeGreaterThan(before.lateralOffset + 0.5);

  await page.keyboard.down('KeyA');
  await expect.poll(async () => (await state(page)).manualSteering, { timeout: 25_000 }).toBeLessThan(-0.9);
  await expect.poll(async () => (await state(page)).lateralOffset, { timeout: 25_000 }).toBeLessThan(during.lateralOffset);
  const left = await state(page);
  await page.keyboard.up('KeyA');
  expect(left.manualSteering).toBeLessThan(-0.9);
  expect(left.lateralOffset).toBeLessThan(during.lateralOffset);
});

test('arrow down brakes to a stop and releasing drives on', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await startDriving(page);
  await page.waitForTimeout(300);
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await state(page)).speed, { timeout: 30_000 }).toBe(0);
  const stopped = await state(page);
  expect(stopped.braking).toBe(true);
  expect(stopped.speed).toBe(0);
  expect(stopped.mode).toBe('manual');
  await page.waitForTimeout(500);
  expect((await state(page)).progress).toBe(stopped.progress);

  await page.keyboard.up('ArrowDown');
  await expect.poll(async () => (await state(page)).speed, { timeout: 20_000 }).toBeGreaterThan(0);
  const moving = await state(page);
  expect(moving.braking).toBe(false);
  expect(moving.speed).toBeGreaterThan(0);
  expect(moving.progress).toBeGreaterThan(stopped.progress);
});

test('parent menu opens after holding ESC for ~2 seconds', async ({ page }) => {
  await startDriving(page);
  await page.keyboard.down('Escape');
  await page.waitForTimeout(800);
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  await expect(page.getByTestId('parent-confirmation')).toBeHidden();
  await page.waitForTimeout(1500);
  await page.keyboard.up('Escape');
  await expect(page.getByTestId('parent-confirmation')).toBeVisible();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  expect((await state(page)).paused).toBe(true);
  await page.getByTestId('parent-confirm-yes').click();
  await expect(page.getByTestId('parent-menu')).toBeVisible();

  await page.getByTestId('resume-button').click();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  expect((await state(page)).paused).toBe(false);
});

test('visible parent control requires a continuous hold', async ({ page }) => {
  await startDriving(page);
  const trigger = page.getByTestId('parent-trigger');
  await expect(trigger).toBeVisible();
  await expect(trigger).toContainText('Hold 2s');
  await trigger.click();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  await expect(page.getByTestId('parent-confirmation')).toBeHidden();
  const box = (await trigger.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(trigger).toHaveClass(/holding/);
  await page.mouse.move(box.x + box.width + 50, box.y + box.height + 50);
  await expect(trigger).not.toHaveClass(/holding/);
  await page.mouse.up();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(trigger).toHaveClass(/holding/);
  await expect(page.getByTestId('parent-confirmation')).toBeVisible({ timeout: 6000 });
  await page.mouse.up();
  await expect(page.getByTestId('parent-confirmation')).toBeVisible();
  await page.getByTestId('parent-confirm-yes').click();
  await page.getByTestId('resume-button').click();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
});

test('a short ESC tap does not open the menu', async ({ page }) => {
  await startDriving(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  await expect(page.getByTestId('parent-confirmation')).toBeHidden();
});

test('drawing dialog opens from the parent menu', async ({ page }) => {
  await startDriving(page);
  await openParentMenu(page);
  await page.getByTestId('add-drawing-button').click();
  await expect(page.getByRole('heading', { name: 'Add Drawing' })).toBeVisible();
  await expect(page.getByTestId('drawing-file-input')).toBeAttached();
});

test('reload does not crash', async ({ page }) => {
  const errors = trackErrors(page);
  await startDriving(page);
  await page.reload();
  await expect(page.getByTestId('start-button')).toBeVisible();
  await startCurrentDrive(page);
  await page.waitForTimeout(500);
  expect((await state(page)).driving).toBe(true);
  expect(errors).toEqual([]);
});

test('touch brake: pressing the bottom of the screen brakes', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await startDriving(page);
  const box = (await page.locator('#game-canvas').boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.93);
  await page.mouse.down();
  await expect(page.getByTestId('touch-brake')).toBeVisible();
  await expect.poll(async () => (await state(page)).speed, { timeout: 30_000 }).toBe(0);
  await page.mouse.up();
  await expect(page.getByTestId('touch-brake')).toBeHidden();
  await expect.poll(async () => (await state(page)).speed, { timeout: 20_000 }).toBeGreaterThan(0);

  // The top of the screen does not brake.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.waitForTimeout(300);
  expect((await state(page)).braking).toBe(false);
  await page.mouse.up();
});

test.describe('mobile touch controls', () => {
  test.use({ hasTouch: true, viewport: { width: 640, height: 360 } });

  test('parent can enable backup touch steering, steer and brake, and switch back after reload', async ({ page }) => {
    test.setTimeout(150_000);
    await page.addInitScript(() => {
      if (!localStorage.getItem('leo.settings')) localStorage.setItem('leo.settings', JSON.stringify({ trafficDensity: 'off' }));
    });
    await startDriving(page);
    const guide = page.getByTestId('touch-steering-guide');
    await expect(guide).toBeHidden();
    await openParentMenu(page);
    const steering = page.getByTestId('mobile-steering-select');
    await expect(steering).toHaveValue('auto');
    await steering.selectOption('touch');
    await expect(page.getByTestId('recenter-tilt')).toBeHidden();
    await page.getByTestId('resume-button').click();
    await expect(guide).toBeVisible();
    const box = (await page.locator('#game-canvas').boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const left = { x: Math.round(box.x + box.width * 0.18), y: Math.round(box.y + box.height * 0.4), id: 1 };
    const right = { x: Math.round(box.x + box.width * 0.82), y: left.y, id: 2 };
    const brake = { x: Math.round(box.x + box.width * 0.82), y: Math.round(box.y + box.height * 0.9), id: 3 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [left] });
    await expect(guide).toHaveAttribute('data-direction', '-1');
    await expect.poll(async () => (await state(page)).manualSteering, { timeout: 20_000 }).toBeLessThan(-0.8);
    expect((await state(page)).braking).toBe(false);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await state(page)).manualSteering).toBe(0);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right] });
    await expect.poll(async () => (await state(page)).manualSteering, { timeout: 20_000 }).toBeGreaterThan(0.8);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [right, brake] });
    await expect.poll(async () => (await state(page)).braking).toBe(true);
    expect((await state(page)).manualSteering).toBeGreaterThan(0.8);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(async () => (await state(page)).braking).toBe(false);
    await expect.poll(async () => (await state(page)).manualSteering).toBe(0);
    expect((await state(page)).hornPresses).toBe(0);
    await page.touchscreen.tap(box.x + box.width * 0.5, left.y);
    await expect.poll(async () => (await state(page)).hornPresses).toBe(1);
    await cdp.detach();
    await page.reload();
    await startCurrentDrive(page);
    await expect(guide).toBeVisible();
    await openParentMenu(page);
    await expect(steering).toHaveValue('touch');
    await steering.selectOption('off');
    await page.getByTestId('resume-button').click();
    await expect(guide).toBeHidden();
    await page.touchscreen.tap(left.x, left.y);
    await expect.poll(async () => (await state(page)).hornPresses).toBe(1);
    expect((await state(page)).manualSteering).toBe(0);
  });

  test('tap the road to honk, bottom to brake, reserve parent corner', async ({ page }) => {
    test.setTimeout(90_000);
    await startDriving(page);
    const canvas = page.locator('#game-canvas');
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width / 2;
    await page.touchscreen.tap(x, box.y + box.height * 0.4);
    await expect.poll(async () => (await state(page)).hornPresses).toBe(1);
    expect((await state(page)).braking).toBe(false);
    await page.touchscreen.tap(x, box.y + box.height * 0.9);
    expect((await state(page)).hornPresses).toBe(1);
    await page.touchscreen.tap(20, 20);
    expect((await state(page)).hornPresses).toBe(1);
    await openParentMenu(page);
    await expect(page.getByTestId('parent-menu')).toBeVisible();
    expect((await state(page)).hornPresses).toBe(1);
    await page.getByTestId('resume-button').click();
    await page.touchscreen.tap(x, box.y + box.height * 0.4);
    await expect.poll(async () => (await state(page)).hornPresses).toBe(2);
  });
});

test('parent can select and preview a default horn and the choice persists', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await startDriving(page);
  await openParentMenu(page);
  const horn = page.getByTestId('horn-select');
  await expect(horn.locator('option:checked')).toHaveText('Bus horn');
  await horn.selectOption({ label: 'Truck' });
  await page.getByTestId('preview-horn-button').click();
  expect((await state(page)).hornPresses).toBe(0);
  await page.reload();
  await startCurrentDrive(page);
  await openParentMenu(page);
  await expect(horn.locator('option:checked')).toHaveText('Truck');
});

test('world selection persists after reload', async ({ page }) => {
  await startDriving(page);
  expect((await state(page)).world).toBe('construction');
  await page.getByTestId('child-world-trigger').click();
  // Selecting a world reloads the page.
  await Promise.all([page.waitForEvent('load'), page.getByTestId('child-world-nature').click({ noWaitAfter: true })]);
  // A world change from the child menu resumes driving automatically.
  await expect.poll(async () => (await state(page)).driving).toBe(true);
  expect((await state(page)).world).toBe('nature');
  await page.reload();
  await startCurrentDrive(page);
  expect((await state(page)).world).toBe('nature');
});

test('play-time and traffic settings persist after reload', async ({ page }) => {
  await startDriving(page);
  await openParentMenu(page);
  await page.getByTestId('play-time-select').selectOption('10');
  await page.getByTestId('traffic-select').selectOption('busy');
  await page.getByTestId('transmission-select').selectOption('automatic');
  await expect(page.getByTestId('parent-menu').getByTestId('world-nature')).toHaveCount(0);
  await page.reload();
  await startCurrentDrive(page);
  await openParentMenu(page);
  await expect(page.getByTestId('play-time-select')).toHaveValue('10');
  await expect(page.getByTestId('traffic-select')).toHaveValue('busy');
  await expect(page.getByTestId('transmission-select')).toHaveValue('automatic');
});

test('finished session: gentle stop, ALL DONE, child cannot restart, parent can', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 360 });
  await startDriving(page, '/?endingMs=4000');
  await page.evaluate(() => (window as unknown as { __leo: { endSession(): void } }).__leo.endSession());
  await page.waitForTimeout(400);
  expect((await state(page)).phase).toBe('ending');

  // Child input is ignored during the ending.
  await page.keyboard.down('ArrowDown');
  await page.waitForTimeout(300);
  expect((await state(page)).braking).toBe(false);
  await page.keyboard.up('ArrowDown');

  await expect(page.getByTestId('end-screen')).toBeVisible({ timeout: 45_000 });
  const done = await state(page);
  expect(done.phase).toBe('finished');
  expect(done.speed).toBe(0);
  await expect(page.getByText('ALL DONE!')).toBeVisible();

  // Mashing keys and clicking does not restart.
  for (const key of ['ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'ArrowDown']) await page.keyboard.press(key);
  await page.mouse.click(640, 400);
  await page.waitForTimeout(500);
  expect((await state(page)).phase).toBe('finished');
  await expect(page.getByTestId('end-screen')).toBeVisible();

  // Parent: hold Esc → Start another session.
  await openParentMenu(page);
  await page.evaluate(() => {
    const recorded: string[] = [];
    Object.assign(window, { __restartLights: recorded });
    const observer = new MutationObserver(() => {
      const color = document.querySelector<HTMLElement>('.start-lights')?.dataset.light;
      if (color && !recorded.includes(color)) recorded.push(color);
      if (recorded.length === 3) observer.disconnect();
    });
    observer.observe(document.getElementById('app')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-light'] });
  });
  await page.getByTestId('restart-session-button').click();
  await expect(page.getByTestId('end-screen')).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __restartLights: string[] }).__restartLights), { timeout: 30_000 }).toEqual(['red', 'yellow', 'green']);
  await expect.poll(async () => (await state(page)).speed, { timeout: 20_000 }).toBeGreaterThan(0);
  const again = await state(page);
  expect(again.phase).toBe('running');
  expect(again.speed).toBeGreaterThan(0);
});

test('local drawings stay on device and MOVES/STAYS and frequency persist', async ({ page }) => {
  const uploads: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/')) uploads.push(request.url());
  });
  await startDriving(page);
  await openParentMenu(page);
  await page.getByTestId('add-drawing-button').click();
  await page.getByTestId('drawing-file-input').setInputFiles(await drawingFile(page));
  await expect(page.getByText('Added to the world!')).toBeVisible({ timeout: 20_000 });
  expect(uploads).toEqual([]);
  await page.getByTestId('stays-button').click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByTestId('manage-drawings-button').click();
  await page.getByTestId('frequency-often').click();
  await page.waitForTimeout(300);

  await page.reload();
  await startCurrentDrive(page);
  await openParentMenu(page);
  await page.getByTestId('manage-drawings-button').click();
  await expect(page.getByTestId('stays-button')).toHaveClass(/active/);
  await expect(page.getByTestId('moves-button')).not.toHaveClass(/active/);
  await expect(page.getByTestId('frequency-often')).toHaveClass(/active/);
});

test('traffic appears with the default setting', async ({ page }) => {
  await startDriving(page);
  await expect.poll(async () => (await state(page)).traffic, { timeout: 20_000 }).toBeGreaterThan(0);
});

test('public worker rejects drawing upload and usage endpoints', async ({ request }) => {
  expect((await request.post('/api/v1/drawings/process')).status()).toBe(404);
  expect((await request.get('/api/v1/usage')).status()).toBe(404);
});


test('gear numerals have a visible SVG viewport on narrow and landscape screens', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('leo.settings', JSON.stringify({ transmission: 'manual' }));
  });
  await page.setViewportSize({ width: 360, height: 780 });
  await startDriving(page);
  const badge = page.getByTestId('gear-indicator');
  await expect(badge).toHaveAttribute('aria-label', 'Gear 1');
  await expect(badge).toHaveAttribute('data-direction', 'up');
  for (const [key, gear] of [['ShiftRight', '2'], ['ShiftLeft', '1'], ['ShiftRight', '2'], ['ShiftRight', '3'], ['ShiftRight', '4'], ['ShiftRight', '5']]) {
    await page.keyboard.press(key);
    await expect(badge).toHaveAttribute('aria-label', 'Gear ' + gear);
    await expect(badge.locator('.gear-indicator-number')).toHaveAttribute('data-gear', gear);
    const dimensions = await badge.locator('svg').evaluate((svg: SVGSVGElement) => {
      const rect = svg.getBoundingClientRect();
      const paths = Array.from(svg.querySelectorAll('path'));
      return { width: rect.width, height: rect.height, drawn: paths.length === 2 && paths.every(p => p.getTotalLength() > 0) };
    });
    expect(dimensions.width).toBeGreaterThan(10);
    expect(dimensions.height).toBeGreaterThan(10);
    expect(dimensions.drawn).toBe(true);
    if (gear === '1') await page.setViewportSize({ width: 780, height: 360 });
  }
});

test('startup signal is horizontal, fixed in the top row and clear of controls', async ({ page }) => {
  test.setTimeout(120_000);
  for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/?graphics=low');
    // Capture each phase when it changes rather than polling a short-lived visual state.
    await page.evaluate(() => {
      const records: Array<{
      color: string; center: number; left: number; right: number; top: number; bottom: number;
      parentRight: number; worldsLeft: number; gearReserved: boolean; horizontal: boolean;
    }> = [];
      Object.assign(window, { __signalRecords: records });
      const observer = new MutationObserver(() => {
        const el = document.querySelector<HTMLElement>('.start-lights');
        const color = el?.dataset.light;
        if (!el || !color || records.some(record => record.color === color)) return;
        const r = el.getBoundingClientRect();
        const parent = document.querySelector('.parent-trigger')!.getBoundingClientRect();
        const worlds = document.querySelector('.child-world-trigger')!.getBoundingClientRect();
        const lamps = Array.from(el.children, child => child.getBoundingClientRect());
        const gear = document.querySelector<HTMLElement>('.gear-indicator')!;
        records.push({
          color, center: (r.left + r.right) / 2, left: r.left, right: r.right, top: r.top, bottom: r.bottom,
          parentRight: parent.right, worldsLeft: worlds.left,
          gearReserved: parseFloat(getComputedStyle(gear).top) >= r.bottom,
          horizontal: lamps.every((lamp, i) => Math.abs(lamp.top - lamps[0].top) < 1 && (i === 0 || lamp.left > lamps[i - 1].right)),
        });
        if (records.length === 3) observer.disconnect();
      });
      observer.observe(document.getElementById('app')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-light'] });
    });
    await page.getByTestId('start-button').click();
    const signal = page.locator('.start-lights');
    const readRecords = () => page.evaluate(() => (window as unknown as { __signalRecords: Array<{
      color: string; center: number; left: number; right: number; top: number; bottom: number;
      parentRight: number; worldsLeft: number; gearReserved: boolean; horizontal: boolean;
    }> }).__signalRecords);
    await expect.poll(async () => (await readRecords()).length, { timeout: 30_000 }).toBe(3);
    const records = await readRecords();
    expect(records.map(record => record.color)).toEqual(['red', 'yellow', 'green']);
    for (const layout of records) {
      expect(layout.horizontal).toBe(true);
      expect(layout.gearReserved).toBe(true);
      expect(layout.center).toBeCloseTo(viewport.width / 2, 0);
      expect(layout.left).toBeGreaterThan(layout.parentRight);
      expect(layout.right).toBeLessThan(layout.worldsLeft);
      expect(layout.top).toBeLessThanOrEqual(16);
      expect(layout.bottom).toBeLessThan(60);
      expect(layout.left).toBeCloseTo(records[0].left, 1);
    }
    await expect(signal).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('#app')).not.toHaveClass(/start-lights-active/);
  }
});


test('world change begins with red, amber and green and preserves played time', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => {
    const records: Array<{ color: string; speed: number; elapsedActiveMs: number; cameraHeight: number; cameraBehindBus: number }> = [];
    Object.assign(window, { __worldLights: records });
    const observer = new MutationObserver(() => {
      const color = document.querySelector<HTMLElement>('.start-lights')?.dataset.light;
      const game = (window as unknown as { __leo?: { state: () => { speed: number; elapsedActiveMs: number; cameraHeight: number; cameraBehindBus: number } } }).__leo;
      if (!color || !game || records.some(record => record.color === color)) return;
      records.push({ color, ...game.state() });
      if (records.length === 3) observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-light'] });
  });
  await startDriving(page, '/?graphics=low');
  await expect.poll(async () => (await state(page)).elapsedActiveMs).toBeGreaterThan(500);
  await page.getByTestId('child-world-trigger').click();
  const before = (await state(page)).elapsedActiveMs;
  await Promise.all([page.waitForEvent('load'), page.getByTestId('child-world-nature').click({ noWaitAfter: true })]);
  const read = () => page.evaluate(() => (window as unknown as { __worldLights: Array<{ color: string; speed: number; elapsedActiveMs: number; cameraHeight: number; cameraBehindBus: number }> }).__worldLights);
  await expect.poll(async () => (await read()).length, { timeout: 30_000 }).toBe(3);
  const records = await read();
  expect(records.map(record => record.color)).toEqual(['red', 'yellow', 'green']);
  expect(records[0].speed).toBe(0);
  expect(records[1].speed).toBe(0);
  for (const record of records.slice(0, 2)) {
    expect(record.cameraHeight).toBeCloseTo(CONFIG.camera.height, 5);
    expect(record.cameraBehindBus).toBeCloseTo(CONFIG.camera.distance, 5);
  }
  expect(records[0].elapsedActiveMs).toBeGreaterThanOrEqual(before);
  expect(records[1].elapsedActiveMs).toBe(records[0].elapsedActiveMs);
  expect((await state(page)).world).toBe('nature');
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(0);
});

test('parent confirmation defaults to No and dismisses without changing settings', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 360, height: 780 });
  await startDriving(page);
  const before = await page.evaluate(() => localStorage.getItem('leo.settings'));
  for (const action of ['no', 'outside', 'escape']) {
    await openParentConfirmation(page);
    const no = page.getByTestId('parent-confirm-no');
    const yes = page.getByTestId('parent-confirm-yes');
    await expect(no).toBeFocused();
    expect((await no.boundingBox())!.width).toBeGreaterThan((await yes.boundingBox())!.width);
    expect((await state(page)).paused).toBe(true);
    if (action === 'no') await no.click();
    else if (action === 'outside') await page.mouse.click(8, 8);
    else await page.keyboard.press('Escape');
    await expect(page.getByTestId('parent-confirmation')).toBeHidden();
    await expect(page.getByTestId('parent-menu')).toBeHidden();
    expect((await state(page)).paused).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('leo.settings'))).toBe(before);
  }
});

test('parent confirmation fits small phones and landscape with the Leo mascot', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await startDriving(page);
  await openParentConfirmation(page);
  const panel = page.getByTestId('parent-confirmation').getByRole('dialog');
  const mascot = panel.locator('.parent-confirm-leo');
  const no = page.getByTestId('parent-confirm-no');
  const yes = page.getByTestId('parent-confirm-yes');
  await expect.poll(() => mascot.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await expect(panel).toHaveCSS('display', 'grid');
    await expect(panel).toHaveCSS('border-top-width', '3px');
    await expect(no).toHaveCSS('font-weight', '900');
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 740 }, { width: 568, height: 320 }, { width: 844, height: 390 }, { width: 740, height: 240 }]) {
      await page.setViewportSize(viewport);
      const bounds = (await panel.boundingBox())!;
      const decline = (await no.boundingBox())!;
      const confirm = (await yes.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
      expect(await panel.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      expect((await mascot.boundingBox())!.width).toBeLessThanOrEqual(158);
      expect(decline.width).toBeGreaterThan(confirm.width);
      expect(decline.height).toBeGreaterThanOrEqual(44);
      expect(confirm.height).toBeGreaterThanOrEqual(44);
      expect(confirm.y + confirm.height).toBeLessThanOrEqual(bounds.y + bounds.height + 1);
    }
  }
  await yes.click();
  await expect(page.getByTestId('parent-menu')).toBeVisible();
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await expect(page.locator('.parent-settings-panel')).toHaveCSS('background-color', 'rgb(255, 242, 206)');
    await expect(page.locator('.parent-settings-panel')).toHaveCSS('border-top-width', '3px');
    await expect(page.getByTestId('resume-button')).toBeInViewport();
  }
  await page.getByTestId('resume-button').click();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
});

test('parent settings stay readable and Resume stays accessible when scrolling', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 740 });
  await startDriving(page);
  await openParentMenu(page);
  const panel = page.locator('.parent-settings-panel');
  const body = page.getByTestId('parent-settings-body');
  const resume = page.getByTestId('resume-button');
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 740 }, { width: 568, height: 320 }, { width: 844, height: 390 }]) {
    await page.setViewportSize(viewport);
    const bounds = (await panel.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.y).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(await body.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await body.locator('select').evaluateAll(els => els.every(el =>
      el.getBoundingClientRect().height >= 44 && el.getBoundingClientRect().width <= el.parentElement!.clientWidth))).toBe(true);
    const before = (await resume.boundingBox())!;
    await body.evaluate(el => { el.scrollTop = el.scrollHeight; });
    expect(await body.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    expect((await resume.boundingBox())!.y).toBeCloseTo(before.y, 0);
    await body.evaluate(el => { el.scrollTop = 0; });
  }
  await page.getByTestId('play-time-select').selectOption('10');
  await page.getByTestId('add-drawing-button').click();
  await expect(panel.getByRole('heading', { name: 'Add Drawing' })).toBeVisible();
  await panel.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(body).toBeVisible();
  await resume.click();
  await expect(page.getByTestId('parent-menu')).toBeHidden();
});

test('fullscreen toggle reflects the browser state, including external exit', async ({ page }) => {
  await startDriving(page);
  await openParentMenu(page);
  test.skip(!(await page.evaluate(() => document.fullscreenEnabled)), 'Fullscreen unavailable in this browser');
  const fullscreen = page.getByTestId('fullscreen-toggle');
  await expect(fullscreen).toHaveText('Off');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  await fullscreen.click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await expect(fullscreen).toHaveText('On');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'true');
  await fullscreen.click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await expect(fullscreen).toHaveText('Off');
  await fullscreen.click();
  await expect(fullscreen).toHaveText('On');
  await page.evaluate(() => document.exitFullscreen());
  await expect(fullscreen).toHaveText('Off');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = () => Promise.reject(new Error('Denied'));
  });
  await fullscreen.click();
  await expect(page.getByTestId('fullscreen-status')).toBeVisible();
  await expect(fullscreen).toHaveText('Off');
  await expect(fullscreen).toHaveAttribute('aria-pressed', 'false');
});

test('reset tilt restores inversion without changing other settings', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('leo.settings', JSON.stringify({ tiltInvert: true, soundOn: false, playTimeMinutes: 15 }));
  });
  await startDriving(page);
  await openParentMenu(page);
  await expect(page.getByTestId('invert-tilt')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('reset-tilt').click();
  await expect(page.getByTestId('invert-tilt')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('Tilt reset to neutral.')).toBeVisible();
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('leo.settings')!));
  expect(settings.tiltInvert).toBe(false);
  expect(settings.soundOn).toBe(false);
  expect(settings.playTimeMinutes).toBe(15);
});

test('authored world assets load by default, with an explicit original-art comparison', async ({page}) => {
  test.setTimeout(120_000);
  const errors = trackErrors(page);
  for (const [path, mode] of [['/?graphics=low', 'sculta'], ['/?graphics=low&assets=legacy', 'legacy']]) {
    await page.goto(path);
    await expect(page.locator('#game-canvas')).toHaveAttribute('data-assets', mode, { timeout: 30000 });
    await startCurrentDrive(page);
    await expect.poll(async () => (await state(page)).progress, { timeout: 30000 }).toBeGreaterThan(1);
  }
  expect(errors).toEqual([]);
});

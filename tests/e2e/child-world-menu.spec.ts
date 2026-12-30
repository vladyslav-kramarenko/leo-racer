import { expect, test } from '@playwright/test';

test('child can choose a world without opening parents or resetting play time', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.addInitScript(() => {
    if (!localStorage.getItem('leo.settings')) {
      localStorage.setItem('leo.settings', JSON.stringify({ worldId: 'construction', worldCatalogVersion: 2, playTimeMinutes: 5, soundOn: false }));
    }
  });
  await page.goto('/');
  const trigger = page.getByTestId('child-world-trigger');
  const picker = page.getByTestId('child-world-menu');
  const state = () => page.evaluate(() => (window as unknown as {
    __leo: { state(): { world: string; paused: boolean; phase: string }; live(): { session: string } };
  }).__leo.state());
  const secondsLeft = () => page.evaluate(() => Number((window as unknown as {
    __leo: { live(): { session: string } };
  }).__leo.live().session.match(/(\d+) s left/)?.[1]));
  await expect(trigger).toBeHidden();
  await page.getByTestId('start-button').click();
  await expect(trigger).toBeVisible();
  await expect(page.locator('.start-lights')).toHaveCount(0, { timeout: 30000 });
  await expect.poll(secondsLeft, { timeout: 30000 }).toBeLessThan(299);
  await trigger.click();
  await expect(picker).toBeVisible();
  await expect(picker.locator('.world-card')).toHaveCount(6);
  await expect(page.getByTestId('parent-menu')).toBeHidden();
  await expect.poll(async () => (await state()).paused).toBe(true);
  const before = await secondsLeft();
  await page.getByTestId('child-world-close').click();
  await expect(picker).toBeHidden();
  await expect.poll(async () => (await state()).paused).toBe(false);
  await trigger.click();
  await Promise.all([
    page.waitForEvent('framenavigated', frame => frame === page.mainFrame()),
    page.getByTestId('child-world-farm').click(),
  ]);
  await page.waitForFunction(() => (window as unknown as {
    __leo?: { state(): { world: string } };
  }).__leo?.state().world === 'farm');
  await expect.poll(async () => (await state()).world).toBe('farm');
  await expect(trigger).toBeVisible();
  await expect(picker).toBeHidden();
  await expect(page.getByTestId('start-screen')).toBeHidden();
  expect(await secondsLeft()).toBeLessThanOrEqual(before);
  await page.evaluate(() => (window as unknown as { __leo: { endSession(): void } }).__leo.endSession());
  await expect(trigger).toBeHidden();
});

test('FPS counter is optional and stays enabled after a world reload', async ({ page }) => {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/');
  const fps = page.getByTestId('fps-overlay');
  await expect(fps).toBeHidden();
  await page.getByTestId('start-button').click();
  const openParents = async () => {
    await page.keyboard.down('Escape');
    await expect(page.getByTestId('parent-menu')).toBeVisible({ timeout: 6000 });
    await page.keyboard.up('Escape');
  };
  await openParents();
  await page.getByTestId('fps-toggle').click();
  await page.getByTestId('resume-button').click();
  await expect(fps).toBeVisible();
  await expect(page.locator('.start-lights')).toHaveCount(0, { timeout: 30000 });
  await expect(fps).toHaveText(/^[1-9][0-9]* FPS$/, { timeout: 30000 });
  await page.getByTestId('child-world-trigger').click();
  await Promise.all([
    page.waitForEvent('framenavigated', frame => frame === page.mainFrame()),
    page.getByTestId('child-world-farm').click(),
  ]);
  await page.waitForFunction(() => (window as unknown as {
    __leo?: { state(): { world: string } };
  }).__leo?.state().world === 'farm');
  await expect(page.getByTestId('child-world-trigger')).toBeVisible();
  await expect(fps).toBeVisible();
  await openParents();
  await expect(page.getByTestId('fps-toggle')).toHaveText('On');
  await page.getByTestId('fps-toggle').click();
  await page.getByTestId('resume-button').click();
  await expect(fps).toBeHidden();
});

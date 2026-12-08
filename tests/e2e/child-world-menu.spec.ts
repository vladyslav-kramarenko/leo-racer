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
  await expect.poll(secondsLeft, { timeout: 15000 }).toBeLessThan(299);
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
  await page.getByTestId('child-world-farm').click();
  await expect.poll(async () => (await state()).world).toBe('farm');
  await expect(trigger).toBeVisible();
  await expect(picker).toBeHidden();
  await expect(page.getByTestId('start-screen')).toBeHidden();
  expect(await secondsLeft()).toBeLessThanOrEqual(before);
  await page.evaluate(() => (window as unknown as { __leo: { endSession(): void } }).__leo.endSession());
  await expect(trigger).toBeHidden();
});

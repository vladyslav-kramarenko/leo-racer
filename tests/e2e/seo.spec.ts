import { expect, test } from '@playwright/test';

test('game and parent guide expose useful HTML without JavaScript', async ({ request }) => {
  const game = await request.get('/');
  expect(game.ok()).toBeTruthy();
  const html = await game.text();
  expect(html).toContain('A free 3D driving game for toddlers ages 2–4');
  expect(html).toContain('href="/for-parents/"');
  expect(html).toContain('application/ld+json');
  expect(html).toContain('content="noindex, nofollow"');
  const guide = await request.get('/for-parents/');
  expect(guide.ok()).toBeTruthy();
  const guideHtml = await guide.text();
  expect(guideHtml).toContain('Can toddlers play with a real steering wheel?');
  expect(guideHtml).toContain('content="noindex, nofollow"');
  expect(guideHtml).toContain('https://leo-racer.kramarenko.info/for-parents/');
  const robots = await request.get('/robots.txt');
  expect(await robots.text()).toContain('Sitemap: https://leo-racer.kramarenko.info/sitemap.xml');
  const sitemap = await request.get('/sitemap.xml');
  expect(await sitemap.text()).toContain('<loc>https://leo-racer.kramarenko.info/for-parents/</loc>');
});

test('parent guide is linked from the rendered welcome screen', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('start-button')).toBeVisible();
  const guide = page.getByRole('link', { name: /For parents: how to play/ });
  await expect(guide).toBeVisible();
  await guide.click();
  await expect(page.getByRole('heading', { name: 'A gentle driving game for toddlers: parent guide' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Play Leo Racer free' })).toBeVisible();
});

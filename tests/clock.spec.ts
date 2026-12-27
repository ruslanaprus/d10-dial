import { expect, test } from '@playwright/test';

test('customization persists and timezone changes all readouts', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Select timezone' }).click();
  await page.getByLabel('Timezone', { exact: true }).selectOption('Asia/Tokyo');
  await page.getByRole('button', { name: 'Use this timezone' }).click();
  await expect(page.getByTestId('conventional-time')).toContainText('21:00:');
  await expect(page.getByTestId('metric-time')).toContainText('75.600');
  await page.getByRole('button', { name: 'Clock settings' }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.getByRole('button', { name: 'Botanical', exact: true }).click();
  await page.getByRole('button', { name: 'Civil day', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'forest');
  await expect(page.getByRole('button', { name: 'Select timezone' })).toContainText('Tokyo');
  await page.getByRole('button', { name: 'Clock settings' }).click();
  await expect(page.getByRole('button', { name: 'Civil day', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('production app reloads and keeps time fully offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  const initial = await page.getByTestId('conventional-time').textContent();
  await expect(page.getByTestId('conventional-time')).not.toHaveText(initial!);
});

test('reduced motion, focus mode and small screens remain usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Clock settings' }).click();
  await expect(page.getByRole('switch', { name: 'Smooth motion' })).toBeDisabled();
  await expect(page.getByRole('switch', { name: 'Smooth motion' })).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: 'Done' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Enter focus mode' }).click();
  await expect(page.getByRole('button', { name: 'Clock settings' })).not.toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Clock settings' })).toBeVisible();
});

test('Escape dismisses the timezone dialog before leaving focus mode', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Enter focus mode' }).click();
  await page.getByRole('button', { name: 'Select timezone' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Exit focus mode' })).toBeVisible();
});

test.describe('clock synchronization', () => {
  test.use({ timezoneId: 'UTC' });

  test('stepped hands and readouts advance at their own boundaries', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2025-12-31T23:59:50Z') });
    await page.clock.pauseAt(new Date('2026-01-01T00:00:00Z'));
    await page.goto('/');
    const hands = page.locator('.hand');
    await expect(hands).toHaveCount(3);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

    await page.clock.runFor(864);
    await expect(page.locator('.decimal-seconds')).toHaveText('01');
    await expect(page.getByTestId('metric-time')).toHaveText('0.000ks');
    await expect(page.getByTestId('conventional-time')).toHaveText('00:00:00');
    const angle = await hands.last().evaluate(element => {
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
    });
    expect(angle).toBeCloseTo(3.6);

    await page.clock.runFor(136);
    await expect(page.getByTestId('metric-time')).toHaveText('0.001ks');
    await expect(page.getByTestId('conventional-time')).toHaveText('00:00:01');
  });

  test('smooth hands follow timezone and day length changes and stop for reduced motion', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-03-08T16:30:00Z'));
    await page.goto('/');
    const dial = page.locator('.decimal-dial');
    const periods = () => dial.evaluate(el =>
      el.getAnimations({ subtree: true }).map(a => a.effect?.getTiming().duration)
    );
    await expect.poll(periods).toEqual([86_400_000, 8_640_000, 86_400]);
    await page.getByRole('button', { name: 'Select timezone' }).click();
    await page.getByLabel('Timezone', { exact: true }).selectOption('America/New_York');
    await page.getByRole('button', { name: 'Use this timezone' }).click();
    await page.getByRole('button', { name: 'Clock settings' }).click();
    await page.getByRole('button', { name: 'Civil day', exact: true }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('#inner')).toHaveCount(0);
    await expect.poll(periods).toEqual([82_800_000, 8_280_000, 82_800]);
    await expect(page.locator('.digital-readout')).toHaveText('5:00:00');
    const hourHand = page.locator('.hand').first();
    await expect.poll(() => hourHand.evaluate(el =>
      new DOMMatrix(getComputedStyle(el).transform).a
    )).toBeCloseTo(-1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(periods).toEqual([]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect.poll(periods).toEqual([82_800_000, 8_280_000, 82_800]);
  });
});

test('a hidden clock stays paused on focus and resynchronizes when visible', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/');
  await page.getByRole('button', { name: 'Select timezone' }).click();
  await page.getByLabel('Timezone', { exact: true }).selectOption('Asia/Tokyo');
  await page.getByRole('button', { name: 'Use this timezone' }).click();
  const time = page.getByTestId('conventional-time');
  await expect(time).toHaveText('21:00:00');
  const setHidden = (hidden: boolean) => page.evaluate(value => {
    Object.defineProperty(document, 'hidden', { configurable: true, value });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

  await setHidden(true);
  const animationCount = () => page.locator('.decimal-dial').evaluate(el =>
    el.getAnimations({ subtree: true }).length
  );
  await expect.poll(animationCount).toBe(0);
  await page.clock.setFixedTime(new Date('2026-01-01T15:00:00Z'));
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(time).toHaveText('21:00:00');
  await setHidden(false);
  await expect(time).toHaveText('00:00:00');
  await expect(page.locator('.date-line')).toContainText('2 January 2026');
  await expect.poll(animationCount).toBe(3);
});

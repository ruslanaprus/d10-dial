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
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.getByRole('button', { name: 'Botanical', exact: true }).click();
  await page.getByRole('button', { name: 'Civil day', exact: true }).click();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-palette', 'forest');
  await expect(page.getByRole('button', { name: 'Civil day', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Select timezone' })).toContainText('Tokyo');
});

test('production app reloads and keeps time fully offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByText('Ready to wander offline')).toBeVisible({ timeout: 20_000 });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Offline. Still on time.')).toBeVisible();
  const initial = await page.getByTestId('conventional-time').textContent();
  await expect(page.getByTestId('conventional-time')).not.toHaveText(initial!);
});

test('reduced motion, focus mode and small screens remain usable', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('switch', { name: 'Smooth motion' })).toBeDisabled();
  await expect(page.getByRole('switch', { name: 'Smooth motion' })).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole('button', { name: 'Enter focus mode' }).click();
  await expect(page.getByRole('heading', { name: 'Make time your own.' })).not.toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Make time your own.' })).toBeVisible();
});

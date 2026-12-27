import { readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

test.use({ timezoneId: 'Europe/London' });

const settingsButton = (page: Page) => page.getByRole('button', { name: 'Clock settings' });
const display = (page: Page, name: string) => page.getByRole('group', { name: 'Clock display' })
  .getByRole('button', { name, exact: true });

test('the installed clock and offline cache stay under the deployment path', async ({ page, context, baseURL }) => {
  await page.goto('./');
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toBe(baseURL);
  await context.setOffline(true);
  await page.reload();
  const { buildDir } = test.info().project.metadata;
  const assets = readdirSync(`${buildDir}/assets`).map(file => 'assets/' + file);
  const result = await page.evaluate(async files => {
    const manifest = await (await fetch('manifest.webmanifest')).json();
    const icons = manifest.icons.map((icon: { src: string }) => icon.src);
    const urls = [...files, ...icons, 'favicon.svg', 'third-party-notices.txt'];
    const checks = await Promise.all(urls.map(async url => {
      const response = await fetch(url).catch(() => null);
      return response?.ok && (await response.blob()).size > 0 ? null : url;
    }));
    return { missing: checks.filter(Boolean), id: manifest.id, start: manifest.start_url, scope: manifest.scope };
  }, assets);
  const path = new URL(scope).pathname;
  expect(result).toEqual({ missing: [], id: path, start: path, scope: path });
});

test('a stale tab changes the display without reverting another tab’s design and time zone', async ({ page, context }) => {
  const stale = await context.newPage();
  // A suspended tab may miss storage notifications until after its first edit.
  await stale.addInitScript(() => window.addEventListener('storage', event => event.stopImmediatePropagation()));
  await Promise.all([page.goto('./'), stale.goto('./')]);
  await page.getByRole('button', { name: 'Paper Dial, choose a design' }).click();
  await page.getByRole('button', { name: 'Terminal', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'London, select timezone' }).click();
  await page.getByLabel('Timezone', { exact: true }).selectOption('Asia/Tokyo');
  await page.getByRole('button', { name: 'Use this timezone' }).click();
  await expect(page.locator('.city')).toHaveText('Tokyo');

  await expect(stale.locator('#design')).toHaveText('Paper Dial');
  await display(stale, 'Digital').click();
  await expect(display(page, 'Digital')).toHaveAttribute('aria-pressed', 'true');
  for (const tab of [page, stale]) {
    await expect(tab.locator('#design')).toHaveText('Terminal');
    await expect(tab.locator('.city')).toHaveAccessibleName('Tokyo, select timezone');
    await tab.reload();
    await expect(tab.locator('.clock-app')).toHaveAttribute('data-layout', 'right');
    await expect(tab.locator('.city')).toHaveText('Tokyo');
    await expect(display(tab, 'Digital')).toHaveAttribute('aria-pressed', 'true');
  }
});

test('two tabs can edit different settings at the same time', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([page.goto('./'), other.goto('./')]);
  await settingsButton(page).click();
  await Promise.all([
    page.getByRole('switch', { name: 'Cat companion' }).click(),
    display(other, 'Digital').click()
  ]);
  await page.getByRole('button', { name: 'Done' }).click();
  for (const tab of [page, other]) {
    await expect(display(tab, 'Digital')).toHaveAttribute('aria-pressed', 'true');
    await expect(tab.locator('.pet')).toHaveCount(0);
  }
  await other.reload();
  await expect(display(other, 'Digital')).toHaveAttribute('aria-pressed', 'true');
  await expect(other.locator('.pet')).toHaveCount(0);
});

test('the F shortcut can be disabled and installation instructions keep keyboard focus', async ({ page }) => {
  await page.addInitScript(() => window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  }));
  await page.goto('./');
  await settingsButton(page).click();
  await page.getByRole('switch', { name: 'Focus shortcut' }).click();
  await expect(page.locator('.app-version')).toContainText(/D10 · \d+\.\d+\.\d+/);
  await page.getByRole('button', { name: 'Install app' }).press('Enter');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Install D10');
  await expect(page.getByRole('button', { name: 'Close dialog' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settingsButton(page)).toBeFocused();
  await page.reload();
  const enter = page.getByRole('button', { name: 'Enter focus mode' });
  await expect(enter).toHaveAttribute('title', 'Focus mode');
  await page.keyboard.press('f');
  await expect(enter).toBeVisible();
  await enter.click();
  await page.keyboard.press('Escape');
  await expect(enter).toBeFocused();
});

test('forced colours keep controls, day progress and split-flap separators distinct', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));
  await page.goto('./');
  await expect(display(page, 'Both')).toHaveCSS('text-decoration-line', 'underline');
  await settingsButton(page).click();
  for (const name of ['Sound ticks', 'Cat companion']) {
    const knob = page.getByRole('switch', { name }).locator('b');
    expect(await knob.evaluate(el => getComputedStyle(el).backgroundColor !==
      getComputedStyle(el, '::after').backgroundColor)).toBe(true);
  }
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('#design').click();
  await page.getByRole('button', { name: 'Hundred Dots', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  const dots = page.locator('#hundred i');
  await expect(dots.last()).toHaveCSS('border-top-style', 'solid');
  expect(await dots.first().evaluate(el => getComputedStyle(el).backgroundColor))
    .not.toBe(await dots.last().evaluate(el => getComputedStyle(el).backgroundColor));
  await page.locator('#design').click();
  await page.getByRole('button', { name: 'Split Flap', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  const colour = await page.locator('.separator').first().evaluate(el => getComputedStyle(el, '::before').backgroundColor);
  expect(colour).not.toBe('rgba(0, 0, 0, 0)');
});

test('a waiting update keeps the preview usable and can be applied later from settings', async ({ page, context }) => {
  // A distinct worker URL makes the production worker wait on the next navigation.
  await page.route('./previous', route => route.fulfill({
    contentType: 'text/html', body: '<link rel="icon" href="data:,"><title>Previous version</title>'
  }));
  await page.goto('./previous');
  await page.unroute('./previous');
  await page.evaluate(async () => {
    localStorage.setItem('d10.settings.v1', JSON.stringify({
      design: '10', layout: 'left', display: 'both', zone: 'Asia/Tokyo'
    }));
    await navigator.serviceWorker.register('./sw.js?previous', { scope: './' });
    await navigator.serviceWorker.ready;
  });
  await page.goto('./');
  const update = page.getByRole('button', { name: 'Update app' });
  await expect(update).toBeVisible();
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await update.click({ trial: true });
    await page.getByRole('button', { name: 'Try hour change' }).click();
    await page.getByRole('button', { name: 'Return to live time' }).click();
  }
  await page.getByRole('button', { name: 'Dismiss update notification' }).click();
  await expect(update).toBeHidden();
  await expect(settingsButton(page)).toBeFocused();
  await settingsButton(page).click();
  await Promise.all([page.waitForEvent('load'), update.click()]);
  await expect(page.locator('#design')).toHaveText('Split Flap');
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/sw\.js$/);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.city')).toHaveText('Tokyo');
  await expect(page.getByRole('button', { name: 'Try hour change' })).toBeVisible();
  await expect(update).toBeHidden();
});

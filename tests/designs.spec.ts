import { expect, test, type Page } from '@playwright/test';

const ids = ['03', '14', '09', '10', '06', '18', '07', '13', '19', '02'];
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function choose(page: Page, id: string) {
  await button(page, 'Choose a design').click();
  await page.locator('.looks button').filter({ hasText: id }).click();
  if (page.viewportSize()!.width >= 1150) await button(page, 'Done').click();
  await expect(page.locator('.clock-app')).toHaveAttribute('data-design', id);
}

test.use({ timezoneId: 'UTC' });

test('all ten designs, including their thumbnails and companions, are available offline', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await button(page, 'Choose a design').click();
  const tiles = page.locator('.looks button');
  await expect(tiles.locator('small')).toHaveText(ids);
  await tiles.locator('img').evaluateAll(images => Promise.all(images.map(img => (img as HTMLImageElement).decode())));

  for (const id of ids) {
    await tiles.filter({ hasText: id }).click();
    const clock = page.locator('.clock-app');
    await expect(clock).toHaveAttribute('data-design', id);
    await expect(clock).toHaveAttribute('data-display', id === '10' ? 'digital' : 'both');
    await expect(page.locator('.pet')).toBeVisible();
    await page.locator('.pet img, .pet image').evaluateAll(elements => Promise.all(elements.map(el => {
      const image = new Image();
      image.src = el.getAttribute('src') ?? el.getAttribute('href')!;
      return image.decode();
    })));
    if (id !== '10') {
      await expect(page.locator('#ticks line')).toHaveCount(100);
      await expect(page.locator('#hours text')).toHaveCount(10);
      await expect(page.locator('#inner text')).toHaveCount(24);
      await expect(page.locator('.hand')).toHaveCount(3);
    }
  }
  await button(page, 'Done').click();
  await page.reload();
  await expect(page.locator('.clock-app')).toHaveAttribute('data-design', '02');
  await expect(page.locator('.pet img')).toBeVisible();
});

test('a design can keep a custom layout, display and cat preference across reloads', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/');
  await button(page, 'Layout').click();
  await button(page, 'Day dots').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Dial', exact: true }).click();
  await page.getByRole('switch', { name: 'Cat companion' }).click();
  await page.getByRole('switch', { name: '24-hour ring' }).click();
  await button(page, 'Done').click();
  await expect(page.locator('#hundred i')).toHaveCount(100);
  await expect(page.locator('#hundred .past')).toHaveCount(50);
  await expect(page.locator('.dots-head')).toContainText('50.0%');
  await button(page, 'Choose a design').click();
  await page.getByRole('switch', { name: 'Keep layout and view' }).click();
  await page.locator('.tile').filter({ hasText: 'Orbit' }).click();
  await button(page, 'Done').click();
  await page.reload();
  const app = page.locator('.clock-app');
  await expect(app).toHaveAttribute('data-design', '06');
  await expect(app).toHaveAttribute('data-layout', 'grid');
  await expect(app).toHaveAttribute('data-display', 'dial');
  await expect(page.locator('.pet, #inner, .digital-readout')).toHaveCount(0);
  await expect(page.locator('.decimal-dial')).toBeVisible();
  await button(page, 'Digital').click();
  await expect(page.locator('.decimal-dial')).toHaveCount(0);
  await expect(page.locator('.digital-readout')).toHaveText('5:00:00');
  await button(page, 'Layout').click();
  await button(page, 'Reset design').click();
  await button(page, 'Done').click();
  await expect(app).toHaveAttribute('data-layout', 'left');
  await expect(app).toHaveAttribute('data-display', 'both');
  await expect(page.locator('.pet')).toBeVisible();
  await expect(page.locator('#inner text')).toHaveCount(24);
});

test('three hands pivot on the dial centre in smooth and stepped modes', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-27T15:04:58.080Z'));
  await page.goto('/');
  const dial = page.locator('.decimal-dial');
  for (const reducedMotion of ['no-preference', 'reduce'] as const) {
    await page.emulateMedia({ reducedMotion });
    await expect.poll(() => dial.evaluate(el => el.getAnimations({ subtree: true }).length))
      .toBe(reducedMotion === 'reduce' ? 0 : 3);
    const distances = await dial.evaluate(el => {
      const centre = (el as SVGSVGElement).getScreenCTM()!;
      return Array.from(el.querySelectorAll<SVGGElement>('.hand'), hand => {
        const pivot = hand.getScreenCTM()!;
        return Math.hypot(pivot.e - centre.e, pivot.f - centre.f);
      });
    });
    expect(distances).toHaveLength(3);
    expect(Math.max(...distances)).toBeLessThan(0.1);
  }
});

test('only changed cards flip, including all five at a decimal hour, while the cat stays put', async ({ page }) => {
  const start = Date.UTC(2026, 0, 1) + 69_998 * 864;
  await page.clock.install({ time: start - 10_000 });
  await page.clock.pauseAt(start);
  await page.goto('/');
  await choose(page, '10');
  const digits = page.locator('.digital-readout');
  await expect(digits).toHaveAccessibleName('Decimal time 6:99:98');
  const cat = page.locator('.napping-tabby');
  const originalPosition = await cat.boundingBox();
  expect(originalPosition?.width).toBeGreaterThan(100);
  // Freeze the CSS motion while checking the individual faces deterministically.
  const pause = await page.addStyleTag({ content: '.turning * { animation-play-state: paused !important; }' });
  await page.clock.runFor(864);
  await expect(digits).toHaveAccessibleName('Decimal time 6:99:99');
  await expect(page.locator('.turning')).toHaveCount(1);
  await expect(page.locator('.fold i')).toHaveText('8');
  await expect(page.locator('.fall i')).toHaveText('9');
  await page.clock.runFor(864);
  await expect(digits).toHaveAccessibleName('Decimal time 7:00:00');
  await expect(page.locator('.turning')).toHaveCount(5);
  await expect(page.locator('.fold i')).toHaveText(['6', '9', '9', '9', '9']);
  await expect(page.locator('.fall i')).toHaveText(['7', '0', '0', '0', '0']);
  expect(await cat.boundingBox()).toEqual(originalPosition);
  await pause.evaluate(el => { el.parentNode?.removeChild(el); });
  await expect(page.locator('.turning')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.runFor(864);
  await expect(digits).toHaveAccessibleName('Decimal time 7:00:01');
  await expect(page.locator('.turning')).toHaveCount(0);
  expect(await cat.boundingBox()).toEqual(originalPosition);
});

test('the split-flap preview ends automatically and restores the selected live time zone', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T11:59:50Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:00Z'));
  await page.goto('/');
  await button(page, 'Select timezone').click();
  await page.getByLabel('Timezone', { exact: true }).selectOption('Asia/Tokyo');
  await button(page, 'Use this timezone').click();
  await choose(page, '10');
  await button(page, 'Try hour change').click();
  const digits = page.locator('.digital-readout');
  await expect(digits).toHaveAccessibleName('Decimal time 6:99:98');
  await page.clock.runFor(1728);
  await expect(digits).toHaveAccessibleName('Decimal time 7:00:00');
  await page.clock.runFor(3456);
  await expect(button(page, 'Try hour change')).toBeVisible();
  await expect(button(page, 'Select timezone')).toContainText('Tokyo');
  await expect(page.getByTestId('conventional-time')).toHaveText('21:00:05');
  await button(page, 'Try hour change').click();
  await button(page, 'Return to live time').click();
  await expect(page.getByTestId('conventional-time')).toHaveText('21:00:05');
  await button(page, 'Try hour change').click();
  await button(page, 'Both').click();
  await expect(button(page, 'Try hour change')).toBeVisible();
  await expect(page.getByTestId('conventional-time')).toHaveText('21:00:05');
});

test('mobile design selection closes the drawer and preserves usable clock controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/');
  for (const id of ids) {
    await choose(page, id);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(button(page, 'Enter focus mode')).toBeInViewport({ ratio: 1 });
    await expect(button(page, 'Select timezone')).toBeInViewport();
    await expect(page.locator('.digital-readout')).toBeInViewport();
    await expect(page.locator('.pet')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  }
  await page.keyboard.press('f');
  await expect(button(page, 'Exit focus mode')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(button(page, 'Enter focus mode')).toBeFocused();
});

test('arrangement labels follow the stacking direction when the screen rotates', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await button(page, 'Layout').click();
  await button(page, 'Clock below').click();
  await button(page, 'Done').click();
  const positions = () => page.evaluate(() => {
    const primary = document.querySelector('.primary-side')!.getBoundingClientRect();
    const details = document.querySelector('.details')!.getBoundingClientRect();
    return { below: primary.top >= details.bottom, right: primary.left >= details.right };
  });
  expect(await positions()).toEqual({ below: true, right: false });
  await page.setViewportSize({ width: 844, height: 390 });
  expect(await positions()).toEqual({ below: false, right: true });
  await button(page, 'Layout').click();
  await expect(button(page, 'Clock right')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(button(page, 'Layout')).toBeFocused();
  await expect(button(page, 'Choose a design')).toHaveAccessibleDescription('Paper Dial');
});

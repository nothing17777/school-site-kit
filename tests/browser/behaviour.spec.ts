import { expect, test } from '@playwright/test';
import { open, PHONE } from './fixtures.ts';

const moments = [
  ['a normal day', '2027-01-12T10:05:00-08:00', 'Regular day', 'Now: Recess', '15:00'],
  ['an early release day', '2027-01-13T11:00:00-08:00', 'Early release', 'Now: Lunch', '15:00'],
  ['before school', '2027-01-12T08:00:00-08:00', 'Regular day', 'Next: Morning circle', '15:00'],
  ['winter break', '2026-12-22T10:00:00-08:00', '', 'No school today: Winter break. Next school day: Tuesday, January 5.', null],
  ['a weekend', '2027-01-09T10:00:00-08:00', '', 'No school today: it is the weekend. Next school day: Monday, January 11.', null],
  ['after the last day', '2027-06-10T10:00:00-07:00', '', 'The school year has ended. Have a good summer.', null],
] as const;

// The device is set to Tokyo to prove that only the school's clock matters.
test.describe('bell schedule', () => {
  test.use({ timezoneId: 'Asia/Tokyo' });
  for (const [name, when, day, status, left] of moments) {
    test(name, async ({ page }) => {
      await open(page, 'today.html', when);
      await expect(page.locator('#day-name')).toHaveText(day);
      await expect(page.locator('#status')).toHaveText(status);
      if (left) await expect(page.locator('#timer-value')).toHaveText(left);
      else await expect(page.locator('#timer')).toBeHidden();
    });
  }
});

test('the emergency banner is shown and repeated as an alert', async ({ page }) => {
  await page.goto('es/index.html');
  await expect(page.getByRole('region', { name: 'Aviso importante' })).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Mañanas con hielo');
});

test('switching language keeps the same page', async ({ page }) => {
  await page.goto('documents/family-handbook.html');
  await page.click('.lang');
  await expect(page).toHaveURL(/es\/documents\/family-handbook\.html$/);
  await expect(page.locator('h1')).toHaveText('Manual para familias');
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: PHONE });

  test('menu, calendar, lunch, staff and bell schedules are all there', async ({ page }) => {
    await page.goto('calendar.html');
    await expect(page.locator('#nav a')).toHaveCount(9);
    await expect(page.locator('#nav a').first()).toBeVisible();
    await expect(page.locator('.month:visible')).toHaveCount(11);
    await expect(page.locator('#view-list')).toBeVisible();
    await expect(page.locator('.js-only:visible')).toHaveCount(0);
    await page.goto('lunch.html');
    await expect(page.locator('table.menu').first()).toBeVisible();
    await page.goto('staff.html');
    await expect(page.locator('.people > li:visible')).toHaveCount(11);
    await page.goto('today.html');
    await expect(page.locator('table[data-schedule]')).toHaveCount(3);
  });
});

test('no page scrolls sideways on a 320 pixel screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  for (const path of ['index', 'calendar', 'today', 'lunch', 'staff', 'contact', 'search']) {
    for (const lang of ['', 'es/']) {
      await open(page, `${lang}${path}.html`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${lang}${path}`).toBeLessThanOrEqual(320);
    }
  }
});

test('nothing is requested from another server', async ({ page }) => {
  const outside: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4199/school-site-kit/')) outside.push(request.url());
  });
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  for (const path of ['index', 'calendar', 'today', 'lunch', 'staff', 'search', 'news', 'documents']) {
    await page.goto(`${path}.html`);
  }
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('after one visit, other pages and search work without a connection', async ({ page, context }) => {
    await page.goto('index.html');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.goto('es/lunch.html');
    await expect(page.locator('h1')).toHaveText('Almuerzo');
    await page.goto('search.html');
    await page.fill('#q', 'nurse');
    await expect(page.locator('#results')).toContainText('Hollis Umberfield');
  });
});

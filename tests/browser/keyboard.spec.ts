// The main tasks, done with the keyboard only.
import { expect, test, type Page } from '@playwright/test';
import { open, PHONE } from './fixtures.ts';

async function tabTo(page: Page, selector: string) {
  for (let i = 0; i < 60; i++) {
    if (await page.evaluate((s) => document.activeElement?.matches(s), selector)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached ${selector}`);
}

test('the skip link comes first and moves to the content', async ({ page }) => {
  await open(page, 'index.html');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await expect(page.locator('.skip')).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('every stop on the home page shows a focus outline', async ({ page }) => {
  await open(page, 'index.html');
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const style = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement!);
      return `${s.outlineStyle} ${s.outlineWidth}`;
    });
    expect(style).toBe('solid 3px');
  }
});

test('the phone menu opens, is reachable and closes with Escape', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await open(page, 'index.html');
  const button = page.locator('.menu-button');
  await expect(page.locator('#nav')).toBeHidden();
  await tabTo(page, '.menu-button');
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await expect(page.locator('#nav a').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#nav')).toBeHidden();
  await expect(button).toBeFocused();
});

test('calendar: change month and view', async ({ page }) => {
  await open(page, 'calendar.html');
  await expect(page.locator('.month:visible h2')).toHaveText('January 2027');
  await tabTo(page, '#next');
  await page.keyboard.press('Enter');
  await expect(page.locator('.month:visible h2')).toHaveText('February 2027');
  await expect(page.locator('#cal-status')).toHaveText('February 2027');
  for (let i = 0; i < 8; i++) await page.keyboard.press('Enter');
  await expect(page.locator('.month:visible h2')).toHaveText('June 2027');
  // Focus must not be lost when there is nowhere further to go.
  await expect(page.locator('#next')).toBeFocused();
  await expect(page.locator('#next')).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await expect(page.locator('#view-list')).toBeVisible();
  await expect(page.locator('#view-month')).toBeHidden();
});

test('search: type, read the count, open a result', async ({ page }) => {
  await open(page, 'search.html');
  await tabTo(page, '#q');
  await page.keyboard.type('garden helpers');
  await expect(page.locator('#search-count')).toHaveText('Results: 2');
  await page.keyboard.press('Enter'); // must not reload the page
  await tabTo(page, '#results a');
  await page.keyboard.press('Enter');
  await expect(page.locator('h1')).toHaveText('The garden needs helpers');
});

test('staff filter by department and name, ignoring accents', async ({ page }) => {
  await open(page, 'es/staff.html');
  await tabTo(page, '#staff-query');
  await page.keyboard.type('direccion');
  await expect(page.locator('.people > li:visible')).toHaveCount(1);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Backspace');
  await page.locator('#staff-dept').selectOption('health');
  await expect(page.locator('#staff-count')).toHaveText('Personas mostradas: 1');
});

test('the countdown can be paused', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-12T10:05:00-08:00') });
  await page.goto('today.html');
  const value = page.locator('#timer-value');
  await expect(value).toHaveText(/^1[45]:\d\d$/);
  await tabTo(page, '#pause');
  await page.keyboard.press('Enter');
  const frozen = await value.textContent();
  await page.clock.runFor(5000);
  await expect(value).toHaveText(frozen!);
  await page.keyboard.press('Enter');
  await page.clock.runFor(2000);
  await expect(value).not.toHaveText(frozen!);
});

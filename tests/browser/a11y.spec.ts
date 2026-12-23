// Automated accessibility rules on every page, both languages, both themes, two sizes.
// Passing these does not show that the site is accessible: tools only catch some kinds of problem.
import { readdirSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loadSite } from '../../src/content.ts';
import { pagesFor } from '../../src/pages.ts';
import { DESKTOP, open, PHONE } from './fixtures.ts';

const PAGES = pagesFor(loadSite('content')).map((p) => p.path);

async function check(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const found = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
  expect(found).toEqual([]);
}

for (const [size, viewport] of Object.entries({ phone: PHONE, desktop: DESKTOP })) {
  for (const theme of ['', 'high/']) {
    for (const lang of ['', 'es/']) {
      for (const path of PAGES) {
        test(`${size} ${theme}${lang}${path}`, async ({ page }) => {
          await page.setViewportSize(viewport);
          await open(page, `${theme}${lang}${path}`);
          await check(page);
        });
      }
    }
  }
}

// Things that only appear after someone does something.
for (const lang of ['', 'es/']) {
  test(`${lang}opened menu, list view, search results and empty filter`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await open(page, `${lang}calendar.html`);
    await page.click('.menu-button');
    await page.click('[data-view="list"]');
    await check(page);
    await open(page, `${lang}search.html`);
    await page.fill('#q', 'lib');
    await expect(page.locator('#results li').first()).toBeVisible();
    await check(page);
    await open(page, `${lang}staff.html`);
    await page.fill('#staff-query', 'zzz');
    await check(page);
  });
}

// Takes a picture of every page, at phone and desktop size, in both themes, into .shots/.
// Also saves the few pictures used by the README into screenshots/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { build } from '../src/build.ts';
import { serve } from './serve.ts';

const DATE = '2027-01-12';
const SIZES = { phone: { width: 375, height: 740 }, desktop: { width: 1280, height: 800 } };
const PAGES = ['index', 'news', 'news/2026-12-15-winter-break', 'calendar', 'today', 'lunch', 'staff', 'documents', 'documents/family-handbook', 'contact', 'search'];

mkdirSync('screenshots', { recursive: true });
const server = serve('.shots/site', 4180);
const browser = await chromium.launch();
for (const theme of ['elementary', 'high']) {
  build({ content: 'content', out: '.shots/site', theme, date: DATE });
  for (const [size, viewport] of Object.entries(SIZES)) {
    const context = await browser.newContext({ viewport, serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date(`${DATE}T10:05:00-08:00`));
    const shots: string[] = [];
    for (const name of [...PAGES, 'es/index', 'es/calendar']) {
      await page.goto(`http://127.0.0.1:4180/${name}.html`);
      if (name === 'search') {
        await page.fill('#q', 'library');
        await page.waitForSelector('#results li');
      }
      const file = `.shots/${theme}-${size}-${name.replaceAll('/', '_')}.png`;
      await page.screenshot({ path: file, fullPage: true });
      shots.push(file.slice('.shots/'.length));
    }
    // A contact sheet makes it quick to look over every page at once.
    writeFileSync('.shots/sheet.html', `<body style="margin:0;background:#777;display:flex;flex-wrap:wrap;gap:8px;align-items:flex-start">${shots.map((s) => `<img src="${s}" style="width:${size === 'phone' ? 250 : 520}px">`).join('')}`);
    const sheet = await browser.newPage({ viewport: { width: size === 'phone' ? 1810 : 1584, height: 800 } });
    await sheet.goto(`file://${process.cwd()}/.shots/sheet.html`);
    await sheet.screenshot({ path: `.shots/sheet-${theme}-${size}.png`, fullPage: true });
    await sheet.close();
    for (const [shot, path] of [['elementary-desktop', 'index'], ['elementary-phone', 'today'], ['high-desktop', 'calendar']]) {
      if (shot !== `${theme}-${size}`) continue;
      await page.goto(`http://127.0.0.1:4180/${path}.html`);
      await page.screenshot({ path: `screenshots/${shot}-${path}.png` });
    }
    await context.close();
  }
}
await browser.close();
server.close();
console.log('Pictures are in .shots/ and screenshots/.');

// Runs on every page: phone menu, emergency banner, print buttons, past items and offline support.
import { clockIn } from '../time.ts';

const button = document.querySelector<HTMLButtonElement>('.menu-button')!;
const nav = document.querySelector<HTMLElement>('#nav')!;

function setMenu(open: boolean) {
  button.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
button.addEventListener('click', () => setMenu(button.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    button.focus();
  }
});

// Screen readers announce changes, not text that was there on arrival, so put it in again.
const banner = document.querySelector('#banner p');
if (banner) {
  const live = document.createElement('p');
  live.className = 'sr';
  live.setAttribute('role', 'alert');
  document.body.append(live);
  setTimeout(() => (live.textContent = banner.textContent), 500);
}

for (const print of document.querySelectorAll('[data-print]')) print.addEventListener('click', () => window.print());

// The pages were built on an earlier day, so drop anything that has since finished.
const timezone = document.querySelector('#data')
  ? JSON.parse(document.querySelector('#data')!.textContent!).calendar?.timezone
  : undefined;
if (timezone) {
  const today = clockIn(new Date(), timezone).date;
  for (const item of document.querySelectorAll<HTMLElement>('.hero ~ .columns [data-until]')) {
    if (item.dataset.until! < today) item.remove();
  }
  for (const box of document.querySelectorAll<HTMLElement>('[data-limit]')) {
    box.querySelectorAll('li').forEach((li, i) => (li.hidden = i >= Number(box.dataset.limit)));
  }
}

if ('serviceWorker' in navigator) {
  const root = document.documentElement.dataset.root || './';
  navigator.serviceWorker.register(`${root}sw.js`);
}

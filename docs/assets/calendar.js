// Turns the long list of months into one month at a time, with a switch to the list view.
import { clockIn } from './time.js';

const data                       = JSON.parse(document.querySelector('#data') .textContent );
const months = [...document.querySelectorAll             ('.month')];
const views = [...document.querySelectorAll                   ('[data-view]')];
const prev = document.querySelector                   ('#prev') ;
const next = document.querySelector                   ('#next') ;

const today = clockIn(new Date(), data.timezone).date;
// The first month that has not finished; after the school year, the last one.
let current = months.findIndex((m) => m.dataset.month  >= today.slice(0, 7));
if (current < 0) current = months.length - 1;
document.querySelector(`[data-date="${today}"]`)?.setAttribute('aria-current', 'date');

function showMonth(index        , announce         ) {
  current = index;
  months.forEach((month, i) => (month.hidden = i !== current));
  // aria-disabled keeps keyboard focus on the button; "disabled" would throw it away.
  prev.setAttribute('aria-disabled', String(current === 0));
  next.setAttribute('aria-disabled', String(current === months.length - 1));
  if (announce) document.querySelector('#cal-status') .textContent = months[current].querySelector('h2') .textContent;
}

function showView(name        ) {
  for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.view === name));
  document.querySelector             ('#view-month') .hidden = name !== 'month';
  document.querySelector             ('#view-list') .hidden = name !== 'list';
  document.querySelector             ('.stepper') .hidden = name !== 'month';
}

for (const button of views) button.addEventListener('click', () => showView(button.dataset.view ));
prev.addEventListener('click', () => current > 0 && showMonth(current - 1, true));
next.addEventListener('click', () => current < months.length - 1 && showMonth(current + 1, true));
showMonth(current, false);
showView('month');

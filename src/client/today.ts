// The live "what is happening now" text on the home and bell schedule pages.
import { clockIn, duration, formatDate, nextSchoolDay, planFor, statusAt, type Calendar } from '../time.ts';
import type { Strings } from '../strings.ts';

const data: { lang: string; t: Strings; calendar: Calendar } = JSON.parse(document.querySelector('#data')!.textContent!);
const { lang, t, calendar } = data;
const byId = (id: string) => document.getElementById(id);

// Only write when the text differs, so screen readers hear each change once.
function set(id: string, text: string) {
  const node = byId(id);
  if (node && node.textContent !== text) node.textContent = text;
}

function update() {
  const clock = clockIn(new Date(), calendar.timezone);
  const plan = planFor(clock.date, calendar);
  const status = statusAt(clock, calendar);
  let message = '';
  if (status.state === 'off') {
    const { why, name } = status.plan;
    message = why === 'closed' ? `${t.closed} ${name![lang]}.`
      : why === 'weekend' ? t.weekend : why === 'before-year' ? t.beforeYear : t.afterYear;
  } else if (status.state === 'during') message = `${t.now}: ${status.period.name[lang]}`;
  else if (status.state === 'done') message = t.dayDone;
  else message = `${t.nextUp}: ${status.next.name[lang]}`;

  if (status.state === 'off' || status.state === 'done') {
    const next = nextSchoolDay(clock.date, calendar);
    if (next) message += ` ${t.nextDay} ${formatDate(next, lang, { weekday: 'long', month: 'long', day: 'numeric' })}.`;
  }
  const dayName = plan.school ? plan.schedule.name[lang] : '';
  set('day-name', dayName);
  set('status', message);
  const line = byId('today-line');
  if (line) {
    set('today-line', dayName ? `${dayName}. ${message}` : message);
    line.hidden = false;
  }

  const timer = byId('timer');
  if (timer) {
    const counting = 'secondsLeft' in status;
    timer.hidden = byId('pause')!.hidden = !counting;
    if (counting) {
      set('timer-label', status.state === 'during' ? t.timeLeft : t.untilStart);
      set('timer-value', duration(status.secondsLeft));
    }
  }
}

// WCAG 2.2.2: text that keeps changing by itself must be stoppable.
let paused = false;
byId('pause')?.addEventListener('click', (event) => {
  paused = !paused;
  const button = event.currentTarget as HTMLButtonElement;
  button.setAttribute('aria-pressed', String(paused));
  button.textContent = paused ? t.resume : t.pause;
  update();
});

update();
setInterval(() => paused || update(), 1000);

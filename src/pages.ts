// One function per page. All of them return the content of <main>; layout() adds the rest.
import { hillside, logo } from './art.ts';
import { ALLERGENS, DEPARTMENTS, type Event, type News, type Site } from './content.ts';
import { html, raw, type Html } from './html.ts';
import { strings, type Strings } from './strings.ts';
import { addDays, formatDate, formatTime, weekdayOf } from './time.ts';

export type Context = {
  site: Site;
  lang: string;
  t: Strings;
  today: string;
  root: string; // from this page to the top of the site, for shared assets
  base: string; // from this page to the top of this language
};

export type Page = { path: string; title: string; section: string; script?: string; body: (c: Context) => Html; data?: (c: Context) => unknown };

const NAV = ['home', 'news', 'calendar', 'today', 'lunch', 'staff', 'documents', 'contact', 'search'] as const;
const href = (c: Context, name: string) => `${c.base}${name === 'home' ? 'index' : name}.html`;

const fullDate = (c: Context, date: string) => formatDate(date, c.lang, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const shortDate = (c: Context, date: string) => formatDate(date, c.lang, { weekday: 'short', month: 'short', day: 'numeric' });
const time = (c: Context, date: string) => html`<time datetime="${date}">${fullDate(c, date)}</time>`;

function eventTime(c: Context, e: Event): string {
  if (e.start === undefined) return c.t.allDay;
  const start = formatTime(e.start, c.lang);
  return e.finish === undefined ? start : `${start} – ${formatTime(e.finish, c.lang)}`;
}

function eventList(c: Context, events: Event[], headingLevel = 3): Html {
  const H = raw(`h${headingLevel}`);
  return html`<ul class="events">${events.map((e) => html`<li data-until="${e.end}">
    <p class="when"><time datetime="${e.date}">${shortDate(c, e.date)}</time>${e.end !== e.date && html` – <time datetime="${e.end}">${shortDate(c, e.end)}</time>`}</p>
    <div><${H}>${e.title[c.lang]}</${H}>
    <p>${e.noSchool ? html`<strong class="tag tag-closed">${c.t.noSchool}</strong> ` : eventTime(c, e)}${e.place && html` · ${e.place[c.lang]}`}</p></div></li>`)}</ul>`;
}

const newsList = (c: Context, posts: News[], level: number) => {
  const H = raw(`h${level}`);
  return html`<ul class="cards">${posts.map((n) => html`<li class="card">
    <${H}><a href="${c.base}news/${n.slug}.html">${n.title[c.lang]}</a></${H}>
    <p class="meta">${time(c, n.date)}</p><p>${n.summary[c.lang]}</p></li>`)}</ul>`;
};

const home = (c: Context) => {
  const { site, t, lang } = c;
  const coming = site.events.filter((e) => e.end >= c.today);
  return html`<div class="hero">
    <div><h1><span class="eyebrow">${t.welcome}</span> ${site.school.name}</h1>
    <p class="lead">${site.school.tagline[lang]}</p></div>
    ${hillside}
  </div>
  <section class="card today-card" aria-labelledby="h-today">
    <h2 id="h-today">${t.todayAt}</h2>
    <p id="today-line" hidden></p>
    <p><a href="${href(c, 'today')}">${t.seeBells}</a></p>
  </section>
  <div class="columns">
    <section aria-labelledby="h-coming"><h2 id="h-coming">${t.upcoming}</h2>
      ${coming.length ? html`<div data-limit="4">${eventList(c, coming.slice(0, 12))}</div>` : html`<p>${t.nothingPlanned}</p>`}
      <p><a href="${href(c, 'calendar')}">${t.allEvents}</a></p></section>
    <section aria-labelledby="h-news"><h2 id="h-news">${t.latestNews}</h2>
      ${newsList(c, site.news.slice(0, 2), 3)}
      <p><a href="${href(c, 'news')}">${t.allNews}</a></p></section>
  </div>
  <section aria-labelledby="h-quick"><h2 id="h-quick">${t.quick}</h2>
    <ul class="quick">${(['lunch', 'staff', 'documents', 'contact'] as const).map((k) => html`<li><a href="${href(c, k)}">${t[k]}</a></li>`)}</ul></section>`;
};

function monthsOfYear(first: string, last: string): string[] {
  const months: string[] = [];
  for (let m = first.slice(0, 7); m <= last.slice(0, 7); m = addDays(`${m}-28`, 7).slice(0, 7)) months.push(m);
  return months;
}

function monthTable(c: Context, month: string): Html {
  const first = `${month}-01`;
  const title = formatDate(first, c.lang, { month: 'long', year: 'numeric' });
  const days: (string | null)[] = Array(weekdayOf(first)).fill(null);
  for (let d = first; d.startsWith(month); d = addDays(d, 1)) days.push(d);
  while (days.length % 7) days.push(null);
  const inMonth = c.site.events.filter((e) => e.date.slice(0, 7) <= month && e.end.slice(0, 7) >= month);
  const cell = (date: string | null) => {
    if (!date) return html`<td class="blank"></td>`;
    const events = inMonth.filter((e) => e.date <= date && e.end >= date);
    return html`<td data-date="${date}" class="${events.some((e) => e.noSchool) ? 'closed' : ''}">
      <span class="num">${Number(date.slice(8))}</span>${events.map((e) => html`<span class="ev">${e.title[c.lang]}${e.noSchool && html` <span class="sr">(${c.t.noSchool})</span>`}</span>`)}</td>`;
  };
  const weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  // 2026-11-01 is a Sunday, which makes it a handy source of weekday names.
  const names = Array.from({ length: 7 }, (_, i) => addDays('2026-11-01', i));
  return html`<section class="month" data-month="${month}" aria-labelledby="m-${month}">
    <h2 id="m-${month}">${title}</h2>
    <table class="grid" aria-labelledby="m-${month}"><thead><tr>${names.map((d) => html`<th scope="col"><abbr title="${formatDate(d, c.lang, { weekday: 'long' })}">${formatDate(d, c.lang, { weekday: 'short' })}</abbr></th>`)}</tr></thead>
    <tbody>${weeks.map((w) => html`<tr>${w.map(cell)}</tr>`)}</tbody></table>
    <div class="month-agenda">${inMonth.length ? eventList(c, inMonth) : html`<p>${c.t.nothingPlanned}</p>`}</div>
  </section>`;
}

const calendar = (c: Context) => html`<h1>${c.t.calendar}</h1>
  <div class="toolbar js-only">
    <div role="group" aria-label="${c.t.view}" class="toggle">
      <button type="button" data-view="month" aria-pressed="true">${c.t.month}</button>
      <button type="button" data-view="list" aria-pressed="false">${c.t.list}</button>
    </div>
    <div class="stepper"><button type="button" id="prev">${c.t.prev}</button><button type="button" id="next">${c.t.next}</button></div>
    <button type="button" data-print>${c.t.print}</button>
  </div>
  <p id="cal-status" class="sr" role="status"></p>
  <div id="view-month">${monthsOfYear(c.site.calendar.firstDay, c.site.calendar.lastDay).map((m) => monthTable(c, m))}</div>
  <section id="view-list" aria-labelledby="h-list"><h2 id="h-list">${c.t.list}</h2>
    ${eventList(c, c.site.events.filter((e) => e.end >= c.today))}</section>
  <section class="card no-print" aria-labelledby="h-sub"><h2 id="h-sub">${c.t.subscribe}</h2>
    <p>${c.t.subscribeHelp} <a href="${c.base}calendar.ics">${c.t.calendarFile}</a></p></section>`;

const today = (c: Context) => {
  const { t, lang } = c;
  const cal = c.site.calendar;
  const special = Object.entries(cal.special).sort().filter(([date]) => date >= c.today);
  return html`<h1>${t.today}</h1>
  <noscript><p>${t.needsJs}</p></noscript>
  <section class="card countdown js-only" aria-labelledby="h-now">
    <h2 id="h-now">${t.todayAt}</h2>
    <p id="day-name" class="meta"></p>
    <p id="status" class="status" role="status"></p>
    <p class="timer" id="timer" hidden><span id="timer-label"></span> <strong id="timer-value" role="timer"></strong></p>
    <button type="button" id="pause" aria-pressed="false" hidden>${t.pause}</button>
  </section>
  <p class="meta">${t.zoneNote} (${cal.timezone.replaceAll('_', ' ')}).</p>
  <h2>${t.schedules}</h2>
  <div class="cards">${Object.entries(cal.schedules).map(([id, s]) => html`<table class="card" data-schedule="${id}">
    <caption>${s.name[lang]}</caption>
    <thead><tr><th scope="col">${t.period}</th><th scope="col">${t.starts}</th><th scope="col">${t.ends}</th></tr></thead>
    <tbody>${s.periods.map((p) => html`<tr><th scope="row">${p.name[lang]}</th><td>${formatTime(p.start, lang)}</td><td>${formatTime(p.end, lang)}</td></tr>`)}</tbody></table>`)}</div>
  ${special.length > 0 && html`<h2>${t.specialDays}</h2>
  <table><thead><tr><th scope="col">${t.date}</th><th scope="col">${t.schedule}</th></tr></thead>
  <tbody>${special.map(([date, id]) => html`<tr><th scope="row">${time(c, date)}</th><td>${cal.schedules[id].name[lang]}</td></tr>`)}</tbody></table>`}`;
};

const monday = (date: string) => addDays(date, -((weekdayOf(date) + 6) % 7));

const lunch = (c: Context) => {
  const { t, lang } = c;
  const weeks = [...new Set(c.site.lunch.map((l) => monday(l.date)))];
  const current = weeks.filter((w) => addDays(w, 4) >= c.today);
  // Never show an empty page: fall back to the last menu that was published.
  const shown = current.length ? current : weeks.slice(-1);
  return html`<h1>${t.lunch}</h1>
  <p class="notice">${t.allergyNote}</p>
  <p class="js-only no-print"><button type="button" data-print>${t.print}</button></p>
  ${shown.map((week) => {
    const rows = c.site.lunch.filter((l) => monday(l.date) === week);
    const dates = [...new Set(rows.map((r) => r.date))];
    return html`<table class="menu">
    <caption>${t.week} ${formatDate(week, lang, { month: 'long', day: 'numeric' })}</caption>
    <thead><tr><th scope="col">${t.day}</th><th scope="col">${t.menuItem}</th></tr></thead>
    <tbody>${dates.map((date) => html`<tr><th scope="row"><time datetime="${date}">${shortDate(c, date)}</time></th><td><ul>${rows.filter((r) => r.date === date).map((r) => html`<li>
      <span class="dish">${r.item[lang]}</span>
      ${r.vegetarian && html`<span class="tag tag-veg">${t.vegetarian}</span>`}
      <span class="allergens">${r.allergens.length
        ? html`${t.contains}: ${ALLERGENS.filter((a) => r.allergens.includes(a)).map((a) => html`<span class="tag">${t[a as keyof Strings]}</span> `)}`
        : t.noAllergens}</span></li>`)}</ul></td></tr>`)}</tbody></table>`;
  })}`;
};

const staff = (c: Context) => {
  const { t, lang } = c;
  return html`<h1>${t.staff}</h1>
  <form class="filters js-only" role="search" aria-label="${t.find}">
    <label>${t.find} <input type="search" id="staff-query" autocomplete="off"></label>
    <label>${t.department} <select id="staff-dept"><option value="">${t.allDepartments}</option>${DEPARTMENTS.map((d) => html`<option value="${d}">${t[d as keyof Strings]}</option>`)}</select></label>
  </form>
  <p id="staff-count" role="status" class="meta"></p>
  <ul class="cards people">${c.site.staff.map((p) => html`<li class="card" data-dept="${p.department}" data-text="${p.name} ${p.role[lang]}">
    <h2>${p.name}</h2><p>${p.role[lang]}</p><p class="meta">${t[p.department as keyof Strings]}</p>
    <p><a href="mailto:${p.email}">${p.email}</a>${p.phone && html`<br><a href="tel:${p.phone}">${p.phone}</a>`}</p></li>`)}</ul>`;
};

const documents = (c: Context) => html`<h1>${c.t.documents}</h1>
  <ul class="cards">${c.site.documents.map((d) => {
    const file = d.file[c.lang];
    const url = file.endsWith('.md') ? `${c.base}documents/${d.slug}.html` : `${c.root}files/${file}`;
    return html`<li class="card"><h2><a href="${url}">${d.title[c.lang]}</a></h2><p>${d.about[c.lang]}</p></li>`;
  })}</ul>`;

const contact = (c: Context) => {
  const { school } = c.site;
  return html`<h1>${c.t.contact}</h1>
  <dl class="card">
    <dt>${c.t.phone}</dt><dd><a href="tel:${school.phone}">${school.phone}</a></dd>
    <dt>${c.t.email}</dt><dd><a href="mailto:${school.email}">${school.email}</a></dd>
    <dt>${c.t.address}</dt><dd>${school.address}</dd>
    <dt>${c.t.hours}</dt><dd>${school.hours[c.lang]}</dd>
  </dl>`;
};

const searchPage = (c: Context) => html`<h1>${c.t.search}</h1>
  <noscript><p>${c.t.searchNeedsJs}</p></noscript>
  <form class="filters js-only" role="search" id="search-form">
    <label>${c.t.searchLabel} <input type="search" id="q" autocomplete="off"></label>
  </form>
  <p id="search-count" role="status" class="meta"></p>
  <ul id="results" class="results"></ul>`;

export function pagesFor(site: Site): Page[] {
  const pick = (value: { [lang: string]: string }, lang: string) => value[lang];
  const todayData = (c: Context) => ({ calendar: c.site.calendar });
  const main: [typeof NAV[number], Page['body'], string?, Page['data']?][] = [
    ['home', home, 'today', todayData], ['news', (c) => html`<h1>${c.t.news}</h1>${newsList(c, c.site.news, 2)}`],
    ['calendar', calendar, 'calendar', (c) => ({ timezone: c.site.calendar.timezone })],
    ['today', today, 'today', todayData], ['lunch', lunch], ['staff', staff, 'staff'],
    ['documents', documents], ['contact', contact], ['search', searchPage, 'find'],
  ];
  const pages: Page[] = main.map(([name, body, script, data]) => ({
    path: `${name === 'home' ? 'index' : name}.html`, title: '', section: name, script, body, data,
  }));
  for (const post of site.news) {
    pages.push({
      path: `news/${post.slug}.html`, title: pick(post.title, 'en'), section: 'news',
      body: (c) => html`<article><h1>${post.title[c.lang]}</h1><p class="meta">${time(c, post.date)}</p>${raw(post.body[c.lang])}</article>`,
    });
  }
  for (const doc of site.documents) {
    if (!doc.file.en.endsWith('.md')) continue;
    pages.push({
      path: `documents/${doc.slug}.html`, title: doc.title.en, section: 'documents',
      body: (c) => html`<article><h1>${doc.title[c.lang]}</h1>${raw(site.pages[doc.file[c.lang]])}</article>`,
    });
  }
  return pages;
}

export function layout(page: Page, site: Site, lang: string, today: string): string {
  const depth = page.path.split('/').length - 1;
  const base = '../'.repeat(depth);
  const root = lang === 'en' ? base : `../${base}`;
  const c: Context = { site, lang, today, base, root, t: strings[lang] };
  const body = page.body(c);
  // The heading is the page's title in the right language.
  const heading = /<article><h1>(.*?)<\/h1>/.exec(body.value)?.[1];
  const title = page.section === 'home' ? site.school.name : `${heading ?? c.t[page.section as keyof Strings]} – ${site.school.name}`;
  // Every page script needs the words and language, even if it needs nothing else.
  const data = page.script ? { lang, t: c.t, ...(page.data?.(c) as object) } : undefined;
  const other = lang === 'en' ? 'es' : 'en';
  const otherUrl = `${root}${other === 'en' ? '' : `${other}/`}${page.path}`;
  const { banner } = site;
  return `<!doctype html>\n${html`<html lang="${lang}" data-root="${root}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'none'; form-action 'self'">
<title>${raw(title)}</title>
<link rel="stylesheet" href="${root}assets/style.css">
<link rel="icon" href="${root}assets/icon.svg" type="image/svg+xml">
<script src="${root}assets/flag.js"></script>
<script type="module" src="${root}assets/menu.js"></script>
${page.script && html`<script type="module" src="${root}assets/${page.script}.js"></script>`}
</head>
<body>
<a class="skip" href="#main">${c.t.skip}</a>
${banner && html`<div class="banner" role="region" aria-label="${c.t.emergency}" id="banner"><p><strong>${c.t.emergency}:</strong> ${banner.message[lang]}</p></div>`}
<header>
  <a class="brand" href="${base}index.html">${logo}<span>${site.school.name}</span></a>
  ${site.languages.includes(other) && html`<a class="lang" href="${otherUrl}" hreflang="${other}" lang="${other}">${c.t.otherLang}</a>`}
  <button type="button" class="menu-button js-only" aria-expanded="false" aria-controls="nav">${c.t.menu}</button>
  <nav id="nav" aria-label="${c.t.mainNav}"><ul>${NAV.map((n) => html`<li><a href="${base}${n === 'home' ? 'index' : n}.html"${raw(n === page.section ? ` aria-current="${page.path.includes('/') ? 'true' : 'page'}"` : '')}>${c.t[n]}</a></li>`)}</ul></nav>
</header>
<main id="main" tabindex="-1">${body}</main>
<footer>
  <p>${site.school.name} · ${site.school.address} · <a href="tel:${site.school.phone}">${site.school.phone}</a></p>
  <p class="demo">${c.t.demo}</p>
</footer>
${data && html`<script type="application/json" id="data">${raw(JSON.stringify(data).replace(/</g, '\\u003c'))}</script>`}
</body>
</html>`}\n`;
}

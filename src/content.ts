// Reads the content folder into plain objects, checking everything on the way.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Marked } from 'marked';
import { ContentError, csvRecords, isDate, Fields, Yaml, type Problem, type Text } from './check.ts';
import { weekdayOf, type Calendar, type Period } from './time.ts';

export const LANGUAGES = ['en', 'es'];
export const ALLERGENS = ['milk', 'eggs', 'fish', 'shellfish', 'tree-nuts', 'peanuts', 'wheat', 'soy', 'sesame'];
export const DEPARTMENTS = ['office', 'teaching', 'support', 'health'];
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const COLOURS = ['paper', 'card', 'ink', 'muted', 'primary', 'on-primary', 'accent', 'link', 'focus', 'sky', 'hill', 'sun'];

export type Event = {
  id: string; date: string; end: string; start?: number; finish?: number;
  title: Text; place?: Text; noSchool: boolean;
};
export type News = { slug: string; date: string; title: Text; summary: Text; body: Text };
export type Lunch = { date: string; item: Text; allergens: string[]; vegetarian: boolean };
export type Staff = { name: string; role: Text; department: string; email: string; phone: string };
export type Doc = { slug: string; title: Text; about: Text; file: Text };
export type Theme = { name: string; headings: string; colours: { [key: string]: string } };

export type Site = {
  school: { name: string; tagline: Text; address: string; phone: string; email: string; hours: Text };
  languages: string[];
  theme: Theme;
  banner: { message: Text } | null;
  calendar: Calendar;
  events: Event[];
  news: News[];
  lunch: Lunch[];
  staff: Staff[];
  documents: Doc[];
  pages: { [file: string]: string }; // rendered HTML of Markdown documents, by file name
};

// Raw HTML is shown as text and pictures must be local files, so content cannot add
// scripts or make visitors' phones contact another server.
export function markdown(source: string): string {
  const marked = new Marked({
    renderer: {
      html: ({ text }) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;'),
      image: ({ text }) => text,
      link({ href, tokens }) {
        const label = this.parser.parseInline(tokens);
        return /^(https?:|mailto:|tel:|[\w./#-]+$)/i.test(href) ? `<a href="${href.replace(/"/g, '%22')}">${label}</a>` : label;
      },
      heading({ tokens, depth }) {
        // The page already has the only level 1 heading.
        const level = Math.max(2, depth);
        return `<h${level}>${this.parser.parseInline(tokens)}</h${level}>\n`;
      },
    },
  });
  return marked.parse(source, { async: false });
}

// WCAG contrast ratio between two "#rrggbb" colours.
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const READABLE: [string, string, number][] = [
  ['ink', 'paper', 4.5], ['ink', 'card', 4.5], ['muted', 'paper', 4.5], ['muted', 'card', 4.5],
  ['link', 'paper', 4.5], ['link', 'card', 4.5], ['on-primary', 'primary', 4.5], ['ink', 'accent', 4.5],
  ['focus', 'paper', 3], ['focus', 'card', 3],
];

function readTheme(yaml: Yaml, override?: string): Theme {
  const top = yaml.record();
  const names = yaml.keys().filter((k) => k !== 'use');
  for (const name of names) top.raw(name);
  const chosen = top.oneOf('use', names);
  top.done();
  const name = override ?? chosen;
  if (!names.includes(name)) {
    top.fail('use', `There is no theme called "${name}". Write one of: ${names.join(', ')}.`);
    return { name, headings: '', colours: {} };
  }
  const block = yaml.record(name);
  const headings = block.oneOf('headings', ['rounded', 'serif']);
  const colours: { [key: string]: string } = {};
  for (const key of COLOURS) {
    const value = block.text(key, '"#1a2b3c"');
    if (value && !/^#[0-9a-f]{6}$/i.test(value)) block.fail(key, `"${value}" is not a colour. Write it like "#1a2b3c", with the quotes.`);
    colours[key] = value;
  }
  block.done();
  for (const [front, back, needed] of READABLE) {
    const ratio = contrast(colours[front] || '#000000', colours[back] || '#ffffff');
    if (colours[front] && colours[back] && ratio < needed) {
      block.fail(front, `"${front}" on "${back}" is too faint to read (${ratio.toFixed(2)} to 1, needs ${needed} to 1). Make one colour darker or the other lighter.`);
    }
  }
  return { name, headings, colours };
}

export function loadSite(dir: string, themeOverride?: string): Site {
  const problems: Problem[] = [];
  let languages = ['en'];
  const read = (file: string): string => {
    const path = join(dir, file);
    if (existsSync(path)) return readFileSync(path, 'utf8');
    problems.push({ file, line: 1, message: 'This file is missing. Restore it from a backup or copy it from the demo content.' });
    return '';
  };
  const yaml = (file: string) => {
    const parsed = new Yaml(file, read(file), problems);
    parsed.languages = languages;
    return parsed;
  };
  const csv = (file: string, columns: string[]) => csvRecords(file, read(file), columns, problems, languages);

  const schoolYaml = yaml('school.yml');
  const listed = schoolYaml.record().raw('languages');
  if (Array.isArray(listed) && listed[0] === 'en' && listed.every((l) => LANGUAGES.includes(l))) languages = listed;
  else schoolYaml.record().fail('languages', 'Write  languages: [en]  or  languages: [en, es]  (English first).');
  schoolYaml.languages = languages;

  const s = schoolYaml.record();
  s.raw('languages');
  const school = {
    name: s.text('name'),
    tagline: s.translated('tagline'),
    address: s.text('address'),
    phone: s.text('phone', '555-0100'),
    email: s.text('email', 'office@example.org'),
    hours: s.translated('office_hours'),
  };
  const timezone = s.text('timezone', 'America/Los_Angeles');
  try {
    new Intl.DateTimeFormat('en', { timeZone: timezone || 'UTC' });
  } catch {
    s.fail('timezone', `"${timezone}" is not a time zone name. Use one like America/New_York or America/Los_Angeles.`);
  }
  const firstDay = s.date('first_day');
  const lastDay = s.date('last_day');
  if (lastDay < firstDay) s.fail('last_day', 'last_day is before first_day. Check the years.');
  s.done();

  const theme = readTheme(yaml('theme.yml'), themeOverride);

  const b = yaml('banner.yml').record();
  const show = b.yes('show');
  // The message is only required while the banner is on.
  const message = show ? b.translated('message') : {};
  if (!show) b.raw('message');
  b.done();

  const ids = new Map<string, number>();
  const events: Event[] = yaml('calendar.yml').list().map((r) => {
    const date = r.date('date');
    const end = r.optional('end') ? r.date('end') : date;
    if (end < date) r.fail('end', `"end" (${end}) is before "date" (${date}).`);
    const start = r.time('start');
    const finish = r.time('finish');
    if (start !== undefined && end !== date) r.fail('start', 'An event lasting several days cannot have a start time. Remove "start" or "end".');
    if (finish !== undefined && !(start !== undefined && finish > start)) r.fail('finish', '"finish" needs a "start" time that is earlier than it.');
    const title = r.translated('title');
    const place = r.optional('place') ? r.translated('place') : undefined;
    const noSchool = r.yes('no_school');
    r.done();
    // Several events may share a date, so number them to keep each calendar ID unique.
    const n = (ids.get(date) ?? 0) + 1;
    ids.set(date, n);
    return { id: `${date}-${n}`, date, end, start, finish, title, place, noSchool };
  });
  events.sort((x, y) => x.date.localeCompare(y.date) || (x.start ?? 0) - (y.start ?? 0));

  const bells = yaml('bells.yml');
  const scheduleIds = bells.keys('schedules');
  const schedules: Calendar['schedules'] = {};
  for (const id of scheduleIds) {
    const r = bells.record('schedules', id);
    const name = r.translated('name');
    r.raw('periods');
    r.done();
    let previousEnd = 0;
    const periods: Period[] = bells.list('schedules', id, 'periods').map((p) => {
      const periodName = p.translated('name');
      const start = p.time('start');
      const end = p.time('end');
      if (start === undefined || end === undefined) p.fail('start', 'Each period needs both a "start" and an "end" time.');
      else if (end <= start) p.fail('end', 'This period ends before it starts. Afternoon times use the 24-hour clock: 1 pm is 13:00.');
      else if (start < previousEnd) p.fail('start', 'This period starts before the one above it ends. List periods in order.');
      previousEnd = end ?? previousEnd;
      p.done();
      return { name: periodName, start: start ?? 0, end: end ?? 0 };
    });
    if (!periods.length) r.fail('periods', `The "${id}" schedule has no periods.`);
    schedules[id] = { name, periods };
  }
  const week = bells.record('weekdays');
  const weekdays = WEEKDAYS.map((day) => (week.optional(day) ? week.oneOf(day, scheduleIds) : null));
  week.done();
  const special: Calendar['special'] = {};
  for (const r of bells.list('special_days')) {
    const date = r.date('date');
    if (special[date]) r.fail('date', `${date} is listed twice in special_days. Keep one.`);
    special[date] = r.oneOf('schedule', scheduleIds);
    r.done();
  }
  const top = bells.record();
  for (const key of ['schedules', 'weekdays', 'special_days']) top.raw(key);
  top.done();
  const noSchool = events.filter((e) => e.noSchool).map((e) => ({ from: e.date, to: e.end, name: e.title }));

  const lunch: Lunch[] = csv('lunch.csv', ['date', 'item', 'allergens', 'vegetarian']).map((r) => {
    const date = r.date('date');
    if (isDate(date) && [0, 6].includes(weekdayOf(date))) r.fail('date', `${date} is a weekend day. Check the date.`);
    const item = r.translated('item');
    const allergens = r.optional('allergens').split(';').map((a) => a.trim().toLowerCase()).filter(Boolean);
    for (const a of allergens) {
      if (!ALLERGENS.includes(a)) r.fail('allergens', `"${a}" is not a known allergen. Write any of: ${ALLERGENS.join(', ')}, separated by ; (leave empty for none).`);
    }
    // An empty cell is ambiguous for a parent, so this one must be answered.
    r.text('vegetarian', 'yes or no');
    const vegetarian = r.yes('vegetarian');
    r.done();
    return { date, item, allergens, vegetarian };
  });
  lunch.sort((x, y) => x.date.localeCompare(y.date));

  const staff: Staff[] = csv('staff.csv', ['name', 'role', 'department', 'email']).map((r) => {
    const person = {
      name: r.text('name'),
      role: r.translated('role'),
      department: r.oneOf('department', DEPARTMENTS),
      email: r.text('email', 'name@example.org'),
      phone: r.optional('phone'),
    };
    if (person.email && !/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(person.email)) r.fail('email', `"${person.email}" is not an email address.`);
    r.done();
    return person;
  });

  const pages: Site['pages'] = {};
  const documents: Doc[] = yaml('documents.yml').list().map((r) => {
    const title = r.translated('title');
    const about = r.translated('about');
    const file = r.translated('file');
    for (const [lang, name] of Object.entries(file)) {
      if (!name) continue;
      const key = lang === 'en' ? 'file' : `file_${lang}`;
      if (!/^[\w.-]+$/.test(name)) r.fail(key, `"${name}": use only letters, numbers, - and _ in file names, with no spaces.`);
      else if (!existsSync(join(dir, 'files', name))) r.fail(key, `There is no file called "${name}" in the files folder.`);
      else if (name.endsWith('.md')) pages[name] = markdown(readFileSync(join(dir, 'files', name), 'utf8'));
    }
    r.done();
    return { slug: file.en.replace(/\.\w+$/, ''), title, about, file };
  });

  const news: News[] = [];
  const newsDir = join(dir, 'news');
  const names = existsSync(newsDir) ? readdirSync(newsDir).filter((f) => f.endsWith('.md') && !f.startsWith('.')).sort() : [];
  for (const name of names.filter((f) => !/\.[a-z]{2}\.md$/.test(f))) {
    const slug = name.slice(0, -3);
    const date = slug.slice(0, 10);
    if (!isDate(date) || !/^[\d]{4}-\d\d-\d\d-[a-z0-9-]+$/.test(slug)) {
      problems.push({ file: `news/${name}`, line: 1, message: 'Name news files like 2027-01-15-short-title.md (date first, small letters, hyphens).' });
      continue;
    }
    const post: News = { slug, date, title: {}, summary: {}, body: {} };
    for (const lang of languages) {
      const file = `news/${slug}${lang === 'en' ? '' : `.${lang}`}.md`;
      const source = read(file);
      if (!source) continue;
      const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
      if (!match) {
        problems.push({ file, line: 1, message: 'Start the file with a line of three dashes (---), then title: and summary: lines, then another --- line.' });
        continue;
      }
      const r: Fields = new Yaml(file, match[1], problems, 2).record();
      post.title[lang] = r.text('title');
      post.summary[lang] = r.text('summary');
      r.done();
      post.body[lang] = markdown(match[2]);
    }
    news.push(post);
  }
  news.reverse();

  if (problems.length) throw new ContentError(problems);
  return {
    school, languages, theme, events, news, lunch, staff, documents, pages,
    banner: show ? { message } : null,
    calendar: { timezone, firstDay, lastDay, weekdays, special, noSchool, schedules },
  };
}

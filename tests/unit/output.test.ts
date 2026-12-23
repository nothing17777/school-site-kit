// The calendar feed, search and the finished folder.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { build } from '../../src/build.ts';
import { loadSite } from '../../src/content.ts';
import { escapeText, fold, toIcs } from '../../src/ics.ts';
import { search, type Entry } from '../../src/search.ts';

const site = loadSite('content');
const ics = toIcs(site.events, 'es', { name: 'Demo, School', timezone: site.calendar.timezone, built: '2027-01-12' });
const temp = mkdtempSync(join(tmpdir(), 'kit-out-'));
const out = join(temp, 'site');
build({ content: 'content', out, date: '2027-01-12' });
after(() => rmSync(temp, { recursive: true }));

test('the feed uses CRLF, short lines and one block per event', () => {
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.doesNotMatch(ics, /[^\r]\n/);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
  assert.equal(ics.match(/BEGIN:VEVENT/g)!.length, site.events.length);
  const ids = ics.match(/UID:.*/g)!;
  assert.equal(new Set(ids).size, ids.length);
});

test('all-day events end the day after; timed events are in UTC', () => {
  assert.match(ics, /DTSTART;VALUE=DATE:20261221\r\nDTEND;VALUE=DATE:20270102\r\n/);
  // 5:30 pm in Los Angeles in January is 01:30 UTC the next day.
  assert.match(ics, /DTSTART:20270122T013000Z\r\nDTEND:20270122T030000Z/);
  // In April the same kind of evening is on daylight time.
  assert.match(ics, /DTSTART:20270423T000000Z/);
});

test('escaping and folding', () => {
  assert.equal(escapeText('a, b; c\\d\ne'), 'a\\, b\\; c\\\\d\\ne');
  assert.match(ics, /X-WR-CALNAME:Demo\\, School/);
  const long = 'ñ'.repeat(100);
  assert.equal(fold(long).replaceAll('\r\n ', ''), long);
  assert.ok(fold(long).split('\r\n').every((l) => Buffer.byteLength(l) <= 75));
});

const index: Entry[] = [
  { url: 'a', title: 'Lunch', text: 'Menú with beans' },
  { url: 'b', title: 'Menu of events', text: 'library night' },
];
const urls = (q: string) => search(index, q).map((e) => e.url);

test('search ignores accents and case, and ranks titles first', () => {
  assert.deepEqual(urls('MENU'), ['b', 'a']);
  assert.deepEqual(urls('menú bean'), ['a']);
});

test('every word must match; empty and punctuation-only queries match nothing', () => {
  assert.deepEqual(urls('library lunch'), []);
  assert.deepEqual(urls('  '), []);
  assert.deepEqual(urls('?!'), []);
});

const files = readdirSync(out, { recursive: true, encoding: 'utf8' });

test('pages use only relative addresses that exist', () => {
  for (const file of files.filter((f) => f.endsWith('.html'))) {
    const page = readFileSync(join(out, file), 'utf8');
    for (const [, url] of page.matchAll(/(?:href|src)="([^"#]+)"/g)) {
      if (/^(mailto|tel):/.test(url)) continue;
      assert.doesNotMatch(url, /^(\/|[a-z]+:)/i, `${file}: ${url}`);
      assert.ok(existsSync(join(out, dirname(file), url)), `${file} links to missing ${url}`);
    }
  }
});

test('every file the service worker saves exists', () => {
  const list = JSON.parse(/const FILES=(\[.*?\]);/.exec(readFileSync(join(out, 'sw.js'), 'utf8'))![1]);
  for (const file of list) assert.ok(existsSync(join(out, file)), file);
});

test('both search indexes find staff and events', () => {
  const load = (lang: string) => JSON.parse(readFileSync(join(out, `assets/search-${lang}.json`), 'utf8')) as Entry[];
  assert.ok(search(load('en'), 'nurse').some((e) => e.url === 'staff.html'));
  assert.ok(search(load('es'), 'enfermeria').some((e) => e.url === 'staff.html'));
  assert.equal(search(load('es'), 'ciencias')[0].url, 'calendar.html');
});

test('the builder refuses to delete a folder it did not make', () => {
  writeFileSync(join(temp, 'precious.txt'), 'keep me');
  assert.throws(() => build({ content: 'content', out: temp }), /did not create/);
  assert.ok(existsSync(join(temp, 'precious.txt')));
});

test('the high school theme changes the colours', () => {
  build({ content: 'content', out: join(temp, 'high'), theme: 'high', date: '2027-01-12' });
  assert.match(readFileSync(join(temp, 'high/assets/style.css'), 'utf8'), /--primary:#14406b/);
});

import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { ContentError, parseCsv } from '../../src/check.ts';
import { contrast, loadSite, markdown } from '../../src/content.ts';

const made: string[] = [];
after(() => made.forEach((dir) => rmSync(dir, { recursive: true })));

// Copy the demo content, break one thing, and return the problems reported.
function problemsAfter(file: string, edit: (text: string) => string) {
  const dir = mkdtempSync(join(tmpdir(), 'kit-'));
  made.push(dir);
  cpSync('content', dir, { recursive: true });
  writeFileSync(join(dir, file), edit(readFileSync(join(dir, file), 'utf8')));
  try {
    loadSite(dir);
  } catch (error) {
    assert.ok(error instanceof ContentError);
    return error.problems;
  }
  return assert.fail('the broken content was accepted');
}

// The line on which "text" first appears, counting from 1.
const lineOf = (file: string, text: string) => readFileSync(join('content', file), 'utf8').split('\n').findIndex((l) => l.includes(text)) + 1;

test('the demo content is valid', () => {
  assert.equal(loadSite('content').languages.length, 2);
});

test('Spanish can be switched off without deleting the translations', () => {
  const dir = mkdtempSync(join(tmpdir(), 'kit-'));
  made.push(dir);
  cpSync('content', dir, { recursive: true });
  const school = join(dir, 'school.yml');
  writeFileSync(school, readFileSync(school, 'utf8').replace('[en, es]', '[en]'));
  assert.deepEqual(loadSite(dir).languages, ['en']);
});

test('a repeated name in one block is explained', () => {
  const [problem] = problemsAfter('school.yml', (t) => `${t}\nphone: 555-0199\n`);
  assert.match(problem.message, /used twice/);
});

test('a bad date names the file, line and the format to use', () => {
  const [problem] = problemsAfter('calendar.yml', (t) => t.replace('date: 2027-01-21', 'date: 1/21/2027'));
  assert.equal(problem.file, 'calendar.yml');
  assert.equal(problem.line, lineOf('calendar.yml', 'date: 2027-01-21'));
  assert.match(problem.message, /year-month-day, for example 2027-01-15/);
});

test('impossible dates are rejected', () => {
  assert.match(problemsAfter('calendar.yml', (t) => t.replace('2027-01-21', '2027-02-30'))[0].message, /not a real date/);
});

test('a misspelt name is reported instead of ignored', () => {
  const problems = problemsAfter('calendar.yml', (t) => t.replace('  no_school: yes', '  noschool: yes'));
  assert.match(problems[0].message, /"noschool" is not a name/);
});

test('a missing translation is reported', () => {
  const problems = problemsAfter('staff.csv', (t) => t.replace(',Dirección,', ',,'));
  assert.deepEqual([problems[0].line, problems[0].message.startsWith('"role_es" is missing')], [2, true]);
});

test('spreadsheet mistakes point at the row', () => {
  const [allergen] = problemsAfter('lunch.csv', (t) => t.replace('soy,no', 'soya,no'));
  assert.equal(allergen.line, lineOf('lunch.csv', 'soy,no'));
  assert.match(allergen.message, /Write any of: milk, eggs/);
  const [comma] = problemsAfter('staff.csv', (t) => t.replace('Principal', 'Principal, acting'));
  assert.match(comma.message, /Put "quotes"/);
});

test('every problem is reported at once', () => {
  const problems = problemsAfter('lunch.csv', (t) => t.replaceAll('2027-01-05', 'Tuesday'));
  assert.equal(problems.length, 2);
});

test('periods out of order are caught', () => {
  const [problem] = problemsAfter('bells.yml', (t) => t.replace('start: "08:30"', 'start: "08:00"'));
  assert.match(problem.message, /starts before the one above/);
});

test('a YAML syntax error gets a plain explanation', () => {
  const [problem] = problemsAfter('school.yml', (t) => t.replace('tagline:', 'tagline: note:'));
  assert.equal(problem.line, lineOf('school.yml', 'tagline:'));
  assert.match(problem.message, /put "quotes"/);
});

test('an unreadable theme colour is refused', () => {
  const problems = problemsAfter('theme.yml', (t) => t.replace('muted: "#5a4f6e"', 'muted: "#cccccc"'));
  assert.match(problems[0].message, /too faint to read/);
});

test('news problems use the line in the file, not in the header block', () => {
  const [problem] = problemsAfter('news/2026-10-20-library-hours.md', (t) => t.replace('summary:', 'sumary:'));
  assert.equal(problem.file, 'news/2026-10-20-library-hours.md');
  assert.ok(problem.line >= 2 && problem.line <= 4);
});

test('CSV quoting', () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, ""y""",2\n').map((r) => r.cells), [['a', 'b'], ['x, "y"', '2']]);
});

test('Markdown cannot add scripts or outside pictures', () => {
  const out = markdown('<script>alert(1)</script>\n\n![a dog](https://example.org/dog.png)\n\n[bad](javascript:alert(1))');
  assert.doesNotMatch(out, /<script|<img|javascript:/);
});

test('contrast ratio matches the WCAG extremes', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
});

// Turns mistakes in content files into messages that office staff can act on.
import { isMap, isNode, isScalar, isSeq, LineCounter, parseDocument } from 'yaml';

export type Problem = { file: string; line: number; message: string };
export type Text = Record<string, string>; // one string per language

export class ContentError extends Error {
  problems: Problem[];
  constructor(problems: Problem[]) {
    super(problems.map((p) => `${p.file}, line ${p.line}: ${p.message}`).join('\n'));
    this.problems = problems;
  }
}

export function isDate(value: string): boolean {
  const ms = Date.parse(`${value}T00:00:00Z`);
  // Date.parse accepts 2027-02-30 and rolls it over, so compare the round trip.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(value);
}

// One record (a YAML block or a spreadsheet row). All problems are collected, not thrown,
// so the person editing sees everything that needs fixing in one go.
export class Fields {
  file: string;
  private data: { [key: string]: unknown };
  private lineOf: (key?: string) => number;
  private problems: Problem[];
  private languages: string[];
  private used = new Set<string>();

  constructor(file: string, data: unknown, lineOf: (key?: string) => number, problems: Problem[], languages: string[]) {
    this.file = file;
    this.lineOf = lineOf;
    this.problems = problems;
    this.languages = languages;
    const ok = typeof data === 'object' && data !== null && !Array.isArray(data);
    this.data = ok ? (data as { [key: string]: unknown }) : {};
    if (!ok) this.fail(undefined, 'Expected lines that look like "name: value" here.');
  }

  fail(key: string | undefined, message: string): void {
    this.problems.push({ file: this.file, line: this.lineOf(key), message });
  }

  raw(key: string): unknown {
    this.used.add(key);
    return this.data[key];
  }

  optional(key: string): string {
    const value = this.raw(key);
    if (value === undefined || value === null) return '';
    if (typeof value === 'object') {
      this.fail(key, `"${key}" should be a single line of text.`);
      return '';
    }
    return String(value).trim();
  }

  text(key: string, example = 'some text'): string {
    const value = this.optional(key);
    if (!value) this.fail(key, `"${key}" is missing. Add a line like  ${key}: ${example}`);
    return value;
  }

  // A field that visitors read: "title" plus "title_es" for every extra language.
  translated(key: string): Text {
    const out: Text = {};
    for (const lang of this.languages) {
      out[lang] = this.text(lang === 'en' ? key : `${key}_${lang}`);
    }
    return out;
  }

  date(key: string): string {
    const value = this.text(key, '2027-01-15');
    if (value && !isDate(value)) {
      this.fail(key, `"${value}" is not a real date. Write year-month-day, for example 2027-01-15.`);
    }
    return value;
  }

  // Returns minutes after midnight, or undefined when the field is left out.
  time(key: string): number | undefined {
    const value = this.optional(key);
    if (!value) return undefined;
    const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
    if (!match) {
      this.fail(key, `"${value}" is not a time. Use the 24-hour clock, for example 08:15 or 14:30.`);
      return undefined;
    }
    return Number(match[1]) * 60 + Number(match[2]);
  }

  yes(key: string): boolean {
    const value = this.optional(key).toLowerCase();
    if (value && !['yes', 'no', 'true', 'false'].includes(value)) {
      this.fail(key, `"${key}" should be yes or no, not "${value}".`);
    }
    return value === 'yes' || value === 'true';
  }

  oneOf(key: string, allowed: string[]): string {
    const value = this.text(key, allowed[0]);
    if (value && !allowed.includes(value)) {
      this.fail(key, `"${value}" is not one of the choices for "${key}". Write one of: ${allowed.join(', ')}.`);
    }
    return value;
  }

  // Call last. Catches misspelt names such as "titel", which would otherwise be silently ignored.
  done(): void {
    for (const key of Object.keys(this.data)) {
      // Translations may stay in the file while a language is switched off.
      if (!this.used.has(key) && !this.used.has(key.replace(/_es$/, ''))) {
        this.fail(key, `"${key}" is not a name this file uses. Check the spelling; expected: ${[...this.used].join(', ')}.`);
      }
    }
  }
}

export class Yaml {
  private file: string;
  private doc;
  private lines = new LineCounter();
  private problems: Problem[];
  private offset: number; // frontmatter starts partway down its file
  languages: string[] = ['en'];

  constructor(file: string, source: string, problems: Problem[], firstLine = 1) {
    this.file = file;
    this.problems = problems;
    this.offset = firstLine - 1;
    this.doc = parseDocument(source, { lineCounter: this.lines });
    for (const error of this.doc.errors) {
      const line = this.lines.linePos(error.pos[0]).line + this.offset;
      problems.push({
        file, line,
        message: error.code === 'DUPLICATE_KEY'
          ? 'The same name is used twice in one block. Delete one, or start a new item with "- ".'
          : 'This line cannot be read. Check the spaces at the start of the line, and put "quotes" around text that contains a colon.',
      });
    }
  }

  private lineAt(path: (string | number)[]): number {
    // Walk up until something exists, so a missing field points at the block it belongs to.
    for (let length = path.length; length >= 0; length--) {
      const node = length ? this.doc.getIn(path.slice(0, length), true) : this.doc.contents;
      if (isNode(node) && node.range) return this.lines.linePos(node.range[0]).line + this.offset;
    }
    return 1 + this.offset;
  }

  private value(path: (string | number)[]): unknown {
    const node = path.length ? this.doc.getIn(path, true) : this.doc.contents;
    if (isScalar(node)) return node.value;
    return isMap(node) || isSeq(node) ? node.toJSON() : node;
  }

  record(...path: (string | number)[]): Fields {
    return new Fields(this.file, this.value(path), (key) => this.lineAt(key ? [...path, key] : path), this.problems, this.languages);
  }

  list(...path: (string | number)[]): Fields[] {
    const value = this.value(path) ?? [];
    if (!Array.isArray(value)) {
      this.problems.push({ file: this.file, line: this.lineAt(path), message: 'Expected a list here. Start each item with "- ".' });
      return [];
    }
    return value.map((_, i) => this.record(...path, i));
  }

  keys(...path: (string | number)[]): string[] {
    const value = this.value(path);
    return typeof value === 'object' && value !== null ? Object.keys(value) : [];
  }
}

// Spreadsheet export format: commas, with "quotes" around values that contain commas.
export function parseCsv(source: string): { line: number; cells: string[] }[] {
  const rows: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n') + '\n';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') {
      cells.push(cell);
      cell = '';
    } else if (c === '\n') {
      cells.push(cell);
      if (cells.some((v) => v.trim())) rows.push({ line: start, cells });
      cells = [];
      cell = '';
      start = line;
    } else cell += c;
  }
  // An unclosed quote swallows the rest of the file; report where it began.
  if (quoted) rows.push({ line: start, cells: ['\u0000unclosed'] });
  return rows;
}

export function csvRecords(file: string, source: string, columns: string[], problems: Problem[], languages: string[]): Fields[] {
  const [header, ...rows] = parseCsv(source);
  const names = header?.cells.map((c) => c.trim()) ?? [];
  const missing = columns.filter((c) => !names.includes(c));
  if (missing.length) {
    problems.push({ file, line: 1, message: `The first line must name the columns. Add: ${missing.join(', ')}.` });
    return [];
  }
  return rows.flatMap(({ line, cells }) => {
    if (cells[0] === '\u0000unclosed') {
      problems.push({ file, line, message: 'A quotation mark (") is opened here and never closed. Add the closing one.' });
      return [];
    }
    if (cells.length > names.length) {
      problems.push({ file, line, message: `This row has ${cells.length} values but there are ${names.length} columns. Put "quotes" around any value that contains a comma.` });
      return [];
    }
    const data = Object.fromEntries(names.map((name, i) => [name, cells[i]?.trim() ?? '']));
    return [new Fields(file, data, () => line, problems, languages)];
  });
}

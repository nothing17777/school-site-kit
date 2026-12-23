// Usage: node src/build.ts [--out dist] [--content content] [--theme high] [--date 2027-01-15] [--check]
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { logo } from './art.ts';
import { ContentError, isDate } from './check.ts';
import { loadSite, type Site } from './content.ts';
import { toIcs } from './ics.ts';
import { layout, pagesFor, type Context, type Page } from './pages.ts';
import type { Entry } from './search.ts';
import { strings } from './strings.ts';
import { clockIn, formatDate } from './time.ts';

const MARKER = '.school-site-kit';
const source = import.meta.dirname;

const textOf = (markup: string) => markup.replace(/<svg[\s\S]*?<\/svg>|<h1[\s\S]*?<\/h1>|<noscript[\s\S]*?<\/noscript>|<form[\s\S]*?<\/form>|<button[\s\S]*?<\/button>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();

export function searchIndex(site: Site, pages: Page[], lang: string, today: string): Entry[] {
  const c: Context = { site, lang, today, t: strings[lang], root: '', base: '' };
  // The home, calendar and staff pages repeat things that get entries of their own below.
  const entries = pages.filter((p) => !['index.html', 'calendar.html', 'staff.html', 'search.html'].includes(p.path)).map((page) => {
    const body = page.body(c).value;
    const title = /<h1[^>]*>(.*?)<\/h1>/.exec(body)?.[1] ?? page.title;
    return { url: page.path, title: textOf(title), text: textOf(body) };
  });
  for (const e of site.events.filter((e) => e.end >= today)) {
    const when = formatDate(e.date, lang, { month: 'long', day: 'numeric', year: 'numeric' });
    entries.push({ url: 'calendar.html', title: e.title[lang], text: `${c.t.calendar}: ${when}. ${e.place?.[lang] ?? ''}` });
  }
  for (const p of site.staff) entries.push({ url: 'staff.html', title: p.name, text: `${p.role[lang]}. ${p.email}` });
  return entries;
}

// Only a folder that this program made (or an empty one) is ever deleted.
function emptyFolder(out: string) {
  if (existsSync(out)) {
    if (readdirSync(out).length && !existsSync(join(out, MARKER))) {
      throw new Error(`"${out}" has files that this program did not create. Choose an empty folder for --out.`);
    }
    rmSync(out, { recursive: true });
  }
  mkdirSync(out, { recursive: true });
  // Written first, so a build that stops halfway can simply be run again.
  writeFileSync(join(out, MARKER), 'This folder is rebuilt by school-site-kit. Do not edit the files here.\n');
}

export function build(options: { content: string; out: string; theme?: string; date?: string }) {
  const site = loadSite(options.content, options.theme);
  const today = options.date ?? clockIn(new Date(), site.calendar.timezone).date;
  const out = options.out;
  emptyFolder(out);
  const written: string[] = [];
  const write = (path: string, data: string) => {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), data);
    written.push(path);
  };

  const pages = pagesFor(site);
  for (const lang of site.languages) {
    const folder = lang === 'en' ? '' : `${lang}/`;
    for (const page of pages) write(folder + page.path, layout(page, site, lang, today));
    write(`${folder}calendar.ics`, toIcs(site.events, lang, { name: site.school.name, timezone: site.calendar.timezone, built: today }));
    write(`assets/search-${lang}.json`, JSON.stringify(searchIndex(site, pages, lang, today)));
  }

  const { colours, headings } = site.theme;
  const fonts = headings === 'serif'
    ? '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif'
    : 'ui-rounded, "SF Pro Rounded", "Hiragino Maru Gothic ProN", "Nunito", "Trebuchet MS", sans-serif';
  const variables = Object.entries(colours).map(([name, value]) => `--${name}:${value}`).join(';');
  const art = Object.keys(colours).map((n) => `.f-${n}{fill:var(--${n})}.s-${n}{stroke:var(--${n})}`).join('');
  write('assets/style.css', `:root{${variables};--headings:${fonts}}\n${art}\n${readFileSync(join(source, 'style.css'), 'utf8')}`);
  // A favicon cannot see the page's stylesheet, so give it the theme colours directly.
  write('assets/icon.svg', logo.value.replace('class="logo"', 'xmlns="http://www.w3.org/2000/svg"')
    .replace('</svg>', `<style>.f-primary{fill:${colours.primary}}.f-sun{fill:${colours.sun}}.s-sun{stroke:${colours.sun}}</style></svg>`));

  // Browsers cannot run TypeScript: remove the types and point imports at the .js copies.
  const toJs = (file: string) => stripTypeScriptTypes(readFileSync(join(source, file), 'utf8'))
    .replace(/from '\.\.?\/([\w-]+)\.ts'/g, "from './$1.js'");
  for (const name of ['flag', 'menu', 'today', 'calendar', 'staff', 'find']) write(`assets/${name}.js`, toJs(`client/${name}.ts`));
  for (const name of ['time', 'search']) write(`assets/${name}.js`, toJs(`${name}.ts`));

  for (const doc of site.documents) {
    for (const file of Object.values(doc.file).filter((f) => !f.endsWith('.md'))) {
      mkdirSync(join(out, 'files'), { recursive: true });
      copyFileSync(join(options.content, 'files', file), join(out, 'files', file));
      written.push(`files/${file}`);
    }
  }

  const version = createHash('sha256');
  for (const path of written) version.update(path).update(readFileSync(join(out, path)));
  const worker = toJs('client/sw.ts');
  write('sw.js', `const VERSION=${JSON.stringify(version.digest('hex').slice(0, 12))};\nconst FILES=${JSON.stringify(['./', ...written])};\n${worker}`);
  write('.nojekyll', '');
  return { pages: pages.length * site.languages.length, files: written.length };
}

if (import.meta.main) {
  const started = performance.now();
  const { values } = parseArgs({
    options: {
      content: { type: 'string', default: 'content' },
      out: { type: 'string', default: 'dist' },
      theme: { type: 'string' },
      date: { type: 'string' },
      check: { type: 'boolean', default: false },
    },
  });
  try {
    if (values.date && !isDate(values.date)) throw new Error('--date must look like 2027-01-15.');
    if (values.check) {
      loadSite(values.content, values.theme);
      console.log('All content files look good.');
    } else {
      const result = build(values);
      console.log(`Built ${result.pages} pages (${result.files} files) into ${values.out} in ${Math.round(performance.now() - started)} ms.`);
    }
  } catch (error) {
    if (!(error instanceof ContentError)) throw error;
    console.error(`Please fix ${error.problems.length} problem(s) in the "${values.content}" folder:\n\n${error.message}\n`);
    process.exitCode = 1;
  }
}

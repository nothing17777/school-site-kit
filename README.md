# school-site-kit

A free website kit for a small elementary or high school. All school information lives in plain text and spreadsheet files; one command turns them into a static website that can be hosted at no cost, for example on GitHub Pages.

**[Elementary demo](https://nothing17777.github.io/school-site-kit/)** · **[High school demo](https://nothing17777.github.io/school-site-kit/high/)**

The demo school, **Thistlewhistle School**, is invented. Its staff, address, phone numbers (555-01xx) and email addresses (example.org) are not real.

![Home page, elementary theme, desktop](screenshots/elementary-desktop-index.png)

| Bell schedule on a phone | Calendar, high school theme |
| --- | --- |
| <img src="screenshots/elementary-phone-today.png" width="260" alt="Phone screen showing the current time block and a countdown"> | <img src="screenshots/high-desktop-calendar.png" width="520" alt="Month calendar with serif headings and blue colours"> |

## What is in it

- News, calendar (month and list views, plus `.ics` feeds), lunch menu with allergen labels, staff directory with filtering, documents, contact page and search.
- Today's bell schedule with a countdown that follows the school's time zone and knows about special-schedule days, days off and the end of the year.
- English and Spanish interface and demo content. **The Spanish text needs review by a fluent speaker before real use.**
- Emergency banner on every page, announced to screen readers.
- Works offline after the first visit, prints the calendar and lunch menu, and makes no requests to other servers.
- Essential content is readable without JavaScript.
- Two looks, `elementary` and `high`, chosen in `content/theme.yml`.

## Quick start (developers)

Needs Node 24 or newer.

```sh
npm ci
npm run build          # writes the site to dist/
npm run serve -- dist  # http://127.0.0.1:4173
```

Other commands:

```sh
npm run check                             # check the content without building
npm run build -- --theme high             # try the other theme
npm run build -- --date 2027-01-12        # build as if it were that day
npm run build:demo                        # rebuild the committed demo in docs/
```

To publish the demo with GitHub Pages, choose "Deploy from a branch", then your main branch and the `/docs` folder. All addresses are relative, so it works under `https://user.github.io/school-site-kit/`. The high school theme is at `/high/`.

## Guide for school staff

You only need to change files in the `content` folder. Open them with a plain text editor (not a word processor). Spreadsheet files (`.csv`) can also be opened in a spreadsheet program.

| To change | Edit |
| --- | --- |
| Name, address, phone, office hours, first and last day | `school.yml` |
| The notice at the top of every page | `banner.yml` |
| Events and days off | `calendar.yml` |
| Bell schedules and unusual days | `bells.yml` |
| Lunch menu | `lunch.csv` |
| Staff list | `staff.csv` |
| Handbooks and lists | `documents.yml` and the `files` folder |
| News | one file per story in the `news` folder |
| Colours and style | `theme.yml` |

**Emergency notice.** In `banner.yml`, write `show: yes`, then the message in both languages. When it is over, write `show: no`.

**A day off.** Add this to `calendar.yml`. For several days, add an `end:` line.

```yaml
- date: 2027-02-03
  title: Snow day
  title_es: Día sin clases por nieve
  no_school: yes
```

**A day with different times.** Under `special_days` in `bells.yml`:

```yaml
  - { date: 2027-03-05, schedule: early-release }
```

**A news story.** Make two files in `news`, named with the date first: `2027-02-01-book-fair.md` and, for Spanish, `2027-02-01-book-fair.es.md`. Each one looks like this:

```markdown
---
title: Book fair next week
summary: The fair runs from Monday to Thursday.
---
Come to the library after school.
```

**Lunch and staff.** Keep the first line (the column names) as it is. Dates must look like `2027-01-15`; spreadsheet programs like to change them, so check after saving, and save as "CSV UTF-8". Separate allergens with `;`. A value containing a comma needs "quotes" around it (a spreadsheet program does this for you).

**Lines ending in `_es`** are the Spanish version of the line above.

**Checking your work.** Run `npm run check`. It lists every problem it finds, for example:

```
calendar.yml, line 59: "1/21/2027" is not a real date. Write year-month-day, for example 2027-01-15.
lunch.csv, line 4: "soya" is not a known allergen. Write any of: milk, eggs, fish, shellfish, tree-nuts, peanuts, wheat, soy, sesame, separated by ; (leave empty for none).
```

If there are problems, nothing is published. Publishing currently means running the build and uploading the result, so ask whoever set up your site to show you that step once. Lists of upcoming events and lunch weeks are worked out when the site is built, so rebuild at least once a week.

## How it works

```
content/ ──► src/content.ts ──► src/pages.ts ──► src/build.ts ──► dist/
             read and check     HTML templates   pages, feeds, search index, offline worker
                  │
             src/check.ts (error messages with file and line)

Shared by the build, the browser and the tests: src/time.ts and src/search.ts
In the browser only: src/client/
```

- The only runtime dependencies are `yaml` (it reports line numbers) and `marked` (Markdown).
- Node runs the TypeScript directly. For the browser, `build.ts` removes the types with Node's `stripTypeScriptTypes`, so there is no bundler.
- Pages are complete HTML. Scripts only add the menu button, one-month-at-a-time calendar, filtering, search, the countdown and offline support.

## How it is tested

```sh
npm run typecheck
npm run test:unit      # dates and time zones, content errors, .ics feed, search, build output
npm run test:a11y      # axe-core on every page: 2 languages, 2 themes, phone and desktop
npm run test:keyboard  # keyboard tasks, no-JavaScript, offline, 320 px width, outside requests
```

The browser tests need Chromium once: `PLAYWRIGHT_BROWSERS_PATH=.browsers npx playwright install chromium`.

Accessibility to WCAG 2.2 level AA is a design goal, not a claim. **Automated tools find only some accessibility problems.** This project has not been audited, has not been tried with a screen reader by a person, and is not certified or claimed to be compliant.

## Measured results

Measured on 22 December 2026 on an Apple silicon Mac (macOS 26.6, Node 24.24.0).

| Command | Result |
| --- | --- |
| `npm run test:unit` | 35 passed |
| `npm run test:a11y` | 106 passed, no axe violations reported |
| `npm run test:keyboard` | 19 passed |
| `/usr/bin/time -p npm test` | 14.1 s for all three |
| `npm run measure` (build) | 254 ms for one build of 26 pages, median of 5 |

`npm run measure` also loads pages in headless Chromium limited to 400 kbit/s, 400 ms delay and a 4× slower processor. This imitates a slow phone; it is not a test on a real one. The local server sends files uncompressed.

| First visit | Requests | Size | Gzipped size | First paint | Loaded |
| --- | --- | --- | --- | --- | --- |
| Home | 6 | 31.5 kB | 10.8 kB | 1.1 s | 2.1 s |
| Calendar | 6 | 67.6 kB | 12.0 kB | 1.3 s | 2.3 s |
| Lunch | 5 | 26.1 kB | 7.4 kB | 1.1 s | 2.0 s |
| Bell schedule | 6 | 29.1 kB | 10.1 kB | 1.1 s | 2.1 s |

The offline copy, saved after the first visit, is 42 files: 282.2 kB (75.9 kB gzipped). These page figures were taken with that copy switched off.

## Limitations

- The Spanish translation has not been reviewed by a fluent speaker.
- Tested only in headless Chromium. Not tried in Safari or Firefox, on a real phone, on paper or with a screen reader. Screen readers may read the emergency banner twice.
- The GitHub Actions workflow has not been run on GitHub yet.
- There is no editing screen, and publishing needs someone to run the build.
- On a very slow connection a saved copy of a page is shown after 4 seconds, which may not have the newest notice. A web host may also cache pages for a while.
- One school year at a time.
- Search matches the start of words. It does not correct spelling.
- In the calendar feed, a timed event with no `finish` lasts one hour, and moving an event to another date gives it a new ID.
- `stripTypeScriptTypes` is marked experimental in Node 24.

## License

MIT. See [LICENSE](LICENSE).

# Interview questions about this code

### 1. Why a custom static site generator instead of a framework?
The pages change a few times a week and every visitor sees the same thing, so there is nothing for a server to do. Static files are free to host and fast on slow phones. A framework would add dependencies for a small job: `build()` in `src/build.ts` just loads content, calls `layout()` for each page and writes files. The cost is that I maintain the templating (`src/html.ts`) myself and have no live reload.

### 2. How do you stop content from injecting HTML or scripts?
The `html` template tag in `src/html.ts` escapes every value unless it is already an `Html` object. Markdown goes through `markdown()` in `src/content.ts`, which escapes raw HTML, drops images and only allows ordinary link schemes. A `Content-Security-Policy` in `layout()` (`src/pages.ts`) limits scripts and other resources to the site itself.

### 3. How does the countdown cope with time zones?
Everything is expressed on the school's wall clock: dates as `YYYY-MM-DD` strings and times as minutes after midnight. `clockIn()` in `src/time.ts` asks `Intl.DateTimeFormat` what that clock reads now, and `statusAt()` compares. The device's zone is never used; `tests/browser/behaviour.spec.ts` sets the browser to Tokyo to check this.

### 4. Where does daylight saving matter, and how did you handle it?
In the calendar feed, which stores timed events in UTC. `instantOf()` guesses the UTC time, looks up the offset there and corrects once. The offset depends on the answer, so near a change it can need the second guess. A time skipped in spring moves forward; a repeated time in autumn resolves to one of its two instants. The cases are in `tests/unit/time.test.ts`.

### 5. Why collect errors instead of throwing on the first one?
An office worker should be able to fix a whole file in one pass. `Fields` in `src/check.ts` adds to a shared list, and `loadSite()` throws one `ContentError` at the end. `Fields.done()` reports unused names, which catches typos such as `noschool` that would otherwise silently do nothing.

### 6. How do you know the line number of a mistake in a YAML file?
`Yaml.lineAt()` in `src/check.ts` looks up the parsed node for a path and converts its character offset with the parser's `LineCounter`. If the field is missing, it walks up to the enclosing block. For CSV, `parseCsv()` records the line each row starts on, including rows with line breaks inside quotes.

### 7. Why is the service worker network-first?
A cache-first worker would show yesterday's emergency banner. `answer()` in `src/client/sw.ts` tries the network and falls back to the saved copy, after 4 seconds if there is one. The trade-off is slower repeat visits than cache-first. The cache name includes a hash of all files (`build()`), so a new build replaces the old copy.

### 8. How does search work without a server?
`searchIndex()` in `src/build.ts` writes a small JSON file per language. `search()` in `src/search.ts` requires every query word to begin some word in the entry, scores title matches higher and ignores accents using Unicode decomposition. It scans every entry, which is fine for dozens of entries; a large site would want an inverted index.

### 9. What did you do for accessibility that a tool cannot check?
The banner is re-inserted into a live region (`src/client/menu.ts`) because text present at load is not announced. The countdown can be paused and only the status line is a live region, so it is not read every second (`src/client/today.ts`). The calendar uses `aria-disabled` so focus is not lost at the last month (`showMonth()`), and Escape returns focus to the menu button. None of this has been checked by a person using a screen reader.

### 10. What happens without JavaScript?
`src/client/flag.ts` adds a `js` class before the page is drawn. CSS hides `.js-only` controls when the class is missing, and collapses the menu only when it is present. All months, the list view, all staff and all schedules are already in the HTML.

### 11. How do you keep the English and Spanish versions complete?
Interface words are checked by the compiler: `es` in `src/strings.ts` has the type of `en`, so a missing key fails `npm run typecheck`. Content is checked at build time: `Fields.translated()` requires each `_es` value when Spanish is listed in `school.yml`. Neither checks that the translation is good.

### 12. What would you improve next?
A workflow that publishes automatically and rebuilds on a schedule, so staff can edit files in the browser and lists stay current. Testing with screen reader users, in Safari and Firefox and on a real phone. Stable event IDs in `toIcs()`, since they now come from the date and order. Splitting `loadSite()` in `src/content.ts` into one function per file, because it is the longest function here.

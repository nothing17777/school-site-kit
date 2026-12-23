// Site search. The index is one small file that the service worker keeps for offline use.
import { search, type Entry } from '../search.ts';

const { t, lang } = JSON.parse(document.querySelector('#data')!.textContent!);
const input = document.querySelector<HTMLInputElement>('#q')!;
const list = document.querySelector('#results')!;
const count = document.querySelector('#search-count')!;
const root = document.documentElement.dataset.root || './';
const index: Promise<Entry[]> = fetch(`${root}assets/search-${lang}.json`).then((r) => r.json());

async function run() {
  const query = input.value.trim();
  const found = search(await index, query);
  if (query !== input.value.trim()) return; // the visitor has typed more since
  list.replaceChildren(...found.map((entry) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = entry.url;
    link.textContent = entry.title;
    const excerpt = document.createElement('p');
    excerpt.textContent = entry.text.length > 140 ? `${entry.text.slice(0, 140)}…` : entry.text;
    item.append(link, excerpt);
    return item;
  }));
  count.textContent = !query ? '' : found.length ? `${t.results}: ${found.length}` : t.noResults;
}

input.addEventListener('input', run);
input.form!.addEventListener('submit', (event) => event.preventDefault());

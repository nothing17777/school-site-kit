// Offline search: the build writes one small index per language and the browser scans it.
export type Entry = { url: string; title: string; text: string };

// "Menú" must be found by typing "menu": split accents off and drop them.
export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

const words = (text: string) => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Every typed word must start some word on the page. Title hits rank above body hits.
export function search(index: Entry[], query: string): Entry[] {
  const terms = words(query);
  if (!terms.length) return [];
  return index
    .map((entry) => {
      const title = words(entry.title);
      const body = words(entry.text);
      let score = 0;
      for (const term of terms) {
        if (title.some((w) => w.startsWith(term))) score += 10;
        else if (body.some((w) => w.startsWith(term))) score += 1;
        else return { entry, score: 0 };
      }
      return { entry, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.entry);
}

// Spelling-tolerant search for transliterated names: Moulai / Maulai / Mawlai,
// Syedi / Sayyidi and Hakimi / Hakeemi should all find each other.

export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[ʿʾ'’`]/g, "")
    .replace(/[^a-z0-9؀-ۿ]+/g, " ")
    .trim();
}

export function fold(token: string): string {
  return token
    .replace(/y/g, "i")
    .replace(/ou|ow|aw/g, "au")
    .replace(/ee|ie/g, "i")
    .replace(/oo/g, "u")
    .replace(/q/g, "k")
    .replace(/(.)\1+/g, "$1");
}

export const tokenize = (text: string) => normalize(text).split(" ").filter(Boolean).map(fold);

function withinEdits(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

function tokenScore(query: string, word: string): number {
  if (word === query) return 3;
  if (word.startsWith(query)) return 2.4;
  if (query.length >= 3 && word.includes(query)) return 1.6;
  const budget = query.length >= 7 ? 2 : query.length >= 4 ? 1 : 0;
  if (budget) {
    const head = word.slice(0, query.length + budget);
    if (withinEdits(query, word, budget) || withinEdits(query, head, budget)) return 1.2;
  }
  return 0;
}

export type SearchField<T> = { get: (item: T) => string | string[]; weight: number };

export type SearchIndex<T> = { items: T[]; tokens: { words: string[]; weight: number }[][]; boost: number[] };

// `boost` breaks ties between equally good matches, e.g. to prefer precisely located places.
export function buildIndex<T>(items: T[], fields: SearchField<T>[], boost?: (item: T) => number): SearchIndex<T> {
  return {
    items,
    boost: items.map((item) => boost?.(item) ?? 0),
    tokens: items.map((item) =>
      fields.map((f) => {
        const value = f.get(item);
        return { words: tokenize(Array.isArray(value) ? value.join(" ") : value), weight: f.weight };
      }),
    ),
  };
}

export function search<T>(index: SearchIndex<T>, query: string, limit = 8): T[] {
  const q = tokenize(query);
  if (q.length === 0) return [];
  const scored: { item: T; score: number }[] = [];

  index.items.forEach((item, i) => {
    let total = 0;
    for (const qt of q) {
      let best = 0;
      for (const field of index.tokens[i]) {
        for (const word of field.words) {
          const s = tokenScore(qt, word) * field.weight;
          if (s > best) best = s;
        }
      }
      if (best === 0) return;
      total += best;
    }
    scored.push({ item, score: total + index.boost[i] });
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.item);
}

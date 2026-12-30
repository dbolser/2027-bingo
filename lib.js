// Pure logic, no DOM: shared by the page and the tests.
export const SIZE = 4;

export function shuffle(items, random = Math.random) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function isPermutation(order, ids) {
  return Array.isArray(order) && order.length === ids.length &&
    new Set(order).size === ids.length && ids.every((id) => order.includes(id));
}

const range = [...Array(SIZE).keys()];
export const LINES = [
  ...range.map((r) => range.map((c) => r * SIZE + c)),
  ...range.map((c) => range.map((r) => r * SIZE + c)),
  range.map((i) => i * SIZE + i),
  range.map((i) => i * SIZE + (SIZE - 1 - i)),
];

export const completedLines = (order, stamped) =>
  LINES.filter((line) => line.every((i) => stamped.has(order[i])));

export const DAYS = 60;
export const MIN_POINTS = 2;

export function searchUrl(query, nowSeconds) {
  return "https://hn.algolia.com/api/v1/search_by_date?" + new URLSearchParams({
    query,
    tags: "story",
    restrictSearchableAttributes: "title",
    typoTolerance: "false",
    hitsPerPage: "30",
    numericFilters: `created_at_i>${nowSeconds - DAYS * 86400},points>=${MIN_POINTS}`,
  });
}

// Raw API hits -> clean, relevant, de-duplicated stories, newest first.
export function toStories(hits, square) {
  const seen = new Set();
  return hits
    .filter((h) => h.title && square.match.test(h.title) && !/^(show|ask|launch|tell) hn\b/i.test(h.title))
    .sort((a, b) => b.created_at_i - a.created_at_i)
    .filter((h) => {
      const key = h.title.toLowerCase().replace(/\W+/g, " ").trim();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((h) => {
      const comments = `https://news.ycombinator.com/item?id=${encodeURIComponent(h.objectID)}`;
      const link = /^https?:\/\//i.test(h.url ?? "") && URL.canParse(h.url) ? h.url : comments;
      return {
        title: h.title, url: link, comments, time: h.created_at_i, points: h.points ?? 0,
        site: new URL(link).hostname.replace(/^www\./, ""), square: square.id,
      };
    });
}

// Promise.all with a limit on how many run at once.
export async function pool(tasks, limit) {
  const queue = tasks.entries(), results = Array(tasks.length);
  await Promise.all(Array.from({ length: limit }, async () => {
    for (const [i, task] of queue) results[i] = await task();
  }));
  return results;
}

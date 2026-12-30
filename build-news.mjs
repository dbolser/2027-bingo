// Collects headlines for every square into news.json. Run by .github/workflows/site.yml.
import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { SQUARES } from "./squares.js";
import { DAYS, searchUrl, toStories, pool } from "./lib.js";

const FILE = new URL("news.json", import.meta.url);
const now = Math.floor(Date.now() / 1000);
const previous = await readFile(FILE, "utf8").then(JSON.parse, () => ({ stories: [] }));

async function search(query, attempts = 4) {
  for (let i = 1; ; i++) {
    try {
      const response = await fetch(searchUrl(query, now), { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()).hits;
    } catch (error) {
      if (i === attempts) throw new Error(`"${query}": ${error.message}`);
      await sleep(2000 * 2 ** i);
    }
  }
}

const failed = [];
const perSquare = await pool(SQUARES.filter((s) => !s.free).map((square) => async () => {
  try {
    const hits = [];
    for (const query of square.queries) {
      hits.push(...await search(query));
      await sleep(250); // stay well inside the API's rate limit
    }
    return toStories(hits, square);
  } catch (error) {
    // Keep what we had for this square rather than showing a gap.
    failed.push(square.id);
    console.error(`${square.id}: ${error.message}`);
    return previous.stories.filter((s) => s.square === square.id && s.time > now - DAYS * 86400);
  }
}), 3);

if (failed.length === perSquare.length) throw new Error("Every search failed; news.json left as it was.");
const stories = perSquare.flat().sort((a, b) => b.time - a.time);
await writeFile(FILE, JSON.stringify({ updated: now, stories }, null, 1) + "\n");
console.log(`${stories.length} stories; squares kept from last time: ${failed.join(", ") || "none"}`);

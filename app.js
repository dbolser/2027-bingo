import { SQUARES } from "./squares.js";
import { shuffle, isPermutation, completedLines } from "./lib.js";

const $ = (id) => document.getElementById(id);
const byId = new Map(SQUARES.map((s) => [s.id, s]));
const ids = [...byId.keys()];
const PAGE = 12; // stories shown at a time

// Storage can be blocked (private windows), so failures just mean "not remembered".
const load = (store, key) => { try { return JSON.parse(window[store].getItem(key)); } catch { return null; } };
const save = (store, key, value) => { try { window[store].setItem(key, JSON.stringify(value)); } catch {} };

// The layout lasts for the browser session; stamps last until you remove them.
let order = load("sessionStorage", "order");
if (!isPermutation(order, ids)) save("sessionStorage", "order", (order = shuffle(ids)));
const readStamps = () => {
  const saved = load("localStorage", "stamps");
  return Array.isArray(saved) ? new Set(["free", ...saved.filter((id) => byId.has(id))]) : null;
};
let stamped = readStamps() ?? new Set(["free"]);

let selected = null, stories = [], shown = PAGE, newsState = "loading";

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const buttons = new Map(order.map((id) => {
  const { text } = byId.get(id);
  const button = el("button", { type: "button", className: "square" }, el("span", { textContent: text }));
  button.classList.add(text.length > 60 ? "xlong" : text.length > 32 ? "long" : text.length < 18 ? "short" : "medium");
  button.dataset.id = id;
  button.onclick = () => { selected = selected === id ? null : id; shown = PAGE; render(); };
  return [id, button];
}));
$("grid").append(...buttons.values());

function renderCard() {
  const lines = completedLines(order, stamped);
  const inLine = new Set(lines.flat().map((i) => order[i]));
  for (const [id, button] of buttons) {
    button.setAttribute("aria-pressed", id === selected);
    button.setAttribute("aria-label", byId.get(id).text + (inLine.has(id) ? " (stamped, in a winning line)" : stamped.has(id) ? " (stamped)" : ""));
    button.classList.toggle("stamped", stamped.has(id));
    button.classList.toggle("line", inLine.has(id));
  }
  const count = `${stamped.size} of ${ids.length} stamped`;
  $("status").textContent = lines.length
    ? `BINGO${lines.length > 1 ? ` ×${lines.length}` : ""}! ${count}.`
    : selected ? count + "." : `${count}. Tap a square for its headlines.`;
  $("stamp").hidden = !selected || byId.get(selected).free;
  $("stamp").textContent = stamped.has(selected) ? "Remove stamp" : "It happened";
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
const timeFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function storyItem(s) {
  const meta = el("div", { className: "meta" },
    `${dateFormat.format(s.time * 1000)} · ${s.site} · `,
    el("a", { href: s.comments, target: "_blank", rel: "noopener", textContent: "discussion" }));
  if (!selected) meta.append(" · ", el("span", { className: "tag", textContent: byId.get(s.square).text }));
  return el("li", {},
    el("a", { className: "title", href: s.url, target: "_blank", rel: "noopener", textContent: s.title }), meta);
}

function renderNews() {
  const square = byId.get(selected);
  let list = stories.filter((s) => s.square === selected);
  if (!selected) { // a story can match several squares: list it once
    const seen = new Set();
    list = stories.filter((s) => !seen.has(s.comments) && seen.add(s.comments));
  }
  $("news-title").textContent = square ? square.text : "In the news";
  $("all").hidden = !selected;
  $("stories").replaceChildren(...list.slice(0, shown).map(storyItem));
  $("more").hidden = list.length <= shown;
  const note = square?.free ? "This one is on the house."
    : newsState === "loading" ? "Fetching headlines…"
    : newsState === "failed" ? "Couldn't load the headlines. Reload to try again."
    : !list.length ? "No headlines yet." : "";
  $("news-note").textContent = note;
  $("news-note").hidden = !note;
}

function render() { renderCard(); renderNews(); }

$("stamp").onclick = () => {
  const remove = stamped.has(selected);
  stamped = readStamps() ?? stamped; // another tab may have stamped since
  if (remove) stamped.delete(selected); else stamped.add(selected);
  save("localStorage", "stamps", [...stamped]);
  renderCard();
};
window.addEventListener("storage", () => { stamped = readStamps() ?? new Set(["free"]); renderCard(); });
$("all").onclick = () => { selected = null; shown = PAGE; render(); $("news-title").focus(); };
$("more").onclick = () => {
  const first = shown;
  shown += PAGE;
  renderNews();
  $("stories").children[first]?.querySelector("a").focus();
};

render();
try {
  const response = await fetch("news.json", { cache: "no-cache" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const news = await response.json();
  stories = news.stories.filter((s) => byId.has(s.square));
  $("updated").textContent = `Updated ${timeFormat.format(news.updated * 1000)}.`;
  newsState = "ready";
} catch (error) {
  console.error(error);
  newsState = "failed";
}
renderNews();

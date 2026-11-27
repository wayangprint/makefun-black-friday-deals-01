// DealHunt Friday — the finder's behaviour: renders the deal cards from
// deals.js, and wires up search, category / store / discount filters and
// sorting. The current view is mirrored in the URL hash, so a filtered view
// can be linked to and reloaded. No network request is ever made: every
// deal is already in deals.js.

import { DEALS, SOURCES, CHECKED_AT } from "./deals.js";
import { saving, discountPct, money, signalOf, SORTS, SORT_LABELS } from "./verdict.js";

const grid = document.getElementById("deal-grid");
const countLine = document.getElementById("result-count");
const searchBox = document.getElementById("search");
const categoryRow = document.getElementById("category-chips");
const storeSelect = document.getElementById("store-filter");
const discountSelect = document.getElementById("discount-filter");
const sortSelect = document.getElementById("sort");
const clearButton = document.getElementById("clear-filters");

const CATEGORIES = [...new Set(DEALS.map((d) => d.category))].sort();
const STORES = [...new Set(DEALS.map((d) => d.store))].sort();
const DISCOUNT_STEPS = [
  { value: 0, label: "Any discount" },
  { value: 20, label: "20% off or more" },
  { value: 40, label: "40% off or more" },
  { value: 50, label: "50% off or more" },
];

// A short monogram for a card's picture tile: the product's initials on a
// gradient picked from its category, so no product photo is ever needed.
const CATEGORY_HUES = {
  Audio: 262,
  Laptops: 210,
  TVs: 190,
  Wearables: 330,
  "Smart Home": 150,
  Kitchen: 28,
  "Home & Care": 45,
  "Toys & LEGO": 0,
  "Tablets & Readers": 280,
};

function initials(name) {
  const words = name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  return (words[0][0] + (words[1] ? words[1][0] : words[0][1] || "")).toUpperCase();
}

function stateFromHash() {
  const state = { q: "", cat: "All", store: "All", min: 0, sort: "best-deal" };
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("q")) state.q = params.get("q");
  if (params.get("cat") && (params.get("cat") === "All" || CATEGORIES.includes(params.get("cat")))) state.cat = params.get("cat");
  if (params.get("store") && (params.get("store") === "All" || STORES.includes(params.get("store")))) state.store = params.get("store");
  const min = Number(params.get("min"));
  if ([0, 20, 40, 50].includes(min)) state.min = min;
  if (params.get("sort") && SORTS[params.get("sort")]) state.sort = params.get("sort");
  return state;
}

const state = stateFromHash();

function stateToHash() {
  const params = new URLSearchParams();
  if (state.q) params.set("q", state.q);
  if (state.cat !== "All") params.set("cat", state.cat);
  if (state.store !== "All") params.set("store", state.store);
  if (state.min) params.set("min", String(state.min));
  if (state.sort !== "best-deal") params.set("sort", state.sort);
  const next = params.toString();
  history.replaceState(null, "", next ? "#" + next : location.pathname + location.search);
}

function matches(deal) {
  if (state.cat !== "All" && deal.category !== state.cat) return false;
  if (state.store !== "All" && deal.store !== state.store) return false;
  if (discountPct(deal) < state.min) return false;
  if (state.q) {
    const hay = (deal.name + " " + deal.store + " " + deal.category).toLowerCase();
    if (!hay.includes(state.q.toLowerCase())) return false;
  }
  return true;
}

function cardHtml(deal) {
  const signal = signalOf(deal);
  const source = SOURCES[deal.source];
  const hue = CATEGORY_HUES[deal.category] ?? 220;
  const compare = deal.alsoAt
    ? deal.alsoAt.sale < deal.sale
      ? `<p class="also">Also at ${deal.alsoAt.store}: <strong>${money(deal.alsoAt.sale)}</strong> — cheaper there, check that one first.</p>`
      : `<p class="also">Also at ${deal.alsoAt.store}: <strong>${money(deal.alsoAt.sale)}</strong> — this one is cheaper.</p>`
    : "";
  return `<article class="card" data-id="${deal.id}">
    <div class="thumb" style="--hue:${hue}" aria-hidden="true"><span>${initials(deal.name)}</span></div>
    <div class="card-body">
      <p class="card-top"><span class="store">${deal.store}</span><span class="category">${deal.category}</span></p>
      <h2>${deal.name}</h2>
      <p class="prices"><span class="sale">${money(deal.sale)}</span>
        <span class="was">${money(deal.was)}</span>
        <span class="pct">−${discountPct(deal)}%</span></p>
      <p class="save">You save ${money(saving(deal))}</p>
      <p class="signal ${signal.className}"><strong>${signal.label}</strong> — ${signal.short}</p>
      <p class="evidence">${deal.evidence}</p>
      ${compare}
      <p class="checked">Checked ${CHECKED_AT} · Source: <a href="${source.url}" target="_blank" rel="noopener">${source.name}</a></p>
      <a class="cta" href="${deal.url}" target="_blank" rel="noopener">View at ${deal.store} ↗</a>
    </div>
  </article>`;
}

function renderStats() {
  const totalSaving = DEALS.reduce((sum, d) => sum + saving(d), 0);
  const best = Math.max(...DEALS.map(discountPct));
  const newLows = DEALS.filter((d) => d.signal === "new-low").length;
  document.getElementById("stat-deals").textContent = String(DEALS.length);
  document.getElementById("stat-stores").textContent = String(STORES.length);
  document.getElementById("stat-saving").textContent = money(totalSaving);
  document.getElementById("stat-best").textContent = "−" + best + "%";
  document.getElementById("stat-newlows").textContent = String(newLows);
}

function renderChips() {
  categoryRow.innerHTML = ["All", ...CATEGORIES]
    .map(
      (cat) =>
        `<button type="button" class="chip${state.cat === cat ? " active" : ""}" data-cat="${cat}" aria-pressed="${state.cat === cat}">${cat}</button>`,
    )
    .join("");
  categoryRow.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      state.cat = chip.dataset.cat;
      stateToHash();
      render();
    });
  });
}

function render() {
  const shown = DEALS.filter(matches).sort(SORTS[state.sort]);
  grid.innerHTML = shown.length
    ? shown.map(cardHtml).join("")
    : `<p class="empty">No deals match those filters. <button type="button" id="empty-clear">Clear the filters</button> to see all ${DEALS.length} deals.</p>`;
  const emptyClear = document.getElementById("empty-clear");
  if (emptyClear) emptyClear.addEventListener("click", clearFilters);
  countLine.textContent = shown.length === DEALS.length
    ? `Showing all ${DEALS.length} deals`
    : `Showing ${shown.length} of ${DEALS.length} deals`;
  renderChips();
  searchBox.value = state.q;
  storeSelect.value = state.store;
  discountSelect.value = String(state.min);
  sortSelect.value = state.sort;
}

function clearFilters() {
  state.q = "";
  state.cat = "All";
  state.store = "All";
  state.min = 0;
  state.sort = "best-deal";
  stateToHash();
  render();
}

function fillSelects() {
  storeSelect.innerHTML =
    `<option value="All">All stores</option>` +
    STORES.map((s) => `<option value="${s}">${s}</option>`).join("");
  discountSelect.innerHTML = DISCOUNT_STEPS.map(
    (step) => `<option value="${step.value}">${step.label}</option>`,
  ).join("");
  sortSelect.innerHTML = Object.entries(SORT_LABELS)
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join("");
}

fillSelects();
renderStats();

searchBox.addEventListener("input", () => {
  state.q = searchBox.value.trim();
  stateToHash();
  render();
});
storeSelect.addEventListener("change", () => {
  state.store = storeSelect.value;
  stateToHash();
  render();
});
discountSelect.addEventListener("change", () => {
  state.min = Number(discountSelect.value);
  stateToHash();
  render();
});
sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  stateToHash();
  render();
});
clearButton.addEventListener("click", clearFilters);
window.addEventListener("hashchange", () => {
  Object.assign(state, stateFromHash());
  render();
});

render();

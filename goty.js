import { applySiteTheme, normalizeThemeSettings } from "./theme-system.js";
import { AWARD_NOMINEES, GOTY_CATEGORIES } from "./goty-data.js";
import { publicGotyPoster, waitForPublicPoster, downloadPublicPoster } from "./goty-poster.js";
import { gotyYearForDate, gotyThemeForYear, normalizeGotyYearThemes } from "./goty-theme.js";

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = "gamelist:public-goty:v1";
const currentYear = new Date().getFullYear();
const readStored = key => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } };
const saved = readStored(STORAGE_KEY) || {};
let site = readStored("gamelist:settings:v1") || {};
const validYear = year => Number.isInteger(Number(year)) && Number(year) >= 2014 && Number(year) <= currentYear;
let year = validYear(saved.year) ? String(saved.year) : gotyYearForDate();
let themeStyle = saved.themeStyle === year ? year : "default";
const themeSettings = () => ({ ...site, theme: themeStyle === year ? "custom" : site.theme, customTheme: themeStyle === year ? gotyThemeForYear({ ...site, gotyForceDefaultTheme: false }, year) : normalizeThemeSettings(site) });
const years = saved.years && typeof saved.years === "object" && !Array.isArray(saved.years) ? saved.years : {};
let activeCategory = "";
let searchTimer;
let searchController;
let searchGeneration = 0;
let paintGeneration = 0;
let painting = Promise.resolve();
const frame = $("#poster");
const resizePreview = () => { frame.style.transform = `scale(${$(".goty-poster-preview").clientWidth / 1920})`; };
new ResizeObserver(resizePreview).observe($(".goty-poster-preview"));
const html = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const picks = () => years[year] && typeof years[year] === "object" ? years[year] : (years[year] = {});
const selected = () => GOTY_CATEGORIES.filter(([key]) => picks()[key]?.title);
const coverUrl = game => {
  try {
    const url = new URL(game.cover);
    return url.protocol === "https:" && url.hostname === "images.igdb.com" && url.pathname.startsWith("/igdb/image/upload/") ? "/api/cover?src=" + encodeURIComponent(url.href) : "";
  } catch { return ""; }
};

for (let item = currentYear; item >= 2014; item--) $("#year").add(new Option(String(item), String(item)));
$("#year").value = year;
syncThemeOptions();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ year, themeStyle, years })); }
  catch { $("#status").textContent = "Device storage is unavailable. You can still download your image."; }
}

function syncThemeOptions() {
  const annual = normalizeGotyYearThemes(site.gotyYearThemes).find(row => row.year === year);
  $("#theme").replaceChildren(new Option("Default", "default"));
  if (annual) $("#theme").add(new Option(`GameAwards ${year}`, year));
  if (!annual || themeStyle !== year) themeStyle = "default";
  $("#theme").value = themeStyle;
}

function applyTheme() {
  const theme = applySiteTheme(themeSettings());
  if (!site.defaultOwner) $(".brand span").textContent = "Gamelist";
  document.title = `My Games of the Year ${year} · Gamelist`;
  document.documentElement.style.setProperty("--landing-color", theme.mainColor);
  const rgb = theme.mainColor.slice(1).match(/../g).map(value => Number.parseInt(value, 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  document.documentElement.style.setProperty("--goty-button-ink", rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722 > .18 ? "#151925" : "#ffffff");
}

function render() {
  $("#headingYear").textContent = year;
  document.title = `My Games of the Year ${year} · Gamelist`;
  $("#pickCount").textContent = `${selected().length} / 7`;
  $("#picks").innerHTML = GOTY_CATEGORIES.map(([key, label]) => {
    const game = picks()[key];
    const cover = game && coverUrl(game);
    return `<article class="goty-pick"><button class="goty-pick-main" type="button" data-pick="${key}" aria-label="${html(label + ': ' + (game?.title || 'Choose a game'))}">
      ${cover ? `<img class="goty-pick-cover" src="${html(cover)}" alt="">` : '<span class="goty-pick-cover" aria-hidden="true">+</span>'}
      <span class="goty-pick-copy"><small>${label}</small><strong>${html(game?.title || "Choose a game +")}</strong></span></button>
      ${game?.title ? `<button class="icon-button goty-remove" type="button" data-remove="${key}" aria-label="Remove ${html(label)} pick">×</button>` : ""}</article>`;
  }).join("");
  $("#download").disabled = true;
  painting = paint();
}

$("#picks").addEventListener("click", event => {
  const pick = event.target.closest("[data-pick]");
  if (pick) openPicker(pick.dataset.pick);
  const remove = event.target.closest("[data-remove]");
  if (remove) { delete picks()[remove.dataset.remove]; save(); render(); }
});

function openPicker(key) {
  activeCategory = key;
  $("#pickerTitle").textContent = GOTY_CATEGORIES.find(([id]) => id === key)[1];
  $("#search").value = "";
  $("#picker").showModal();
  $("#search").focus();
  loadResults("");
}

$("#closePicker").addEventListener("click", () => $("#picker").close());
$("#picker").addEventListener("click", event => { if (event.target === $("#picker")) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
$("#picker").addEventListener("close", () => { clearTimeout(searchTimer); searchGeneration++; searchController?.abort(); });
$("#search").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchGeneration++;
  searchController?.abort();
  $("#results").replaceChildren();
  $("#searchStatus").textContent = "";
  searchTimer = setTimeout(() => loadResults($("#search").value.trim()), 300);
});

async function loadResults(query) {
  const generation = ++searchGeneration;
  searchController?.abort();
  searchController = new AbortController();
  $("#results").replaceChildren();
  const award = AWARD_NOMINEES[year];
  const awardCategory = GOTY_CATEGORIES.find(([key]) => key === activeCategory)[2];
  $("#suggestionNote").innerHTML = !query && awardCategory && award
    ? `Suggestions from ${year}’s <a href="${html(award.source)}" target="_blank" rel="noopener">The Game Awards · ${html(awardCategory)}</a>. These are starting points for your personal pick.`
    : activeCategory === "disappointment" && !query ? "This one is personal. Search for a game that didn’t live up to your hopes." : "Search for any game you played, including older releases.";
  if (!query && (!award || !awardCategory)) { $("#searchStatus").textContent = awardCategory ? "No nominee suggestions are available for this year. Search for your own pick." : ""; return; }
  if (query && query.length < 2) { $("#searchStatus").textContent = "Type at least two characters."; return; }
  $("#searchStatus").textContent = "Finding games…";
  try {
    const response = await fetch("/api/goty?" + new URLSearchParams({ year, category: activeCategory, q: query }), { signal: searchController.signal });
    const data = await response.json();
    if (generation !== searchGeneration) return;
    if (!response.ok) throw new Error(data.error || "Game search is unavailable. Please try again.");
    $("#searchStatus").textContent = data.results?.length ? "" : "No matching games found. Try another title.";
    for (const game of data.results || []) {
      const button = document.createElement("button");
      button.className = "goty-result";
      button.type = "button";
      const cover = coverUrl(game);
      button.innerHTML = `${cover ? `<img src="${html(cover)}" alt="" loading="lazy">` : '<span class="goty-result-placeholder"></span>'}<strong>${html(game.title)}</strong><small>${html(game.year)}</small>`;
      button.addEventListener("click", () => { picks()[activeCategory] = game; save(); render(); $("#picker").close(); });
      $("#results").append(button);
    }
  } catch (error) {
    if (generation === searchGeneration && error.name !== "AbortError") $("#searchStatus").textContent = error.message;
  }
}

$("#year").addEventListener("change", event => { year = event.target.value; syncThemeOptions(); applyTheme(); save(); render(); });
$("#theme").addEventListener("change", event => { themeStyle = event.target.value; applyTheme(); save(); render(); });
$("#reset").addEventListener("click", () => { years[year] = {}; save(); render(); });

async function paint() {
  const generation = ++paintGeneration;
  const rows = selected().map(([key, label]) => ({ label, game: picks()[key] }));
  try {
    const { markup, missing } = await publicGotyPoster({ year, rows, settings: themeSettings(), coverUrl });
    if (generation !== paintGeneration) return;
    await waitForPublicPoster(frame, markup);
    if (generation !== paintGeneration) return;
    resizePreview();
    $("#status").textContent = missing ? "Some artwork couldn’t load; those picks use a placeholder. Your image is ready to download." : rows.length ? "Your image is ready to download." : "Choose a category to start your image.";
    $("#download").disabled = rows.length === 0;
  } catch {
    if (generation === paintGeneration) $("#status").textContent = "Could not prepare your image. Change a pick to try again.";
  }
}

$("#download").addEventListener("click", async () => {
  const button = $("#download");
  button.disabled = true;
  button.textContent = "Preparing PNG…";
  try {
    await painting;
    await downloadPublicPoster(frame, `my-games-of-the-year-${year}.png`);
    $("#status").textContent = "Your PNG has been downloaded.";
  } catch (error) { $("#status").textContent = error.message; }
  finally { button.disabled = selected().length === 0; button.textContent = "Download PNG ↓"; }
});

applyTheme();
render();
$("#footerVersion").addEventListener("click", () => location.reload());
fetch("/version.json", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then(version => {
  if (!version?.version) return;
  const date = version.updatedAt ? new Date(version.updatedAt) : null;
  const stamp = date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "2-digit", timeZone: "Europe/Madrid" }).format(date).replace("/", ".") : "--.--";
  $("#footerVersion").textContent = `${version.version}.${stamp}`;
}).catch(() => {});

// Read the same published theme as the main page, including for first-time
// visitors. Public picks and the preset choice remain in their separate storage.
(async () => {
  try {
    const response = await fetch("/api/sync?settings=1", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const data = await response.json();
    if (!data.settings || typeof data.settings !== "object") return;
    site = data.settings;
    syncThemeOptions();
    applyTheme();
    render();
  } catch { /* Local settings also support offline previews. */ }
})();

import { applySiteTheme, normalizeThemeSettings } from "./theme-system.js";
import { AWARD_NOMINEES, GOTY_CATEGORIES } from "./goty-data.js";
import { publicGotyPoster, waitForPublicPoster, downloadPublicPoster } from "./goty-poster.js";
import { gotyYearForDate, gotyThemeForYear, normalizeGotyYearThemes } from "./goty-theme.js";

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = "gamelist:public-goty:v1";
const readStored = key => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } };
const saved = readStored(STORAGE_KEY) || {};
let site = readStored("gamelist:settings:v1") || {};
const year = gotyYearForDate();
let themeStyle = saved.imageThemeVersion === 2 && saved.themeYear === year && saved.themeStyle === "default" ? "default" : year;
const imageSettings = () => ({ ...site, theme: themeStyle === year ? "custom" : site.theme, customTheme: themeStyle === year ? gotyThemeForYear({ ...site, gotyForceDefaultTheme: false }, year) : normalizeThemeSettings(site) });
const years = saved.years && typeof saved.years === "object" && !Array.isArray(saved.years) ? saved.years : {};
let activeCategory = "";
let searchTimer;
let searchController;
let searchGeneration = 0;
let downloading = false;
const html = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const picks = () => years[year] && typeof years[year] === "object" ? years[year] : (years[year] = {});
const selected = () => GOTY_CATEGORIES.filter(([key]) => picks()[key]?.title);
const coverUrl = game => {
  try {
    if (/^data:image\//i.test(game.cover || "")) return game.cover;
    const url = new URL(game.cover, location.origin);
    if (url.origin === location.origin && url.pathname.startsWith("/assets/")) return url.href;
    const allowed = url.protocol === "https:" && ((url.hostname === "images.igdb.com" && url.pathname.startsWith("/igdb/image/upload/")) || (url.hostname === "howlongtobeat.com" && url.pathname.startsWith("/games/")));
    return allowed ? "/api/cover?src=" + encodeURIComponent(url.href) : "";
  } catch { return ""; }
};

syncThemeOptions();

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ year, themeStyle, themeYear: year, imageThemeVersion: 2, years })); }
  catch { $("#status").textContent = "Device storage is unavailable. You can still download your image."; }
}

function syncThemeOptions() {
  const annual = normalizeGotyYearThemes(site.gotyYearThemes).find(row => row.year === year);
  if (!annual || themeStyle !== year) themeStyle = "default";
  const choices = [{ value: "default", label: "Default" }, ...(annual ? [{ value: year, label: `GameAwards ${year}` }] : [])];
  $("#themeValue").textContent = choices.find(choice => choice.value === themeStyle).label;
  $("#themeMenu").innerHTML = choices.map(choice => `<button type="button" class="platform-logo-option ${choice.value === themeStyle ? "is-selected" : ""}" role="option" tabindex="-1" data-theme="${choice.value}" aria-selected="${choice.value === themeStyle}"><span class="platform-logo-choice platform-generic"><span class="platform-logo-choice-label">${html(choice.label)}</span></span></button>`).join("");
}

function closeThemeMenu() {
  $("#themeControl").classList.remove("is-open");
  $("#themeTrigger").setAttribute("aria-expanded", "false");
}

$("#themeTrigger").addEventListener("click", () => {
  const open = $("#themeControl").classList.toggle("is-open");
  $("#themeTrigger").setAttribute("aria-expanded", String(open));
});
$("#themeMenu").addEventListener("click", event => {
  const option = event.target.closest("[data-theme]");
  if (!option) return;
  themeStyle = option.dataset.theme;
  closeThemeMenu(); syncThemeOptions(); save();
  $("#themeTrigger").focus();
});
document.addEventListener("pointerdown", event => { if (!$("#themeControl").contains(event.target)) closeThemeMenu(); });
$("#themeControl").addEventListener("focusout", event => { if (!$("#themeControl").contains(event.relatedTarget)) closeThemeMenu(); });
$("#themeControl").addEventListener("keydown", event => {
  const options = [...$("#themeMenu").querySelectorAll("[role=option]")];
  if (event.key === "Escape") { event.preventDefault(); closeThemeMenu(); $("#themeTrigger").focus(); return; }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  $("#themeControl").classList.add("is-open"); $("#themeTrigger").setAttribute("aria-expanded", "true");
  let index = options.indexOf(document.activeElement);
  if (event.key === "Home") index = 0;
  else if (event.key === "End") index = options.length - 1;
  else if (index < 0) index = event.key === "ArrowDown" ? 0 : options.length - 1;
  else index = (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
  options[index]?.focus();
});

function applyTheme() {
  applySiteTheme(site);
  if (!site.defaultOwner) $(".brand span").textContent = "Gamelist";
  document.title = `My Games of the Year ${year} · Gamelist`;
}

function render() {
  $("#headingYear").textContent = year;
  $("#pickCount").textContent = `${selected().length} / 7`;
  $("#picks").innerHTML = GOTY_CATEGORIES.map(([key, label], index) => {
    const game = picks()[key];
    const cover = game && coverUrl(game);
    return `<article class="goty-card goty-public-card ${index === 6 ? "goty-card-centered-row-start" : ""}">
      <button class="goty-category-choice" type="button" data-pick="${key}" aria-label="${html(label + ': ' + (game?.title || 'Choose a game'))}">
        <span class="goty-category">${label}</span>
        <span class="goty-cover ${cover ? "" : "goty-empty-cover"}">${cover ? `<img src="${html(cover)}" alt="">` : '<span aria-hidden="true">+</span>'}</span>
        <strong class="goty-pick-title">${html(game?.title || "Choose a game")}</strong>
      </button>
      ${game?.title ? `<button class="icon-button goty-remove" type="button" data-remove="${key}" aria-label="Remove ${html(label)} pick">×</button>` : ""}
    </article>`;
  }).join("");
  $("#download").disabled = downloading || selected().length === 0;
  $("#status").textContent = selected().length ? "Ready to share your picks." : "Choose a category to start your image.";
}

function renderHero(data) {
  const records = new Map((data.games || []).map(game => [String(game.id), game]));
  const lists = data.settings?.gameOfTheYear || {};
  const orderedYears = [year, ...Object.keys(lists).filter(value => value !== year).sort().reverse()];
  let games = [];
  for (const listYear of orderedYears) {
    const ids = [...new Set(Object.values(lists[listYear]?.picks || {}))];
    games = ids.map(id => records.get(String(id))).filter(game => game && coverUrl(game));
    if (games.length) break;
  }
  $("#heroArt").hidden = games.length === 0;
  if (!games.length) return;
  const covers = Array.from({ length: Math.max(6, games.length) }, (_, index) => games[index % games.length]);
  $("#heroRing").innerHTML = covers.map((game, index) => `<figure class="goty-hero-cover" style="--cover-index:${index};--cover-count:${covers.length}"><img src="${html(coverUrl(game))}" alt="" decoding="async"></figure>`).join("");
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
      button.className = "goty-result ghost-button";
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

$("#reset").addEventListener("click", () => { years[year] = {}; save(); render(); });

$("#download").addEventListener("click", async () => {
  if (downloading || !selected().length) return;
  const button = $("#download");
  const rows = selected().map(([key, label]) => ({ label, game: picks()[key] }));
  const settings = imageSettings();
  downloading = true; button.disabled = true; button.querySelector("span").textContent = "Preparing your picks…";
  const frame = document.createElement("iframe");
  frame.className = "goty-export-frame"; frame.title = "Preparing picks image"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); frame.setAttribute("sandbox", "allow-same-origin");
  document.body.append(frame);
  try {
    await Promise.all(rows.map(async row => {
      if (row.game.metadataVersion) return;
      try {
        const response = await fetch("/api/goty?" + new URLSearchParams({ year, q: row.game.title }), { signal: AbortSignal.timeout(12000) });
        if (!response.ok) return;
        const data = await response.json();
        const match = data.results?.find(game => game.id === row.game.id);
        if (match) row.game = { ...row.game, ...match };
      } catch { /* Existing picks can still be shared while metadata is unavailable. */ }
    }));
    const { markup, missing } = await publicGotyPoster({ year, rows, settings, coverUrl });
    await waitForPublicPoster(frame, markup);
    await downloadPublicPoster(frame, `my-games-of-the-year-${year}.png`);
    $("#status").textContent = missing ? "Your picks have been downloaded. Some artwork was unavailable and uses a placeholder." : "Your picks have been downloaded.";
  } catch (error) { $("#status").textContent = error.message || "Could not prepare your picks. Please try again."; }
  finally { frame.remove(); downloading = false; button.disabled = selected().length === 0; button.querySelector("span").textContent = "Share your picks"; }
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
    const response = await fetch("/api/sync", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const data = await response.json();
    if (!data.settings || typeof data.settings !== "object") return;
    site = data.settings;
    syncThemeOptions();
    applyTheme();
    renderHero(data);
    render();
  } catch { /* Local settings also support offline previews. */ }
})();

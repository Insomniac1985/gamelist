import { applySiteTheme, normalizeThemeSettings } from "./theme-system.js";
import { AWARD_NOMINEES } from "./goty-data.js";
import { publicGotyPoster, waitForPublicPoster, publicPosterPngBlob } from "./goty-poster.js";
import { normalizeCategoryState, categoryCatalog, activeCategories, cleanCategoryTitle, MAX_GOTY_CATEGORIES, MAX_CUSTOM_CATEGORIES } from "./goty-category-state.js";
import { gotyYearForDate, gotyThemeForYear, normalizeGotyYearThemes } from "./goty-theme.js";
import { bindCardHoverSounds, setSoundsDisabled, setSessionSoundsEnabled, getSoundStatus } from "./card-hover-sound.js";
import { loadSvgAssets, svgAsset } from "./svg-assets.js";

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = "gamelist:public-goty:v1";
const readStored = key => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } };
const saved = readStored(STORAGE_KEY) || {};
let site = readStored("gamelist:settings:v1") || {};
const year = gotyYearForDate();
let themeStyle = saved.imageThemeVersion === 2 && saved.themeYear === year && saved.themeStyle === "default" ? "default" : year;
const imageSettings = () => ({ ...site, theme: themeStyle === year ? "custom" : site.theme, customTheme: themeStyle === year ? gotyThemeForYear({ ...site, gotyForceDefaultTheme: false }, year) : normalizeThemeSettings(site) });
const years = saved.years && typeof saved.years === "object" && !Array.isArray(saved.years) ? saved.years : {};
const categoryStates = saved.categoryStates && typeof saved.categoryStates === "object" ? saved.categoryStates : {};
let categoryState = normalizeCategoryState(categoryStates[year]);
let activeCategory = "";
let previewGeneration = 0;
let previewWork = Promise.resolve();
let searchTimer;
let searchController;
let searchGeneration = 0;
let downloading = false;
let shareRevision = 0;
let cachedShare = null;
let shareCloseTimer;
let soundIconsReady = false;
let heroGames = [];
let hostDisappointment = null;
let heroSignature = "";
const mobileLayout = matchMedia("(max-width:689px)");
const html = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const picks = () => years[year] && typeof years[year] === "object" ? years[year] : (years[year] = {});
const selected = () => activeCategories(categoryState).filter(([key]) => picks()[key]?.title);
const canShare = () => Boolean(picks().fun?.title) && selected().length <= MAX_GOTY_CATEGORIES;
const definition = key => categoryCatalog(categoryState).find(([id]) => id === key);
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
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ year, themeStyle, themeYear: year, imageThemeVersion: 2, years, categoryStates: { ...categoryStates, [year]: categoryState } })); }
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
  closeThemeMenu(); syncThemeOptions(); save(); render();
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
  setSoundsDisabled(site.disableSounds === true);
  renderSoundToggle();
  if (!site.defaultOwner) $(".brand span").textContent = "Gamelist";
  document.title = "Your games of the year";
}

function renderSoundToggle() {
  const button = $("#localSoundToggle");
  const muted = getSoundStatus().disabled;
  button.hidden = site.disableSounds === true;
  button.setAttribute("aria-pressed", String(!muted));
  button.title = muted ? "Enable sound for this session" : "Mute sound for this session";
  button.setAttribute("aria-label", button.title);
  if (soundIconsReady) button.innerHTML = svgAsset(muted ? "icons/actions/sound" : "icons/actions/sound-2");
}
bindCardHoverSounds(document);
loadSvgAssets().then(() => { soundIconsReady = true; renderSoundToggle(); }).catch(() => {});
$("#localSoundToggle").addEventListener("click", () => { setSessionSoundsEnabled(getSoundStatus().disabled); renderSoundToggle(); });

function render() {
  $("#headingYear").textContent = year;
  $("#picksHeading").textContent = "Make your picks";
  shareRevision++; cachedShare = null; closeShareMenu();
  $("#pickCount").textContent = `${selected().length} / ${MAX_GOTY_CATEGORIES}`;
  $("#download").disabled = downloading || !canShare();
  $("#status").textContent = canShare() ? "" : "Pick your most fun game to share your image.";
  renderHero();
  $("#mobilePicks").innerHTML = activeCategories(categoryState).map(([key, label]) => {
    const game = picks()[key]; const cover = game && coverUrl(game);
    return `<article class="goty-card goty-mobile-card"><button class="goty-category-choice" type="button" data-pick="${html(key)}" aria-label="${html(label + ': ' + (game?.title || 'Choose a game'))}"><span class="goty-category">${html(label)}</span><span class="goty-cover ${cover ? "" : "goty-empty-cover"}">${cover ? `<img src="${html(cover)}" alt="">` : '<span aria-hidden="true">+</span>'}</span><strong class="goty-pick-title">${html(game?.title || "Choose your pick")}</strong></button>${key !== "fun" ? `<button class="icon-button goty-remove" type="button" data-remove-category="${html(key)}" aria-label="Remove ${html(label)} category" data-sound-action="delete">×</button>` : ""}</article>`;
  }).join("") + (categoryState.active.length < MAX_GOTY_CATEGORIES ? '<article class="goty-card goty-mobile-card"><button class="goty-category-choice" type="button" data-add-category aria-label="Add categories"><span class="goty-category">ADD CATEGORY</span><span class="goty-cover goty-empty-cover"><span aria-hidden="true">+</span></span><strong class="goty-pick-title">Add a category</strong></button></article>' : "");
  const generation = ++previewGeneration;
  if (mobileLayout.matches) return;
  previewWork = previewWork.catch(() => {}).then(async () => {
    if (generation !== previewGeneration) return;
    try {
      const rows = activeCategories(categoryState).map(([key, label]) => ({ key, label, game: picks()[key] || null }));
      const { markup } = await publicGotyPoster({ year, rows, settings: imageSettings(), coverUrl, interactive: true });
      if (generation !== previewGeneration) return;
      const node = await waitForPublicPoster($("#pickingPoster"), markup);
      if (generation !== previewGeneration) return;
      for (const card of node.querySelectorAll("[data-choose]")) {
        card.addEventListener("click", () => openPicker(card.dataset.choose));
        card.addEventListener("keydown", event => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); openPicker(card.dataset.choose); } });
      }
      for (const button of node.querySelectorAll("[data-remove-category]")) button.addEventListener("click", () => removeCategory(button.dataset.removeCategory));
      for (const button of node.querySelectorAll("[data-add-category]")) button.addEventListener("click", openCategories);
      node.ownerDocument.addEventListener("wheel", event => {
        if (event.ctrlKey) return;
        event.preventDefault();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
        window.scrollBy({ top: event.deltaY * unit, behavior: "instant" });
        $("#pickingViewport").scrollBy({ left: event.deltaX * unit, behavior: "instant" });
      }, { passive: false });
      node.ownerDocument.addEventListener("pointerdown", () => { closeShareMenu(); closeThemeMenu(); }, { passive: true });
      bindCardHoverSounds(node.ownerDocument);
      resizePickingPoster();
    } catch { if (generation === previewGeneration) $("#status").textContent = "Could not prepare your image. Change a category to try again."; }
  });
}
mobileLayout.addEventListener("change", render);
$("#mobilePicks").addEventListener("click", event => {
  if (event.target.closest("[data-add-category]")) { openCategories(); return; }
  const remove = event.target.closest("[data-remove-category]");
  if (remove) { removeCategory(remove.dataset.removeCategory); return; }
  const pick = event.target.closest("[data-pick]"); if (pick) openPicker(pick.dataset.pick);
});

function resizePickingPoster() {
  const width = Math.max($("#pickingViewport").clientWidth, 960);
  $("#pickingSize").style.width = `${width}px`;
  $("#pickingSize").style.height = `${width * 1080 / 1920}px`;
  $("#pickingPoster").style.transform = `scale(${width / 1920})`;
}
new ResizeObserver(resizePickingPoster).observe($("#pickingViewport"));

function removeCategory(key) {
  if (key === "fun") return;
  categoryState.active = categoryState.active.filter(id => id !== key);
  if (key.startsWith("custom-")) { categoryState.custom = categoryState.custom.filter(row => row.key !== key); delete picks()[key]; }
  save(); render(); renderCategoryOptions();
}

function renderCategoryOptions() {
  $("#categoryCount").textContent = `${categoryState.active.length} / ${MAX_GOTY_CATEGORIES} categories`;
  $("#customCategoryCount").textContent = `${categoryState.custom.length} / ${MAX_CUSTOM_CATEGORIES} custom categories`;
  $("#categoryOptions").innerHTML = categoryCatalog(categoryState).map(([key, label]) => {
    const selected = categoryState.active.includes(key);
    const disabled = selected || categoryState.active.length >= MAX_GOTY_CATEGORIES;
    return `<button type="button" class="ghost-button goty-category-option ${selected ? "is-selected" : ""}" data-category-option="${html(key)}" ${disabled ? "disabled" : ""}><span>${html(label)}</span>${selected ? '<small>Selected</small>' : ""}</button>`;
  }).join("");
  $("#otherCategory").disabled = categoryState.active.length >= MAX_GOTY_CATEGORIES || categoryState.custom.length >= MAX_CUSTOM_CATEGORIES;
}
function openCategories() { renderCategoryOptions(); $("#categoryDialog").showModal(); }
$("#closeCategories").addEventListener("click", () => $("#categoryDialog").close());
$("#categoryOptions").addEventListener("click", event => {
  const button = event.target.closest("[data-category-option]");
  if (!button || button.disabled) return;
  const key = button.dataset.categoryOption;
  if (!categoryState.active.includes(key) && categoryState.active.length < MAX_GOTY_CATEGORIES) categoryState.active.push(key);
  save(); render(); renderCategoryOptions();
});

$("#otherCategory").addEventListener("click", () => { $("#customCategoryTitle").value = ""; $("#customCategoryError").textContent = ""; $("#customCategoryDialog").showModal(); $("#customCategoryTitle").focus(); });
$("#closeCustomCategory").addEventListener("click", () => $("#customCategoryDialog").close());
$("#customCategoryForm").addEventListener("submit", event => {
  event.preventDefault();
  const title = cleanCategoryTitle($("#customCategoryTitle").value);
  let error = "";
  if (!title) error = "Enter a category title.";
  else if (categoryState.active.length >= MAX_GOTY_CATEGORIES) error = "Choose up to 8 categories.";
  else if (categoryState.custom.length >= MAX_CUSTOM_CATEGORIES) error = "You can create up to 3 custom categories.";
  else if (categoryCatalog(categoryState).some(([, label]) => label.toLowerCase() === title.toLowerCase())) error = "That category already exists.";
  if (error) { $("#customCategoryError").textContent = error; return; }
  const key = `custom-${crypto.randomUUID()}`;
  categoryState.custom.push({ key, title }); categoryState.active.push(key);
  save(); render(); renderCategoryOptions(); $("#customCategoryDialog").close();
});

async function loadHero() {
  try {
    const response = await fetch("/api/goty?" + new URLSearchParams({ year, category: "fun" }), { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return;
    const data = await response.json();
    heroGames = (data.results || []).filter(game => coverUrl(game));
    renderHero();
  } catch { /* The trophy remains visible when nominee artwork is unavailable. */ }
}

function renderHero() {
  const normalized = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const sameGame = (a, b) => {
    if (!b) return false;
    const aId = String(a.igdbId || (/^igdb:/.test(a.id || "") ? a.id.slice(5) : ""));
    const bId = String(b.igdbId || (/^igdb:/.test(b.id || "") ? b.id.slice(5) : ""));
    if (aId && bId) return aId === bId;
    return normalized(a.title) === normalized(b.title);
  };
  const seenIds = new Set(), seenNames = new Set(), seenCovers = new Set();
  const games = heroGames.filter(game => {
    if (sameGame(game, hostDisappointment) || sameGame(game, picks().disappointment)) return false;
    const name = normalized(game.title);
    const cover = String(game.cover || "").split("?")[0].split("/").at(-1);
    if ((game.id && seenIds.has(game.id)) || (name && seenNames.has(name)) || (cover && seenCovers.has(cover))) return false;
    if (game.id) seenIds.add(game.id);
    if (name) seenNames.add(name);
    if (cover) seenCovers.add(cover);
    return true;
  });
  const signature = games.map(game => game.id || game.cover).join("|");
  if (signature === heroSignature) return;
  heroSignature = signature;
  $("#heroRing").innerHTML = games.map((game, index) => `<figure class="goty-hero-cover" style="--cover-index:${index};--cover-count:${games.length}"><img src="${html(coverUrl(game))}" alt="" decoding="async"></figure>`).join("");
}

function openPicker(key) {
  activeCategory = key;
  if (!definition(key)) return;
  $("#pickerTitle").textContent = definition(key)[1];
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
  const awardCategory = definition(activeCategory)?.[2];
  if (!query && (!award || !awardCategory || !award[activeCategory]?.length)) { $("#searchStatus").textContent = awardCategory ? "No nominee suggestions are available for this year. Search for your own pick." : ""; return; }
  if (query && query.length < 2) { $("#searchStatus").textContent = "Type at least two characters."; return; }
  $("#searchStatus").textContent = "Finding games…";
  try {
    const response = await fetch("/api/goty?" + new URLSearchParams({ year, category: activeCategory.startsWith("custom-") ? "custom" : activeCategory, q: query }), { signal: searchController.signal });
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

async function prepareShareImage() {
  if (cachedShare?.revision === shareRevision) return cachedShare.promise;
  const rows = selected().map(([key, label]) => ({ label, game: picks()[key] }));
  const settings = imageSettings();
  const promise = (async () => {
    const frame = document.createElement("iframe");
    frame.className = "goty-export-frame"; frame.title = "Preparing picks image"; frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); frame.setAttribute("sandbox", "allow-same-origin"); document.body.append(frame);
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
      return { blob: await publicPosterPngBlob(frame), missing };
    } finally { frame.remove(); }
  })();
  cachedShare = { revision: shareRevision, promise };
  try { return await promise; } catch (error) { if (cachedShare?.promise === promise) cachedShare = null; throw error; }
}

function closeShareMenu() {
  clearTimeout(shareCloseTimer);
  $("#shareControl").classList.remove("is-open"); $("#download").setAttribute("aria-expanded", "false");
}
function openShareMenu() {
  clearTimeout(shareCloseTimer);
  if (downloading || !canShare()) return;
  $("#shareControl").classList.add("is-open"); $("#download").setAttribute("aria-expanded", "true");
  $("[data-share-action=copy]").disabled = !navigator.clipboard?.write || typeof ClipboardItem === "undefined";
  $("[data-share-action=share]").hidden = !navigator.share;
  if (navigator.share) prepareShareImage().catch(() => {});
}
$("#shareControl").addEventListener("pointerenter", event => { if (event.pointerType !== "touch") openShareMenu(); });
$("#shareControl").addEventListener("pointerleave", () => { shareCloseTimer = setTimeout(closeShareMenu, 180); });
$("#download").addEventListener("click", event => {
  if ((event.pointerType === "touch" || event.detail === 0) && $("#shareControl").classList.contains("is-open")) closeShareMenu();
  else openShareMenu();
});
document.addEventListener("pointerdown", event => { if (!$("#shareControl").contains(event.target)) closeShareMenu(); });
$("#shareControl").addEventListener("focusout", event => { if (!$("#shareControl").contains(event.relatedTarget)) closeShareMenu(); });
$("#shareControl").addEventListener("keydown", event => {
  if (event.key === "Escape") { event.preventDefault(); closeShareMenu(); $("#download").focus(); return; }
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  event.preventDefault(); openShareMenu();
  const items = [...$("#shareMenu").querySelectorAll("button:not(:disabled):not([hidden])")];
  let index = items.indexOf(document.activeElement);
  if (event.key === "Home") index = 0;
  else if (event.key === "End") index = items.length - 1;
  else index = index < 0 ? (event.key === "ArrowDown" ? 0 : items.length - 1) : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
  items[index]?.focus();
});
$("#shareMenu").addEventListener("click", async event => {
  const option = event.target.closest("[data-share-action]");
  if (!option || option.disabled || downloading || !canShare()) return;
  const action = option.dataset.shareAction;
  closeShareMenu();
  const button = $("#download"); downloading = true; button.disabled = true; button.setAttribute("aria-busy", "true"); button.querySelector("span").textContent = "Preparing your picks…";
  try {
    const prepared = prepareShareImage();
    if (action === "copy") {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": prepared.then(result => result.blob) })]);
      $("#status").textContent = "Your image has been copied.";
    } else {
      const { blob, missing } = await prepared;
      if (action === "share") {
        await navigator.share({ title: `My Games of the Year ${year}`, files: [new File([blob], `my-games-of-the-year-${year}.png`, { type: "image/png" })] });
        $("#status").textContent = "Your image has been shared.";
      } else {
        const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `my-games-of-the-year-${year}.png`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
        $("#status").textContent = missing ? "Your picks have been downloaded. Some artwork was unavailable and uses a placeholder." : "Your picks have been downloaded.";
      }
    }
  } catch (error) { $("#status").textContent = error.name === "AbortError" ? "" : error.message || "Could not prepare your picks. Please try again."; }
  finally { downloading = false; button.disabled = !canShare(); button.removeAttribute("aria-busy"); button.querySelector("span").textContent = "Share your picks"; }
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
    const data = await window.gotySiteReady;
    if (!data) return;
    if (!data.settings || typeof data.settings !== "object") return;
    site = data.settings;
    const excludedId = site.gameOfTheYear?.[year]?.picks?.disappointment;
    hostDisappointment = (data.games || []).find(game => String(game.id) === String(excludedId)) || null;
    syncThemeOptions();
    applyTheme();
    render();
  } catch { /* Local settings also support offline previews. */ }
  finally {
    // Reveal the first frame with the published name and fonts already applied.
    await Promise.allSettled([document.fonts.load(getComputedStyle(document.body).font), document.fonts.load(getComputedStyle($("h1")).font)]);
    await document.fonts.ready;
    document.documentElement.classList.remove("goty-loading");
    loadHero();
  }
})();

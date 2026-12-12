import { applySiteTheme, resolveSiteTheme } from "./theme-system.js";
import { AWARD_NOMINEES, OFFICIAL_GOTY_CATEGORIES } from "./goty-data.js";
import { publicGotyPoster, waitForPublicPoster, publicPosterPngBlob, defaultGotyLogo } from "./goty-poster.js";
import { normalizeCategoryState, categoryCatalog, categoryChoices, activeCategories, cleanCategoryTitle, MAX_GOTY_CATEGORIES, MAX_CUSTOM_CATEGORIES } from "./goty-category-state.js";
import { gotyYearForDate, gotyThemeForYear } from "./goty-theme.js";
import { bindCardHoverSounds, setSoundsDisabled, setSessionSoundsEnabled, getSoundStatus } from "./card-hover-sound.js";
import { loadSvgAssets, svgAsset } from "./svg-assets.js";
import { createGotyNomineeCache } from "./goty-nominee-cache.js";

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = "gamelist:public-goty:v1";
const readStored = key => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } };
const saved = readStored(STORAGE_KEY) || {};
let site = readStored("gamelist:settings:v1") || {};
const year = gotyYearForDate();
const nomineeCache = createGotyNomineeCache({ year });
void nomineeCache.preload();
const BALLOT_STORAGE_KEY = "gamelist:public-goty-ballot:v1";
const storedBallot = readStored(BALLOT_STORAGE_KEY) || {};
const ballotYears = storedBallot.years && typeof storedBallot.years === "object" && !Array.isArray(storedBallot.years) ? storedBallot.years : {};
let retiredBallotRemoved = false;
for (const picks of Object.values(ballotYears)) {
  if (picks && typeof picks === "object" && Object.hasOwn(picks, "award-creation")) { delete picks["award-creation"]; retiredBallotRemoved = true; }
}
if (retiredBallotRemoved) { try { localStorage.setItem(BALLOT_STORAGE_KEY, JSON.stringify({ years:ballotYears })); } catch {} }
const ballotPicks = () => ballotYears[year] && typeof ballotYears[year] === "object" ? ballotYears[year] : (ballotYears[year] = {});
let ballotIndex = -1, ballotReturnToReview = false, ballotPreviewGeneration = 0;
const imageSettings = () => {
  const theme = gotyThemeForYear(site, year);
  return { ...site, theme: theme.gotyYearTheme ? "custom" : site.theme, customTheme: theme };
};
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
let soundIconsReady = false;
let heroGames = [];
let hostDisappointment = null;
let heroSignature = "";
let hostSignedIn = false;
let hostDataReady = false;
let hostSessionRevision = 0;
let landingBrandGeneration = 0, landingBrandReady = Promise.resolve();
const mobileLayout = matchMedia("(max-width:689px)");
// Match the main mobile header: hide after leaving the top, reveal at the top.
const mobileHeader = $(".goty-nav");
let headerScrollScheduled = false;
function updateMobileHeader() {
  headerScrollScheduled = false;
  if (document.querySelector("dialog[open]")) return;
  const hidden = mobileLayout.matches && scrollY >= 120 && !mobileHeader.contains(document.activeElement);
  mobileHeader.classList.toggle("is-scroll-hidden", hidden);
  mobileHeader.inert = hidden;
  syncDownloadVisibility();
}
window.addEventListener("scroll", () => {
  if (headerScrollScheduled) return;
  headerScrollScheduled = true;
  requestAnimationFrame(updateMobileHeader);
}, { passive:true });
mobileLayout.addEventListener("change", updateMobileHeader);

const html = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const picks = () => years[year] && typeof years[year] === "object" ? years[year] : (years[year] = {});
const selected = () => activeCategories(categoryState).filter(([key]) => picks()[key]?.title);
const canShare = () => Boolean(picks().fun?.title) && selected().length <= MAX_GOTY_CATEGORIES;
function syncDownloadVisibility() {
  $("#download").hidden = !canShare() || (mobileLayout.matches && !mobileHeader.classList.contains("is-scroll-hidden"));
}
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


function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ year, years, categoryStates: { ...categoryStates, [year]: categoryState } })); }
  catch { $("#status").textContent = "Device storage is unavailable. You can still download your image."; }
}

async function hostSessionActive() {
  try {
    const response = await fetch("/api/auth", { cache:"no-store", signal:AbortSignal.timeout(5000) });
    return response.ok && (await response.json()).ok === true;
  } catch { return false; }
}
function renderHostImport() {
  const button = $("#importHostPicks");
  button.hidden = !hostSignedIn || !hostDataReady;
  button.textContent = `Import yours, ${String(site.defaultOwner || "User").trim() || "User"}`;
}
async function refreshHostSession() {
  const revision = ++hostSessionRevision;
  const active = await hostSessionActive();
  if (revision !== hostSessionRevision) return false;
  hostSignedIn = active; renderHostImport();
  return active;
}
refreshHostSession();
window.addEventListener("storage", event => {
  if (event.key === "gamelist-editor-signal") refreshHostSession();
});
window.addEventListener("focus", refreshHostSession);
window.addEventListener("pageshow", event => { if (event.persisted) refreshHostSession(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshHostSession(); });
$("#importHostPicks").addEventListener("click", async () => {
  const button = $("#importHostPicks"), status = $("#hostImportStatus");
  button.disabled = true; button.setAttribute("aria-busy", "true");
  status.hidden = true;
  try {
    if (!await refreshHostSession()) throw new Error("Sign in to your Gamelist to import your picks.");
    const response = await fetch("/api/sync", { cache:"no-store", signal:AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Could not load your saved picks. Please try again.");
    const data = await response.json();
    if (!data.settings || !Array.isArray(data.games)) throw new Error("Could not load your saved picks. Please try again.");
    const games = new Map(data.games.filter(game => !game.deletedAt && game.title).map(game => [String(game.id), game]));
    const hostPicks = data.settings.gameOfTheYear?.[year]?.picks || {};
    let imported = 0, skipped = 0;
    for (const [hostKey, id] of Object.entries(hostPicks)) {
      const key = hostKey === "anticipated" ? "award-anticipated" : hostKey;
      const game = games.get(String(id));
      if (!game || !definition(key)) continue;
      if (!categoryState.active.includes(key)) {
        if (categoryState.active.length >= MAX_GOTY_CATEGORIES) { skipped++; continue; }
        categoryState.active.push(key);
      }
      picks()[key] = {
        id: /^\d+$/.test(String(game.igdbId || "")) ? `igdb:${game.igdbId}` : String(game.id),
        igdbId: game.igdbId, title:game.title, cover:game.cover || "",
        year:String(game.releaseDate || "").slice(0, 4) || game.year || "", releaseDate:game.releaseDate || "",
        developer:game.developer || "", publisher:game.publisher || "", genres:game.genres || [], tags:game.tags || [],
        metadataVersion:game.metadataVersion || 0,
      };
      imported++;
    }
    if (imported) { save(); render(); }
    status.textContent = imported ? `Imported ${imported} of your picks.` : `No saved GOTY picks for ${year} were imported.`;
    if (skipped) status.textContent += ` Make room in your 8 categories to import ${skipped} more.`;
  } catch (error) { status.textContent = error.message || "Could not import your picks. Please try again."; }
  finally { status.hidden = false; button.disabled = false; button.removeAttribute("aria-busy"); }
});

function applyTheme() {
  const theme = applySiteTheme({ ...site, defaultOwner: "", customTheme: { ...site.customTheme, bigLogo:false, gamelistIcon: "assets/branding/Icon.png" } });
  const generation = ++landingBrandGeneration;
  landingBrandReady = defaultGotyLogo(theme.mainColor).then(logo => {
    if (!logo || generation !== landingBrandGeneration) return;
    $(".brand-mark").src = logo;
    $("link[rel='icon']").href = logo;
  });
  setSoundsDisabled(site.disableSounds === true);
  renderSoundToggle();
  $(".brand span").textContent = "Gamelist";
  document.title = `My GOTYs ${year}`;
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
  $("#picksHeading").textContent = "Choose 'em";
  shareRevision++; cachedShare = null;
  $("#download").disabled = downloading || !canShare();
  syncDownloadVisibility();
  $("#status").textContent = "";
  renderHero();
  $("#mobilePicks").innerHTML = activeCategories(categoryState).map(([key, label]) => {
    const game = picks()[key]; const cover = game && coverUrl(game);
    return `<article class="goty-card goty-mobile-card${game ? "" : " goty-mobile-empty"}"><button class="goty-category-choice" type="button" data-pick="${html(key)}" aria-label="${html(label + ': ' + (game?.title || 'Choose a game'))}"><span class="goty-category">${html(label)}</span><span class="goty-cover ${cover ? "" : "goty-empty-cover"}">${cover ? `<img src="${html(cover)}" alt="">` : '<span aria-hidden="true">+</span>'}</span><strong class="goty-pick-title">${html(game?.title || "Choose your game")}</strong></button>${key !== "fun" || game ? `<button class="icon-button goty-remove" type="button" data-remove-category="${html(key)}" aria-label="${game ? "Clear " + html(game.title) + " from " + html(label) : "Remove " + html(label) + " category"}" data-sound-action="delete">×</button>` : ""}</article>`;
  }).join("") + (categoryState.active.length < MAX_GOTY_CATEGORIES ? '<article class="goty-card goty-mobile-card goty-add-card"><button class="goty-category-choice" type="button" data-add-category aria-label="Add categories"><span class="goty-cover goty-empty-cover"><span class="goty-add-content"><span class="goty-add-plus" aria-hidden="true">+</span><span>Add category</span></span></span></button></article>' : "");
  const generation = ++previewGeneration;
  if (mobileLayout.matches) return;
  previewWork = previewWork.catch(() => {}).then(async () => {
    if (generation !== previewGeneration) return;
    try {
      const rows = activeCategories(categoryState).map(([key, label]) => ({ key, label, game: picks()[key] || null }));
      const { markup } = await publicGotyPoster({ year, rows, settings: imageSettings(), coverUrl, interactive: true, controlColor: resolveSiteTheme(site).mainColor });
      if (generation !== previewGeneration) return;
      const node = await waitForPublicPoster($("#pickingPoster"), markup);
      if (generation !== previewGeneration) return;
      bindCategoryReordering(node);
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
      bindCardHoverSounds(node.ownerDocument);
      resizePickingPoster();
    } catch { if (generation === previewGeneration) $("#status").textContent = "Could not prepare your image. Change a category to try again."; }
  });
}
mobileLayout.addEventListener("change", render);
$("#mobilePicks").addEventListener("click", event => {
  if (event.target.closest("[data-add-category]")) { openCategories(); return; }
  const remove = event.target.closest("[data-remove-category]");
  if (remove) {
    removeCategory(remove.dataset.removeCategory);
    return;
  }
  const pick = event.target.closest("[data-pick]"); if (pick) openPicker(pick.dataset.pick);
});

function resizePickingPoster() {
  const width = Math.max($("#pickingViewport").clientWidth, 960);
  $("#pickingSize").style.width = `${width}px`;
  $("#pickingSize").style.height = `${width * 1080 / 1920}px`;
  $("#pickingPoster").style.transform = `scale(${width / 1920})`;
}
new ResizeObserver(resizePickingPoster).observe($("#pickingViewport"));

function moveCategory(key, targetKey) {
  if (mobileLayout.matches || key === targetKey) return;
  const from = categoryState.active.indexOf(key), to = categoryState.active.indexOf(targetKey);
  if (from < 0 || to < 0) return;
  categoryState.active.splice(from, 1);
  categoryState.active.splice(to, 0, key);
  save(); render();
}

function bindCategoryReordering(node) {
  let drag = null, suppressClick = false;
  const doc = node.ownerDocument;
  const items = [...node.querySelectorAll("[data-category]")];
  const clearTargets = () => items.forEach(item => item.classList.remove("is-drop-target"));
  node.addEventListener("dragstart", event => event.preventDefault());
  doc.addEventListener("click", event => {
    if (!suppressClick) return;
    suppressClick = false; event.preventDefault(); event.stopImmediatePropagation();
  }, true);
  node.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (mobileLayout.matches || event.pointerType !== "mouse" || event.button !== 0 || event.target.closest("button")) return;
    const item = event.target.closest("[data-category]");
    if (item) {
      event.preventDefault();
      drag = { item, id:event.pointerId, x:event.clientX, y:event.clientY, active:false, target:null };
    }
  });
  doc.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
    if (!drag.active) {
      const bounds = drag.item.getBoundingClientRect();
      drag.offsetX = drag.x - bounds.left; drag.offsetY = drag.y - bounds.top;
      drag.ghost = drag.item.cloneNode(true);
      drag.ghost.removeAttribute("data-category");
      drag.ghost.classList.add("goty-drag-ghost");
      drag.ghost.setAttribute("aria-hidden", "true"); drag.ghost.inert = true;
      drag.ghost.querySelector(".goty-export-remove")?.remove();
      for (const element of drag.ghost.querySelectorAll("[data-choose],[tabindex]")) {
        element.removeAttribute("data-choose"); element.removeAttribute("tabindex");
      }
      drag.ghost.style.width = `${bounds.width}px`; drag.ghost.style.height = `${bounds.height}px`;
      doc.body.append(drag.ghost);
      node.classList.add("is-reordering");
      drag.item.querySelector(".goty-export-category").focus({ preventScroll:true });
      drag.active = true; drag.item.setPointerCapture(event.pointerId); drag.item.classList.add("is-dragging");
    }
    event.preventDefault();
    drag.ghost.style.left = `${event.clientX - drag.offsetX}px`;
    drag.ghost.style.top = `${event.clientY - drag.offsetY}px`;
    clearTargets();
    drag.target = doc.elementFromPoint(event.clientX, event.clientY)?.closest("[data-category]");
    if (drag.target !== drag.item) drag.target?.classList.add("is-drop-target");
  });
  const endDrag = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const current = drag; drag = null;
    current.ghost?.remove(); node.classList.remove("is-reordering");
    clearTargets(); current.item.classList.remove("is-dragging");
    if (current.item.hasPointerCapture(event.pointerId)) current.item.releasePointerCapture(event.pointerId);
    if (!current.active) return;
    suppressClick = true;
    if (event.type === "pointerup" && current.target) moveCategory(current.item.dataset.category, current.target.dataset.category);
  };
  doc.addEventListener("pointerup", endDrag);
  doc.addEventListener("pointercancel", endDrag);
  doc.addEventListener("lostpointercapture", endDrag);
  doc.addEventListener("keydown", event => {
    if (event.key === "Escape" && drag?.active) {
      event.preventDefault(); endDrag({ pointerId:drag.id, type:"pointercancel" });
    }
  });
  doc.defaultView.addEventListener("blur", () => {
    if (drag) endDrag({ pointerId:drag.id, type:"pointercancel" });
  });
  for (const item of items) {
    for (const image of item.querySelectorAll("img")) image.draggable = false;
    const heading = item.querySelector(".goty-export-category");
    heading.tabIndex = 0;
    heading.title = "Drag to reorder, or use Alt + Left / Right";
    heading.addEventListener("keydown", event => {
      if (!event.altKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const index = categoryState.active.indexOf(item.dataset.category);
      const target = categoryState.active[index + (event.key === "ArrowLeft" ? -1 : 1)];
      if (target) {
        moveCategory(item.dataset.category, target);
        previewWork.then(() => $("#pickingPoster").contentDocument?.querySelector(`[data-category="${item.dataset.category}"] .goty-export-category`)?.focus());
      }
    });
  }
}

function removeCategory(key) {
  if (picks()[key]) { delete picks()[key]; save(); render(); return; }
  if (key === "fun") return;
  categoryState.active = categoryState.active.filter(id => id !== key);
  if (key.startsWith("custom-")) { categoryState.custom = categoryState.custom.filter(row => row.key !== key); delete picks()[key]; }
  save(); render(); renderCategoryOptions();
}

function renderCategoryOptions() {
  $("#categoryCount").textContent = `${categoryState.active.length} / ${MAX_GOTY_CATEGORIES} categories`;
  $("#customCategoryCount").textContent = `${categoryState.custom.length} / ${MAX_CUSTOM_CATEGORIES} custom categories`;
  $("#categoryOptions").innerHTML = categoryChoices(categoryState).map(([key, label]) => {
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
    const data = await nomineeCache.get("fun");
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
  const chosenGames = selected().filter(([key]) => key !== "disappointment").map(([key]) => picks()[key]).filter(game => coverUrl(game));
  const source = chosenGames.length ? chosenGames : heroGames;
  const seenIds = new Set(), seenNames = new Set(), seenCovers = new Set();
  const games = source.filter(game => {
    if ((!chosenGames.length && sameGame(game, hostDisappointment)) || sameGame(game, picks().disappointment)) return false;
    const name = normalized(game.title);
    const cover = String(game.cover || "").split("?")[0].split("/").at(-1);
    if ((game.id && seenIds.has(game.id)) || (name && seenNames.has(name)) || (cover && seenCovers.has(cover))) return false;
    if (game.id) seenIds.add(game.id);
    if (name) seenNames.add(name);
    if (cover) seenCovers.add(cover);
    return true;
  });
  const signature = JSON.stringify(games.map(game => [game.id || game.title, game.cover]));
  if (signature === heroSignature) return;
  heroSignature = signature;
  $("#heroRing").innerHTML = games.map((game, index) => `<figure class="goty-hero-cover" style="--cover-index:${index};--cover-count:${games.length}"><img src="${html(coverUrl(game))}" alt="" decoding="async" draggable="false"></figure>`).join("");
}

const heroSwipeArea = $("#heroArt");
let heroDrag = null;
let heroMomentum = 0;
const wrapHeroTime = (time, duration) => ((time % duration) + duration) % duration;
heroSwipeArea.addEventListener("pointerdown", event => {
  if (!event.isPrimary || (event.pointerType !== "touch" && event.button !== 0)) return;
  const animation = $("#heroRing").getAnimations()[0];
  if (!animation) return;
  cancelAnimationFrame(heroMomentum);
  animation.play();
  heroDrag = { id:event.pointerId, touch:event.pointerType === "touch", animation, x:event.clientX, y:event.clientY, lastX:event.clientX, lastTime:performance.now(), velocity:0, dragging:false, start:Number(animation.currentTime || 0), duration:Number(animation.effect.getTiming().duration), factor:24000 / (heroSwipeArea.clientWidth * 2) };
  heroSwipeArea.setPointerCapture(event.pointerId);
});
heroSwipeArea.addEventListener("pointermove", event => {
  const drag = heroDrag;
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!drag.dragging) {
    if (drag.touch && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { heroDrag = null; heroSwipeArea.releasePointerCapture(event.pointerId); return; }
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
    drag.dragging = true;
    drag.animation.pause();
    heroSwipeArea.classList.add("is-dragging");
  }
  const now = performance.now();
  drag.velocity = (event.clientX - drag.lastX) / Math.max(8, now - drag.lastTime);
  drag.lastX = event.clientX; drag.lastTime = now;
  drag.animation.currentTime = wrapHeroTime(drag.start - dx * drag.factor, drag.duration);
  heroSwipeArea.style.setProperty("--hero-tilt", `${-12 - Math.max(-10, Math.min(10, dy * .08))}deg`);
});
function endHeroSwipe(event) {
  const drag = heroDrag;
  if (!drag || drag.id !== event.pointerId) return;
  heroDrag = null;
  heroSwipeArea.classList.remove("is-dragging");
  heroSwipeArea.style.removeProperty("--hero-tilt");
  if (heroSwipeArea.hasPointerCapture(event.pointerId)) heroSwipeArea.releasePointerCapture(event.pointerId);
  if (!drag.dragging) return;
  let velocity = event.type === "pointercancel" || performance.now() - drag.lastTime > 100 ? 0 : Math.max(-2, Math.min(2, drag.velocity));
  let previous = performance.now();
  const coast = now => {
    const elapsed = Math.min(32, now - previous); previous = now;
    drag.animation.currentTime = wrapHeroTime(Number(drag.animation.currentTime) - velocity * elapsed * drag.factor, drag.duration);
    velocity *= Math.exp(-elapsed / 120);
    if (Math.abs(velocity) > .02) heroMomentum = requestAnimationFrame(coast);
    else drag.animation.play();
  };
  heroMomentum = requestAnimationFrame(coast);
}
heroSwipeArea.addEventListener("pointerup", endHeroSwipe);
heroSwipeArea.addEventListener("pointercancel", endHeroSwipe);

function openPicker(key) {
  activeCategory = key;
  const entry = pickerDefinition(key);
  if (!entry) return;
  $("#pickerTitle").textContent = entry[1];
  const ballot = ballotIndex >= 0;
  $("#ballotProgress").hidden = !ballot;
  $("#ballotNav").hidden = !ballot;
  $("#ballotCurrent").hidden = !ballot || !ballotPicks()[key]?.title;
  if (ballot) {
    $("#ballotProgress").textContent = `Category ${ballotIndex + 1} of ${OFFICIAL_GOTY_CATEGORIES.length}`;
    $("#ballotCurrent").textContent = ballotPicks()[key]?.title ? `Your pick: ${ballotPicks()[key].title}` : "";
    $("#ballotBack").disabled = ballotIndex === 0;
    $("#ballotNext").disabled = !ballotPicks()[key]?.title;
    $("#ballotNext").textContent = ballotReturnToReview || ballotIndex === OFFICIAL_GOTY_CATEGORIES.length - 1 ? "Review all picks" : "Next category";
    $("#picker").scrollTop = 0;
  }
  const search = $("#search");
  const hasNominees = Boolean(entry[2] && AWARD_NOMINEES[year]?.[key]?.length);
  const focusSearch = !mobileLayout.matches || !hasNominees;
  search.value = "";
  // Set autofocus before opening so mobile browsers open the keyboard within
  // the original tap, without waiting for a request or animation.
  search.autofocus = focusSearch;
  $("#closePicker").autofocus = !focusSearch;
  if (!$("#picker").open) $("#picker").showModal();
  if (focusSearch) search.focus({ preventScroll:true });
  loadResults("");
}

function pickerDefinition(key) {
  return ballotIndex >= 0 ? OFFICIAL_GOTY_CATEGORIES.find(([id]) => id === key) : definition(key);
}
function saveBallot() {
  try { localStorage.setItem(BALLOT_STORAGE_KEY, JSON.stringify({ years:ballotYears })); }
  catch { $("#searchStatus").textContent = "Device storage is unavailable. Keep this page open to finish your picks."; }
}
function nextBallotCategory() {
  if (ballotIndex < 0 || !ballotPicks()[activeCategory]?.title) return;
  if (ballotReturnToReview || ballotIndex === OFFICIAL_GOTY_CATEGORIES.length - 1) { showBallotReview(); return; }
  ballotIndex++; openPicker(OFFICIAL_GOTY_CATEGORIES[ballotIndex][0]);
}
$("#doAll").addEventListener("click", () => {
  ballotReturnToReview = false;
  ballotIndex = OFFICIAL_GOTY_CATEGORIES.findIndex(([key]) => !ballotPicks()[key]?.title);
  if (ballotIndex < 0) showBallotReview();
  else openPicker(OFFICIAL_GOTY_CATEGORIES[ballotIndex][0]);
});
$("#ballotBack").addEventListener("click", () => { if (ballotIndex > 0) { ballotIndex--; openPicker(OFFICIAL_GOTY_CATEGORIES[ballotIndex][0]); } });
$("#ballotNext").addEventListener("click", nextBallotCategory);
const resizeBallotPreview = () => {
  const width = $("#ballotPreviewViewport").clientWidth;
  if (width) $("#ballotPoster").style.transform = `scale(${width / 3000})`;
};
new ResizeObserver(resizeBallotPreview).observe($("#ballotPreviewViewport"));
async function showBallotReview() {
  if (OFFICIAL_GOTY_CATEGORIES.some(([key]) => !ballotPicks()[key]?.title)) return;
  ballotIndex = -1;
  $("#picker").close();
  if (!$("#ballotReview").open) $("#ballotReview").showModal();
  $("#exportBallot").disabled = true;
  $("#ballotStatus").textContent = `Preparing your ${OFFICIAL_GOTY_CATEGORIES.length}-pick grid…`;
  const generation = ++ballotPreviewGeneration;
  try {
    const rows = OFFICIAL_GOTY_CATEGORIES.map(([key, label]) => ({ key, label, game:ballotPicks()[key] }));
    const { markup } = await publicGotyPoster({ year, rows, settings:imageSettings(), coverUrl, layout:"ballot" });
    if (generation !== ballotPreviewGeneration) return;
    const node = await waitForPublicPoster($("#ballotPoster"), markup);
    if (generation !== ballotPreviewGeneration) return;
    node.dataset.ballotReview = "true";
    const reviewContent = $("#ballotReview .goty-search-content");
    const previewDocument = node.ownerDocument;
    previewDocument.addEventListener("wheel", event => {
      if (event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? reviewContent.clientHeight : 1;
      reviewContent.scrollTop += event.deltaY * unit;
    }, { passive:false });
    let touchY = null;
    previewDocument.addEventListener("touchstart", event => {
      touchY = event.touches.length === 1 ? event.touches[0].screenY : null;
    }, { passive:true });
    previewDocument.addEventListener("touchmove", event => {
      if (touchY === null || event.touches.length !== 1) return;
      const nextY = event.touches[0].screenY;
      event.preventDefault();
      reviewContent.scrollTop += touchY - nextY;
      touchY = nextY;
    }, { passive:false });
    for (const item of node.querySelectorAll("[data-ballot-key]")) {
      item.tabIndex = 0; item.setAttribute("role", "button");
      item.setAttribute("aria-label", `Change ${OFFICIAL_GOTY_CATEGORIES.find(([key]) => key === item.dataset.ballotKey)[1]}`);
      const edit = () => {
        $("#ballotReview").close(); ballotReturnToReview = true;
        ballotIndex = OFFICIAL_GOTY_CATEGORIES.findIndex(([key]) => key === item.dataset.ballotKey);
        openPicker(item.dataset.ballotKey);
      };
      item.addEventListener("click", edit);
      item.addEventListener("keydown", event => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); edit(); } });
    }
    resizeBallotPreview(); $("#exportBallot").disabled = false; $("#ballotStatus").textContent = "";
  } catch (error) { $("#ballotStatus").textContent = error.message || "Could not prepare your grid. Close it and choose Select now to try again."; }
}
$("#closeBallotReview").addEventListener("click", () => $("#ballotReview").close());
$("#pickAgain").addEventListener("click", () => {
  ballotPreviewGeneration++;
  ballotYears[year] = {};
  saveBallot();
  $("#ballotReview").close();
  ballotReturnToReview = false;
  ballotIndex = 0;
  openPicker(OFFICIAL_GOTY_CATEGORIES[0][0]);
});
$("#exportBallot").addEventListener("click", async () => {
  const button = $("#exportBallot"); button.disabled = true; button.setAttribute("aria-busy", "true");
  const poster = $("#ballotPoster").contentDocument?.querySelector(".goty-export-poster");
  try {
    if (!poster) throw new Error("Your grid is not ready yet.");
    delete poster.dataset.ballotReview;
    const blob = await publicPosterPngBlob($("#ballotPoster"));
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = `my-game-awards-picks-${year}.png`; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000); $("#ballotStatus").textContent = "";
  } catch (error) { $("#ballotStatus").textContent = error.message || "Could not export your grid. Please try again."; }
  finally { if (poster) poster.dataset.ballotReview = "true"; button.disabled = false; button.removeAttribute("aria-busy"); }
});

$("#closePicker").addEventListener("click", () => $("#picker").close());
$("#picker").addEventListener("click", event => { if (event.target === $("#picker")) { const r = event.target.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) event.target.close(); } });
$("#picker").addEventListener("close", () => { ballotIndex = -1; clearTimeout(searchTimer); searchGeneration++; searchController?.abort(); });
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
  const awardCategory = pickerDefinition(activeCategory)?.[2];
  if (!query && (!award || !awardCategory || !award[activeCategory]?.length)) { $("#searchStatus").textContent = awardCategory ? "No nominee suggestions are available for this year. Search for your own pick." : ""; return; }
  if (query && query.length < 2) { $("#searchStatus").textContent = "Type at least two characters."; return; }
  $("#searchStatus").textContent = "Fetching games…";
  try {
    let data;
    if (query) {
      const response = await fetch("/api/goty?" + new URLSearchParams({ year, category: activeCategory.startsWith("custom-") ? "custom" : activeCategory, q: query }), { signal: searchController.signal });
      data = await response.json();
      if (!response.ok) throw new Error(data.error || "Game search is unavailable. Please try again.");
    } else data = await nomineeCache.get(activeCategory);
    if (generation !== searchGeneration) return;
    $("#searchStatus").textContent = data.results?.length ? "" : "No matching games found. Try another title.";
    for (const game of data.results || []) {
      const button = document.createElement("button");
      button.className = "goty-result ghost-button";
      button.type = "button";
      const cover = coverUrl(game);
      button.innerHTML = `${cover ? `<img src="${html(cover)}" alt="" loading="lazy">` : '<span class="goty-result-placeholder"></span>'}<strong>${html(game.title)}</strong><small>${html(game.year)}</small>`;
      button.addEventListener("click", () => {
        if (ballotIndex >= 0) { ballotPicks()[activeCategory] = game; saveBallot(); nextBallotCategory(); }
        else { picks()[activeCategory] = game; save(); render(); $("#picker").close(); }
      });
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

$("#download").addEventListener("click", async () => {
  if (downloading || !canShare()) return;
  const button = $("#download"); downloading = true; button.disabled = true; button.setAttribute("aria-busy", "true"); button.querySelector("span").textContent = "Preparing your picks…";
  try {
    const { blob, missing } = await prepareShareImage();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = `my-games-of-the-year-${year}.png`; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    $("#status").textContent = missing ? "Some artwork was unavailable and uses a placeholder." : "";
  } catch (error) { $("#status").textContent = error.message || "Could not prepare your picks. Please try again."; }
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
// visitors. Public picks remain in their separate device storage.
(async () => {
  try {
    const data = await window.gotySiteReady;
    if (!data) return;
    if (!data.settings || typeof data.settings !== "object") return;
    site = data.settings;
    hostDataReady = true;
    renderHostImport();
    const excludedId = site.gameOfTheYear?.[year]?.picks?.disappointment;
    hostDisappointment = (data.games || []).find(game => String(game.id) === String(excludedId)) || null;
    applyTheme();
    render();
  } catch { /* Local settings also support offline previews. */ }
  finally {
    // Reveal the first frame with the published name and fonts already applied.
    await Promise.allSettled([landingBrandReady, document.fonts.load(getComputedStyle(document.body).font), document.fonts.load(getComputedStyle($("h1")).font)]);
    await document.fonts.ready;
    document.documentElement.classList.remove("goty-loading");
    loadHero();
  }
})();

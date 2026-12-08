import { applySiteTheme } from "./theme-system.js";
import { AWARD_NOMINEES, GOTY_CATEGORIES } from "./goty-data.js";

const $ = selector => document.querySelector(selector);
const STORAGE_KEY = "gamelist:public-goty:v1";
const currentYear = new Date().getFullYear();
const readStored = key => { try { return JSON.parse(localStorage.getItem(key) || "{}"); } catch { return {}; } };
const saved = readStored(STORAGE_KEY) || {};
const site = readStored("gamelist:settings:v1") || {};
const validColor = color => /^#[0-9a-f]{6}$/i.test(color || "");
const validYear = year => Number.isInteger(Number(year)) && Number(year) >= 2014 && Number(year) <= currentYear;
let year = validYear(saved.year) ? String(saved.year) : String(currentYear);
let color = validColor(saved.color) ? saved.color : validColor(site.customTheme?.mainColor) && site.customTheme.mainColorReset === false ? site.customTheme.mainColor : "#ff0039";
let mode = (saved.mode || site.customTheme?.mode) === "light" ? "light" : "dark";
const years = saved.years && typeof saved.years === "object" && !Array.isArray(saved.years) ? saved.years : {};
let activeCategory = "";
let searchTimer;
let searchController;
let searchGeneration = 0;
let paintGeneration = 0;
let painting = Promise.resolve();
const coverPromises = new Map();
const canvas = $("#poster");
const ctx = canvas.getContext("2d");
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
$("#color").value = color;
$("#mode").value = mode;

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ year, color, mode, years })); }
  catch { $("#status").textContent = "Device storage is unavailable. You can still download your image."; }
}

function applyTheme() {
  applySiteTheme({ defaultOwner: "My", customTheme: { mainColor: color, mainColorReset: false, mode } });
  $(".brand span").textContent = "Gamelist";
  document.title = `My Games of the Year ${year} · Gamelist`;
  document.documentElement.style.setProperty("--landing-color", color);
  for (const button of document.querySelectorAll("[data-color]")) button.setAttribute("aria-pressed", String(button.dataset.color === color));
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
      ${game?.title ? `<button class="goty-remove" type="button" data-remove="${key}" aria-label="Remove ${html(label)} pick">×</button>` : ""}</article>`;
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

$("#year").addEventListener("change", event => { year = event.target.value; save(); render(); });
function setColor(value) { color = value; $("#color").value = value; applyTheme(); save(); render(); }
$("#color").addEventListener("input", event => setColor(event.target.value));
document.querySelectorAll("[data-color]").forEach(button => button.addEventListener("click", () => setColor(button.dataset.color)));
$("#mode").addEventListener("change", event => { mode = event.target.value; applyTheme(); save(); render(); });
$("#reset").addEventListener("click", () => { years[year] = {}; save(); render(); });

function loadCover(game) {
  const url = coverUrl(game);
  if (!url) return Promise.resolve(null);
  if (!coverPromises.has(url)) coverPromises.set(url, new Promise(resolve => {
    const image = new Image();
    const timer = setTimeout(() => { coverPromises.delete(url); resolve(null); }, 10000);
    image.onload = () => { clearTimeout(timer); resolve(image); };
    image.onerror = () => { clearTimeout(timer); coverPromises.delete(url); resolve(null); };
    image.src = url;
  }));
  return coverPromises.get(url);
}

function text(value, x, y, maxWidth, fontSize, fill, weight = 700) {
  ctx.fillStyle = fill;
  let size = fontSize;
  do { ctx.font = `${weight} ${size--}px "Cascadia Code", monospace`; } while (ctx.measureText(value).width > maxWidth && size > 9);
  ctx.fillText(value, x, y, maxWidth);
}

function roundedRect(x, y, width, height, radius, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fillStyle = fill; ctx.fill();
}

async function paint() {
  const generation = ++paintGeneration;
  const rows = GOTY_CATEGORIES.map(([key, label]) => ({ key, label, game: picks()[key] }));
  const images = await Promise.all(rows.map(row => row.game ? loadCover(row.game) : null));
  await document.fonts.ready;
  if (generation !== paintGeneration) return;
  const light = mode === "light";
  const background = light ? "#f3f4f8" : "#111216";
  const foreground = light ? "#181a24" : "#f6f7fb";
  const muted = light ? "#666b7b" : "#a6adbd";
  ctx.fillStyle = background; ctx.fillRect(0, 0, 1600, 1400);
  const glow = ctx.createRadialGradient(170, 20, 0, 170, 20, 1100);
  glow.addColorStop(0, color + (light ? "20" : "38")); glow.addColorStop(1, color + "00");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 1600, 1400);
  roundedRect(64, 62, 64, 7, 4, color);
  text("My Games of the Year", 64, 148, 1270, 64, foreground);
  text(year, 64, 242, 500, 94, color);
  text("THE GAMES THAT MADE MY YEAR", 65, 288, 1200, 19, muted, 500);
  const cardWidth = 340, cardHeight = 438, gap = 24, top = 344;
  for (let index = 0; index < rows.length; index++) {
    const row = rows[index];
    const x = index < 4 ? 84 + index * (cardWidth + gap) : 266 + (index - 4) * (cardWidth + gap);
    const y = top + (index < 4 ? 0 : cardHeight + 38);
    roundedRect(x, y, cardWidth, cardHeight, 16, light ? "#ffffffb8" : "#ffffff09");
    text(row.label, x + 16, y + 31, cardWidth - 32, 16, color);
    const image = images[index];
    const ix = x + 16, iy = y + 50, iw = cardWidth - 32, ih = 310;
    ctx.save(); ctx.beginPath(); ctx.roundRect(ix, iy, iw, ih, 8); ctx.clip();
    if (image) {
      const scale = Math.max(iw / image.width, ih / image.height);
      ctx.drawImage(image, ix + (iw - image.width * scale) / 2, iy + (ih - image.height * scale) / 2, image.width * scale, image.height * scale);
    } else {
      ctx.fillStyle = color + (light ? "18" : "20"); ctx.fillRect(ix, iy, iw, ih);
      text(row.game?.title ? row.game.title.slice(0, 2).toUpperCase() : "+", ix + 24, iy + 176, iw - 48, 80, color);
    }
    ctx.restore();
    const title = row.game?.title || "Your pick goes here";
    // Two lines keep long game names readable in the exported poster.
    ctx.font = '700 20px "Cascadia Code", monospace';
    const words = title.split(/\s+/); let line = "", lines = [];
    for (const word of words) { if (line && ctx.measureText(line + " " + word).width > iw) { lines.push(line); line = word; } else line += (line ? " " : "") + word; }
    if (line) lines.push(line);
    text(lines[0] || "", ix, y + 393, iw, 20, row.game ? foreground : muted);
    if (lines.length > 1) text(lines.slice(1).join(" "), ix, y + 420, iw, 18, foreground);
  }
  ctx.fillStyle = color; ctx.fillRect(64, 1320, 1472, 2);
  text("MY PICKS. MY YEAR.", 64, 1361, 900, 17, muted);
  ctx.textAlign = "right"; text("MADE WITH GAMELIST", 1536, 1361, 500, 17, foreground); ctx.textAlign = "left";
  canvas.setAttribute("aria-label", `My Games of the Year ${year}. ${rows.filter(row => row.game?.title).map(row => row.label + ': ' + row.game.title).join('. ')}`);
  const missing = rows.some((row, index) => row.game?.cover && !images[index]);
  $("#status").textContent = missing ? "Some artwork couldn’t load; those picks use a title placeholder. Your image is ready to download." : selected().length ? "Your image is ready. Empty categories stay open for your next pick." : "Choose a category to start your image.";
  $("#download").disabled = selected().length === 0;
}

$("#download").addEventListener("click", async () => {
  const button = $("#download");
  button.disabled = true;
  try {
    await painting;
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("Could not create your image. Please try again.");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = `my-games-of-the-year-${year}.png`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $("#status").textContent = "Your PNG has been downloaded.";
  } catch (error) { $("#status").textContent = error.message; }
  finally { button.disabled = selected().length === 0; }
});

applyTheme();
document.fonts.load('700 24px "Cascadia Code"').then(render);
render();

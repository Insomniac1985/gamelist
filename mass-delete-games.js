import "./dev-tools.js";
import { DELETE_LISTS, deletionTargets } from "./mass-delete-model.js";
import { invalidateCollectionCache, readLocalGames, saveLocalGames } from "./collection-cache.js";
import { syncMediaFormatToggle } from "./media-format-toggle.js";
import { loadSvgAssets, svgAsset } from "./svg-assets.js";

await loadSvgAssets();

const q = selector => document.querySelector(selector);
const labels = new Map([...DELETE_LISTS, ["playing", "Playing"], ["new", "New additions"]]);
const state = { items: [], list: "backlog", selected: new Set(), linked: new Set(), media: "all", busy: false, loaded: false, plan: null };
const password = () => sessionStorage.getItem("gamelist-editor:password") || "";
const escape = value => String(value || "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const selectedTargets = () => deletionTargets(state.items, state.selected, [...state.linked]);
const shownGames = () => {
  const search = normalize(q("#search").value.trim());
  const platform = q("#platform").value;
  const order = q("#order").value;
  const titleOrder = (a, b) => a.title.localeCompare(b.title) || a.platform.localeCompare(b.platform);
  return state.items.filter(item => item.list === state.list
    && (platform === "all" || item.platform === platform)
    && (state.media === "all" || item.digital === (state.media === "digital"))
    && (!search || normalize(`${item.title} ${item.platform}`).includes(search)))
    .sort((a, b) => {
      if (order === "title-desc") return -titleOrder(a, b);
      if (order === "platform") return a.platform.localeCompare(b.platform) || titleOrder(a, b);
      if (order === "custom") return a.order - b.order || titleOrder(a, b);
      if (order.startsWith("added-")) return ((Date.parse(a.addedAt) || 0) - (Date.parse(b.addedAt) || 0)) * (order === "added-desc" ? -1 : 1) || titleOrder(a, b);
      return titleOrder(a, b);
    });
};

function hydratePlatforms() {
  const previous = q("#platform").value;
  const platforms = [...new Set(state.items.filter(item => item.list === state.list).map(item => item.platform).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  q("#platform").innerHTML = '<option value="all">All platforms</option>' + platforms.map(platform => `<option value="${escape(platform)}">${escape(platform)}</option>`).join("");
  q("#platform").value = platforms.includes(previous) ? previous : "all";
}

function syncIndicator() {
  for (const id of ["#listTabs"]) {
    const tabs = q(id);
    const button = tabs.querySelector(".active");
    if (!button) continue;
    tabs.style.setProperty("--mobile-tab-left", `${button.offsetLeft}px`);
    tabs.style.setProperty("--mobile-tab-width", `${button.offsetWidth}px`);
  }
}

function syncSelection() {
  const targets = new Set(selectedTargets().map(item => item.key));
  const availableLinks = new Set(state.items.filter(item => state.selected.has(item.key)).flatMap(item => item.links));
  for (const key of state.linked) if (!availableLinks.has(key)) state.linked.delete(key);
  q("#games").querySelectorAll("[data-pair]").forEach(pair => {
    const selected = state.selected.has(pair.dataset.pair);
    const row = pair.querySelector("[data-select]");
    row.setAttribute("data-selected", String(selected));
    row.querySelector('input[type="checkbox"]').checked = selected;
    row.querySelector('input[type="checkbox"]').disabled = state.busy;
    pair.querySelectorAll("[data-linked]").forEach(row => {
      row.setAttribute("data-selected", String(targets.has(row.dataset.linked)));
      const checkbox = row.querySelector("[data-include-linked]");
      checkbox.checked = state.linked.has(row.dataset.linked);
      checkbox.disabled = state.busy || !selected;
    });
  });
  const total = targets.size;
  q("#selectionCount").textContent = `${total} listing${total === 1 ? "" : "s"} to delete.`;
  q("#deleteSelected").disabled = state.busy || !total;
  q("#clear").disabled = state.busy || !state.selected.size;
  q("#selectAll").disabled = state.busy || !state.loaded || !shownGames().length;
  q("#reload").disabled = state.busy;
  q("#platform").disabled = q("#order").disabled = state.busy;
  q("#mediaToggle button").disabled = state.busy;
  q("#search").disabled = state.busy;
  q("#listTabs").querySelectorAll("button").forEach(button => { button.disabled = state.busy; });
}

function row(item, linked = false) {
  const tag = linked ? "div" : "label";
  const cover = item.cover.includes("howlongtobeat.com/games/") ? `/api/cover?src=${encodeURIComponent(item.cover)}` : item.cover;
  return `<${tag} class="game-row mass-delete-row${linked ? "" : " check-filter"}" ${linked ? `data-linked="${escape(item.key)}"` : `data-select="${escape(item.key)}"`}>
    ${linked ? "" : `<input type="checkbox" aria-label="Select ${escape(item.title)}"><span class="game-row-cover-wrap"><img class="game-row-cover${cover ? "" : " mass-delete-fallback"}" src="${escape(cover || "/assets/branding/Icon.png")}" alt="" loading="lazy" decoding="async"></span>`}
    <span class="mass-delete-copy"><strong>${escape(item.title)}</strong><small>${escape([item.platform, labels.get(item.list) || "Gamelist", linked ? "Linked listing" : ""].filter(Boolean).join(" · "))}</small></span>
    ${linked ? `<label class="check-filter mass-delete-link-check"><input type="checkbox" data-include-linked="${escape(item.key)}" aria-label="Also delete ${escape(item.title)} from ${escape(labels.get(item.list) || "Gamelist")}"><span>ALSO DELETE LINKED</span></label>` : ""}
  </${tag}>`;
}

q("#games").addEventListener("error", event => {
  const image = event.target;
  if (image.matches?.("img.game-row-cover") && !image.classList.contains("mass-delete-fallback")) {
    image.classList.add("mass-delete-fallback");
    image.src = "/assets/branding/Icon.png";
  }
}, true);

function render() {
  const byKey = new Map(state.items.map(item => [item.key, item]));
  const games = shownGames();
  q("#games").innerHTML = games.map(item => {
    const links = item.links.map(key => byKey.get(key)).filter(Boolean);
    return `<div class="mass-delete-pair${links.length ? " has-linked" : ""}" data-pair="${escape(item.key)}">${row(item)}${links.length ? `<div class="mass-delete-linked">${links.map(link => row(link, true)).join("")}</div>` : ""}</div>`;
  }).join("") || (state.loaded ? "<p>No games in this list match your search.</p>" : "");
  q("#gameCount").textContent = `${games.length} game${games.length === 1 ? "" : "s"}`;
  q("#gamesPanel").setAttribute("aria-label", labels.get(state.list));
  q("#listTabs").querySelectorAll("button").forEach(button => {
    const active = button.dataset.list === state.list;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  syncMediaFormatToggle(q("#mediaToggle"), {
    value: state.media,
    icon: mode => mode === "physical" ? '<img src="/assets/platforms/disk.png" alt="" decoding="async">' : svgAsset("icons/actions/download-badge"),
    onChange: mode => { if (!state.busy) { state.media = mode; render(); } },
  });
  syncSelection();
  requestAnimationFrame(syncIndicator);
}

async function load(message = "") {
  state.busy = true;
  state.loaded = false;
  state.items = [];
  state.selected.clear();
  state.linked.clear();
  render();
  q("#status").textContent = message || "Loading games…";
  try {
    const response = await fetch("/api/mass-delete-games", { cache: "no-store", headers: { "x-edit-password": password() } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load games.");
    state.items = data.items;
    hydratePlatforms();
    state.loaded = true;
    q("#status").textContent = message || "Click a game to select it. Linked listings are shown beside it.";
  } catch (error) { q("#status").textContent = error.message; }
  finally { state.busy = false; render(); }
}

q("#games").addEventListener("change", event => {
  if (state.busy) return;
  const checkbox = event.target;
  if (checkbox.matches("[data-include-linked]")) {
    const key = checkbox.dataset.includeLinked;
    if (checkbox.checked) state.linked.add(key); else state.linked.delete(key);
  } else {
    const row = checkbox.closest("[data-select]");
    if (!row) return;
    if (checkbox.checked) state.selected.add(row.dataset.select); else state.selected.delete(row.dataset.select);
  }
  syncSelection();
});
function changeList(list) {
  if (state.busy) return;
  state.list = list;
  state.selected.clear();
  state.linked.clear();
  hydratePlatforms();
  q("#search").value = "";
  render();
}
q("#listTabs").addEventListener("click", event => {
  const button = event.target.closest("[data-list]");
  if (button) changeList(button.dataset.list);
});
q("#listTabs").addEventListener("keydown", event => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const index = DELETE_LISTS.findIndex(([key]) => key === state.list);
  const next = event.key === "Home" ? 0 : event.key === "End" ? 4 : (index + (event.key === "ArrowRight" ? 1 : -1) + 5) % 5;
  changeList(DELETE_LISTS[next][0]);
  q(`[data-list="${state.list}"]`).focus();
});
q("#search").addEventListener("input", render);
q("#selectAll").addEventListener("click", () => { shownGames().forEach(item => state.selected.add(item.key)); syncSelection(); });
q("#clear").addEventListener("click", () => { state.selected.clear(); state.linked.clear(); syncSelection(); });
q("#platform").addEventListener("change", render);
q("#order").addEventListener("change", render);
q("#reload").addEventListener("click", () => load());
q("#deleteSelected").addEventListener("click", () => {
  if (state.busy || !state.selected.size) return;
  const targets = selectedTargets();
  state.plan = { list: state.list, selected: [...state.selected], linked: [...state.linked], expected: targets.map(({ key, revision }) => ({ key, revision })) };
  q("#confirmSummary").textContent = `Delete ${targets.length} listing${targets.length === 1 ? "" : "s"}?${state.plan.linked.length ? " Checked linked listings are included." : " Linked listings will be kept."}`;
  q("#confirmGames").innerHTML = targets.map(item => `<li>${escape(item.title)} · ${escape(item.platform)} · ${escape(labels.get(item.list) || "Gamelist")}</li>`).join("");
  q("#confirmStatus").textContent = "";
  q("#confirmButton").disabled = false;
  q("#confirmDelete").showModal();
  q("#cancelDelete").focus();
});
q("#cancelDelete").addEventListener("click", () => { q("#confirmDelete").close(); state.plan = null; });
q("#confirmDelete").addEventListener("cancel", event => { if (state.busy) event.preventDefault(); else state.plan = null; });

async function invalidateDeleted(keys) {
  await Promise.all([invalidateCollectionCache("/api/sync"), invalidateCollectionCache("/api/shelf")]);
  const listIds = new Set(keys.filter(key => key.startsWith("gamelist:")).map(key => key.slice(9)));
  if (listIds.size) {
    const games = await readLocalGames("gamelist:v1", "buylist-tracker:v6");
    const now = new Date().toISOString();
    await saveLocalGames("gamelist:v1", games.map(game => listIds.has(game.id) ? { ...game, deletedAt: now, editedAt: now, updatedAt: now } : game));
  }
}

q("#confirmButton").addEventListener("click", async () => {
  if (state.busy || !state.plan) return;
  state.busy = true;
  syncSelection();
  q("#confirmButton").disabled = q("#cancelDelete").disabled = true;
  q("#confirmStatus").textContent = "Deleting listings…";
  try {
    const response = await fetch("/api/mass-delete-games", { method: "POST", headers: { "Content-Type": "application/json", "x-edit-password": password() }, body: JSON.stringify(state.plan) });
    const data = await response.json();
    if (data.deleted?.length) await invalidateDeleted(data.deleted);
    if (!response.ok) throw new Error(data.error || "Could not delete games.");
    q("#confirmDelete").close();
    state.plan = null;
    await load(`Deleted ${data.deleted.length} listing${data.deleted.length === 1 ? "" : "s"}.`);
  } catch (error) {
    q("#confirmStatus").textContent = error.message;
    state.plan = null;
  } finally {
    state.busy = false;
    q("#confirmButton").disabled = !state.plan;
    q("#cancelDelete").disabled = false;
    syncSelection();
  }
});
const tabResizeObserver = new ResizeObserver(syncIndicator);
tabResizeObserver.observe(q("#listTabs"));
load();

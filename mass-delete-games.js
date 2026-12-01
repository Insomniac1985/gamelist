import "./dev-tools.js";
import { DELETE_LISTS, deletionTargets } from "./mass-delete-model.js";
import { invalidateCollectionCache, readLocalGames, saveLocalGames } from "./collection-cache.js";

const q = selector => document.querySelector(selector);
const labels = new Map([...DELETE_LISTS, ["playing", "Playing"], ["new", "New additions"]]);
const state = { items: [], list: "backlog", selected: new Set(), busy: false, loaded: false, plan: null };
const password = () => sessionStorage.getItem("gamelist-editor:password") || "";
const escape = value => String(value || "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const normalize = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const selectedTargets = () => deletionTargets(state.items, state.selected, q("#alsoLinked").checked);
const shownGames = () => {
  const search = normalize(q("#search").value.trim());
  return state.items.filter(item => item.list === state.list && (!search || normalize(`${item.title} ${item.platform}`).includes(search)))
    .sort((a, b) => a.title.localeCompare(b.title) || a.platform.localeCompare(b.platform));
};

function syncIndicator() {
  const tabs = q("#listTabs");
  const button = tabs.querySelector(".active");
  if (!button) return;
  tabs.style.setProperty("--mobile-tab-left", `${button.offsetLeft}px`);
  tabs.style.setProperty("--mobile-tab-width", `${button.offsetWidth}px`);
}

function syncSelection() {
  const targets = new Set(selectedTargets().map(item => item.key));
  q("#games").querySelectorAll("[data-pair]").forEach(pair => {
    const selected = state.selected.has(pair.dataset.pair);
    const button = pair.querySelector("[data-select]");
    button.setAttribute("aria-pressed", String(selected));
    button.querySelector(".mass-delete-mark").textContent = selected ? "✓" : "○";
    pair.querySelectorAll("[data-linked]").forEach(row => {
      const marked = targets.has(row.dataset.linked);
      row.setAttribute("data-selected", String(marked));
      row.querySelector(".mass-delete-mark").textContent = marked ? "✓" : "○";
      row.parentElement.classList.toggle("is-selected", selected && q("#alsoLinked").checked);
    });
  });
  const total = targets.size;
  const linked = total - state.selected.size;
  q("#selectionCount").textContent = total ? `${state.selected.size} selected${linked ? ` + ${linked} linked` : ""} · ${total} listing${total === 1 ? "" : "s"} to delete.` : "No games selected.";
  q("#deleteSelected").disabled = state.busy || !total;
  q("#clear").disabled = state.busy || !state.selected.size;
  q("#selectAll").disabled = state.busy || !state.loaded || !shownGames().length;
  q("#reload").disabled = state.busy;
  q("#alsoLinked").disabled = state.busy;
  q("#search").disabled = state.busy;
  q("#listTabs").querySelectorAll("button").forEach(button => { button.disabled = state.busy; });
}

function row(item, linked = false) {
  const tag = linked ? "div" : "button";
  const cover = item.cover.includes("howlongtobeat.com/games/") ? `/api/cover?src=${encodeURIComponent(item.cover)}` : item.cover;
  return `<${tag} class="game-row mass-delete-row${linked ? "" : " ghost-button"}" ${linked ? `data-linked="${escape(item.key)}"` : `type="button" data-select="${escape(item.key)}" aria-pressed="false"`}>
    <span class="mass-delete-mark" aria-hidden="true">○</span>
    <span class="game-row-cover-wrap"><img class="game-row-cover${cover ? "" : " mass-delete-fallback"}" src="${escape(cover || "/assets/branding/Icon.png")}" alt="" loading="lazy" decoding="async"></span>
    <span class="mass-delete-copy"><strong>${escape(item.title)}</strong><small>${escape([item.platform, labels.get(item.list) || "Gamelist", linked ? "Linked listing" : ""].filter(Boolean).join(" · "))}</small></span>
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
  q("#gamesPanel").setAttribute("aria-label", labels.get(state.list));
  q("#listTabs").querySelectorAll("button").forEach(button => {
    const active = button.dataset.list === state.list;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
    button.tabIndex = active ? 0 : -1;
  });
  syncSelection();
  requestAnimationFrame(syncIndicator);
}

async function load(message = "") {
  state.busy = true;
  state.loaded = false;
  state.items = [];
  state.selected.clear();
  render();
  q("#status").textContent = message || "Loading games…";
  try {
    const response = await fetch("/api/mass-delete-games", { cache: "no-store", headers: { "x-edit-password": password() } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load games.");
    state.items = data.items;
    state.loaded = true;
    q("#status").textContent = message || "Click a game to select it. Linked listings are shown beside it.";
  } catch (error) { q("#status").textContent = error.message; }
  finally { state.busy = false; render(); }
}

q("#games").addEventListener("click", event => {
  const button = event.target.closest("[data-select]");
  if (!button || state.busy) return;
  const key = button.dataset.select;
  if (state.selected.has(key)) state.selected.delete(key); else state.selected.add(key);
  syncSelection();
});
function changeList(list) {
  if (state.busy) return;
  state.list = list;
  state.selected.clear();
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
q("#clear").addEventListener("click", () => { state.selected.clear(); syncSelection(); });
q("#alsoLinked").addEventListener("change", syncSelection);
q("#reload").addEventListener("click", () => load());
q("#deleteSelected").addEventListener("click", () => {
  if (state.busy || !state.selected.size) return;
  const targets = selectedTargets();
  state.plan = { list: state.list, selected: [...state.selected], alsoLinked: q("#alsoLinked").checked, expected: targets.map(({ key, revision }) => ({ key, revision })) };
  q("#confirmSummary").textContent = `Delete ${targets.length} listing${targets.length === 1 ? "" : "s"}?${state.plan.alsoLinked ? " Marked linked listings are included." : " Linked listings will be kept."}`;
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
new ResizeObserver(syncIndicator).observe(q("#listTabs"));
load();

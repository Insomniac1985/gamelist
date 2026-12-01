import { isEditorRequest } from "./editor-auth.js";
import { DELETE_LISTS, deletionTargets } from "../../mass-delete-model.js";

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const active = game => game && !game.deletedAt;

async function readData(env) {
  const [gamelist, shelf] = await Promise.all([env.GAMELIST.get("gamelist-data", "json"), env.GAMELIST.get("shelf-data", "json")]);
  return { gamelist: gamelist || { games: [], settings: {} }, shelf: shelf || { sourceGames: [], games: [], overrides: {} } };
}

export async function deletionCatalogue({ gamelist, shelf }) {
  const records = new Map();
  function add(key, game, raw, store) {
    const previous = records.get(key);
    records.set(key, { key, game, raw: [...(previous?.raw || []), raw], store });
  }
  for (const game of gamelist.games || []) add(`gamelist:${game.id}`, game, game, "gamelist");
  for (const game of shelf.sourceGames || []) add(`shelf:${game.id}`, { ...game, ...shelf.overrides?.[game.id] }, { source: game, override: shelf.overrides?.[game.id] }, "shelf");
  for (const game of shelf.games || []) add(`shelf:${game.id}`, game, game, "shelf");
  const entries = [...records.values()].filter(item => active(item.game));
  const byKey = new Map(entries.map(item => [item.key, item]));
  const links = new Map(entries.map(item => [item.key, new Set()]));
  function link(a, b) {
    if (!byKey.has(b)) return;
    links.get(a).add(b);
    links.get(b).add(a);
  }
  for (const item of entries) {
    if (item.store === "gamelist" && item.game.shelfId) link(item.key, `shelf:${item.game.shelfId}`);
    if (item.store === "shelf" && item.game.gamelistId) link(item.key, `gamelist:${item.game.gamelistId}`);
  }
  return Promise.all(entries.map(async ({ key, game, raw, store }) => {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(raw)));
    const revision = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    let section = ["new", "backlog", "upcoming", "wanted"].includes(game.section) ? game.section : "wanted";
    if (section === "wanted" && String(game.preorderStore || "").trim()) section = "upcoming";
    const list = store === "shelf" ? (game.pendingCollection ? "new" : "shelf") : game.completedAt ? "finished" : game.playing ? "playing" : section;
    return { key, id: game.id, store, list, title: game.title || "Untitled game", platform: game.platform || "", cover: game.cover || "", digital: Boolean(game.digital || game.dlc), order: Number.isFinite(Number(game.order)) ? Number(game.order) : Number.MAX_SAFE_INTEGER, addedAt: game.addedAt || game.createdAt || "", revision, links: [...links.get(key)].sort() };
  }));
}

export async function onRequestGet({ request, env }) {
  if (!env.GAMELIST) return json({ error: "Missing GAMELIST KV binding" }, 501);
  if (!await isEditorRequest(request, env)) return json({ error: "Log in as editor on Gamelist before opening this tool." }, 401);
  return json({ items: await deletionCatalogue(await readData(env)) });
}

export async function onRequestPost({ request, env }) {
  if (!env.GAMELIST) return json({ error: "Missing GAMELIST KV binding" }, 501);
  if (!env.EDIT_PASSWORD) return json({ error: "Missing EDIT_PASSWORD secret" }, 503);
  if (!await isEditorRequest(request, env)) return json({ error: "Unauthorized" }, 401);
  const body = await request.json().catch(() => null);
  const linked = body?.linked ?? body?.alsoLinked;
  if (!DELETE_LISTS.some(([list]) => list === body?.list) || !Array.isArray(body?.selected) || !body.selected.length
    || !body.selected.every(key => typeof key === "string") || !(typeof linked === "boolean" || Array.isArray(linked) && linked.every(key => typeof key === "string")) || !Array.isArray(body.expected)) return json({ error: "Choose a list and select games to delete." }, 400);
  const data = await readData(env);
  const items = await deletionCatalogue(data);
  const byKey = new Map(items.map(item => [item.key, item]));
  const selected = [...new Set(body.selected)];
  if (selected.some(key => byKey.get(key)?.list !== body.list)) return json({ error: "A selected game changed or left this list. Reload and review your selection." }, 409);
  const targets = deletionTargets(items, selected, linked);
  const validLinks = new Set(selected.flatMap(key => byKey.get(key).links));
  if (Array.isArray(linked) && linked.some(key => !validLinks.has(key))) return json({ error: "A linked listing changed. Reload and review your selection." }, 409);
  if (body.expected.some(item => !item || typeof item.key !== "string" || typeof item.revision !== "string")) return json({ error: "Invalid confirmation." }, 400);
  const expected = new Map(body.expected.map(item => [item.key, item.revision]));
  if (expected.size !== targets.length || targets.some(item => expected.get(item.key) !== item.revision)) return json({ error: "A game or its links changed. Reload and review your selection before deleting." }, 409);

  const listIds = new Set(targets.filter(item => item.store === "gamelist").map(item => item.id));
  const shelfIds = new Set(targets.filter(item => item.store === "shelf").map(item => item.id));
  const now = new Date().toISOString();
  const tombstone = { deletedAt: now, editedAt: now, updatedAt: now };
  const writes = [];
  if (listIds.size) writes.push({ key: "gamelist-data", targets: targets.filter(item => item.store === "gamelist").map(item => item.key), value: {
    ...data.gamelist, games: (data.gamelist.games || []).map(game => listIds.has(game.id) ? { ...game, ...tombstone } : game), updatedAt: now,
  } });
  if (shelfIds.size) {
    const overrides = { ...data.shelf.overrides };
    for (const game of data.shelf.sourceGames || []) if (shelfIds.has(game.id)) overrides[game.id] = { ...overrides[game.id], ...tombstone };
    writes.push({ key: "shelf-data", targets: targets.filter(item => item.store === "shelf").map(item => item.key), value: {
      ...data.shelf, games: (data.shelf.games || []).map(game => shelfIds.has(game.id) ? { ...game, ...tombstone } : game), overrides, updatedAt: now,
    } });
  }
  const results = await Promise.allSettled(writes.map(write => env.GAMELIST.put(write.key, JSON.stringify(write.value))));
  const deleted = writes.flatMap((write, index) => results[index].status === "fulfilled" ? write.targets : []);
  if (results.some(result => result.status === "rejected")) return json({ error: deleted.length ? "Some listings were deleted, but a save failed. Reload and review the remaining games." : "Could not save deletions. Please try again.", deleted }, 500);
  return json({ ok: true, deleted, updatedAt: now });
}

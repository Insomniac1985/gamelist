import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import os from "node:os";
import vm from "node:vm";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { onRequestGet, onRequestPost, deletionCatalogue } from "../functions/api/mass-delete-games.js";
import { deletionTargets } from "../mass-delete-model.js";
import worker from "../worker.js";

const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const appSource = await readFile(path.join(root, "app.js"), "utf8");
const settingsRows = vm.runInNewContext(appSource.slice(appSource.indexOf("function settingsCsvDataItem()"), appSource.indexOf("function settingsDevFeaturesItem(")) + "\nsettingsCsvDataItem()", {
  escapeHtml: value => value, tt: value => value, downloadIcon: () => "", uploadIcon: () => "", plusIcon: () => "+",
});
function fixture() {
  return {
    gamelist: { games: [
      { id: "b", title: "Backlog linked", section: "backlog", platform: "PS3", shelfId: "s1", cover: "/assets/branding/Icon.png", description: "Do not show description", price: 99, notes: "Keep notes", tags: ["Co-op"], owners: ["Tester"] },
      { id: "b2", title: "Same title", section: "backlog", platform: "PS2" },
      { id: "r", title: "Radar game", section: "upcoming", platform: "PS5" },
      { id: "w", title: "Wishlist game", section: "wanted", platform: "Switch" },
      { id: "f", title: "Finished linked", section: "backlog", completedAt: "2026-10-10", shelfId: "s2", platform: "X360", rating: 4 },
      { id: "f2", title: "Finished replay", section: "backlog", completedAt: "2026-11-10", shelfId: "s2", platform: "X360", replayCount: 2 },
      { id: "p", title: "Playing game", section: "backlog", playing: true, platform: "PS5" },
      { id: "n", title: "New game", section: "new", platform: "PS5" },
      { id: "d", title: "Already deleted", section: "backlog", deletedAt: "2026-01-01" },
    ], settings: { defaultOwner: "Tester", customTheme: { mainColorReset: false, mainColor: "#2864dd" }, shelfShowcaseFavoriteGameIds: ["s1"], arbitrary: "Keep settings" }, extra: "Keep envelope" },
    shelf: { sourceGames: [
      { id: "s1", title: "Backlog linked", platform: "PS3", price: 99, notes: "Source notes" },
      { id: "s3", title: "Wishlist game", platform: "Switch", gamelistId: "w" },
    ], games: [
      { id: "s2", title: "Finished linked", platform: "X360", gamelistId: "f", digital: true, price: 15 },
      { id: "s4", title: "Same title", platform: "PS2", notes: "Same title is not a link" },
      { id: "pending", title: "Pending game", pendingCollection: true },
    ], overrides: { s1: { price: 20, notes: "Custom notes", cover: "custom-cover" } }, favoriteGameIds: ["s1"], layout: { order: ["shelf"], hidden: [] }, extra: "Keep shelf envelope" },
  };
}
const values = new Map();
let writes = [];
let failKey = "";
function reset() {
  const data = fixture();
  values.set("gamelist-data", data.gamelist);
  values.set("shelf-data", data.shelf);
  writes = [];
  failKey = "";
  return data;
}
const env = { EDIT_PASSWORD: "test", GAMELIST: {
  async get(key) { return structuredClone(values.get(key) || null); },
  async put(key, value) { if (key === failKey) throw new Error("Save unavailable"); writes.push(key); values.set(key, JSON.parse(value)); },
} };
const request = (body, password = "test") => new Request("https://test.local/api/mass-delete-games", { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", "x-edit-password": password }, ...(body ? { body: JSON.stringify(body) } : {}) });
async function plan(list, selected, alsoLinked) {
  const items = (await (await onRequestGet({ request: request(), env })).json()).items;
  return { list, selected, alsoLinked, expected: deletionTargets(items, selected, alsoLinked).map(({ key, revision }) => ({ key, revision })) };
}
async function post(body) { const response = await onRequestPost({ request: request(body), env }); return { status: response.status, data: await response.json() }; }
function changedRecord(actual, original) {
  const { deletedAt, editedAt, updatedAt, ...rest } = actual;
  assert.ok(deletedAt && deletedAt === editedAt && editedAt === updatedAt);
  assert.deepEqual(rest, original);
}

reset();
const routed = await worker.fetch(request(), env, {});
assert.equal(routed.status, 200);
assert.ok(Array.isArray((await routed.json()).items), "Worker routes the standalone tool API");
assert.equal((await worker.fetch(new Request("https://test.local/api/mass-delete-games", { method: "DELETE" }), env, {})).status, 405);
assert.equal((await onRequestGet({ request: request(null, ""), env })).status, 401);
assert.equal((await onRequestPost({ request: request({ list: "backlog" }, ""), env })).status, 401);
assert.equal((await post({ list: "backlog", selected: [] })).status, 400);
assert.deepEqual(writes, []);
for (const [list, key, linked] of [["backlog", "gamelist:b", "shelf:s1"], ["shelf", "shelf:s2", "gamelist:f"], ["upcoming", "gamelist:r", null], ["wanted", "gamelist:w", "shelf:s3"], ["finished", "gamelist:f", "shelf:s2"]]) {
  for (const alsoLinked of [false, true]) {
    const before = reset();
    const body = await plan(list, [key], alsoLinked);
    const targets = new Set(body.expected.map(item => item.key));
    assert.ok(targets.has(key));
    if (linked) assert.equal(targets.has(linked), alsoLinked);
    const result = await post(body);
    assert.equal(result.status, 200);
    assert.deepEqual(new Set(result.data.deleted), targets);
    const listAfter = values.get("gamelist-data");
    const shelfAfter = values.get("shelf-data");
    for (const game of before.gamelist.games) {
      const actual = listAfter.games.find(item => item.id === game.id);
      if (targets.has(`gamelist:${game.id}`)) changedRecord(actual, game); else assert.deepEqual(actual, game);
    }
    for (const game of before.shelf.games) {
      const actual = shelfAfter.games.find(item => item.id === game.id);
      if (targets.has(`shelf:${game.id}`)) changedRecord(actual, game); else assert.deepEqual(actual, game);
    }
    assert.deepEqual(shelfAfter.sourceGames, before.shelf.sourceGames, "Source records remain intact");
    for (const game of before.shelf.sourceGames) {
      if (targets.has(`shelf:${game.id}`)) changedRecord(shelfAfter.overrides[game.id], before.shelf.overrides[game.id] || {});
      else assert.deepEqual(shelfAfter.overrides[game.id], before.shelf.overrides[game.id]);
    }
    assert.deepEqual(listAfter.settings, before.gamelist.settings);
    assert.deepEqual(shelfAfter.favoriteGameIds, before.shelf.favoriteGameIds);
    assert.deepEqual(shelfAfter.layout, before.shelf.layout);
    assert.equal(listAfter.extra, before.gamelist.extra);
    assert.equal(shelfAfter.extra, before.shelf.extra);
  }
}
reset();
const catalogue = await deletionCatalogue(fixture());
assert.equal(catalogue.some(item => item.id === "d"), false);
assert.equal(catalogue.find(item => item.id === "p").list, "playing");
assert.equal(catalogue.find(item => item.id === "pending").list, "new");
const legacy = await deletionCatalogue({ gamelist: { games: [{ id: "legacy" }, { id: "preorder", section: "wanted", preorderStore: "GAME.es" }] }, shelf: {} });
assert.equal(legacy.find(item => item.id === "legacy").list, "wanted");
assert.equal(legacy.find(item => item.id === "preorder").list, "upcoming");
const allShelf = catalogue.filter(item => item.list === "shelf").map(item => item.key);
const allPlan = await plan("shelf", allShelf, true);
assert.equal(allPlan.expected.length, 8, "Four Shelf games and their four actual linked listings");
const allResult = await post(allPlan);
assert.equal(allResult.status, 200);
assert.equal(allResult.data.deleted.length, 8);
const remaining = await deletionCatalogue({ gamelist: values.get("gamelist-data"), shelf: values.get("shelf-data") });
assert.equal(remaining.some(item => allPlan.expected.some(target => target.key === item.key)), false, "Deleted listings stay absent on reload");
reset();
const individual = await plan("shelf", ["shelf:s2"], ["gamelist:f"]);
individual.linked = ["gamelist:f"];
delete individual.alsoLinked;
assert.equal(individual.expected.length, 2);
assert.equal((await post(individual)).status, 200);
assert.ok(values.get("gamelist-data").games.find(game => game.id === "f").deletedAt);
assert.equal(values.get("gamelist-data").games.find(game => game.id === "f2").deletedAt, undefined, "Unchecked replay is kept");
reset();
const invalidLink = await plan("shelf", ["shelf:s2"], false);
invalidLink.linked = ["gamelist:r"];
delete invalidLink.alsoLinked;
assert.equal((await post(invalidLink)).status, 409);
assert.deepEqual(writes, []);
reset();
const unrelated = await plan("backlog", ["gamelist:b2"], true);
assert.equal(unrelated.expected.length, 1, "Titles do not establish destructive links");
const stale = await plan("backlog", ["gamelist:b"], true);
values.get("shelf-data").overrides.s1.notes = "Edited elsewhere";
assert.equal((await post(stale)).status, 409);
assert.deepEqual(writes, []);
reset();
const changedLink = await plan("backlog", ["gamelist:b"], true);
values.get("gamelist-data").games[0].shelfId = "s4";
assert.equal((await post(changedLink)).status, 409);
assert.deepEqual(writes, []);
reset();
const wrongList = await plan("finished", ["gamelist:f"], false);
wrongList.list = "backlog";
assert.equal((await post(wrongList)).status, 409);
assert.deepEqual(writes, []);
reset();
const failed = await plan("backlog", ["gamelist:b"], true);
failKey = "shelf-data";
const failure = await post(failed);
assert.equal(failure.status, 500);
assert.deepEqual(failure.data.deleted, ["gamelist:b"]);
assert.equal(values.get("shelf-data").overrides.s1.deletedAt, undefined);
console.log("Endpoint checks passed: five lists, linked opt-in, source overrides, replay links, unchanged records/settings, conflict rejection, auth and partial save reporting.");

// Serve the real endpoint and files against isolated in-memory collection data.
reset();
const mime = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/settings-data-preview.html") {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"></head><body><main class="shell"><div class="settings-csv-data">${settingsRows}</div></main></body></html>`);
      return;
    }
    if (url.pathname === "/api/mass-delete-games") {
      let body = ""; for await (const chunk of req) body += chunk;
      const input = new Request(url, { method: req.method, headers: { ...req.headers, "x-edit-password": "test" }, ...(body ? { body } : {}) });
      const result = await (req.method === "POST" ? onRequestPost : onRequestGet)({ request: input, env });
      res.writeHead(result.status, Object.fromEntries(result.headers)); res.end(Buffer.from(await result.arrayBuffer())); return;
    }
    const file = path.resolve(root, "." + url.pathname);
    if (!file.startsWith(root + path.sep)) throw new Error("Invalid path");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" }); res.end(body);
  } catch (error) { res.writeHead(404); res.end(error.message); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  for (const width of [390, 800, 1440]) {
    reset();
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(origin + "/mass-delete-games.html");
    await page.waitForFunction(() => !document.documentElement.classList.contains("dev-tools-loading"));
    await page.getByText("Click a game to select it.", { exact: false }).waitFor();
    assert.equal(await page.locator("[data-select]").count(), 2);
    assert.equal(await page.locator("[data-select]").count(), await page.locator("[data-select] .game-row-cover").count(), "Primary listings have an image or fallback");
    assert.equal(await page.locator("[data-linked] img").count(), 0, "Connections omit cover images");
    const typography = await page.evaluate(() => {
      const read = node => {
        const style = getComputedStyle(node);
        return [style.fontFamily, style.fontSize, style.fontWeight, style.lineHeight, style.color, style.textTransform];
      };
      return ["strong", "small"].map(tag => ({
        primary: read(document.querySelector(`[data-select="gamelist:b"] .mass-delete-copy ${tag}`)),
        linked: read(document.querySelector(`[data-linked="shelf:s1"] .mass-delete-copy ${tag}`)),
      }));
    });
    for (const text of typography) assert.deepEqual(text.primary, text.linked, "Primary and linked typography matches");
    assert.equal(typography[0].primary[1], "14px");
    assert.equal(typography[1].primary[1], "12px");
    assert.equal(await page.locator('[data-select="gamelist:b"] .game-row-cover').getAttribute("src"), "/assets/branding/Icon.png");
    assert.equal(await page.locator(".game-row-description, .game-row-prices").count(), 0, "Compact rows omit description and prices");
    assert.equal((await page.locator("#games").textContent()).includes("Do not show description"), false);
    await page.waitForFunction(() => {
      const tabs = document.querySelector("#listTabs");
      return Math.abs(parseFloat(getComputedStyle(tabs, "::before").left) - tabs.querySelector(".active").offsetLeft) < 1;
    });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.equal(await page.locator("#gameCount").textContent(), "2 games");
    await page.selectOption("#platform", "PS2");
    assert.equal(await page.locator("#gameCount").textContent(), "1 game");
    assert.equal(await page.locator("[data-select]").getAttribute("data-select"), "gamelist:b2");
    await page.selectOption("#platform", "all");
    await page.selectOption("#order", "title-desc");
    assert.equal(await page.locator("[data-select]").first().getAttribute("data-select"), "gamelist:b2");
    await page.selectOption("#order", "title-asc");
    assert.equal(await page.locator("#mediaToggle button").count(), 1, "The shared single cycling button is used");
    await page.locator("#mediaToggle button").click();
    assert.equal(await page.locator("#mediaToggle button").getAttribute("data-media"), "physical");
    await page.locator("#mediaToggle button").click();
    assert.equal(await page.locator("#gameCount").textContent(), "0 games");
    await page.locator("#mediaToggle button").click();
    await page.locator("#mediaToggle button").click();
    assert.equal(await page.locator("#gameCount").textContent(), "2 games");
    await page.locator("#mediaToggle button").click();
    await page.locator("#mediaToggle button").click();
    if (width >= 800) {
      const positions = await page.evaluate(() => ["search", "selectAll", "clear"].map(id => document.getElementById(id).getBoundingClientRect().bottom));
      assert.ok(Math.max(...positions) - Math.min(...positions) <= 1, "Search and actions align at their bottom edge");
    }
    for (const [list, count] of [["shelf", 4], ["upcoming", 1], ["wanted", 1], ["finished", 2], ["backlog", 2]]) {
      await page.locator(`[data-list="${list}"]`).click();
      assert.equal(await page.locator("[data-select]").count(), count, list);
    }
    await page.locator('[data-select="gamelist:b"]').click();
    assert.equal(await page.locator("#selectionCount").textContent(), "1 listing to delete.");
    assert.match(await page.locator('[data-select="gamelist:b"] input').evaluate(node => getComputedStyle(node).backgroundImage), /checkbox-check\.svg/);
    await page.locator('[data-include-linked="shelf:s1"]').check();
    assert.equal(await page.locator('[data-linked="shelf:s1"]').getAttribute("data-selected"), "true");
    assert.match(await page.locator("#selectionCount").textContent(), /2 listings/);
    await page.locator("#deleteSelected").click();
    assert.equal(writes.length, 0, "Delete opens review without writing");
    assert.equal(await page.locator("#confirmGames li").count(), 2);
    await page.locator("#cancelDelete").click();
    assert.equal(writes.length, 0, "Cancel does not delete");
    await page.locator("#deleteSelected").click();
    await page.locator("#confirmButton").click();
    await page.getByText("Deleted 2 listings.", { exact: true }).waitFor();
    assert.ok(values.get("gamelist-data").games[0].deletedAt);
    assert.ok(values.get("shelf-data").overrides.s1.deletedAt);
    assert.equal(await page.locator("[data-select]").count(), 1);
    await page.locator("#selectAll").click();
    await page.locator("#deleteSelected").click();
    assert.equal(await page.locator("#confirmButton").isEnabled(), true, "A second deletion can be confirmed");
    await page.locator("#cancelDelete").click();
    await page.locator('[data-list="shelf"]').click();
    await page.locator('[data-select="shelf:s2"]').click();
    assert.equal(await page.locator("[data-linked]").count(), 3, "Both finished replays and wishlist links are visible");
    await page.locator('[data-include-linked="gamelist:f"]').check();
    assert.equal(await page.locator('[data-include-linked="gamelist:f2"]').isChecked(), false);
    assert.equal(await page.locator("#selectionCount").textContent(), "2 listings to delete.");
    await page.locator('[data-include-linked="gamelist:f2"]').check();
    assert.equal(await page.locator("#selectionCount").textContent(), "3 listings to delete.");
    await page.locator("#mediaToggle button").click();
    await page.locator("#mediaToggle button").click();
    assert.equal(await page.locator("#gameCount").textContent(), "1 game");
    await page.locator("#mediaToggle button").click();
    if (width === 1440) await page.screenshot({ path: path.join(os.tmpdir(), "gamelist-mass-delete.png"), fullPage: true, animations: "disabled" });
  }
  assert.deepEqual(errors, []);
  await page.goto(origin + "/settings-data-preview.html");
  assert.equal(await page.locator(".settings-csv-row").first().locator(".settings-csv-label").textContent(), "Mass delete games");
  const manage = page.getByRole("link", { name: "Manage", exact: true });
  assert.equal(await manage.getAttribute("href"), "/mass-delete-games.html");
  const geometry = await manage.evaluate(node => ({ right: node.getBoundingClientRect().right, rowRight: node.closest(".settings-csv-row").getBoundingClientRect().right, underline: getComputedStyle(node).textDecorationLine }));
  assert.ok(Math.abs(geometry.right - geometry.rowRight) < 1);
  assert.equal(geometry.underline, "none");
  await page.screenshot({ path: path.join(os.tmpdir(), "gamelist-mass-delete-settings.png"), fullPage: true });
  console.log("Browser checks passed: Settings placement, all five lists, 390/800/1440px, linked marks, cancel/confirm, second deletion and actual saved records.");
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

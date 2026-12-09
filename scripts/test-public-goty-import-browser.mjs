import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
const playwright = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import("playwright");
const origin = "http://127.0.0.1:18872";
const server = spawn(process.execPath, ["server.mjs"], { cwd:new URL("../", import.meta.url), env:{ ...process.env, PORT:"18872" }, stdio:["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => { server.stdout.once("data", resolve); server.once("error", reject); server.once("exit", code => reject(new Error(`Server exited: ${code}`))); });
const browser = await playwright.chromium.launch({ headless:true, ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }) });
const storageKey = "gamelist:public-goty:v1";
const keys = ["fun", "singleplayer", "multiplayer", "indie", "soundtrack", "surprise", "disappointment"];
const games = keys.map((key, index) => ({ id:`host-${key}`, igdbId:index + 100, title:`Host ${key}`, cover:"/assets/branding/Icon.png", releaseDate:"2020-05-10", developer:"Host Studio", publisher:"Host Publisher", genres:["Adventure"], tags:["Fantasy"], metadataVersion:1 }));
const host = { settings:{ defaultOwner:"Alex Morgan", gameOfTheYear:{ 2026:{ picks:Object.fromEntries(games.map((game, i) => [keys[i], game.id])) } } }, games };
const custom = [{ key:"custom-keep", title:"Keep my category" }];
const seed = { years:{ 2025:{ fun:{ id:"old", title:"Last year's choice" } }, 2026:{ fun:{ id:"previous", title:"Previous GOTY" }, "custom-keep":{ id:"keep", title:"Keep my game", notes:"Preserve all fields" } } }, categoryStates:{ 2026:{ active:[...keys.slice(0, 6), "custom-keep"], custom } } };
const readSaved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), storageKey);
async function open({ loggedIn = true, saved = seed, width = 1440 } = {}) {
  const context = await browser.newContext({ viewport:{ width, height:1000 }, serviceWorkers:"block" });
  const page = await context.newPage();
  const state = { loggedIn, syncError:false, host:structuredClone(host), requests:[], errors:[] };
  page.on("pageerror", error => state.errors.push(error.message));
  await page.addInitScript(({ key, saved }) => { if (window.top !== window) return; localStorage.setItem(key, JSON.stringify(saved)); sessionStorage.setItem("gamelist-editor", "true"); }, { key:storageKey, saved });
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url());
    state.requests.push({ method:route.request().method(), path:url.pathname });
    assert.equal(route.request().method(), "GET", "Import never writes to the host");
    if (url.pathname === "/api/auth") return route.fulfill({ json:{ ok:state.loggedIn } });
    if (url.pathname === "/api/sync") return route.fulfill(state.syncError ? { status:503, json:{ error:"Unavailable" } } : { json:state.host });
    if (url.pathname === "/api/goty") return route.fulfill({ json:{ results:[] } });
    return route.abort();
  });
  await page.goto(origin + "/goty");
  await page.waitForFunction(() => !document.documentElement.classList.contains("goty-loading"));
  if (loggedIn) await page.locator("#importHostPicks").waitFor({ state:"visible" });
  return { context, page, state };
}
try {
  for (const width of [1440, 390]) {
    const { context, page, state } = await open({ width });
    assert.equal(await page.locator("#importHostPicks").textContent(), "Import yours, Alex Morgan");
    const paragraph = await page.locator(".goty-intro-copy > p").first().boundingBox(), button = await page.locator("#importHostPicks").boundingBox();
    assert.ok(button.y >= paragraph.y + paragraph.height, "Import button is below the hero paragraph");
    // Import reads fresh host records rather than the initial theme snapshot.
    state.host.games[0].title = "My latest host GOTY";
    const sourceBefore = structuredClone(state.host);
    await page.locator("#importHostPicks").click();
    await page.waitForFunction(() => document.querySelector("#hostImportStatus").textContent === "Imported 7 of your picks.");
    const saved = await readSaved(page);
    assert.equal(saved.years[2026].fun.title, "My latest host GOTY");
    assert.equal(saved.years[2026].fun.id, "igdb:100");
    assert.equal(saved.years[2026].fun.year, "2020");
    assert.equal(saved.years[2026].fun.developer, "Host Studio");
    assert.deepEqual(saved.years[2026]["custom-keep"], seed.years[2026]["custom-keep"]);
    assert.deepEqual(saved.years[2025], seed.years[2025]);
    assert.deepEqual(saved.categoryStates[2026].active, [...seed.categoryStates[2026].active, "disappointment"]);
    assert.equal(Object.keys(saved.years[2026]).length, 8);
    assert.deepEqual(state.host, sourceBefore, "Host records and settings remain unchanged");
    assert.equal(await page.locator("#download").isDisabled(), false);
    if (width > 689) {
      await page.frameLocator("#pickingPoster").getByRole("heading", { name:"My latest host GOTY", exact:true }).waitFor();
    } else assert.equal(await page.locator('#mobilePicks [data-pick="fun"] .goty-pick-title').textContent(), "My latest host GOTY");
    assert.deepEqual(state.errors, []);
    await context.close();
  }
  {
    const { context, page, state } = await open();
    state.host.settings.gameOfTheYear[2026].picks = { anticipated:"host-surprise" };
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"Imported 1 of your picks." }).waitFor();
    const saved = await readSaved(page);
    assert.equal(saved.years[2026]["award-anticipated"].title, "Host surprise", "Regular GOTY Most Anticipated maps to the landing category");
    assert.ok(saved.categoryStates[2026].active.includes("award-anticipated"));
    assert.equal(saved.years[2026].anticipated, undefined);
    await context.close();
  }
  {
    const { context, page } = await open({ loggedIn:false });
    assert.equal(await page.locator("#importHostPicks").isVisible(), false, "A stale local login flag cannot show import");
    assert.deepEqual((await readSaved(page)).years, seed.years);
    await context.close();
  }
  {
    const { context, page, state } = await open();
    const main = await context.newPage();
    let releaseLogout;
    const logoutGate = new Promise(resolve => { releaseLogout = resolve; });
    await page.evaluate(() => {
      window.logoutSignals = 0;
      window.addEventListener("storage", event => {
        if (event.key === "gamelist-editor-signal") window.logoutSignals++;
        if (event.key === "gamelist-test-logout-barrier") window.logoutBarrier = true;
      });
    });
    await main.route("**/app.js", async route => {
      const response = await route.fetch();
      await route.fulfill({ response, body:(await response.text()) + "\nwindow.logoutForTest = toggleEditMode; window.canEditForTest = () => state.canEdit;" });
    });
    await main.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/auth" && route.request().method() === "DELETE") {
        await logoutGate; state.loggedIn = false;
        return route.fulfill({ json:{ ok:true } });
      }
      if (path === "/api/auth") return route.fulfill({ json:{ ok:state.loggedIn } });
      if (path === "/api/sync") return route.fulfill({ json:state.host });
      return route.fulfill({ json:{ games:[], achievements:[], trophies:[], needsSetup:true } });
    });
    await main.goto(origin + "/", { waitUntil:"domcontentloaded" });
    await main.waitForFunction(() => window.canEditForTest?.());
    const logoutStarted = main.waitForRequest(request => new URL(request.url()).pathname === "/api/auth" && request.method() === "DELETE");
    await main.evaluate(() => { void window.logoutForTest(); });
    await logoutStarted;
    await main.evaluate(() => localStorage.setItem("gamelist-test-logout-barrier", "1"));
    await page.waitForFunction(() => window.logoutBarrier);
    assert.equal(await page.evaluate(() => window.logoutSignals), 0, "Main-page logout waits for the server before notifying other tabs");
    releaseLogout();
    await page.locator("#importHostPicks").waitFor({ state:"hidden" });
    assert.deepEqual((await readSaved(page)).years, seed.years, "Logout hides import without changing picks");
    await context.close();
  }
  for (const event of ["focus", "pageshow"]) {
    const { context, page, state } = await open();
    state.loggedIn = false;
    await page.evaluate(type => window.dispatchEvent(type === "pageshow" ? new PageTransitionEvent(type, { persisted:true }) : new Event(type)), event);
    await page.locator("#importHostPicks").waitFor({ state:"hidden" });
    await context.close();
  }
  {
    const { context, page, state } = await open();
    const before = await readSaved(page);
    state.loggedIn = false;
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"Sign in to your Gamelist" }).waitFor();
    assert.equal(await page.locator("#importHostPicks").isVisible(), false);
    assert.deepEqual(await readSaved(page), before, "An expired session cannot change landing picks");
    await context.close();
  }
  {
    const { context, page, state } = await open();
    const before = await readSaved(page);
    state.syncError = true;
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"Could not load" }).waitFor();
    assert.deepEqual(await readSaved(page), before, "Failed imports preserve landing state");
    assert.equal(await page.locator("#importHostPicks").isDisabled(), false);
    await context.close();
  }
  {
    const { context, page, state } = await open();
    const before = await readSaved(page);
    state.host.settings.gameOfTheYear = { 2025:state.host.settings.gameOfTheYear[2026] };
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"No saved GOTY picks for 2026" }).waitFor();
    assert.deepEqual(await readSaved(page), before, "Other years are not imported into the current year");
    state.host = structuredClone(host);
    state.host.games.forEach(game => { game.deletedAt = "2026-01-01"; });
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"No saved GOTY picks for 2026" }).waitFor();
    assert.deepEqual(await readSaved(page), before, "Deleted games are not imported");
    await context.close();
  }
  {
    const full = structuredClone(seed);
    full.categoryStates[2026].custom.push({ key:"custom-two", title:"Second" }, { key:"custom-three", title:"Third" });
    full.categoryStates[2026].active = [...keys.slice(0, 5), ...full.categoryStates[2026].custom.map(row => row.key)];
    const { context, page } = await open({ saved:full });
    await page.locator("#importHostPicks").click();
    await page.locator("#hostImportStatus").filter({ hasText:"Make room in your 8 categories to import 2 more." }).waitFor();
    const saved = await readSaved(page);
    assert.equal(saved.categoryStates[2026].active.length, 8);
    assert.deepEqual(saved.years[2026]["custom-keep"], full.years[2026]["custom-keep"]);
    await context.close();
  }
  console.log("Public GOTY import: signed-in desktop/mobile button, current host picks, metadata, optional categories, local pick preservation, limits, expired sessions and failed reads passed; no host writes.");
} finally { await browser.close(); server.kill(); }

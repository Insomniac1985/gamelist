import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { onRequestGet as getList, onRequestPut as putList } from "../functions/api/sync.js";
const playwright = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import("playwright");
const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const playedKeys = ["fun", "singleplayer", "multiplayer", "indie", "soundtrack", "surprise"];
const base = { platform:"PS5", cover:"/assets/branding/Icon.png", genres:[], tags:[], owners:["Tester"], developer:"Studio", publisher:"Publisher", releaseDate:"2026-01-01" };
const played = playedKeys.map((key, index) => ({ ...base, id:`played-${key}`, title:`Played ${key}`, section:"backlog", completedAt:"2026-06-01", multiplayer:key === "multiplayer", tags:key === "indie" ? ["Indie"] : [], ratingScore:index + 3 }));
const radar = [
  { ...base, id:"future-a", title:"A Future Game", section:"upcoming", ratingScore:10 },
  { ...base, id:"preorder-z", title:"Z Preordered", section:"upcoming", preorderStore:"Amazon", ratingScore:1 },
  { ...base, id:"preorder-y", title:"Y Preordered", section:"upcoming", preorderStore:"GAME", ratingScore:2 },
  { ...base, id:"future-dlc", title:"D Future Expansion", section:"upcoming", dlc:true },
].map(game => ({ ...game, releaseDate:"2030-01-01" }));
const excluded = [
  { ...base, id:"wishlist", title:"Wishlist Game", section:"wanted" },
  { ...base, id:"backlog", title:"Backlog Game", section:"backlog" },
  { ...base, id:"deleted", title:"Deleted Radar Game", section:"upcoming", deletedAt:"2026-01-01" },
  { ...base, id:"completed-radar", title:"Completed Radar Game", section:"upcoming", completedAt:"2025-01-01" },
];
const initialGames = [...played, ...radar, ...excluded];
const initialPicks = Object.fromEntries(playedKeys.map(key => [key, `played-${key}`]));
const values = new Map([["gamelist-data", JSON.stringify({ games:initialGames, settings:{ defaultOwner:"Tester", language:"en", disableLoginAnimation:true, gotyAlwaysShow:true, gameOfTheYear:{ 2026:{ picks:{ ...initialPicks, disappointment:"played-fun" }, published:true } } } })]]);
const env = { EDIT_PASSWORD:"test", GAMELIST:{ async get(key) { return values.has(key) ? JSON.parse(values.get(key)) : null; }, async put(key, value) { values.set(key, value); } } };
const mime = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".json":"application/json", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".ttf":"font/ttf", ".otf":"font/otf" };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/version.json") { res.writeHead(200, { "Content-Type":"application/json" }); res.end(JSON.stringify({ version:"test", notificationVersion:0 })); return; }
    if (url.pathname.startsWith("/api/")) {
      let body = ""; for await (const chunk of req) body += chunk;
      const request = new Request(url, { method:req.method, headers:{ ...req.headers, "x-edit-password":"test" }, ...(body ? { body } : {}) });
      const response = url.pathname === "/api/sync" ? await (req.method === "PUT" ? putList : getList)({ request, env })
        : Response.json(url.pathname === "/api/auth" ? { ok:true } : { games:[], sourceGames:[], overrides:{}, achievements:[], trophies:[], needsSetup:true });
      res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(Buffer.from(await response.arrayBuffer())); return;
    }
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403); res.end(); return; }
    let body = await readFile(file);
    if (path.basename(file) === "app.js") body = Buffer.from(body.toString() + `
window.anticipatedTest = {
 state:()=>({picks:state.settings.gameOfTheYear['2026'],played:gameOfTheYearCandidateGames('2026').map(game=>game.id),stats:gameOfTheYearFinishedStatsGames('2026').map(game=>game.id)}),
 auto:()=>gameOfTheYearAutoPicks('2026'),
 export:async()=>{const html=await gameOfTheYearExportHtml('2026');const doc=new DOMParser().parseFromString(html,'text/html');return {text:doc.body.textContent,categories:[...doc.querySelectorAll('.goty-export-category')].map(el=>el.textContent)};},
 withoutRadar:()=>{state.games=state.games.filter(game=>game.section!=='upcoming');openGameOfTheYearDialog('2026',{force:true});},
 movedFromRadar:()=>{gameById(state.settings.gameOfTheYear['2026'].picks.anticipated).section='backlog';renderGameOfTheYear();},
};`);
    res.writeHead(200, { "Content-Type":mime[path.extname(file).toLowerCase()] || "application/octet-stream" }); res.end(body);
  } catch (error) { res.writeHead(404); res.end(error.message); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await playwright.chromium.launch({ headless:true, ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }) });
try {
  const page = await browser.newPage({ viewport:{ width:1440, height:1000 }, serviceWorkers:"block" });
  page.setDefaultTimeout(15000);
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  const load = async () => { await page.goto(origin, { waitUntil:"domcontentloaded" }); await page.waitForFunction(() => window.anticipatedTest && !document.documentElement.classList.contains("theme-booting")); await page.locator("#gotyEditButton").waitFor({ state:"visible" }); };
  await load();
  assert.equal(await page.getByRole("link", { name:"Select your GOTYs", exact:true }).getAttribute("href"), "/goty");
  const yearBox = await page.locator(".goty-year-select").boundingBox(), ownBox = await page.locator(".goty-make-own-button").boundingBox();
  assert.ok(ownBox.x + ownBox.width <= yearBox.x && Math.abs(ownBox.y - yearBox.y) < 3, "Select your GOTYs sits before the year on desktop");
  const desktopEdit = await page.locator("#gotyEditButton").boundingBox(), desktopDownload = await page.locator("#gotySaveButton").boundingBox();
  assert.equal(ownBox.height, desktopEdit.height, "Select your GOTYs matches the edit button height");
  assert.equal(ownBox.height, desktopDownload.height, "Select your GOTYs matches the download button height");
  await page.locator("#gotySaveButton").hover();
  assert.equal(await page.locator("#gotySaveButton .download-arrow").evaluate(el => getComputedStyle(el).animationIterationCount), "infinite");
  assert.equal(await page.locator("#gotySaveButton clipPath rect").getAttribute("height"), "18.5");
  await page.emulateMedia({ reducedMotion:"reduce" });
  assert.equal(await page.locator("#gotySaveButton .download-arrow").evaluate(el => getComputedStyle(el).animationName), "none");
  await page.emulateMedia({ reducedMotion:"no-preference" });
  assert.equal(await page.locator(".goty-make-own-button").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(255, 0, 57)", "The button uses the site's main color");
  const initial = await page.evaluate(() => window.anticipatedTest.state());
  assert.deepEqual(initial.played.sort(), played.map(game => game.id).sort(), "Radar games do not enter played-game categories");
  assert.equal(initial.stats.length, 6, "Radar does not inflate yearly played stats");
  assert.equal(initial.picks.picks.disappointment, undefined);
  assert.equal(initial.picks.legacyPicks.disappointment, "played-fun", "Retired picks remain preserved separately");
  const automatic = await page.evaluate(() => window.anticipatedTest.auto());
  assert.ok(["preorder-y", "preorder-z"].includes(automatic.anticipated), "Automatic picks prefer preorders too");
  await page.locator("#gotyEditButton").click();
  const anticipated = page.locator('[data-goty-category="anticipated"]');
  await anticipated.waitFor();
  assert.equal(await page.locator('[data-goty-category="disappointment"]').count(), 0);
  assert.match(await anticipated.locator(".goty-picker-category").innerText(), /MOST ANTICIPATED.*Optional/s);
  for (const order of ["name", "rating", "time", "platform"]) {
    await page.locator("#gotyPickerOrder").selectOption(order, { force:true });
    const choices = await anticipated.locator(".goty-choice-card").evaluateAll(cards => cards.map(card => card.dataset.gameId));
    assert.deepEqual(choices.slice(0, 2).sort(), ["preorder-y", "preorder-z"], `Preorders are first with ${order} sorting`);
    assert.deepEqual([...choices].sort(), radar.map(game => game.id).sort(), "Only Radar games are offered");
  }
  const otherIds = await page.locator('.goty-picker-field:not([data-goty-category="anticipated"]) .goty-choice-card').evaluateAll(cards => cards.map(card => card.dataset.gameId));
  assert.ok(otherIds.every(id => id.startsWith("played-")), "Other awards keep played-game choices");
  await anticipated.locator('[data-game-id="preorder-z"]').click();
  await page.locator('#gotyForm .goty-publish-button').click();
  await page.locator("#gotyDialog").waitFor({ state:"hidden" });
  const stored = JSON.parse(values.get("gamelist-data"));
  assert.equal(stored.settings.gameOfTheYear[2026].picks.anticipated, "preorder-z");
  assert.deepEqual(Object.fromEntries(playedKeys.map(key => [key, stored.settings.gameOfTheYear[2026].picks[key]])), initialPicks);
  assert.equal(stored.settings.gameOfTheYear[2026].legacyPicks.disappointment, "played-fun");
  assert.deepEqual(stored.games, initialGames, "Saving awards preserves every game and record field");
  await page.locator('#gotyGrid .goty-card[data-id="preorder-z"]').waitFor();
  const exported = await page.evaluate(() => window.anticipatedTest.export());
  assert.ok(exported.categories.includes("MOST ANTICIPATED"));
  assert.ok(!exported.categories.includes("BIGGEST DISAPPOINTMENT"));
  assert.match(exported.text, /Z Preordered/);
  await page.evaluate(() => window.anticipatedTest.movedFromRadar());
  assert.equal(await page.locator('#gotyGrid .goty-card[data-id="preorder-z"]').count(), 1, "A saved pick remains visible after leaving Radar");
  assert.match((await page.evaluate(() => window.anticipatedTest.export())).text, /Z Preordered/, "A saved pick remains exportable after leaving Radar");
  await load();
  await page.locator('#gotyGrid .goty-card[data-id="preorder-z"]').waitFor();
  for (const width of [320, 390, 689]) {
    await page.setViewportSize({ width, height:1000 });
    assert.equal(await page.getByRole("link", { name:"Select your GOTYs", exact:true }).isVisible(), true);
    const mobileLink = await page.locator(".goty-make-own-button").boundingBox(), mobileYear = await page.locator(".goty-year-select").boundingBox();
    const edit = await page.locator("#gotyEditButton").boundingBox(), download = await page.locator("#gotySaveButton").boundingBox();
    assert.ok(mobileLink.x >= 0 && mobileLink.x + mobileLink.width <= width, "The new link fits the mobile viewport");
    assert.ok(Math.abs(edit.y - download.y) < 1 && mobileYear.y >= edit.y + edit.height && mobileLink.y >= mobileYear.y + mobileYear.height, `Three mobile rows at ${width}px: ${JSON.stringify({edit,download,mobileYear,mobileLink})}`);
    assert.equal(mobileLink.height, edit.height); assert.equal(mobileLink.height, download.height);
    const dropdown = await page.locator(".goty-year-select .platform-logo-button").boundingBox();
    assert.ok(mobileLink.y - dropdown.y - dropdown.height <= 8, `The button sits directly below the dropdown at ${width}px`);
  }
  await page.setViewportSize({ width:390, height:1000 });
  await page.locator("#gotyEditButton").click();
  assert.equal(await anticipated.locator('.goty-choice-card.is-selected').getAttribute("data-game-id"), "preorder-z", "The Radar selection survives reload and mobile layout");
  await anticipated.locator('[data-game-id="preorder-z"]').click();
  await page.locator('#gotyForm .goty-publish-button').click();
  await page.locator("#gotyDialog").waitFor({ state:"hidden" });
  assert.equal(JSON.parse(values.get("gamelist-data")).settings.gameOfTheYear[2026].picks.anticipated, "", "Most Anticipated remains optional");
  await page.evaluate(() => window.anticipatedTest.withoutRadar());
  assert.equal(await anticipated.count(), 0, "An empty Radar hides the category");
  assert.deepEqual(errors, []);
  console.log("Regular GOTY: Radar-only Most Anticipated, preorders first with every sort, optional category, save/reload/mobile/export, played-stat isolation and record preservation passed.");
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

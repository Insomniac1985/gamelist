import assert from "node:assert/strict";
import http from "node:http";
import path from "node:path";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import os from "node:os";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright");
const root = path.resolve(fileURLToPath(new URL("../", import.meta.url)));
const routes = ["gamelist-metadata", "gamelist-mass-add", "shelf-metadata", "shelf-price-audit", "shelf-import-digital", "shelf-covers", "shelf-mass-add", "secret-status"];
const handlers = new Map(await Promise.all(routes.map(async name => [name, (await import(`../functions/api/${name}.js`)).onRequestGet])));
let settings = {};
const games = [{ id: "sample", title: "Sample game", platform: "PS3", section: "new" }];
const env = { EDIT_PASSWORD: "test", IGDB_CLIENT_ID: "test", IGDB_CLIENT_SECRET: "test", GAMELIST: {
  async get(key) { return key === "gamelist-data" ? { games, settings } : key === "shelf-data" ? { games, sourceGames: [], overrides: {} } : null; },
} };
const mime = { ".css": "text/css", ".js": "text/javascript", ".html": "text/html", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let response;
    if (url.pathname === "/api/sync") response = Response.json({ games, settings });
    else if (url.pathname === "/api/secret-status" && url.searchParams.get("format") === "json") response = Response.json({ PSN_NPSSO: true, working: { PSN: true, STEAM: false } });
    else if (handlers.has(url.pathname.slice(5))) response = await handlers.get(url.pathname.slice(5))({ request: new Request(url, { headers: { ...req.headers, "x-edit-password": "test" } }), env });
    if (response) {
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) throw new Error("Invalid path");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch (error) { res.writeHead(404); res.end(error.message); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true, channel: "chrome" });
try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  for (const mode of ["dark", "light"]) {
    settings = { defaultOwner: "Tester", customTheme: { mode, mainColorReset: false, mainColor: "#2864dd", accentFont: "antique", gradient: true, gradientColor: "#79f2ce" } };
    await page.addInitScript(value => localStorage.setItem("gamelist:settings:v1", JSON.stringify(value)), settings);
    for (const width of [390, 800, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const route of [...routes.map(name => `/api/${name}`), "/dev-sounds.html"]) {
        console.log(`Checking ${mode} ${width} ${route}`);
        const response = await page.goto(origin + route);
        assert.equal(response.status(), 200, route);
        await page.waitForSelector("body.dev-tools .shell", { timeout: 5000 }).catch(error => { throw new Error(`${route}: ${errors.join("; ")} (${error.message})`); });
        await page.evaluate(() => document.fonts.ready);
        const result = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          sharedCss: Boolean(document.querySelector('link[href="/styles.css"]')),
          controls: [...document.querySelectorAll("button")].every(button => button.matches(".primary-button, .ghost-button, .icon-button, .danger-button")),
          light: document.documentElement.classList.contains("theme-light"),
          accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(),
          heading: Boolean(document.querySelector('[role="heading"][aria-level="1"]')),
        }));
        assert.equal(result.overflow, false, `${route} overflows at ${width} (${mode})`);
        assert.equal(result.sharedCss && result.controls && result.heading, true, route);
        assert.equal(result.light, mode === "light", route);
        assert.equal(result.accent, "#2864dd", route);
        if (mode === "dark" && width === 1440 && ["/api/gamelist-metadata", "/dev-sounds.html"].includes(route)) {
          await page.screenshot({ path: path.join(os.tmpdir(), `gamelist-${route.endsWith("html") ? "sound-lab" : "metadata"}.png`), fullPage: true });
        }
        if (route === "/api/secret-status") await page.getByText("Checks loaded.", { exact: false }).waitFor();
        if (route === "/dev-sounds.html") {
          await page.locator('[data-rate="3"]').click();
          assert.match(await page.locator("#ratingOutput").textContent(), /3/);
          await page.locator("#nextSlide").click();
          await page.waitForFunction(() => document.querySelector("#testSlider").scrollLeft > 0);
        }
      }
    }
  }
  assert.deepEqual(errors, []);
  const unauthorized = await handlers.get("secret-status")({ request: new Request(origin + "/api/secret-status?format=json"), env });
  assert.equal(unauthorized.status, 401);
  console.log("Passed: all nine tool pages at 390/800/1440px in dark/light custom themes; shared styles, no overflow, health JSON auth, sound rating and slider.");
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }

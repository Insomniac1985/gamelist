import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
const playwright = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import("playwright");
const origin = "http://127.0.0.1:18871";
const server = spawn(process.execPath, ["server.mjs"], { cwd: new URL("../", import.meta.url), env: { ...process.env, PORT: "18871" }, stdio: ["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => { server.stdout.once("data", resolve); server.once("error", reject); server.once("exit", code => reject(new Error(`Server exited: ${code}`))); });
const browser = await playwright.chromium.launch({ headless: true, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) });
try {
  const page = await browser.newPage({ acceptDownloads: true, serviceWorkers: "block", viewport: { width: 1440, height: 1000 } });
  await page.addInitScript(() => {
    if (!localStorage.getItem("gamelist:public-goty:v1")) localStorage.setItem("gamelist:public-goty:v1", JSON.stringify({ year: "2024", themeStyle: "default", color: "#11ff11", mode: "light" }));
  });
  const errors = [], apiRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  let unavailable = false;
  const categories = ["fun", "singleplayer", "multiplayer", "indie", "soundtrack", "surprise", "disappointment"];
  const hostGames = [0, 1, 2].map(index => ({ id: `host-${index}`, title: `Host pick ${index}`, cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/host-${index}.jpg` }));
  const siteTheme = { defaultOwner: "Example", customTheme: { gamelistIcon: "assets/branding/kh_icon.png", mainColor: "#005cff", mainColorReset: false, accentFont: "antique", gradient: true, gradientColor: "#673ab7", disableGlow: true, backgroundImage: "/assets/backgrounds/backdrop.png" }, gameOfTheYear: { "2026": { picks: Object.fromEntries(categories.map((key, index) => [key, hostGames[index % 3].id])) } } };
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()); apiRequests.push({ path: url.pathname, params: url.search });
    assert.equal(route.request().method(), "GET", "The public maker never writes the host collection");
    if (url.pathname === "/api/sync") return route.fulfill({ json: { settings: siteTheme, games: hostGames } });
    if (url.pathname === "/api/cover") {
      if (url.searchParams.get("src").includes("broken")) return route.fulfill({ status: 502, body: "Unavailable" });
      return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><path fill="#abcdef" d="M0 0h300v400H0z"/></svg>' });
    }
    if (url.pathname !== "/api/goty") return route.abort();
    if (unavailable) return route.fulfill({ status: 502, json: { error: "Could not reach IGDB. Please try again." } });
    const title = url.searchParams.get("q") || (url.searchParams.get("category") === "fun" ? "Game of the Year nominee" : "Big Walk");
    if (title === "slow") await new Promise(resolve => setTimeout(resolve, 600));
    return route.fulfill({ json: { results: [{ id: "igdb:1", title, year: 2020, developer: "Example Studio", publisher: "Example Publisher", genres: ["Adventure"], tags: ["Fantasy"], metadataVersion: 1, cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${title === "Broken" ? "broken" : "fixture"}.jpg` }] } });
  });
  await page.goto(origin + "/goty");
  await page.waitForFunction(() => document.documentElement.classList.contains("theme-font-antique"));
  assert.match(await page.locator("h1").innerText(), /My Games of the Year 2026/);
  assert.equal(await page.locator("#year,select,#poster,.goty-preview-panel,.goty-eyebrow,.goty-note").count(), 0);
  assert.equal(await page.locator("#reset").count(), 0);
  assert.equal(await page.locator("#picks > .goty-card").count(), 7);
  assert.equal(await page.locator("#pickCount").textContent(), "0 / 7", "Host picks never become the visitor's picks");
  assert.equal(await page.getByRole("button", { name: "Share your picks", exact: true }).isDisabled(), true);
  assert.equal(await page.locator("#download .download-icon").count(), 1);
  assert.equal(await page.locator("#themeValue").textContent(), "GameAwards 2026", "The current year's image style is the initial preset");
  assert.equal(await page.locator(".goty-controls").count(), 0, "No separate controls box");
  assert.deepEqual(await page.locator(".goty-heading-actions").evaluate(el => [...el.children].map(child => child.id || child.className)), ["pickCount", "goty-theme-field", "download"]);
  const actionPositions = await page.locator(".goty-heading-actions").evaluate(el => [...el.children].map(child => { const r = child.getBoundingClientRect(); return { x: r.x, center: r.y + r.height / 2 }; }));
  assert.ok(actionPositions[0].x < actionPositions[1].x && actionPositions[1].x < actionPositions[2].x);
  assert.ok(Math.max(...actionPositions.map(item => item.center)) - Math.min(...actionPositions.map(item => item.center)) < 1, "Desktop actions align in one row");
  const originalPageStyle = await page.evaluate(() => ({ background: getComputedStyle(document.querySelector(".backdrop")).backgroundImage, heading: getComputedStyle(document.querySelector("h1")).color, accent: getComputedStyle(document.documentElement).getPropertyValue("--accent") }));
  assert.match(originalPageStyle.background, /backdrop\.png/);
  assert.doesNotMatch(originalPageStyle.background, /goty-2026/);
  assert.equal(originalPageStyle.heading, "rgb(0, 92, 255)");
  assert.equal(await page.locator(".brand span").textContent(), "Example's Gamelist");
  assert.equal(await page.locator(".brand").getAttribute("href"), "/");
  assert.match(await page.locator(".brand-mark").getAttribute("src"), /kh_icon.png/);
  assert.equal(await page.getByRole("link", { name: /Host your Gamelist/ }).getAttribute("href"), "https://github.com/ShabiiEXE/Gamelist#readme");
  assert.equal(await page.locator("#footerDataUpdate").count(), 0);
  assert.match(await page.locator(".goty-igdb-credit").innerText(), /^GAME DATA AND ARTWORK FROM IGDB$/);
  assert.equal(await page.locator(".goty-igdb-credit a").evaluate(el => getComputedStyle(el).textDecorationLine), "none");
  await page.waitForFunction(() => document.querySelectorAll("#heroRing img").length === 6 && [...document.querySelectorAll("#heroRing img")].every(img => img.naturalWidth > 0));
  const loop = await page.locator("#heroRing").evaluate(el => ({ name: getComputedStyle(el).animationName, iterations: getComputedStyle(el).animationIterationCount, transforms: el.getAnimations()[0].effect.getKeyframes().map(frame => frame.transform) }));
  assert.equal(loop.name, "gotyHeroLoop"); assert.equal(loop.iterations, "infinite");
  assert.deepEqual(loop.transforms, ["rotateY(0deg)", "rotateY(-360deg)"]);
  assert.ok((await page.locator("#heroRing img").evaluateAll(images => images.map(img => img.src))).every(src => src.includes("host-")), "Hero covers come from the main GOTY list");
  // Compare shared controls with equivalent controls outside the public page.
  const shared = await page.evaluate(() => {
    const reference = document.createElement("div"); reference.className = "main-reference"; document.body.append(reference);
    const actual = document.querySelector("#download"); const button = actual.cloneNode(true); button.removeAttribute("id"); reference.append(button);
    const keys = ["borderRadius", "padding", "backgroundColor", "fontSize", "minHeight"];
    const value = el => Object.fromEntries(keys.map(key => [key, getComputedStyle(el)[key]]));
    const result = { actual: value(actual), expected: value(button) }; reference.remove(); return result;
  });
  assert.deepEqual(shared.actual, shared.expected);
  await page.locator("#themeTrigger").click();
  await page.getByRole("option", { name: "Default", exact: true }).click();
  assert.equal(await page.locator("#themeValue").textContent(), "Default");
  await page.locator("#themeTrigger").focus(); await page.keyboard.press("ArrowDown"); await page.keyboard.press("End"); await page.keyboard.press("Enter");
  assert.equal(await page.locator("#themeValue").textContent(), "GameAwards 2026");
  assert.deepEqual(await page.evaluate(() => ({ background: getComputedStyle(document.querySelector(".backdrop")).backgroundImage, heading: getComputedStyle(document.querySelector("h1")).color, accent: getComputedStyle(document.documentElement).getPropertyValue("--accent") })), originalPageStyle, "Export style never changes the page theme");
  await page.locator('[data-pick="fun"]').click();
  await page.getByRole("button", { name: /Game of the Year nominee/ }).waitFor();
  assert.equal(await page.locator("#suggestionNote").count(), 0);
  await page.locator("#closePicker").click();
  const suggestionRequests = apiRequests.filter(request => request.path === "/api/goty").length;
  await page.locator('[data-pick="surprise"]').click();
  assert.equal(await page.locator(".goty-result").count(), 0);
  assert.equal(apiRequests.filter(request => request.path === "/api/goty").length, suggestionRequests, "Biggest surprise has no preset request");
  await page.locator("#search").fill("Personal surprise");
  await page.getByRole("button", { name: /Personal surprise/ }).waitFor();
  await page.locator("#closePicker").click();
  await page.locator('[data-pick="indie"]').click();
  assert.ok((await page.locator("#picker").boundingBox()).width >= 1100);
  await page.getByRole("button", { name: /Big Walk/ }).click();
  assert.equal(await page.locator("#pickCount").textContent(), "1 / 7");
  const removeStyle = await page.locator('[data-remove="indie"]').evaluate(button => ({ color: getComputedStyle(button).color, background: getComputedStyle(button).backgroundColor, border: getComputedStyle(button).borderTopWidth }));
  assert.equal(removeStyle.color, "rgb(255, 255, 255)");
  assert.equal(removeStyle.background, "rgba(12, 13, 18, 0.92)");
  assert.equal(removeStyle.border, "1px");
  await page.evaluate(() => {
    const toPng = window.htmlToImage.toPng;
    window.htmlToImage.toPng = async (node, options) => {
      const heading = node.querySelector("h1");
      window.exportedPoster = { text: node.innerText, markup: node.outerHTML, title: { text: heading.innerText, width: heading.clientWidth, scroll: heading.scrollWidth, size: parseFloat(getComputedStyle(heading).fontSize), lineHeight: parseFloat(getComputedStyle(heading).lineHeight), height: heading.getBoundingClientRect().height, background: getComputedStyle(heading).backgroundImage } };
      return toPng(node, options);
    };
  });
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#download").click()]);
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /my-games-of-the-year-2026\.png/);
  const png = await readFile(await download.path()); assert.equal(png.readUInt32BE(16), 1920); assert.equal(png.readUInt32BE(20), 1080);
  const exported = await page.evaluate(() => window.exportedPoster);
  assert.match(exported.text, /Example Studio \/ Example Publisher/);
  assert.match(exported.text, /Adventure/); assert.match(exported.text, /Fantasy/); assert.match(exported.text, /2020/);
  assert.match(exported.text, /Generated with:/); assert.ok(exported.text.includes(origin.replace(/^https?:\/\//, "") + "/goty")); assert.ok(!exported.text.includes(origin + "/goty"));
  assert.doesNotMatch(exported.markup, /class="goty-export-top-kpis|class="goty-export-bottom-stats|class="goty-export-platform-item/);
  assert.equal(exported.title.text, "My Games of the Year 2026"); assert.ok(exported.title.scroll <= exported.title.width + 1); assert.ok(exported.title.height <= exported.title.lineHeight + 1); assert.ok(exported.title.size > 53);
  assert.match(exported.title.background, /242, 163, 102/);
  assert.equal(await page.locator("iframe").count(), 0, "No image mockup remains on the page");
  await page.reload(); await page.waitForFunction(() => document.querySelector("#pickCount").textContent === "1 / 7");
  await page.locator('[data-pick="fun"]').click();
  await page.locator("#search").fill("slow"); await page.waitForTimeout(350); await page.locator("#search").fill("Custom game");
  await page.getByRole("button", { name: /Custom game/ }).waitFor(); await page.waitForTimeout(650);
  assert.equal(await page.locator(".goty-result").count(), 1); assert.match(await page.locator(".goty-result").innerText(), /Custom game/);
  await page.locator(".goty-result").click(); await page.locator('[data-remove="fun"]').click();
  unavailable = true; await page.locator('[data-pick="disappointment"]').click(); await page.locator("#search").fill("Failure");
  await page.getByText("Could not reach IGDB. Please try again.", { exact: true }).waitFor(); await page.locator("#closePicker").click();
  for (const width of [320, 390, 689, 800, 1120, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
    const positions = await page.locator("#picks > .goty-card").evaluateAll(cards => cards.map(card => ({ x: card.getBoundingClientRect().x, y: card.getBoundingClientRect().y })));
    assert.ok(positions[1].x > positions[0].x, "Categories are laid out in a grid");
    await page.locator('[data-pick="fun"]').click(); assert.ok((await page.locator("#picker").boundingBox()).width <= width); await page.keyboard.press("Escape"); await page.locator("#picker").waitFor({ state: "hidden" });
  }
  await page.emulateMedia({ reducedMotion: "reduce" }); assert.equal(await page.locator("#heroRing").evaluate(el => getComputedStyle(el).animationName), "none"); await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin + "/goty/"); await page.waitForFunction(() => document.querySelector(".brand-mark").naturalWidth > 0);
  if (process.env.GOTY_SCREENSHOT) { await page.setViewportSize({ width: 1440, height: 1000 }); await page.screenshot({ path: process.env.GOTY_SCREENSHOT, fullPage: true }); }
  for (const mode of ["dark", "light"]) {
    for (const count of [1, 2, 3, 4, 5, 6, 7]) {
      const layout = await page.evaluate(async ({ mode, count }) => {
        const { publicGotyPoster, waitForPublicPoster } = await import("/goty-poster.js");
        const { GOTY_CATEGORIES } = await import("/goty-data.js");
        const frame = document.createElement("iframe"); frame.className = "goty-export-frame"; document.body.append(frame);
        try {
          const rows = GOTY_CATEGORIES.slice(0, count).map(([, label], index) => ({ label, game: { title: `Game ${index + 1}`, developer: "Studio", publisher: "Publisher", genres: ["Adventure"], tags: ["Fantasy"], year: index ? 2026 : 2020 } }));
          const { markup } = await publicGotyPoster({ year: "2026", rows, settings: { customTheme: { mode, accentFont: count === 7 ? "mata" : "antique" } }, coverUrl: () => "" });
          const node = await waitForPublicPoster(frame, markup); const title = node.querySelector("h1");
          const box = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, right: r.right, bottom: r.bottom }; };
          return { titleWidth: title.clientWidth, titleScroll: title.scrollWidth, titleHeight: title.getBoundingClientRect().height, titleLine: parseFloat(getComputedStyle(title).lineHeight), rows: [...node.querySelectorAll(".goty-export-row")].map(row => ({ ...box(row), cards: [...row.querySelectorAll(".goty-export-card")].map(box), fallback: row.style.justifyContent })), olderYears: node.querySelectorAll(".goty-export-release-year").length };
        } finally { frame.remove(); }
      }, { mode, count });
      assert.deepEqual(layout.rows.map(row => row.cards.length), count === 1 ? [1] : [Math.ceil(count / 2), Math.floor(count / 2)], `Balanced rows for ${count} picks`);
      assert.equal(layout.olderYears, 1);
      assert.ok(layout.titleScroll <= layout.titleWidth + 1 && layout.titleHeight <= layout.titleLine + 1);
      for (const row of layout.rows) {
        for (const card of row.cards) assert.ok(card.x >= 0 && card.right <= 1920 && card.y >= 0 && card.bottom <= 1080);
        if (row.cards.length === 4) {
          assert.equal(row.fallback, "flex-start");
          assert.ok(Math.abs(row.cards[0].x - row.x) < 1, "A row wider than its container aligns left");
        } else {
          assert.ok(Math.abs((row.cards[0].x + row.cards.at(-1).right) / 2 - 960) < 1, "Rows that fit are centered in the image");
        }
      }
      if (count % 2 === 0) {
        assert.ok(Math.abs(layout.rows[0].cards[0].x - layout.rows[1].cards[0].x) < 1, "Even picks have matching top and bottom alignment");
      }
    }
  }
  assert.deepEqual(errors, []); assert.ok(apiRequests.every(request => ["/api/sync", "/api/goty", "/api/cover"].includes(request.path)));
  console.log("Public GOTY: shared CSS, categories grid, image-only presets, host-picks looping hero, accessible custom dropdown, export metadata/single-line title/full URL, PNG, mobile, persistence and errors passed.");
} finally { await browser.close(); server.kill(); }

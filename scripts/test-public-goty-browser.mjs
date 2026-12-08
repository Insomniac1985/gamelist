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
  const page = await browser.newPage({ acceptDownloads: true, serviceWorkers: "block" });
  await page.addInitScript(() => {
    if (!localStorage.getItem("gamelist:public-goty:v1")) localStorage.setItem("gamelist:public-goty:v1", JSON.stringify({ color: "#11ff11", mode: "light" }));
  });
  const errors = [], apiRequests = [];
  page.on("pageerror", error => errors.push(error.message));
  let unavailable = false;
  const siteTheme = { defaultOwner: "Example", customTheme: { gamelistIcon: "assets/branding/kh_icon.png", mainColor: "#005cff", mainColorReset: false, accentFont: "antique", gradient: true, gradientColor: "#673ab7", disableGlow: true, backgroundImage: "/assets/backgrounds/backdrop.png" } };
  await page.route("**/api/**", async route => {
    const url = new URL(route.request().url()); apiRequests.push(url.pathname);
    assert.equal(route.request().method(), "GET", "Public GOTY never writes shared settings or collection data");
    if (url.pathname === "/api/sync") {
      assert.equal(url.searchParams.get("settings"), "1");
      return route.fulfill({ json: { settings: siteTheme } });
    }
    if (url.pathname === "/api/cover") {
      if (url.searchParams.get("src").includes("broken")) return route.fulfill({ status: 502, body: "Unavailable" });
      return route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><path fill="#abcdef" d="M0 0h300v400H0z"/></svg>' });
    }
    if (url.pathname !== "/api/goty") return route.abort();
    if (unavailable) return route.fulfill({ status: 502, json: { error: "Could not reach IGDB. Please try again." } });
    const title = url.searchParams.get("q") || "Big Walk";
    if (title === "slow") await new Promise(resolve => setTimeout(resolve, 600));
    return route.fulfill({ json: { results: [{ id: "igdb:1", title, year: 2026, cover: `https://images.igdb.com/igdb/image/upload/t_cover_big/${title === "Broken" ? "broken" : "fixture"}.jpg` }] } });
  });
  await page.goto(origin + "/goty");
  await page.waitForFunction(() => document.querySelectorAll("[data-pick]").length === 7);
  assert.match(await page.locator("h1").innerText(), /My Games of the Year \d{4}/);
  assert.equal(await page.locator("#download").isDisabled(), true);
  await page.waitForFunction(() => document.documentElement.classList.contains("theme-font-antique"));
  const theme = await page.evaluate(() => ({
    background: getComputedStyle(document.querySelector(".backdrop")).backgroundImage,
    font: getComputedStyle(document.querySelector("h1")).fontFamily,
    glowDisabled: document.documentElement.classList.contains("theme-no-glow"),
  }));
  assert.match(theme.background, /backdrop\.png/);
  assert.match(theme.font, /Antique Olive Nord/);
  assert.equal(theme.glowDisabled, true);
  assert.equal(await page.locator(".brand span").textContent(), "Example's Gamelist");
  assert.equal(await page.locator(".brand").getAttribute("href"), "/");
  assert.match(await page.locator(".brand-mark").getAttribute("src"), /kh_icon.png/);
  assert.equal(await page.getByRole("link", { name: /Host your Gamelist/ }).getAttribute("href"), "https://github.com/ShabiiEXE/Gamelist#readme");
  assert.equal((await page.locator(".site-footer .footer-credit").textContent()).trim(), "Gamelist by Shabii");
  assert.equal(await page.locator("#footerDataUpdate").count(), 0);
  assert.match(await page.locator(".goty-igdb-credit").innerText(), /Game data and artwork from IGDB/);
  await page.waitForFunction(() => /^v\d+\./.test(document.querySelector("#footerVersion").textContent));
  for (const selector of ["#download", "#reset", ".goty-host-button"]) {
    const buttonStyle = await page.locator(selector).evaluate(el => ({ appearance: getComputedStyle(el).appearance, radius: getComputedStyle(el).borderRadius, underline: getComputedStyle(el).textDecorationLine, height: el.getBoundingClientRect().height }));
    assert.equal(buttonStyle.appearance, "none");
    assert.equal(buttonStyle.radius, "12px");
    assert.equal(buttonStyle.underline, "none");
    assert.ok(buttonStyle.height >= 44);
  }
  assert.equal(await page.locator("#theme").inputValue(), "default");
  assert.deepEqual(await page.locator("#theme option").allTextContents(), ["Default", `GameAwards ${new Date().getFullYear()}`]);
  assert.equal(await page.locator("#color,#mode,[data-color]").count(), 0, "Public customization is limited to presets");
  assert.equal(await page.locator("body").evaluate(el => getComputedStyle(el).getPropertyValue("--landing-color").trim()), "#005cff", "Legacy custom colors are ignored");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-pick="indie"]').click();
  assert.ok((await page.locator("#picker").boundingBox()).width >= 1100, "Wide desktop game picker");
  await page.getByRole("button", { name: /Big Walk/ }).click();
  await page.waitForFunction(() => !document.querySelector("#download").disabled);
  assert.equal(await page.locator("#pickCount").textContent(), "1 / 7");
  await page.locator("#theme").selectOption("2026");
  await page.waitForFunction(() => !document.querySelector("#download").disabled);
  assert.match(await page.locator(".backdrop").evaluate(el => getComputedStyle(el).backgroundImage), /goty-2026.png/);
  await page.reload();
  await page.waitForFunction(() => !document.querySelector("#download").disabled);
  assert.equal(await page.locator("#pickCount").textContent(), "1 / 7");
  assert.equal(await page.locator("#theme").inputValue(), "2026");
  assert.equal(await page.locator(".brand span").textContent(), "Example's Gamelist");
  assert.equal(await page.locator("body").evaluate(el => getComputedStyle(el).getPropertyValue("--landing-color").trim()), "#f2a366");
  const poster = page.frameLocator("#poster");
  assert.equal(await poster.locator(".goty-export-card").count(), 1);
  assert.equal(await poster.locator(".goty-export-top-kpis,.goty-export-bottom-stats,.goty-export-platform-item,.goty-export-card-meta,.goty-export-pills").count(), 0, "Games only, no statistics or collection metadata");
  assert.equal(await poster.locator(".goty-export-info").innerText(), "Big Walk");
  assert.match(await poster.locator(".goty-export-head h1").innerText(), /My Games of\s+the Year/);
  const style = await poster.locator(".goty-export-poster").evaluate(el => ({ width: el.offsetWidth, height: el.offsetHeight, font: getComputedStyle(el.querySelector("h1")).fontFamily, cover: el.querySelector(".goty-export-cover").src }));
  assert.equal(style.width, 1920);
  assert.equal(style.height, 1080);
  assert.match(style.font, /Antique Olive Nord/);
  assert.match(style.cover, /^data:image\//, "Artwork is embedded for reliable export");
  assert.match(await poster.locator("h1").evaluate(el => getComputedStyle(el).backgroundImage), /242, 163, 102/);
  const previewSize = await page.locator("#poster").evaluate(frame => ({ width: frame.getBoundingClientRect().width, parentWidth: frame.parentElement.clientWidth }));
  assert.ok(Math.abs(previewSize.width - previewSize.parentWidth) < 1, "The full poster is scaled to fit the preview");
  const [download] = await Promise.all([page.waitForEvent("download"), page.locator("#download").click()]);
  assert.match(download.suggestedFilename(), /^my-games-of-the-year-\d{4}\.png$/);
  assert.equal(await download.failure(), null);
  const png = await readFile(await download.path());
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.equal(png.readUInt32BE(16), 1920);
  assert.equal(png.readUInt32BE(20), 1080);
  await page.locator("#year").selectOption("2024");
  assert.deepEqual(await page.locator("#theme option").allTextContents(), ["Default"]);
  assert.equal(await page.locator("#theme").inputValue(), "default");
  assert.equal(await page.locator("body").evaluate(el => getComputedStyle(el).getPropertyValue("--landing-color").trim()), "#005cff");
  assert.equal(await page.locator("#pickCount").textContent(), "0 / 7");
  await page.locator('[data-pick="fun"]').click();
  await page.getByText("No nominee suggestions are available for this year.", { exact: false }).waitFor();
  await page.locator("#search").fill("slow");
  await page.waitForTimeout(350);
  await page.locator("#search").fill("Custom game");
  await page.getByRole("button", { name: /Custom game/ }).waitFor();
  await page.waitForTimeout(650);
  assert.equal(await page.locator(".goty-result").count(), 1);
  assert.match(await page.locator(".goty-result").innerText(), /Custom game/);
  await page.locator(".goty-result").click();
  await page.locator('[data-remove="fun"]').click();
  assert.equal(await page.locator("#pickCount").textContent(), "0 / 7");
  await page.locator('[data-pick="fun"]').click();
  await page.locator("#search").fill("Broken");
  await page.getByRole("button", { name: /Broken/ }).click();
  await page.getByText("Some artwork couldn’t load;", { exact: false }).waitFor();
  await page.waitForFunction(() => !document.querySelector("#download").disabled);
  await page.locator("#reset").click();
  unavailable = true;
  await page.locator('[data-pick="disappointment"]').click();
  await page.locator("#search").fill("Failure");
  await page.getByText("Could not reach IGDB. Please try again.", { exact: true }).waitFor();
  await page.locator("#closePicker").click();
  for (const width of [320, 390, 800, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const overflow = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, elements: [...document.body.querySelectorAll("*")].filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => el.className || el.tagName).slice(0, 12) }));
    assert.ok(overflow.width <= width, `No overflow at ${width}px: ${JSON.stringify(overflow)}`);
    await page.locator('[data-pick="fun"]').click();
    assert.ok((await page.locator("#picker").boundingBox()).width <= width, `Picker fits at ${width}px`);
    await page.keyboard.press("Escape");
    await page.locator("#picker").waitFor({ state: "hidden" });
  }
  await page.goto(origin + "/goty/");
  await page.waitForFunction(() => document.querySelectorAll("[data-pick]").length === 7);
  await page.waitForFunction(() => document.querySelector(".brand-mark").naturalWidth > 0);
  await page.locator("#year").selectOption(String(new Date().getFullYear()));
  await page.waitForFunction(() => !document.querySelector("#download").disabled);
  assert.ok(await page.frameLocator("#poster").locator(".goty-export-logo").evaluate(image => image.naturalWidth > 0), "Configured logo also works with a trailing slash");
  if (process.env.GOTY_SCREENSHOT) {
    await page.screenshot({ path: process.env.GOTY_SCREENSHOT, fullPage: true });
  }
  for (const mode of ["dark", "light"]) {
    for (let count = 1; count <= 7; count++) {
      const geometry = await page.evaluate(async ({ count, mode }) => {
        const { publicGotyPoster, waitForPublicPoster } = await import("/goty-poster.js");
        const { GOTY_CATEGORIES } = await import("/goty-data.js");
        const rows = GOTY_CATEGORIES.slice(0, count).map(([, label], index) => ({ label, game: { title: `My game ${index + 1}` } }));
        const { markup } = await publicGotyPoster({ year: "2026", rows, settings: { customTheme: { mode, accentFont: count === 7 ? "mata" : "antique" } }, coverUrl: () => "" });
        const node = await waitForPublicPoster(document.querySelector("#poster"), markup);
        return { cards: [...node.querySelectorAll(".goty-export-card")].map(card => { const r = card.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom }; }), forbidden: node.querySelectorAll(".goty-export-top-kpis,.goty-export-bottom-stats,.goty-export-platform-item,.goty-export-card-meta").length };
      }, { count, mode });
      assert.equal(geometry.cards.length, count);
      assert.equal(geometry.forbidden, 0);
      for (const card of geometry.cards) assert.ok(card.x >= 0 && card.right <= 1920 && card.y >= 0 && card.bottom <= 1080, `Card fits at ${count} picks in ${mode}`);
    }
  }
  assert.deepEqual(errors, []);
  assert.ok(apiRequests.every(path => ["/api/goty", "/api/cover", "/api/sync"].includes(path)), "Only game search, covers and read-only theme settings requests");
  console.log("Public GOTY browser: shared theme/background/fonts, wide responsive picker, 1–7 games-only posters in both themes, PNG download, persistence, stale search cancellation and read-only settings passed.");
} finally { await browser.close(); server.kill(); }

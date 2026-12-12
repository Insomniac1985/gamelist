import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { readFile } from "node:fs/promises";
import { OFFICIAL_GOTY_CATEGORIES } from "../goty-data.js";
const playwright = process.env.PLAYWRIGHT_MODULE ? await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href) : await import("playwright");
const order = ["award-direction", "award-narrative", "award-art", "award-music", "award-audio", "award-impact", "award-accessibility", "award-ongoing", "award-community", "award-indie", "award-debut", "award-mobile", "award-vr", "award-action", "award-adventure", "award-rpg", "award-fighting", "award-family", "award-strategy", "award-racing", "award-multiplayer", "award-esports", "award-anticipated", "fun"];
assert.deepEqual(OFFICIAL_GOTY_CATEGORIES.map(([key]) => key), order);
const origin = "http://127.0.0.1:18873";
const server = spawn(process.execPath, ["server.mjs"], { cwd:new URL("../", import.meta.url), env:{ ...process.env, PORT:"18873" }, stdio:["ignore", "pipe", "inherit"] });
await new Promise((resolve, reject) => { server.stdout.once("data", resolve); server.once("error", reject); server.once("exit", code => reject(new Error(`Server exited: ${code}`))); });
const browser = await playwright.chromium.launch({ headless:true, ...(process.env.CHROME_PATH ? { executablePath:process.env.CHROME_PATH } : { channel:"chrome" }) });
const normalKey = "gamelist:public-goty:v1", ballotKey = "gamelist:public-goty-ballot:v1";
const game = index => ({ id:`igdb:${1000 + index}`, title:`Nominee ${index + 1}: A memorable adventure`, cover:"/assets/branding/Icon.png", year:2026, developer:"Example Studio", publisher:"Example Publisher", genres:["Adventure"], tags:["Fantasy"], metadataVersion:1 });
const normalSeed = { years:{ 2026:{ fun:{ ...game(99), title:"Keep my regular GOTY" } } }, categoryStates:{ 2026:{ active:["fun", "custom-keep"], custom:[{ key:"custom-keep", title:"Keep my category" }] } } };
try {
  const page = await browser.newPage({ viewport:{ width:1440, height:1000 }, serviceWorkers:"block", acceptDownloads:true });
  page.setDefaultTimeout(20000);
  const errors = []; page.on("pageerror", error => errors.push(error.message));
  const nomineeRequests = [];
  await page.addInitScript(({ key, saved }) => {
    if (window.top === window && !localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify(saved));
      localStorage.setItem("gamelist:public-goty-ballot:v1", JSON.stringify({ years:{ 2026:{ "award-creation":{id:"retired",title:"Retired category"} }, 2025:{ fun:{id:"prior-year",title:"Prior year GOTY"} } } }));
      localStorage.setItem("gamelist:goty-nominees:v1:2026", JSON.stringify({ "award-creation":{signature:"retired",data:{results:[]}} }));
    }
  }, { key:normalKey, saved:normalSeed });
  await page.route("**/api/**", async route => {
    assert.equal(route.request().method(), "GET", "The ballot never writes to the host");
    const url = new URL(route.request().url());
    if (url.pathname === "/api/auth") return route.fulfill({ json:{ ok:false } });
    if (url.pathname === "/api/sync") return route.fulfill({ json:{ settings:{ defaultOwner:"Kash", customTheme:{ mainColor:"#005cff", mainColorReset:false, bigLogo:true, gamelistIcon:"assets/branding/kh_icon.png", accentFont:"antique" } }, games:[] } });
    if (url.pathname === "/api/goty") {
      if (!url.searchParams.get("q")) nomineeRequests.push(url.searchParams.get("category"));
      const index = order.indexOf(url.searchParams.get("category"));
      const result = url.searchParams.get("q") ? { ...game(index), title:url.searchParams.get("q") } : game(index);
      return route.fulfill({ json:{ results:[result] } });
    }
    return route.abort();
  });
  const load = async () => { await page.goto(origin + "/goty"); await page.waitForFunction(() => !document.documentElement.classList.contains("goty-loading")); };
  await load();
  assert.equal(await page.locator("#allCategoriesHeading").textContent(), "Choose all categories");
  assert.equal(await page.locator("#doAll").textContent(), "Select now");
  const sectionBox = await page.locator(".goty-ballot-section").boundingBox(), regularPreview = await page.locator("#pickingViewport").boundingBox();
  assert.ok(sectionBox.y >= regularPreview.y + regularPreview.height, "The full ballot section sits below the regular preview");
  const migrated = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), ballotKey);
  assert.equal(migrated.years[2026]["award-creation"], undefined);
  assert.equal(migrated.years[2025].fun.id, "prior-year", "Removing the retired category preserves other saved picks");
  await page.waitForFunction(() => Object.keys(JSON.parse(localStorage.getItem("gamelist:goty-nominees:v1:2026") || "{}")).length === 24);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("gamelist:goty-nominees:v1:2026"))["award-creation"]), undefined, "Retired nominees are removed from the device cache too");
  assert.deepEqual([...nomineeRequests].sort(), [...order].sort(), "All 24 nominee lists are cached on entry before starting the ballot");
  const regularBefore = await page.evaluate(key => localStorage.getItem(key), normalKey);
  const brand = await page.locator(".brand-mark").boundingBox();
  assert.equal(brand.width, 34); assert.equal(brand.height, 34);
  assert.equal(await page.locator("body").evaluate(el => el.classList.contains("theme-big-logo")), false);
  const brandSrc = await page.locator(".brand-mark").getAttribute("src");
  assert.equal(await page.locator("link[rel='icon']").getAttribute("href"), brandSrc, "Favicon matches the tinted main logo");
  const brandColor = await page.locator(".brand-mark").evaluate(async image => { await image.decode(); const canvas=document.createElement("canvas");canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]===255)return [...pixels.slice(i,i+3)];return []; });
  assert.deepEqual(brandColor, [0,92,255], "The landing logo and favicon use the site's main color");
  await page.locator("#doAll").click();
  for (let index = 0; index < order.length; index++) {
    if (index === 7) {
      await page.locator("#closePicker").click(); await load(); await page.locator("#doAll").click();
      assert.equal(await page.locator("#ballotProgress").textContent(), "Category 8 of 24", "Interrupted ballots resume at the next missing pick");
      await page.locator("#ballotBack").click();
      assert.match(await page.locator("#ballotCurrent").textContent(), /Nominee 7/);
      await page.locator("#ballotNext").click();
    }
    assert.equal(await page.locator("#pickerTitle").textContent(), OFFICIAL_GOTY_CATEGORIES[index][1]);
    assert.equal(await page.locator("#ballotProgress").textContent(), `Category ${index + 1} of 24`);
    if (order[index] === "award-community") {
      await page.locator("#search").fill("My community favorite");
      await page.locator("#results .goty-result").filter({ hasText:"My community favorite" }).click();
    } else await page.locator("#results .goty-result").filter({ hasText:game(index).title }).click();
  }
  await page.locator("#ballotReview").waitFor({ state:"visible" });
  await page.waitForFunction(() => !document.querySelector("#exportBallot").disabled);
  await page.locator("#exportBallot").hover();
  assert.equal(await page.locator("#exportBallot .download-arrow").evaluate(el => getComputedStyle(el).animationIterationCount), "infinite");
  assert.equal(await page.locator("#exportBallot clipPath rect").getAttribute("height"), "18.5");
  await page.emulateMedia({ reducedMotion:"reduce" });
  assert.equal(await page.locator("#exportBallot .download-arrow").evaluate(el => getComputedStyle(el).animationName), "none");
  await page.emulateMedia({ reducedMotion:"no-preference" });
  const reviewTitle = page.locator("#ballotReview .goty-search-head h2");
  assert.equal(await reviewTitle.textContent(), "All your Game Awards picks");
  assert.ok(await reviewTitle.evaluate(el => {
    const style = getComputedStyle(el);
    return parseFloat(style.fontSize) >= 24 && style.backgroundImage.includes("linear-gradient") && style.backgroundClip === "text";
  }), "The larger results title uses the title gradient");
  const reviewContent = page.locator("#ballotReview .goty-search-content");
  assert.ok(await reviewContent.evaluate(el => el.scrollHeight > el.clientHeight), "The full desktop grid has a scrollable review surface");
  await page.locator("#ballotPoster").hover({ position:{ x:500, y:400 } });
  await page.mouse.wheel(0, 2000);
  await page.waitForFunction(() => document.querySelector("#ballotReview .goty-search-content").scrollTop > 0);
  assert.ok(await reviewContent.evaluate(el => {
    el.scrollTop = el.scrollHeight;
    const preview = el.querySelector("#ballotPreviewViewport").getBoundingClientRect();
    return preview.bottom <= el.getBoundingClientRect().bottom;
  }), "Scrolling reaches the complete preview including its bottom edge");
  await reviewContent.evaluate(el => { el.scrollTop = 0; });
  const preview = page.frameLocator("#ballotPoster");
  const geometry = await preview.locator(".goty-export-poster").evaluate(poster => {
    const rect=poster.getBoundingClientRect(), items=[...poster.querySelectorAll("[data-ballot-key]")];
    return { width:rect.width,height:rect.height,keys:items.map(item=>item.dataset.ballotKey), xs:[...new Set(items.map(item=>Math.round(item.getBoundingClientRect().x)))],ys:[...new Set(items.map(item=>Math.round(item.getBoundingClientRect().y)))],fits:items.every(item=>{const box=item.getBoundingClientRect();return box.right<=rect.right&&box.bottom<=rect.bottom;}),labelsFit:items.every(item=>{const label=item.querySelector(".goty-export-category");return label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=64;}) };
  });
  assert.deepEqual(geometry.keys, order); assert.equal(geometry.width, 3000); assert.equal(geometry.height, 2400);
  assert.equal(geometry.xs.length, 6); assert.equal(geometry.ys.length, 4); assert.equal(geometry.fits, true); assert.equal(geometry.labelsFit, true);
  const customLogo = await preview.locator(".goty-export-custom-logo").boundingBox(), credit = await preview.locator(".goty-export-credit").boundingBox();
  assert.ok(customLogo.x + customLogo.width < credit.x && Math.abs(customLogo.y + customLogo.height / 2 - credit.y - credit.height / 2) < 1, "Custom logo is left of and vertically centered beside Created with");
  const headerLogo = await preview.locator(".goty-export-logo").getAttribute("src"), footerLogo = await preview.locator(".goty-export-custom-logo").getAttribute("src");
  assert.notEqual(headerLogo, footerLogo, "The custom logo is only used in the footer");
  const logoChecks = await preview.locator(".goty-export-poster").evaluate(async poster => {
    const sample = async src => { const image=new Image();image.src=src;await image.decode();const canvas=document.createElement("canvas");canvas.width=32;canvas.height=32;const ctx=canvas.getContext("2d");ctx.drawImage(image,0,0,32,32);const pixels=ctx.getImageData(0,0,32,32).data;const alpha=[],color=[];for(let i=0;i<pixels.length;i+=4){alpha.push(pixels[i+3]);if(!color.length&&pixels[i+3]===255)color.push(...pixels.slice(i,i+3));}return {alpha,color}; };
    return {header:await sample(poster.querySelector(".goty-export-logo").src),footer:await sample(poster.querySelector(".goty-export-custom-logo").src),original:await sample("/assets/branding/Icon.png"),custom:await sample("/assets/branding/kh_icon.png")};
  });
  assert.deepEqual(logoChecks.header.alpha, logoChecks.original.alpha, "The image header uses the default Gamelist logo shape");
  assert.deepEqual(logoChecks.footer.alpha, logoChecks.custom.alpha, "The custom logo shape is preserved in the footer");
  assert.deepEqual(logoChecks.header.color, [242,163,102]);
  assert.deepEqual(logoChecks.footer.color, [242,163,102], "The custom footer logo uses the year color too");
  assert.equal(await page.evaluate(key => localStorage.getItem(key), normalKey), regularBefore, "The 24-pick ballot preserves the regular picks and categories");
  await preview.locator('[data-ballot-key="fun"]').click();
  await page.locator("#search").fill("Edited GOTY pick");
  await page.locator("#results .goty-result").filter({ hasText:"Edited GOTY pick" }).click();
  await page.waitForFunction(() => document.querySelector("#ballotReview").open && !document.querySelector("#exportBallot").disabled);
  assert.equal(await preview.locator('[data-ballot-key="fun"] h2').textContent(), "Edited GOTY pick");
  const [download] = await Promise.all([page.waitForEvent("download", { timeout:60000 }), page.locator("#exportBallot").click()]);
  assert.equal(await download.failure(), null);
  const png = await readFile(await download.path()); assert.equal(png.readUInt32BE(16), 3000); assert.equal(png.readUInt32BE(20), 2400);
  if (process.env.GOTY_BALLOT_PNG) await download.saveAs(process.env.GOTY_BALLOT_PNG);
  await page.locator("#closeBallotReview").click();
  await page.setViewportSize({ width:390, height:1000 });
  const mobileSection = await page.locator(".goty-ballot-section").boundingBox(), regularMobilePicks = await page.locator("#mobilePicks").boundingBox();
  assert.ok(mobileSection.y >= regularMobilePicks.y + regularMobilePicks.height, "On mobile the full ballot section sits below the regular picks");
  await page.locator("#doAll").click();
  await page.waitForFunction(() => document.querySelector("#ballotReview").open && !document.querySelector("#exportBallot").disabled);
  assert.equal(await preview.locator("[data-ballot-key]").count(), 24);
  const mobileViewport = await page.locator("#ballotPreviewViewport").boundingBox();
  assert.ok(mobileViewport.x >= 0 && mobileViewport.x + mobileViewport.width <= 390, "The grid preview fits mobile");
  await page.locator("#pickAgain").click();
  const restarted = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), ballotKey);
  assert.deepEqual(restarted.years[2026], {}, "Pick again clears the current ballot");
  assert.equal(restarted.years[2025].fun.id, "prior-year", "Pick again preserves other years");
  assert.equal(await page.locator("#ballotReview").evaluate(el => el.open), false);
  assert.equal(await page.locator("#pickerTitle").textContent(), OFFICIAL_GOTY_CATEGORIES[0][1]);
  assert.equal(await page.locator("#ballotProgress").textContent(), "Category 1 of 24");
  await page.locator("#results .goty-result").filter({ hasText:game(0).title }).click();
  assert.equal(await page.locator("#ballotProgress").textContent(), "Category 2 of 24", "Mobile advances one category at a time");
  assert.equal(await page.evaluate(key => localStorage.getItem(key), normalKey), regularBefore);
  assert.equal(nomineeRequests.length, 24, "Category changes, backtracking and repeated visits reuse the stored nominees");
  assert.deepEqual(errors, []);
  console.log("Full GOTY ballot: 24-category order, selections, search, resume, editing, scrollable main-color review, Pick again, 6x4 PNG, mobile and saved-pick preservation passed.");
} finally { await browser.close(); server.kill(); }

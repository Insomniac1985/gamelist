import { gameOfTheYearExportCss } from "./goty-export-style.js";
import { resolveSiteTheme } from "./theme-system.js";
import { OFFICIAL_GOTY_CATEGORIES } from "./goty-data.js";

const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const assets = new Map();

async function inlineImage(src) {
  if (!src) return "";
  if (src.startsWith("data:")) return src;
  if (!assets.has(src)) assets.set(src, (async () => {
    try {
      const response = await fetch(src, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error("Image unavailable");
      const blob = await response.blob();
      return await new Promise(resolve => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => resolve(""); reader.readAsDataURL(blob);
      });
    } catch { assets.delete(src); return ""; }
  })());
  return assets.get(src);
}

async function tintLogo(src, color) {
  if (!src) return src;
  const image = new Image(); image.src = src;
  try {
    await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext("2d"); context.drawImage(image, 0, 0);
    context.globalCompositeOperation = "source-in"; context.fillStyle = color; context.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch { return src; }
}

export async function defaultGotyLogo(color) {
  return tintLogo(await inlineImage("/assets/branding/Icon.png"), color);
}

export async function publicGotyPoster({ year, rows, settings, coverUrl, interactive = false, controlColor, layout = "standard" }) {
  const ballot = layout === "ballot";
  if (ballot && (rows.length !== OFFICIAL_GOTY_CATEGORIES.length || rows.some(row => !row.game?.title))) throw new Error(`Choose a game for all ${OFFICIAL_GOTY_CATEGORIES.length} categories.`);
  if (!ballot && rows.length > 8) throw new Error("Choose up to 8 categories for your image.");
  const resolvedTheme = resolveSiteTheme(settings);
  const theme = { ...resolvedTheme, bigLogo:false };
  const createdAt = new Date();
  const createdDate = new Intl.DateTimeFormat("en-GB", { day:"2-digit", month:"short", year:"numeric", timeZone:"Europe/Madrid" }).format(createdAt);
  const main = theme.mainColor;
  const controls = /^#[0-9a-f]{6}$/i.test(controlColor || "") ? controlColor : main;
  const accent = theme.accentColor;
  const sourceColor = source => ({ accent, gradient: theme.gradientColor, extra: theme.extraColor })[source] || main;
  const background = await inlineImage(theme.backgroundImage || `/assets/backgrounds/backdrop${theme.mode === "light" ? "_light" : ""}.png`)
    || await inlineImage(`/assets/backgrounds/backdrop${theme.mode === "light" ? "_light" : ""}.png`);
  const logo = await defaultGotyLogo(main);
  const customSource = resolvedTheme.gamelistIcon || (resolvedTheme.owner.toLowerCase() === "kash" ? resolvedTheme.icon : "");
  const customLogo = customSource && !/^\/?assets\/branding\/Icon\.png$/i.test(customSource) ? await tintLogo(await inlineImage(customSource), main) : "";
  const covers = await Promise.all(rows.map(row => row.game ? inlineImage(coverUrl(row.game)) : ""));
  const css = gameOfTheYearExportCss({ theme, main, accent, gradient: theme.gradient ? theme.gradientColor : main, bg: background, glowPrimary: sourceColor(theme.glowPrimary), glowSecondary: sourceColor(theme.glowSecondary) });
  const cards = rows.map((row, index) => {
    const cover = covers[index];
    const game = row.game || { title: "Choose your game" };
    const studio = [game.developer, game.publisher && game.publisher !== game.developer ? game.publisher : ""].filter(Boolean).join(" / ");
    const genres = Array.isArray(game.genres) ? game.genres : String(game.genres || "").split(",");
    const tags = [...new Set([...genres, ...(Array.isArray(game.tags) ? game.tags : [])].map(tag => String(tag).trim()).filter(Boolean))].slice(0, 2);
    const releaseYear = game.year || String(game.releaseDate || "").slice(0, 4);
    const olderYear = /^\d{4}$/.test(String(releaseYear)) && Number(releaseYear) < Number(year) ? releaseYear : "";
    // Keep the normal GOTY cover, blurred artwork, panel and title styling.
    // Public picks have no collection metadata, completion data or KPI panels.
    return `<div class="goty-export-item${interactive && (row.key !== "fun" || row.game) ? " goty-export-removable" : ""}"${interactive ? ` data-category="${escape(row.key)}"` : ballot ? ` data-ballot-key="${escape(row.key)}"` : ""}>
      <strong class="goty-export-category">${escape(row.label)}</strong>
      <article class="goty-export-card${interactive && !row.game ? " goty-export-empty" : ""}"${interactive ? ` role="button" tabindex="0" data-choose="${escape(row.key)}" aria-label="${escape(row.label + ': ' + (row.game?.title || 'Choose a game'))}"` : ""}>
        ${cover ? `<img class="goty-export-card-bg" src="${escape(cover)}" alt="">` : ""}
        <div class="goty-export-cover-wrap">${cover ? `<img class="goty-export-cover" src="${escape(cover)}" alt="">` : `<span class="goty-export-cover goty-export-cover-fallback">${interactive && !row.game ? '<span class="goty-export-add">+</span>' : ""}</span>`}</div>
        <div class="goty-export-info"><h2>${escape(game.title)}</h2>${studio ? `<p>${escape(studio)}</p>` : ""}
          ${tags.length ? `<div class="goty-export-pills goty-export-tag-pills">${tags.map(tag => `<span class="goty-export-pill goty-export-tag">${escape(tag)}</span>`).join("")}</div>` : ""}
        </div>
        ${olderYear ? `<div class="goty-export-card-meta"><span class="goty-export-release-year">${escape(olderYear)}</span></div>` : ""}
      </article>
      ${interactive && (row.key !== "fun" || row.game) ? `<button type="button" class="icon-button goty-export-remove" data-remove-category="${escape(row.key)}" data-sound-action="delete" aria-label="${row.game ? 'Clear ' + escape(row.game.title) + ' from ' + escape(row.label) : 'Remove ' + escape(row.label) + ' category'}">×</button>` : ""}
    </div>`;
  });
  if (interactive && rows.length < 8) cards.push(`<div class="goty-export-item"><button class="goty-export-card goty-export-add-section" type="button" data-add-category aria-label="Add categories"><span aria-hidden="true">+</span><span class="goty-export-add-label">Add category</span></button></div>`);
  const topCount = Math.ceil(cards.length / 2);
  const cardRows = ballot ? cards.join("") : [cards.slice(0, topCount), cards.slice(topCount)].filter(items => items.length).map(items => `<div class="goty-export-row">${items.join("")}</div>`).join("");
  return {
    missing: rows.some((row, index) => row.game?.cover && !covers[index]),
    markup: `<!doctype html><html><head><base href="${escape(location.origin)}/"><link rel="stylesheet" href="/styles.css"><style>
      html,body{margin:0;width:1920px;height:1080px;overflow:hidden} ${css}
      .goty-export-head{min-height:120px}
      .goty-export-head h1{max-width:none;width:1600px;font-size:${theme.accentFont === "mata" ? 46 : theme.accentFont === "michroma" ? 64 : 84}px;line-height:1.05;top:52px;white-space:nowrap}
      .goty-export-grid{display:flex;flex-direction:column;justify-content:center;gap:18px;height:710px;width:100%;margin-top:0}
      .goty-export-row{display:flex;justify-content:center;justify-content:safe center;gap:26px;flex:none;width:100%}
      .goty-export-item{width:435px;height:346px;flex:0 0 435px}
      .goty-export-item{position:relative}
      .goty-export-card[role=button]{cursor:pointer}
      .goty-export-card{border-width:2px}
      .goty-export-add-section{position:absolute;top:42px;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;width:435px;height:304px;background:rgba(0,0,0,.5);color:#fff;font:700 72px/1 monospace;cursor:pointer}
      .goty-export-add-section::after{display:none}
      .goty-export-add-section:is(:hover,:focus-visible){border-color:${main};color:${main}}
      .goty-export-add-section:focus-visible{outline:2px solid ${main};outline-offset:3px}
      .goty-export-add-label{font:700 22px/1.3 "Cascadia Code",monospace}
      .goty-export-card[role=button]:focus-visible{outline:3px solid ${main};outline-offset:3px}
      .goty-export-card[role=button]:hover{border-color:${main}}
      [data-category] .goty-export-category{cursor:grab;user-select:none}
      [data-category].is-dragging .goty-export-category{cursor:grabbing}
      .is-reordering [data-category],.is-reordering [data-category] *{cursor:grabbing}
      .is-reordering [data-category].is-dragging{opacity:.24}
      .is-reordering [data-category]:not(.is-dragging){animation:gotyCategoryShake .32s ease-in-out infinite alternate;transform-origin:50% 70%}
      .is-reordering [data-category]:nth-child(even){animation-delay:-.16s}
      .goty-drag-ghost{position:fixed;z-index:100;pointer-events:none;opacity:.72;transform:rotate(-1deg) scale(1.02);filter:drop-shadow(0 18px 22px rgba(0,0,0,.4))}
      @keyframes gotyCategoryShake{from{transform:translateX(-.8px) rotate(-.45deg)}to{transform:translateX(.8px) rotate(.45deg)}}
      @media(prefers-reduced-motion:reduce){.is-reordering [data-category]:not(.is-dragging){animation:none}.goty-drag-ghost{transform:none}}
      [data-category].is-drop-target .goty-export-card,[data-category] .goty-export-category:focus-visible{outline:3px solid ${controls};outline-offset:3px}
      .goty-export-cover-fallback{position:relative;background:rgba(0,0,0,.5)}
      .goty-export-add{position:absolute;inset:0;display:grid;place-items:center;font:700 72px/1 monospace;color:#fff}
      .goty-export-card[role=button]:is(:hover,:focus-visible) .goty-export-add{color:${main}}
      .goty-export-empty:is(:hover,:focus-visible) .goty-export-info h2{color:${main}}
      .goty-export-removable .goty-export-category{padding-right:44px;box-sizing:border-box}
      .goty-export-remove{position:absolute;right:0;top:2px;z-index:5;box-sizing:border-box;display:grid;place-items:center;flex:0 0 32px;width:32px;min-width:32px;max-width:32px;height:32px;min-height:32px;max-height:32px;aspect-ratio:1;padding:0;line-height:1;font-size:24px;color:${theme.mode === "light" ? "#151925" : "#f6f7fb"};background:${theme.mode === "light" ? "#e8edf5" : "#161619"}}
      .goty-export-remove:is(:hover,:focus-visible){background:${controls};color:#fff}
      .goty-export-poster footer{right:62px;max-width:1796px;display:flex;align-items:flex-end;justify-content:space-between;gap:24px}
      .goty-export-credit{display:grid;gap:6px;min-width:0}
      .goty-export-credit-branding{display:flex;align-items:center;gap:14px;min-width:0}
      .goty-export-custom-logo{width:48px;height:48px;flex:none;object-fit:contain}
      .goty-export-date{flex:none;white-space:nowrap}
      .goty-preview-date{position:relative;flex:none}
      .goty-export-poster footer .goty-preview-count{position:absolute;right:0;bottom:calc(100% + 12px);white-space:nowrap}
      .goty-export-poster footer span{overflow-wrap:anywhere;white-space:normal}
      ${ballot ? `
      html,body{width:3000px;height:2400px}
      .goty-export-poster{width:3000px;height:2400px;padding:80px}
      .goty-export-head{min-height:180px}
      .goty-export-head h1{left:200px;top:80px;width:2720px;font-size:${theme.accentFont === "mata" ? 55 : theme.accentFont === "michroma" ? 76 : 100}px}
      .goty-export-logo{left:80px;top:80px}
      .goty-export-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));gap:26px;width:2840px;height:1940px}
      .goty-export-item{width:100%;height:100%;grid-template-rows:64px minmax(0,1fr);gap:8px;min-width:0}
      .goty-export-category{font-size:26px;line-height:1.1;white-space:normal;overflow-wrap:anywhere}
      .goty-export-card{width:100%;height:100%;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
      .goty-export-cover-wrap{width:100%;height:100%;min-height:0;align-self:stretch}
      .goty-export-cover{width:100%;height:100%;object-fit:cover}
      .goty-export-info h2{font-size:26px;overflow-wrap:anywhere}
      .goty-export-poster footer{left:80px;right:80px;max-width:none;bottom:60px;font-size:24px}
      .goty-export-custom-logo{width:64px;height:64px}
      .goty-export-poster[data-ballot-review] [data-ballot-key]{cursor:pointer}
      .goty-export-poster[data-ballot-review] [data-ballot-key]:focus-visible{outline:3px solid ${main};outline-offset:4px}
      ` : ""}
    </style></head><body><div class="goty-export-poster">
      <img class="goty-export-logo" src="${escape(logo)}" alt="">
      <header class="goty-export-head"><h1>${ballot ? "My Game Awards Picks" : "My Games of the Year"} ${escape(year)}</h1></header>
      <main class="goty-export-grid">${cardRows}</main>
      <footer><div class="goty-export-credit-branding">${customLogo ? `<img class="goty-export-custom-logo" src="${escape(customLogo)}" alt="">` : ""}<div class="goty-export-credit"><span>Created with</span><span>${escape(location.host + "/goty")}</span></div></div>${interactive ? `<div class="goty-preview-date"><span class="goty-preview-count">${rows.filter(row => row.game?.title).length} / 8</span>` : ""}<time class="goty-export-date" datetime="${escape(createdAt.toISOString())}">${escape(createdDate)}</time>${interactive ? "</div>" : ""}</footer>
    </div></body></html>`,
  };
}

export async function waitForPublicPoster(frame, markup) {
  await new Promise(resolve => { frame.onload = resolve; frame.srcdoc = markup; });
  const doc = frame.contentDocument;
  await doc.fonts.ready;
  await Promise.all([...doc.images].map(image => image.decode().catch(() => {})));
  const title = doc.querySelector(".goty-export-head h1");
  let titleSize = Number.parseFloat(getComputedStyle(title).fontSize);
  while (title.scrollWidth > title.clientWidth + 1 && titleSize > 28) title.style.fontSize = `${--titleSize}px`;
  for (const label of doc.querySelectorAll(".goty-export-category")) {
    let size = Number.parseFloat(getComputedStyle(label).fontSize);
    while (label.scrollWidth > label.clientWidth + 1 && size > 12) label.style.fontSize = `${--size}px`;
  }
  for (const row of doc.querySelectorAll(".goty-export-row")) {
    const gap = Number.parseFloat(getComputedStyle(row).columnGap) || 0;
    const width = [...row.children].reduce((total, item) => total + item.getBoundingClientRect().width, 0) + gap * Math.max(0, row.children.length - 1);
    if (width > row.clientWidth + 1) row.style.justifyContent = "flex-start";
  }
  return doc.querySelector(".goty-export-poster");
}

export async function downloadPublicPoster(frame, filename) {
  const poster = frame.contentDocument.querySelector(".goty-export-poster");
  const url = await window.htmlToImage.toPng(poster, { width: poster.offsetWidth, height: poster.offsetHeight, pixelRatio: 1, cacheBust: false });
  const link = document.createElement("a"); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
}

export async function publicPosterPngBlob(frame) {
  const poster = frame.contentDocument.querySelector(".goty-export-poster");
  const url = await window.htmlToImage.toPng(poster, { width: poster.offsetWidth, height: poster.offsetHeight, pixelRatio: 1, cacheBust: false });
  return (await fetch(url)).blob();
}

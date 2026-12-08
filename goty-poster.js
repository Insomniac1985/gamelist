import { gameOfTheYearExportCss } from "./goty-export-style.js";
import { resolveSiteTheme } from "./theme-system.js";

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

export async function publicGotyPoster({ year, rows, settings, coverUrl }) {
  const theme = resolveSiteTheme(settings);
  const main = theme.mainColor;
  const accent = theme.accentColor;
  const sourceColor = source => ({ accent, gradient: theme.gradientColor, extra: theme.extraColor })[source] || main;
  const background = await inlineImage(theme.backgroundImage || `/assets/backgrounds/backdrop${theme.mode === "light" ? "_light" : ""}.png`)
    || await inlineImage(`/assets/backgrounds/backdrop${theme.mode === "light" ? "_light" : ""}.png`);
  const logoSource = await inlineImage(theme.icon || "/assets/branding/Icon.png") || await inlineImage("/assets/branding/Icon.png");
  const logo = theme.gotyYearTheme ? await tintLogo(logoSource, main) : logoSource;
  const covers = await Promise.all(rows.map(row => inlineImage(coverUrl(row.game))));
  const columns = Math.min(4, Math.max(1, rows.length));
  const lastRowCount = rows.length > 4 ? rows.length - 4 : rows.length;
  const css = gameOfTheYearExportCss({ theme, main, accent, gradient: theme.gradient ? theme.gradientColor : main, bg: background, glowPrimary: sourceColor(theme.glowPrimary), glowSecondary: sourceColor(theme.glowSecondary) });
  const cards = rows.map((row, index) => {
    const cover = covers[index];
    // Keep the normal GOTY cover, blurred artwork, panel and title styling.
    // Public picks have no collection metadata, completion data or KPI panels.
    return `<div class="goty-export-item" style="grid-column:${index % 4 + 1};grid-row:${Math.floor(index / 4) + 1};${index >= 4 ? `transform:translateX(${(4 - lastRowCount) * 225.5}px)` : rows.length < 4 ? `transform:translateX(${(4 - columns) * 225.5}px)` : ""}">
      <strong class="goty-export-category">${escape(row.label)}</strong>
      <article class="goty-export-card">
        ${cover ? `<img class="goty-export-card-bg" src="${escape(cover)}" alt="">` : ""}
        <div class="goty-export-cover-wrap">${cover ? `<img class="goty-export-cover" src="${escape(cover)}" alt="">` : '<span class="goty-export-cover goty-export-cover-fallback"></span>'}</div>
        <div class="goty-export-info"><h2>${escape(row.game.title)}</h2></div>
      </article>
    </div>`;
  }).join("");
  return {
    missing: rows.some((row, index) => row.game.cover && !covers[index]),
    markup: `<!doctype html><html><head><base href="${escape(location.origin)}/"><link rel="stylesheet" href="/styles.css"><style>
      html,body{margin:0;width:1920px;height:1080px;overflow:hidden} ${css}
      .goty-export-head h1{max-width:none;width:1600px}
      .goty-export-grid{margin-top:24px}
      .goty-export-info{align-self:center}
    </style></head><body><div class="goty-export-poster">
      <img class="goty-export-logo" src="${escape(logo)}" alt="">
      <header class="goty-export-head"><h1><span>My Games of</span><br><span>the Year ${escape(year)}</span></h1></header>
      <main class="goty-export-grid">${cards}</main>
      <footer><span>Gamelist</span></footer>
    </div></body></html>`,
  };
}

export async function waitForPublicPoster(frame, markup) {
  await new Promise(resolve => { frame.onload = resolve; frame.srcdoc = markup; });
  const doc = frame.contentDocument;
  await doc.fonts.ready;
  await Promise.all([...doc.images].map(image => image.decode().catch(() => {})));
  return doc.querySelector(".goty-export-poster");
}

export async function downloadPublicPoster(frame, filename) {
  const poster = frame.contentDocument.querySelector(".goty-export-poster");
  const url = await window.htmlToImage.toPng(poster, { width: 1920, height: 1080, pixelRatio: 1, cacheBust: false });
  const link = document.createElement("a"); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
}

// Shared by the collection GOTY export and the public image maker.
const COOP_ACCENT = "#bdf279";

export function gameOfTheYearExportCss({ theme, main, accent, gradient, bg, glowPrimary, glowSecondary }) {
  const text = theme.mode === "light" ? "#151925" : "#f6f7fb";
  const muted = theme.mode === "light" ? "rgba(22,28,42,.68)" : "rgba(246,247,251,.68)";
  const panel = theme.mode === "light" ? "rgba(255,255,255,.62)" : "rgba(255,255,255,.075)";
  const line = theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(255,255,255,.14)";
  const sweep = theme.mode === "light" ? "rgba(255,255,255,.58)" : "rgba(255,255,255,.055)";
  const titleFont = canvasTitleFont(theme);
  const titleSize = gameOfTheYearExportTitleSize(theme);
  const titleTop = gameOfTheYearExportTitleTop(theme);
  const titleLineHeight = gameOfTheYearExportTitleLineHeight(theme);
  const titleLetterSpacing = gameOfTheYearExportTitleLetterSpacing(theme);
  const categoryTitleSize = gameOfTheYearExportCategoryTitleSize(theme);
  const logoSize = theme.bigLogo ? 104 : 82;
  const logoTop = theme.bigLogo ? 42 : 52;
  const bodyFont = canvasBodyFont();
  return `
    .goty-export-poster {
      --coop-accent: ${COOP_ACCENT};
      position: relative;
      box-sizing: border-box;
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      padding: 68px 62px 52px;
      color: ${text};
      font-family: ${bodyFont};
      background:
        ${theme.gotyYearTheme ? "linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.2))," : ""}
        radial-gradient(circle at 78% 9%, ${canvasRgba(glowPrimary, theme.disableGlow ? 0 : 0.24)}, transparent 30%),
        radial-gradient(circle at 11% 84%, ${canvasRgba(glowSecondary, theme.disableGlow ? 0 : 0.16)}, transparent 34%),
        linear-gradient(120deg, ${sweep}, transparent 38%),
        url("${cssUrl(bg)}") top left / cover repeat,
        ${theme.mode === "light" ? "#e8edf5" : "#161619"};
    }
    .goty-export-logo {
      position: absolute;
      left: 62px;
      top: ${logoTop}px;
      width: ${logoSize}px;
      height: ${logoSize}px;
      object-fit: cover;
      filter:
        drop-shadow(0 0 18px ${canvasRgba(glowPrimary, theme.disableGlow ? 0 : 0.52)})
        drop-shadow(0 10px 18px ${theme.mode === "light" ? "rgba(18,24,36,.18)" : "rgba(0,0,0,.42)"});
    }
    .goty-export-head {
      min-height: 142px;
    }
    .goty-export-head h1 {
      position: absolute;
      top: ${titleTop}px;
      left: 178px;
      width: 951px;
      margin: 0;
      overflow: hidden;
      color: transparent;
      font-family: ${titleFont};
      font-size: ${titleSize}px;
      font-weight: 900;
      line-height: ${titleLineHeight};
      letter-spacing: ${titleLetterSpacing};
      text-overflow: ellipsis;
      white-space: nowrap;
      background: linear-gradient(135deg, ${gradient}, ${main});
      -webkit-background-clip: text;
      background-clip: text;
    }
    .goty-export-head h1 span {
      display: inline-block;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .goty-export-top-kpis {
      position: absolute;
      top: 50px;
      right: 78px;
      display: grid;
      grid-template-columns: 168px 142px 24px repeat(2, 120px);
      gap: 10px;
      width: 614px;
    }
    .goty-export-top-kpis.has-coop:not(.has-completed) {
      grid-template-columns: 168px 142px 24px repeat(3, 120px);
      width: 744px;
    }
    .goty-export-top-kpis.has-completed {
      grid-template-columns: 168px 142px 168px 24px repeat(2, 120px);
      width: 792px;
    }
    .goty-export-top-kpis.has-completed.has-coop {
      grid-template-columns: 168px 142px 168px 24px repeat(3, 120px);
      width: 922px;
    }
    .goty-export-small-kpi,
    .goty-export-stat {
      background: ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.065)"};
      border: 1px solid ${line};
      border-radius: 12px;
      box-sizing: border-box;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }
    .goty-export-small-kpi > span,
    .goty-export-stat > span {
      display: block;
      color: ${muted};
      font: 900 12px/1 ${bodyFont};
      letter-spacing: 0;
      text-transform: uppercase;
    }
    .goty-export-small-kpi {
      position: relative;
      height: 96px;
      min-width: 0;
      padding: 13px 12px 10px;
    }
    .goty-export-kpi-separator {
      align-self: stretch;
      justify-self: center;
      width: 2px;
      margin: 13px 0;
      background: rgba(255,255,255,.38);
      border-radius: 999px;
    }
    .goty-export-small-kpi strong {
      display: flex;
      align-items: center;
      gap: 5px;
      color: ${text};
      font: 900 40px/1 ${bodyFont};
    }
    .goty-export-total-kpi strong {
      color: ${main};
    }
    .goty-export-completed-kpi strong,
    .goty-export-completed-kpi .trophy-icon {
      color: #ffe985;
    }
    .goty-export-playtime-kpi strong {
      min-width: 0;
      margin-top: 5px;
      overflow: hidden;
      color: ${accent};
      gap: 3px;
      white-space: nowrap;
    }
    .goty-export-playtime-kpi .clock-icon {
      width: 24px;
      height: 24px;
      flex: 0 0 24px;
      margin-right: 2px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-playtime-kpi .playtime-kpi-value {
      display: inline;
      flex: 0 1 auto;
      min-width: 0;
      color: ${accent};
      font: 900 34px/1 ${bodyFont};
    }
    .goty-export-playtime-kpi .playtime-kpi-unit {
      align-self: flex-end;
      flex: 0 0 auto;
      margin-bottom: 3px;
      display: inline;
      color: ${accent};
      font-size: 22px;
      font-weight: 900;
      line-height: 1;
    }
    .goty-export-new-kpi strong,
    .goty-export-older-kpi strong {
      color: ${muted};
    }
    .goty-export-coop-kpi strong {
      color: var(--coop-accent);
    }
    .goty-export-coop-kpi .coop-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-completed-kpi .trophy-icon {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-small-kpi > span {
      margin-top: 9px;
      line-height: 1.05;
    }
    .goty-export-bottom-stats {
      position: absolute;
      left: auto;
      right: 70px;
      bottom: 20px;
      display: block;
      width: 1337px;
    }
    .goty-export-stat {
      min-width: 0;
      height: 125px;
      padding: 9px 11px;
      overflow: hidden;
      box-sizing: border-box;
    }
    .goty-export-stat > span {
      display: block;
      margin: 0 0 6px;
      color: ${accent};
    }
    .goty-export-stat > div {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 5px;
      min-width: 0;
    }
    .goty-export-stat b {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      min-height: 25px;
      box-sizing: border-box;
      padding: 5px 8px;
      color: ${text};
      font: 900 13px/1 ${bodyFont};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.64)" : "rgba(255,255,255,.09)"};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-stat b em {
      color: ${muted};
      font-style: normal;
      font-weight: 800;
    }
    .goty-export-stat-months {
      padding-bottom: 7px;
      background: unset;
      border: unset;
      background-size: 26px 26px, 26px 26px, auto;
    }
    .goty-export-stat-months > div {
      display: grid;
      grid-template-columns: repeat(12, minmax(0, 1fr));
      align-items: stretch;
      gap: 5px;
    }
    .goty-export-stat-months b {
      position: relative;
      display: grid;
      grid-template-rows: 13px 1fr 11px;
      align-items: stretch;
      justify-items: center;
      height: 100%;
      min-height: 0;
      padding: 0;
      background: transparent;
      border: 0;
      border-radius: 0;
    }
    .goty-export-stat-months b i {
      display: block;
      width: 100%;
      height: calc(5px + (58px * var(--month)));
      align-self: end;
      background: var(--month-platforms);
      border: 1px solid rgba(255,255,255,.24);
      border-radius: 5px 5px 2px 2px;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.18),
        0 6px 14px rgba(0,0,0,.18);
      background-clip: padding-box;
    }
    .goty-export-stat-months b span {
      color: ${muted};
      font: 900 11px/1 ${bodyFont};
      white-space: nowrap;
    }
    .goty-export-stat-months b em {
      color: ${text};
      font: 900 10px/1 ${bodyFont};
      font-style: normal;
    }
    .goty-export-grid {
      display: grid;
      grid-template-columns: repeat(4, 425px);
      grid-template-rows: repeat(2, 338px);
      gap: 18px 26px;
      margin-top: -20px;
      margin-bottom: 0;
    }
    .goty-export-item {
      display: grid;
      grid-template-rows: 34px 304px;
      gap: 8px;
      width: 425px;
      height: 338px;
    }
    .goty-export-category {
      align-self: end;
      min-width: 0;
      margin-left: 5px;
      overflow: hidden;
      color: ${accent};
      font: 900 ${categoryTitleSize}px/1.05 ${titleFont};
      text-overflow: ellipsis;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .goty-export-card {
      position: relative;
      box-sizing: border-box;
      display: grid;
      grid-template-columns: 210px minmax(0, 1fr);
      gap: 12px;
      width: 435px;
      padding: 12px 20px 12px 12px;
      overflow: hidden;
      background:
        linear-gradient(135deg, ${theme.mode === "light" ? "rgba(255,255,255,.36)" : "rgba(255,255,255,.035)"}, transparent 58%),
        ${panel};
      border: 1px solid ${line};
      border-radius: 12px;
      box-shadow: inset 0 1px 0 ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.08)"};
    }
    .goty-export-card.is-completed {
      border-color: #ffe985;
      box-shadow: inset 0 0 0 1px rgba(255,233,133,.22);
    }
    .goty-export-card.is-completed .goty-export-info h2 {
      color: #ffe985;
    }
    .goty-export-item.is-bottom-start {
      grid-column: 2;
    }
    .goty-export-platform-item {
      grid-column: 1;
      grid-row: 2;
      overflow: visible;
    }
    .goty-export-platform-card {
      grid-row: 2;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 435px;
      height: 304px;
      padding: 16px 20px;
      overflow: hidden;
      background: none;
      border: 0;
      border-radius: 12px;
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
    }
    .goty-export-platform-head,
    .goty-export-platform-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 52px 84px;
      align-items: center;
      gap: 8px;
    }
    .goty-export-platform-head {
      padding-left: 10px;
      color: ${muted};
      font: 900 11px/1.2 ${bodyFont};
      text-transform: uppercase;
    }
    .goty-export-platform-card.has-completed .goty-export-platform-head,
    .goty-export-platform-card.has-completed .goty-export-platform-row {
      grid-template-columns: minmax(0, 1fr) 44px 24px 84px;
    }
    .goty-export-platform-card.has-completed .goty-export-platform-head {
      font-size: 10px;
    }
    .goty-export-platform-head > :nth-last-child(2) {
      justify-self: end;
      width: max-content;
      white-space: nowrap;
    }
    .goty-export-platform-head > :not(:first-child),
    .goty-export-platform-row > :not(:first-child) {
      text-align: right;
    }
    .goty-export-platform-list {
      display: grid;
      grid-template-rows: repeat(var(--platform-count), minmax(0, 1fr));
      flex: 1;
      min-height: 0;
    }
    .goty-export-platform-row {
      min-height: 0;
      border-top: 1px solid ${line};
      color: ${text};
      font: 800 16px/1 ${bodyFont};
    }
    .goty-export-platform-group {
      position: relative;
      display: grid;
      grid-template-rows: repeat(var(--group-count), minmax(0, 1fr));
      min-height: 0;
      padding-left: 8px;
      border-left: 2px solid transparent;
    }
    .goty-export-platform-group.is-paired::before {
      content: "";
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: -2px;
      width: 2px;
      background: ${line};
    }
    .goty-export-platform-group.is-paired .goty-export-platform-name {
      padding-left: 6px;
    }
    .goty-export-platform-name {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .goty-export-platform-share {
      color: ${muted};
      font: 800 11px/1 ${bodyFont};
      white-space: nowrap;
    }
    .goty-export-platform-row > span {
      color: ${accent};
      white-space: nowrap;
    }
    .goty-export-platform-completed {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 5px;
      color: #ffe985;
    }
    .goty-export-platform-completed .trophy-icon {
      width: 15px;
      height: 15px;
      flex: 0 0 15px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
    }
    .goty-export-card-bg {
      position: absolute;
      inset: -32px;
      width: calc(100% + 64px);
      height: calc(100% + 64px);
      object-fit: cover;
      opacity: ${theme.mode === "light" ? ".22" : ".30"};
      filter: blur(4px) saturate(1.08);
      transform: scale(1.04);
    }
    .goty-export-card::after {
      content: "";
      position: absolute;
      inset: 0;
      background:
        linear-gradient(90deg, ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(9,10,13,.72)"}, ${theme.mode === "light" ? "rgba(255,255,255,.52)" : "rgba(9,10,13,.44)"}),
        linear-gradient(135deg, ${canvasRgba(main, 0.12)}, transparent 62%);
    }
    .goty-export-cover-wrap {
      position: relative;
      z-index: 1;
      align-self: start;
      width: 210px;
      height: 278px;
      filter: drop-shadow(0 12px 16px ${theme.mode === "light" ? "rgba(18,24,36,.16)" : "rgba(0,0,0,.34)"});
    }
    .goty-export-cover {
      width: 210px;
      height: 278px;
      object-fit: cover;
      border-radius: 12px;
    }
    .goty-export-cover-fallback {
      display: block;
      background:
        linear-gradient(135deg, ${canvasRgba(main, 0.22)}, transparent),
        ${theme.mode === "light" ? "rgba(255,255,255,.5)" : "rgba(255,255,255,.12)"};
    }
    .goty-export-info {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      min-width: 0;
      padding-top: 8px;
      padding-bottom: 30px;
      text-align: left;
    }
    .goty-export-info h2 {
      margin: 2px 0 0;
      color: ${text};
      font: 900 24px/1.08 ${bodyFont};
    }
    .goty-export-info p {
      margin: 8px 0 0;
      color: ${muted};
      font: 740 13px/1.22 ${bodyFont};
      display: -webkit-box;
      max-width: 100%;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .goty-export-pills {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-start;
      gap: 5px;
      margin-top: 12px;
    }
    .goty-export-main-pills {
      gap: 3px;
    }
    .goty-export-tag-pills {
      margin-top: 6px;
    }
    .goty-export-pill,
    .goty-export-progress {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      overflow: hidden;
      min-height: 26px;
      box-sizing: border-box;
      padding: 5px 9px;
      color: ${text};
      font: 800 13px/1 ${bodyFont};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)"};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-tag {
      color: rgba(246, 247, 251, 0.56);
      background: rgba(14, 16, 22, 0.3);
      border-color: rgba(255, 255, 255, 0.07);
    }
    .goty-export-pills .coop-pill,
    .goty-export-pills .multiplayer-pill,
    .goty-export-pills .media-format-pill {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      min-width: 28px;
      height: 28px;
      min-height: 28px;
      box-sizing: border-box;
      padding: 3px;
      color: var(--coop-accent);
      border: 1px solid color-mix(in srgb, var(--coop-accent) 38%, transparent);
      border-radius: 7px;
      background: color-mix(in srgb, var(--coop-accent) 10%, transparent);
    }
    .goty-export-pills .media-format-pill {
      display: inline-grid;
      place-items: center;
      justify-content: center;
      padding: 0;
      color: ${text};
      border-color: ${line};
      background: ${theme.mode === "light" ? "rgba(255,255,255,.76)" : "rgba(255,255,255,.11)"};
    }
    .goty-export-pills .coop-icon,
    .goty-export-pills .online-globe-icon {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .goty-export-pills .media-format-pill img,
    .goty-export-pills .media-format-pill .download-badge-icon {
      display: block;
      width: 100%;
      height: 100%;
      flex: 0 0 auto;
      margin: auto;
      object-fit: contain;
      object-position: center;
      transform: scale(0.76);
      transform-origin: center;
    }
    .goty-export-stream {
      color: #bf94ff;
      border-color: rgba(145,70,255,.42);
      background: rgba(145,70,255,.13);
    }
    .goty-export-card-meta {
      position: absolute;
      right: 14px;
      bottom: 13px;
      z-index: 2;
      display: flex;
      align-items: stretch;
      gap: 6px;
    }
    .goty-export-release-year {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      height: 31px;
      padding: 0 8px;
      color: ${text};
      background: rgba(255,255,255,.08);
      border: 1px solid ${line};
      border-radius: 7px;
      font: 820 12px/1 ${bodyFont};
    }
    .goty-export-playtime {
      position: relative;
      height: 31px;
      box-sizing: border-box;
      display: grid;
      gap: 1px;
      min-width: 66px;
      min-height: 31px;
      padding: 4px 8px 4px 13px;
      overflow: hidden;
      color: ${text};
      line-height: 1.05;
      background:
        linear-gradient(
          135deg,
          color-mix(in srgb, var(--time-color) 22%, rgba(255,255,255,.08)),
          rgba(255,255,255,.07)
        ),
        rgba(255,255,255,.055);
      border: 1px solid color-mix(in srgb, var(--time-color) 46%, rgba(255,255,255,.16));
      border-radius: 7px;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.12),
        0 0 16px color-mix(in srgb, var(--time-glow) 62%, transparent);
    }
    .goty-export-playtime::before {
      content: "";
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 4px;
      width: 5px;
      min-height: 18px;
      border-radius: 999px;
      background: linear-gradient(180deg, var(--time-light), var(--time-dark));
      box-shadow: 0 0 12px var(--time-glow);
    }
    .goty-export-playtime small,
    .goty-export-playtime strong {
      display: block;
      position: relative;
      z-index: 1;
      color: var(--time-color);
      line-height: 1;
      white-space: nowrap;
    }
    .goty-export-playtime small {
      font: 820 9px/1 ${bodyFont};
      text-transform: uppercase;
    }
    .goty-export-playtime strong {
      font: 820 11px/1 ${bodyFont};
    }
    .goty-export-poster .platform-badge {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      overflow: hidden;
      min-height: 26px;
      box-sizing: border-box;
      width: auto;
      max-width: none;
      min-width: max-content;
      flex: 0 0 auto;
      padding: 4px 8px 4px 4px;
      color: ${text};
      border: 1px solid ${line};
      border-radius: 7px;
    }
    .goty-export-poster .platform-nintendo { background: rgba(255,0,1,.18); border-color: rgba(255,0,1,.38); }
    .goty-export-poster .platform-playstation { background: rgb(111 120 255 / 22%); border-color: rgb(75 73 225 / 86%); }
    .goty-export-poster .platform-playstation.platform-ps4 { background: rgba(0,67,255,.18); border-color: rgba(0,67,255,.52); }
    .goty-export-poster .platform-playstation.platform-ps5 { background: #ffffff; border-color: rgba(180,186,198,.72); }
    .goty-export-poster .platform-playstation.platform-ps5 .platform-label { color: #05070b; }
    .goty-export-poster .platform-playstation.platform-ps3,
    .goty-export-poster .platform-playstation.platform-psp,
    .goty-export-poster .platform-xbox.platform-xbox-retro { background: rgba(5,7,11,.86); border-color: rgba(255,255,255,.3); }
    .goty-export-poster .platform-pc { background: rgba(8,17,31,.92); border-color: rgba(72,78,88,.72); }
    .goty-export-poster .platform-xbox { background: rgba(98,212,112,.2); border-color: rgba(98,212,112,.44); }
    .goty-export-poster .platform-wii,
    .goty-export-poster .platform-nes,
    .goty-export-poster .platform-gb,
    .goty-export-poster .platform-ds { background: rgba(217,221,230,.14); border-color: rgba(217,221,230,.3); }
    .goty-export-poster .platform-wiiu { background: rgba(155,215,255,.18); border-color: rgba(155,215,255,.38); }
    .goty-export-poster .platform-3ds,
    .goty-export-poster .platform-gbc { background: rgba(255,90,102,.18); border-color: rgba(255,90,102,.38); }
    .goty-export-poster .platform-n64 { background: rgba(52,154,76,.32); border-color: rgba(80,190,102,.5); }
    .goty-export-poster .platform-gamecube,
    .goty-export-poster .platform-snes,
    .goty-export-poster .platform-gba { background: rgba(150,112,255,.2); border-color: rgba(190,160,255,.4); }
    .goty-export-poster .platform-sega,
    .goty-export-poster .platform-gamegear { background: rgba(42,112,224,.22); border-color: rgba(90,167,255,.42); }
    .goty-export-poster .platform-dreamcast { background: rgba(255,132,45,.2); border-color: rgba(255,173,95,.4); }
    .goty-export-poster .platform-nintendo .platform-label { color: #ff0001; }
    .goty-export-poster .platform-playstation .platform-label { color: #7d8cff; }
    .goty-export-poster .platform-playstation.platform-ps4 .platform-label { color: #0043ff; }
    .goty-export-poster .platform-playstation.platform-ps3 .platform-label,
    .goty-export-poster .platform-playstation.platform-psp .platform-label,
    .goty-export-poster .platform-pc .platform-label,
    .goty-export-poster .platform-xbox.platform-xbox-retro .platform-label { color: #ffffff; }
    .goty-export-poster .platform-xbox .platform-label { color: #7ed732; }
    .goty-export-poster .platform-wii .platform-label,
    .goty-export-poster .platform-nes .platform-label,
    .goty-export-poster .platform-ds .platform-label,
    .goty-export-poster .platform-gb .platform-label { color: #d9dde6; }
    .goty-export-poster .platform-wiiu .platform-label { color: #9bd7ff; }
    .goty-export-poster .platform-3ds .platform-label,
    .goty-export-poster .platform-gbc .platform-label { color: #ff5a66; }
    .goty-export-poster .platform-gamecube .platform-label,
    .goty-export-poster .platform-snes .platform-label,
    .goty-export-poster .platform-gba .platform-label { color: #c9a7ff; }
    .goty-export-poster .platform-n64 .platform-label { color: #ff4f5d; }
    .goty-export-poster .platform-sega .platform-label,
    .goty-export-poster .platform-gamegear .platform-label { color: #5aa7ff; }
    .goty-export-poster .platform-dreamcast .platform-label { color: #ffad5f; }
    .goty-export-poster .platform-icon {
      display: inline-grid;
      place-items: center;
      width: 18px;
      height: 18px;
      min-width: 18px;
      padding: 0;
      background: transparent;
      border: 0;
      box-shadow: none;
    }
    .goty-export-poster .platform-icon img,
    .goty-export-progress .trophy-icon {
      width: 16px;
      height: 16px;
    }
    .goty-export-poster .platform-label {
      overflow: visible;
      flex: 0 0 auto;
      max-width: none;
      font: 800 13px/1 ${bodyFont};
      text-overflow: clip;
      white-space: nowrap;
    }
    .goty-export-poster .platform-count {
      display: inline-grid;
      place-items: center;
      min-width: 18px;
      height: 18px;
      color: currentColor;
      font: 900 11px/1 ${bodyFont};
      background: rgba(255,255,255,.14);
      border: 1px solid rgba(255,255,255,.16);
      border-radius: 5px;
    }
    .goty-export-progress {
      min-width: 0;
      color: #ffe985;
      border-color: rgba(255,225,101,.38);
      background: rgba(255,225,101,.1);
    }
    .goty-export-progress em {
      display: block;
      width: 34px;
      height: 5px;
      overflow: hidden;
      background: rgba(255,255,255,.12);
      border-radius: 999px;
    }
    .goty-export-progress em::before {
      content: "";
      display: block;
      width: var(--progress);
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, #b98419, #ffe985);
    }
    .goty-export-progress .trophy-icon,
    .goty-export-progress strong,
    .goty-export-progress > span {
      position: relative;
      z-index: 1;
      color: #ffe985;
      font: 900 12px/1 ${bodyFont};
    }
    .goty-export-progress > span b {
      padding: 0 3px;
    }
    footer {
      position: absolute;
      left: 62px;
      bottom: 43px;
      display: grid;
      gap: 6px;
      justify-items: start;
      color: ${muted};
      font: 800 16px/1 ${bodyFont};
    }
    footer span {
      display: block;
    }
  `;
}

function gameOfTheYearExportTitleLineHeight(theme) {
  if (theme.accentFont === "pokemon") return 0.82;
  if (theme.accentFont === "michroma") return "95%";
  if (theme.accentFont === "mata") return 0.82;
  return "95%";
}

function gameOfTheYearExportTitleSize(theme) {
  if (theme.accentFont === "pokemon") return 66;
  if (theme.accentFont === "mata") return 30;
  return 53;
}

function gameOfTheYearExportTitleTop(theme) {
  if (theme.accentFont === "mata") return 56;
  return 42;
}

function gameOfTheYearExportCategoryTitleSize(theme) {
  if (theme.accentFont === "pokemon") return 26;
  if (theme.accentFont === "michroma") return 18;
  if (theme.accentFont === "mata") return 14;
  return 22;
}

export function gameOfTheYearExportTitleLetterSpacing(theme) {
  return theme.accentFont === "mata" ? "-0.35em" : "0";
}

function canvasTitleFont(theme) {
  return canvasFontFamily(theme?.accentFont, true);
}

function canvasBodyFont() {
  return "\"Cascadia Code\", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
}

function canvasFontFamily(value, fallbackToBody = false) {
  const fonts = {
    antique: "\"Antique Olive Nord\"",
    georgia: "\"Georgia Bold\"",
    pokemon: "\"Pokemon GBA\"",
    pixel: "\"04B 30\"",
    michroma: "\"Michroma\"",
    minecraft: "\"Minecraft\"",
    mata: "\"Mata Regular\"",
  };
  return fonts[value] || (fallbackToBody ? canvasBodyFont() : "\"Cascadia Code\"");
}


function canvasRgba(hex, alpha) {
  const value = String(hex || "").replace("#", "");
  const number = /^[0-9a-fA-F]{6}$/.test(value) ? Number.parseInt(value, 16) : 0xff0039;
  return `rgba(${(number >> 16) & 255}, ${(number >> 8) & 255}, ${number & 255}, ${alpha})`;
}


function cssUrl(value) {
  return String(value || "").replace(/["\\\n\r]/g, "");
}

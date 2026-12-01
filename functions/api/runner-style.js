export async function runnerThemeSettings(env) {
  if (!env?.GAMELIST) return {};
  const data = await env.GAMELIST.get("gamelist-data", "json").catch(() => null);
  return data?.settings && typeof data.settings === "object" ? data.settings : {};
}

// Tool pages use the same components, CSS and theme application as the main app.
export function runnerStyle({ maxWidth = "980px", settings = {}, page = "gamelist" } = {}) {
  const { theme, customTheme, defaultOwner, language } = settings;
  const config = JSON.stringify({ settings: { theme, customTheme, defaultOwner, language }, page, maxWidth }).replace(/</g, "\\u003c");
  return `<base href="/">
    <style>html.dev-tools-loading body{visibility:hidden}</style>
    <script>document.documentElement.classList.add("dev-tools-loading");</script>
    <link rel="icon" type="image/png" href="/assets/branding/Icon.png">
    <link rel="stylesheet" href="/styles.css">
    <link rel="stylesheet" href="/dev-tools.css">
    <script id="devToolsConfig" type="application/json">${config}</script>
    <script type="module" src="/dev-tools.js"></script>`;
}

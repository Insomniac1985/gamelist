import { applySiteTheme } from "./theme-system.js";

const config = JSON.parse(document.querySelector("#devToolsConfig")?.textContent || "{}");
const title = document.title;
let settings = config.settings;
if (!settings) {
  try { settings = JSON.parse(localStorage.getItem("gamelist:settings:v1") || "{}"); }
  catch { settings = {}; }
}
applySiteTheme(settings, { page: config.page || "gamelist" });
document.title = title;
document.body.classList.add("dev-tools");
const main = document.querySelector("main");
main.classList.add("shell");
main.style.maxWidth = config.maxWidth || "1440px";
const backdrop = document.createElement("div");
backdrop.className = "backdrop";
backdrop.setAttribute("aria-hidden", "true");
document.body.prepend(backdrop);

function enhance(root) {
  root.querySelectorAll("button, a[href]").forEach(control => {
    if (!control.matches(".primary-button, .ghost-button, .icon-button, .danger-button")) {
      control.classList.add(control.classList.contains("primary") ? "primary-button" : "ghost-button");
    }
  });
  root.querySelectorAll("label:has(input[type=checkbox])").forEach(label => label.classList.add("check-filter"));
  root.querySelectorAll("section, aside.panel, pre").forEach(panel => panel.classList.add("dev-tool-panel"));
}
enhance(main);
new MutationObserver(records => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType === Node.ELEMENT_NODE && node.isConnected && node.parentElement) enhance(node.parentElement);
    }
  }
}).observe(main, { childList: true, subtree: true });

// Reuse the main page's title component, including custom fonts and gradients.
const heading = main.querySelector("h1");
if (heading) {
  const header = document.createElement("div");
  header.className = "playing-section";
  const column = document.createElement("div");
  column.className = "column-head";
  const display = document.createElement("h2");
  display.setAttribute("role", "heading");
  display.setAttribute("aria-level", "1");
  display.innerHTML = heading.innerHTML;
  if (heading.id) display.id = heading.id;
  heading.replaceWith(header);
  header.append(column);
  column.append(display);
}

// Reveal the first frame only after the theme, component layout and fonts agree.
document.body.getBoundingClientRect();
await document.fonts.ready;
document.documentElement.classList.remove("dev-tools-loading");

import assert from "node:assert/strict";
import { gameOfTheYearExportCss } from "../goty-export-style.js";
import { gotyThemeForYear, gotyYearForDate, normalizeGotyYearThemes } from "../goty-theme.js";
import { normalizeThemeSettings } from "../theme-system.js";

const settings = { customTheme: { mainColor: "#005cff", mainColorReset: false, accentColor: "#00ffcc", accentColorReset: false, gradient: true, gradientColor: "#7c5cff", accentFont: "mata", backgroundImage: "assets/backgrounds/backdrop.png" } };
const before = structuredClone(settings);
const themed = gotyThemeForYear(settings, "2026");
assert.equal(themed.mainColor, "#f2a366");
assert.equal(themed.accentColor, "#f2a366");
assert.equal(themed.gradientColor, "#f2a366");
assert.equal(themed.gradient, false);
assert.equal(themed.accentFont, "mata");
assert.equal(themed.backgroundImage, "assets/goty-backgrounds/goty-2026.png");
assert.deepEqual(settings, before, "Year overrides never mutate the user's default theme");
for (const year of ["2025", "2027", "2028"]) assert.deepEqual(gotyThemeForYear(settings, year), normalizeThemeSettings(settings), "Unconfigured years use the default, never a previous year's image");
assert.deepEqual(gotyThemeForYear({ ...settings, gotyForceDefaultTheme: true }, "2026"), normalizeThemeSettings(settings));
assert.deepEqual(gotyThemeForYear({ ...settings, gotyYearThemes: [] }, "2026"), normalizeThemeSettings(settings));
const custom = gotyThemeForYear({ ...settings, gotyYearThemes: [{ year: 2027, accentColor: "#AABBCC", backgroundImage: "assets/goty-backgrounds/goty-2027.png" }] }, "2027");
assert.equal(custom.mainColor, "#aabbcc");
assert.deepEqual(normalizeGotyYearThemes([{ year: "2027", accentColor: "invalid", backgroundImage: "x" }, { year: "2027", accentColor: "#123456", backgroundImage: "javascript:alert(1)" }]), []);
for (const [date, expected] of [["2026-12-31", "2026"], ["2027-01-01", "2026"], ["2027-01-14", "2026"], ["2027-01-15", "2027"], ["2027-12-01", "2027"], ["2028-01-14", "2027"]]) {
  const actual = gotyYearForDate(new Date(date + "T12:00:00"));
  assert.equal(actual, expected);
  assert.equal(Boolean(gotyThemeForYear(settings, actual).gotyYearTheme), expected === "2026");
}
const exportCss = theme => gameOfTheYearExportCss({ theme, main: theme.mainColor, accent: theme.accentColor, gradient: theme.gradientColor, bg: theme.backgroundImage, glowPrimary: theme.mainColor, glowSecondary: theme.accentColor });
assert.ok(exportCss(themed).includes("linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.2))"), "Yearly backgrounds are slightly darkened in the shared normal/public export CSS");
assert.ok(!exportCss(gotyThemeForYear(settings, "2027")).includes("linear-gradient(rgba(0,0,0,.2),rgba(0,0,0,.2))"), "Default backgrounds keep their brightness");
console.log("GOTY yearly themes: 2026 palette/background, exact-year fallback, January 1–14 rollover, force-default, configurable array and non-mutating settings passed.");

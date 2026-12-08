import { normalizeThemeSettings } from "./theme-system.js";

export const GOTY_YEAR_THEMES = [
  { year: "2026", accentColor: "#f2a366", backgroundImage: "assets/goty-backgrounds/goty-2026.png" },
];

export function gotyYearForDate(date = new Date()) {
  return String(date.getFullYear() - (date.getMonth() === 0 && date.getDate() <= 14 ? 1 : 0));
}

export function normalizeGotyYearThemes(value = GOTY_YEAR_THEMES) {
  const rows = Array.isArray(value) ? value : GOTY_YEAR_THEMES;
  return rows.flatMap(row => {
    const year = String(row?.year || "");
    if (!/^(19|20)\d{2}$/.test(year) || !/^#[0-9a-f]{6}$/i.test(row?.accentColor || "")) return [];
    const backgroundImage = normalizeThemeSettings({ customTheme: { backgroundImage: row.backgroundImage } }).backgroundImage;
    return backgroundImage ? [{ year, accentColor: row.accentColor.toLowerCase(), backgroundImage }] : [];
  });
}

export function gotyThemeForYear(settings = {}, year = gotyYearForDate()) {
  const base = normalizeThemeSettings(settings);
  const yearly = settings.gotyForceDefaultTheme ? null : normalizeGotyYearThemes(settings.gotyYearThemes).find(row => row.year === String(year));
  if (!yearly) return base;
  return {
    ...base,
    mainColor: yearly.accentColor, mainColorReset: false,
    accentColor: yearly.accentColor, accentColorReset: false,
    gradientColor: yearly.accentColor, gradient: false,
    backgroundImage: yearly.backgroundImage,
    gotyYearTheme: yearly.year,
  };
}

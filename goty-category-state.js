import { ALL_GOTY_CATEGORIES, GOTY_CATEGORIES } from "./goty-data.js";

const LANDING_CATEGORY_LABELS = {
  fun:"MY GOTY", singleplayer:"Favorite Singleplayer", multiplayer:"Favorite Multiplayer",
  indie:"Favorite Indie", soundtrack:"Favorite Soundtrack", surprise:"Biggest Surprise", disappointment:"Biggest Disappointment",
};

export const MAX_GOTY_CATEGORIES = 8;
export const MAX_CUSTOM_CATEGORIES = 3;
export const MAX_CATEGORY_TITLE = 48;
export const cleanCategoryTitle = value => String(value || "").trim().replace(/\s+/g, " ").slice(0, MAX_CATEGORY_TITLE);

export function normalizeCategoryState(value = {}) {
  if (!value || typeof value !== "object" || Array.isArray(value)) value = {};
  const known = new Set(ALL_GOTY_CATEGORIES.map(([key]) => key));
  const names = new Set([...ALL_GOTY_CATEGORIES.map(([, title]) => title.toLowerCase()), "my goty"]);
  const custom = [];
  for (const row of Array.isArray(value.custom) ? value.custom : []) {
    const title = cleanCategoryTitle(row?.title);
    if (!/^custom-[a-zA-Z0-9-]+$/.test(row?.key || "") || !title || known.has(row.key) || names.has(title.toLowerCase()) || custom.length >= MAX_CUSTOM_CATEGORIES) continue;
    custom.push({ key: row.key, title }); known.add(row.key); names.add(title.toLowerCase());
  }
  const source = Array.isArray(value.active) ? value.active : [...GOTY_CATEGORIES.map(([key]) => key), "award-anticipated"];
  const active = [...new Set(source.filter(key => known.has(key)))].slice(0, MAX_GOTY_CATEGORIES);
  if (!active.includes("fun")) { active.unshift("fun"); active.splice(MAX_GOTY_CATEGORIES); }
  return { active, custom };
}

export function categoryCatalog(state) {
  return [...ALL_GOTY_CATEGORIES.map(([key, label, award]) => [key, LANDING_CATEGORY_LABELS[key] || label, award]), ...state.custom.map(row => [row.key, row.title, ""])];
}

export function categoryChoices(state) {
  const defaultAwards = new Set(GOTY_CATEGORIES.map(([, , award]) => award).filter(Boolean));
  return categoryCatalog(state).filter(([key, , award]) => !key.startsWith("award-") || !defaultAwards.has(award));
}

export function activeCategories(state) {
  const catalog = new Map(categoryCatalog(state).map(row => [row[0], row]));
  return state.active.map(key => catalog.get(key)).filter(Boolean);
}

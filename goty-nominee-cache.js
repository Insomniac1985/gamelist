import { AWARD_NOMINEES, OFFICIAL_GOTY_CATEGORIES } from "./goty-data.js";

const ALIASES = { singleplayer:"award-narrative", multiplayer:"award-multiplayer", indie:"award-indie", soundtrack:"award-music" };

export function createGotyNomineeCache({ year, storage, fetcher = (...args) => fetch(...args), requestInterval = 300 }) {
  const cacheKey = `gamelist:goty-nominees:v1:${year}`;
  const read = () => {
    try { const data = JSON.parse((storage || globalThis.localStorage).getItem(cacheKey) || "{}"); return data && typeof data === "object" && !Array.isArray(data) ? data : {}; }
    catch { return {}; }
  };
  const entries = read(), pending = new Map();
  let nextStart = 0, preloadWork;
  const names = key => AWARD_NOMINEES[year]?.[key] || [];
  const canonical = key => ALIASES[key] && JSON.stringify(names(key)) === JSON.stringify(names(ALIASES[key])) ? ALIASES[key] : key;
  const signature = key => JSON.stringify([names(key), AWARD_NOMINEES[year]?.sources?.[key] || AWARD_NOMINEES[year]?.source || ""]);
  const allowed = new Set(OFFICIAL_GOTY_CATEGORIES.map(([key]) => canonical(key)));
  const persist = () => {
    try { (storage || globalThis.localStorage).setItem(cacheKey, JSON.stringify(Object.fromEntries(Object.entries({ ...read(), ...entries }).filter(([key]) => allowed.has(key))))); }
    catch { /* The in-memory cache still works when storage is unavailable. */ }
  };
  const retired = Object.keys(entries).filter(key => !allowed.has(key));
  for (const key of retired) delete entries[key];
  if (retired.length) persist();
  function get(category) {
    const key = canonical(category);
    if (!names(key).length) return Promise.resolve({ results:[], source:"", awardCategory:"" });
    const entry = entries[key];
    if (entry?.signature === signature(key) && Array.isArray(entry.data?.results) && (!entry.expiresAt || entry.expiresAt > Date.now())) return Promise.resolve(entry.data);
    if (pending.has(key)) return pending.get(key);
    const start = Math.max(Date.now(), nextStart);
    nextStart = start + requestInterval;
    const work = (async () => {
      const delay = start - Date.now();
      if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
      const response = await fetcher("/api/goty?" + new URLSearchParams({ year, category:key }), { signal:AbortSignal.timeout(12000) });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.results)) throw new Error(data.error || "Could not load nominee suggestions. Please try again.");
      entries[key] = { signature:signature(key), data, expiresAt:data.results.length ? 0 : Date.now() + 15 * 60 * 1000 };
      persist();
      return data;
    })().finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  }
  function preload() {
    if (preloadWork) return preloadWork;
    const queue = [...new Set(["fun", ...OFFICIAL_GOTY_CATEGORIES.map(([key]) => canonical(key))])];
    const worker = async () => {
      while (queue.length) {
        const key = queue.shift();
        try { await get(key); } catch { /* Failed categories can be retried when opened. */ }
      }
    };
    preloadWork = Promise.all(Array.from({ length:3 }, worker));
    return preloadWork;
  }
  return { get, preload };
}

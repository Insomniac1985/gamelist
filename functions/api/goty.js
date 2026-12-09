import { igdbCredentials } from "./igdb-account.js";
import { AWARD_NOMINEES, ALL_GOTY_CATEGORIES, OFFICIAL_GOTY_CATEGORIES, AWARD_CATEGORIES_ANY_RELEASE_YEAR } from "../../goty-data.js";

let tokenCache;
let tokenPending;

export async function onRequestGet({ request, env = {} }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") || "").trim();
  const year = url.searchParams.get("year") || String(new Date().getFullYear());
  const category = url.searchParams.get("category") || "fun";
  const definition = [...ALL_GOTY_CATEGORIES, ...OFFICIAL_GOTY_CATEGORIES].find(([key]) => key === category) || (category === "custom" ? ["custom", "", ""] : null);
  if (!/^\d{4}$/.test(year) || !definition || query.length > 100) {
    return json({ error: "Invalid year, category or search." }, 400);
  }
  const nominees = AWARD_NOMINEES[year]?.[category] || [];
  if (!query && !nominees.length) return json({ results: [], source: "", awardCategory: "" });
  if (query && query.length < 2) return json({ results: [] });
  const cache = globalThis.caches?.default;
  const cacheKey = new Request(url.origin + "/api/goty?" + new URLSearchParams({ year, category, q: query.toLowerCase(), v: "5" }));
  const cached = await cache?.match(cacheKey);
  if (cached) return cached;
  try {
    const credentials = await igdbCredentials(env);
    if (!credentials) return json({ error: "Game search is temporarily unavailable. The site owner needs to connect IGDB." }, 503);
    const token = await accessToken(credentials);
    const escape = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]/g, " ");
    const names = [...new Set(nominees.flatMap(nomineeNameVariants))];
    const nomineeFilter = names.map(name => `(name ~ "${escape(name)}" | alternative_names.name ~ "${escape(name)}")`).join(" | ");
    const body = `fields name,alternative_names.name,cover.image_id,first_release_date,url,genres.name,themes.name,involved_companies.company.name,involved_companies.developer,involved_companies.publisher; ${query
      ? `search "${escape(query)}"; where version_parent = null;`
      : `where version_parent = null & (${nomineeFilter});`} limit ${query ? 20 : 500};`;
    const response = await fetch("https://api.igdb.com/v4/games", {
      method: "POST", signal: AbortSignal.timeout(12000),
      headers: { "Client-ID": credentials.clientId, Authorization: `Bearer ${token}`, "Content-Type": "text/plain" }, body,
    });
    if (!response.ok) {
      if (response.status === 401) tokenCache = null;
      throw new Error("IGDB unavailable");
    }
    const games = await response.json();
    let results = games.map(game => ({
      id: `igdb:${game.id}`, title: game.name,
      cover: game.cover?.image_id ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg` : "",
      year: game.first_release_date ? new Date(game.first_release_date * 1000).getUTCFullYear() : "",
      url: game.url || "",
      developer: (game.involved_companies || []).filter(company => company.developer).map(company => company.company?.name).filter(Boolean).join(", "),
      publisher: (game.involved_companies || []).filter(company => company.publisher).map(company => company.company?.name).filter(Boolean).join(", "),
      genres: (game.genres || []).map(genre => genre.name).filter(Boolean),
      tags: (game.themes || []).map(theme => theme.name).filter(Boolean),
      metadataVersion: 1,
    }));
    // Release year is a tie-breaker, never a filter: older nominees stay eligible.
    const anyReleaseYear = AWARD_CATEGORIES_ANY_RELEASE_YEAR.includes(category);
    const rank = game => game.year ? (anyReleaseYear ? Number(game.year) : Math.abs(Number(game.year) - Number(year))) : Infinity;
    const originals = new Map(games.map(game => [`igdb:${game.id}`, game]));
    const nomineeOrder = game => {
      const record = originals.get(game.id);
      const names = [game.title, ...(record?.alternative_names || []).map(alias => alias.name)].map(nomineeNameKey);
      const index = nominees.findIndex(name => names.includes(nomineeNameKey(name)));
      return index < 0 ? Infinity : index;
    };
    const byName = new Map();
    for (const game of results) {
      const name = nomineeNameKey(game.title);
      const previous = byName.get(name);
      if (!previous || rank(game) < rank(previous) || (rank(game) === rank(previous) && !previous.cover && game.cover)) byName.set(name, game);
    }
    results = [...byName.values()];
    if (!query) results.sort((a, b) => nomineeOrder(a) - nomineeOrder(b));
    const result = json({ results, source: query ? "" : AWARD_NOMINEES[year]?.sources?.[category] || AWARD_NOMINEES[year]?.source || "", awardCategory: query ? "" : definition[2] });
    result.headers.set("Cache-Control", "public, max-age=3600, s-maxage=21600");
    await cache?.put(cacheKey, result.clone());
    return result;
  } catch {
    return json({ error: "Could not reach IGDB. Please try again.", results: [] }, 502);
  }
}

function nomineeNameKey(name) {
  return String(name || "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function nomineeNameVariants(name) {
  const straight = name.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  return [name, straight, straight.normalize("NFKD").replace(/\p{M}/gu, ""), straight.replace(/:/g, "")];
}

async function accessToken(credentials) {
  const key = credentials.clientId + ":" + credentials.clientSecret;
  if (tokenCache?.key === key && Date.now() < tokenCache.expires) return tokenCache.token;
  if (tokenPending?.key === key) return tokenPending.promise;
  const promise = (async () => {
    const response = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST", signal: AbortSignal.timeout(12000),
      body: new URLSearchParams({ client_id: credentials.clientId, client_secret: credentials.clientSecret, grant_type: "client_credentials" }),
    });
    const data = await response.json();
    if (!response.ok || !data.access_token) throw new Error("Token unavailable");
    tokenCache = { key, token: data.access_token, expires: Date.now() + Math.max(0, data.expires_in - 60) * 1000 };
    return data.access_token;
  })();
  tokenPending = { key, promise };
  try { return await promise; } finally { if (tokenPending?.promise === promise) tokenPending = null; }
}

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

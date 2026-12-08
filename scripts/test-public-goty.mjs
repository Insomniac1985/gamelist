import assert from "node:assert/strict";
import { onRequestGet } from "../functions/api/goty.js";
import worker from "../worker.js";

const originalFetch = globalThis.fetch;
const calls = [];
let fail = false;
globalThis.fetch = async (url, options) => {
  calls.push({ url: String(url), ...options });
  if (String(url).includes("oauth2/token")) return Response.json({ access_token: "test-token", expires_in: 3600 });
  if (fail) return new Response("Unavailable", { status: 503 });
  return Response.json([
    { id: 2, name: "Big Walk", first_release_date: 915148800 },
    { id: 1, name: "Big Walk", cover: { image_id: "test" }, first_release_date: 1767225600, url: "https://www.igdb.com/games/big-walk", genres: [{ name: "Adventure" }], themes: [{ name: "Fantasy" }], involved_companies: [{ company: { name: "Example Studio" }, developer: true }, { company: { name: "Example Publisher" }, publisher: true }] },
  ]);
};
const env = { IGDB_CLIENT_ID: "test", IGDB_CLIENT_SECRET: "secret" };
const get = (params, config = env) => onRequestGet({ request: new Request("https://example.com/api/goty?" + params), env: config });
try {
  assert.equal((await get("year=nope")).status, 400);
  assert.equal((await get("category=invalid")).status, 400);
  assert.equal((await get("q=" + "a".repeat(101))).status, 400);
  assert.equal((await get("q=game", {})).status, 503);
  assert.deepEqual((await (await get("year=2024&category=indie")).json()).results, []);
  assert.deepEqual((await (await get("year=2026&category=disappointment")).json()).results, []);
  assert.deepEqual((await (await get("year=2026&category=surprise")).json()).results, []);
  assert.deepEqual((await (await get("year=2026&category=custom")).json()).results, []);
  assert.equal(calls.length, 0, "Empty categories never request IGDB");
  const nominations = await (await get("year=2026&category=indie")).json();
  assert.equal(nominations.awardCategory, "Best Independent Game");
  assert.ok(nominations.source.startsWith("https://www.gematsu.com/"));
  assert.equal(nominations.results[0].cover, "https://images.igdb.com/igdb/image/upload/t_cover_big/test.jpg");
  assert.equal(nominations.results.length, 1, "A nominee appears once, with its matching-year release");
  assert.equal(nominations.results[0].developer, "Example Studio");
  assert.equal(nominations.results[0].publisher, "Example Publisher");
  assert.deepEqual(nominations.results[0].genres, ["Adventure"]);
  assert.deepEqual(nominations.results[0].tags, ["Fantasy"]);
  assert.match(calls.at(-1).body, /where name = \(/);
  assert.match(calls.at(-1).body, /Mina the Hollower/);
  await get("year=2026&category=fun");
  assert.match(calls.at(-1).body, /The Legend of Zelda: Ocarina of Time/);
  assert.match(calls.at(-1).body, /Grand Theft Auto VI/);
  const direction = await (await get("year=2026&category=award-direction")).json();
  assert.equal(direction.awardCategory, "Best Game Direction");
  assert.match(calls.at(-1).body, /CONTROL Resonant/);
  assert.equal((await get("year=2026&category=custom&q=Big%20Walk")).status, 200);
  const searched = await (await get("year=2026&q=Big%20Walk")).json();
  assert.equal(searched.results.length, 1);
  assert.equal(searched.results[0].year, 2026, "Manual searches also prefer the 2026 release for duplicate names");
  await get("q=" + encodeURIComponent('test"; limit 500; \\'));
  assert.ok(calls.at(-1).body.includes('search "test\\"; limit 500; \\\\";'));
  assert.equal(calls.filter(call => call.url.includes("oauth2/token")).length, 1, "Token reused across searches");
  fail = true;
  assert.equal((await get("q=failure")).status, 502);
  const assetRequests = [];
  const assets = { ASSETS: { fetch: request => { assetRequests.push(new URL(request.url).pathname); return new Response("asset"); } } };
  for (const route of ["/goty", "/goty/"]) {
    await worker.fetch(new Request("https://example.com" + route), assets, {});
    assert.equal(assetRequests.at(-1), route, "Cloudflare resolves extensionless HTML without a rewrite redirect loop");
  }
  assert.equal((await worker.fetch(new Request("https://example.com/api/goty?category=bad"), env, {})).status, 400);
  console.log("Public GOTY API: validation, nominee mapping, search escaping, credentials, token reuse, upstream failure and production routing passed.");
} finally { globalThis.fetch = originalFetch; }

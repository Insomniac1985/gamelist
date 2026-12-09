import assert from "node:assert/strict";
import { createGotyNomineeCache } from "../goty-nominee-cache.js";
import { OFFICIAL_GOTY_CATEGORIES } from "../goty-data.js";

const values = new Map();
const storage = { getItem:key => values.get(key) || null, setItem:(key, value) => values.set(key, value) };
const cacheKey = "gamelist:goty-nominees:v1:2026";
const calls = [];
let active = 0, maxActive = 0;
const fetcher = async url => {
  const category = new URL(url, "https://example.com").searchParams.get("category");
  calls.push(category); active++; maxActive = Math.max(maxActive, active);
  await new Promise(resolve => setTimeout(resolve, 2)); active--;
  return Response.json({ results:[{ id:`igdb:${category}`, title:category }], source:"fixture", awardCategory:category });
};
const create = options => createGotyNomineeCache({ year:"2026", storage, fetcher, requestInterval:0, ...options });
const cache = create();
const first = cache.get("singleplayer"), duplicate = cache.get("award-narrative");
assert.equal(first, duplicate, "Aliases share the same in-flight request");
assert.deepEqual(await first, await duplicate);
await cache.get("singleplayer"); assert.equal(calls.length, 1);
await create().get("award-narrative"); assert.equal(calls.length, 1, "A new page can reuse persistent data");
const preload = cache.preload();
assert.equal(preload, cache.preload(), "Repeated preload requests share one job");
await preload;
assert.equal(calls.length, 24); assert.equal(new Set(calls).size, 24);
assert.ok(maxActive <= 3, "Preloading keeps network concurrency bounded");
for (const [key] of OFFICIAL_GOTY_CATEGORIES) await cache.get(key);
for (const key of ["singleplayer", "multiplayer", "soundtrack", "indie"]) await cache.get(key);
assert.equal(calls.length, 24, "All categories and their aliases reuse cached results");
await create().preload(); assert.equal(calls.length, 24, "Returning to the page needs no nominee requests");

const outdated = JSON.parse(values.get(cacheKey)); outdated["award-art"].signature = "old nominee list";
values.set(cacheKey, JSON.stringify(outdated)); await create().preload();
assert.equal(calls.length, 25); assert.equal(calls.at(-1), "award-art", "Only a changed nominee list is refreshed");
assert.deepEqual((await create({ year:"2027" }).get("fun")).results, [], "Cached nominees never leak into another year");
assert.equal(calls.length, 25);

let failures = 0;
const failingStorage = { getItem:() => null, setItem:() => {} };
const retry = create({ storage:failingStorage, fetcher:async () => ++failures === 1 ? Response.json({ error:"Temporary failure" }, { status:503 }) : Response.json({ results:[{ id:"recovered", title:"Recovered" }] }) });
await assert.rejects(retry.get("fun"), /Temporary failure/);
assert.equal((await retry.get("fun")).results[0].id, "recovered");
await retry.get("fun"); assert.equal(failures, 2, "Failures are retried instead of poisoning the cache");

let blockedCalls = 0;
const blocked = create({ storage:{ getItem:() => { throw new Error("Blocked"); }, setItem:() => { throw new Error("Blocked"); } }, fetcher:async () => { blockedCalls++; return Response.json({ results:[{ id:"memory", title:"Memory" }] }); } });
await blocked.get("fun"); await blocked.get("fun"); assert.equal(blockedCalls, 1, "Memory caching still works without local storage");

let emptyCalls = 0;
const emptyValues = new Map();
const emptyStorage = { getItem:key => emptyValues.get(key) || null, setItem:(key, value) => emptyValues.set(key, value) };
const emptyOptions = { storage:emptyStorage, fetcher:async () => { emptyCalls++; return Response.json({ results:[] }); } };
await create(emptyOptions).get("fun"); await create(emptyOptions).get("fun"); assert.equal(emptyCalls, 1, "Empty lists are briefly cached too");
const emptyEntry = JSON.parse(emptyValues.get(cacheKey)); emptyEntry.fun.expiresAt = Date.now() - 1;
emptyValues.set(cacheKey, JSON.stringify(emptyEntry)); await create(emptyOptions).get("fun");
assert.equal(emptyCalls, 2, "Empty lists can recover when games become available");
console.log("GOTY nominee cache: 24-list preload, persistent reuse, alias/in-flight deduplication, bounded concurrency, list invalidation, year isolation, failure retry, empty-list expiry and storage fallback passed.");

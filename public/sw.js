// 화면 파일을 미리 저장해 인터넷 없이도 연다.
// 여행 내용은 IndexedDB(lib/offline.ts)가 맡고, /api 와 인증 요청은 여기서 건드리지 않는다.
const CACHE = "tabi-embroidered-v2-" + (new URL(self.location.href).searchParams.get("v") || "dev");
const PAGES = [
  "/", "/itinerary", "/expenses", "/translate", "/more", "/stamps", "/checklist",
  "/shopping", "/journal", "/map", "/assistant", "/family", "/import", "/account",
];
const ART = [
  "linen-navy.webp", "btn-red.webp", "btn-navy.webp", "btn-cream.webp", "btn-teal.webp",
  "stamp-ring.webp", "pill-cream.webp", "pill-navy.webp", "box-empty.webp", "box-done.webp",
  "patch-record.webp", "patch-tower.webp", "patch-coffee.webp", "patch-station.webp", "cover-emblem.webp",
  "tab-red.webp", "tab-gold.webp", "tab-teal.webp", "tab-navy.webp",
  "paper-waves.svg", "paper-rosette.svg",
  ..."today plan receipt translate more stamp check bag journal map chat people import user camera photo video mic pin pencil train walk close done plane".split(" ").map((name) => `icon-${name}.webp`),
  "item-suitcase.webp", "item-receipt.webp", "item-shopping.webp",
].map((f) => "/embroidery/" + f);
const LARGE = ["/embroidery/dahaengche.woff2", "/icons/app-192.png", "/icons/app-180.png", "/icons/app-512.png", "/manifest.webmanifest"];
const PAGE_TIMEOUT_MS = 4000;

async function savePage(cache, path) {
  const res = await fetch(path, { cache: "reload" });
  if (!res.ok || res.redirected) throw new Error("저장 실패: " + path);
  const html = await res.clone().text();
  await cache.put(path, res);
  return html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css)/g) || [];
}

async function saveArt(cache, path) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS);
  try {
    const response = await fetch(path, { cache: "reload", signal: controller.signal });
    if (response.ok) await cache.put(path, response);
  } catch {
    // Missing artwork or a slow connection must not hold up offline pages.
  } finally {
    clearTimeout(timeout);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const assets = (await Promise.all(PAGES.map((p) => savePage(cache, p)))).flat();
    await cache.addAll([...new Set(assets)]);
    // Artwork arrives independently. A missing picture must not prevent offline pages.
    await Promise.all(ART.map((path) => saveArt(cache, path)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("tabi-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

// 큰 손글씨 글꼴과 장소 사진은 첫 화면과 설치를 막지 않도록 나중에 저장한다
self.addEventListener("message", (event) => {
  const files = Array.isArray(event.data) ? event.data : [];
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of [...LARGE, ...files]) if (!(await cache.match(url))) await cache.add(url).catch(() => {});
  })());
});

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

// 지도 설명 파일은 온라인이면 최신, 끊기면 저장한 것
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(request, { ignoreVary: true });
    if (hit) return hit;
    throw e;
  }
}

// 온라인이면 늘 최신 화면. 끊겼거나 너무 느리면 저장한 화면
async function page(request, path) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(path, { ignoreVary: true });
  if (!saved) return fetch(request);
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved.clone()), PAGE_TIMEOUT_MS));
  return Promise.race([fetch(request).catch(() => saved.clone()), slow]);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET") return;
  // 일정에 붙인 장소 사진만 저장한다. 영수증이나 일기 사진은 건드리지 않는다
  if (/\/storage\/v1\/object\/public\/photos\/[^/]+\/places\//.test(url.pathname)) return event.respondWith(cacheFirst(request));
  // 한 번 본 동선 지도는 지하철처럼 연결이 끊긴 곳에서도 보인다
  if (url.hostname === "tiles.openfreemap.org")
    return event.respondWith(/^\/(styles\/|planet$)/.test(url.pathname) ? networkFirst(request) : cacheFirst(request));
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (request.mode === "navigate") event.respondWith(page(request, url.pathname));
  else if (/^\/(_next\/static|embroidery|icons)\//.test(url.pathname)) event.respondWith(cacheFirst(request));
});

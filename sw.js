// 楊梅高中歷年新聞剪輯 3D 數位典藏館 - PWA Service Worker (支援 GitHub Pages 子路徑與離線 3D 瀏覽)
const CACHE_VERSION = "ymhs-3d-news-v1.2.0";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const PRECACHE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/style.css",
  "./js/main.js",
  "./js/cabinet-papers.js",
  "./js/scene-world.js",
  "./js/textures.js",
  "./js/sound.js",
  "./data/archive-data.js",
  "./data/archive-data.json",
  "./校徽.jpg",
  "./icons/favicon-32.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-icon-512.png"
];

// 安裝階段：預先快取核心 3D 模組、校徽與新聞資料庫
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

// 啟動階段：清除舊版快取並立即接管頁面
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== RUNTIME_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 支援前端主動通知更新
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

// 攔截請求：區分 API、動態新聞資料庫、CDN 3D 函式庫與靜態資源
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // 1. 本地雲端同步 API 或 Google Drive PDF iframe 預覽：直接走網路不快取
  if (
    url.pathname.includes("/api/sync") ||
    url.hostname.includes("drive.google.com") ||
    url.hostname.includes("docs.google.com")
  ) {
    return;
  }

  // 2. 新聞資料庫 (archive-data.js / archive-data.json)：網路優先 (Network-First)，確保每次上線優先取得最新年份與剪報，離線則退回快取
  if (
    url.pathname.endsWith("archive-data.js") ||
    url.pathname.endsWith("archive-data.json")
  ) {
    event.respondWith(
      fetch(req)
        .then((networkResp) => {
          if (networkResp && networkResp.ok) {
            const copy = networkResp.clone();
            caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
          }
          return networkResp;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }))
    );
    return;
  }

  // 3. CDN 函式庫 (Three.js / GSAP / Tone.js)：快取優先 + 背景更新 (Stale-While-Revalidate)
  if (url.hostname.includes("cdn.jsdelivr.net")) {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const networkFetch = fetch(req)
            .then((resp) => {
              if (resp && resp.ok) {
                cache.put(req, resp.clone());
              }
              return resp;
            })
            .catch(() => cached);
          return cached || networkFetch;
        })
      )
    );
    return;
  }

  // 4. 同源靜態資產與 HTML 頁面導航：Stale-While-Revalidate，離線退回 index.html
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        const networkFetch = fetch(req)
          .then((resp) => {
            if (resp && resp.ok) {
              const copy = resp.clone();
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy));
            }
            return resp;
          })
          .catch(() => {
            if (req.mode === "navigate") {
              return caches.match("./index.html");
            }
            return cached;
          });
        return cached || networkFetch;
      })
    );
  }
});

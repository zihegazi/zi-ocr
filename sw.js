// Created: 2026-12-05 22:01 (Suez Egypt) [ Zi HegaZi ]

// Zi Scan Text service worker — bump VERSION whenever you change any file so phones pick up the update.
// This worker only ever touches caches whose name starts with "zi-scan-text-". Other apps' caches are never deleted.
const PREFIX = "zi-scan-text-";
const VERSION = PREFIX + "v26.12.5.2";

// Small app shell: network first (so edits show up), cache as offline fallback.
const SHELL = [
  "./", "index.html", "manifest.webmanifest",
  "icon-192.png", "icon-512.png", "icon-maskable-512.png"
];
// Heavy OCR engine + language data: cache first (they never change between versions).
const ENGINE = [
  "tesseract.min.js", "worker.min.js",
  "tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js",
  "ara.traineddata.gz", "eng.traineddata.gz"
];

self.addEventListener("install", e => {
  // Each file is cached on its own: one missing file must not make the whole install fail
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all([...SHELL, ...ENGINE].map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k.startsWith(PREFIX) && k !== VERSION)
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // everything else goes straight to the network

  const file = url.pathname.split("/").pop();
  const isEngine = ENGINE.includes(file);

  if (isEngine) {
    // Cache first
    e.respondWith(
      caches.open(VERSION).then(cache =>
        cache.match(req, { ignoreSearch: true }).then(hit =>
          hit || fetch(req).then(res => {
            if (res.ok) cache.put(req, res.clone()).catch(() => {});
            return res;
          })
        )
      )
    );
    return;
  }

  // App shell: network first, fall back to this app's cache when offline.
  e.respondWith(
    caches.open(VERSION).then(cache =>
      fetch(req).then(res => {
        if (res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      }).catch(() =>
        cache.match(req, { ignoreSearch: true })
          .then(r => r || cache.match("index.html"))
      )
    )
  );
});

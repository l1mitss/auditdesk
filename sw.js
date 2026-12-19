const version = "auditdesk-v7";
const files = [
  "index.html",
  "checks.js?v=7",
  "app.js?v=7",
  "icons.js",
  "style.css?v=7",
  "mark.svg",
  "400Regular.woff",
  "700Bold.woff",
  "manifest.webmanifest",
  "icon192.png",
  "icon512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(files.map((file) => new Request(file, { cache: "reload" }))),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("auditdesk-") && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !u.href.startsWith(self.registration.scope))
    return;
  e.respondWith(
    caches
      .open(version)
      .then(
        async (c) =>
          (await c.match(
            e.request.mode === "navigate" ? "index.html" : e.request,
            { ignoreSearch: true },
          )) || fetch(e.request),
      ),
  );
});

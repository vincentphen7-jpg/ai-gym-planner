// Offline-first service worker: precache the whole app shell, serve cache-first.
const VERSION = 'gym-v1.5.0';
// Pictures have their own cache, so an app update does not download them again. Rename it when pictures change.
const MEDIA = 'gym-media-1';
const ASSETS = [
  "./",
  "css/app.css",
  "fonts/plus-jakarta-sans.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon.svg",
  "index.html",
  "js/app.js",
  "js/data/exercises.js",
  "js/data/media.js",
  "js/engine/answers.js",
  "js/engine/injury.js",
  "js/engine/calories.js",
  "js/engine/coach.js",
  "js/engine/generator.js",
  "js/engine/limits.js",
  "js/data/programme.js",
  "js/engine/plates.js",
  "js/engine/programme.js",
  "js/engine/progression.js",
  "js/engine/recovery.js",
  "js/engine/review.js",
  "js/engine/util.js",
  "js/engine/volume.js",
  "js/engine/weekly.js",
  "js/i18n.js",
  "js/integrations/wearables.js",
  "js/store.js",
  "js/ui/active.js",
  "js/ui/bodymap.js",
  "js/ui/charts.js",
  "js/ui/coach.js",
  "js/ui/common.js",
  "js/ui/demo.js",
  "js/ui/home.js",
  "js/ui/library.js",
  "js/ui/plates.js",
  "js/ui/profile.js",
  "js/ui/progress.js",
  "js/ui/review.js",
  "js/ui/summary.js",
  "js/ui/workout.js",
  "js/workflow.js",
  "manifest.webmanifest",
  "media/thumbs.webp",
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(/\/media\/.*\.svg$/.test(new URL(req.url).pathname) ? MEDIA : VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
// The page sends the picture list; fetch the missing ones a few at a time. A failed one is retried on the next visit.
self.addEventListener('message', e => {
  if (!Array.isArray(e.data?.media)) return;
  e.waitUntil(caches.open(MEDIA).then(async c => {
    const have = new Set((await c.keys()).map(r => r.url));
    const todo = e.data.media.map(u => new URL(u, self.registration.scope).href).filter(u => !have.has(u));
    while (todo.length) await Promise.all(todo.splice(0, 6).map(u => c.add(u).catch(() => {})));
  }));
});

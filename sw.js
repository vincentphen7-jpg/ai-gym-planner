// Offline-first service worker: the whole app is stored at install and always served from one version.
const VERSION = 'gym-v1.10.1'; // same number as js/version.js
// Pictures have their own cache, so an app update does not download them again. Rename it when pictures change.
const MEDIA = 'gym-media-1';
// Caches of this app only. Other apps on the same address (GitHub Pages shares it between repositories) are left alone.
const OURS = /^gym-(v\d+\.\d+\.\d+|media-\d+)$/;
const ASSETS = [
  "./",
  "css/app.css",
  "fonts/figtree.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon.svg",
  "index.html",
  "js/app.js",
  "js/data/exercises.js",
  "js/data/exercises-id.js",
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
  "js/engine/adjust.js",
  "js/engine/time.js",
  "js/engine/validate.js",
  "js/engine/work.js",
  "js/idb.js",
  "js/version.js",
  "js/ui/start.js",
  "js/first-paint.js",
  "js/boot-check.js",
  "js/engine/trend.js",
  "js/ui/exhistory.js",
  "js/ui/keyboard.js",
  "js/ui/notify.js",
  "js/ui/report.js",
  "js/ui/welcome.js",
  "js/ui/recovery.js",
  "js/ui/exercise.js",
  "js/workflow.js",
  "manifest.webmanifest",
  "media/thumbs.webp",
];
// All files or none: when one fails to download, this version is not installed and the old one keeps working.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })));
    // A new version waits until the person taps Update (see js/app.js). Versions before 1.6 cannot ask for that, so they are replaced as they expect.
    if ((await caches.keys()).some(k => /^gym-v1\.[0-5]\./.test(k))) await self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (OURS.test(k) && k !== VERSION && k !== MEDIA) await caches.delete(k);
    await self.clients.claim();
  })());
});
const isPicture = url => /\/media\/[^/]*\.svg$/.test(url.pathname);
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const pic = isPicture(url), cache = await caches.open(pic ? MEDIA : VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (pic && res.ok) e.waitUntil(cache.put(req, res.clone()).catch(() => {})); // app files are only stored at install, so versions never mix
      return res;
    } catch { return (req.mode === 'navigate' && await cache.match('./index.html')) || Response.error(); }
  })());
});
// A tap on "Rest is over" brings the app back.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./#active')));
});
self.addEventListener('message', e => {
  if (e.data === 'update') { e.waitUntil(self.skipWaiting()); return; }
  // The page sends the picture list; fetch the missing ones a few at a time. A failed one is retried on the next visit.
  if (!Array.isArray(e.data?.media)) return;
  e.waitUntil(caches.open(MEDIA).then(async c => {
    const have = new Set((await c.keys()).map(r => r.url));
    const todo = e.data.media.map(u => new URL(u, self.registration.scope).href).filter(u => u.startsWith(self.registration.scope) && !have.has(u));
    while (todo.length) await Promise.all(todo.splice(0, 6).map(u => c.add(u).catch(() => {})));
  }));
});

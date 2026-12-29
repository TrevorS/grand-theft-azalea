// Keeps the game on the phone once it has been played. Code always comes fresh when there is a connection, because the
// files only work together. Maps, pictures and models come from the phone, and are thrown away when DATA changes.
const DATA = 'azalea-data-2ce225a485',
  CODE = 'azalea-code',
  BIG = /\/(data|img|m|cast|in|title|icons|planes)\//;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((k) => Promise.all(k.filter((n) => n.startsWith('azalea-') && n !== DATA && n !== CODE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  ),
);
const keep = async (name, q, r) => {
  if (r.ok && r.status === 200) {
    const c = r.clone();
    caches
      .open(name)
      .then((k) => k.put(q, c))
      .catch(() => {});
  }
  return r;
};
self.addEventListener('fetch', (e) => {
  const q = e.request,
    u = new URL(q.url);
  if (q.method !== 'GET' || q.headers.has('range')) return;
  const mine = u.origin === location.origin && u.href.startsWith(self.registration.scope),
    three = u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('/three@');
  if (!mine && !three) return;
  if (three || BIG.test(u.pathname))
    e.respondWith(caches.match(q).then((r) => r || fetch(q).then((r) => keep(three ? CODE : DATA, q, r))));
  else
    e.respondWith(
      fetch(q, { cache: 'no-cache' })
        .then((r) => keep(CODE, q, r))
        .catch(() => caches.match(q, { ignoreSearch: true }).then((r) => r || Response.error())),
    );
});

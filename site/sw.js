/* Lets Goxira open without a connection. The page itself is fetched fresh when online; the large engine files
   come from the saved copy. Change V when anything in engine/ changes. */
const V = 'goxira-engine-1', SHELL = 'goxira-shell', FILES = ['./', 'theme.js', 'tokens.css', 'components.css', 'fonts/fonts.css', 'app.js', 'go.js', 'full.js', 'coach.js', 'problems.json', 'fonts/ibm-plex-mono-latin-400-normal.woff2', 'fonts/ibm-plex-mono-latin-500-normal.woff2', 'fonts/ibm-plex-sans-latin-400-normal.woff2', 'fonts/ibm-plex-sans-latin-500-normal.woff2', 'fonts/ibm-plex-sans-latin-600-normal.woff2', 'fonts/newsreader-latin-opsz-italic.woff2', 'fonts/newsreader-latin-opsz-normal.woff2', 'assets/brand/hanko-seal.svg', 'assets/sprites/goxira-meditating-24.svg', 'assets/brand/favicon.svg'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== V && n !== SHELL).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const engine = u.pathname.includes('/engine/');
  e.respondWith((async () => {
    const c = await caches.open(engine ? V : SHELL), hit = () => c.match(e.request, { ignoreSearch: true });
    if (engine) { const h = await hit(); if (h) return h; }
    try { const r = await fetch(e.request); if (r.ok && r.status === 200 && !r.redirected) c.put(e.request, r.clone()); return r; } catch (err) { const h = await hit(); if (h) return h; throw err; }
  })());
});

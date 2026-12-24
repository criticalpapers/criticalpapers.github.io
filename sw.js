// Leitura Científica — service worker
// Páginas e edições: busca a versão nova na rede e usa a cópia guardada sem internet.
// Ícones e fontes: usa a cópia guardada.
const CACHE = 'leitura-cientifica-v5';
const BASE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png', './favicon.png', './edicoes/index.json', './config.json', './comentarios/index.json', './conta.js', './auth-config.json'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(BASE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('leitura-cientifica') && k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});

function redePrimeiro(req, chave) {
  return fetch(req, { cache: 'no-store' }).then(r => {
    if (r && r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(chave || req, c)); }
    return r;
  }).catch(() => caches.match(chave || req).then(h => h || (req.mode === 'navigate' ? caches.match('./index.html') : new Response('', {status: 503}))));
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    const base = new URL(self.registration.scope);
    if (url.pathname === base.pathname || url.pathname === base.pathname + 'index.html') e.respondWith(redePrimeiro(req, './index.html'));
    return;
  }
  if (url.origin === location.origin && (url.pathname.endsWith('.json') || url.pathname.endsWith('/conta.js'))) { e.respondWith(redePrimeiro(req)); return; }
  const fonte = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (url.origin === location.origin || fonte) {
    e.respondWith(caches.match(req).then(h => h || fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); }
      return r;
    })));
  }
});

// Notificações: chegam pelo GitHub Actions (Web Push) quando sai uma edição nova.
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  const base = self.registration.scope;
  e.waitUntil(self.registration.showNotification(d.title || 'Critical Papers', {
    body: d.body || 'Tem artigo novo para ler.',
    icon: base + 'icon-192.png',
    badge: base + 'favicon.png',
    tag: d.tag || 'edicao',
    renotify: true,
    data: { url: d.url || base }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  let alvo = self.registration.scope;
  try { const u = new URL(e.notification.data?.url || './', self.registration.scope); if (u.href.startsWith(self.registration.scope)) alvo = u.href; } catch {}
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cl => {
    for (const c of cl) { if (c.url.startsWith(self.registration.scope)) { c.focus(); try { c.navigate(alvo); } catch (err) {} return; } }
    return self.clients.openWindow(alvo);
  }));
});


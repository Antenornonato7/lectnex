/* Lectnex PRO · service worker (escopo /pro/).
   Segurança: guarda SÓ arquivos do aplicativo (HTML de abertura, CSS, JS e ícones, sem nenhum dado).
   Nunca guarda respostas do Supabase (outro domínio, passa direto), arquivos de dados (/data/) nem cotações:
   sem internet, o terminal mostra a página "sem conexão" em vez de números antigos.
   Atualização controlada: a versão nova espera; a página oferece "Atualizar" e só então ela assume. */
const VERSAO = 'lx-pro-20261223abre';
const BASE = ['offline.html', 'offline.js', 'pro.css?v=20261222ad', 'icons/icon-192.png?v=20261223d', 'icons/icon-512.png?v=20261223d', 'icons/icon-180.png?v=20261223d', 'manifest.webmanifest', 'abertura.js?v=20261223a', 'img/abertura.webp', 'img/abertura-marca.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(BASE)).catch(() => { })); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lx-pro-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'ATUALIZAR') self.skipWaiting(); });

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin || !url.pathname.startsWith('/pro/')) return;   // Supabase, Yahoo, /data/: direto da rede, sem cache
    if (req.mode === 'navigate') {
        // página: sempre da rede (a mais nova); sem internet, a página de indisponibilidade
        e.respondWith(fetch(req).catch(() => caches.match('offline.html')));
        return;
    }
    if (/\.(css|js|png|svg|webmanifest)$/.test(url.pathname) && url.pathname !== '/pro/config.js' && url.pathname !== '/pro/sw.js') {
        // arquivos do app com ?v= de versão: cache primeiro (abre rápido em rede lenta)
        e.respondWith(caches.open(VERSAO).then(async c => {
            const hit = await c.match(req); if (hit) return hit;
            const res = await fetch(req); if (res.ok && url.search) c.put(req, res.clone()); return res;
        }));
    }
});

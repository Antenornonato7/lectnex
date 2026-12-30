/* Lectnex — service worker: abre rápido e funciona com internet ruim.
   Páginas e dados: rede primeiro (sempre o mais novo), cache se a rede falhar ou, nas páginas, se ela passar de ESPERA ms.
   "Rede" aqui é perguntar ao servidor de verdade: o GitHub Pages manda guardar tudo por 10 minutos, e sem o 'no-cache' o
   navegador devolvia a página antiga logo depois de uma publicação. Sem mudança, o servidor só responde "igual" (304, sem corpo).
   CSS/JS/ícones/imagens locais: cache primeiro, atualizando por trás (os arquivos têm ?v= de versão).
   Outros domínios (TradingView, APIs) passam direto, sem cache.
   v4 (30/12/2026): saem do aparelho as cópias da Academia e do Simulador de pregão.
   v5 (30/12/2026): página nova aparece no primeiro clique depois de publicada (tests/pagina_nova.cjs). */
const CACHE = 'lectnex-v5';
const ESPERA = 4000;   // página: quanto esperar a rede antes de abrir a cópia do aparelho, se houver
const PAGINAS = ['./', 'index.html', 'macro.html', 'futuros.html', 'acoes.html', 'ferramentas.html', 'risco-diario.html', 'hoje.html', 'sobre.html', 'glossario.html', 'data/dias/indice.json'];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGINAS.map(u => new Request(u, { cache: 'no-cache' })))).catch(() => { }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function guardar(req, res) {
    if (!res || !res.ok || res.type === 'opaque') return;
    const c = await caches.open(CACHE), url = new URL(req.url);
    if (url.search) { // remove versões antigas do mesmo arquivo (?v=…)
        for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); }
    }
    await c.put(req, res);
}
// confere com o servidor em vez de aceitar a cópia de até 10 minutos; quem já pede sem cache (no-store) continua como pediu
function conferir(req) {
    if (req.cache !== 'default' && req.mode !== 'navigate') return fetch(req);
    let r = req; try { r = new Request(req, { cache: 'no-cache' }); } catch (_) { }
    return fetch(r);
}
async function redePrimeiro(req, chave, ev) {
    const copia = () => caches.match(chave, { ignoreSearch: true });
    const rede = conferir(req).then(res => { ev.waitUntil(guardar(chave, res.clone()).catch(() => { })); return res; });
    try {
        if (req.mode !== 'navigate') return await rede;
        let t; const demorou = new Promise(r => { t = setTimeout(r, ESPERA); });
        const res = await Promise.race([rede, demorou]); clearTimeout(t);
        if (res) return res;
        ev.waitUntil(rede.catch(() => { }));
        return (await copia()) || await rede;
    } catch (_) {
        const hit = await copia();
        if (hit) return hit;
        if (req.mode === 'navigate') return (await caches.match('index.html')) || Response.error();
        return Response.error();
    }
}
async function cachePrimeiro(req, ev) {
    const hit = await caches.match(req);
    const rede = fetch(req).then(res => { guardar(req, res.clone()); return res; }).catch(() => null);
    if (hit) { ev.waitUntil(rede); return hit; }
    // sem internet e sem esta versão guardada: a outra versão do mesmo arquivo é melhor que a página sem ele
    return (await rede) || (await caches.match(req, { ignoreSearch: true })) || Response.error();
}

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;
    if (url.pathname.startsWith('/pro/') || url.pathname === '/pro') return;  // área privada: nunca guardada no cache do aparelho
    if (req.mode === 'navigate' || url.pathname.endsWith('.html')) {
        e.respondWith(redePrimeiro(req, new Request(url.origin + url.pathname), e));
    } else if (url.pathname.includes('/data/') || url.pathname.endsWith('.json') || url.pathname.endsWith('.webmanifest')) {
        e.respondWith(redePrimeiro(req, new Request(url.origin + url.pathname), e)); // ?t= anticache vira uma entrada só
    } else if (/\.(css|js|woff2?|png|jpg|svg|webp)$/.test(url.pathname)) {
        e.respondWith(cachePrimeiro(req, e));
    }
});

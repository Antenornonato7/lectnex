/* Lectnex PRO · service worker (escopo /pro/).
   Segurança: guarda SÓ arquivos do aplicativo (HTML de abertura, CSS, JS, fontes e ícones, sem nenhum dado).
   Nunca guarda respostas do Supabase (outro domínio, passa direto), arquivos de dados (/data/) nem cotações:
   com sinal fraco o terminal abre do aparelho SEM números, e eles só aparecem quando chegam da rede.
   Abertura: a página espera a rede por até ESPERA ms. Passou disso (ou sem internet), abre a cópia guardada.
   A cópia é sempre um pacote completo: a página só é guardada depois que todos os arquivos que ela cita (?v=) já estão
   no aparelho. A lista sai da própria página (index.html), então não há lista de versões para manter aqui.
   Atualização controlada: a versão nova espera; a página oferece "Atualizar" e só então ela assume. */
const VERSAO = 'lx-pro-20270101barras';
const ESPERA = 1000;        // página: quanto esperar a rede antes de abrir a cópia do aparelho
const ESPERA_NOVA = 2500;   // versão nova chegou a tempo: quanto esperar pelos arquivos dela antes de abrir a guardada
const FIXOS = ['offline.html', 'offline.js', 'icons/icon-192.png?v=20270101c', 'icons/icon-512.png?v=20270101c', 'icons/icon-180.png?v=20270101c', 'manifest.webmanifest', 'img/abertura.webp', 'img/abertura-marca.png',
    '/assets/fonts/inter-latin-wght-normal.woff2', '/assets/fonts/jetbrains-mono-latin-wght-normal.woff2', '/assets/fonts/sora-latin-wght-normal.woff2', '/assets/fonts/space-grotesk-latin-wght-normal.woff2'];

const ehPagina = p => p === '/pro/' || p === '/pro/index.html';
const pausa = ms => new Promise(r => setTimeout(r, ms));
// arquivos do app citados na página, com ?v= (um ?v= nunca muda de conteúdo)
const citados = html => [...new Set([...html.matchAll(/(?:src|href)="(?!https?:|\/\/)([^"]+\.(?:css|js)\?v=[^"]+)"/g)].map(m => m[1]))];

// guarda a página e tudo o que ela cita. Devolve 'igual' (já era a guardada), 'guardada' ou lança erro (nada muda no aparelho)
async function guardarPagina(html) {
    if (!/id="app"/.test(html)) throw new Error('não é a página do PRO');
    const c = await caches.open(VERSAO), velha = await c.match('./');
    if (velha && await velha.text() === html) return 'igual';
    const lista = citados(html);
    await Promise.all(lista.map(async u => { if (await c.match(u)) return; const r = await fetch(u); if (!r.ok) throw new Error(u); await c.put(u, r); }));
    await c.put('./', new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    // versões antigas dos mesmos arquivos saem do aparelho
    const novas = new Set(lista.map(u => new URL(u, location).href)), nomes = new Set(lista.map(u => new URL(u, location).pathname));
    for (const k of await c.keys()) if (nomes.has(new URL(k.url).pathname) && !novas.has(k.url)) await c.delete(k);
    return 'guardada';
}

self.addEventListener('install', e => {
    e.waitUntil((async () => {
        const c = await caches.open(VERSAO), r = await fetch('./', { cache: 'no-cache' });
        if (!r.ok) throw new Error('página ' + r.status);
        await Promise.all([c.addAll(FIXOS), r.text().then(guardarPagina)]);   // sem o pacote completo, a versão não instala (o navegador tenta de novo depois)
    })());
});
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lx-pro-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'ATUALIZAR') self.skipWaiting(); });

async function abrirPagina(rede, pacote) {
    const c = await caches.open(VERSAO), salva = await c.match('./');
    if (!salva) return rede.catch(() => c.match('offline.html'));
    const r = await Promise.race([rede.catch(() => null), pausa(ESPERA)]);
    if (!r || !r.ok) return salva;                                             // sinal fraco, sem internet ou erro do servidor
    // a rede respondeu: página igual à guardada, ou versão nova já completa no aparelho → abre; versão nova pela metade → fica a guardada
    const p = await Promise.race([pacote.catch(() => null), pausa(ESPERA_NOVA)]);
    return p ? r : salva;
}

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;                                // Supabase, Yahoo: direto da rede, sem cache
    if (req.mode === 'navigate') {
        if (!url.pathname.startsWith('/pro/')) return;
        if (!ehPagina(url.pathname)) { e.respondWith(fetch(req).catch(() => caches.match('offline.html'))); return; }
        const rede = fetch(req);
        const pacote = rede.then(r => { if (!r.ok) throw new Error('página ' + r.status); return r.clone().text(); }).then(guardarPagina);
        const resp = abrirPagina(rede, pacote);
        e.respondWith(resp);
        // abriu a guardada e a versão nova terminou de baixar depois: a página oferece "Atualizar"
        e.waitUntil(Promise.all([pacote, resp, rede]).then(async ([p, dada, r]) => { if (p === 'guardada' && dada !== r) for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage('PAGINA_NOVA'); }).catch(() => { }));
        return;
    }
    const doApp = url.pathname.startsWith('/pro/') && /\.(css|js|png|webp|svg|webmanifest)$/.test(url.pathname) && url.pathname !== '/pro/sw.js' && !url.pathname.startsWith('/pro/fit/') && !url.pathname.startsWith('/pro/business/') && (url.pathname !== '/pro/config.js' || url.search);
    if (doApp || url.pathname.startsWith('/assets/fonts/')) {
        // arquivos do app com ?v= de versão (e fontes): cache primeiro (abre rápido em rede lenta)
        e.respondWith(caches.open(VERSAO).then(async c => {
            const hit = await c.match(req); if (hit) return hit;
            const res = await fetch(req); if (res.ok && url.search) c.put(req, res.clone()); return res;
        }));
    }
});

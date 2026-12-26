/* Lectnex Fit · service worker (escopo /pro/fit/).
   Guarda só os arquivos do app (HTML, CSS, JS, fontes, ícones) para abrir na academia mesmo sem sinal.
   Os treinos ficam no próprio aparelho; nenhuma resposta do Supabase é guardada aqui.
   Atualização controlada: a versão nova espera, o app mostra "Atualizar" e só então ela assume. */
const VERSAO = 'lx-fit-20261226a';
const APP = ['./', 'fit.css?v=20261226a', 'fit.js?v=20261226a', 'anim.js?v=20261220a', 'imgs.js?v=20261226a', 'manifest.webmanifest', '../abertura.js?v=20261223a', 'img/abertura.webp', 'img/abertura-marca.png', 'img/vazio-progresso-240.webp', 'img/vazio-progresso-480.webp',
    'icons/icon-180.png?v=20261223d', 'icons/icon-192.png?v=20261223d', 'icons/icon-512.png?v=20261223d', 'icons/maskable-512.png?v=20261223d',
    'fonts/anton-400.woff2', 'fonts/barlow-400.woff2', 'fonts/barlow-500.woff2', 'fonts/barlow-600.woff2', 'fonts/barlow-700.woff2',
    '../config.js?v=20261202a', '../vendor/supabase.js?v=2.45.4'];

// ilustrações dos exercícios: guardadas junto, sem travar a instalação se alguma falhar
importScripts('imgs.js?v=20261226a');
// a animação em duas poses (~3 MB) substitui as antigas onde existe; as antigas ficam só para exercício sem animação
const A2 = new Set(self.LXFIT_A2 || []);
const IMGS = (self.LXFIT_IMGS || []).filter(id => !A2.has(id)).map(id => 'img/' + id + '.webp?v=20261221a')
    .concat([...A2].flatMap(id => [1, 2].map(k => 'img/a/' + id + '-' + k + '.webp?v=20261223b')))
    .concat(['peito','costas','ombros','biceps','triceps','quadriceps','posterior','gluteos','panturrilha','abdomen','cardio'].map(g => 'img/g/' + g + '.webp?v=20261223d'))
    .concat(['agachamento','barra-fixa','casa','desenvolvimento','hip-thrust','leg-press','remada','supino','terra','volta','biceps','triceps','abdomen','panturrilha','cardio','casa-elastico','casa-mochila','casa-halteres','concluido','descanso','semana'].map(c => 'img/capa/' + c + '.webp?v=20261223d'))
    .concat(['musculo','forca','gordura','cond','completa','pequena','casa','corpo','elastico','halteres','kettlebell','mochila','garrafa','cadeira','mesa','joelho','lombar','ombro','punho','descanso','rotina-vazia'].map(q => 'img/q/' + q + '.webp?v=20261226a'))
    .concat(['frente.webp', 'frente-mapa.png', 'costas.webp', 'costas-mapa.png'].map(f => 'img/corpo/' + f + '?v=20261223e'));
// imagem que já está guardada de uma versão anterior (mesmo ?v=) é copiada, não baixada de novo: a atualização gasta poucos dados
async function guarda(c, u) { const old = await caches.match(new URL(u, self.registration.scope).href); return old ? c.put(u, old) : c.add(u); }
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(async c => { await c.addAll(APP); await Promise.allSettled(IMGS.map(u => guarda(c, u))); })); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lx-fit-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'ATUALIZAR') self.skipWaiting(); });

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== location.origin) return;                       // Supabase e qualquer outro domínio: direto da rede
    if (req.mode === 'navigate') {
        if (!url.pathname.startsWith('/pro/fit/')) return;
        // página: tenta a rede por até 3 s (versão mais nova); sinal fraco ou sem internet, abre a guardada
        e.respondWith((async () => {
            const c = await caches.open(VERSAO);
            const rede = fetch(req).then(r => { if (r.ok) c.put('./', r.clone()); return r; });
            const espera = new Promise(r => setTimeout(r, 3000)).then(() => c.match('./'));
            try { return (await Promise.race([rede, espera])) || await rede; } catch (_) { return (await c.match('./')) || Response.error(); }
        })());
        return;
    }
    if (url.pathname.startsWith('/pro/fit/') || url.pathname === '/pro/config.js' || url.pathname === '/pro/vendor/supabase.js') {
        // arquivos do app (com ?v= de versão): do cache primeiro, para abrir rápido
        e.respondWith(caches.open(VERSAO).then(async c => {
            const hit = await c.match(req); if (hit) return hit;
            const res = await fetch(req); if (res.ok && url.search) c.put(req, res.clone()); return res;
        }));
    }
});

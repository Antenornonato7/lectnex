/* Lectnex Business · service worker (escopo /pro/business/).
   Guarda só os arquivos do app (página, CSS, JS, fontes, ícones) para abrir sem internet.
   Nenhuma resposta do Supabase passa por aqui: os dados da conta nunca ficam no cache.
   A lista de arquivos sai da própria página, então não há lista de versões para manter.
   Atualização controlada: a versão nova espera, o app mostra "Atualizar" e só então ela assume. */
const VERSAO = 'lx-business-20270101a';
const FIXOS = ['manifest.webmanifest', 'icons/icon-192.png?v=20261230a', 'icons/icon-512.png?v=20261230a', 'icons/icon-180.png?v=20261230a', 'icons/maskable-512.png?v=20261230a'];
const citados = html => [...new Set([...html.matchAll(/(?:src|href)="(?!https?:|\/\/|data:)([^"]+\.(?:css|js)(?:\?[^"]*)?)"/g)].map(m => m[1]))];

async function guardarPagina(c, html) {
  if (!/id="view"/.test(html)) throw new Error('não é a página do Business');
  const lista = citados(html);
  await Promise.all(lista.map(async u => { if (await c.match(u)) return; const r = await fetch(u); if (!r.ok) throw new Error(u); await c.put(u, r.clone());
    // as fontes que o CSS cita entram junto (senão a primeira abertura sem internet ficaria sem letra)
    if (/\.css(\?|$)/.test(u)) { const base = new URL(u, self.registration.scope); for (const m of (await r.text()).matchAll(/url\(([^)]+\.woff2)\)/g)) { const f = new URL(m[1].replace(/['"]/g, ''), base).href; if (!(await c.match(f))) { const rf = await fetch(f); if (rf.ok) await c.put(f, rf); } } } }));
  await c.put('./', new Response(html, {headers: {'content-type': 'text/html; charset=utf-8'}}));
}
self.addEventListener('install', e => { e.waitUntil((async () => {
  const c = await caches.open(VERSAO), r = await fetch('./', {cache: 'no-cache'});
  if (!r.ok) throw new Error('página ' + r.status);
  await Promise.all([c.addAll(FIXOS), r.text().then(h => guardarPagina(c, h))]);   // sem o pacote completo, a versão não instala
})()); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lx-business-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('message', e => { if (e.data === 'ATUALIZAR') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;                       // Supabase e qualquer outro domínio: direto da rede
  const escopo = new URL(self.registration.scope).pathname;
  if (req.mode === 'navigate') {
    if (url.pathname !== escopo && url.pathname !== escopo + 'index.html') return;
    // página: tenta a rede por até 3 s (versão mais nova); sinal fraco ou sem internet, abre a guardada
    e.respondWith((async () => {
      const c = await caches.open(VERSAO);
      const rede = fetch(req).then(async r => { if (r.ok) await guardarPagina(c, await r.clone().text()).catch(() => {}); return r; });
      const espera = new Promise(r => setTimeout(r, 3000)).then(() => c.match('./'));
      try { return (await Promise.race([rede, espera])) || await rede; } catch (_) { return (await c.match('./')) || Response.error(); }
    })());
    return;
  }
  // arquivos do app: do aparelho primeiro (um ?v= nunca muda de conteúdo); o que não está guardado vem da rede
  e.respondWith(caches.open(VERSAO).then(async c => { const g = await c.match(req); if (g) return g; const r = await fetch(req);
    if (r.ok && /\/img\/[^/]+\.webp$/.test(url.pathname)) await c.put(req, r.clone()).catch(() => {});   // a foto da profissão fica guardada depois da primeira vez
    return r; }));
});

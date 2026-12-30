// Página nova aparece no primeiro clique depois de uma publicação, e o site continua abrindo com internet ruim ou sem internet.
// Sobe um servidor com os mesmos cabeçalhos do GitHub Pages (max-age=600, ETag, 301 na pasta sem barra), visita o site, "publica"
// uma versão nova (marca <meta name="publicacao">) e volta às páginas. Pega de volta o defeito de 30/12/2026: Agenda & Juros e
// Bolsa abriam com a versão antiga por até 10 minutos.
// Uso: node tests/pagina_nova.cjs [chromium|webkit|firefox] [pasta do site]
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), pw = require('playwright');
const NAV = pw[process.argv[2] || 'chromium'], RAIZ = path.resolve(process.argv[3] || path.join(__dirname, '..'));
const TIPO = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let marca = 'um', atraso = 0, falhas = 0;
const pedidos = [];
const srv = http.createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); let f = path.join(RAIZ, path.normalize(decodeURIComponent(u.pathname)));
    if (atraso) await new Promise(ok => setTimeout(ok, atraso));
    const base = { 'cache-control': 'max-age=600', vary: 'Accept-Encoding' };
    try {
        if (fs.statSync(f).isDirectory()) { if (!u.pathname.endsWith('/')) { r.writeHead(301, { ...base, location: u.pathname + '/' }); return r.end(); } f = path.join(f, 'index.html'); }
        let b = fs.readFileSync(f); const ext = f.split('.').pop();
        if (ext === 'html') b = Buffer.from(b.toString().replace(/<head>/i, `<head><meta name="publicacao" content="${marca}">`).replace(/;?\s*upgrade-insecure-requests/, ''));   // o WebKit tentaria https no localhost
        const h = { ...base, etag: `"${crypto.createHash('md5').update(b).digest('hex')}"`, 'content-type': TIPO[ext] || 'text/plain' }, igual = q.headers['if-none-match'] === h.etag;
        pedidos.push([u.pathname, igual ? 304 : 200]); r.writeHead(igual ? 304 : 200, h); r.end(igual ? undefined : b);
    } catch (_) { r.writeHead(404, base); r.end(); }
});
const confere = (nome, ok, extra) => { console.log(`${ok ? 'ok  ' : 'ERRO'} ${nome}${extra ? ' · ' + extra : ''}`); if (!ok) falhas++; };
(async () => {
    await new Promise(ok => srv.listen(0, ok));
    const U = `http://localhost:${srv.address().port}/`, b = await NAV.launch(), c = await b.newContext({ viewport: { width: 1280, height: 800 }, locale: 'pt-BR' });
    // sem c.route: no Playwright ele desliga o cache do navegador, que é justamente o que este teste mede
    const p = await c.newPage(), erros = []; p.on('pageerror', e => erros.push(e.message));
    const ir = async (u, t = 400) => { await p.goto(U + u, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(t); };
    const versao = (x = p) => x.evaluate(() => (document.querySelector('meta[name=publicacao]') || {}).content);
    const menu = async (x, alvo) => { await x.click(`header a[href$="${alvo}"]`); await x.waitForURL('**/' + alvo); await x.waitForTimeout(400); };
    await ir('index.html', 0);
    p.on('crash', () => console.log('a página caiu'));
    for (let i = 0; i < 40; i++) { if (await p.evaluate(async () => !!navigator.serviceWorker && !!navigator.serviceWorker.controller && !!await caches.match('macro.html'))) break; await p.waitForTimeout(250); }
    await ir('macro.html'); await ir('acoes.html');
    const aberta = await c.newPage(); await aberta.goto(U + 'futuros.html'); await aberta.waitForTimeout(400);
    pedidos.length = 0; await ir('macro.html');
    // o WebKit do Playwright não guarda cópia nenhuma (nem reproduz o defeito): lá só conferimos que o resto funciona
    if (process.argv[2] !== 'webkit') confere('sem publicação nova, a página só é conferida (304, sem baixar de novo)', pedidos.some(([u, s]) => u === '/macro.html' && s === 304) && !pedidos.some(([u, s]) => u === '/macro.html' && s === 200));

    marca = 'dois';
    await ir('macro.html'); confere('Agenda & Juros logo depois de publicar', await versao() === 'dois', await versao());
    await menu(p, 'acoes.html'); confere('Bolsa, clicando no menu', await versao() === 'dois', await versao());
    await ir('ferramentas.html'); confere('página que ainda não tinha sido aberta', await versao() === 'dois', await versao());
    await menu(aberta, 'macro.html'); confere('aba que já estava aberta, no primeiro clique', await versao(aberta) === 'dois', await versao(aberta));
    marca = 'tres'; await p.goBack(); await p.waitForTimeout(500); confere('botão Voltar', await versao() === 'tres', await versao());
    await ir('semana'); confere('pasta sem barra segue o redirecionamento', p.url() === U + 'semana/' && await versao() === 'tres', p.url().replace(U, '/'));
    await aberta.close();

    // rede lenta: a página nova demora mais que a espera, abre a cópia guardada
    atraso = 9000; let t = Date.now(); await p.goto(U + 'macro.html', { waitUntil: 'commit', timeout: 20000 }); t = Date.now() - t;
    confere('internet lenta abre a cópia guardada', t < 6500, (t / 1000).toFixed(1) + ' s'); atraso = 0;
    await p.waitForTimeout(6000);
    // sem internet
    srv.closeAllConnections(); await new Promise(ok => srv.close(ok));
    await ir('macro.html', 900); confere('sem internet abre a página guardada, com o menu e o visual', await versao() === 'tres' && await p.evaluate(() => !!document.querySelector('header a[href*="ferramentas"]') && getComputedStyle(document.querySelector('header')).position !== 'static'));
    confere('nenhum erro de código', !erros.length, erros.slice(0, 2).join(' | ')); await b.close();
    console.log(falhas ? `PÁGINA NOVA: ${falhas} ERRO(S)` : 'PÁGINA NOVA OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

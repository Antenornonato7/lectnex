// Prévia "Day Trade abre no Mercado" (provisório: apagar antes do merge). Só dados de demonstração.
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const d = process.argv[2], NOVO = process.argv[3], OUT = process.env.SAIDA + '/', AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const MT = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const DEV = { android: pw.devices['Pixel 7'], iphone: pw.devices['iPhone 14'], computador: { viewport: { width: 1440, height: 900 } } }, cel = d !== 'computador';
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log((c ? 'ok     ' : 'FALHOU ') + d + ' | ' + n + (i !== '' ? ' | ' + String(i).slice(0, 500) : '')); };
const servir = R => new Promise(r => { const s = http.createServer((q, w) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { w.writeHead(404); return w.end(); } w.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(w); }); s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port)); });
(async () => {
    const U = await servir(NOVO), b = await pw[d === 'iphone' ? 'webkit' : 'chromium'].launch();
    async function abrir(base, hash, { vp, prefs, q = '' } = {}) {
        const c = await b.newContext({ ...DEV[d], ...(vp ? { viewport: vp } : {}), locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await c.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::|ERR_|CORS|access control/i.test(m.text())) errs.push(m.text()); });
        if (prefs) await p.addInitScript(prefs => { let S; Object.defineProperty(window, 'supabase', { configurable: true, get: () => S, set(v) { Object.assign(window.__DEMO_DB.pro_config[0].prefs, prefs); S = v; } }); }, prefs);
        await p.goto(base + '/index.html' + q + hash); await p.waitForSelector('#main .panel, #main .d-card, #main .ct', { timeout: 20000 }).catch(() => { }); await p.waitForTimeout(1200); return { p, c, errs };
    }
    const hash = p => p.evaluate(() => location.hash);
    const foto = async (p, n, cheia) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: OUT + d + '-' + n + '.png', fullPage: !!cheia }); };
    const abas = p => p.evaluate(() => ({ n: document.querySelectorAll('.abas-cart a').length, on: (document.querySelector('.abas-cart a.on') || {}).textContent, h1: (document.querySelector('.pg-tit h1') || {}).textContent, aceso: [...document.querySelectorAll('#tabbar .on')].map(b => b.textContent.trim()).join('|'), grade: document.querySelectorAll('.dt-nav').length }));
    const lateral = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const irDT = p => p.click(cel ? '#tabbar [data-area="daytrade"]' : '#areas a:nth-child(3)');
    async function principal() {
        const { p, c, errs } = await abrir(U, '#/central'); await irDT(p); await p.waitForTimeout(2200);
        const A = await abas(p); ok('Day Trade abre no Mercado, no visual de hoje', await hash(p) === '#/market' && A.n === 11 && !A.grade && /Visão do mercado/.test(A.on) && (!cel || (A.h1 === 'Mercado' && A.aceso === 'Day Trade')), JSON.stringify(A)); ok('sem rolagem lateral', await lateral(p) <= 0);
        await foto(p, '1-day-trade');
        const n = await p.locator('.abas-cart a').count();
        for (let i = 0; i < n; i++) {
            const e0 = errs.length, a = p.locator('.abas-cart a').nth(i), nome = await a.innerText(); await a.click(); await p.waitForTimeout(300); await p.waitForFunction(() => !document.querySelector('#main .sk'), null, { timeout: 25000 }).catch(() => { }); await p.waitForTimeout(1300);
            const r = await p.evaluate(() => { const b = document.querySelector('.abas-cart a.on').getBoundingClientRect(); return { h: location.hash, on: document.querySelector('.abas-cart a.on').textContent, n: document.querySelector('#main').innerText.length, ruim: /não carregou/i.test(document.querySelector('#main').innerText), vista: b.left >= 0 && b.right <= innerWidth, lat: document.documentElement.scrollWidth - innerWidth }; });
            ok(`aba ${i + 1} ${nome}`, r.on === nome && r.n > 500 && !r.ruim && errs.length === e0 && r.lat <= 0 && (r.vista || !cel), JSON.stringify(r)); if (r.h === '#/macro') { ok('Agenda e macro com CDI', /13,65%/.test(await p.locator('#main').innerText())); await foto(p, '4-agenda-e-macro'); }
        }
        if (cel) {
            await p.click('[data-tb="mais"]'); await p.waitForTimeout(500); const v = await p.evaluate(() => { const h = document.querySelector('#mais-body h3'), b = [...document.querySelectorAll('#mais-body section:first-of-type button')], t = document.querySelector('#tabbar').getBoundingClientRect().top; return { h: h.textContent, n: b.length, vista: b.every(x => x.getBoundingClientRect().bottom <= innerHeight) }; });
            ok('Mais: Trading é a 1ª seção, com as 8 telas à vista', /Trading/.test(v.h) && v.n === 8 && v.vista, JSON.stringify(v)); await foto(p, '2-mais-com-trading'); await p.click('#mais-body [data-go="desk"]');
        } else await p.click('#side [data-go="desk"]');
        await p.waitForTimeout(2000); const T = await abas(p); ok('Trading abre no mesmo visual, com as 8 abas', await hash(p) === '#/desk' && T.n === 8 && (!cel || (T.h1 === 'Trading' && T.aceso === 'Mais')), JSON.stringify(T)); await foto(p, '3-trading');
        await p.locator('.abas-cart a', { hasText: 'Diário' }).click(); await p.waitForTimeout(1500); ok('Trading: aba Diário', await hash(p) === '#/diario'); await irDT(p); await p.waitForTimeout(1000); ok('Day Trade volta ao Mercado', await hash(p) === '#/market' && (!cel || (await abas(p)).aceso === 'Day Trade'));
        ok('sem erros na navegação inteira', !errs.length, errs.join(' | ')); await c.close();
    }
    async function entradas() {
        { const { p, c } = await abrir(U, '#/central'); await p.locator('.ct-area').nth(1).click(); await p.waitForTimeout(1500); ok('cartão Day Trade da Central segue abrindo o Trading', await hash(p) === '#/desk', await hash(p)); await p.click(cel ? '#tabbar [data-area="patrimonio"]' : '#areas a:nth-child(2)'); await p.waitForTimeout(1500); ok('Patrimônio igual', await hash(p) === '#/patrimonio' && await p.locator('.abas-cart a').count() === 12); await c.close(); }
        { const { p, c } = await abrir(U, '#/desk', { prefs: { favMods: ['risco', 'mapa'] } }); ok('atalho e link direto para o Trading', await hash(p) === '#/desk'); if (!cel) { await p.keyboard.press('Alt+1'); await p.waitForTimeout(1200); ok('favorito Alt+1', await hash(p) === '#/risco'); } else { await p.click('[data-tb="mais"]'); await p.waitForTimeout(300); ok('Mais com favoritos: Trading logo abaixo', /Trading/.test(await p.locator('#mais-body h3').nth(1).textContent())); await p.click('.mais-fav [data-go="risco"]'); await p.waitForTimeout(1200); ok('favorito pelo Mais', await hash(p) === '#/risco'); } await c.close(); }
        { const { p, c, errs } = await abrir(U, '#/central', { q: '?papel=membro' }); await irDT(p); await p.waitForTimeout(1800); ok('conta de membro: mesmo Mercado', await hash(p) === '#/market' && (await abas(p)).n === 11 && !errs.length); await p.goto(U + '/index.html?papel=membro#/desk'); await p.waitForTimeout(1500); ok('conta de membro: Trading sem dados do dono', !/Mesa Euroinvest/.test(await p.locator('#main').innerText())); await c.close(); }
        for (const t of ['claro', 'ouro']) { const { p, c } = await abrir(U, '#/market', { prefs: { tema: t, temaV2: 1, temaV3: 1 } }); ok('tema ' + t + ' igual', await p.locator('.abas-cart a').count() === 11 && await lateral(p) <= 0); await c.close(); }
        if (cel) for (const w of [360, 320]) { const { p, c } = await abrir(U, '#/market', { vp: { width: w, height: 700 } }); await p.click('[data-tb="mais"]'); await p.waitForTimeout(300); ok(w + ' px sem vazar', await lateral(p) <= 0); await c.close(); }
    }
    await Promise.all([principal, entradas].map(f => f().catch(e => ok('bloco ' + f.name, false, e.message))));
    console.log(d + ': ' + res.filter(Boolean).length + '/' + res.length); await b.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();

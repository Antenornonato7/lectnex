// Prévia "Day Trade abre no Mercado" (provisório: apagar antes do merge). Só dados de demonstração.
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const d = process.argv[2], NOVO = process.argv[3], VELHO = process.argv[4], OUT = process.env.SAIDA + '/', AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const MT = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const DEV = { android: pw.devices['Pixel 7'], iphone: pw.devices['iPhone 14'], computador: { viewport: { width: 1440, height: 900 } } }, cel = d !== 'computador';
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log((c ? 'ok     ' : 'FALHOU ') + d + ' | ' + n + (i !== '' ? ' | ' + String(i).slice(0, 500) : '')); };
const servir = R => new Promise(r => { const s = http.createServer((q, w) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { w.writeHead(404); return w.end(); } w.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(w); }); s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port)); });
(async () => {
    const U = await servir(NOVO), V = await servir(VELHO), b = await pw[d === 'iphone' ? 'webkit' : 'chromium'].launch();
    async function abrir(base, hash, { vp, prefs, q = '' } = {}) {
        const c = await b.newContext({ ...DEV[d], ...(vp ? { viewport: vp } : {}), locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await c.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|net::|ERR_|CORS|access control/i.test(m.text())) errs.push(m.text()); });
        if (prefs) await p.addInitScript(prefs => { let S; Object.defineProperty(window, 'supabase', { configurable: true, get: () => S, set(v) { Object.assign(window.__DEMO_DB.pro_config[0].prefs, prefs); S = v; } }); }, prefs);
        await p.goto(base + '/index.html' + q + hash); await p.waitForSelector('#main .panel, #main .d-card, #main .ct', { timeout: 20000 }).catch(() => { }); await p.waitForTimeout(1200); return { p, c, errs };
    }
    const hash = p => p.evaluate(() => location.hash);
    const foto = async (p, n, cheia) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: OUT + d + '-' + n + '.png', fullPage: !!cheia }); };
    const abas = p => p.evaluate(() => { const L = [...document.querySelectorAll('.dt-abas a')], tb = document.querySelector('#tabbar'), t = document.querySelector('.faixa').getBoundingClientRect().bottom, fim = tb && tb.offsetHeight ? tb.getBoundingClientRect().top : innerHeight - 28;
        const r = L.map(a => a.getBoundingClientRect()); return { n: L.length, dentro: r.every(x => x.left >= 0 && x.right <= innerWidth && x.top >= t - 1 && x.bottom <= fim), corta: L.filter(a => a.scrollWidth > a.clientWidth + 1 || a.scrollHeight > a.clientHeight + 1).map(a => a.textContent), linhas: new Set(r.map(x => Math.round(x.top))).size, alt: Math.round(document.querySelector('.dt-nav').offsetHeight), minH: Math.min(...r.map(x => x.height)), conteudo: Math.round(document.querySelector('.dt-nav').getBoundingClientRect().bottom) }; });
    const lateral = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const irDT = p => p.click(cel ? '#tabbar [data-area="daytrade"]' : '#areas a:nth-child(3)');
    async function principal() {
        { const { p, c } = await abrir(V, '#/central'); await irDT(p); await p.waitForTimeout(2000); console.log('ANTES: Day Trade abria em', await hash(p)); await foto(p, '0-antes'); await c.close(); }
        const { p, c, errs } = await abrir(U, '#/central');
        await foto(p, '9-central', true);
        await irDT(p); await p.waitForTimeout(2200); ok('Day Trade abre no Mercado', await hash(p) === '#/market');
        const A = await abas(p); ok('11 abas do Mercado à vista, inteiras', A.n === 11 && A.dentro && !A.corta.length && A.minH >= 44, JSON.stringify(A)); ok('sem rolagem lateral', await lateral(p) <= 0, await lateral(p));
        await foto(p, '1-day-trade');
        await p.evaluate(AXE); const ax = await p.evaluate(async () => (await axe.run('#main', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => v.id + ':' + v.nodes.length + ' ' + v.nodes.slice(0, 3).map(n => n.target).join(' , '))); console.log('axe na tela do Mercado:', ax.join(' | ') || 'nada'); ok('acessibilidade da troca e das abas', !ax.some(x => /dt-/.test(x)));
        const nomes = await p.locator('.dt-abas a').allInnerTexts();
        for (let i = 0; i < nomes.length; i++) {
            const e0 = errs.length; await p.locator('.dt-abas a').nth(i).click(); await p.waitForTimeout(300); await p.waitForFunction(() => !document.querySelector('#main .sk'), null, { timeout: 25000 }).catch(() => { }); await p.waitForTimeout(1500);
            const r = await p.evaluate(() => { const m = document.querySelector('#main').cloneNode(true); m.querySelectorAll('.dt-nav,.pg-tit').forEach(x => x.remove()); document.body.appendChild(m); m.style.cssText = 'position:absolute;left:-9999px;top:0;width:1100px'; const t = m.innerText.replace(/\s+/g, ' ').trim(); m.remove(); const tr = (t.match(/—/g) || []).length; return { h: location.hash, on: document.querySelector('.dt-abas a.on').textContent, n: t.length, erro: /não carregou|indispon[ií]vel|Sem dados|Sem resposta/i.exec(t), vazio: [...document.querySelectorAll('#main .empty')].map(e => e.textContent.slice(0, 80)), tr, t: t.slice(0, 260), lat: document.documentElement.scrollWidth - innerWidth, y: scrollY }; });
            ok(`aba ${i + 1} ${nomes[i].replace(/\n/g, ' ')} (${r.h})`, r.on === nomes[i] && r.n > 250 && !/não carregou/i.test(r.t) && errs.length === e0 && r.lat <= 0, JSON.stringify({ n: r.n, aviso: r.erro && r.erro[0], vazio: r.vazio, tracos: r.tr, lat: r.lat, y: r.y, erros: errs.slice(e0), t: r.t }));
            await foto(p, 'aba-' + String(i + 1).padStart(2, '0') + '-' + r.h.slice(2), d === 'computador');
        }
        if (cel) { await p.click('.dt-troca a:last-child'); } else await p.click('#side [data-go="desk"]'); await p.waitForTimeout(2000);
        const T = await abas(p); ok('Trading a um toque, com as 8 abas à vista', await hash(p) === '#/desk' && T.n === 8 && T.dentro && !T.corta.length, JSON.stringify(T)); await foto(p, '2-trading');
        await p.click('.dt-abas a:nth-child(3)'); await p.waitForTimeout(1500); ok('Trading: aba Diário abre', await hash(p) === '#/diario' && /Diário/.test(await p.locator('#main').innerText()));
        if (cel) { await p.click('.dt-troca a:first-child'); await p.waitForTimeout(1000); ok('volta ao Mercado com um toque', await hash(p) === '#/market'); }
        else { await p.evaluate(() => scrollTo(0, 500)); await p.waitForTimeout(300); const s = await p.evaluate(() => Math.round(document.querySelector('.dt-nav').getBoundingClientRect().top - document.querySelector('.faixa').getBoundingClientRect().bottom)); ok('faixa das abas fica logo abaixo da fita ao rolar', Math.abs(s) <= 1, s); }
        if (cel) { await p.locator('.pg-fav').click(); await p.waitForTimeout(500); ok('estrela dos favoritos funciona no título', await p.locator('.pg-fav.on').count() === 1); }
        ok('sem erros na navegação inteira', !errs.length, errs.join(' | ')); await c.close();
    }
    async function entradas() {
        { const { p, c } = await abrir(U, '#/central'); await p.click('.ct-area:has(.ct-ico):nth-of-type(2)'); await p.waitForTimeout(1500); ok('cartão Day Trade da Central abre no Mercado', await hash(p) === '#/market', await hash(p)); await irDT(p); await p.waitForTimeout(400); await p.click(cel ? '#tabbar [data-area="patrimonio"]' : '#areas a:nth-child(2)'); await p.waitForTimeout(1500); ok('Patrimônio segue com as abas dele', await hash(p) === '#/patrimonio' && await p.locator('.abas-cart a').count() === 12 && await p.locator('.dt-nav').count() === 0); await c.close(); }
        { const { p, c } = await abrir(U, '#/desk', { prefs: { favMods: ['risco', 'mapa'] } }); ok('link antigo para a Visão operacional segue valendo', await hash(p) === '#/desk' && await p.locator('.dt-abas a.on').innerText() === 'Visão operacional'); if (!cel) { await p.keyboard.press('Alt+2'); await p.waitForTimeout(1200); ok('favorito Alt+2', await hash(p) === '#/mapa'); } else { await p.click('[data-tb="mais"]'); await p.waitForTimeout(300); await p.click('.mais-fav [data-go="mapa"]'); await p.waitForTimeout(1200); ok('favorito pelo Mais', await hash(p) === '#/mapa'); } await c.close(); }
        { const { p, c, errs } = await abrir(U, '#/central', { q: '?papel=membro' }); await irDT(p); await p.waitForTimeout(1800); const A = await abas(p); ok('conta de membro: mesmo Mercado, 11 abas', await hash(p) === '#/market' && A.n === 11 && A.dentro && !errs.length, errs.join('|')); await p.goto(U + '/index.html?papel=membro#/desk'); await p.waitForTimeout(1800); ok('conta de membro: Trading sem operações do dono', !/Mesa Euroinvest/.test(await p.locator('#main').innerText()), (await p.locator('#main').innerText()).replace(/\s+/g, ' ').slice(0, 300)); await c.close(); }
        for (const t of ['claro', 'ouro']) { const { p, c } = await abrir(U, '#/market', { prefs: { tema: t, temaV2: 1, temaV3: 1 } }); ok('tema ' + t + ' continua como era', await p.locator('.dt-nav').count() === 0 && await p.locator('.abas-cart a').count() === 11 && await lateral(p) <= 0); await c.close(); }
    }
    async function tamanhos() { for (const [w, h] of cel ? [[360, 740], [320, 640], [768, 1024], [900, 700]] : [[1920, 1080], [1366, 768], [1280, 800], [1100, 800]]) { const { p, c } = await abrir(U, '#/market', { vp: { width: w, height: h } }); const A = await abas(p); ok(w + ' px: 11 abas à vista', A.n === 11 && A.dentro && !A.corta.length && await lateral(p) <= 0, JSON.stringify(A)); if ([360, 768, 1366, 1100].includes(w)) await foto(p, 'tamanho-' + w); await c.close(); }
        if (!cel) { const { p, c } = await abrir(U, '#/market', { prefs: { recolhido: true } }); ok('menu recolhido: a troca Mercado | Trading aparece', await p.locator('.dt-troca').isVisible()); await foto(p, 'menu-recolhido'); await c.close(); } }
    await Promise.all([principal, entradas, tamanhos].map(f => f().catch(e => ok('bloco ' + f.name, false, e.message))));
    console.log(d + ': ' + res.filter(Boolean).length + '/' + res.length); await b.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();

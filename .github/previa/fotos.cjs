// Fotos de antes (main, porta 8771) e depois (8770), com os preços reais de 30/12/2026
const pw = require('playwright'), path = require('path'), fs = require('fs'), Q = require('../../tests/pro/fixtures/fora-3012.json'), N = require('../../tests/pro/fixtures/noticias-3012.json');
const OUT = process.argv[2], T = s => Date.parse(s), M = 6e4, SIN = fs.readFileSync('data/sinais.json', 'utf8');
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const n9 = '2026-12-30T18:00:00-03:00';
const CENAS = [
    ['noite', '2026-12-30T20:10:00-03:00', {}, T('2026-12-30T18:05:00-03:00')],
    ['parado', '2026-12-30T20:52:00-03:00', {}, T('2026-12-30T18:05:00-03:00')],
    ['b3-fechada', '2026-12-31T12:00:00-03:00', { 'ES=F': 11, 'NQ=F': 11, EWZ: 12, 'DX-Y.NYB': 11, 'BZ=F': 11, '^VIX': 15, '^TNX': 12 }, T('2026-12-30T18:05:00-03:00')]];
(async () => {
    await Promise.all(PERFIS.map(async ([nome, motor, opt]) => {
        const br = await pw[motor].launch();
        for (const [cena, quando, idades, acoes] of CENAS) for (const [qual, porta] of [['antes', 8771], ['depois', 8770]]) for (const rota of ['central', 'diario', 'visao']) {
            if (rota !== 'central' && cena !== 'noite') continue;
            const base = 'http://localhost:' + porta, cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }, opt)), p = await cx.newPage(), t = T(quando);
            const q = Object.fromEntries(Object.entries(Q.cotacoes).map(([k, x]) => [k, [x[0], x[1], idades[k] ? t - idades[k] * M : x[2]]])); ['PETR4.SA', 'HGLG11.SA', 'ITUB4.SA'].forEach(k => { q[k] = [37.9, 1.1, acoes]; });
            Object.entries(Q.medidas.acoes).forEach(([k, x]) => { q[k + '.SA'] = q[k + '.SA'] || [x.p, x.d1, acoes]; });
            await p.addInitScript(([q, h]) => { window.__DEMO_Q = q; window.__DEMO_HIST = h; }, [q, Q.historico]);
            await p.route(u => !u.href.startsWith(base), r => r.abort()); await p.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: N.depois, headers: { 'access-control-allow-origin': '*' } }));
            await p.route('**/data/medidas.json*', r => r.fulfill({ json: Q.medidas })); await p.route('**/data/calendario.json*', r => r.fulfill({ json: N.calendario })); await p.route('**/data/sinais.json*', r => r.fulfill({ body: SIN, contentType: 'application/json' }));
            await p.clock.install({ time: new Date(quando) }); await p.goto(`${base}/index.html#/${rota}`, { waitUntil: 'load' }); for (let i = 0; i < 5; i++) { await p.clock.runFor(2000); await p.waitForTimeout(400); }
            const info = await p.evaluate(() => { document.querySelectorAll('.demo-cel, .demo-faixa').forEach(e => e.remove()); const e = document.querySelector('.faixa-in'), w = e.scrollWidth / 2; e.style.animation = 'none'; const s = [...e.children].find(x => /S&P/.test(x.textContent)), x = s ? s.offsetLeft - e.offsetLeft : 0; e.style.transform = `translateX(${innerWidth < 900 ? -x + 6 : 0}px)`; return { w, t: [...e.children].slice(0, e.children.length / 2).map(x => x.textContent.replace(/\s+/g, ' ')) }; });
            console.log(nome, cena, qual, rota, JSON.stringify(info)); await p.waitForTimeout(300);
            const f = (n, o) => p.screenshot(Object.assign({ path: path.join(OUT, `${nome}-${cena}-${rota}-${qual}${n}.png`) }, o));
            await f(''); const b = await p.locator('#faixa').boundingBox(); await f('-faixa', { clip: b });
            if (nome !== 'computador') { await p.evaluate(() => { const e = document.querySelector('.faixa-in'), v = parseFloat(e.style.transform.slice(11)); e.style.transform = `translateX(${v - innerWidth + 40}px)`; }); await f('-faixa2', { clip: b }); await p.evaluate(() => { const e = document.querySelector('.faixa-in'), v = parseFloat(e.style.transform.slice(11)); e.style.transform = `translateX(${v - innerWidth + 40}px)`; }); await f('-faixa3', { clip: b }); await p.evaluate(() => { const m = document.querySelector('.mx, .vs-mkt'); if (m) window.scrollTo(0, m.getBoundingClientRect().top + scrollY - 70); }); if (rota !== 'diario') await f('-quadro'); }
            else if (rota !== 'diario') { await p.evaluate(() => { const m = document.querySelector('.mx, .vs-mkt'); if (m) window.scrollTo(0, m.getBoundingClientRect().top + scrollY - 130); }); await p.waitForTimeout(200); await f('-quadro'); }
            await cx.close();
        }
        await br.close();
    }));
})().catch(e => { console.log('::error::' + e.stack); process.exit(1); });

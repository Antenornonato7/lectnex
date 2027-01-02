const pw = require('playwright'), fs = require('fs'), OUT = process.argv[2], D = JSON.parse(fs.readFileSync(__dirname + '/dados.json')), JS = fs.readFileSync(__dirname + '/novo.js', 'utf8');
const P = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const AG = Date.parse('2026-12-17T11:04:00-03:00'), ms = h => Date.parse(`2026-12-17T${h}:00-03:00`);
(async () => { await Promise.all(P.map(async ([n, m, o]) => {
    const br = await pw[m].launch(), c = await br.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', ...o }), p = await c.newPage(); p.on('pageerror', e => console.log(n, 'ERRO', e.message));
    await p.route(/bcb\.gov\.br|brapi\.dev/, r => r.abort()); await p.clock.setFixedTime(new Date(AG));
    await p.addInitScript(([D, h, k]) => { const s = (L, a) => ({ pts: L.map(([x, v]) => [k + (+x.slice(0, 2) * 60 + +x.slice(3) - 660) * 6e4, v]), prev: a, estado: 'regular', fonte: 'Yahoo' }); const i = D.pts.ibov, d = D.pts.dolar;
        window.__DEMO_INTRA = { '^BVSP': s(i, D.pts.ibov_ant), 'BRL=X': s(d, D.pts.dolar_ant) }; const q = (L, a) => [L.at(-1)[1], (L.at(-1)[1] / a - 1) * 100, h];
        window.__DEMO_Q = { '^BVSP': q(i, D.pts.ibov_ant), 'BRL=X': q(d, D.pts.dolar_ant), EWZ: [31.42, 1.12, h], '^GSPC': [7312.4, .21, h], '^VIX': [18.4, -2.1, h], 'BTC-USD': [64210, -.6, h] }; }, [D, AG - 9e5, ms('11:00')]);
    await p.goto('http://localhost:8770/index.html#/market'); await p.waitForSelector('#main .d-grid .d-card', { timeout: 20000 }); await p.waitForTimeout(1500);
    const limpa = () => p.evaluate(() => document.querySelectorAll('.demo-cel,.demo-faixa').forEach(e => e.remove()));
    await limpa(); await p.screenshot({ path: `${OUT}/hoje-${n}.png` }); const a = await p.evaluate(() => document.querySelector('#main').scrollHeight); await p.screenshot({ path: `${OUT}/hoje-${n}-inteira.png`, fullPage: true });
    await p.addScriptTag({ content: JS }); await p.evaluate(D => window.__novo(D), D); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/novo-${n}.png` }); await p.screenshot({ path: `${OUT}/novo-${n}-inteira.png`, fullPage: true });
    console.log(n, JSON.stringify(await p.evaluate(a => ({ antes: a, depois: document.querySelector('#main').scrollHeight, sobra: document.documentElement.scrollWidth - innerWidth, paineis: [...document.querySelectorAll('.nv>*')].map(e => { const r = e.getBoundingClientRect(); return [e.className.slice(0, 18), r.x, r.y, r.width, r.height].map(x => typeof x === 'number' ? Math.round(x) : x); }) }), a)));
    for (const [k, s] of [['cotacoes', '.nv .a'], ['ritmo', '.nv .b'], ['dolar', '.nv .c0']]) await p.locator(s).screenshot({ path: `${OUT}/${k}-${n}.png` });
    await br.close();
})); })().catch(e => { console.log(e.stack); process.exit(1); });

// Fotos das duas opções com os dados reais de 30/12/2026 à noite. A opção B (gráfico grande) só existe aqui.
const pw = require('playwright'), path = require('node:path'), Q = require('../../tests/pro/fixtures/fora-3012.json'), F = require('../../tests/pro/fixtures/noticias-3012.json'), N = require('./noite.json'), NT = require('../../pro/mod-noticias.js');
const BASE = process.argv[2], OUT = process.argv[3], QD = '2026-12-30T20:46:30-03:00';
const L = NT.lista(N, F.calendario.eventos, '2026-12-30');
const intra = Object.fromEntries([['^BVSP', 'ibov'], ['BRL=X', 'dolar']].map(([s, k]) => [s, { pts: N.mercado[k].pontos.map(([h, v]) => [Date.parse(`2026-12-30T${h}:00-03:00`), v]), prev: N.mercado[k].anterior }]));
const css = `#toast,.toast{display:none!important}.gb{display:flex;flex-direction:column;gap:12px;height:100%}.gb-h{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.gb-h h2{margin:0}.gb-n{display:flex;align-items:baseline;gap:10px}.gb-n b{font:700 24px var(--mono)}.gb-n span{font:700 14px var(--mono)}.gb-c{position:relative;flex:1;min-height:300px}.gb-c svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.gb text{stroke:none;fill:var(--muted);font:500 11px var(--mono)}.gb-leg{display:flex;gap:16px;flex-wrap:wrap;font-size:12px;color:var(--muted)}.gb-leg i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}.gb-s{font:600 13px/19px var(--sans)}`;
function desenha({ m, cal, L }) {
    const el = document.querySelector('.mx'), st = document.createElement('style'); st.textContent = window.__css; document.head.append(st);
    const min = h => +h.slice(0, 2) * 60 + +h.slice(3, 5), num = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const p = m.ibov.pontos.slice(0, -1).map(x => [min(x[0]), x[1]]), fim = [1080, m.ibov.pontos[m.ibov.pontos.length - 1][1]], ant = m.ibov.anterior;
    el.innerHTML = `<div class="gb"><div class="gb-h"><h2>Ibovespa no dia e as notícias</h2><div class="seg"><button type="button" class="on">Ibovespa</button><button type="button">Dólar</button></div></div><div class="gb-n"><b>${num(fim[1], 0)}</b><span class="neg">−0,07%</span><small class="muted">fechamento de hoje</small></div><div class="gb-c"></div><div class="gb-s">16h00 · Ata do Fed: quase todos veem mais altas de juros. Nos 30 min seguintes, Ibovespa −0,15%.</div><div class="gb-leg"><span><i style="background:var(--neg)"></i>Alto impacto</span><span><i style="background:var(--warn)"></i>Médio impacto</span><span>Tracejado: sem preço na fonte entre 17h e o fechamento</span></div></div>`;
    const c = el.querySelector('.gb-c'), W = c.clientWidth, H = c.clientHeight, mR = 58, mB = 24, mT = 22, all = [...p, fim], ys = [...all.map(x => x[1]), ant], lo = Math.min(...ys), hi = Math.max(...ys), fo = (hi - lo) * .06, t0 = 600, t1 = 1080;
    const X = t => (t - t0) / (t1 - t0) * (W - mR), Y = v => mT + (hi + fo - v) / (hi - lo + 2 * fo) * (H - mT - mB), at = t => { const a = all.filter(x => x[0] <= t).pop() || all[0], b = all.find(x => x[0] > t) || a; return a === b ? a[1] : a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
    const d = p.map((x, i) => `${i ? 'L' : 'M'}${X(x[0]).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(''), u = p[p.length - 1], passo = (hi - lo) > 1500 ? 500 : 250, g = [];
    for (let v = Math.ceil(lo / passo) * passo; v <= hi; v += passo) g.push(v);
    const horas = W < 420 ? [600, 720, 840, 960, 1080] : [600, 660, 720, 780, 840, 900, 960, 1020, 1080], N = L.filter(n => min(n.hora) >= t0 && min(n.hora) <= t1), s = 960;
    c.innerHTML = `<svg><defs><linearGradient id="gbg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="var(--gold)" stop-opacity=".28"/><stop offset="1" stop-color="var(--gold)" stop-opacity="0"/></linearGradient></defs>
        ${g.map(v => `<line x1="0" x2="${W - mR}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${W - mR + 8}" y="${Y(v) + 4}">${num(v, 0)}</text>`).join('')}
        ${horas.map((h, i) => `<text x="${X(h)}" y="${H - 4}" text-anchor="${i ? i === horas.length - 1 ? 'end' : 'middle' : 'start'}">${h / 60}h</text>`).join('')}
        <line x1="0" x2="${W - mR}" y1="${Y(ant)}" y2="${Y(ant)}" stroke="var(--muted)" stroke-dasharray="2 4"/><text x="${W - mR - 4}" y="${Y(ant) - 7}" text-anchor="end">ontem ${num(ant, 0)}</text>
        <path d="${d}L${X(u[0])},${H - mB}L0,${H - mB}Z" fill="url(#gbg)" stroke="none"/><path d="${d}" stroke="var(--gold)" stroke-width="2.2" stroke-linejoin="round"/><path d="M${X(u[0])},${Y(u[1])}L${X(fim[0])},${Y(fim[1])}" stroke="var(--gold)" stroke-width="1.8" stroke-dasharray="4 4"/>
        <line x1="${X(s)}" x2="${X(s)}" y1="${mT}" y2="${H - mB}" stroke="var(--text)" stroke-opacity=".5" stroke-dasharray="3 3"/><text x="${X(s)}" y="${mT - 8}" text-anchor="middle" style="fill:var(--text);font-weight:700">16h00</text>
        ${N.map(n => `<circle cx="${X(min(n.hora))}" cy="${Y(at(min(n.hora)))}" r="${n.alto ? 5 : 4}" fill="var(${n.alto ? '--neg' : '--warn'})" stroke="var(--surface)" stroke-width="2"/>`).join('')}<circle cx="${X(s)}" cy="${Y(at(s))}" r="9" stroke="var(--neg)" stroke-width="2"/></svg>`;
}
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1.5 }], ['tela-larga', 'chromium', { viewport: { width: 2540, height: 1000 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
(async () => {
    for (const [nome, motor, opt] of PERFIS) {
        const br = await pw[motor].launch(), cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }, opt)), p = await cx.newPage(), cel = /android|iphone/.test(nome);
        p.on('pageerror', e => { console.log('ERRO', e.message); process.exitCode = 1; });
        await p.addInitScript(([q, h, c, i]) => { window.__DEMO_Q = q; window.__DEMO_HIST = h; window.__css = c; window.__DEMO_INTRA = i; }, [Q.cotacoes, Q.historico, css, intra]);
        await p.route(u => !u.href.startsWith(BASE), r => r.abort()); await p.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: N, headers: { 'access-control-allow-origin': '*' } }));
        await p.route('**/data/calendario.json*', r => r.fulfill({ json: F.calendario })); await p.route('**/data/medidas.json*', r => r.fulfill({ json: Q.medidas }));
        await p.clock.install({ time: new Date(QD) }); await p.goto(BASE + '/index.html#/central', { waitUntil: 'load' }); await p.clock.runFor(4000); await p.waitForSelector('.mx-pl'); await p.waitForTimeout(600);
        await p.evaluate(() => [...document.querySelectorAll('.demo-cel'), ...[...document.body.querySelectorAll('*')].filter(e => getComputedStyle(e).position === 'fixed' && /proventos? lançado/.test(e.innerText || '') && e.innerText.length < 60)].forEach(e => e.remove()));
        const foto = async (n, s) => { await p.evaluate(s => window.scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 70), s); await p.waitForTimeout(300); if (cel) await p.screenshot({ path: path.join(OUT, `${n}-${nome}.png`) }); else await p.locator('#nc').screenshot({ path: path.join(OUT, `${n}-${nome}.png`) }); };
        await foto('A', cel ? '.mx' : '#nc'); if (cel) await foto('A-lista', '#nc'); else { await p.click('.nc-i:nth-child(4) .nc-b'); await p.waitForTimeout(200); await foto('A-aberta', '#nc'); await p.click('.nc-i:nth-child(4) .nc-b'); }
        await p.evaluate(desenha, { m: N.mercado, L }); await foto('B', cel ? '.mx' : '#nc');
        await br.close();
    }
    console.log('fotos prontas');
})();

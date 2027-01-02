// Visão do mercado (pro/mod-visao.js) no navegador: computador, Android e iPhone. O mesmo ativo tem o mesmo número nas linhas, nos cartões, no Monitor,
// em De onde vem o dólar e na faixa do topo, também quando o preço muda com a tela aberta. Ibovespa, dólar e exterior são os de 30/12/2026;
// ouro, bitcoin e as outras moedas são exemplo. Uso: node tests/pro/visao.cjs http://localhost:8770 [pasta-das-fotos]
const pw = require('playwright'), fs = require('node:fs'), Q = require('./fixtures/fora-3012.json'), N = require('./fixtures/noticias-3012.json'), V = require('../../pro/mod-visao.js'), R = require('../../data/ritmo.json');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3], falhas = [], DIA = d => fs.readFileSync(`data/dias/${d}.json`, 'utf8'), P30 = JSON.parse(DIA('2026-12-30')), T = s => Date.parse(s + '-03:00'), M = 6e4;
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + JSON.stringify(d).slice(0, 600) : '')); if (!c) falhas.push(m); };
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const FX = { 'MXN=X': [18.42, .21], 'ZAR=X': [17.05, .34], 'AUD=X': [1.532, -.08], 'EUR=X': [.921, .05], 'JPY=X': [150.4, .12] }, FAIXA = { Ibovespa: 'Ibovespa', 'Dólar': 'Dólar', 'S&P 500': 'S&P 500 fut', Nasdaq: 'Nasdaq fut', EWZ: 'EWZ (Brasil em NY)', VIX: 'VIX', 'Dólar global': 'DXY', 'Petróleo': 'Brent' };
async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); }
    const v = (c, m, d) => ver(c, `${nome}: ${m}`, d), cel = nome !== 'computador';
    const nova = async (quando, { semMoedas = false, tema = '', largura } = {}) => {
        const o = largura ? { viewport: { width: largura, height: 900 } } : opt, cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }, o)), p = await cx.newPage(), t = T(quando), dia = quando.slice(0, 10), corte = t - 15 * M;
        p.on('pageerror', e => v(false, 'erro na página: ' + e.message));
        const fdia = Math.min(corte, T('2026-12-30T18:00:00')), q = Object.fromEntries(Object.entries(Object.assign({}, Q.cotacoes, { '^GSPC': [7351.2, -.88], 'GC=F': [2650, .3], 'BTC-USD': [104327, 2.41] })).map(([k, x]) => [k, [x[0], x[1], dia === '2026-12-30' ? t - 11 * M : T('2026-12-30T18:00:00')]]));
        ['PETR4.SA', 'HGLG11.SA', 'ITUB4.SA'].forEach(k => { q[k] = [37.9, 1.1, fdia]; });
        const I = {}; for (const [k, s] of [['ibov', '^BVSP'], ['dolar', 'BRL=X']]) I[s] = { prev: P30[k].anterior, pts: P30[k].pontos.map(([h, x]) => [T(`2026-12-30T${h}:00`), x]).filter(x => x[0] <= corte) };
        const onda = (p1, va, s) => { const ini = T('2026-12-30T09:00:00'), pv = p1 / (1 + va / 100), n = Math.max(2, Math.floor((fdia - ini) / 3e5)); return { prev: pv, pts: Array.from({ length: n + 1 }, (_, i) => [ini + i * 3e5, pv + (p1 - pv) * i / n + (i === n ? 0 : Math.sin(i * 1.3 + s) * pv * 4e-4)]) }; };
        ['EWZ', '^GSPC', 'ES=F', 'NQ=F', '^VIX', 'DX-Y.NYB', '^TNX', 'BZ=F', 'GC=F', 'BTC-USD'].forEach((s, i) => { const x = q[s] ; I[s] = onda(x[0], x[1], i); });
        if (!semMoedas && dia === '2026-12-30') Object.entries(FX).forEach(([s, x], i) => { I[s] = onda(x[0], x[1], i); });
        await p.addInitScript(() => {   // igual ao faixa.cjs: o relógio só anda com a rede da página em silêncio
            const R = window.__REDE = { n: 0 }, f0 = window.fetch, conta = q => { R.n++; return q.finally(() => { R.n--; }); };
            window.fetch = function () { return conta(f0.apply(this, arguments).then(r => { for (const m of ['json', 'text', 'arrayBuffer', 'blob']) { const g = r[m].bind(r); r[m] = () => conta(g()); } return r; })); };
        });
        await p.addInitScript(([q, h, i, sem]) => {
            window.__DEMO_INTRA = i; window.__DEMO_Q = q; window.__DEMO_HIST = h; window.__N = []; let S;
            Object.defineProperty(window, 'supabase', { configurable: true, get: () => S, set(x) { const cc = x.createClient; x.createClient = (...a) => { const c = cc(...a), inv = c.functions.invoke; c.functions.invoke = (n, o) => { const b = (o && o.body) || {}; if (n === 'cotacoes') window.__N.push([(b.simbolos || []).length, !!b.intraday]); return sem && (b.simbolos || []).includes('MXN=X') ? Promise.resolve({ data: null, error: { message: 'fora do ar' } }) : inv(n, o); }; return c; }; S = x; } });
        }, [q, {}, I, semMoedas]);
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        await p.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: N.depois, headers: { 'access-control-allow-origin': '*' } }));
        const ult = quando < '2026-12-30T19' ? '2026-12-29' : '2026-12-30'; await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: { dias: ['2026-12-28', '2026-12-29', '2026-12-30'].filter(d => d <= ult) } }));
        for (const d of ['2026-12-29', '2026-12-30']) await p.route(`**/data/dias/${d}.json*`, r => r.fulfill({ body: DIA(d), contentType: 'application/json' }));
        await p.clock.install({ time: new Date(t - 1000) }); await p.clock.pauseAt(new Date(t)); await p.goto(`${BASE}/index.html${tema ? '?tema=' + tema : ''}#/market`, { waitUntil: 'load' });
        await anda(p, 3000); await p.waitForSelector('#vm-rit', { state: 'attached', timeout: 20000 }); for (let i = 0; i < 40 && !(await faixa(p)).some(x => x.n.startsWith('S&P')); i++) await anda(p, 250); await anda(p, 1500); return p;
    };
    const quieta = async p => { for (const t0 = Date.now(); await p.evaluate(() => { document.dispatchEvent(new Event('scroll')); return window.__REDE.n; });) { if (Date.now() - t0 > 2e4) throw new Error(`${nome}: a rede da página não sossegou em 20 s`); await p.waitForTimeout(5); } };
    const anda = async (p, ms) => { for (let r = ms; r > 0; r -= 3e3) { await quieta(p); await p.clock.runFor(Math.min(r, 3e3)); } for (let i = 0; i < 8; i++) { await quieta(p); await p.clock.runFor(100); } await quieta(p); };
    const faixa = p => p.evaluate(() => { const L = [...document.querySelectorAll('#faixa .faixa-in > span')].map(e => { const b = e.querySelector('b').textContent, s = e.querySelector('small'); return { n: b, t: e.textContent.slice(b.length).replace(s ? s.textContent : '', '').trim() }; }); return L.slice(0, L.length / 2); });
    const linhas = p => p.evaluate(() => [...document.querySelectorAll('#vm-cot .vm-l:not(.cab)')].map(e => ({ n: e.querySelector('.n b').textContent, sub: e.querySelector('.n small').textContent, t: e.querySelector('.p').textContent + ' ' + e.querySelector('.v').textContent })));
    const txt = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s), pc = s => (s.match(/[+−-]?\d+,\d+%/) || [''])[0].replace('-', '−');
    // o mesmo número em todo lugar da tela
    const iguais = async (p, m, cartoes) => {
        const F = await faixa(p), f = n => F.find(x => x.n.startsWith(n)) || { t: '' }, dif = [];
        if (!cartoes) { const L = await linhas(p); if (L.length !== 11) dif.push(['linhas', L.length]); L.forEach(x => { if (FAIXA[x.n] && x.t.replace('-', '−') !== f(FAIXA[x.n]).t.replace('-', '−')) dif.push([x.n, x.t, f(FAIXA[x.n]).t]); }); }
        else { const C = await p.evaluate(() => [...document.querySelectorAll('.d-card')].map(e => [e.querySelector('.d-card-h b').textContent, e.querySelector('.d-card-v').textContent, e.querySelector('.d-card-s').textContent])); if (C.length !== 6) dif.push(['cartões', C.length]);
            C.forEach(([n, a, b]) => { const g = { Ibovespa: 'Ibovespa', EWZ: 'EWZ', 'USD/BRL': 'Dólar', VIX: 'VIX' }[n]; if (g && `${a} ${pc(b)}` !== f(g).t.replace('-', '−')) dif.push([n, a, b, f(g).t]); }); }
        const leg = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#d-mon-leg > div')].map(e => [e.querySelector('span').textContent, e.querySelector('b').textContent])));
        for (const [n, g] of [['Ibovespa', 'Ibovespa'], ['EWZ', 'EWZ'], ['USD/BRL', 'Dólar']]) if (pc(leg[n] || '') !== pc(f(g).t)) dif.push(['Monitor ' + n, leg[n], f(g).t]);
        const real = await txt(p, '#vm-dol .vm-b b'); if (real.replace('-', '−') !== pc(f('Dólar').t)) dif.push(['dólar', real, f('Dólar').t]);
        v(!dif.length, m, dif); return F;
    };
    const limpo = async (p, m) => { const r = await p.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, t: (document.querySelector('#main').textContent.match(/.{0,30}(undefined|NaN|null|Infinity).{0,20}/) || [''])[0],
            peq: [...document.querySelectorAll('.d-vm .o-cot *, .d-vm .o-rit *, .d-vm .o-dol *')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 10).length,
            sai: [...document.querySelectorAll('.d-vm .panel, .d-vm .d-card')].flatMap(P => { const b = P.getBoundingClientRect(); return [...P.querySelectorAll('span, b, p, svg, h2, h3, button')].filter(e => { const c = e.getBoundingClientRect(); return c.width > 0 && !e.closest('.d-g, .tbl-w, .vm-svg') && c.right > b.right + 1; }).map(e => e.className + ':' + e.textContent.slice(0, 20)); }).slice(0, 5),
            cort: [...document.querySelectorAll('.vm-l .p, .vm-l .v, .vm-l .n b, .vm-b > *:first-child, .vm-b b')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map(e => e.textContent).slice(0, 6) })); v(r.x <= 0 && !r.t && !r.peq && !r.sai.length && !r.cort.length, m, r); };
    const foto = async (p, n) => { if (!OUT) return; await p.evaluate(() => { document.querySelectorAll('.demo-cel').forEach(e => { e.style.position = 'static'; }); [...document.querySelectorAll('body > *')].filter(e => getComputedStyle(e).position === 'fixed' && /Salvo|lançado/.test(e.textContent) && e.textContent.length < 90).forEach(e => e.remove()); scrollTo(0, 0); }); await p.screenshot({ path: `${OUT}/${n}-${nome}.png` }); const V0 = p.viewportSize(), h = await p.evaluate(() => document.documentElement.scrollHeight); await p.setViewportSize({ width: V0.width, height: h }); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/${n}-${nome}-inteira.png` }); await p.setViewportSize(V0); };

    /* pregão aberto, 11h15 em Brasília */
    let p = await nova('2026-12-30T11:15:00'); const F = await iguais(p, 'pregão aberto: linhas, Monitor, quadro do dólar e faixa com o mesmo número');
    { const a = P30.ibov.pontos.filter(x => x[0] <= '11:00'), G = V.ritmo(R.ibov, a, P30.ibov.anterior, 1), t = await txt(p, '#vm-rit'), n = x => Math.round(x).toLocaleString('pt-BR'); v(t.includes(`${n(G.agora)} pontos até 11h00`) && t.includes(n(G.comum)) && t.includes(`${G.feito}%`) && (await p.locator('#vm-rit .vm-svg').count()) === 2, 'Ritmo do dia com a conta do arquivo', t); }
    { const t = await txt(p, '#vm-dol'), n = [...t.matchAll(/[+−]?\d+,\d\d%/g)].map(x => +x[0].replace('−', '-').replace(',', '.').replace('%', '')); v(/às 11h00/.test(t) && Math.abs(Math.abs(n[0]) - Math.abs(n[1] + n[2])) < .006 && n.length === 9, 'De onde vem o dólar: na hora do preço, e as duas partes somam a variação', [t, n]); }
    v(/^bolsa 11h00 · fora 11h04$/.test(await txt(p, '#vm-hora')), 'as horas aparecem no alto', await txt(p, '#vm-hora')); await limpo(p, 'sem rolagem para o lado, texto cortado, letra miúda ou valor vazio');
    v(!/Heatmap|Matriz de correla/i.test(await txt(p, '.d-mi')), 'mapa e correlação saíram desta tela'); v((await p.evaluate(() => window.__N.every(x => x[0] <= (x[1] ? 12 : 40)))), 'pedidos dentro do limite da fonte');
    if (cel) v(await p.$$eval('.vm-ver button', l => l.every(b => b.getBoundingClientRect().height >= 36 && b.getBoundingClientRect().width >= 44)), 'botões Linhas e Cartões no tamanho do dedo');
    await foto(p, 'linhas');
    /* o preço muda com a tela aberta */
    { const t = await p.evaluate(() => Date.now()); await p.evaluate(a => { window.__DEMO_Q['BZ=F'] = [84.1, -3.5, a]; window.__DEMO_Q.EWZ = [30.11, -.46, a]; }, t + M); await p.evaluate(([i, d]) => { window.__DEMO_INTRA['^BVSP'].pts.push(i); window.__DEMO_INTRA['BRL=X'].pts.push(d); }, [[T('2026-12-30T11:05:00'), 168950], [T('2026-12-30T11:05:00'), 5.7001]]);
      await anda(p, 4 * M); const G = await iguais(p, 'preço novo: todos os quadros e a faixa mudam juntos'); v(JSON.stringify(F) !== JSON.stringify(G) && G.some(x => x.t.startsWith('84,10')) && G.some(x => x.t.startsWith('168.950')), 'e é o preço novo', G); }
    /* cartões, e a escolha fica guardada */
    await p.click('[data-vmver="cartoes"]'); await anda(p, 1500); await iguais(p, 'em cartões: o mesmo número da faixa', true); await limpo(p, 'cartões sem rolagem nem corte'); v((await p.getAttribute('[data-vmver="cartoes"]', 'aria-pressed')) === 'true' && !(await p.locator('#vm-cot').count()), 'botão Cartões marcado');
    await foto(p, 'cartoes'); await p.evaluate(() => { location.hash = '#/diario'; }); await anda(p, 2000); await p.evaluate(() => { location.hash = '#/market'; }); await anda(p, 3000); v((await p.locator('.d-card').count()) === 6, 'a escolha continua ao voltar para a tela');
    await p.click('[data-vmver="linhas"]'); await anda(p, 1500); await iguais(p, 'de volta às linhas'); await p.context().close();

    /* sem as outras moedas; antes da abertura; fim de semana */
    p = await nova('2026-12-30T11:15:00', { semMoedas: true }); v(/As outras moedas não responderam/.test(await txt(p, '#vm-dol')), 'sem as outras moedas, o quadro diz e não inventa', await txt(p, '#vm-dol')); await limpo(p, 'sem as moedas: tela limpa'); await p.context().close();
    p = await nova('2026-12-30T09:40:00'); await iguais(p, 'antes da abertura: os mesmos números'); v(/29\/12/.test(await txt(p, '#vm-rit')) || /Ainda sem preço/.test(await txt(p, '#vm-rit')), 'antes da abertura, o ritmo diz de que dia é', await txt(p, '#vm-rit')); await limpo(p, 'antes da abertura: tela limpa'); await p.context().close();
    p = await nova('2027-01-02T11:00:00'); await iguais(p, 'sábado: os mesmos números'); { const L = await linhas(p); v(/30\/12/.test(L[0].sub) && /30\/12/.test(L[1].sub) && /30\/12/.test(L[3].sub) && /fechamento de 30\/12/.test(await txt(p, '#vm-dol')) && /de 30\/12/.test(await txt(p, '#vm-rit')), 'sábado: cada número com a data dele', L.slice(0, 4)); } await limpo(p, 'sábado: tela limpa'); await p.context().close();
    if (!cel) { for (const w of [1920, 1366, 1180, 1024, 768, 360]) { p = await nova('2026-12-30T11:15:00', { largura: w }); await limpo(p, `largura ${w}: nada sai do lugar`); await p.context().close(); }
        for (const tema of ['claro', 'ouro']) { p = await nova('2026-12-30T11:15:00', { tema }); await limpo(p, `tema ${tema}`); await foto(p, 'tema-' + tema); await p.context().close(); } }
    await br.close();
}
(async () => { await Promise.all(PERFIS.map(perfil)); console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); })().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

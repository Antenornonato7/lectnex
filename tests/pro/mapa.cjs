// Mapa da bolsa e Movimentos do dia, na prévia com dados de demonstração: botões, contas, links e largura, em computador, Android e iPhone.
// Uso: node tests/pro/mapa.cjs http://localhost:8770 [pasta-prints] [computador|android|iphone]
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', OUT = process.argv[3], SO = process.argv[4];
const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, ver = (c, m, d) => c ? ok(m) : erro(m + (d !== undefined ? ': ' + JSON.stringify(d).slice(0, 300) : ''));
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit' || !/Executable doesn't exist/.test(e.message)) throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); opt = Object.assign({}, opt, { defaultBrowserType: 'chromium' }); }
    const c = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago' }, opt)), p = await c.newPage(), v = (x, m, d) => ver(x, `${nome}: ${m}`, d);
    p.on('pageerror', e => erro(`${nome}: erro na página: ${e.message}`));
    await p.route(/bcb\.gov\.br|brapi\.dev/, r => r.abort());
    // relógio logo depois da última atualização do arquivo: o resultado não depende da hora em que o teste roda
    const em = (await (await c.request.get(BASE + '/data/medidas.json')).json()).atualizado_em; await p.clock.setFixedTime(new Date(Date.parse(em) + 6e4));
    const ir = async h => { await p.goto(`${BASE}/index.html?t=${Math.random()}${h}`); await p.waitForSelector('#main .fx', { timeout: 15000 }); await p.waitForTimeout(700); };
    const foto = async n => { if (!OUT) return; await p.evaluate(() => { [...document.querySelectorAll('body *')].filter(e => !e.children.length && /proventos? lançado/.test(e.textContent) && !e.closest('#main')).forEach(e => e.remove()); }); await p.screenshot({ path: `${OUT}/${n}-${nome}.png` }); const vp = p.viewportSize(), al = await p.evaluate(() => { const t = document.querySelector('.tabbar'); if (t) t.style.display = 'none'; return document.documentElement.scrollHeight; }); await p.setViewportSize({ width: vp.width, height: Math.min(al, 7000) }); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/${n}-${nome}-inteira.png` }); await p.setViewportSize(vp); await p.evaluate(() => { const t = document.querySelector('.tabbar'); if (t) t.style.display = ''; }); };
    const passa = async t => { const d = await p.evaluate(() => ({ l: document.documentElement.scrollWidth - innerWidth, ruim: (document.querySelector('#main').innerText.match(/undefined|NaN|\bnull\b|Infinity/) || [])[0] || '' })); v(d.l <= 1 && !d.ruim, `${t} cabe na largura e sem valor quebrado`, d); };
    // Mapa
    await ir('#/mapa');
    const M = () => p.evaluate(() => ({ q: document.querySelectorAll('.fx-c').length, s: document.querySelectorAll('.fx-s').length, cores: new Set([...document.querySelectorAll('.fx-c')].map(e => e.style.background)).size, area: [...document.querySelectorAll('.fx-c')].reduce((a, e) => a + e.offsetWidth * e.offsetHeight, 0) / (document.querySelector('#fx-map').clientWidth * document.querySelector('#fx-map').clientHeight || 1), petr: (document.querySelector('.fx-c[href$="=PETR4"]') || {}).title, leg: document.querySelector('#fx-leg').innerText.replace(/\s+/g, ' '), tit: document.querySelector('#fx-map-t').innerText }));
    let m = await M(); v(m.q >= 65 && m.s >= 10 && m.area > .7, 'mapa do Ibovespa com uma peça por empresa', m); v(/Dia: [+−]?\d/.test(m.petr || ''), 'PETR4 com a variação do dia', m.petr); await passa('mapa');
    const pux = await p.evaluate(() => ({ n: document.querySelectorAll('.fx-pux').length, t: document.querySelector('#fx-pux .fx-n').innerText })), num = s => +s.replace(/\./g, '').replace('−', '-').replace('+', ''), sm = (pux.t.match(/somam ([+−]?[\d.]+) pontos; o índice andou ([+−]?[\d.]+)/) || []).slice(1).map(num);
    v(pux.n === 10 && sm.length === 2 && Math.abs(sm[0] - sm[1]) <= Math.max(400, Math.abs(sm[1]) * .35), 'quem puxou soma perto do que o índice andou', pux.t);
    const f = await p.evaluate(() => document.querySelector('#fx-for').innerText.match(/\d+/g).map(Number)); v(f[0] + f[1] <= 80 && f[0] + f[1] >= 60, 'força do pregão conta as ações do índice', f);
    await foto('1-mapa');
    for (const [k, r] of [['s1', /−6%.*\+6%/], ['m1', /12%/], ['a1', /40%/]]) { await p.click(`[data-per="${k}"]`); const n = await M(); v(r.test(n.leg) && n.petr !== m.petr, `período ${k} muda cores e legenda`, n.leg); }
    if (nome === 'computador') await foto('1b-mapa-ano');
    await p.click('[data-tam="pt"]'); m = await M(); v(m.q >= 70, 'peso no índice: um quadrado por código', m.q); await p.click('[data-gru="todas"]'); await p.click('[data-tam="ig"]'); m = await M(); v(m.q > 110, 'todas as ações, tamanho igual', m.q); await passa('mapa cheio');
    await p.click('[data-gru="cart"]'); m = await M(); v(m.q >= 1 && m.q < 40, 'só a carteira', m.tit); await p.click('[data-gru="lista"]'); await passa('minha lista');
    await p.click('[data-gru="ibov"]'); await p.click('[data-ver="lista"]'); v(await p.locator('#fx-map .fx-l').count() >= 70, 'ver como lista'); await foto('1c-mapa-lista'); await p.click('[data-ver="mapa"]'); await p.click('[data-tam="mc"]'); await p.click('[data-per="d1"]');
    await p.click('.fx-c[href$="=VALE3"]'); await p.waitForTimeout(1500); v(/tk=VALE3/.test(p.url()) && /VALE3/.test(await p.innerText('#main') + await p.inputValue('#fu-tk').catch(() => '')), 'tocar no quadrado abre a ação', p.url());
    // Movimentos
    await ir('#/fluxo'); await p.waitForTimeout(1500);
    const K = () => p.evaluate(() => [...document.querySelectorAll('#fx-cards .panel')].map(e => [e.dataset.c, e.querySelectorAll('.fx-l').length])); let k = await K(); v(k.length === 9 && k.slice(0, 2).every(x => x[1] === 5), 'nove listas, altas e baixas com 5', k); await passa('movimentos');
    const ord = await p.evaluate(() => [...document.querySelectorAll('[data-c="altas"] .num')].map(e => parseFloat(e.innerText.replace('+', '').replace(',', '.')))); v(ord.every((x, i) => x > 0 && (!i || x <= ord[i - 1])), 'altas em ordem', ord);
    v(/Força relativa/i.test(await p.innerText('#fx-din')) && /Captação/i.test(await p.innerText('#fx-din')) && /Venderam mais/i.test(await p.innerText('#fx-din')), 'captação, diretores e força relativa continuam na tela'); await p.waitForTimeout(400);
    // a tabela de força e o mapa têm de contar a mesma história: Ibovespa em 3 meses perto da média das ações pelo peso no índice (só com séries de verdade)
    const coe = await p.evaluate(async () => { if (!window.__DEMO_HIST) return null; const M = await (await fetch('data/medidas.json')).json(), f = k => { const L = Object.values(M.acoes).filter(x => x.pt && x[k] != null); return L.reduce((a, x) => a + x.pt * x[k], 0) / L.reduce((a, x) => a + x.pt, 0); }, l = [...document.querySelectorAll('#fx-din tr')].find(r => /^Ibovespa/.test(r.innerText)), n = [...l.querySelectorAll('.num')].map(e => parseFloat(e.innerText.replace('.', '').replace(',', '.').replace('−', '-'))); return { tab: n, mapa: [f('m1'), f('m3'), f('m6'), f('a1')], ate: document.querySelector('#fx-din').innerText.match(/ATÉ \d\d\/\d\d/i) }; });
    if (coe) v(Math.abs(coe.tab[0] - coe.mapa[0]) < 3 && Math.abs(coe.tab[1] - coe.mapa[1]) < 5, 'força relativa bate com o mapa em 1 e 3 meses', coe); if (coe) console.log('ok   ' + nome + ': conferência ' + JSON.stringify(coe)); await foto('2-movimentos');
    await p.click('[data-mais="altas"]'); k = await K(); v(k[0][1] > 5, 'ver mais abre a lista', k[0]); await p.click('.fx-chip[data-g="proventos"]'); k = await K(); v(k.length === 2 && await p.isHidden('#fx-din'), 'filtro de dividendos', k);
    await p.click('.fx-chip[data-g="tudo"]'); await p.click('[data-so]'); await passa('só as minhas'); const t = await p.innerText('#fx-mov-em'); v(/da sua lista e carteira/.test(t), 'só as minhas ações', t);
    if (nome === 'computador') { await p.evaluate(() => { document.documentElement.dataset.tema = 'claro'; document.documentElement.dataset.visual = ''; }); await p.click('[data-so]'); await foto('2b-movimentos-claro'); }
    await br.close();
}
Promise.all(PERFIS.filter(x => !SO || x[0] === SO).map(perfil)).then(() => { console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); }).catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

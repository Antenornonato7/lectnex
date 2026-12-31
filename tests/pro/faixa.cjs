// Faixa do topo do PRO com as mesmas cotações do quadro "O que está mexendo agora" (31/12/2026), em todas as telas: mesmo número, hora do preço parado,
// B3 fechada, fonte sem resposta e quantas vezes a fonte é consultada. Dados reais de 30/12/2026 (fixtures/fora-3012.json).
// Uso: node tests/pro/faixa.cjs http://localhost:8770
const pw = require('playwright'), Q = require('./fixtures/fora-3012.json'), N = require('./fixtures/noticias-3012.json'), MX = require('../../pro/mod-mexe.js');
const BASE = process.argv[2] || 'http://localhost:8770', falhas = [];
const fs = require('node:fs'), DIA = d => fs.readFileSync(`data/dias/${d}.json`, 'utf8'), P30 = JSON.parse(DIA('2026-12-30'));
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + JSON.stringify(d).slice(0, 500) : '')); if (!c) falhas.push(m); };
const T = s => Date.parse(s), H = 36e5, M = 6e4;
// Como o tempo passa neste teste (31/12/2026). A página desiste das leituras por prazo: 9 s no noticiário ao vivo e 12 s na reserva (puxar, em
// mod-noticias.js), 25 s nos arquivos de data/ (comPrazo, em pro.js), além de esperas de 4 s e 5 s. O relógio simulado corria em blocos de 30 s
// com 60 ms de pausa de verdade: esses prazos venciam em milésimos de tempo real e a página cancelava o pedido antes de a resposta voltar (de 84 a
// 121 pedidos cancelados por rodada, medido), e o que o teste lia dependia da pressa da máquina. O pulo (fastForward) dos outros testes não serve
// aqui: ele dispara cada relógio vencido uma vez só, e este teste conta quantas vezes a página consulta a fonte em meia hora.
// Agora o relógio da página fica parado (pauseAt) e só anda quando o teste manda, em passos de 3 s, menores que qualquer prazo da página, e só
// com a rede da página em silêncio (quieta): pedido feito num passo tem a resposta de volta antes do passo seguinte, e a hora que a página vê
// não depende de quanto tempo de verdade a máquina gastou. No fim de cada página o teste confere que nenhum pedido foi cancelado pelo prazo.
const PASSO = 3e3;
/* ---- sem navegador: a hora do preço e o ritmo das consultas */
{
    const t = T('2026-12-30T20:00:00-03:00');
    ver(MX.parado(t - 20 * M, t) === '' && MX.parado(t - 47 * M, t) === 'há 47 min' && MX.parado(t - 107 * M, t) === 'há 1h47' && MX.parado(t - 11 * H, t) === '09h00' && MX.parado(t - 26 * H, t) === '29/12 18h00' && MX.parado(null, t) === 'sem hora', 'preço parado: minutos, horas, hora do dia ou data',
        [MX.parado(t - 47 * M, t), MX.parado(t - 107 * M, t), MX.parado(t - 11 * H, t), MX.parado(t - 26 * H, t)]);
    const r = s => MX.ritmo(T(s + '-03:00')) / M;
    ver(r('2026-12-30T11:00:00') === 2 && r('2026-12-30T21:00:00') === 10 && r('2027-01-02T11:00:00') === 30 && r('2027-01-03T19:00:00') === 30 && r('2027-01-03T20:30:00') === 10 && r('2026-12-31T11:00:00') === 2, 'consulta de 2 em 2 min nas horas de mercado, 10 à noite, 30 no fim de semana');
}
const PERFIS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
const NOMES = { 'S&P 500': 'S&P 500 fut', Nasdaq: 'Nasdaq fut', EWZ: 'EWZ (Brasil em NY)', 'Dólar global': 'DXY', 'Petróleo': 'Brent', VIX: 'VIX' };
async function perfil([nome, motor, opt]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log('AVISO iphone: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); }
    const v = (c, m, d) => ver(c, `${nome}: ${m}`, d);
    // idades: há quantos minutos é o preço de cada código (padrão 11); acoes = hora do preço das ações da carteira
    const nova = async (quando, { idades = {}, falha = false, rota = 'central', acoes } = {}) => {
        const cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' }, opt)), p = await cx.newPage(), t = T(quando);
        p.on('pageerror', e => v(false, 'erro na página: ' + e.message));
        const q = Object.fromEntries(Object.entries(Q.cotacoes).map(([k, x]) => [k, [x[0], x[1], idades[k] > 1e6 ? idades[k] : t - (idades[k] || 11) * M]])); ['PETR4.SA', 'HGLG11.SA', 'ITUB4.SA'].forEach(k => { q[k] = [37.9, 1.1, acoes || t - 15 * M]; });
        const barras = k => ({ pts: P30[k].pontos.map(([h, x]) => [T(`2026-12-30T${h}:00-03:00`), x]).filter(x => x[0] <= t - 15 * M), prev: P30[k].anterior });
        await p.addInitScript(() => {   // pedidos da página em aberto (até o corpo ser lido) e os cancelados pelo prazo dela (a página não cancela por outro motivo)
            const R = window.__REDE = { n: 0, canc: [] }, f0 = window.fetch, arq = u => String((u && u.url) || u).replace(/[?#].*/, '').replace(/^.*\//, '');
            const conta = (q, u) => { R.n++; return q.then(x => { R.n--; return x; }, e => { R.n--; if (e && e.name === 'AbortError') R.canc.push(arq(u)); throw e; }); };
            window.fetch = function (u) { return conta(f0.apply(this, arguments).then(r => { for (const m of ['json', 'text', 'arrayBuffer', 'blob']) { const g = r[m].bind(r); r[m] = () => conta(g(), u); } return r; }), u); };
        });
        await p.addInitScript(([q, h, f, i]) => {
            window.__DEMO_INTRA = i; window.__DEMO_Q = q; window.__DEMO_HIST = h; window.__FALHA = f; window.__N = []; let S;
            Object.defineProperty(window, 'supabase', { configurable: true, get: () => S, set(x) { const cc = x.createClient; x.createClient = (...a) => { const c = cc(...a), inv = c.functions.invoke; c.functions.invoke = (n, o) => { const b = (o && o.body) || {}; if (n === 'cotacoes') window.__N.push([Date.now(), (b.simbolos || []).join(), !!(b.intraday || b.historico || b.velas)]); return n === 'cotacoes' && window.__FALHA && (window.__FALHA === 'tudo' || (b.simbolos || []).includes('ES=F')) ? Promise.resolve({ data: null, error: { message: 'fora do ar' } }) : inv(n, o); }; return c; }; S = x; } });
        }, [q, Q.historico, falha, { '^BVSP': barras('ibov'), 'BRL=X': barras('dolar') }]);
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        await p.route('https://raw.githubusercontent.com/**', r => r.fulfill({ json: N.depois, headers: { 'access-control-allow-origin': '*' } }));
        // arquivo dos pregões como ele estava na hora do teste; com a bolsa aberta, o dia sai das barras de 5 min, com 15 min de atraso
        const ult = quando < '2026-12-30T19' ? '2026-12-29' : '2026-12-30'; await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: { dias: ['2026-12-28', '2026-12-29', '2026-12-30'].filter(d => d <= ult) } }));
        for (const d of ['2026-12-29', '2026-12-30']) await p.route(`**/data/dias/${d}.json*`, r => r.fulfill({ body: DIA(d), contentType: 'application/json' }));
        await p.route('**/data/sinais.json*', r => r.fulfill({ json: { data: '2026-12-30', hora: '07:30', ativos: [['sp', -.02], ['nq', .2], ['ewz', .36], ['dxy', .07], ['brent', -4.29], ['vix', 1.35], ['brl', 0]].map(([id, x]) => ({ id, nome: id, var: x })) } }));
        await p.clock.install({ time: new Date(t - 1000) }); await p.clock.pauseAt(new Date(t)); await p.goto(`${BASE}/index.html#/${rota}`, { waitUntil: 'load' }); await anda(p, 3000); await p.waitForSelector('#main .page-h, #main .ct, #main .pg-tit', { state: 'attached', timeout: 20000 }); await anda(p, 1500);
        // pronta quando a faixa já traz as cotações de fora (ou, sem resposta da fonte, a leitura da manhã) e, na Central, o quadro tem as linhas
        await ate(p, async () => (await faixa(p)).some(x => x.n.startsWith('S&P')) && (rota !== 'central' || falha || await p.locator('.mx-f .mx-n b').count() > 0)); return p;
    };
    // espera, em tempo de verdade, as respostas que a página pediu (a rolagem simulada evita o encerramento por falta de uso)
    const quieta = async p => { for (const t0 = Date.now(); await p.evaluate(() => { document.dispatchEvent(new Event('scroll')); return window.__REDE.n; });) { if (Date.now() - t0 > 2e4) throw new Error(`${nome}: a rede da página não sossegou em 20 s`); await p.waitForTimeout(5); } };
    // passa ms no relógio da página; no fim, mais 8 voltas curtas para a tela que alterna espera e leitura terminar de se montar
    const anda = async (p, ms) => { for (let r = ms; r > 0; r -= PASSO) { await quieta(p); await p.clock.runFor(Math.min(r, PASSO)); } for (let i = 0; i < 8; i++) { await quieta(p); await p.clock.runFor(100); } await quieta(p); };
    // anda de 250 em 250 ms até a condição valer (no máximo n vezes)
    const ate = async (p, f, n = 40) => { for (let i = 0; i < n && !await f(); i++) await anda(p, 250); };
    // fim da página: nenhum pedido dela pode ter sido cancelado pelo prazo enquanto o relógio corria
    const fecha = async (p, m) => { const c = await p.evaluate(() => window.__REDE.canc); v(!c.length, `${m}: nenhum pedido cancelado pelo prazo da página`, c); await p.context().close(); };
    const vai = async (p, r) => { await p.evaluate(h => { location.hash = '#/' + h; }, r); await anda(p, 2500); if (r === 'central') await ate(p, () => p.locator('.mx-f .mx-n b').count()); };
    // cada item da faixa (a segunda metade é a cópia que faz a volta) e cada linha do quadro
    const faixa = p => p.evaluate(() => { const L = [...document.querySelectorAll('#faixa .faixa-in > span')].map(e => { const b = e.querySelector('b').textContent, s = e.querySelector('small'); return { n: b, q: s ? s.textContent : '', velho: e.classList.contains('velho'), t: e.textContent.slice(b.length).replace(s ? s.textContent : '', '').trim() }; }); return L.slice(0, L.length / 2); });
    const quadro = p => p.evaluate(() => [...document.querySelectorAll('.mx-f .mx-l')].filter(e => e.querySelector('.mx-n')).map(e => ({ n: e.querySelector('.mx-n b').textContent, t: e.querySelector('.mx-p').textContent + ' ' + e.querySelector('.mx-v').textContent })));
    const igual = async (p, m) => { const F = await faixa(p), D = (await quadro(p)).filter(x => NOMES[x.n]), dif = D.filter(x => { const f = F.find(y => y.n === NOMES[x.n]); return !f || f.t !== x.t; }); v(D.length === 6 && !dif.length, m, { dif, F }); return F; };
    const item = (F, n) => F.find(x => x.n.startsWith(n)) || {}, muda = (p, k, preco, va, quando) => p.evaluate(([k, a]) => { window.__DEMO_Q[k] = a; }, [k, [preco, va, quando]]);
    const nCot = (p, de = 0) => p.evaluate(de => window.__N.filter(x => x[1].includes('ES=F') && !x[2] && x[0] >= de).length, de);

    /* pregão aberto: mesmo número nas duas, em toda tela, e as duas mudam juntas */
    let p = await nova('2026-12-30T14:10:00-03:00'), F = await igual(p, 'pregão aberto: faixa e quadro com o mesmo preço e a mesma variação');
    v(item(F, 'S&P').t === '7.388 −0,91%' && !item(F, 'S&P').q && !F.some(x => x.velho) && item(F, 'Ibovespa').n === 'Ibovespa', 'com 11 min de atraso não há aviso de preço parado', F);
    await p.evaluate(() => { document.querySelector('.faixa-in').dataset.mesma = '1'; });
    for (const r of ['diario', 'patrimonio', 'painel-br', 'premarket']) { await vai(p, r); const G = await faixa(p); v(JSON.stringify(G.map(x => x.t)) === JSON.stringify(F.map(x => x.t)), `a mesma faixa na tela ${r}`, G); }
    const t1 = await p.evaluate(() => Date.now()); await muda(p, 'ES=F', 7401.25, -.72, t1 + 2 * M); await vai(p, 'diario'); await anda(p, 3 * M); F = await faixa(p);
    v(item(F, 'S&P').t === '7.401 −0,72%', 'preço novo entra na faixa sem trocar de tela', F); v(await p.evaluate(() => !!document.querySelector('.faixa-in').dataset.mesma), 'a faixa continua andando de onde estava');
    await vai(p, 'central'); await igual(p, 'de volta à Central, as duas continuam iguais');
    { const t = await p.evaluate(() => Date.now()); await muda(p, 'BZ=F', 84.1, -3.5, t + M); await anda(p, 4 * M); F = await igual(p, 'com a Central aberta, as duas mudam juntas'); v(item(F, 'Brent').t === '84,10 −3,50%', 'e é o preço novo', F); }
    { const t = await p.evaluate(() => Date.now()); await vai(p, 'diario'); await anda(p, 30 * M); const n = await nCot(p, t); v(n >= 10 && n <= 17, `meia hora numa tela sem o quadro: ${n} consultas (uma a cada 2 min)`); }
    { const s = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); v(s <= 0, 'a tela não rola para o lado', s); }
    await vai(p, 'visao'); { F = await faixa(p); const c = await p.evaluate(() => [...document.querySelectorAll('.m-calor .m-tile')].map(e => [e.querySelector('.n').textContent, e.querySelector('.v').textContent, e.textContent])), b = c.find(x => x[0].startsWith('Brent')) || []; v(c.length === 8 && b[1] === '84,10' && /^Ibovespa há /.test(c[0][0]) && !c.some(x => /pré-abertura/.test(x[2])), 'Visão geral: os blocos com os números da faixa', c); }
    await fecha(p, 'pregão aberto');

    /* a fonte para no meio do dia: o número fica, com o tempo parado */
    p = await nova('2026-12-30T14:10:00-03:00', { rota: 'diario' }); await p.evaluate(() => { window.__FALHA = 'tudo'; }); await anda(p, 26 * M); F = await faixa(p);
    v(item(F, 'S&P').t === '7.388 −0,91%' && /^há 3[5-9] min$/.test(item(F, 'S&P').q) && item(F, 'S&P').velho, 'fonte parada: o último preço fica, com "há X min"', F);
    v(/^há (3[6-9]|4\d) min$/.test(item(F, 'Ibovespa').q) && item(F, 'Ibovespa').velho, 'o Ibovespa também diz que parou', item(F, 'Ibovespa')); await fecha(p, 'fonte parada');

    /* a fonte não responde desde a abertura: a leitura das 7h30, com a hora dela */
    p = await nova('2026-12-30T14:10:00-03:00', { falha: true }); F = await faixa(p); v(item(F, 'S&P').t === '−0,02%' && item(F, 'S&P').q === '7h30' && item(F, 'S&P').velho, 'sem resposta: vale a leitura da manhã, com a hora', F);
    await p.evaluate(() => { window.__FALHA = false; }); await anda(p, 2 * M); await igual(p, 'a fonte volta e as duas mostram o preço de agora'); await fecha(p, 'sem resposta');

    /* noite: cada item com o próprio tempo parado */
    p = await nova('2026-12-30T21:51:00-03:00', { idades: { 'ES=F': 47, 'NQ=F': 47, 'BZ=F': 47, 'DX-Y.NYB': 107, EWZ: T('2026-12-30T18:00:00-03:00'), '^VIX': T('2026-12-30T18:15:00-03:00') } }); F = await igual(p, 'à noite: mesmos números');
    v(item(F, 'S&P').q === 'há 47 min' && item(F, 'DXY').q === 'há 1h47' && item(F, 'EWZ').q === 'há 3h51' && ['S&P', 'DXY', 'EWZ', 'VIX'].every(n => item(F, n).velho), 'à noite: cada preço diz há quanto tempo está parado', F);
    v(await p.evaluate(() => { const c = s => getComputedStyle(document.querySelector(s)).color; return c('.faixa-in .velho .neg, .faixa-in .velho .pos') === c('.faixa-in .velho b'); }), 'preço parado perde o verde e o vermelho');
    { const t = await p.evaluate(() => Date.now()); await vai(p, 'diario'); await anda(p, 30 * M); const n = await nCot(p, t); v(n >= 2 && n <= 4, `à noite, meia hora: ${n} consultas (uma a cada 10 min)`); } await fecha(p, 'noite');

    /* B3 fechada em dia de semana, com Nova York aberta */
    p = await nova('2026-12-31T12:00:00-03:00', { acoes: T('2026-12-30T18:05:00-03:00') }); F = await igual(p, '31/12, B3 fechada e Nova York aberta: mesmos números');
    // o dólar de 30/12 é provisório só enquanto o arquivo do pregão não traz o fechamento oficial (a Leitura do Dia seguinte grava): o teste segue o arquivo
    const dolar30 = 'Dólar 30/12' + (P30.dolar.oficial && P30.dolar.oficial.valor ? '' : ' (provisório)');
    v(item(F, 'Ibovespa').n === 'Ibovespa 30/12' && item(F, 'Dólar').n === dolar30 && !item(F, 'S&P').q && item(F, 'Carteira').n === 'Carteira Brasil 30/12', 'Ibovespa e carteira com a data do último pregão, lá fora com o preço de agora', F); await fecha(p, 'B3 fechada');

    /* fim de semana */
    p = await nova('2027-01-02T11:00:00-03:00', { idades: { 'ES=F': 17 * 60, EWZ: 17 * 60 }, rota: 'diario' }); F = await faixa(p); v(item(F, 'S&P').q === '01/01 18h00', 'sábado: preço de sexta com a data', item(F, 'S&P'));
    { const t = await p.evaluate(() => Date.now()); await anda(p, 30 * M); const n = await nCot(p, t); v(n <= 1, `sábado, meia hora: ${n} consulta(s)`); } await fecha(p, 'sábado');
    await br.close();
}
(async () => { await Promise.all(PERFIS.map(perfil)); console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); })().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

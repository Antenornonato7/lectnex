// WIN & WDO (30/12/2026): Mundo agora, Dias parecidos, Quando sai o dado e a mudança das abas para risco-diario.html.
// Confere: as três partes desenhadas no pregão aberto, no fim de semana e sem os arquivos ao vivo; as contas de Dias parecidos refeitas aqui
// por outro caminho; troca de período, de bolsa, de corte e de dado; endereços antigos; e que o diário anotado antes continua lá.
// Uso: servir a pasta do site e rodar `node tests/winwdo.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = p => JSON.parse(fs.readFileSync(p));
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
const PR = ler('data/pregoes.json').dias, RE = ler('data/reacoes.json').registros, seg = s => Math.floor(Date.parse(s) / 1000);
// um dia de exemplo com as seis bolsas às 13h de 29/12/2026, sem depender do que o robô gravou por último
const AGORA = '2026-12-29T13:00:00-03:00', S = (dia, abre, fecha, ate) => { const a = seg(abre), f = seg(fecha), n = Math.floor((Math.min(f, seg(ate)) - a) / 300); return { dia, abre: a, fecha: f, anterior: 1000, preco: 1000 + n / 10, pontos: Array.from({ length: n + 1 }, (_, i) => [i * 5, 1000 + i / 10]) }; };
const MUNDO = { atualizado_em: AGORA, bolsas: {
    toquio: S('2026-12-29', '2026-12-28T21:00:00-03:00', '2026-12-29T03:30:00-03:00', AGORA), xangai: S('2026-12-29', '2026-12-28T22:30:00-03:00', '2026-12-29T04:00:00-03:00', AGORA), euronext: S('2026-12-29', '2026-12-29T05:00:00-03:00', '2026-12-29T13:30:00-03:00', AGORA),
    ibov: S('2026-12-29', '2026-12-29T10:00:00-03:00', '2026-12-29T17:55:00-03:00', AGORA), nyse: S('2026-12-29', '2026-12-29T11:30:00-03:00', '2026-12-29T18:00:00-03:00', AGORA), nasdaq: S('2026-12-29', '2026-12-29T11:30:00-03:00', '2026-12-29T18:00:00-03:00', AGORA) } };
const D29 = ler('data/dias/2026-12-29.json'), NOT = { mercado: Object.assign({}, D29, { ibov: Object.assign({}, D29.ibov, { pontos: D29.ibov.pontos.filter(p => p[0] < '13:00') }) }), noticias: [], hoje: [] };
(async () => {
    const br = await chromium.launch(), erros = [];
    const nova = async (w, quando, vivo) => {
        const cx = await br.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        p.on('pageerror', e => erros.push(e.message));
        await p.route(/^https?:\/\/(?!localhost)/, r => { const u = r.request().url(); if (vivo && u.includes('/ao-vivo/mundo.json')) return r.fulfill({ json: MUNDO }); if (vivo && u.includes('/ao-vivo/noticias-agora.json')) return r.fulfill({ json: NOT }); return r.abort(); });
        await p.clock.install({ time: new Date(quando) }); return p;
    };
    const abre = async (p, u) => { await p.goto(`${BASE}/${u}`, { waitUntil: 'load' }); await p.waitForSelector('.ww-d-graf svg'); await p.waitForSelector('.ww-q-barras svg'); await p.waitForTimeout(300); };
    const tx = (p, s) => p.locator(s).first().innerText().then(t => t.replace(/\s+/g, ' ').trim());

    for (const w of [1280, 360]) {
        const p = await nova(w, AGORA, true), t = w < 500 ? 'celular' : 'computador'; await abre(p, 'futuros.html');
        ok(/^4 abertas ter 29\/12, 13h em Brasília$/.test(await tx(p, '#ww-abertas')), `${t}: quatro bolsas abertas às 13h`);
        ok(await p.locator('.ww-b .ww-ln').count() >= 6 && await p.locator('.ww-b').count() === 6, `${t}: as seis bolsas com linha`);
        const lado = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(lado[0] <= lado[1] + 1, `${t}: sem rolagem lateral`);
        // Dias parecidos: refaz a conta aqui. O dia de referência é o de hoje, das 10h às 12h55
        const ref = PR.find(x => x.d === '2026-12-29').p.slice(0, 36), eu = PR.filter(x => x.d < '2026-12-29').map(x => { let s = 0, k = 0; ref.forEach((v, i) => { if (v != null && x.p[i] != null) { s += (v - x.p[i]) ** 2; k++; } }); return [Math.sqrt(s / k), x.d]; }).sort((a, b) => a[0] - b[0]).slice(0, 5).map(x => x[1].slice(8) + '/' + x[1].slice(5, 7)).sort();
        const tela = (await p.locator('.ww-d-tab tbody strong').allInnerTexts()).map(x => x.slice(-5)).sort();
        ok(JSON.stringify(eu) === JSON.stringify(tela), `${t}: os cinco dias parecidos conferem com a conta refeita (${tela.join(', ')})`);
        ok(/de hoje, das 10h às 12h55, comparado com \d+ pregões/.test(await tx(p, '#ww-d-s')), `${t}: diz até que hora comparou`);
        await p.locator('#ww-d-corte button', { hasText: '11h' }).click(); ok(/às 11h/.test(await tx(p, '#ww-d-s')), `${t}: "Comparar até 11h" refaz a comparação`);
        // Quando sai o dado: próximo e média
        ok(/payroll/.test(await tx(p, '.ww-q-prox h3')) && /sexta, 08\/01, às 10h30/.test(await tx(p, '.ww-q-data')) && /^9 dias 21 horas (29|30) minutos$/.test(await tx(p, '#ww-q-conta')), `${t}: payroll em 9 dias, 21 horas e 30 minutos`);
        const L = RE.filter(r => r.tipo === 'payroll' && r.win != null).map(r => Math.abs(r.win)), md = (L.reduce((a, b) => a + b, 0) / L.length).toFixed(2).replace('.', ',');
        ok((await tx(p, '.ww-q-prox .ww-frase')).includes(md + '% no Ibovespa'), `${t}: média do payroll (${md}%) confere com data/reacoes.json`);
        await p.locator('#ww-q-tipos button', { hasText: 'Copom' }).click(); ok(/quarta, 27\/01, às 18h30/.test(await tx(p, '.ww-q-data')), `${t}: Copom em 27/01, 18h30`);
        await p.locator('.ww-q-hist [data-q="wdo"]').click(); ok(/no dólar/.test(await tx(p, '.ww-q-prox .ww-frase')) && /^Dólar/.test(await tx(p, '.ww-q-ht h3')), `${t}: troca para o dólar`);
        if (fs.existsSync('data/mundo-ano.json')) {
            await p.locator('[data-b="toquio"]').click(); ok(/^Tóquio e Ibovespa em um mês$/.test(await tx(p, '#ww-comp-t')), `${t}: tocar em Tóquio troca a comparação`);
            for (const k of ['5d', '1m', '1a']) { await p.locator(`[data-p="${k}"]`).click(); ok(await p.locator('.ww-b .ww-ln').count() === 6 && !/NaN|undefined/.test(await p.locator('#mundo').innerHTML()), `${t}: período ${k}`); }
        }
        await p.context().close();
    }
    { // sábado, sem nada ao vivo: mostra o último pregão e as cópias do site
        const p = await nova(1280, '2027-01-02T10:00:00-03:00', false); await abre(p, 'futuros.html');
        ok(!/de hoje/.test(await tx(p, '#ww-d-s')) && !/NaN|undefined/.test(await p.locator('main').innerText()), 'fim de semana sem arquivos ao vivo: usa o último pregão guardado');
        if (fs.existsSync('data/mundo.json')) ok(await tx(p, '#ww-abertas').then(x => /^Todas fechadas/.test(x)), 'fim de semana: todas fechadas');
        // um mês depois da última data que o site conhece: o calendário do ano seguinte entra aos poucos em data/proximos-dados.json, então a data não pode ser fixa
        const datas = fs.existsSync('data/proximos-dados.json') ? Object.values(ler('data/proximos-dados.json').datas || {}).flat().map(x => Date.parse(x)).filter(x => x > 0) : [];
        await p.clock.setFixedTime(new Date(Math.max(Date.parse('2027-12-20T10:00:00-03:00'), ...datas) + 30 * 864e5)); await p.reload(); await p.waitForSelector('.ww-q-barras svg');
        ok(/ainda não confirmada/.test(await tx(p, '.ww-q-data')), 'sem data futura no calendário: avisa em vez de inventar'); await p.context().close();
    }
    { // endereços antigos e anotações guardadas
        const p = await nova(1280, AGORA, true);
        for (const [de, para] of [['#risco', 'risco-diario.html#risco'], ['#diario', 'risco-diario.html#diario'], ['?ativo=WDO&cap=5000#risco', 'risco-diario.html?ativo=WDO&cap=5000#risco'], ['#vencimentos', 'risco-diario.html#vencimentos']]) {
            await p.goto(`${BASE}/futuros.html${de}`); await p.waitForURL('**/risco-diario.html**'); const u = p.url().replace(BASE + '/', ''), id = para.split('#')[1];
            ok(u === para && await p.locator('#' + id).isVisible(), `futuros.html${de} abre ${para}`);
        }
        await p.goto(`${BASE}/futuros.html?ver=wdo#placar`); ok(/futuros\.html\?ver=wdo#placar$/.test(p.url()), 'o link do gráfico (?ver=wdo#placar) continua em futuros.html');
        await p.goto(`${BASE}/risco-diario.html#registrar`); await p.waitForTimeout(400);
        ok(await p.locator('#diario').isVisible() && await p.locator('#fu-abas [aria-selected="true"]').innerText().then(x => /Diário/.test(x)), 'risco-diario.html#registrar abre o Diário');
        await p.goto(`${BASE}/risco-diario.html#risco`); await p.waitForTimeout(500); const y = await p.evaluate(() => [document.querySelector('header').getBoundingClientRect().bottom, document.getElementById('fu-abas').getBoundingClientRect(), document.getElementById('risco').getBoundingClientRect().top].map(v => typeof v === 'number' ? Math.round(v) : [Math.round(v.top), Math.round(v.bottom)]).flat());
        ok(y[1] >= y[0] - 1 && y[3] >= y[2], `as abas ficam visíveis embaixo do cabeçalho (${y.join(', ')})`); await p.context().close();
    }
    { // busca fora da home, sem nenhuma cotação de fora: o dólar é o do próprio site, e não a PTAX
        const p = await nova(1280, AGORA, false); await p.goto(`${BASE}/risco-diario.html`); await p.evaluate(() => LX.openPalette()); await p.waitForTimeout(1200);
        const l = await p.locator('#lx-palette-list [data-i]', { hasText: 'Dólar' }).first().innerText().then(x => x.replace(/\s+/g, ' ')); ok(/Dólar comercial R\$ \d,\d{3}/.test(l), `busca fora da home: ${l}`); await p.context().close();
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros[0] : ''));
    await br.close(); console.log(falhas ? `### ❌ WIN & WDO: ${falhas} falha(s)` : '### ✅ WIN & WDO: tudo certo'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error title=WIN & WDO::' + e.message); process.exit(1); });

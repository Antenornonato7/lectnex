// Revisão do payroll (revisao-payroll.html), 30/12/2026: resumo, próximo, gráfico, botões, tabela, o dia com as manchetes, ligação com WIN & WDO.
// Uso: servir a pasta do site e rodar `node tests/revisao.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), D = JSON.parse(fs.readFileSync('tests/dados/revisao-payroll.json', 'utf8')), N = D.vezes.length, C = JSON.parse(fs.readFileSync('tests/dados/revisao-cpi-eua.json', 'utf8')), I = JSON.parse(fs.readFileSync('tests/dados/revisao-ipca.json', 'utf8')), F = JSON.parse(fs.readFileSync('tests/dados/revisao-fomc.json', 'utf8'));
let falhas = 0; const ok = (c, t) => { console.log(`${c ? '✅' : '❌'} ${t}`); if (!c) { falhas++; console.log(`::error::${t}`); } };
(async () => {
    const b = await chromium.launch();
    const nova = async (w, h) => {
        const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block', reducedMotion: 'reduce' });
        await c.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        const p = await c.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message));
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        await p.route('**/data/revisao-payroll.json*', r => r.fulfill({ json: D })); await p.route('**/data/revisao-cpi-eua.json*', r => r.fulfill({ json: C })); await p.route('**/data/revisao-ipca.json*', r => r.fulfill({ json: I })); await p.route('**/data/revisao-fomc.json*', r => r.fulfill({ json: F }));
        await p.clock.setFixedTime(new Date('2026-12-30T11:30:00-03:00')); return p;
    };
    const abre = async (p, u) => { await p.goto(`${BASE}/${u}`, { waitUntil: 'load' }); await p.waitForSelector('#rv:not([data-espera])', { timeout: 15000 }); await p.waitForSelector('#rv-graf svg'); };
    for (const [tela, w, h] of [['computador', 1440, 900], ['tablet', 820, 1100], ['Android', 412, 839], ['iPhone', 390, 844], ['celular pequeno', 340, 640]]) {
        const p = await nova(w, h); await abre(p, 'revisao-payroll.html');
        ok(await p.evaluate(() => { window.scrollTo(400, 0); const r = window.scrollX; window.scrollTo(0, 0); return !r && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), `${tela}: nada passa da largura da tela`);
        ok(await p.locator(w < 1024 ? '#lx-tabbar a[aria-current="page"]' : '.lx-nav a[aria-current="page"]').innerText() === 'Notícias', `${tela}: a aba Notícias fica marcada`);
        ok(await p.locator('#rv-graf .rv-ln:not(.fechada)').count() === N && await p.locator('#rv-linhas tr').count() === N, `${tela}: ${N} linhas no gráfico e na tabela`);
        ok(await p.evaluate(() => [...document.querySelectorAll('.rv-tab th,.rv-tab td')].every(e => e.scrollWidth <= e.clientWidth + 8)), `${tela}: a tabela não corta número`);
        ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#dia .nt-pino')].map(e => e.getBoundingClientRect()); return r.every((a, i) => a.left >= 0 && a.right <= innerWidth && r.every((c, j) => i >= j || a.right <= c.left + .5 || c.right <= a.left + .5 || a.bottom <= c.top + .5 || c.bottom <= a.top + .5)); }), `${tela}: os números das manchetes não se cobrem`);
        ok(!p.erros.length, `${tela}: sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    }
    const p = await nova(1440, 900); await abre(p, 'revisao-payroll.html');
    ok(/sexta, 8\/1\/2027, às 10h30/.test(await p.innerText('#rv-prox')), 'próximo payroll: sexta, 8/1/2027, às 10h30');
    ok((await p.innerText('#rv-frase')).startsWith('Em 30 minutos, o dólar subiu nas 2 vezes com o payroll acima do esperado; com ele abaixo, caiu em 1 e ficou quase parado em 1.'), `resumo: ${await p.innerText('#rv-frase')}`);
    ok(await p.locator('#rv-graf .acima .rv-ln:not(.fechada)').count() === D.vezes.filter(v => v.surpresa === 'acima').length && await p.evaluate(() => getComputedStyle(document.querySelector('#rv-graf .acima')).color !== getComputedStyle(document.querySelector('#rv-graf .abaixo')).color), 'uma cor para acima e outra para abaixo');
    await p.hover('#rv-graf', { position: { x: 500, y: 200 } }); ok(await p.locator('.rv-dica span').count() === N, 'a mira mostra o valor de cada dia');
    await p.click('[data-ativo="ibov"]'); ok(/o Ibovespa/.test(await p.innerText('#rv-frase')) && await p.locator('#rv-graf .fechada').count() === D.vezes.filter(v => v.ibov_abertura).length && /antes de a Bolsa abrir/.test(await p.innerText('#rv-nota')), 'Ibovespa: resumo troca e a Bolsa fechada fica tracejada e explicada');
    const l = (await p.locator('#rv-linhas tr', { hasText: '4/12' }).innerText()).replace(/\s+/g, ' '); ok(/−6 mil 90 mil −0,44% −0,03% \+0,19%/.test(l), `tabela de 4/12: ${l}`);
    ok(/Ibovespa e do dólar à vista/.test(await p.innerText('main')) && /não prova que ele foi a causa/.test(await p.innerText('main')), 'os dois avisos estão na página');
    await p.click('[data-dia="2026-12-04"]'); ok(await p.locator('#dia .nt-pino').count() >= 8 && await p.locator('#dia .nt-pino').count() === await p.locator('#rv-manch li').count(), 'cada manchete tem o seu número no gráfico');
    ok(await p.$$eval('#rv-manch li a', L => L.every(a => /^https:/.test(a.href) && /noopener/.test(a.rel))), 'cada manchete leva à fonte');
    await p.click('[data-dia="2026-10-02"]'); ok(/Deste dia só temos os preços/.test(await p.innerText('#rv-manch')) && /2\/10/.test(await p.innerText('#rv-d-nome')), 'dia sem manchetes guardadas: a página avisa');
    await abre(p, 'revisao-payroll.html?dia=2026-11-06'); ok(await p.locator('[data-dia="2026-11-06"][aria-pressed="true"]').count() === 1, '?dia= abre o dia certo');
    await p.click('.rv-links a[href^="futuros.html"]'); await p.waitForSelector('.ww-q-rev'); ok(await p.locator('#ww-q-tipos [data-t="payroll"][aria-pressed="true"]').count() === 1, 'o link abre "Quando sai o dado" no payroll');
    ok(await p.getAttribute('.ww-q-rev', 'href') === 'revisao-payroll.html', 'e o quadro leva de volta'); await p.click('#ww-q-tipos [data-t="copom"]'); ok(await p.locator('.ww-q-rev').count() === 0, 'nos outros dados o link não aparece');
    await p.goto(`${BASE}/hoje.html`); ok(await p.locator('a.nt-rev[href="revisao-payroll.html"]').isVisible(), 'Notícias tem o atalho'); ok(!p.erros.length, `sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    // véspera e dia do payroll: a faixa de dado forte leva à página (e a dos outros dados continua na agenda)
    const ev = (tipo, evento) => ({ eventos: [{ data: '2027-01-08', hora: '10h30', pais: 'US', evento, importancia: 3, tipo, impacto: { wdo: 'volatil', win: 'volatil' } }] });
    for (const [tela, w] of [['computador', 1440], ['iPhone', 390], ['celular pequeno', 340]]) for (const [quando, agora] of [['na véspera à noite', '2027-01-07T20:00:00-03:00'], ['na véspera, no pregão', '2027-01-07T12:00:00-03:00'], ['5 min antes', '2027-01-08T10:25:00-03:00']]) {
        const f = await nova(w, 844); await f.clock.setFixedTime(new Date(agora)); await f.route('**/data/calendario.json*', r => r.fulfill({ json: ev('payroll', 'Payroll, criação de vagas (dez)') }));
        await f.goto(`${BASE}/sobre.html`); await f.waitForSelector('#lx-next .lx-mp-rev');
        const a = f.locator('#lx-next a[href="revisao-payroll.html"]'), r = await f.locator('#lx-next .lx-mp-rev').boundingBox();
        ok(await a.count() === 1 && r && r.x + r.width <= w && /Payroll/.test(await f.innerText('#lx-next')) && !f.erros.length, `${tela}, ${quando}: a faixa leva à revisão e "últimas vezes" cabe na tela`);
        if (w === 1440 && quando === 'na véspera à noite') { await a.click(); await f.waitForSelector('#rv:not([data-espera])'); ok(/revisao-payroll\.html$/.test(f.url()), 'o clique na faixa abre a página do payroll'); }
        await f.context().close();
    }
    const o = await nova(1440, 900); await o.clock.setFixedTime(new Date('2027-01-07T20:00:00-03:00')); await o.route('**/data/calendario.json*', r => r.fulfill({ json: ev('caged', 'Caged (dez)') }));
    await o.goto(`${BASE}/sobre.html`); await o.waitForSelector('#lx-next a'); ok(await o.getAttribute('#lx-next a', 'href') === 'semana/' && await o.locator('.lx-mp-rev').count() === 0, 'faixa de outro dado continua indo para a agenda'); await o.context().close();
    // página inicial (lá a faixa não aparece): o payroll da lista de eventos ganha o atalho, na véspera e no dia
    for (const [quando, agora] of [['na véspera', '2027-01-07T20:00:00-03:00'], ['no dia', '2027-01-08T09:00:00-03:00']]) {
        const h = await nova(390, 844); await h.clock.setFixedTime(new Date(agora)); await h.route('**/data/calendario.json*', r => r.fulfill({ json: ev('payroll', 'Payroll, criação de vagas (dez)') }));
        await h.goto(`${BASE}/index.html`); await h.waitForSelector('#ev-lista .lx-hm-rev');
        ok(await h.getAttribute('#ev-lista .lx-hm-rev', 'href') === 'revisao-payroll.html' && await h.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && !h.erros.length, `página inicial, ${quando}: o payroll da lista leva à revisão`); await h.context().close();
    }
    // CPI dos EUA (fase 2): a mesma página com outro dado e a cor neutra para o que veio em linha
    for (const [tela, w, h] of [['computador', 1440, 900], ['tablet', 820, 1100], ['Android', 412, 839], ['iPhone', 390, 844], ['celular pequeno', 340, 640]]) {
        const p = await nova(w, h); await abre(p, 'revisao-cpi.html');
        ok(await p.evaluate(() => { window.scrollTo(400, 0); const r = window.scrollX; window.scrollTo(0, 0); return !r && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), `CPI, ${tela}: nada passa da largura da tela`);
        ok(await p.locator(w < 1024 ? '#lx-tabbar a[aria-current="page"]' : '.lx-nav a[aria-current="page"]').innerText() === 'Notícias', `CPI, ${tela}: a aba Notícias fica marcada`);
        ok(await p.locator('#rv-graf .rv-ln:not(.fechada)').count() === C.vezes.length && await p.locator('#rv-linhas tr').count() === C.vezes.length, `CPI, ${tela}: ${C.vezes.length} linhas no gráfico e na tabela`);
        ok(await p.evaluate(() => [...document.querySelectorAll('.rv-tab th,.rv-tab td')].every(e => e.scrollWidth <= e.clientWidth + 8)), `CPI, ${tela}: a tabela não corta número`);
        ok(!p.erros.length, `CPI, ${tela}: sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    }
    const c = await nova(1440, 900); await abre(c, 'revisao-cpi.html');
    ok(/Próximo CPI: quarta, 13\/1\/2027, às 10h30/.test(await c.innerText('#rv-prox')), `próximo CPI: ${await c.innerText('#rv-prox')}`);
    ok(/com o CPI acima do esperado; com ele abaixo, .*; com ele perto, /.test(await c.innerText('#rv-frase')) && !/payroll/i.test(await c.innerText('#rv-frase')), `resumo do CPI: ${await c.innerText('#rv-frase')}`);
    ok(await c.locator('#rv-graf .linha .rv-ln:not(.fechada)').count() === C.vezes.filter(v => v.surpresa === 'em linha').length && await c.locator('#rv-leg span').count() === 3 && /● perto do esperado/.test(await c.innerText('#rv-t-nota')), 'o que veio em linha tem cor própria, legenda e nota');
    ok(!/payroll/i.test(await c.innerText('#rv h1') + await c.innerText('#rv-nota')) && /CPI, 10h30/.test(await c.innerText('#rv-d-graf')) && /Manchetes sobre o CPI/.test(await c.innerText('#rv-manch')), 'a página fala do CPI, não do payroll');
    ok(/Ibovespa e do dólar à vista/.test(await c.innerText('main')) && /não prova que ele foi a causa/.test(await c.innerText('main')), 'CPI: os dois avisos estão na página');
    ok(await c.locator('#dia .nt-pino').count() >= 1 && await c.locator('#dia .nt-pino').count() === await c.locator('#rv-manch li').count(), 'CPI: cada manchete tem o seu número no gráfico');
    await c.click('.rv-links a[href^="futuros.html"]'); await c.waitForSelector('.ww-q-rev'); ok(await c.locator('#ww-q-tipos [data-t="cpi-eua"][aria-pressed="true"]').count() === 1 && await c.getAttribute('.ww-q-rev', 'href') === 'revisao-cpi.html', 'CPI: o link abre "Quando sai o dado" no CPI, e o quadro leva de volta');
    await c.goto(`${BASE}/hoje.html`); ok(await c.locator('a.nt-rev[href="revisao-cpi.html"]').isVisible() && await c.locator('a.nt-rev').count() === 4, 'Notícias tem os atalhos');
    await c.goto(`${BASE}/revisao-payroll.html`); ok(await c.locator('.rv-links a[href="revisao-cpi.html"]').count() === 1, 'a página do payroll leva à do CPI'); ok(!c.erros.length, `CPI: sem erro de JavaScript ${c.erros.join(' | ')}`); await c.context().close();
    for (const [tela, w] of [['computador', 1440], ['Android', 412], ['iPhone', 390], ['celular pequeno', 340]]) for (const [quando, agora] of [['na véspera, no pregão', '2027-01-12T12:00:00-03:00'], ['5 min antes', '2027-01-13T10:25:00-03:00']]) {
        const f = await nova(w, 844); await f.clock.setFixedTime(new Date(agora)); await f.route('**/data/calendario.json*', r => r.fulfill({ json: { eventos: [{ data: '2027-01-13', hora: '10h30', pais: 'US', evento: 'Inflação ao consumidor — CPI (dez, BLS)', importancia: 3, tipo: 'cpi-eua', impacto: { wdo: 'volatil', win: 'volatil' } }] } }));
        await f.goto(`${BASE}/sobre.html`); await f.waitForSelector('#lx-next .lx-mp-rev'); const r = await f.locator('#lx-next .lx-mp-rev').boundingBox();
        ok(await f.locator('#lx-next a[href="revisao-cpi.html"]').count() === 1 && r && r.x + r.width <= w && !f.erros.length, `CPI, ${tela}, ${quando}: a faixa leva à revisão do CPI e cabe na tela`); await f.context().close();
    }
    // IPCA (fase 3): sai às 9h, com a Bolsa fechada; dois dias antigos não têm o dólar de antes das 9h
    const comLinha = I.vezes.filter(v => v.dolar.length > 1).length;
    for (const [tela, w, h] of [['computador', 1440, 900], ['tablet', 820, 1100], ['Android', 412, 839], ['iPhone', 390, 844], ['celular pequeno', 340, 640]]) {
        const p = await nova(w, h); await abre(p, 'revisao-ipca.html');
        ok(await p.evaluate(() => { window.scrollTo(400, 0); const r = window.scrollX; window.scrollTo(0, 0); return !r && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), `IPCA, ${tela}: nada passa da largura da tela`);
        ok(await p.locator(w < 1024 ? '#lx-tabbar a[aria-current="page"]' : '.lx-nav a[aria-current="page"]').innerText() === 'Notícias', `IPCA, ${tela}: a aba Notícias fica marcada`);
        ok(await p.locator('#rv-graf .rv-ln:not(.fechada)').count() === comLinha && await p.locator('#rv-linhas tr').count() === I.vezes.length, `IPCA, ${tela}: ${comLinha} linhas do dólar no gráfico e ${I.vezes.length} na tabela`);
        ok(await p.evaluate(() => [...document.querySelectorAll('.rv-tab th,.rv-tab td')].every(e => e.scrollWidth <= e.clientWidth + 8)), `IPCA, ${tela}: a tabela não corta número`);
        ok(!p.erros.length, `IPCA, ${tela}: sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    }
    const q = await nova(1440, 900); await abre(q, 'revisao-ipca.html');
    ok(/Próximo IPCA: terça, 12\/1\/2027, às 9h/.test(await q.innerText('#rv-prox')), `próximo IPCA: ${await q.innerText('#rv-prox')}`);
    ok(/com o IPCA/.test(await q.innerText('#rv-frase')) && !/payroll|CPI/i.test(await q.innerText('#rv-frase')), `resumo do IPCA: ${await q.innerText('#rv-frase')}`);
    ok(/ainda não guardava o dólar de antes das 9h/.test(await q.innerText('#rv-nota')) && await q.locator('#rv-graf .fechada').count() === 0, 'dólar: a nota diz por que dois dias não têm linha, e nada fica tracejado');
    const li = (await q.locator('#rv-linhas tr', { hasText: '9/10' }).innerText()).replace(/\s+/g, ' '); ok(/0,82% 0,76% — −0,28% \+0,47%/.test(li), `tabela de 9/10: ${li}`);
    await q.click('[data-ativo="ibov"]'); ok(await q.locator('#rv-graf .fechada').count() === I.vezes.length && /antes de a Bolsa abrir/.test(await q.innerText('#rv-nota')) && !/ainda não guardava/.test(await q.innerText('#rv-nota')), 'Ibovespa: as 4 vezes partem da abertura, tracejadas e explicadas');
    ok(/IPCA, 9h/.test(await q.innerText('#rv-d-graf')) && /Manchetes sobre o IPCA/.test(await q.innerText('#rv-manch')) && await q.locator('#dia .nt-pino').count() === await q.locator('#rv-manch li').count(), 'IPCA: o dia por dentro com as manchetes numeradas');
    await q.click('.rv-links a[href^="futuros.html"]'); await q.waitForSelector('.ww-q-rev'); ok(await q.locator('#ww-q-tipos [data-t="ipca"][aria-pressed="true"]').count() === 1 && await q.getAttribute('.ww-q-rev', 'href') === 'revisao-ipca.html', 'IPCA: o link abre "Quando sai o dado" no IPCA, e o quadro leva de volta');
    ok(!q.erros.length, `IPCA: sem erro de JavaScript ${q.erros.join(' | ')}`); await q.context().close();
    for (const [tela, w] of [['computador', 1440], ['Android', 412], ['celular pequeno', 340]]) {
        const f = await nova(w, 844); await f.clock.setFixedTime(new Date('2027-01-11T12:00:00-03:00')); await f.route('**/data/calendario.json*', r => r.fulfill({ json: { eventos: [{ data: '2027-01-12', hora: '09h', pais: 'BR', evento: 'IPCA de dezembro (IBGE)', importancia: 3, tipo: 'ipca', impacto: { wdo: 'volatil', win: 'volatil' } }] } }));
        await f.goto(`${BASE}/sobre.html`); await f.waitForSelector('#lx-next .lx-mp-rev'); const r = await f.locator('#lx-next .lx-mp-rev').boundingBox();
        ok(await f.locator('#lx-next a[href="revisao-ipca.html"]').count() === 1 && r && r.x + r.width <= w && !f.erros.length, `IPCA, ${tela}, na véspera: a faixa leva à revisão do IPCA e cabe na tela`); await f.context().close();
    }
    // Fed (fase 4): decisão de juros; a cor é pela decisão (subiu, manteve, cortou)
    for (const [tela, w, h] of [['computador', 1440, 900], ['tablet', 820, 1100], ['Android', 412, 839], ['iPhone', 390, 844], ['celular pequeno', 340, 640]]) {
        const p = await nova(w, h); await abre(p, 'revisao-fed.html');
        ok(await p.evaluate(() => { window.scrollTo(400, 0); const r = window.scrollX; window.scrollTo(0, 0); return !r && document.documentElement.scrollWidth <= document.documentElement.clientWidth; }), `Fed, ${tela}: nada passa da largura da tela`);
        ok(await p.locator(w < 1024 ? '#lx-tabbar a[aria-current="page"]' : '.lx-nav a[aria-current="page"]').innerText() === 'Notícias', `Fed, ${tela}: a aba Notícias fica marcada`);
        ok(await p.locator('#rv-graf .rv-ln:not(.fechada)').count() === F.vezes.length && await p.locator('#rv-linhas tr').count() === F.vezes.length, `Fed, ${tela}: ${F.vezes.length} linhas no gráfico e na tabela`);
        ok(await p.evaluate(() => [...document.querySelectorAll('.rv-tab th,.rv-tab td')].every(e => e.scrollWidth <= e.clientWidth + 8)), `Fed, ${tela}: a tabela não corta número`);
        ok(await p.evaluate(() => { const r = [...document.querySelectorAll('#dia .nt-pino')].map(e => e.getBoundingClientRect()); return r.every((a, i) => a.left >= 0 && a.right <= innerWidth && r.every((c, j) => i >= j || a.right <= c.left + .5 || c.right <= a.left + .5 || a.bottom <= c.top + .5 || c.bottom <= a.top + .5)); }), `Fed, ${tela}: os números das manchetes não se cobrem`);
        ok(!p.erros.length, `Fed, ${tela}: sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    }
    const fd = await nova(1440, 900); await abre(fd, 'revisao-fed.html');
    ok(/Próximo Fed: quarta, 27\/1\/2027, às 16h/.test(await fd.innerText('#rv-prox')), `próximo Fed: ${await fd.innerText('#rv-prox')}`);
    ok(/^Em 30 minutos, o dólar subiu nas 2 vezes com o Fed subindo os juros; com ele mantendo, ficou quase parado na única vez\./.test(await fd.innerText('#rv-frase')), `resumo do Fed: ${await fd.innerText('#rv-frase')}`);
    ok((await fd.innerText('#rv-leg')).replace(/\s+/g, ' ').trim() === 'Subiu os juros Manteve os juros' && /▲ subiu os juros, ▼ cortou, ● manteve/.test(await fd.innerText('#rv-t-nota')) && !/esperado\./.test(await fd.innerText('#rv-t-nota')), 'Fed: legenda e nota falam da decisão, não de surpresa');
    ok(/Em 9\/12 o Fed saiu às 16h: a linha vai até o fechamento do dia/.test(await fd.innerText('#rv-nota')), 'Fed: a nota explica a linha mais curta de 9/12');
    const lf = (await fd.locator('#rv-linhas tr', { hasText: '9/12' }).innerText()).replace(/\s+/g, ' '); ok(/Subiu 4,00–4,25% Alta \+0,18% \+0,32% −0,53%/.test(lf) && await fd.locator('.rv-tab thead th').nth(1).innerText() === 'Decisão', `tabela de 9/12: ${lf}`);
    ok(/Fed, 16h/.test(await fd.innerText('#rv-d-graf')) && /Manchetes sobre o Fed/.test(await fd.innerText('#rv-manch')) && await fd.locator('#dia .nt-pino').count() === await fd.locator('#rv-manch li').count(), 'Fed: o dia por dentro com as manchetes numeradas');
    await fd.click('.rv-links a[href^="futuros.html"]'); await fd.waitForSelector('.ww-q-rev'); ok(await fd.locator('#ww-q-tipos [data-t="fomc"][aria-pressed="true"]').count() === 1 && await fd.getAttribute('.ww-q-rev', 'href') === 'revisao-fed.html', 'Fed: o link abre "Quando sai o dado" no Fed, e o quadro leva de volta');
    ok(!fd.erros.length, `Fed: sem erro de JavaScript ${fd.erros.join(' | ')}`); await fd.context().close();
    for (const [tela, w] of [['computador', 1440], ['Android', 412], ['celular pequeno', 340]]) {
        const f = await nova(w, 844); await f.clock.setFixedTime(new Date('2027-01-27T15:55:00-03:00')); await f.route('**/data/calendario.json*', r => r.fulfill({ json: { eventos: [{ data: '2027-01-27', hora: '16h', pais: 'US', evento: 'Decisão de juros do Fed (FOMC)', importancia: 3, tipo: 'fomc', impacto: { wdo: 'volatil', win: 'volatil' } }] } }));
        await f.goto(`${BASE}/sobre.html`); await f.waitForSelector('#lx-next .lx-mp-rev'); const r = await f.locator('#lx-next .lx-mp-rev').boundingBox();
        ok(await f.locator('#lx-next a[href="revisao-fed.html"]').count() === 1 && r && r.x + r.width <= w && !f.erros.length, `Fed, ${tela}, 5 min antes: a faixa leva à revisão do Fed e cabe na tela`); await f.context().close();
    }
    const s = await nova(390, 844); await s.route('**/data/revisao-payroll.json*', r => r.fulfill({ status: 404, body: '' })); await s.goto(`${BASE}/revisao-payroll.html`); await s.waitForSelector('#rv:not([data-espera])');
    ok(/não chegaram agora/.test(await s.innerText('#rv-graf')) && !s.erros.length, 'sem o arquivo de preços, a página avisa'); await s.context().close();
    await b.close(); console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo'); process.exitCode = falhas ? 1 : 0;
})();

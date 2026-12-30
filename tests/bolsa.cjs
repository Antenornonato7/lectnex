// Bolsa (30/12/2026): força do dia, mapa de calor, sinais do dia e filtro de ações, e a ficha que abre ao tocar.
// Refaz aqui, por outro caminho, as contas do filtro e dos sinais a partir dos arquivos de dados e compara com a tela.
// Uso: servir a pasta do site e rodar `node tests/bolsa.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = n => JSON.parse(fs.readFileSync(`data/${n}.json`));
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
const TD = ler('bolsa-todas'), IB = ler('bolsa-ibov'), COT = ler('cotacoes'), AMP = ler('amplitude');
const num = t => parseFloat(t.replace(/[^\d,−-]/g, '').replace('−', '-').replace(',', '.'));
(async () => {
    const br = await chromium.launch(), erros = [];
    const nova = async (w, sem) => {
        const cx = await br.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago', hasTouch: w < 500 }), p = await cx.newPage();
        await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        p.on('pageerror', e => erros.push(e.message)); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
        if (sem) await p.route(new RegExp(sem), r => r.fulfill({ status: 404 })); return p;
    };
    const abre = async (p, u) => { await p.goto(`${BASE}/${u}`, { waitUntil: 'load' }); await p.waitForSelector('[data-mp]'); await p.waitForSelector('#bn-funil li'); await p.waitForTimeout(400); };
    const tx = (p, s) => p.locator(s).first().innerText().then(t => t.replace(/\s+/g, ' ').trim());
    // preço mais novo de cada ação: cotacoes.json vale quando é do mesmo dia ou mais novo
    const PRECO = {}; Object.entries(Object.assign({}, TD.acoes, IB.acoes)).forEach(([t, a]) => { const b = TD.acoes[t]; PRECO[t] = b && b.h > a.h ? b : a; });
    const bom = e => (e.vm || 0) * e.p >= 1e6;

    for (const w of [1280, 360]) {
        const p = await nova(w), t = w < 500 ? 'celular' : 'computador'; await abre(p, 'acoes.html');
        const lado = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(lado[0] <= lado[1] + 1, `${t}: sem rolagem lateral`);
        ok(!/NaN|undefined|null/.test(await p.locator('main').innerText()), `${t}: nenhum NaN, undefined ou null na tela`);
        const F = await tx(p, '#bn-forca'); ok(F.includes(`${AMP.sobem} sobem`) && F.includes(`${AMP.caem} caem`) && F.includes(`${AMP.acima_mm200} acima`), `${t}: barras de força iguais a data/amplitude.json`);
        // mapa: uma ação por empresa, cor e período
        const T = await p.locator('[data-mp]').evaluateAll(L => L.map(b => b.dataset.mp)), dono = {}; TD.empresas.forEach(e => e.tks.forEach(x => { dono[x] = e.tk; }));
        ok(T.length >= (w < 500 ? 45 : 60) && new Set(T.map(x => dono[x] || x)).size === T.length, `${t}: mapa com ${T.length} ações, uma por empresa`);
        const cx = await p.locator('#mp-box').boundingBox(), fora = await p.locator('[data-mp]').evaluateAll((L, c) => L.filter(b => { const r = b.getBoundingClientRect(); return r.right > c.r + 2 || r.bottom > c.b + 2; }).length, await p.locator('#mp-box').evaluate(b => { const r = b.getBoundingClientRect(); return { r: r.right, b: r.bottom }; }));
        ok(!fora && cx.width > 250, `${t}: nenhuma ação sai do mapa`);
        const antes = await p.locator('[data-mp="PETR4"]').getAttribute('aria-label'); await p.locator('#bn-per [data-p="m"]').click();
        ok(await p.locator('[data-mp="PETR4"]').getAttribute('aria-label') !== antes && /em um mês/.test(await tx(p, '#bn-m-s')), `${t}: Mês troca a variação`); await p.locator('#bn-per [data-p="d"]').click();
        await p.locator('[data-set="Bancos e financeiro"]').click(); const S = await p.locator('[data-mp]').count();
        ok(S > 10 && await p.locator('#bn-volta').isVisible() && await p.locator('[data-set]').count() === 0, `${t}: tocar no setor abre o setor inteiro (${S} ações)`); await p.locator('#bn-volta').click(); ok(await p.locator('[data-mp]').count() === T.length && !await p.locator('#bn-volta').isVisible(), `${t}: volta para todos os setores`);
        // sinais: ordem certa e sinal certo
        const Q = await p.locator('.bn-q').evaluateAll(L => L.map(q => [...q.querySelectorAll('li b')].map(b => b.innerText)));
        const cresce = l => l.every((x, i) => !i || num(l[i - 1]) >= num(x)); ok(Q.length === 5 && Q[0].every(x => x[0] === '+') && cresce(Q[0]) && Q[1].every(x => x[0] === '−') && cresce(Q[1].slice().reverse()) && cresce(Q[2]) && cresce(Q[3].slice().reverse()), `${t}: sinais do dia em ordem`);
        // filtro: refaz as contas
        const px = {}; (COT.mapa || []).concat(COT.outras || [], COT.itens || []).forEach(x => { px[x.ticker] = x.preco; }); const B = TD.empresas.filter(e => PRECO[e.tk] && bom(PRECO[e.tk]));
        const dy = e => TD.acoes[e.tk].div / (px[e.tk] || PRECO[e.tk].p) * 100, c1 = B.filter(e => e.cr > 10), c2 = c1.filter(e => e.al != null && e.al < 2), c3 = c2.filter(e => dy(e) > 4);
        const func = async () => (await p.locator('#bn-funil strong').allInnerTexts()).map(Number), conta = [B.length, c1.length, c2.length, c3.length], tela = await func();
        ok(tela.every((v, i) => Math.abs(v - conta[i]) <= 1), `${t}: funil ${tela.join(' › ')} confere com a conta refeita (${conta.join(' › ')})`);
        ok(await tx(p, '#bn-n') === `${tela[3]} empresas passaram`, `${t}: a lista conta o mesmo que o funil`);
        if (tela[3] > 8) await p.locator('#bn-mais').click(); const LI = await p.locator('#bn-lista [data-ac]').evaluateAll(L => L.map(b => b.dataset.ac)); ok(LI.length === tela[3] && new Set(LI.map(x => dono[x])).size === LI.length, `${t}: ${LI.length} linhas, uma por empresa`);
        for (const id of ['lucro', 'divida', 'div']) await p.locator('#bn-c-' + id).uncheck(); ok(JSON.stringify(await func()) === `[${tela[0]}]`, `${t}: sem critério, passam todas`);
        await p.locator('#bn-c-divida').check(); await p.locator('#bn-f-setor').selectOption('Bancos e financeiro'); const ban = await p.locator('#bn-lista [data-ac]').count(); ok(ban < 6, `${t}: Dívida baixa tira os bancos`);
        await p.locator('#bn-c-divida').uncheck(); await p.locator('#bn-f-setor').selectOption(''); await p.locator('#bn-ord').selectOption('dy'); const D = (await p.locator('#bn-lista li .v:nth-of-type(5) b, #bn-lista li .v:nth-child(5) b').allInnerTexts()).map(num); ok(D.length === 8 && D.every((v, i) => !i || D[i - 1] >= v), `${t}: ordena por dividendo`);
        // tocar abre a ficha
        await p.locator('.bn-q [data-ac]').first().click(); await p.waitForTimeout(900); const alvo = await p.locator('.bn-q [data-ac]').first().getAttribute('data-ac');
        ok(await tx(p, '#st-ticker') === alvo && new URL(p.url()).searchParams.get('ticker') === alvo && /R\$ \d/.test(await tx(p, '#st-price')), `${t}: tocar em ${alvo} abre a ficha com preço`);
        { const m = (await tx(p, '#peers-title')).match(/^(.*) ([+−]?[\d,]+%) ›$/), h = m && await p.locator(`[data-set="${m[1]}"] b`).allInnerTexts(); ok(m && (!h.length || Math.abs(num(h[0]) - num(m[2])) <= .06), `${t}: média do setor na ficha igual à do mapa (${m && m[0]})`); }
        const topo = await p.locator('#ficha').evaluate(e => e.getBoundingClientRect().top); ok(topo > -5 && topo < 460, `${t}: a tela vai até a ficha`); await p.context().close();
    }
    { // teclado no mapa e ação fora do Ibovespa
        const p = await nova(1280); await abre(p, 'acoes.html'); await p.locator('[data-mp][tabindex="0"]').focus(); const a = await p.evaluate(() => document.activeElement.dataset.mp); await p.keyboard.press('ArrowRight');
        const b = await p.evaluate(() => document.activeElement.dataset.mp); await p.keyboard.press('Enter'); await p.waitForTimeout(300); ok(b && a !== b && await tx(p, '#st-ticker') === b, 'teclado: setas andam no mapa e Enter abre a ação');
        const fora = TD.empresas.find(e => !IB.acoes[e.tk] && bom(TD.acoes[e.tk]) && !(COT.outras || []).some(x => x.ticker === e.tk)).tk; await abre(p, 'acoes.html?ticker=' + fora); await p.waitForTimeout(600);
        ok(/R\$ \d/.test(await tx(p, '#st-price')) && /%/.test(await tx(p, '#st-change')), `ação fora do Ibovespa (${fora}) tem preço e variação do dia`); await p.context().close();
    }
    { // links antigos
        const p = await nova(1280); for (const [h, alvo] of [['#mapa', '#mapa'], ['#todas', '#mapa'], ['#explorar', '#mapa'], ['#maiores', '#maiores'], ['#insiders', '#insiders'], ['#opcoes', '#opcoes'], ['#fluxo', '#fluxo']]) {
            await p.goto('about:blank'); await abre(p, 'acoes.html' + h); await p.waitForTimeout(500); const r = await p.locator(alvo).evaluate(e => [e.getBoundingClientRect().top, e.hidden]); ok(!r[1] && r[0] > -40 && r[0] < 500, `link antigo ${h} abre no lugar certo (${Math.round(r[0])} px)`); }
        await p.context().close();
    }
    { // sem os arquivos novos: a ficha continua e o mapa avisa
        const p = await nova(1280, 'data/bolsa-'); await p.goto(`${BASE}/acoes.html`, { waitUntil: 'load' }); await p.waitForTimeout(1500);
        ok(/não carregaram/.test(await tx(p, '#mp-box')) && /R\$ \d/.test(await tx(p, '#st-price')), 'sem os arquivos novos: avisa no mapa e a ficha ainda tem preço'); await p.context().close();
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

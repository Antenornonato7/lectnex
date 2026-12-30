// Busca do topo, página Ferramentas e endereços antigos (30/12/2026).
// Confere: abrir por tecla e botão, preços e atraso, contrato de WIN e WDO sem preço, resultados por tipo, contas rápidas, teclado, vistos por
// último, cada ?tab= de Ferramentas e para onde vão laboratorio.html, simulador.html e fluxo.html.
// Uso: servir a pasta do site e rodar `node tests/busca.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok   ' : 'ERRO ') + m); };
(async () => {
    const br = await chromium.launch(), cot = JSON.parse(fs.readFileSync('data/cotacoes.json')), petr = cot.itens.find(x => x.ticker === 'PETR4');
    const nova = async (tela, dados) => {
        const cel = tela === 'celular', cx = await br.newContext({ viewport: cel ? { width: 360, height: 740 } : { width: 1280, height: 900 }, isMobile: cel, hasTouch: cel, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' });
        await cx.addInitScript(d => { try { localStorage.setItem('lectnex-cookies', 'nao'); if (d && !localStorage.getItem('lectnex-recent')) localStorage.setItem('lectnex-recent', JSON.stringify(d)); } catch (_) { } }, dados);
        await cx.route(u => u.origin !== new URL(BASE).origin, r => r.abort());
        const p = await cx.newPage(); p.on('pageerror', e => ok(false, `${tela}: erro de JavaScript: ${e.message}`)); return p;
    };
    const lista = p => p.locator('#lx-palette-list'), digita = async (p, t) => { await p.fill('#lx-palette-input', t); await p.waitForTimeout(60); }, primeira = p => lista(p).locator('[data-i="0"]');

    for (const tela of ['computador', 'celular']) {
        const p = await nova(tela, [{ title: 'Simulador', href: 'simulador.html' }, { title: 'Renda fixa', href: 'laboratorio.html?tab=rf' }, { title: 'Lição', href: 'laboratorio.html?tab=academia&licao=A1' }]);
        await p.goto(`${BASE}/ferramentas.html`); await p.waitForTimeout(500);
        if (tela === 'celular') await p.locator('.lx-hbtn[aria-label^="Buscar"]').click(); else await p.keyboard.press('/');
        await p.waitForFunction(() => /fechamento|atraso|cotação d/.test(document.getElementById('lx-b-quando').textContent), null, { timeout: 5000 }).catch(() => { });
        ok(await p.evaluate(() => document.getElementById('lx-palette').open && document.activeElement.id === 'lx-palette-input'), `${tela}: abre com o cursor no campo`);
        const tx = await lista(p).innerText();
        ok(/IBOV/.test(tx) && /WIN[GJMQVZ]\d\d/.test(tx) && /WDO[A-Z]\d\d/.test(tx) && /pregões|pregão/.test(tx), `${tela}: índice e contratos vigentes`);
        ok(!/COMANDOS|ao vivo/i.test(tx) && !/simulador|academia|lição/i.test(tx), `${tela}: sem a parede de códigos, sem "ao vivo" e sem o que saiu`);
        ok(/fechamento de|atraso|cotação das? \d/.test(await p.textContent('#lx-b-quando'))   // com o pregão aberto: "cotação das 11h40", `${tela}: diz de quando são os preços`);
        ok(await lista(p).locator('a[href="ferramentas.html?tab=rf"]').count() === 1, `${tela}: visto por último antigo aponta para o endereço novo`);
        ok(await p.evaluate(() => { const c = document.querySelector('.lx-b-cx').getBoundingClientRect(), l = document.querySelector('.lx-b-lista'); return c.left >= 0 && c.right <= innerWidth && c.bottom <= innerHeight + 1 && l.scrollWidth <= l.clientWidth; }), `${tela}: cabe na tela`);
        await digita(p, 'petr4'); const r0 = await primeira(p).innerText();
        ok(/PETR4/.test(r0) && r0.includes(petr.preco.toFixed(2).replace('.', ',')), `${tela}: PETR4 com o preço do arquivo`);
        await p.context().close();
    }

    const p = await nova('computador');
    await p.goto(`${BASE}/sobre.html`); await p.waitForTimeout(400); await p.keyboard.press('Control+k'); await p.waitForTimeout(500);
    const casos = [['150 win', /R\$\s?30,00/], ['5,5 wdo 2', /R\$\s?110,00/], ['10000*1,5%', /= 150,00/], ['(130+20)/4', /= 37,5/], ['selic', /Selic: \d/], ['win', /Mini índice vigente: WIN/], ['cdi', /CDI: \d/],
        ['copom', /Próximo Copom/], ['banco do brasil', /BBAS3/], ['eletrobras', /AXIA/], ['alliar', /AALR3/], ['darf', /IR do day trade/], ['renda fixa', /Renda fixa/], ['vencimento', /Vencimentos WIN/], ['bazin', /Preço teto/], ['XPTO3', /XPTO3/], ['itau', /Itaú/]];
    for (const [q, re] of casos) { await digita(p, q); const t = await lista(p).locator('[data-i]').first().innerText().catch(() => ''); ok(re.test(t), `"${q}" → ${t.replace(/\s+/g, ' ').slice(0, 70)}`); }
    await digita(p, 'rolagem'); ok(/Glossário/.test(await lista(p).innerText()), 'glossário entra nos resultados');
    await digita(p, 'simulador de pregão'); ok(!/pregão \(replay\)|simulador\.html/i.test(await lista(p).innerHTML()), 'o simulador de pregão não aparece');
    await digita(p, 'zzzz'); ok(/Nada encontrado/.test(await p.innerText('.lx-b-lista')), 'busca sem resultado explica');
    await digita(p, 'petrobras'); await p.keyboard.press('ArrowDown');
    ok(await lista(p).locator('[data-i="1"]').getAttribute('aria-selected') === 'true' && await p.getAttribute('#lx-palette-input', 'aria-activedescendant') === 'lx-b-o1', 'seta para baixo escolhe a segunda linha');
    await digita(p, ''); await p.keyboard.press('Tab'); ok(await p.locator('[data-cat="acoes"]').getAttribute('aria-pressed') === 'true' && await lista(p).locator('[data-i]').count() > 200, 'Tab troca para Ações, com todas as do site');
    await p.keyboard.press('Escape'); ok(!await p.evaluate(() => document.getElementById('lx-palette').open), 'Esc fecha');
    await p.keyboard.press('/'); await digita(p, 'vale3'); await Promise.all([p.waitForURL(/acoes\.html\?ticker=VALE3/), p.keyboard.press('Enter')]); ok(true, 'Enter abre a ação');
    await p.waitForTimeout(500); await p.keyboard.press('/'); await p.waitForTimeout(300); ok(/Vistos por último[\s\S]*VALE3/.test(await lista(p).innerText()), 'a ação aberta entra em vistos por último');

    // Links da busca e da página Ferramentas existem
    const cmds = await p.evaluate(() => LX.paletteItems.map(x => x[2])); await p.goto(`${BASE}/ferramentas.html`);
    const links = await p.$$eval('.ft-c', L => L.map(a => a.getAttribute('href'))); ok(links.length === 7, `Calculadoras lista ${links.length} itens`);
    for (const h of new Set([...cmds, ...links])) { const [f, id] = h.split(/[?#]/), arq = f.endsWith('/') ? f + 'index.html' : f; if (!fs.existsSync(arq) || (h.includes('#') && !fs.readFileSync(arq, 'utf8').includes(`id="${h.split('#')[1]}"`))) ok(false, `link sem destino: ${h}`); }
    for (const [t, nome] of [['trade', 'Compra e venda'], ['proventos', 'Dividendos'], ['valuation', 'Preço teto'], ['rf', 'Renda fixa']]) {
        await p.goto(`${BASE}/ferramentas.html?tab=${t}`); await p.waitForTimeout(200);
        ok((await p.textContent('h1')).startsWith(nome) && await p.locator('#lab-panel-' + t).isVisible() && !await p.locator('.ft-lista').isVisible(), `?tab=${t} abre ${nome}`);
    }
    // Endereços antigos
    for (const [de, para] of [['laboratorio.html', /ferramentas\.html$/], ['laboratorio.html?tab=trade', /ferramentas\.html\?tab=trade$/], ['laboratorio.html?tab=proventos&ticker=PETR4', /ferramentas\.html\?tab=proventos&ticker=PETR4$/], ['laboratorio.html?tab=valuation', /tab=valuation$/],
        ['laboratorio.html?tab=rf', /tab=rf$/], ['laboratorio.html?tab=academia&licao=A1', /glossario\.html$/], ['laboratorio.html?licao=C2', /glossario\.html$/], ['laboratorio.html#glossario', /glossario\.html$/], ['simulador.html', /ferramentas\.html$/], ['simulador.html?dia=2026-12-03&ativo=win', /ferramentas\.html$/], ['fluxo.html', /ferramentas\.html$/]]) {
        await p.goto('about:blank'); await p.goto(`${BASE}/${de}`).catch(() => { }); await p.waitForURL(para, { timeout: 4000 }).catch(() => { }); ok(para.test(p.url()), `${de} → ${p.url().replace(BASE + '/', '')}`);
    }
    await br.close();
    console.log(falhas ? `${falhas} FALHA(S)` : 'BUSCA E FERRAMENTAS OK'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO ' + e.message); process.exit(1); });

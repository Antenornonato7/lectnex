// Menu lateral do PRO estreito, com 64 px (31/12/2026): em tela de 1024 a 1279 px, ou recolhido pelo botão. No visual Terminal os módulos são só texto e
// apareciam cortados ("V…", "P…"): 19 dos 23 itens. Agora fica um ícone por grupo da área, com o nome ao passar o mouse, e os módulos do grupo seguem
// nas abas da página. Confere também que todo ícone tem nome para leitor de tela (nos três temas) e que o menu largo continua com a lista.
// Uso: node tests/pro/menu.cjs http://localhost:8770
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', falhas = [];
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + JSON.stringify(d).slice(0, 600) : '')); if (!c) falhas.push(m); };
const PERFIS = [['Chrome', 'chromium', ['terminal', 'claro', 'ouro']], ['Safari', 'webkit', ['terminal']]];
// De 1279 para 1280 px o menu passa de 64 para 216 px e a área útil encolhe 152 px: é quando o gráfico da tela Patrimônio, desenhado com a largura da
// caixa, segurava a coluna aberta e a página rolava para o lado. O mesmo acontecia ao expandir o menu ou estreitar a janela (conferidos mais abaixo).
const LARGURAS = [1024, 1100, 1279, 1280, 1440];

// o que o menu mostra: itens visíveis, quantos com o nome cortado, quantos sem nome, ícones de grupo e lista de módulos
const mede = () => {
    const s = document.getElementById('side'), vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, it = [...s.querySelectorAll('button, a')].filter(vis);
    const nome = e => (e.getAttribute('aria-label') || [...e.querySelectorAll('span')].filter(vis).map(x => x.textContent).join(' ')).trim();
    return {
        menu: Math.round(s.getBoundingClientRect().width), itens: it.length, sobra: document.documentElement.scrollWidth - innerWidth,
        cortados: it.filter(e => [e, ...e.querySelectorAll('span')].some(x => vis(x) && x.scrollWidth > x.clientWidth + 1)).map(e => e.textContent.trim()),
        semNome: it.filter(e => !nome(e)).map(e => e.id || e.className), baixos: it.filter(e => e.getBoundingClientRect().height < 36).map(nome),
        grupos: [...s.querySelectorAll('.t-grp')].filter(vis).map(e => (e.getAttribute('aria-current') ? '*' : '') + nome(e)), lista: [...s.querySelectorAll('.t-itens .item')].filter(vis).length,
        abas: document.querySelectorAll('#main .abas-cart a').length
    };
};

async function perfil([nav, motor, temas]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log('AVISO Safari: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); }
    for (const tema of temas) {
        const v = (c, m, d) => ver(c, `${nav}, tema ${tema}: ${m}`, d), T = tema === 'terminal';
        const cx = await br.newContext({ locale: 'pt-BR', serviceWorkers: 'block', viewport: { width: LARGURAS[0], height: 800 } }), p = await cx.newPage();
        p.on('pageerror', e => v(false, 'erro na página: ' + e.message));
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        const abre = async rota => { await p.goto(`${BASE}/index.html?tema=${tema}#/${rota}`, { waitUntil: 'load' }); await p.waitForSelector('#main .page-h, #main .ct, #main .pg-tit', { state: 'attached', timeout: 20000 }); await p.waitForFunction(() => document.querySelectorAll('#side button').length > 2 && document.querySelectorAll('#main .abas-cart a').length > 1, null, { timeout: 15000 }); await p.waitForTimeout(900); };
        const recolhe = () => p.evaluate(() => document.getElementById('side-recolher').click());

        for (const [rota, grupos] of [['diario', ['Mercado', '*Trading']], ['patrimonio', ['*Patrimônio']]]) {
            await p.setViewportSize({ width: LARGURAS[0], height: 800 }); await abre(rota);
            const M = {}; for (const w of LARGURAS) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(150); M[w] = await p.evaluate(mede); }
            const E = [1024, 1100, 1279].map(w => M[w]), L = [1280, 1440].map(w => M[w]);
            v(E.every(m => m.menu === 64 && !m.cortados.length && !m.semNome.length && !m.baixos.length && m.sobra <= 0), `${rota}, de 1024 a 1279 px: menu de 64 px, nenhum nome cortado, todo ícone com nome e pelo menos 36 px de altura`, E);
            v(L.every(m => m.menu > 200 && !m.semNome.length && m.sobra <= 0), `${rota}, de 1280 px para cima: menu largo, todo item com nome`, L);
            if (T) v(E.every(m => JSON.stringify(m.grupos) === JSON.stringify(grupos) && !m.lista && m.abas > 1), `${rota}, menu estreito: um ícone por grupo (${grupos.join(', ').replace('*', '')}), o atual marcado, e os módulos nas abas da página`, E.map(m => [m.grupos, m.lista, m.abas]));
            if (T) v(L.every(m => !m.grupos.length && m.lista > 8), `${rota}, menu largo: a lista de módulos, sem os ícones de grupo`, L.map(m => [m.grupos, m.lista]));
            // recolhido pelo botão, em tela larga: o mesmo menu estreito
            await recolhe(); await p.waitForTimeout(300); const R = await p.evaluate(mede);
            v(R.menu === 64 && !R.cortados.length && !R.semNome.length && (!T || (JSON.stringify(R.grupos) === JSON.stringify(grupos) && !R.lista)), `${rota}, recolhido em 1440 px: só ícones, todos com nome, nenhum cortado`, R);
            await recolhe(); await p.waitForTimeout(300); const D = await p.evaluate(mede);
            v(D.menu > 200 && (!T || (!D.grupos.length && D.lista > 8)), `${rota}: expandir traz o menu largo de volta`, D);
            // a área útil encolhe de dois jeitos (expandir o menu num notebook de 1300 px, estreitar a janela): a página não pode rolar para o lado
            await p.setViewportSize({ width: 1300, height: 800 }); await recolhe(); await p.waitForTimeout(400); await recolhe(); await p.waitForTimeout(400); const X = await p.evaluate(mede);
            await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(400); const Y = await p.evaluate(mede);
            v(X.menu > 200 && X.sobra <= 0 && Y.menu === 64 && Y.sobra <= 0, `${rota}: expandir o menu em 1300 px e estreitar a janela para 1100 px não fazem a página rolar para o lado`, [X.sobra, Y.sobra]);
        }
        if (T) {
            // o ícone leva ao grupo, e o nome aparece ao passar o mouse
            await p.setViewportSize({ width: 1100, height: 800 }); await abre('diario');
            await p.hover('#side .t-grp[aria-label="Mercado"]'); await p.waitForTimeout(200);
            v(await p.evaluate(() => { const t = document.querySelector('.side-tip'); return !!t && !t.hidden && t.textContent === 'Mercado'; }), 'passar o mouse no ícone mostra o nome do grupo');
            await p.click('#side .t-grp[aria-label="Mercado"]'); await p.waitForTimeout(1500); const m = await p.evaluate(mede), h = await p.evaluate(() => location.hash);
            v(h === '#/market' && JSON.stringify(m.grupos) === JSON.stringify(['*Mercado', 'Trading']) && m.abas > 1 && !m.cortados.length, 'clicar no ícone de Mercado abre o Mercado, com as abas dos módulos dele', { h, m });
            // menu largo: nome que não cabe mostra-se inteiro ao passar o mouse
            await p.setViewportSize({ width: 1440, height: 800 }); await abre('patrimonio');
            const longo = await p.evaluate(() => { const e = [...document.querySelectorAll('#side .item')].find(x => { const s = x.querySelector('span'); return s.scrollWidth > s.clientWidth + 1; }); return e ? e.dataset.go : ''; });
            if (longo) { await p.hover(`#side .item[data-go="${longo}"]`); await p.waitForTimeout(200); v(await p.evaluate(() => { const t = document.querySelector('.side-tip'); return !!t && !t.hidden && t.textContent.length > 12; }), 'menu largo: nome que não coube aparece inteiro ao passar o mouse'); }
            await p.hover('#side .item:not(.ativo)'); await p.waitForTimeout(200);
            if (longo !== await p.evaluate(() => document.querySelector('#side .item:not(.ativo)').dataset.go)) v(await p.evaluate(() => document.querySelector('.side-tip').hidden), 'menu largo: nome que coube não ganha balão');
        }
        // Ícones dos módulos (01/01/2027): um desenho próprio para cada um, e os favoritos no menu estreito (antes sumiam, porque não tinham ícone)
        await p.setViewportSize({ width: 1440, height: 900 });
        const FAV = ['diario', 'patrimonio', 'macro'];
        for (const id of FAV) { await abre(id); await p.evaluate(() => (document.getElementById('fav-topo') || document.getElementById('fav-mod')).click()); await p.waitForTimeout(250); }
        await abre('diario');
        const favs = () => p.evaluate(() => [...document.querySelectorAll('#side .fav-est button')].filter(e => e.getBoundingClientRect().width > 0).map(e => ({ id: e.dataset.go, nome: e.getAttribute('aria-label'), svg: !!e.querySelector('svg'), atual: e.getAttribute('aria-current') })));
        v(!(await favs()).length, 'menu largo: os ícones soltos dos favoritos não aparecem (vale a lista com nomes)');
        if (T) {
            const semIco = [], vistos = new Set(); for (const r of ['patrimonio', 'diario']) { await abre(r);   /* nunca a mesma tela duas vezes: o Safari recarrega e a demonstração perde os favoritos */ (await p.evaluate(() => [...document.querySelectorAll('#side .item')].map(e => [e.dataset.go, !!e.querySelector('svg'), (() => { const s = e.querySelector('span'); return s.scrollWidth > s.clientWidth + 1; })()]))).forEach(([id, tem, corta]) => { vistos.add(id); if (!tem || corta) semIco.push(id); }); }
            v(vistos.size === 33 && !semIco.length, 'menu largo: os 33 módulos de Day Trade e Patrimônio com ícone e nome inteiro', { n: vistos.size, semIco });
        }
        await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(300); const f = await favs(), mf = await p.evaluate(mede);
        v(f.map(x => x.id).join() === FAV.join() && f.every(x => x.svg && x.nome) && f[0].atual === 'page' && !mf.cortados.length && !mf.semNome.length && mf.sobra <= 0, 'menu estreito: os favoritos aparecem como ícones, na ordem, com nome e o atual marcado', { f, mf });
        if (T) v(await p.evaluate(() => document.querySelectorAll('#side .cat.ativo').length) === 1, 'menu estreito: um destaque só, no favorito aberto');
        await p.hover('#side .fav-est [data-go="macro"]'); await p.waitForTimeout(200);
        v(await p.evaluate(() => { const t = document.querySelector('.side-tip'); return !t.hidden && t.textContent.startsWith('Agenda e juros'); }), 'passar o mouse no favorito mostra o nome');
        await p.click('#side .fav-est [data-go="macro"]'); await p.waitForTimeout(900); v(await p.evaluate(() => location.hash) === '#/macro', 'clicar no favorito abre o módulo');
        // celular: a folha "Mais" lista os módulos de todas as áreas; nenhum sem desenho, nenhum desenho repetido
        await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('[data-tb="mais"]').click()); await p.waitForTimeout(400);
        const c = await p.evaluate(() => { const L = [...document.querySelectorAll('#mais-body .mais-grade [data-go]')], d = {}, rep = []; L.forEach(e => { const k = (e.querySelector('svg') || {}).innerHTML || ''; if (d[k] && d[k] !== e.dataset.go) rep.push([d[k], e.dataset.go]); d[k] = e.dataset.go; });
            return { n: new Set(L.map(e => e.dataset.go)).size, sem: L.filter(e => !e.querySelector('svg') || e.querySelector('svg').innerHTML.includes('r="3"></circle>') && e.querySelector('svg').children.length === 1).map(e => e.dataset.go), rep, baixos: L.filter(e => e.getBoundingClientRect().height < 44).length, fora: L.filter(e => e.querySelector('span').scrollWidth > e.querySelector('span').clientWidth + 1).map(e => e.dataset.go), sobra: document.documentElement.scrollWidth - innerWidth }; });
        v(c.n >= 50 && !c.sem.length && !c.rep.length && !c.baixos && !c.fora.length && c.sobra <= 0, 'celular, folha Mais: todo módulo com desenho próprio, nome inteiro e 44 px de toque', c);
        await cx.close();
    }
    await br.close();
}
(async () => { await Promise.all(PERFIS.map(perfil)); console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); })().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

// Barra de cima do PRO no computador (31/12/2026): nada nela empurra a página para o lado, em nenhuma largura de 861 px para cima, com e sem o aviso
// "dados das 14h15" (que entra quando a rede cai ou a atualização demora) e com o texto mais comprido do selo do pregão (segunda de Carnaval).
// O aviso é provocado de dois jeitos: a rede cai (aparelho sem internet) e os dados param com a rede ligada (as leituras de data/ não chegam).
// O aviso é um botão: o clique nele tenta atualizar na hora.
// Antes, o aviso tirava da tela os botões de Configurações e da conta em telas de até 1550 px, e o tests/pro/faixa.cjs falhava de vez em quando.
// Barra de baixo (até 1023 px): o Fit é um link e os outros quatro itens são botões; os cinco têm de ter o mesmo desenho. Entre 861 e 1023 px o
// Fit ficava com ícone e texto lado a lado, no alto, porque a regra dessa faixa só valia para os botões.
// Uso: node tests/pro/barra.cjs http://localhost:8770
const pw = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8770', falhas = [];
const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (!c && d !== undefined ? ': ' + JSON.stringify(d).slice(0, 600) : '')); if (!c) falhas.push(m); };
// as viradas de regra do pro.css (860/861, 1023/1024, 1139/1140, 1280/1281, 1365/1366, 1439/1440, 1599/1600) e as telas mais comuns
const LARGURAS = [861, 900, 960, 1023, 1024, 1100, 1120, 1139, 1140, 1180, 1280, 1281, 1320, 1365, 1366, 1400, 1439, 1440, 1470, 1512, 1536, 1599, 1600, 1728, 1920];
const DIAS = [['pregão aberto', '2026-12-30T09:05:00-03:00', /^WIN\/WDO aberto · fecha em 9h20$/], ['segunda de Carnaval', '2027-02-08T12:00:00-03:00', /^Sem pregão hoje · volta qua 10\/02 13h$/]];
const PERFIS = [['Chrome', 'chromium', ['terminal', 'claro', 'ouro']], ['Safari', 'webkit', ['terminal']]];

// o que passa da tela: a página inteira e cada item visível da barra
const mede = () => {
    const w = innerWidth, fora = [];
    for (const e of document.querySelectorAll('.topbar > *, .top-actions > *')) { const r = e.getBoundingClientRect(); if (r.width > 0 && (r.right > w + .5 || r.left < -.5)) fora.push(`${e.id || e.className} vai de ${Math.round(r.left)} a ${Math.round(r.right)}`); }
    const selo = document.querySelector('#pregao span'), aviso = document.getElementById('conexao'), busca = document.getElementById('search-open').getBoundingClientRect();
    return { sobra: document.documentElement.scrollWidth - w, fora, selo: selo.getBoundingClientRect().width > 0, cortado: selo.scrollWidth > selo.clientWidth + 1, aviso: aviso.hidden ? '' : aviso.innerText.trim(), busca: Math.round(busca.width) };
};

// o desenho de cada item da barra de baixo: ícone em cima, texto embaixo, tudo no mesmo lugar dentro do item
const formas = () => [...document.querySelectorAll('#tabbar > *')].map(e => {
    const r = e.getBoundingClientRect(), s = getComputedStyle(e), g = e.querySelector('svg').getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(e.lastChild); const x = t.getBoundingClientRect();
    return [s.display, s.flexDirection, s.fontSize, 'topo ' + Math.round(r.top), 'altura ' + Math.round(r.height), 'ícone ' + Math.round(g.width) + '×' + Math.round(g.height) + ' a ' + Math.round(g.top - r.top) + ' do topo e ' + Math.round(g.left + g.width / 2 - r.left - r.width / 2) + ' do meio', 'texto a ' + Math.round(x.top - r.top) + ' do topo e ' + Math.round(x.left + x.width / 2 - r.left - r.width / 2) + ' do meio'].join(', ');
});

async function perfil([nome, motor, temas]) {
    let br; try { br = await pw[motor].launch(); } catch (e) { if (motor !== 'webkit') throw e; console.log('AVISO Safari: sem WebKit aqui, conferido no Chromium'); br = await pw.chromium.launch(); }
    for (const tema of temas) for (const [dia, quando, texto] of DIAS) {
        const v = (c, m, d) => ver(c, `${nome}, tema ${tema}, ${dia}: ${m}`, d);
        const cx = await br.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', viewport: { width: 1440, height: 900 } }), p = await cx.newPage();
        p.on('pageerror', e => v(false, 'erro na página: ' + e.message));
        await p.route(u => !u.href.startsWith(BASE), r => r.abort());
        await p.clock.install({ time: new Date(quando) });
        await p.goto(`${BASE}/index.html?tema=${tema}#/diario`, { waitUntil: 'load' }); await p.clock.runFor(4000);
        await p.waitForSelector('#main .page-h, #main .ct, #main .pg-tit', { state: 'attached', timeout: 20000 });
        // a tela abre antes dos números: espera a faixa de cotações, que só entra com eles (sem isso, cortar a rede aqui daria "offline", sem a hora)
        const espera = async (f, vezes = 60) => { for (let i = 0; i < vezes; i++) { if (await p.evaluate(f)) return true; await p.clock.runFor(500); await p.waitForTimeout(100); } return false; };
        v(await espera(() => document.querySelectorAll('#faixa .faixa-in > span').length > 0), 'os números chegam');
        const selo = await p.evaluate(() => document.querySelector('#pregao span').textContent);
        v(texto.test(selo), 'o selo do pregão traz o texto esperado', selo);

        const varre = async comAviso => {
            const ruins = [], M = {};
            for (const w of LARGURAS) {
                await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(60);
                const m = M[w] = await p.evaluate(mede);
                if (m.sobra > 0 || m.fora.length || (comAviso ? !/^dados\sdas\s\d\d:\d\d$/i.test(m.aviso) : m.aviso)) ruins.push({ largura: w, ...m });
            }
            return { ruins, M };
        };
        let R = await varre(false);
        v(!R.ruins.length, `sem aviso, a barra cabe nas ${LARGURAS.length} larguras de 861 a 1920 px`, R.ruins);
        // tela de 1600 px para cima: o texto do selo aparece inteiro; abaixo de 1366 fica só a bolinha (no tema Terminal)
        v([1600, 1728, 1920].every(w => R.M[w].selo && !R.M[w].cortado), 'em tela larga o selo do pregão aparece inteiro', [1600, 1728, 1920].map(w => R.M[w]));
        if (dia === 'pregão aberto') v([1366, 1440, 1512].every(w => R.M[w].selo && !R.M[w].cortado), 'em notebook (1366, 1440, 1512) o selo de dia de pregão aparece inteiro', [1366, 1440, 1512].map(w => R.M[w]));
        if (tema === 'terminal') v(!R.M[1320].selo && R.M[1320].busca >= 150, 'entre 1281 e 1365 px fica a bolinha do selo e a busca inteira', R.M[1320]);

        // barra de baixo, no celular e em meia tela: os cinco itens (quatro botões e o link do Fit) com o mesmo alinhamento e a mesma altura
        if (tema === 'terminal' && dia === 'pregão aberto') {
            const tortos = [];
            for (const w of [390, 860, 861, 900, 1023]) {
                await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(60);
                const f = await p.evaluate(formas);
                if (f.length !== 5 || new Set(f).size !== 1) tortos.push({ largura: w, itens: f });
            }
            v(!tortos.length, 'na barra de baixo os cinco itens têm o mesmo alinhamento e a mesma altura em 390, 860, 861, 900 e 1023 px', tortos);
        }

        await cx.setOffline(true); v(await espera(() => /\d\d:\d\d/.test(document.getElementById('conexao').hidden ? '' : document.getElementById('conexao').textContent), 20), 'sem rede, o aviso diz de que horas são os números');
        R = await varre(true);
        v(!R.ruins.length, `com o aviso "dados das…", a barra cabe nas ${LARGURAS.length} larguras`, R.ruins);
        v([1024, 1280, 1366, 1440].every(w => /^dados das/i.test(R.M[w].aviso)), 'o aviso aparece por inteiro no computador', [1024, 1440].map(w => R.M[w].aviso));
        v(R.M[1920].selo && !R.M[1920].cortado, 'em 1920 px cabem o selo inteiro e o aviso', R.M[1920]);

        // a rede volta: o aviso sai e a barra fica como antes
        await cx.setOffline(false); v(await espera(() => document.getElementById('conexao').hidden), 'a rede volta e o aviso sai');
        await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(60); const fim = await p.evaluate(mede);
        v(fim.sobra <= 0 && !fim.fora.length && fim.selo, 'sem o aviso, o texto do selo volta', fim);

        // os dados param com a rede ligada (era este o estado em que o tests/pro/faixa.cjs falhava de vez em quando): as leituras de data/ deixam de
        // chegar e, na atualização seguinte, o aviso "Sem atualizar desde…" entra sozinho. O texto do selo não muda nada aqui: basta o dia de pregão.
        if (dia === 'pregão aberto') {
            await p.route('**/data/**', r => r.abort());
            const parou = () => !document.getElementById('conexao').hidden && /sem atualizar desde \d\d:\d\d/i.test((document.getElementById('rede') || {}).textContent || '');
            let seg = 0; for (; seg < 900 && !await p.evaluate(parou); seg += 30) { await p.evaluate(() => document.dispatchEvent(new Event('scroll'))); await p.clock.runFor(3e4); await p.waitForTimeout(100); }
            v(await p.evaluate(parou), 'dados parados com a rede ligada: o aviso "Sem atualizar desde…" entra sozinho em até 15 min', seg);
            R = await varre(true);
            v(!R.ruins.length, `com os dados parados, a barra cabe nas ${LARGURAS.length} larguras`, R.ruins);
            v([1280, 1366, 1440, 1536, 1920].every(w => R.M[w] && R.M[w].sobra <= 0 && /^dados das/i.test(R.M[w].aviso)), 'e a tela não rola para o lado em 1280, 1366, 1440, 1536 e 1920 px, com o aviso inteiro', [1280, 1366, 1440, 1536, 1920].map(w => R.M[w]));

            // o selo é um botão: o clique nele faz o mesmo que "Tentar agora". Com os dados de volta, atualiza na hora, sem esperar a próxima tentativa
            // do terminal. O clique e a leitura vão na mesma chamada: com a resposta rápida, o "Atualizando…" duraria menos que a ida e volta do teste.
            await p.unroute('**/data/**');
            const bt = await p.evaluate(() => {
                const c = document.getElementById('conexao'), r = c.getBoundingClientRect(), x = r.left + r.width / 2, toca = y => !!(document.elementFromPoint(x, y) || document.body).closest('#conexao');
                const antes = { tag: c.tagName, nome: c.getAttribute('aria-label'), toque: toca(r.top - 10) && toca(r.bottom + 10), icone: !!c.querySelector('svg') }; c.click();
                return { ...antes, aviso: (document.getElementById('rede') || {}).textContent || '', ocupado: c.getAttribute('aria-busy') };
            });
            v(bt.tag === 'BUTTON' && /^Dados das \d\d:\d\d: atualizar agora$/.test(bt.nome) && bt.toque && bt.icone, 'o selo é um botão, com nome, ícone e área de toque de pelo menos 40 px de altura', bt);
            v(/^Atualizando…/.test(bt.aviso) && bt.ocupado === 'true', 'um clique no selo começa a atualizar na hora', bt);
            v(await espera(() => document.getElementById('conexao').hidden && !document.getElementById('rede'), 20), 'e, com os dados de volta, o aviso sai sozinho');
        }
        await cx.close();
    }
    await br.close();
}
(async () => { await Promise.all(PERFIS.map(perfil)); console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo'); process.exit(falhas.length ? 1 : 0); })().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

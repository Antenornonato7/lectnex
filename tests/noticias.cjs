// Aba Notícias (hoje.html), 30/12/2026: agrupamento por assunto, menu, gráfico, lista, outro dia e falta de dados.
// Uso: servir a pasta do site e rodar `node tests/noticias.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs'), N = require('../assets/lectnex-noticias.js');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), ler = p => JSON.parse(fs.readFileSync(p, 'utf8'));
let falhas = 0; const ok = (c, t) => { console.log(`${c ? '✅' : '❌'} ${t}`); if (!c) { falhas++; console.log(`::error::${t}`); } };

// 1) agrupar, sem navegador
const nomes = { BBAS3: 'Banco do Brasil ON', AXIA3: 'Axia (ex-Eletrobras) ON', B3SA3: 'B3 ON', MGLU3: 'Magazine Luiza ON', PETR4: 'Petrobras PN', PETR3: 'Petrobras ON' };
const de = (titulo, tickers = []) => (N.assuntoDe({ titulo, tickers }, nomes) || {}).nome;
[['Lula comunica troca no comando do Banco do Brasil', ['BBAS3'], 'Banco do Brasil'], ['Axia Energia aprova resgate', ['AXIA3'], 'Axia'], ['Ibovespa avança com apoio de Petrobras e bancos', ['PETR4'], 'Petróleo?'],
    ['32 ativos mais que dobram volume de negociação na B3; Ibovespa fica fora', ['B3SA3'], 'Ibovespa'], ['Ouro recua com avanço do dólar e dos rendimentos dos Treasuries', [], 'Ouro'], ['Petróleo cai com dólar forte', [], 'Petróleo'],
    ['Dólar abre em alta após ataque dos EUA a Cuba', [], 'Geopolítica e tarifas'], ['Dólar fecha em queda de 0,03%', [], 'Dólar'], ['Taxas do Tesouro caem após duas altas', [], 'Juros futuros'], ['Uma receita de bolo', [], undefined]]
    .forEach(([t, tk, quer]) => { const r = de(t, tk); ok(quer === 'Petróleo?' ? r === 'Ibovespa' : r === quer, `assunto de "${t.slice(0, 52)}": ${r}`); });
const it = (hora, titulo, impacto = 'medio', tickers = [], ibov30 = 0.1) => ({ hora, titulo, impacto, tickers, ibov30, dolar30: 0 });
const g = N.assuntosDoDia([it('16:00', 'Ouro fecha em queda'), it('07:00', 'BBAS3 está barata?', 'medio', ['BBAS3'], null), it('11:34', 'Troca no Banco do Brasil', 'medio', ['BBAS3']), it('12:00', 'Desemprego recua a 5%', 'alto'), it('09:10', 'Dólar abre estável')].map(x => x.hora === '07:00' ? { ...x, dolar30: null } : x), nomes, 5);
ok(g.map(x => x.nome).join() === 'Dólar,Banco do Brasil,Emprego,Ouro', `ordem pela hora com o mercado aberto: ${g.map(x => x.nome)}`);
ok(g[1].principal.titulo === 'Troca no Banco do Brasil' && g[1].ini === '07:00' && g[1].itens.length === 2, 'a manchete do assunto é a do pregão, e a conta inclui a da manhã');
ok(N.assuntosDoDia([], nomes, 5).length === 0 && N.assuntosDoDia(ler('data/dias/2026-12-29.json').marcadores, nomes, 5).length === 5, 'dia vazio e dia real');
ok(N.niveis([10, 20, 60, 65, 200], 30).join() === '0,1,0,1,0', 'números do gráfico não se cobrem');
const pt = ler('data/pauta.json'); ok(pt.pregoes.length === 10 && pt.temas.every(t => t.dias.length === 10 && t.cinco === t.dias.slice(-5).reduce((a, b) => a + b, 0)), 'data/pauta.json: 10 pregões e a soma dos 5 últimos');

// 2) página
// os arquivos que os robôs trocam todo dia ficam parados em 29/12, senão o teste muda de resultado sozinho
const F = ler('tests/dados/noticias-2026-12-29.json'), D29 = ler('data/dias/2026-12-29.json'), IND = { dias: ler('data/dias/indice.json').dias.filter(d => d <= '2026-12-29') };
const VIVO = { mercado: D29, noticias: [], hoje: F.hoje };
const ate = (m, h) => ({ ...m, ibov: { ...m.ibov, pontos: m.ibov.pontos.filter(p => p[0] <= h) }, dolar: { ...m.dolar, oficial: undefined, pontos: m.dolar.pontos.filter(p => p[0] <= h) }, marcadores: m.marcadores.filter(x => x.hora <= h) });
(async () => {
    const b = await chromium.launch();
    const nova = async (w, h, agora, vivo) => {
        const c = await b.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block', reducedMotion: 'reduce' });
        await c.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        const p = await c.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message));
        await p.route(u => !u.href.startsWith(BASE), r => r.request().url().includes('/ao-vivo/noticias-agora') && vivo ? r.fulfill({ json: vivo }) : r.abort());
        await p.route(/\/data\/(cotacoes|acoes-dia|pauta|dias\/indice)\.json/, r => { const n = r.request().url().match(/data\/(.+?)\.json/)[1]; return r.fulfill({ json: n === 'dias/indice' ? IND : F[n] }); });
        await p.clock.setFixedTime(new Date(agora)); return p;
    };
    const abre = async (p, u) => { await p.goto(`${BASE}/${u}`, { waitUntil: 'load' }); await p.waitForSelector('#nt:not([data-espera])', { timeout: 15000 }); await p.waitForTimeout(150); };
    for (const [tela, w, h] of [['computador', 1440, 900], ['tablet', 820, 1100], ['celular', 390, 844], ['celular pequeno', 340, 640]]) {
        const p = await nova(w, h, '2026-12-30T05:00:00-03:00', VIVO); await abre(p, 'hoje.html');
        const nav = p.locator(w < 1024 ? '#lx-tabbar a' : '.lx-nav a');
        ok(await nav.count() === 5 && await nav.last().innerText() === 'Notícias' && await nav.last().getAttribute('href') === 'hoje.html' && await nav.last().getAttribute('aria-current') === 'page', `${tela}: Notícias é a quinta aba e está marcada`);
        ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tela}: nada passa da largura da tela`);
        ok(await p.locator('.nt-assuntos li').count() === 5 && await p.locator('.nt-pino').count() >= 4, `${tela}: cinco assuntos e os números no gráfico`);
        ok(await p.evaluate(() => { const r = [...document.querySelectorAll('.nt-pino')].map(e => e.getBoundingClientRect()), G = document.getElementById('nt-graf').getBoundingClientRect(); return r.every((a, i) => a.left >= G.left - 1 && a.right <= G.right + 1 && r.every((c, j) => i >= j || a.right <= c.left + .5 || c.right <= a.left + .5 || a.bottom <= c.top + .5 || c.bottom <= a.top + .5)); }), `${tela}: os números não se cobrem nem saem do gráfico`);
        ok(await p.evaluate(() => [...document.querySelectorAll('.nt-a-t strong,.nt-l-t strong,.nt-p-t strong,.nt-chip')].filter(e => e.offsetParent).every(e => e.scrollWidth <= e.clientWidth + 1)), `${tela}: nenhum título cortado de lado`);
        // assunto aberto, com a ação no gráfico, e o Voltar do aparelho
        await p.locator('.nt-assuntos a', { hasText: 'Banco do Brasil' }).click(); await p.waitForSelector('.nt-itens');
        const t = await p.innerText('#nt-painel');
        ok(/Banco do Brasil/.test(t) && /BBAS3 no dia/.test(t) && await p.locator('.nt-itens li').count() >= 4 && /BBAS3/.test(await p.innerText('#nt-nome')), `${tela}: o assunto abre com as manchetes e o gráfico da ação`);
        ok(/14,92/.test(await p.innerText('#nt-nome')) && /\+2,54%/.test(t), `${tela}: BBAS3 com o preço depois do leilão de fechamento, igual ao da home`);
        ok(await p.$$eval('.nt-itens a', L => L.every(a => /^https:/.test(a.href) && a.target === '_blank' && /noopener/.test(a.rel))), `${tela}: cada manchete leva à fonte`);
        await p.goBack(); await p.waitForSelector('.nt-assuntos'); ok(/Ibovespa/.test(await p.innerText('#nt-nome')), `${tela}: Voltar traz os assuntos e o Ibovespa`);
        ok(!p.erros.length, `${tela}: sem erro de JavaScript ${p.erros.join(' | ')}`); await p.context().close();
    }
    const p = await nova(1440, 900, '2026-12-30T05:00:00-03:00', VIVO); await abre(p, 'hoje.html');
    ok(/168\.225/.test(await p.innerText('#nt-nome')) && /\+0,7[34]%/.test(await p.innerText('#nt-nome')), `Ibovespa de 29/12: ${await p.innerText('#nt-nome')}`);
    const val = async i => (await p.$$eval('#nt-lista li', (L, i) => L.map(l => l.querySelectorAll('.nt-l-v')[i].lastElementChild.textContent), i)).map(x => x === '—' ? -1 : Math.abs(parseFloat(x.replace('−', '-').replace(',', '.'))));
    const dec = v => v.every((x, i) => !i || v[i - 1] >= x); ok(dec(await val(0)), 'lista: maior movimento do Ibovespa primeiro');
    await p.click('[data-serie="dolar"]'); ok(/Dólar/.test(await p.innerText('#nt-nome')) && dec(await val(1)), 'com o Dólar no gráfico, a lista segue o dólar');
    await p.click('[data-ordem="hora"]'); await p.click('#nt-mais'); const hs = await p.$$eval('.nt-l-h', L => L.map(e => e.textContent)); ok(hs.length > 20 && hs.every((x, i) => !i || hs[i - 1] >= x), `mais recentes: ${hs.length} manchetes em ordem`);
    await p.click('#nt-alto'); ok(await p.$$eval('#nt-lista li', L => L.length > 0 && L.every(l => l.querySelector('em'))), 'só alto impacto');
    ok(await p.$$eval('#nt-pauta a', L => L.length >= 8 && L.every(a => /manchetes\.html#\w+$/.test(a.getAttribute('href')))), 'do que se fala leva ao arquivo');
    await p.selectOption('#nt-dia', '2026-12-09'); await p.waitForFunction(() => document.querySelector('[data-dia="2026-12-09"][aria-pressed="true"]')); ok(await p.getAttribute('#nt-arq-dia', 'href') === 'manchetes/2026-12-09.html' && !/BBAS3 no dia/.test(await p.innerText('#nt-painel')), 'outro dia: assuntos e resumo daquele pregão, sem cotação de outro dia');
    await abre(p, 'hoje.html?dia=2026-12-17'); ok(await p.locator('[data-dia="2026-12-17"][aria-pressed="true"]').count() === 1, 'endereço antigo ?dia= abre o pregão certo');
    await p.fill('.nt-arq input', 'payroll'); await Promise.all([p.waitForURL(/manchetes\.html\?q=payroll/), p.press('.nt-arq input', 'Enter')]); await p.waitForSelector('#mc-lista li'); ok(/payroll/i.test(await p.innerText('#mc-lista')), 'a busca abre o arquivo já filtrado');
    ok(await p.locator('.lx-nav a[aria-current="page"]').innerText() === 'Notícias', 'o arquivo também marca a aba Notícias'); await p.context().close();
    // pregão aberto, manhã antes da abertura e sem noticiário ao vivo
    const a = await nova(390, 844, '2026-12-29T11:50:00-03:00', { mercado: ate(D29, '11:45'), noticias: [], hoje: [] }); await abre(a, 'hoje.html');
    ok(/Hoje/.test(await a.innerText('#nt-dias')) && await a.locator('.nt-assuntos li').count() >= 3 && !a.erros.length, 'pregão aberto: hoje, com os assuntos até agora'); await a.context().close();
    const m = await nova(1440, 900, '2026-12-30T08:00:00-03:00', { mercado: D29, noticias: [], hoje: ['Dólar deve abrir em queda', 'Ouro sobe na Ásia', 'Inflação na agenda de hoje'].map((titulo, i) => ({ titulo, url: 'https://exemplo.com/' + i, fonte: 'Teste', impacto: 'medio', tickers: [], publicado: `2026-12-30T07:0${i}-03:00` })) }); await abre(m, 'hoje.html');
    ok(/começa às 10h/.test(await m.innerText('#nt-graf')) && await m.locator('.nt-assuntos li').count() === 3 && !m.erros.length, 'antes da abertura: as manchetes da manhã, e o gráfico diz quando começa'); await m.context().close();
    const s = await nova(390, 844, '2026-12-30T05:00:00-03:00', null); await s.route('**/data/{noticias-agora,pauta,cotacoes,acoes-dia,busca}.json*', r => r.fulfill({ status: 404, body: '' })); await abre(s, 'hoje.html');
    ok(await s.locator('.nt-assuntos li').count() === 5 && !await s.locator('#nt-pauta-c').isVisible() && !s.erros.length, `sem o noticiário e os arquivos de apoio, o pregão guardado aparece ${s.erros.join(' | ')}`); await s.context().close();
    await b.close(); console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo'); process.exitCode = falhas ? 1 : 0;
})();

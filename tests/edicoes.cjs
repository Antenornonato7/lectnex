// Edições do dia no topo da home (30/12/2026): Leitura do Dia, Meio do pregão (13h) e Fechamento (19h40).
// Simula o relógio e os arquivos de um dia (tests/edicoes_exemplo.json) e confere o que a pessoa vê em cada hora, a volta às edições
// anteriores, o Fechamento só com números, o dia sem pregão e o quadro pré-mercado sem confundir taxa com variação.
// Uso: servir a pasta (python3 -m http.server 8766) e rodar `node tests/edicoes.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
const EX = JSON.parse(fs.readFileSync('tests/edicoes_exemplo.json', 'utf8')), DIA = EX.data;
let falhas = 0; const confere = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'ERRO'} ${msg}`); if (!ok) falhas++; };
const LEI = { tipo: 'pregao', data: DIA, gerado_em: `${DIA}T07:50:00-03:00`, titulo: 'Emergentes se recuperam do susto com Cuba; Treasury de 10 anos a 5,1%', resumo: ['a', 'b', 'c'],
    pontos: [['Emergentes sobem e EWZ avança 0,63%', 'Apoio para o WIN na abertura.'], ['Treasury de 10 anos sobe a 5,10%', 'Juro em alta pressiona os DIs.'], ['PNAD, IGP-M e contas do governo', 'Mexem nos DIs.']].map(([titulo, texto]) => ({ titulo, texto })),
    exterior: [['S&P 500 fut.', '−0,1%'], ['Nasdaq 100 fut.', '−0,3%'], ['Treasury 10 anos', '+8 pb (5,10%)'], ['MSCI Emergentes', '+1,1%'], ['Brent', '+0,8% (US$ 90,90)'], ['Ouro', '+0,5%']].map(([ativo, variacao]) => ({ ativo, variacao })) };
const serie = (data, ib, ant, us, uant) => { const p = (a, b, v0, v1) => { const l = []; for (let m = a; m <= b; m += 5) l.push([`${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, +(v0 + (v1 - v0) * (m - a) / (b - a)).toFixed(4)]); return l; };
    return { data, atualizado_em: `${data}T19:08-03:00`, ibov: { anterior: ant, pontos: p(600, 1015, ant, ib) }, dolar: { anterior: uant, pontos: p(540, 1015, uant, us) }, marcadores: [] }; };
const HOJE = serie(DIA, 168224.94, 166996.88, 5.6751, 5.6796), ONTEM = serie('2026-12-28', 166996.88, 166980, 5.6796, 5.6474);
const AMP = { pregao: DIA, atualizado_em: `${DIA}T18:41-03:00`, sobem: 59, caem: 14, estaveis: 3, total: 76, maximas: [], minimas: [] };
const COT = { atualizado_em: `${DIA}T18:31-03:00`, itens: [], mapa_em: `${DIA}T18:01-03:00`, mapa: [['MGLU3', -19.76], ['VALE3', -0.69], ['ITUB4', -0.05], ['PETR4', 1.15], ['BBAS3', 2.54], ['HAPV3', 6.71]].map(([ticker, var_pct]) => ({ ticker, var_pct, preco: 10, hora: `${DIA}T21:05:40.000Z` })) };
// a coleta das 18h01 de 29/12: preço das 17h46, antes do leilão de fechamento
const COT_CEDO = { ...COT, mapa: COT.mapa.map(x => ({ ...x, var_pct: { MGLU3: -20.16, HAPV3: 7.32 }[x.ticker] || x.var_pct, hora: `${DIA}T20:46:00.000Z` })) };
const so = (...c) => Object.fromEntries(Object.entries(EX).filter(([k]) => ['data', ...c].includes(k)));

async function abre(b, agora, { leitura = LEI, edicoes = { data: null }, dias = [ONTEM], largura = 390, abertura = null, cot = COT } = {}) {
    const ctx = await b.newContext({ viewport: { width: largura, height: 844 }, serviceWorkers: 'block', timezoneId: 'America/Chicago', locale: 'pt-BR' });
    await ctx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'recusado'); } catch (_) { } });
    await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
    const json = x => r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    for (const [n, x] of Object.entries({ leitura, edicoes, amplitude: AMP, cotacoes: cot, 'noticias-agora': { noticias: [], hoje: [], mercado: null }, 'acoes-dia': null, abertura, destaque: { fixada: null } })) await ctx.route(new RegExp(`/data/${n}\\.json`), json(x));
    await ctx.route(/\/data\/dias\/indice\.json/, json({ dias: dias.map(d => d.data) })); for (const d of dias) await ctx.route(new RegExp(`/data/dias/${d.data}\\.json`), json(d));
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message.split('\n')[0]));
    await p.clock.install({ time: new Date(agora + ':00-03:00') });
    await p.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 45000 }); await p.waitForTimeout(1800);
    p.ver = () => p.evaluate(() => { const t = e => e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' ? e.innerText.replace(/\s+/g, ' ').trim() : ''; const $ = i => document.getElementById(i);
        return { bot: [...document.querySelectorAll('#ed-segs button')].filter(x => t(x)).map(x => t(x) + (x.disabled ? '?' : x.getAttribute('aria-pressed') === 'true' ? '*' : '')).join(' | '), cat: t(document.querySelector('#ed-lead .lx-ed-cat')), tit: t(document.querySelector('#ed-lead .lx-ed-manchete')),
            url: document.querySelector('#ed-lead .lx-ed-manchete a').getAttribute('href'), pontos: t($('ed-pontos')), aviso: t($('ed-aviso')), prox: t($('ed-proxima')), pe: t(document.querySelector('#ed-lead .lx-hm-pe')), ext: t($('qd-ext')), lado: document.documentElement.scrollWidth > innerWidth + 1,
            corta: [...document.querySelectorAll('#ed-segs b, #ed-segs i')].some(x => x.scrollWidth > x.parentElement.clientWidth + 1) }; });
    return p;
}
(async () => {
    const b = await chromium.launch(), fim = async (p, nome) => { confere(!p.erros.length, `${nome}: sem erro de JavaScript ${p.erros[0] || ''}`); await p.context().close(); };
    let p = await abre(b, `${DIA}T08:15`), r = await p.ver();
    confere(!r.bot && r.tit === LEI.titulo && /perto das 8h/.test(r.prox), 'edições novas ainda não ligadas: topo como antes, sem prometer hora');
    confere(/Brent/.test(r.ext) && !/5,10%/.test(r.ext) && !/Treasury/.test(r.ext), `quadro das 8h não trata a taxa de 5,10% como alta (${r.ext})`); await fim(p, '8h15');

    const ANTES = { ...so('meio', 'fechamento'), data: '2026-12-28' };
    p = await abre(b, `${DIA}T08:15`, { edicoes: ANTES, largura: 360 }); r = await p.ver();
    confere(/^Leitura do Dia 7h50\* \| Meio do pregão sai às 13h\? \| Fechamento sai às 19h40\?$/.test(r.bot) && /Meio do pregão, perto das 13h/.test(r.prox), `de manhã: ${r.bot}`);
    confere(!r.lado && !r.corta, 'cabe em 360 px sem cortar nem rolar para o lado'); await fim(p, 'manhã');

    p = await abre(b, `${DIA}T13:05`, { edicoes: so('meio') }); r = await p.ver();
    confere(r.tit === EX.meio.titulo && /MEIO DO PREGÃO · 29\/12 · 12h52/i.test(r.cat) && r.url.endsWith('#meio') && /Fechamento, perto das 19h40/.test(r.prox), `13h: ${r.cat}`);
    await p.click('#ed-segs [data-ed="manha"]'); r = await p.ver();
    confere(r.tit === LEI.titulo && /edição das 7h50.*Ver o Meio do pregão/.test(r.aviso) && !r.prox, `voltar para a Leitura: ${r.aviso}`);
    await p.click('#ed-aviso button'); r = await p.ver(); confere(r.tit === EX.meio.titulo && !r.aviso, 'a faixa leva de volta para a mais nova'); await fim(p, '13h');

    p = await abre(b, `${DIA}T14:20`, { edicoes: ANTES }); r = await p.ver();
    confere(r.tit === LEI.titulo && !/Meio/.test(r.bot) && /Fechamento sai às 19h40/.test(r.bot), `Meio do pregão falhou: ${r.bot}`); await fim(p, '14h20');

    p = await abre(b, `${DIA}T18:40`, { edicoes: so('meio'), dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(r.tit === EX.meio.titulo && /Pregão encerrado\. O Fechamento sai perto das 19h40/.test(r.aviso) && !r.prox, `pregão encerrado: ${r.aviso}`); await fim(p, '18h40');

    p = await abre(b, `${DIA}T20:05`, { edicoes: so('meio'), dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(/^Ibovespa sobe 0,74% e fecha em 168\.225 pontos$/.test(r.tit) && /Dólar R\$ 5,6751 −0,08%.*59 de 76.*HAPV3 \+6,71%.*MGLU3 −19,76%/.test(r.pontos) && /sem texto de IA/.test(r.pe), `sem o texto da noite, só números: ${r.tit} · ${r.pontos}`); await fim(p, '20h05');

    p = await abre(b, `${DIA}T20:05`, { edicoes: so('meio'), dias: [ONTEM, HOJE], cot: COT_CEDO }); r = await p.ver();
    confere(/fecha em 168\.225/.test(r.tit) && /59 de 76/.test(r.pontos) && !/mapa|MGLU3|HAPV3/.test(r.pontos), `preço de antes do leilão não vira maior alta nem maior queda: ${r.pontos}`); await fim(p, '20h05 sem o leilão');

    p = await abre(b, `${DIA}T19:58`, { edicoes: so('meio'), dias: [ONTEM, HOJE], largura: 1440 }); await p.clock.runFor(4 * 60e3); await p.waitForTimeout(600);
    let g = await p.evaluate(() => { const c = document.getElementById('ms-chart'), s = c.querySelector('svg'); return [s && s.clientHeight, c.clientHeight, document.querySelector('#ed-lead .lx-ed-manchete').innerText]; });
    confere(/fecha em/.test(g[2]) && Math.abs(g[0] - g[1]) <= 1, `página aberta às 19h58 vira o Fechamento só com números às 20h, e o gráfico acompanha o cartão (${g[0]} e ${g[1]} px)`); await fim(p, '19h58 no computador');

    p = await abre(b, `${DIA}T20:05`, { edicoes: { data: null }, dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(/fecha em 168\.225/.test(r.tit) && /Leitura do Dia 7h50 \| Fechamento só números\*/.test(r.bot), `antes de ligar as tarefas, a noite já tem o Fechamento só com números: ${r.bot}`); await fim(p, '20h05 desligado');

    p = await abre(b, '2026-12-30T04:27', { edicoes: EX, dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(r.tit === EX.fechamento.titulo && /hoje, perto das 8h/.test(r.prox) && (r.bot.match(/\|/g) || []).length === 2, `de madrugada: ${r.cat} · ${r.prox}`); await fim(p, '4h27');
    p = await abre(b, '2026-12-30T08:45', { edicoes: EX, dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(/A Leitura de hoje ainda não saiu/.test(r.prox), 'Leitura atrasada: a home diz'); await fim(p, '8h45');

    p = await abre(b, '2027-01-02T09:00', { leitura: { ...LEI, tipo: 'sem-pregao', data: '2027-01-02', gerado_em: '2027-01-02T07:50:00-03:00', exterior: [] }, edicoes: EX, dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(!r.bot && r.tit === LEI.titulo, 'sem pregão, só a Leitura do Dia'); await fim(p, 'sábado');
    p = await abre(b, '2026-12-31T20:30', { leitura: { ...LEI, tipo: 'sem-pregao', data: '2026-12-31', exterior: [] }, edicoes: EX, dias: [ONTEM, HOJE] }); r = await p.ver();
    confere(!r.bot && r.tit === LEI.titulo, 'feriado da B3 em dia de semana: só a Leitura, também à noite'); await fim(p, '31/12');

    await b.close(); console.log(falhas ? `\n${falhas} falha(s)` : '\nEdições do dia ok'); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO: ' + e.message); process.exit(1); });

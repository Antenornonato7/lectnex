// Selo "provisório" do dólar à vista (21/12/2026).
// Entre o fechamento do câmbio (17h) e a chegada do fechamento oficial (Leitura do Dia da manhã seguinte, que grava
// `dolar.oficial` em data/dias), o site mostra a barra das 16h55 do Yahoo com o selo "provisório". O selo some quando o
// oficial chega ou quando o pregão seguinte abre. Depois das 17h o Yahoo segue com o mercado internacional: esses pontos
// nunca viram o dólar do site (em 18/12 isso mostrou +0,21% quando o dólar à vista fechou em −0,31%).
// Confere: 1) a regra (LX.dolarProvisorio) em horários-limite; 2) a home e "O que mexeu" com um dia simulado.
// Uso: servir a pasta (python3 -m http.server 8766) e rodar `node tests/dolar_provisorio.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
const BLOQ = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|accounts\.google)/;
const AOVIVO = /raw\.githubusercontent\.com\/.*\/ao-vivo\/noticias-agora\.json/;
let falhas = 0;
const confere = (ok, msg) => { console.log(`${ok ? 'ok  ' : 'ERRO'} ${msg}`); if (!ok) falhas++; };

// dia simulado: segunda 21/12/2026, barras de 5 min das 9h às 18h30; até 16h55 perto de R$ 5,70, depois das 17h R$ 5,73
function serie(dia) {
    const pts = [];
    for (let m = 9 * 60; m <= 18 * 60 + 30; m += 5) {
        const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
        pts.push([`${hh}:${mm}`, m < 17 * 60 ? +(5.68 + (m - 540) / 1000 * 0.04).toFixed(4) : 5.73]);
    }
    pts[pts.findIndex(p => p[0] === '16:55')][1] = 5.7;
    return { data: dia, atualizado_em: `${dia}T18:38-03:00`, ibov: { anterior: 165000, pontos: pts.map(([t]) => [t, 165500]) }, dolar: { anterior: 5.6592, pontos: pts }, marcadores: [] };
}
const arquivada = (sr, oficial) => {
    const s = JSON.parse(JSON.stringify(sr));
    s.dolar.pontos = s.dolar.pontos.filter(p => p[0] < '17:00');
    s.ibov.pontos = s.ibov.pontos.filter(p => p[0] <= '18:00');
    if (oficial) { s.dolar.oficial = oficial; s.dolar.pontos.push(['17:00', oficial.valor]); s.dolar.anterior = 5.6592; }
    s.atualizado_em = `${s.data}T19:05-03:00`;
    return s;
};

async function cenario(b, { nome, agora, aovivo, dia, pagina, sel, clique }) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo', locale: 'pt-BR' });
    await ctx.clock.setFixedTime(new Date(agora));
    await ctx.route(u => BLOQ.test(u.href), r => r.abort());
    await ctx.route(AOVIVO, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ atualizado_em: aovivo ? aovivo.atualizado_em : null, noticias: [], hoje: [], mercado: aovivo }) }));
    if (dia) {
        await ctx.route(/\/data\/dias\/indice\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ dias: ['2026-12-17', '2026-12-18', dia.data] }) }));
        await ctx.route(new RegExp(`/data/dias/${dia.data}\\.json`), r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(dia) }));
    }
    const p = await ctx.newPage(), erros = [];
    p.on('pageerror', e => erros.push(e.message.split('\n')[0]));
    await p.goto(`${BASE}/${pagina}`, { waitUntil: 'load', timeout: 45000 });
    await p.waitForTimeout(4000);
    if (clique) { await p.click(clique); await p.waitForTimeout(300); }
    const txt = await p.locator(sel).first().innerText().catch(() => '');
    await ctx.close();
    confere(!erros.length, `${nome}: sem erro de JavaScript${erros.length ? ' (' + erros.join(' | ') + ')' : ''}`);
    return txt.replace(/\s+/g, ' ');
}

(async () => {
    const b = await chromium.launch();
    // 1) regra pura
    const ctx = await b.newContext({ timezoneId: 'America/Sao_Paulo' });
    const p = await ctx.newPage();
    await p.route(u => BLOQ.test(u.href), r => r.abort());
    await p.goto(`${BASE}/index.html`, { waitUntil: 'load', timeout: 45000 });
    await p.waitForFunction(() => window.LX && LX.dolarProvisorio, null, { timeout: 20000 });
    const casos = [
        // [sessão, oficial?, agora (BRT), esperado, descrição]
        ['2026-12-21', false, '2026-12-21T16:50', false, 'segunda 16h50: câmbio aberto, sem selo'],
        ['2026-12-21', false, '2026-12-21T17:00', true, 'segunda 17h00: câmbio fechou sem oficial → provisório'],
        ['2026-12-21', false, '2026-12-21T23:30', true, 'segunda 23h30 → provisório'],
        ['2026-12-21', false, '2026-12-22T07:39', true, 'terça 7h39, antes da Leitura → provisório'],
        ['2026-12-21', true, '2026-12-22T07:45', false, 'terça 7h45, Leitura trouxe o oficial → sem selo'],
        ['2026-12-21', false, '2026-12-22T09:00', false, 'terça 9h: pregão seguinte abriu → sem selo'],
        ['2026-12-18', false, '2026-12-19T12:00', true, 'sábado com a sexta sem oficial → provisório'],
        ['2026-12-18', true, '2026-12-20T12:00', false, 'domingo com a sexta oficial → sem selo'],
        ['2026-12-18', false, '2026-12-21T09:05', false, 'segunda 9h05 com a sexta sem oficial → sem selo (vale o dia novo)'],
        ['2026-12-23', false, '2026-12-25T10:00', true, 'Natal com a quarta 23/12 sem oficial (24 e 25 sem pregão) → provisório'],
        ['2026-12-20', false, '2026-12-20T20:00', false, 'domingo não é pregão → sem selo'],
    ];
    const res = await p.evaluate(cs => cs.map(([d, o, a]) => LX.dolarProvisorio({ data: d, dolar: { pontos: [['16:55', 5.7]], oficial: o ? { valor: 5.7, variacao: 0.1 } : undefined } }, new Date(a + ':00-03:00'))), casos);
    casos.forEach((c, i) => confere(res[i] === c[3], c[4]));
    const corte = await p.evaluate(() => [LX.dolarAteFechamento([['16:55', 1], ['17:00', 2], ['18:25', 3]]).length, LX.dolarAteFechamento([['16:55', 1], ['17:00', 2], ['18:25', 3]], { valor: 2 }).length]);
    confere(corte[0] === 1 && corte[1] === 2, 'corte do dólar às 17h (o ponto das 17h só fica se for o oficial)');
    await ctx.close();

    // 2) telas com um dia simulado
    const vivo = serie('2026-12-21');
    let t = await cenario(b, { nome: 'home 18h (série ao vivo até 18h30)', agora: '2026-12-21T18:00:00-03:00', aovivo: vivo, pagina: 'index.html', sel: '#fx-lista' });
    confere(/5,7000/.test(t) && !/5,7300/.test(t), `home 18h mostra a barra das 16h55 (R$ 5,7000), não o Yahoo depois das 17h: "${t.slice(0, 160)}"`);
    confere(/provisório/i.test(t), 'home 18h com selo provisório');
    t = await cenario(b, { nome: 'home 23h (dia arquivado sem oficial)', agora: '2026-12-21T23:00:00-03:00', aovivo: vivo, dia: arquivada(vivo), pagina: 'index.html', sel: '#fx-lista' });
    confere(/5,7000/.test(t) && /provisório/i.test(t), 'home 23h: R$ 5,7000 com selo provisório');
    const ofi = arquivada(vivo, { pregao: '2026-12-21', valor: 5.7012, variacao: 0.74, fonte: 'Leitura do Dia de 22/12', edicao: '2026-12-22' });
    t = await cenario(b, { nome: 'home terça 8h (oficial chegou)', agora: '2026-12-22T08:00:00-03:00', aovivo: vivo, dia: ofi, pagina: 'index.html', sel: '#fx-lista' });
    confere(/5,7012/.test(t) && !/provisório/i.test(t), `home terça 8h: oficial R$ 5,7012 sem selo: "${t.slice(0, 160)}"`);
    // dia sem pregão (24/12): a coleta traz só o câmbio internacional do dia; o quadro mostra o último pregão, com a data dele
    const vespera = { data: '2026-12-24', atualizado_em: '2026-12-24T11:40-03:00', dolar: { anterior: 5.7012, pontos: [['09:00', 5.61], ['09:05', 5.62], ['09:53', 5.6]] }, marcadores: [] };
    const quarta = arquivada(serie('2026-12-23'), { pregao: '2026-12-23', valor: 5.7012, variacao: 0.74, fonte: 'Leitura do Dia de 24/12', edicao: '2026-12-24' });
    t = await cenario(b, { nome: 'home em dia sem pregão (24/12)', agora: '2026-12-24T11:40:00-03:00', aovivo: vespera, dia: quarta, pagina: 'index.html', sel: '#quadro' });
    confere(/FECHAMENTO qua 23\/12/i.test(t) && /5,7012/.test(t) && !/5,60/.test(t) && !/24\/12/.test(t), `home em 24/12 mostra o fechamento de qua 23/12: "${t.slice(0, 160)}"`);
    t = await cenario(b, { nome: 'Notícias 18h', agora: '2026-12-21T18:00:00-03:00', aovivo: vivo, pagina: 'hoje.html', sel: '#nt-nome', clique: '[data-serie="dolar"]' });
    confere(/provisório/i.test(t), `Notícias 18h com selo provisório: "${t.slice(0, 200)}"`);
    await b.close();
    console.log(falhas ? `\n${falhas} falha(s)` : '\nTudo certo');
    process.exitCode = falhas ? 1 : 0;
})();

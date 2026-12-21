// TEMPORÁRIO (prévia da branch melhoria/dolar-selo-provisorio; sai antes do merge).
// Fotos do dólar com relógio simulado: segunda 21/12/2026 às 18h (série ao vivo até 18h30), às 23h (dia arquivado sem
// o oficial) e terça 22/12 às 8h (a Leitura trouxe o oficial). Uso: node capturas.cjs <url> <prefixo> <pasta> <cenarios>
const { chromium, webkit, devices } = require('playwright');
const [BASE, PREFIXO, PASTA, CEN] = process.argv.slice(2);
const BLOQ = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics)/;
function serie(dia) {
    const pts = [];
    for (let m = 9 * 60; m <= 18 * 60 + 30; m += 5) {
        const hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
        pts.push([`${hh}:${mm}`, m < 17 * 60 ? +(5.655 + Math.sin(m / 37) * 0.012 + (m - 540) / 480 * 0.03).toFixed(4) : +(5.7 + (m - 1020) / 90 * 0.02).toFixed(4)]);
    }
    pts[pts.findIndex(p => p[0] === '16:55')][1] = 5.6871;
    return { data: dia, atualizado_em: `${dia}T18:38-03:00`, ibov: { anterior: 165061, pontos: pts.filter(p => p[0] <= '18:00').map(([t], i) => [t, 165061 + Math.round(Math.sin(i / 9) * 400 + i * 6)]) }, dolar: { anterior: 5.6592, pontos: pts }, marcadores: [] };
}
const vivo = serie('2026-12-21');
const arq = oficial => { const s = JSON.parse(JSON.stringify(vivo)); s.dolar.pontos = s.dolar.pontos.filter(p => p[0] < '17:00'); if (oficial) { s.dolar.oficial = oficial; s.dolar.pontos.push(['17:00', oficial.valor]); } s.atualizado_em = '2026-12-21T19:05-03:00'; return s; };
const CENARIOS = {
    '18h': { agora: '2026-12-21T18:00:00-03:00', dia: null },
    '18h-escuro': { agora: '2026-12-21T18:00:00-03:00', dia: null, escuro: true },
    '23h': { agora: '2026-12-21T23:00:00-03:00', dia: arq(null) },
    'terca-8h': { agora: '2026-12-22T08:00:00-03:00', dia: arq({ pregao: '2026-12-21', valor: 5.6894, variacao: 0.53, fonte: 'Leitura do Dia de 22/12', edicao: '2026-12-22' }) },
};
const ALVOS = {
    '18h': [['home-faixa', 'index.html', '#faixa'], ['home-painel', 'index.html', '#ms-nome'], ['oque-mexeu-resumo', 'hoje.html', '#hj-resumo'], ['oque-mexeu-dolar', 'hoje.html', '#hj-dolar']],
    '18h-escuro': [['home-faixa', 'index.html', '#faixa'], ['home-painel', 'index.html', '#ms-nome']],
    '23h': [['home-faixa', 'index.html', '#faixa'], ['home-fechamento', 'index.html', '#ed-fech']],
    'terca-8h': [['home-faixa', 'index.html', '#faixa']],
};
const PERFIS = [['computador', chromium, { viewport: { width: 1440, height: 900 } }], ['android', chromium, devices['Pixel 7']], ['iphone', chromium, (({ defaultBrowserType, ...d }) => d)(devices['iPhone 14'])]]; // tela do iPhone 14 com o Chromium: o WebKit do robô abre sem JavaScript também na main (ambiente de teste)
(async () => {
    const erros = [];
    for (const [nomePerfil, tipo, cfg] of PERFIS) {
        const b = await tipo.launch();
        for (const c of CEN.split(',')) {
            const C = CENARIOS[c];
            for (const [nome, pg, sel] of ALVOS[c]) {
                const ctx = await b.newContext({ ...cfg, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', });
                await ctx.clock.setFixedTime(new Date(C.agora));
                await ctx.addInitScript(esc => { try { localStorage.setItem('lectnex-ativo', 'USDBRL'); localStorage.setItem('lectnex-theme', esc ? 'dark' : 'light'); } catch (_) { } }, !!C.escuro);
                await ctx.route(u => BLOQ.test(u.href), r => r.abort());
                await ctx.route(/raw\.githubusercontent\.com\/.*\/ao-vivo\/noticias-agora\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ atualizado_em: '2026-12-21T18:38-03:00', noticias: [], hoje: [], mercado: vivo }) }));
                await ctx.route(/\/data\/noticias-agora\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ atualizado_em: '2026-12-21T18:38-03:00', noticias: [], hoje: [], mercado: vivo }) }));
                if (C.dia) {
                    await ctx.route(/\/data\/dias\/indice\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ dias: ['2026-12-17', '2026-12-18', '2026-12-21'] }) }));
                    await ctx.route(/\/data\/dias\/2026-12-21\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(C.dia) }));
                }
                const p = await ctx.newPage();
                p.on('pageerror', e => erros.push(`${PREFIXO} ${c} ${nomePerfil} ${pg}: ${e.message.split('\n')[0]}`));
                await p.goto(`${BASE}/${pg}`, { waitUntil: 'load', timeout: 30000 });
                await p.waitForTimeout(6000);
                const el = p.locator(sel).first();
                if (!(await el.count()) || !(await el.isVisible())) { console.log(`${PREFIXO} ${c} ${nomePerfil} ${nome}: (bloco não visível)`); await ctx.close(); continue; }
                await el.evaluate(e => e.scrollIntoView({ block: 'center' }));
                await p.waitForTimeout(800);
                await p.screenshot({ path: `${PASTA}/${PREFIXO}-${c}-${nome}-${nomePerfil}.png` });
                const txt = await el.evaluate(e => (e.closest('section,div.term-panel') || e.parentElement).innerText.replace(/\s+/g, ' ').slice(0, 600));
                console.log(`${PREFIXO} ${c} ${nomePerfil} ${nome}: ${txt}`);
                await ctx.close();
            }
        }
        await b.close();
    }
    if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exitCode = 1; }
})();

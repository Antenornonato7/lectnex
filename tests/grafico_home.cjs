// Gráfico da home (30/12/2026): as horas do eixo ficam sempre dentro do espaço do gráfico, acima dos botões, mesmo quando a coluna da Leitura
// muda de altura depois do desenho (fonte que chega tarde). Uso: servir a pasta do site e rodar `node tests/grafico_home.cjs [http://localhost:8766]`.
const { chromium } = require('playwright'), fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, ''), D29 = JSON.parse(fs.readFileSync('data/dias/2026-12-29.json'));
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('::error::' + m); } console.log((c ? 'ok   ' : 'ERRO ') + m); };
const AGORA = '2026-12-29T12:29:00-03:00', corta = (l, h) => l.filter(p => p[0] <= h), VIVO = { atualizado_em: AGORA, noticias: [], hoje: [], mercado: { data: '2026-12-29', atualizado_em: AGORA, ibov: { anterior: D29.ibov.anterior, pontos: corta(D29.ibov.pontos, '12:13') }, dolar: { anterior: D29.dolar.anterior, pontos: corta(D29.dolar.pontos, '12:28') }, marcadores: [] } };
(async () => {
    const br = await chromium.launch(), erros = [];
    for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [820, 1100], [412, 860], [390, 780]]) {
        const cx = await br.newContext({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' }), p = await cx.newPage();
        p.on('pageerror', e => erros.push(e.message)); await cx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        await p.route(u => !u.href.startsWith(BASE), r => /ao-vivo\/noticias-agora/.test(r.request().url()) ? r.fulfill({ json: VIVO }) : r.abort());
        await p.route('**/data/dias/indice.json*', r => r.fulfill({ json: { dias: ['2026-12-28'] } }));
        await p.clock.install({ time: new Date(AGORA) }); await p.goto(`${BASE}/index.html`, { waitUntil: 'load' }); await p.waitForSelector('#ms-chart svg text');
        const mede = () => p.evaluate(() => { const c = document.getElementById('ms-chart'), s = c.querySelector('svg').getBoundingClientRect(), b = document.getElementById('ms-rapidos').getBoundingClientRect(), t = [...c.querySelectorAll('svg text')].map(x => x.getBoundingClientRect().bottom); return { folga: b.top - Math.max(...t), dif: Math.abs(s.height - c.clientHeight) + Math.abs(s.width - c.clientWidth), largo: document.documentElement.scrollWidth - innerWidth }; });
        const passa = async () => { for (let i = 0; i < 6; i++) { await p.clock.runFor(120); await p.waitForTimeout(50); } };
        await passa(); let m = await mede(); ok(m.folga >= 0 && m.dif <= 1 && m.largo <= 1, `${w}px: ao abrir, horas acima dos botões (folga ${m.folga.toFixed(0)} px)`);
        const alt = v => p.evaluate(x => { const l = document.querySelector('.lx-hm-leitura'); l.style.minHeight = x; }, v);
        await alt('760px'); await p.evaluate(() => document.querySelector('[data-rapido="IBOV"]').click()); await passa(); await alt('');   // desenhado com o quadro alto, que depois encolhe
         await passa(); m = await mede(); ok(m.folga >= 0 && m.dif <= 1, `${w}px: a Leitura mudou de altura depois, as horas seguem acima dos botões (folga ${m.folga.toFixed(0)} px)`);
        if (w === 1440) { await p.setViewportSize({ width: 1100, height: 800 }); await passa(); m = await mede(); ok(m.folga >= 0 && m.dif <= 1, 'janela redimensionada: o gráfico acompanha'); }
        await cx.close();
    }
    ok(!erros.length, 'sem erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
    await br.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('::error::' + e.message); process.exit(1); });

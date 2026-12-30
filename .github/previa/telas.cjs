// Provisório: fotografa todas as telas do PRO de hoje com dados de demonstração (inventário).
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const d = process.argv[2], R = process.argv[3], OUT = process.env.SAIDA + '/';
const MT = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const DEV = { android: pw.devices['Pixel 7'], iphone: pw.devices['iPhone 14'], computador: { viewport: { width: 1440, height: 900 } } };
const IDS = 'visao site market painel-br premarket regimes mapa correlacoes fluxo macro cenarios inteligencia pregoes desk lectnex diario estatisticas risco sinais indicadores montecarlo patrimonio consolidacao ativos rentabilidade analise metas ativo movimentacoes dividendos ir ir-anual renda-fixa internacional relatorios fundamentos fiis etfs screener comparador rankings valuation resultados favoritos assistente backtest quantlab documentos importacao alertas config fontes seguranca backups'.split(' ');
(async () => {
    const s = http.createServer((q, w) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { w.writeHead(404); return w.end(); } w.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(w); }); await new Promise(r => s.listen(0, r));
    const b = await pw.chromium.launch(), c = await b.newContext({ ...DEV[d], locale: 'pt-BR', timezoneId: 'America/Chicago', ...(d === 'computador' ? {} : { deviceScaleFactor: 1 }) }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(`http://localhost:${s.address().port}/index.html#/central`); await p.waitForTimeout(3000);
    for (const id of IDS) {
        errs.length = 0; const t0 = Date.now(); await p.evaluate(h => { location.hash = '#/' + h; }, id); await p.waitForTimeout(500); await p.waitForFunction(() => !document.querySelector('#main .sk'), null, { timeout: 20000 }).catch(() => { }); await p.waitForTimeout(1100);
        const m = await p.evaluate(() => ({ alt: +(document.documentElement.scrollHeight / innerHeight).toFixed(1), pal: document.querySelector('#main').innerText.split(/\s+/).length, tab: document.querySelectorAll('#main table').length, h2: [...document.querySelectorAll('#main h2')].map(x => x.innerText.replace(/\s+/g, ' ').slice(0, 46)), lat: document.documentElement.scrollWidth - innerWidth }));
        console.log(JSON.stringify({ id, ...m, err: errs.slice(0, 2) })); await p.screenshot({ path: `${OUT}${d}-${id}.jpg`, type: 'jpeg', quality: 60, fullPage: true });
    }
    await b.close(); process.exit(0);
})();

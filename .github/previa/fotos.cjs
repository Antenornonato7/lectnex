// Fotos da prévia (apagar antes do merge). Saída em $SAIDA. O payroll de 8/1/2027 é posto na agenda só para a foto.
const { chromium, webkit, devices } = require('playwright'), O = process.env.SAIDA + '/', B = 'http://localhost:8766/';
setTimeout(() => { console.log('::error::Passou de 9 minutos: parado.'); process.exit(1); }, 54e4).unref();
const CAL = { eventos: [{ data: '2027-01-08', hora: '10h30', pais: 'US', evento: 'Payroll, criação de vagas (dez)', importancia: 3, tipo: 'payroll', consenso: '+70 mil', impacto: { wdo: 'volatil', di: 'volatil', win: 'volatil' } }] };
(async () => {
    const nav = { chromium: await chromium.launch(), webkit: await webkit.launch() };
    const TELAS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['android', 'chromium', devices['Pixel 7']], ['iphone', 'webkit', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]];
    const QUANDO = [['1-vespera-no-pregao', '2027-01-07T12:00:00-03:00'], ['2-vespera-a-noite', '2027-01-07T20:00:00-03:00'], ['3-cinco-minutos-antes', '2027-01-08T10:25:00-03:00']];
    for (const [nome, motor, o] of TELAS) for (const tema of ['dark', 'light']) for (const [q, agora] of QUANDO) {
        const { defaultBrowserType, ...x } = o;
        const c = await nav[motor].newContext({ ...x, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
        await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema);
        const p = await c.newPage(); p.on('pageerror', e => { console.log(`::error::${nome} ${tema}: ${e.message}`); process.exitCode = 1; });
        // o WebKit pede por https os arquivos de localhost (a página manda trocar http por https): aqui eles são buscados por http
        await p.route(u => !u.href.startsWith(B), async r => { const u = r.request().url(); if (!u.startsWith('https://localhost:8766/')) return r.abort(); if (/data\/calendario\.json/.test(u)) return r.fulfill({ json: CAL }); try { await r.fulfill({ response: await r.fetch({ url: u.replace('https:', 'http:') }) }); } catch (_) { await r.abort().catch(() => { }); } });
        await p.route('**/data/calendario.json*', r => r.fulfill({ json: CAL }));
        await p.clock.setFixedTime(new Date(agora));
        try {
            await p.goto(B + 'futuros.html');   // na página inicial a faixa não aparece (o quadro do dia ocupa o lugar) await p.waitForSelector('#lx-next .lx-mp-rev', { timeout: 20000 }); await p.waitForTimeout(700);
            const f = `${O}${nome}-${tema === 'dark' ? 'escuro' : 'claro'}-${q}.png`, vp = p.viewportSize();
            await p.screenshot({ path: f, clip: { x: 0, y: 0, width: vp.width, height: Math.min(vp.height, 420) } }); console.log(f);
            if (q[0] === '2') { await p.goto(B + 'index.html'); await p.waitForSelector('#ev-lista .lx-hm-rev', { timeout: 20000 }); await p.waitForTimeout(700); await p.locator('#ev-lista').screenshot({ path: `${O}${nome}-${tema === 'dark' ? 'escuro' : 'claro'}-5-pagina-inicial.png` }); await p.goto(B + 'futuros.html'); await p.waitForSelector('#lx-next .lx-mp-rev'); }
            if (q[0] === '2' && tema === 'dark') { await p.click('#lx-next .lx-mp-rev'); await p.waitForSelector('#rv:not([data-espera])', { timeout: 20000 }); await p.waitForSelector('#rv-graf svg'); await p.waitForTimeout(500); await p.screenshot({ path: `${O}${nome}-escuro-4-depois-do-toque.png` }); }
        } catch (e) { console.log(`::error::${nome} ${tema} ${q}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
        await c.close();
    }
    await nav.chromium.close(); await nav.webkit.close(); process.exit(process.exitCode || 0);
})();

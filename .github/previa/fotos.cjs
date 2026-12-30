// Fotos da prévia (apagar antes do merge). Saída em $SAIDA.
const { chromium, webkit, devices } = require('playwright'), O = process.env.SAIDA + '/', B = 'http://localhost:8766/';
setTimeout(() => { console.log('::error::Passou de 9 minutos: parado.'); process.exit(1); }, 54e4).unref();
(async () => {
    const nav = { chromium: await chromium.launch(), webkit: await webkit.launch() };
    const TELAS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }], ['android', 'chromium', devices['Pixel 7']], ['iphone', 'webkit', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]];
    for (const [nome, motor, o] of TELAS) for (const tema of ['dark', 'light']) {
        const { defaultBrowserType, ...x } = o;
        const c = await nav[motor].newContext({ ...x, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', bypassCSP: true });   // sem isto o WebKit pede os arquivos de localhost por https
        await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema);
        await c.addInitScript(() => addEventListener('unhandledrejection', e => console.log('REJEITADA: ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason))));
        const p = await c.newPage(); p.on('console', m => { if (m.type() === 'error' || /REJEITADA/.test(m.text())) console.log(nome, tema, m.text().slice(0, 600)); }); p.on('pageerror', e => { console.log(`::error::${nome} ${tema}: ${e.message}`); process.exitCode = 1; });
        // o WebKit pede por https os arquivos de localhost (a página manda trocar http por https): aqui eles são buscados por http
        await p.route(u => !u.href.startsWith(B), async r => { const u = r.request().url(); if (!u.startsWith('https://localhost:8766/')) return r.abort(); try { await r.fulfill({ response: await r.fetch({ url: u.replace('https:', 'http:') }) }); } catch (_) { await r.abort().catch(() => { }); } }); await p.clock.install({ time: new Date('2026-12-30T11:30:00-03:00') });
        const foto = async (arq, sel) => { const f = `${O}${nome}-${tema === 'dark' ? 'escuro' : 'claro'}-${arq}.png`; if (sel) await p.locator(sel).screenshot({ path: f }); else await p.screenshot({ path: f, fullPage: true }); console.log(f); };
        try {
        await p.goto(B + 'revisao-payroll.html'); await p.waitForSelector('#rv:not([data-espera])', { timeout: 12000 }).catch(async e => { console.log(`::error::${nome} ${tema}: a página não ficou pronta`, await p.evaluate(() => [typeof LX, document.getElementById('rv-frase').textContent, document.getElementById('rv-linhas').children.length, document.getElementById('rv-graf').clientWidth])); process.exitCode = 1; }); await p.waitForSelector('#rv-graf svg'); await p.waitForTimeout(600); await p.clock.runFor(2000); await p.waitForTimeout(300);
        await foto('1-pagina');
        await p.click('[data-ativo="ibov"]'); await p.waitForTimeout(200); await foto('2-ibovespa', 'section[aria-labelledby="rv-g-t"]');
        await p.click('[data-dia="2026-11-06"]'); await p.waitForTimeout(200); await foto('3-dia-6-11', '#dia');
        if (tema === 'dark') {
            await p.goto(B + 'hoje.html'); await p.waitForSelector('#nt:not([data-espera])'); await foto('4-atalho-em-noticias', 'a.nt-rev');
            await p.goto(B + 'futuros.html?dado=payroll#dado'); await p.waitForSelector('.ww-q-rev'); await p.waitForTimeout(400); await foto('5-quando-sai-o-dado', '#dado');
        }
        } catch (e) { console.log(`::error::${nome} ${tema}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
        await c.close();
    }
    await nav.chromium.close(); await nav.webkit.close(); process.exit(process.exitCode || 0);
})();

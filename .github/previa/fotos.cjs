// Fotos da prévia (apagar antes do merge). Saída em $SAIDA. O CPI de 13/1/2027 é posto na agenda só para a foto da faixa.
const { chromium, webkit, devices } = require('playwright'), O = process.env.SAIDA + '/', B = 'http://localhost:8766/';
setTimeout(() => { console.log('::error::Passou de 9 minutos: parado.'); process.exit(1); }, 54e4).unref();
const CAL = { eventos: [{ data: '2027-01-13', hora: '10h30', pais: 'US', evento: 'Inflação ao consumidor — CPI (dez, BLS)', importancia: 3, tipo: 'cpi-eua', impacto: { wdo: 'volatil', di: 'volatil', win: 'volatil' } }] };
(async () => {
    const nav = { chromium: await chromium.launch(), webkit: await webkit.launch() };
    const TELAS = [['computador', 'chromium', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }], ['android', 'chromium', devices['Pixel 7']], ['iphone', 'webkit', { viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }]];
    for (const [nome, motor, o] of TELAS) for (const tema of ['dark', 'light']) {
        const { defaultBrowserType, ...x } = o, t = tema === 'dark' ? 'escuro' : 'claro';
        const c = await nav[motor].newContext({ ...x, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', reducedMotion: 'reduce' });
        await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema);
        let cal = false; const p = await c.newPage(); p.on('pageerror', e => { console.log(`::error::${nome} ${tema}: ${e.message}`); process.exitCode = 1; });
        // o WebKit pede por https os arquivos de localhost (a página manda trocar http por https): aqui eles são buscados por http
        await p.route(u => !u.href.startsWith(B), async r => { const u = r.request().url(); if (!u.startsWith('https://localhost:8766/')) return r.abort(); if (cal && /data\/calendario\.json/.test(u)) return r.fulfill({ json: CAL }); try { await r.fulfill({ response: await r.fetch({ url: u.replace('https:', 'http:') }) }); } catch (_) { await r.abort().catch(() => { }); } });
        const foto = async (f, alvo) => { const a = `${O}${nome}-${t}-${f}.png`; if (alvo) await p.locator(alvo).screenshot({ path: a }); else await p.screenshot({ path: a, fullPage: true }); console.log(a); };
        try {
            await p.goto(B + 'revisao-cpi.html'); await p.waitForSelector('#rv:not([data-espera])', { timeout: 20000 }); await p.waitForSelector('#rv-graf svg'); await p.waitForTimeout(800); await foto('1-cpi-pagina', '#rv');
            await p.click('[data-ativo="ibov"]'); await p.waitForTimeout(300); await foto('2-cpi-ibovespa', '#rv .rv-bloco >> nth=0');
            await p.click('[data-dia="2026-11-10"]'); await p.waitForTimeout(300); await foto('3-cpi-dia-10-11', '#dia');
            await p.goto(B + 'hoje.html'); await p.waitForSelector('.nt-revs'); await p.waitForTimeout(500); await foto('4-atalhos-em-noticias', '.nt-revs');
            if (tema === 'dark') {
                cal = true; await p.route('**/data/calendario.json*', r => r.fulfill({ json: CAL })); await p.clock.setFixedTime(new Date('2027-01-12T12:00:00-03:00'));
                await p.goto(B + 'futuros.html'); await p.waitForSelector('#lx-next .lx-mp-rev', { timeout: 20000 }); await p.waitForTimeout(500);
                const vp = p.viewportSize(); await p.screenshot({ path: `${O}${nome}-${t}-5-faixa-na-vespera.png`, clip: { x: 0, y: 0, width: vp.width, height: 160 } });
            }
        } catch (e) { console.log(`::error::${nome} ${tema}: ${e.message.split('\n')[0]}`); process.exitCode = 1; }
        await c.close();
    }
    await nav.chromium.close(); await nav.webkit.close(); process.exit(process.exitCode || 0);
})();

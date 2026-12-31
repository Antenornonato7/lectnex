// Fotos do alto da tela do PRO, antes (8771, main) e depois (8770, branch), no computador e no celular, com e sem o aviso de dados parados.
const pw = require('playwright'), SAIDA = process.argv[2];
const TELAS = [['computador-1440', 'chromium', { viewport: { width: 1440, height: 900 } }, 330], ['notebook-1366', 'chromium', { viewport: { width: 1366, height: 768 } }, 330], ['meia-tela-960', 'chromium', { viewport: { width: 960, height: 900 } }, 330],
    ['android', 'chromium', pw.devices['Pixel 7'], 0], ['iphone', 'webkit', pw.devices['iPhone 14'], 0]];
(async () => {
    for (const [lado, base] of [['antes', 'http://localhost:8771'], ['depois', 'http://localhost:8770']]) for (const [nome, motor, opt, alt] of TELAS) {
        const br = await pw[motor].launch(), cx = await br.newContext(Object.assign({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }, opt, alt ? { deviceScaleFactor: 2 } : {})), p = await cx.newPage();
        await p.route(u => !u.href.startsWith(base), r => r.abort());
        await p.clock.install({ time: new Date('2026-12-30T14:10:00-03:00') }); await p.goto(`${base}/index.html#/diario`, { waitUntil: 'load' });
        for (let i = 0; i < 10; i++) { await p.clock.runFor(1000); await p.waitForTimeout(150); }
        const vp = p.viewportSize(), clip = { x: 0, y: 0, width: vp.width, height: alt || vp.height }, mede = () => p.evaluate(() => ({ sobra: document.documentElement.scrollWidth - innerWidth, conta: Math.round(document.querySelector('#user-btn').getBoundingClientRect().right) - innerWidth }));
        const a = await mede(); await p.screenshot({ path: `${SAIDA}/${nome}-${lado}-normal.png`, clip });
        await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(150);
        const b = await mede(); await p.screenshot({ path: `${SAIDA}/${nome}-${lado}-aviso.png`, clip });
        console.log(`${lado} ${nome}: sinal bom ${JSON.stringify(a)} · com o aviso ${JSON.stringify(b)}`); await br.close();
    }
})().catch(e => { console.log('ERRO ' + e.stack); process.exit(1); });

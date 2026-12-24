// TEMPORÁRIO (só neste branch de prévia): fotos do exemplo com Lightweight Charts e do gráfico atual de Macro.
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
    const b = await chromium.launch(), out = process.argv[2]; fs.mkdirSync(out, { recursive: true }); let ruim = 0;
    console.log('Chromium', b.version());
    for (const [tela, width, height] of [['celular', 390, 844], ['computador', 1280, 900]]) for (const tema of ['light', 'dark']) {
        const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: tela === 'celular', hasTouch: tela === 'celular', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
        await c.addInitScript(t => { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); }, tema);
        const p = await c.newPage(), erros = []; p.on('pageerror', e => erros.push(e.message)); p.on('console', m => { if (/Content Security|Refused/.test(m.text())) erros.push(m.text()); });
        const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        await p.goto('http://localhost:8766/exemplo-grafico.html', { waitUntil: 'load' }); await p.waitForSelector('body[data-pronto]', { timeout: 15000 }).catch(() => erros.push('gráfico não montou')); await p.waitForTimeout(1500);
        const cv = await p.locator('#ex-g canvas').count(), logo = await p.locator('#ex-g a[href*="tradingview.com"]').count(), alt = (await p.locator('#ex-g').boundingBox()).height, larg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        await p.locator('#ex').screenshot({ path: `${out}/exemplo-${nome}.png` });
        if (tela === 'computador') { const r = await p.locator('#ex-g').boundingBox(); await p.mouse.move(r.x + r.width * .45, r.y + r.height * .4); await p.waitForTimeout(300); console.log('  ao passar o mouse:', await p.locator('#ex-l').innerText()); }
        console.log(nome, '· telas', cv, '· crédito TradingView', logo, '· altura', alt, '· sobra lateral', larg, '· erros', JSON.stringify(erros)); if (!cv || !logo || larg > 0 || alt < 250 || erros.length) ruim++;
        if (tema === 'light') { await p.goto('http://localhost:8766/macro.html', { waitUntil: 'load' }); await p.waitForTimeout(2500); await p.locator('[data-ct-c="21"]').click().catch(() => { }); await p.waitForTimeout(500); await p.locator('#ct-chart').screenshot({ path: `${out}/atual-${nome}.png` }).catch(e => console.log('macro', e.message.slice(0, 80))); }
        await c.close();
    }
    await b.close(); process.exit(ruim ? 1 : 0);
})();

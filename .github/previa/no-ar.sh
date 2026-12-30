# navegadores: chromium webkit
cat > _n.cjs <<'J'
const { chromium, webkit } = require('playwright'); const S = process.env.SAIDA, B = 'https://lectnex.com.br';
(async () => { const C = await chromium.launch(), K = await webkit.launch();
  const P = [['payroll', '/dados/payroll.html', 'tbody tr'], ['payroll-0412', '/dados/payroll-2026-12-04.html', '.grid'], ['ipca', '/dados/ipca.html', 'tbody tr'], ['manchetes-0412', '/manchetes/2026-12-04.html', 'section.term-panel'], ['noticias', '/hoje.html', '#nt-lista li'], ['winwdo', '/futuros.html', '#ww-q-g .ww-q-peso']];
  const D = [['pc', C, 1440, 900], ['android', C, 412, 860], ['iphone', K, 390, 844]];
  await Promise.all(D.map(async ([n, b, w, h]) => { for (const [r, rota, sel] of P) { try {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', deviceScaleFactor: w < 500 ? 2 : 1, isMobile: w < 500, hasTouch: w < 500 });
    await c.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('theme', 'dark'); localStorage.setItem('lectnex-theme', 'dark'); } catch (_) { } });
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO', n, r, e.message));
    const q = await p.goto(B + rota, { waitUntil: 'load' }); await p.waitForTimeout(3500); await p.locator(sel).first().waitFor({ timeout: 15000 });
    const L = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    console.log(n, r, q.status(), L[0] > L[1] + 1 ? 'ROLAGEM LATERAL ' + L : 'largura ok', '|', (await p.locator(sel).first().innerText()).replace(/\s+/g, ' ').slice(0, 330));
    if (r === 'winwdo') await p.locator('#ww-q-g').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${S}/${n}-${r}.png` }); await c.close();
  } catch (e) { console.log('FALHA', n, r, e.message.slice(0, 200)); } } })); await C.close(); await K.close(); })();
J
node _n.cjs

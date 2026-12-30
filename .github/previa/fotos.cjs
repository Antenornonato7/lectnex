const { chromium, webkit } = require('playwright'); const S = process.env.SAIDA;
const BL = /^https?:\/\/[^/]*(tradingview|onesignal|googletagmanager|google-analytics|bcb\.gov|awesomeapi|brapi|yahoo|supabase)/;
(async () => {
  const C = await chromium.launch(), K = await webkit.launch(); const erros = [];
  async function foto(b, nome, base, rota, w, h, prep) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', deviceScaleFactor: w < 700 ? 2 : 1.5, hasTouch: w < 700, isMobile: w < 700 });
    await c.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('theme', 'dark'); localStorage.setItem('lectnex-theme', 'dark'); } catch (_) { } });
    const p = await c.newPage(); p.on('pageerror', e => erros.push(nome + ': ' + e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) erros.push(nome + ': ' + r.status() + ' ' + r.url()); });
    await p.route(BL, r => r.abort());
    await p.goto(base + rota, { waitUntil: 'load' }); await p.evaluate(() => document.documentElement.classList.add('dark')); await p.waitForTimeout(1800);
    const larg = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); if (larg[0] > larg[1] + 1) erros.push(nome + ': rolagem lateral ' + larg);
    if (prep) await prep(p);
    if (rota === '/futuros.html') { await p.locator('#ww-q-g').scrollIntoViewIfNeeded(); const q = p.locator('#ww-q-g [data-q="wdo"]'); if (await q.count()) await q.click(); await p.waitForTimeout(500); }
    if (rota.includes('0412') || rota.includes('2026-12-04.html') && rota.startsWith('/dados')) await p.locator('svg.w-full').first().scrollIntoViewIfNeeded().catch(() => {});
    await p.screenshot({ path: `${S}/${nome}.png` }); await p.screenshot({ path: `${S}/${nome}-inteira.png`, fullPage: true, scale: 'css' });
    if (rota.startsWith('/hoje')) console.log(nome, await p.evaluate(() => document.querySelector('#hj-resumo').innerText.replace(/\n+/g, ' | ')));
    await c.close(); console.log(nome);
  }
  const L = [['antes', 'http://localhost:8767'], ['depois', 'http://localhost:8766']], R = [['payroll', '/dados/payroll.html'], ['ipca', '/dados/ipca.html'], ['payroll-0412', '/dados/payroll-2026-12-04.html'], ['manchetes-0412', '/manchetes/2026-12-04.html'], ['hoje-0412', '/hoje.html?dia=2026-12-04'], ['winwdo', '/futuros.html']];
  for (const [r, rota] of R) await Promise.all(L.flatMap(([q, b]) => [foto(C, `${r}-pc-${q}`, b, rota, 1280, 860), foto(C, `${r}-android-${q}`, b, rota, 412, 860), foto(K, `${r}-iphone-${q}`, b, rota, 390, 844)]));
  await C.close(); await K.close(); console.log(erros.length ? 'PROBLEMAS\n' + erros.join('\n') : 'sem problemas');
})();

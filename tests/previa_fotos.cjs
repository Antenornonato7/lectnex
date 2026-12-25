// TEMPORÁRIO (previa/bolsa): fotos com o gráfico do TradingView de verdade, no relógio real
const { chromium } = require('playwright'); const fs = require('fs');
const [, , BASE, OUT, QUE] = process.argv; fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch(), t = [];
  for (const [d, w, h, s] of [['cel', 390, 844, 2]]) for (const tema of ['claro', 'escuro']) for (const pg of ['']) t.push(async () => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: s, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await ctx.addInitScript(x => { try { localStorage.setItem('lectnex-theme', x); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema === 'escuro' ? 'dark' : 'light');
    const p = await ctx.newPage(), er = []; p.on('pageerror', e => er.push(e.message.split('\n')[0])); await p.route(/onesignal|googletagmanager|google-analytics/, r => r.abort());
    await p.goto(BASE + '/acoes.html' + pg, { waitUntil: 'load' });
    if (!pg) {
      // rola como uma pessoa: passo a passo, com pausa, e para quando o gráfico chega ao meio da tela
      await p.evaluate(async () => { const g = document.getElementById('tv-chart'); while (g.getBoundingClientRect().top > 250) { scrollBy(0, 400); await new Promise(r => setTimeout(r, 400)); } g.scrollIntoView({ block: 'center' }); });
      const t0 = Date.now(); let velas = 0;
      while (Date.now() - t0 < 25000) { const f = p.frames().find(f => /tradingview/.test(f.url()) && /advanced-chart|widgetembed/.test(f.url())); velas = f ? await f.evaluate(() => document.querySelectorAll('canvas').length).catch(() => 0) : 0; if (velas > 3) break; await p.waitForTimeout(250); }
      console.log(QUE, d, tema, 'gráfico: ' + velas + ' camadas em ' + (Date.now() - t0) + ' ms'); await p.waitForTimeout(6000);
      await p.screenshot({ path: `${OUT}/grafico-${QUE}-${d}-${tema}.png` });
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(500); }
    else await p.waitForTimeout(3500);
    const n = `${QUE}-${d}-${tema}${pg.replace('#', '-')}`; const m = await p.evaluate(() => [document.documentElement.scrollHeight, innerHeight, document.documentElement.scrollWidth - innerWidth]);
    console.log(n, m[0] + 'px', (m[0] / m[1]).toFixed(1) + ' telas', 'lateral ' + m[2], er.join(' ; '), 'iframes ' + p.frames().map(f => f.url().slice(0, 60)).filter(u => /tradingview/.test(u)).length);
    if (pg) await p.locator(pg).screenshot({ path: `${OUT}/${n}.png` }); else { await p.addStyleTag({ content: '#lx-tabbar{display:none!important}' }); await p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); if (QUE === 'depois') await p.locator('#ficha').screenshot({ path: `${OUT}/ficha-${d}-${tema}.png` }); }
    await ctx.close(); });
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = t.shift());) await x().catch(e => console.log('ERRO ' + e.message.slice(0, 200))); })); await b.close(); })();

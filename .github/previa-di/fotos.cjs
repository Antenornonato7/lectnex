// uso: node fotos.cjs <pasta base url antes> <depois> <chromium|webkit>
const pw = require('playwright'); const fs = require('fs'); fs.mkdirSync('fotos', { recursive: true });
const [,, A, D, qual] = process.argv;
(async () => {
  const b = await pw[qual].launch(), dv = pw.devices;
  const casos = qual === 'webkit' ? [['iphone', { ...dv['iPhone 15'] }]] : [['computador', { viewport: { width: 1440, height: 900 } }], ['android', { ...dv['Pixel 7'] }]];
  await Promise.all(casos.flatMap(([n, o]) => [['antes', A, 'light'], ['depois', D, 'light'], ['depois-escuro', D, 'dark'], ['semtv', D, 'light']].map(async ([q, base, tema]) => {
    const c = await b.newContext({ ...o, deviceScaleFactor: n === 'computador' ? 1 : 1.5, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await c.addInitScript(t => { try { localStorage.setItem('lx-theme', t); localStorage.setItem('theme', t); localStorage.setItem('lx-ag-aba', 'curva'); } catch (_) {} }, tema);
    const p = await c.newPage(); p.on('pageerror', e => console.log('PAGEERROR', n, q, e.message));
    if (q === 'semtv') await p.route(/tradingview/, r => r.abort());
    await p.goto(base + '/macro.html#curva', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(3000);
    if (tema === 'dark') await p.evaluate(() => { document.documentElement.classList.add('dark'); });
    const alvo = q === 'antes' ? '#di-vertices' : '#di-b3';
    if (q === 'antes') await p.evaluate(() => { document.querySelector('#di-vertices').closest('details').open = true; });
    await p.locator(alvo).scrollIntoViewIfNeeded(); await p.waitForTimeout(q === 'semtv' ? 15000 : 11000);
    await p.evaluate(a => { const r = document.querySelector(a).getBoundingClientRect(); window.scrollBy(0, r.top - 150); }, alvo); await p.waitForTimeout(700);
    const m = await p.evaluate(() => ({ larg: document.documentElement.scrollWidth, vp: innerWidth, h: (document.querySelector('#di-tv') || {}).offsetHeight, ifr: !!document.querySelector('#di-tv iframe'), aberto: (document.querySelector('#di-tesouro') || {}).open, tema: document.documentElement.className.slice(0, 60) }));
    console.log('MEDIDA', n, q, JSON.stringify(m));
    for (const f of p.frames()) if (/market-quotes/.test(f.url())) console.log('QUADRO', n, q, (await f.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 700));
    await p.screenshot({ path: `fotos/${q}-${n}.jpg`, type: 'jpeg', quality: 78 }); await c.close();
  })));
  await b.close();
  for (const f of fs.readdirSync('fotos')) { const s = fs.readFileSync('fotos/' + f).toString('base64'); for (let i = 0; i < s.length; i += 6000) console.log(`FOTO ${f} ${s.slice(i, i + 6000)}`); }
})();

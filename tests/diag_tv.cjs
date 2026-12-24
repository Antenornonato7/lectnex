const { chromium } = require('playwright'); const fs = require('fs');
(async () => { const b = await chromium.launch(), out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
 for (const w of ['adv', 'sym', 'mini', 'info']) for (const [n, W] of [['cel', 390], ['pc', 900]]) for (const t of n === 'cel' ? ['light', 'dark'] : ['light']) {
  const p = await b.newPage({ viewport: { width: W, height: 800 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  p.on('console', m => m.type() === 'error' && console.log(w, m.text().slice(0, 200)));
  await p.goto(`http://localhost:8766/diag-tv.html?w=${w}&t=${t}`); await p.waitForTimeout(9000);
  for (const f of p.frames()) { const x = await f.evaluate(() => document.body.innerText).catch(() => ''); if (x) console.log(w, n, t, f.url().slice(0, 90), JSON.stringify(x.slice(0, 400))); }
  await p.screenshot({ path: `${out}/diag-${w}-${n}-${t}.png` }); await p.close(); }
 await b.close(); })();

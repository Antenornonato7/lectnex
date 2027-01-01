# navegadores: chromium webkit
# Lectnex PRO com dados de demonstração e o Livro com barras: login, Central e celular (Android e iPhone), antes e depois.
set -e
bash tests/pro/build-previa.sh "$RUNNER_TEMP/novo" | tail -1
( cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/velho" | tail -1 )
for d in novo velho; do cp pro/offline.html "$RUNNER_TEMP/$d/"; done
( cd "$RUNNER_TEMP/novo" && python3 -m http.server 8773 >/dev/null 2>&1 & )
( cd "$RUNNER_TEMP/velho" && python3 -m http.server 8774 >/dev/null 2>&1 & )
( python3 -m http.server 8775 >/dev/null 2>&1 & )
( cd "$ANTES" && python3 -m http.server 8776 >/dev/null 2>&1 & )
sleep 2
cat > "$RUNNER_TEMP/p.cjs" <<'J'
const { chromium, webkit, devices } = require('playwright');
(async () => {
  const S = process.env.SAIDA, C = await chromium.launch(), W = await webkit.launch();
  const T = [['pc', C, { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['android', C, devices['Pixel 7']], ['iphone', W, devices['iPhone 14']]];
  await Promise.all(T.flatMap(([tela, b, dev]) => [['depois', 8773, 8775], ['antes', 8774, 8776]].map(async ([n, demo, real]) => {
    const c = await b.newContext({ ...dev, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    const p = await c.newPage(); p.on('pageerror', e => console.log('erro', tela, n, e.message));
    await p.goto(`http://localhost:${demo}/index.html#/central`, { waitUntil: 'load' });
    await p.waitForSelector('#app:not([hidden])', { timeout: 20000 }).catch(() => console.log('sem #app', tela, n)); await p.waitForTimeout(4000);
    await p.screenshot({ path: `${S}/central-${tela}-${n}.png` });
    if (n === 'depois') console.log(tela, JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('.brand-logo')].map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height, Math.round(r.y)]; }))), 'vaza', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    if (n === 'depois' && tela === 'pc') for (const t of ['claro', 'ouro']) { await p.goto(`http://localhost:${demo}/index.html?tema=${t}#/visao`); await p.reload(); await p.waitForTimeout(3000); await p.screenshot({ path: `${S}/tema-${t}.png`, clip: { x: 0, y: 0, width: 1280, height: 200 } }); }
    await p.goto(`http://localhost:${real}/pro/index.html`, { waitUntil: 'load' }); await p.waitForTimeout(2500);
    await p.screenshot({ path: `${S}/login-${tela}-${n}.png` });
    await p.goto(`http://localhost:${real}/pro/offline.html`); await p.waitForTimeout(500); if (tela !== 'pc') await p.screenshot({ path: `${S}/offline-${tela}-${n}.png` });
    await c.close();
  })));
  await C.close(); await W.close();
})().catch(e => { console.error(e); process.exit(1); });
J
NODE_PATH=$PWD/node_modules node "$RUNNER_TEMP/p.cjs"

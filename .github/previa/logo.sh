# navegadores: chromium
# Fotos do logo novo, antes e depois, no computador e no celular.
set -e
( cd "$ANTES" && python3 -m http.server 8771 >/dev/null 2>&1 & )
( python3 -m http.server 8772 >/dev/null 2>&1 & )
sleep 2
cat > "$RUNNER_TEMP/fotos.cjs" <<'J'
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const S = process.env.SAIDA;
  const fora = /tradingview|onesignal|googletagmanager|google-analytics/;
  for (const [nome, porta] of [['antes', 8771], ['depois', 8772]])
    for (const [tela, vp, dpr] of [['pc', { width: 1280, height: 800 }, 1.5], ['cel', { width: 390, height: 844 }, 3]])
      for (const tema of ['claro', 'escuro']) {
        const c = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, isMobile: tela === 'cel', hasTouch: tela === 'cel', serviceWorkers: 'block', locale: 'pt-BR' });
        await c.route('**/*', r => fora.test(r.request().url()) ? r.abort() : r.continue());
        const p = await c.newPage();
        await p.goto(`http://localhost:${porta}/index.html`, { waitUntil: 'load' }); await p.waitForTimeout(3000);
        await p.evaluate(t => document.documentElement.classList.toggle('dark', t === 'escuro'), tema); await p.waitForTimeout(600);
        await p.screenshot({ path: `${S}/home-${tela}-${tema}-${nome}.png` });
        await c.close();
      }
  for (const [nome, porta] of [['antes', 8771], ['depois', 8772]])
    for (const [pg, arq] of [['acoes.html', 'bolsa'], ['pro/index.html', 'pro']])
      for (const [tela, vp] of [['pc', { width: 1280, height: 800 }], ['cel', { width: 390, height: 844 }]]) {
        const p = await b.newPage({ viewport: vp, serviceWorkers: 'block' });
        await p.route('**/*', r => fora.test(r.request().url()) ? r.abort() : r.continue());
        await p.goto(`http://localhost:${porta}/${pg}`, { waitUntil: 'load' }); await p.waitForTimeout(2500);
        await p.screenshot({ path: `${S}/${arq}-${tela}-${nome}.png` }); await p.close();
      }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
J
NODE_PATH=${NODE_PATH:-$PWD/node_modules:$(npm root -g)} node "$RUNNER_TEMP/fotos.cjs"

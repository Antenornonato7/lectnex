const pw = require('playwright'), path = require('path'); const { subir, opcoes } = require('./rede-servidor.cjs');
(async () => { let porta = 9500;
  for (const [n, o] of [['shell', opcoes('chromium')], ['shell-sem-args', {}], ['completo', Object.assign({ channel: 'chromium' }, opcoes('chromium'))]]) for (const dev of [{}, pw.devices['Pixel 7']]) {
    const br = await pw.chromium.launch(o), R = await subir({ raiz: path.resolve(__dirname, '../..'), porta: porta++ }), ctx = await br.newContext(dev); let p = await ctx.newPage();
    await p.goto(R.base + '/pro/offline.html'); await p.evaluate(s => localStorage.setItem('lx-pro-auth', s), JSON.stringify(R.sessao)); await p.goto(R.base + '/pro/#/central');
    await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && navigator.serviceWorker.controller && await caches.match('/pro/')); }, null, { timeout: 15000 });
    R.S.modo = 'sem'; const t = async (nome, pg) => { const r = await pg.goto(R.base + '/pro/?x=' + nome, { timeout: 5000 }).then(r => 'ok sw=' + (r && r.fromServiceWorker()), e => e.message.split('\n')[0]); console.log(n, dev.isMobile ? 'celular' : 'mesa', nome, r); };
    await t('mesma', p); const p2 = await ctx.newPage(); await t('nova', p2); await new Promise(r => setTimeout(r, 1500)); await t('nova-de-novo', p2); await p2.goto(R.base + '/pro/offline.html').catch(() => { }); await t('nova-3', p2);
    await br.close(); await R.parar(); }
  process.exit(0); })();

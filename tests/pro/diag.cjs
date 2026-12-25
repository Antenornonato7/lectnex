const pw = require('playwright'), path = require('path'); const { subir, opcoes } = require('./rede-servidor.cjs'); const pausa = ms => new Promise(r => setTimeout(r, ms));
(async () => { let porta = 9500;
  const um = async (nome, prep) => {
    const br = await pw.chromium.launch(opcoes('chromium')), R = await subir({ raiz: path.resolve(__dirname, '../..'), porta: porta++ }), ctx = await br.newContext(); let p = await ctx.newPage();
    const L = m => console.log(nome.padEnd(26), m); ctx.on('serviceworker', w => L('sw criado ' + w.url())); p.on('console', m => /error/i.test(m.type()) && L('console ' + m.text().slice(0, 140)));
    await p.goto(R.base + '/pro/offline.html'); await p.evaluate(s => localStorage.setItem('lx-pro-auth', s), JSON.stringify(R.sessao)); await p.goto(R.base + '/pro/#/central');
    await p.waitForFunction(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && navigator.serviceWorker.controller && await caches.match('/pro/')); }, null, { timeout: 15000 });
    L('estado ' + await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return JSON.stringify([r.active && r.active.state, !!r.waiting, !!r.installing, (await caches.keys()).join()]); }));
    await prep(R, p); R.S.pedidos.length = 0;
    const r = await p.goto(R.base + '/pro/?x=1', { timeout: 6000 }).then(r => 'ok sw=' + (r && r.fromServiceWorker()), e => e.message.split('\n')[0]); L(R.S.modo + ' → ' + r);
    L(JSON.stringify(R.S.pedidos.filter(x => /x=1|sw\.js/.test(x.u)).map(x => [x.u, x.h['sec-fetch-dest'], x.h['sec-fetch-mode'], x.h['service-worker'] || ''])));
    await br.close(); await R.parar(); };
  await Promise.all([um('na hora, sem', async R => { R.S.modo = 'sem'; }), um('na hora, bom', async () => { }), um('espera 4s, sem', async R => { await pausa(4000); R.S.modo = 'sem'; })]);
  await Promise.all([um('recarrega, sem', async (R, p) => { await p.reload(); await pausa(500); R.S.modo = 'sem'; }), um('na hora, pendurado', async R => { R.S.modo = 'pendurado'; }), um('espera a rede, sem', async (R, p) => { await p.waitForLoadState('networkidle').catch(() => { }); R.S.modo = 'sem'; })]);
  process.exit(0); })();

bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null
(cd "$RUNNER_TEMP/p" && exec python3 -m http.server 8770 >/dev/null 2>&1) &
sleep 1
cat > fotos.cjs <<'J'
const pw = require('playwright'), fs = require('fs'), O = process.env.SAIDA, B = 'http://localhost:8770';
const T = [['lectnex', 'Painel LECTNEX'], ['consolidacao', 'Consolidação por ativo'], ['ativo?id=a1', 'Ficha do ativo'], ['pregoes', 'Diário do mercado'], ['macro', 'Análise macro'], ['fundamentos', 'Análise fundamentalista']];
const P = [['computador', 'chromium', { viewport: { width: 1440, height: 900 } }], ['android', 'chromium', pw.devices['Pixel 7']], ['iphone', 'webkit', pw.devices['iPhone 14']]];
(async () => { let ruim = 0;
  await Promise.all(P.map(async ([n, m, o]) => { const br = await pw[m].launch(), c = await br.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', ...o }), p = await c.newPage(); const erros = [];
    p.on('pageerror', e => erros.push(e.message)); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    for (const [h] of T) { await p.goto(B + '/index.html#/' + h); await p.waitForTimeout(3500);
      if (h === 'consolidacao') { const b = p.locator('#main button').filter({ hasText: /^Ativos$/ }).first(); if (await b.count()) { await b.click(); await p.waitForTimeout(600); } }
      const larg = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); if (larg[0] > larg[1] + 1) { console.log('ERRO', n, h, 'passa da largura', larg); ruim = 1; }
      if (h.startsWith('ativo') && n !== 'computador') { const g = p.locator('#fa-graf'); if (await g.count()) await g.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); }
      await p.screenshot({ path: `${O}/${n}-${h.replace(/\W.*/, '')}.png` }); }
    console.log(n, 'erros de página:', erros.length, erros.slice(0, 3).join(' | ')); if (erros.length) ruim = 1; await br.close(); }));
  const br = await pw.chromium.launch(), img = (n, h, w) => `<figure style="margin:0;width:${w}px"><img src="data:image/png;base64,${fs.readFileSync(`${O}/${n}-${h.replace(/\W.*/, '')}.png`).toString('base64')}" style="width:100%;border:1px solid #ccc;border-radius:8px"><figcaption style="font:600 15px sans-serif;margin-top:6px">${T.find(t => t[0] === h)[1]}</figcaption></figure>`;
  for (const [f, ns, w] of [['quadro-computador', ['computador'], 760], ['quadro-android', ['android'], 290], ['quadro-iphone', ['iphone'], 290]]) { const p = await br.newPage({ viewport: { width: w === 760 ? 1600 : 1900, height: 800 } });
    await p.setContent(`<body style="margin:24px;background:#fff"><h1 style="font:700 24px sans-serif;margin:0 0 16px">Lectnex PRO · prévia com dados de demonstração · ${ns[0] === 'iphone' ? 'iPhone 14 (motor do Safari)' : ns[0] === 'android' ? 'Android (Pixel 7)' : 'computador'}</h1><div style="display:flex;flex-wrap:wrap;gap:18px">${ns.map(n => T.map(t => img(n, t[0], w)).join('')).join('')}</div>`); await p.waitForTimeout(400);
    await p.screenshot({ path: `${O}/${f}.png`, fullPage: true }); }
  await br.close(); process.exit(ruim); })();
J
node fotos.cjs

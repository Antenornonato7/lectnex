# navegadores: chromium
mkdir -p "$RUNNER_TEMP/site"; cp -r *.html assets data "$RUNNER_TEMP/site/" 2>/dev/null || true
sed -i 's/; upgrade-insecure-requests//' "$RUNNER_TEMP/site/macro.html"
python3 -m http.server 8080 -d "$RUNNER_TEMP/site" >/dev/null 2>&1 &
sleep 1
cat > fotos.cjs <<'J'
const pw = require('playwright'), W = 'chromium' === 'webkit', O = process.env.SAIDA; let ruim = 0;
const ok = (c, m) => { if (!c) ruim++; console.log(c ? 'OK   ' : 'FALHA', m); };
(async () => {
  const b = await pw[W ? 'webkit' : 'chromium'].launch();
  const ap = W ? { iphone: { ...pw.devices['iPhone 15'] } } : { computador: { viewport: { width: 1440, height: 900 } }, android: { ...pw.devices['Pixel 7'] } };
  const abre = async (o, { esc, sem, venc, dia } = {}) => {
    const c = await b.newContext({ ...o, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await c.newPage(); p.erros = [];
    p.on('pageerror', e => p.erros.push(e.message));
    await c.addInitScript(([e, v]) => { try { if (e) localStorage.setItem('lectnex-theme', 'dark'); if (v && !localStorage.getItem('lx-di-venc')) localStorage.setItem('lx-di-venc', v); } catch (_) { } }, [esc, venc]);
    if (sem) await c.route(/tradingview/, r => r.abort());
    if (dia) await p.clock.setFixedTime(new Date(dia));
    await p.goto('http://localhost:8080/macro.html#curva', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500); await p.getByRole('button', { name: 'Recusar' }).click({ timeout: 4000 }).catch(() => console.log('sem aviso de cookies'));
    await p.evaluate(() => document.getElementById('di-b3').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500);
    return p;
  };
  const hist = p => p.evaluate(() => { const r = document.getElementById('di-hist').getBoundingClientRect(); scrollBy(0, r.bottom - innerHeight + (innerWidth < 700 ? 130 : 70)); });
  const foto = (p, n) => p.screenshot({ path: `${O}/${n}.png` });
  const src = p => p.evaluate(() => { const f = document.querySelector('#di-graf iframe'); return f ? decodeURIComponent(f.src) : ''; });
  const cor = async (p, n) => { const c = await p.evaluate(() => { const c = document.querySelector('#di-hist-b [aria-pressed="true"]'), o = document.querySelector('#di-hist-b [aria-pressed="false"]'); return [getComputedStyle(c).backgroundColor, getComputedStyle(c).color, getComputedStyle(o).backgroundColor]; }); console.log(n, c.join(' | ')); ok(c[0] !== c[2] && c[0] !== c[1], n + ': botão escolhido destacado e legível'); };
  const T = [];
  for (const [n, o] of Object.entries(ap)) {
    T.push(async () => {   // claro + toques nos botões
      const p = await abre(o); await hist(p); await p.waitForTimeout(15000); await hist(p); await p.waitForTimeout(700); await foto(p, 'depois-' + n);
      const m = await p.evaluate(() => ({ b: [...document.querySelectorAll('#di-hist-b button')].map(x => [x.textContent, x.getAttribute('aria-pressed'), Math.round(x.getBoundingClientRect().height), x.scrollWidth > x.clientWidth]), larg: document.documentElement.scrollWidth - innerWidth, t: document.getElementById('di-hist-t').textContent }));
      console.log(n, JSON.stringify(m)); ok(m.b.length === 8 && m.b[2][1] === 'true' && m.b.filter(x => x[1] === 'true').length === 1, n + ': 8 botões, jan/2029 marcado'); ok(m.larg <= 0, n + ': sem rolagem lateral'); ok(!m.b.some(x => x[3]), n + ': textos cabem nos botões');
      await cor(p, n); ok(/DI1F2029\|12M/.test(await src(p)), n + ': gráfico da 2029');
      for (const y of [2027, 2028, 2030, 2031, 2032, 2033, 2034]) { await p.click(`#di-hist-b [data-v="${y}"]`); await p.waitForTimeout(900); const s = await src(p); ok(s.includes('DI1F' + y) && (y !== 2034 || !s.includes('12m')), `${n}: botão ${y} troca o gráfico`); }
      await p.waitForTimeout(8000); await hist(p); await p.waitForTimeout(400); await foto(p, 'depois-jan2034-' + n);
      ok(await p.isVisible('#di-hist-nota'), n + ': aviso da 2034 visível');
      await p.evaluate(() => toggleTheme()); await p.waitForTimeout(1500); ok(/DI1F2034/.test(await src(p)) && /dark/.test(await src(p)), n + ': tema escuro mantém a 2034');
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500); ok(await p.getAttribute('#di-hist-b [data-v="2034"]', 'aria-pressed') === 'true', n + ': escolha guardada');
      ok(!p.erros.length, n + ': sem erro de script ' + p.erros.join(' / '));
    });
    T.push(async () => { const p = await abre(o, { esc: 1, venc: '2031' }); await hist(p); await p.waitForTimeout(15000); await hist(p); await p.waitForTimeout(700); await foto(p, 'depois-escuro-' + n); await cor(p, n + ' escuro'); });
    T.push(async () => { const p = await abre(o); await p.waitForTimeout(18000); const el = await p.$('#di-b3'); await el.screenshot({ path: `${O}/painel-${n}.png` }); });
    T.push(async () => { const p = await abre(o, { sem: 1 }); await p.waitForTimeout(16000); ok(await p.isHidden('#di-hist') && await p.isVisible('#di-tv-nao'), n + ': sem TradingView, um aviso só'); await p.evaluate(() => document.getElementById('di-b3').scrollIntoView({ block: 'start' })); await p.waitForTimeout(500); await foto(p, 'semtv-' + n); });
  }
  T.push(async () => { const p = await abre(Object.values(ap)[0], { dia: '2027-01-05T15:00:00Z' }); const l = await p.evaluate(() => [...document.querySelectorAll('#di-hist-b button')].map(x => x.textContent + (x.getAttribute('aria-pressed') === 'true' ? '*' : ''))); console.log('5/1/2027:', l.join(' ')); ok(l[0] === 'jan/2028' && l[7] === 'jan/2035' && l.includes('jan/2029*'), 'virada do ano: 2028 a 2035, começa na 2029'); });
  let i = 0; await Promise.all([1, 2, 3, 4].map(async () => { while (i < T.length) { const f = T[i++]; await f().catch(e => ok(false, e.message.slice(0, 300))); } }));
  await b.close(); process.exit(ruim ? 1 : 0);
})();
J
node fotos.cjs

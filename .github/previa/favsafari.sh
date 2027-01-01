# navegadores: webkit
bash tests/pro/build-previa.sh /tmp/pv >/dev/null; (cd "$ANTES" && bash tests/pro/build-previa.sh /tmp/pa >/dev/null)
(cd /tmp/pv && python3 -m http.server 8799 >/dev/null 2>&1) & (cd /tmp/pa && python3 -m http.server 8798 >/dev/null 2>&1) &
sleep 2
cat > diag-fav.cjs <<'JS'
const pw = require('playwright');
(async () => { const br = await pw.webkit.launch();
  await Promise.all([['main', 8798], ['nova', 8799]].map(async ([nome, porta]) => { const B = 'http://localhost:' + porta, cx = await br.newContext({ locale: 'pt-BR', serviceWorkers: 'block', viewport: { width: 1440, height: 900 } }), p = await cx.newPage(); await p.route(u => !u.href.startsWith(B), r => r.abort());
    const est = async t => console.log(nome, t, JSON.stringify(await p.evaluate(() => { const W = innerWidth, corta = e => { for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) if (getComputedStyle(x).overflowX !== 'visible') return true; }; const L = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1 && !corta(e)); return { sobra: document.documentElement.scrollWidth - W, L: L.filter(e => ![...e.children].some(c => L.includes(c))).slice(0, 5).map(e => { let c = [], x = e; for (let i = 0; i < 6 && x; i++, x = x.parentElement) c.push(x.tagName + (x.id ? '#' + x.id : '') + '.' + String(x.className.baseVal ?? x.className).slice(0, 40)); return c.join(' < ') + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right) + ' ' + (e.getAttribute('style') || ''); }) }; })));
    await p.goto(`${B}/index.html?tema=terminal#/diario`); await p.waitForFunction(() => document.querySelectorAll('#main .abas-cart a').length > 1); await p.waitForTimeout(1500); await est('1440');
    for (const w of [1300, 1100, 1024]) { await p.setViewportSize({ width: w, height: 800 }); await p.waitForTimeout(700); await est('encolheu ' + w); }
    await p.reload(); await p.waitForFunction(() => document.querySelectorAll('#main .abas-cart a').length > 1); await p.waitForTimeout(1500); await est('aberta já em 1024'); }));
  await br.close(); })().catch(e => { console.log(e.stack); process.exit(1); });
JS
node diag-fav.cjs 2>&1 | tee "$SAIDA/log.txt"; rm diag-fav.cjs
(cd /tmp/pv && node "$GITHUB_WORKSPACE/tests/pro/menu.cjs" http://localhost:8799) 2>&1 | grep -v "^ok" | cut -c1-700 | tee "$SAIDA/menu.txt"

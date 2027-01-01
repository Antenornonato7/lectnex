# navegadores: webkit
bash tests/pro/build-previa.sh /tmp/pv >/dev/null
(cd /tmp/pv && python3 -m http.server 8799 >/dev/null 2>&1) &
sleep 2
cat > diag-fav.cjs <<'JS'
const pw = require('playwright'), B = 'http://localhost:8799';
(async () => { const br = await pw.webkit.launch(), cx = await br.newContext({ locale: 'pt-BR', serviceWorkers: 'block', viewport: { width: 1440, height: 900 } }), p = await cx.newPage();
  await p.route(u => !u.href.startsWith(B), r => r.abort()); p.on('pageerror', e => console.log('ERRO JS', e.message)); p.on('load', () => console.log('  (load)'));
  const est = async t => console.log(t, JSON.stringify(await p.evaluate(() => { const W = innerWidth; return { h: location.hash, estrela: (document.getElementById('fav-topo') || {}).ariaPressed, fav: [...document.querySelectorAll('#side .t-fav .item')].map(e => e.dataset.go), est: [...document.querySelectorAll('#side .fav-est button')].map(e => [e.dataset.go, Math.round(e.getBoundingClientRect().width)]), disp: (x => x && getComputedStyle(x).display)(document.querySelector('#side .fav-est')), ls: Object.keys(localStorage).map(k => k + '=' + localStorage[k].slice(0, 160)), sobra: document.documentElement.scrollWidth - W, fora: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > W + 1).slice(0, 4).map(e => e.tagName + '.' + e.className + '#' + e.id + ' ' + Math.round(e.getBoundingClientRect().right)) }; })));
  const abre = async r => { await p.goto(`${B}/index.html?tema=terminal#/${r}`, { waitUntil: 'load' }); await p.waitForFunction(() => document.querySelectorAll('#side button').length > 2 && document.querySelectorAll('#main .abas-cart a').length > 1); await p.waitForTimeout(900); };
  await abre('patrimonio');
  for (const id of ['diario', 'patrimonio', 'macro']) { await abre(id); await est('antes ' + id); await p.evaluate(() => document.getElementById('fav-topo').click()); await p.waitForTimeout(250); await est('clicou ' + id); }
  await abre('diario'); await est('diario'); await abre('patrimonio'); await abre('diario'); await est('diario de novo');
  for (const w of [1100]) { await p.setViewportSize({ width: w, height: 800 }); for (const ms of [300, 1000, 2500]) { await p.waitForTimeout(ms); await est(w + ' +' + ms); } }
  await br.close(); })().catch(e => { console.log(e.stack); process.exit(1); });
JS
node diag-fav.cjs 2>&1 | tee "$SAIDA/log.txt"
rm diag-fav.cjs

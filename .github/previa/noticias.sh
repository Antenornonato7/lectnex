# navegadores: chromium webkit
python3 tests/reacao_barras.py | tail -1
python3 -m http.server 8766 >/dev/null 2>&1 & A=$!
sleep 1; node tests/noticias.cjs http://localhost:8766 | grep -v '✅' || true
grep -rl upgrade-insecure --include=*.html *.html | xargs sed -i 's/ *upgrade-insecure-requests;*//'
(cd "$ANTES" && grep -rl upgrade-insecure --include=*.html *.html | xargs sed -i 's/ *upgrade-insecure-requests;*//')
python3 -m http.server 8767 -d "$ANTES" >/dev/null 2>&1 & B=$!
cat > _f.cjs <<'J'
const { chromium, webkit } = require('playwright'); const S = process.env.SAIDA;
(async () => { const C = await chromium.launch(), K = await webkit.launch();
  for (const [q, P] of [['antes', 8767], ['depois', 8766]]) for (const [n, b, w, h] of [['pc', C, 1440, 1100], ['iphone', K, 390, 844]]) for (const d of ['2026-12-04', '2026-12-29']) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', isMobile: w < 500, hasTouch: w < 500 });
    await c.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('theme', 'dark'); localStorage.setItem('lectnex-theme', 'dark'); } catch (_) { } });
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO', q, n, d, e.message)); await p.route(u => u.hostname !== 'localhost', r => r.abort());
    await p.goto(`http://localhost:${P}/hoje.html?dia=${d}`, { waitUntil: 'load' }); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${S}/${n}-${d}-${q}.png`, fullPage: true }); console.log(q, n, d, (await p.innerText('#nt-lista li')).replace(/\n+/g, ' ')); await c.close();
  } await C.close(); await K.close(); })();
J
node _f.cjs; kill $A $B

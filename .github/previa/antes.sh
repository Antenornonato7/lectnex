# navegadores: chromium
(cd "$ANTES" && python3 -m http.server 8766 >/dev/null 2>&1) &
sleep 1; cat > _antes.cjs <<'J'
const { chromium } = require('playwright'); const S = process.env.SAIDA;
const BL = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|bcb\.gov|awesomeapi|brapi|yahoo|supabase)/;
(async () => { const b = await chromium.launch();
  await Promise.all([['antes-pc', 1440, 900, 'dark'], ['antes-cel', 390, 844, 'dark'], ['antes-pc-claro', 1440, 900, 'light'], ['antes-cel-claro', 390, 844, 'light']].map(async ([n, w, h, t]) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', deviceScaleFactor: w < 700 ? 2 : 1.25 });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('theme', t); localStorage.setItem('lectnex-theme', t); } catch (_) { } }, t);
    const p = await c.newPage(); await p.route(BL, r => r.abort()); await p.clock.install({ time: new Date('2026-12-30T08:00:00-03:00') });
    await p.goto('http://localhost:8766/macro.html', { waitUntil: 'load' }); await p.evaluate(t => document.documentElement.classList.toggle('dark', t === 'dark'), t); await p.clock.runFor(2500); await p.waitForTimeout(900);
    await p.screenshot({ path: `${S}/${n}.png`, fullPage: true }); console.log(n); }));
  await b.close(); })();
J
node _antes.cjs; kill %1 2>/dev/null; pkill -P $$ python3 2>/dev/null; true

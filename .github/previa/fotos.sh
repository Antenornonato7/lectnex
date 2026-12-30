# navegadores: chromium
[ -f data/mundo.json ] || { echo "faltam data/mundo.json e data/mundo-ano.json"; exit 1; }
python3 -m http.server 8766 >/dev/null 2>&1 &
(cd "$ANTES" && python3 -m http.server 8767 >/dev/null 2>&1 &)
sleep 1
cat > fotos.cjs <<'J'
const { chromium } = require('playwright'), fs = require('fs'), S = process.env.SAIDA, B = 'http://localhost:8766/', ler = p => JSON.parse(fs.readFileSync(p));
const D = ler('data/dias/2026-12-29.json'), M = ler('.github/previa/mundo-29-13h.json'), N = { mercado: { ...D, ibov: { ...D.ibov, pontos: D.ibov.pontos.filter(p => p[0] < '13:00') }, dolar: { ...D.dolar, oficial: undefined, pontos: D.dolar.pontos.filter(p => p[0] < '13:00') } }, noticias: [], hoje: [] };
(async () => {
  const br = await chromium.launch();
  const pg = async (w, h, tema, hora) => { const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1.5, isMobile: w < 500, hasTouch: w < 500, colorScheme: tema, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema === 'dark' ? 'dark' : 'light');
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO JS', e.message));
    if (hora) { await p.clock.setFixedTime(new Date(hora)); await p.route('**/ao-vivo/*.json*', r => r.fulfill({ json: r.request().url().includes('mundo') ? M : N })); } return p; };
  const T = '2026-12-29T13:00:00-03:00';
  for (const [w, h, nome] of [[1440, 900, 'computador'], [390, 844, 'celular']]) for (const tema of ['dark', 'light']) {
    const n = `${nome}-${tema === 'dark' ? 'escuro' : 'claro'}`, p = await pg(w, h, tema, T);
    await p.goto(B + 'futuros.html', { waitUntil: 'load' }); await p.waitForSelector('.ww-q-barras svg'); await p.waitForTimeout(9000);
    await p.addStyleTag({ content: '#lx-header,#lx-tabbar{position:static!important} #lx-tabbar{display:none!important}' });
    await p.screenshot({ path: `${S}/win-wdo-${n}.png`, fullPage: true });
    for (const id of ['mundo', 'parecidos', 'dado']) await p.locator('#' + id).screenshot({ path: `${S}/${id}-${n}.png` });
    if (tema === 'dark') { await p.locator('[data-p="1a"]').click(); await p.waitForTimeout(300); await p.locator('#mundo').screenshot({ path: `${S}/mundo-1ano-${n}.png` }); await p.locator('[data-p="5d"]').click(); await p.waitForTimeout(300); await p.locator('#mundo').screenshot({ path: `${S}/mundo-5dias-${n}.png` });
      const g = await p.locator('.ww-d-graf').boundingBox(); await p.locator('.ww-d-graf').scrollIntoViewIfNeeded(); await p.locator('.ww-d-graf').hover({ position: { x: g.width * .6, y: 120 } }); await p.locator('#parecidos').screenshot({ path: `${S}/parecidos-toque-${n}.png` });
      for (const [k, b] of [['antes', 'http://localhost:8767/futuros.html#risco'], ['depois', B + 'risco-diario.html#risco'], ['pelo link antigo', B + 'futuros.html#risco'], ['diario', B + 'risco-diario.html#diario']]) { const q = await pg(w, h, tema); await q.goto(b, { waitUntil: 'load' }); await q.waitForTimeout(2500); console.log(nome, k, JSON.stringify(await q.evaluate(() => { const r = s => { const e = document.querySelector(s); return e && Math.round(e.getBoundingClientRect().top); }; return { url: location.pathname + location.hash, rolou: Math.round(scrollY), abas: r('#fu-abas'), risco: r('#risco'), diario: r('#diario') }; }))); await q.context().close(); }
      for (const u of ['risco-diario.html#risco', 'ferramentas.html']) { await p.goto(B + u, { waitUntil: 'load' }); await p.waitForTimeout(1200); await p.screenshot({ path: `${S}/${u.split('.')[0]}-${n}.png` }); } }
    await p.context().close();
    if (tema === 'dark') { const a = await pg(w, h, tema); await a.goto(B + 'futuros.html', { waitUntil: 'load' }); await a.waitForSelector('.ww-q-barras svg'); await a.waitForTimeout(1500); await a.addStyleTag({ content: '#lx-header,#lx-tabbar{position:static!important} #lx-tabbar{display:none!important}' }); for (const id of ['mundo', 'parecidos']) await a.locator('#' + id).screenshot({ path: `${S}/${id}-de-agora-${n}.png` });
      const x = await pg(w, h, tema, '2026-12-29T20:00:00-03:00'); await x.unroute('**/ao-vivo/*.json*'); await x.route('**/ao-vivo/*.json*', r => r.fulfill({ status: 404 })); for (const [k, b] of [['antes', 'http://localhost:8767/'], ['depois', B]]) { await x.goto(b, { waitUntil: 'load' }); await x.waitForTimeout(2500); await x.locator('#ms-chart').screenshot({ path: `${S}/home-ibov-${k}-${n}.png` }); } }
  }
  await br.close();
})().catch(e => { console.log('FALHOU', e); process.exit(1); });
J
node fotos.cjs; rm fotos.cjs; ls "$SAIDA"

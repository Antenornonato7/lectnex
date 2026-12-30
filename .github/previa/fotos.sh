# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
(cd "$ANTES" && python3 -m http.server 8767 >/dev/null 2>&1 &)
sleep 1
cat > fotos.cjs <<'J'
const { chromium } = require('playwright'), S = process.env.SAIDA, B = 'http://localhost:8766/acoes.html', A = 'http://localhost:8767/acoes.html';
(async () => {
  const br = await chromium.launch();
  const pg = async (w, h, tema) => { const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1.5, isMobile: w < 500, hasTouch: w < 500, colorScheme: tema, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block' });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema);
    const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO JS', e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load|ERR_|tradingview/i.test(m.text()) && console.log('console', m.text().slice(0, 200))); return p; };
  const est = p => p.addStyleTag({ content: '#lx-header{position:static!important} #lx-tabbar{display:none!important} #bo-abas{position:static!important}' });
  for (const [w, h, nome] of [[1440, 1000, 'computador'], [390, 844, 'celular']]) for (const tema of ['dark', 'light']) {
    const n = `${nome}-${tema === 'dark' ? 'escuro' : 'claro'}`, p = await pg(w, h, tema); await p.goto(B, { waitUntil: 'load' }); await p.waitForSelector('[data-mp]'); await p.waitForSelector('#bn-lista li'); await p.waitForTimeout(6000);
    console.log(n, 'rolagem', await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight].join(' ')));
    if (tema === 'dark') await p.screenshot({ path: `${S}/tela1-${n}.png` });
    await est(p); await p.screenshot({ path: `${S}/bolsa-${n}.png`, fullPage: true });
    for (const id of ['mapa', 'sinais', 'filtro', 'ficha']) await p.locator('#' + id).screenshot({ path: `${S}/${id}-${n}.png` });
    if (tema === 'dark') {
      await p.locator('#bn-per [data-p="m"]').click(); await p.locator('#mapa').screenshot({ path: `${S}/mapa-mes-${n}.png` }); await p.locator('#bn-per [data-p="d"]').click();
      await p.locator('[data-set]').first().click(); await p.locator('#mapa').screenshot({ path: `${S}/mapa-setor-${n}.png` }); await p.locator('#bn-volta').click();
      await p.locator('#bn-c-div').uncheck(); await p.locator('#bn-f-setor').selectOption('Construção e shoppings'); await p.locator('#filtro').screenshot({ path: `${S}/filtro-setor-${n}.png` });
      await p.locator('#bn-lista button').first().click(); await p.waitForTimeout(2500); await p.screenshot({ path: `${S}/toque-${n}.png` });
      const a = await pg(w, h, tema); await a.goto(A, { waitUntil: 'load' }); await a.waitForTimeout(6000); await est(a); await a.screenshot({ path: `${S}/antes-${n}.png`, fullPage: true }); await a.context().close(); }
    await p.context().close();
  }
  await br.close();
})().catch(e => { console.log('FALHOU', e); process.exit(1); });
J
node fotos.cjs; rm fotos.cjs

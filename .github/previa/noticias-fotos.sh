# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
(cd "$ANTES" && python3 -m http.server 8767 >/dev/null 2>&1 &)
sleep 1
cat > fotos.cjs <<'J'
const { chromium } = require('playwright'), fs = require('fs'), S = process.env.SAIDA, B = 'http://localhost:8766/', ler = p => JSON.parse(fs.readFileSync(p));
const D = ler('data/dias/2026-12-29.json'), AV = ler('.github/previa/noticias-29.json'), VIVO = { mercado: D, noticias: [], hoje: AV.hoje };
const meio = { mercado: { ...D, ibov: { ...D.ibov, pontos: D.ibov.pontos.filter(p => p[0] <= '14:30') }, dolar: { ...D.dolar, oficial: undefined, pontos: D.dolar.pontos.filter(p => p[0] <= '14:30') }, marcadores: D.marcadores.filter(x => x.hora <= '14:30') }, noticias: [], hoje: AV.hoje.filter(x => x.publicado.slice(11, 16) <= '14:30') };
(async () => {
  const br = await chromium.launch(), ini = Date.now();
  const pg = async (w, h, tema, hora, vivo) => { const c = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1.5, isMobile: w < 500, hasTouch: w < 500, locale: 'pt-BR', timezoneId: 'America/Chicago', serviceWorkers: 'block', reducedMotion: 'reduce' });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } }, tema); const p = await c.newPage(); p.on('pageerror', e => console.log('ERRO JS', e.message)); await p.clock.setFixedTime(new Date(hora)); await p.route('**/ao-vivo/noticias-agora*', r => r.fulfill({ json: vivo })); return p; };
  const T = '2026-12-30T05:00:00-03:00', pronto = async p => { await p.waitForSelector('#nt:not([data-espera])'); await p.waitForTimeout(500); };
  const uma = async (w, h, tela, tema) => { const n = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`, p = await pg(w, h, tema, T, VIVO), f = x => ({ path: `${S}/${x}-${n}.png` });
    await p.goto(B + 'hoje.html'); await pronto(p); await p.screenshot({ ...f('noticias'), fullPage: true }); await p.screenshot(f('noticias-topo'));
    await p.locator('.nt-assuntos a', { hasText: 'Banco do Brasil' }).click(); await p.waitForTimeout(400); await p.screenshot(f('assunto'));
    await p.goto(B + 'ferramentas.html'); await p.waitForTimeout(900); await p.screenshot(f('calculadoras')); await p.goto(B + 'manchetes.html?q=payroll'); await p.waitForTimeout(1500); await p.screenshot(f('arquivo'));
    await p.goto('http://localhost:8767/ferramentas.html'); await p.waitForTimeout(900); await p.screenshot(f('antes-ferramentas')); await p.goto('http://localhost:8767/hoje.html'); await p.waitForTimeout(1500); await p.screenshot(f('antes-hoje'));
    if (tema === 'dark') { await p.goto(B + 'ferramentas.html'); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById('lx-footer').scrollIntoView()); if (w < 500) await p.locator('.lx-foot-col summary').first().click(); await p.waitForTimeout(400); await p.screenshot(f('rodape')); }
    await p.context().close(); const q = await pg(w, h, tema, '2026-12-29T14:32:00-03:00', meio); await q.goto(B + 'hoje.html'); await pronto(q); await q.screenshot({ path: `${S}/pregao-aberto-${n}.png` }); await q.context().close(); };
  await Promise.all([[1440, 900, 'computador', 'dark'], [1440, 900, 'computador', 'light'], [390, 844, 'celular', 'dark'], [390, 844, 'celular', 'light']].map(a => uma(...a)));
  console.log('segundos', (Date.now() - ini) / 1e3); await br.close();
})().catch(e => { console.log('FALHOU', e); process.exit(1); });
J
node fotos.cjs; rm fotos.cjs; ls "$SAIDA"

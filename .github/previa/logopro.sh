# navegadores: chromium
# Lectnex PRO com dados de demonstração: três ideias de logo no cabeçalho, no computador e no celular.
set -e
bash tests/pro/build-previa.sh "$RUNNER_TEMP/pro" | tail -1
( cd "$RUNNER_TEMP/pro" && python3 -m http.server 8773 >/dev/null 2>&1 & )
sleep 2
cat > "$RUNNER_TEMP/p.cjs" <<'J'
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const S = process.env.SAIDA;
  for (const [tela, vp, dpr] of [['pc', { width: 1280, height: 800 }, 2], ['cel', { width: 390, height: 844 }, 3]]) {
    const c = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, isMobile: tela === 'cel', hasTouch: tela === 'cel', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    const p = await c.newPage(); p.on('pageerror', e => console.log('erro', e.message));
    await p.goto('http://localhost:8773/index.html#/visao', { waitUntil: 'load' });
    await p.waitForSelector('#app:not([hidden])', { timeout: 20000 }).catch(() => console.log('sem #app')); await p.waitForTimeout(4000);
    await p.screenshot({ path: `${S}/pro-${tela}-0.png` });
    for (const n of [1, 2, 3]) {
      const svg = fs.readFileSync(`.github/previa/${n}.svg`, 'utf8');
      const q = await p.evaluate(s => { let q = 0; document.querySelectorAll('.brand').forEach(e => { const a = e.querySelector('.brand-bars, .lg-novo'); if (!a) return; const d = document.createElement('span'); d.className = 'lg-novo'; d.style.cssText = 'display:inline-flex;width:28px;height:28px;flex:none'; d.innerHTML = s; d.firstElementChild.style.cssText = 'width:28px;height:28px;display:block'; a.replaceWith(d); q++; }); return q; }, svg);
      console.log(tela, n, q); await p.screenshot({ path: `${S}/pro-${tela}-${n}.png` });
    }
    await c.close();
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
J
NODE_PATH=$PWD/node_modules node "$RUNNER_TEMP/p.cjs"

const { chromium } = require('playwright'); const fs = require('node:fs'); const S = process.env.SAIDA;
const V = { antes: 'http://localhost:8801', depois: 'http://localhost:8802' };
const BLOQ = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|yahoo|supabase)/;
(async () => {
  const b = await chromium.launch(); const erros = [];
  const abrir = async (w, h, tema) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w < 500 ? 2 : 1, colorScheme: tema, reducedMotion: 'reduce', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) {} }, tema); await c.route(BLOQ, r => r.abort()); return c; };
  const pags = { 'dia-0312': 'manchetes/2026-12-03.html', 'dia-1112': 'manchetes/2026-12-11.html', 'busca': 'manchetes.html?q=santander%20190%20mil', 'grafico-0312': 'hoje.html?dia=2026-12-03' };
  for (const [v, base] of Object.entries(V)) for (const [tela, w, h] of [['celular', 390, 844], ['computador', 1280, 900]]) for (const tema of ['light', 'dark']) {
    const c = await abrir(w, h, tema);
    for (const [n, u] of Object.entries(pags)) { const p = await c.newPage(); p.on('pageerror', e => erros.push(`${v} ${n}: ${e.message}`));
      await p.goto(`${base}/${u}`, { waitUntil: 'load' }); await p.waitForTimeout(1500); await p.screenshot({ path: `${S}/${n}_${v}_${tela}_${tema}.png`, fullPage: true }); await p.close(); }
    await c.close(); }
  // todos os dias: página do dia, gráfico do dia e simulador
  const lista = JSON.parse(fs.readFileSync('.github/previa/final.json')); const dias = JSON.parse(fs.readFileSync('data/dias/indice.json')).dias;
  const c = await abrir(390, 844, 'light'); let ok = 0;
  for (const d of dias) {
    const J = JSON.parse(fs.readFileSync(`data/dias/${d}.json`)); const fora = lista.filter(r => r.dia === d);
    for (const u of [`manchetes/${d}.html`, `hoje.html?dia=${d}`, `simulador.html?dia=${d}&ativo=win`]) {
      const p = await c.newPage(); p.on('pageerror', e => erros.push(`${u}: ${e.message}`));
      const r = await p.goto(`${V.depois}/${u}`, { waitUntil: 'load' }); await p.waitForTimeout(u[0] === 'm' ? 50 : 700);
      const t = await p.evaluate(() => document.body.innerText); if (r.status() !== 200 || /undefined|NaN|\[object Object\]/.test(t)) erros.push(`${u}: conteúdo quebrado`);
      for (const f of fora) if (await p.evaluate(([h, x]) => [...document.querySelectorAll('main li, li')].some(l => l.innerText.includes(h) && l.innerText.includes(x)), [f.hora, f.titulo])) erros.push(`${u}: ainda mostra ${f.hora} ${f.titulo}`);
      if (u[0] === 'm') { const n = await p.evaluate(() => { const o = [...document.querySelectorAll('section')].find(s => /Todas as manchetes do dia/.test(s.querySelector('h2')?.textContent || '')); return o ? o.querySelectorAll('ol > li').length : 0; }); if (n !== J.marcadores.length) erros.push(`${u}: ${n} itens, arquivo tem ${J.marcadores.length}`); }
      if (u[0] === 'h') { const n = await p.evaluate(() => document.querySelectorAll('#hj-lista a').length); if (n < 10) erros.push(`${u}: só ${n} manchetes na lista`); }
      ok++; await p.close(); }
  }
  const est = {}; for (const [v, base] of Object.entries(V)) { const p = await c.newPage(); await p.goto(`${base}/manchetes.html`); await p.waitForTimeout(1500); est[v] = await p.evaluate(() => [document.querySelector('#mc-n').textContent, document.querySelector('#mc-padrao').innerText, document.querySelector('#mc-temas').innerText].join(' | ').replace(/\s+/g, ' ')); }
  console.log(JSON.stringify(est, null, 1)); console.log(ok + ' páginas abertas; problemas: ' + erros.length); erros.forEach(e => console.log(' - ' + e)); await b.close(); process.exit(erros.length ? 1 : 0);
})();

// TEMPORÁRIO (previa/agenda-juros): fotos e conferências
const { chromium } = require('playwright'); const fs = require('fs');
const [BASE, OUT, QUE] = [process.argv[2], process.argv[3], process.argv[4]]; fs.mkdirSync(OUT, { recursive: true });
const BLOQ = /^https?:\/\/[^/]*(tradingview|onesignal|googletagmanager|google-analytics)/;
const HOJE = '2026-12-24T11:45:00-03:00', SEG = '2026-12-28T07:55:00-03:00', TER = '2026-12-29T08:30:00-03:00';
(async () => {
  const b = await chromium.launch(); let falhas = 0;
  const confere = (ok, m) => { console.log((ok ? 'ok   ' : 'ERRO ') + m); if (!ok) falhas++; };
  async function abrir(pg, w, h, tema, quando, extra = {}) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: extra.dsf || 1, isMobile: false, colorScheme: tema === 'escuro' ? 'dark' : 'light', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await ctx.addInitScript(t => { try { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { }
      window.__cls = 0; try { new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) { window.__cls += e.value; (window.__clsQ = window.__clsQ || []).push([+e.value.toFixed(3), ...e.sources.slice(0, 3).map(s => s.node && (s.node.id || s.node.className || s.node.nodeName))].join(' ')); } })).observe({ type: 'layout-shift', buffered: true }); } catch (_) { } }, tema === 'escuro' ? 'dark' : 'light');
    const p = await ctx.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message.split('\n')[0]));
    await p.route(BLOQ, r => r.abort()); if (extra.cal) await p.route(/data\/calendario\.json/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(extra.cal) }));
    await p.clock.install({ time: new Date(quando) });
    await p.goto(BASE + '/' + pg, { waitUntil: 'load' }); await p.waitForTimeout(3200); return p;
  }
  const foto = async (p, nome, cheia = true) => { await p.screenshot({ path: `${OUT}/${nome}.png`, fullPage: cheia }); };
  const fecha = p => p.context().close();
  const tarefas = [];
  for (const [d, w, h] of [['cel', 390, 844], ['pc', 1440, 900]]) for (const tema of ['claro', 'escuro']) {
    tarefas.push(async () => { const p = await abrir('macro.html', w, h, tema, HOJE, { dsf: d === 'cel' ? 2 : 1 });
      const m = await p.evaluate(() => ({ alt: document.documentElement.scrollHeight, lat: document.documentElement.scrollWidth - innerWidth, cls: window.__cls, q: window.__clsQ }));
      console.log(`${QUE} macro ${d} ${tema}: altura ${m.alt}px (${(m.alt / h).toFixed(1)} telas), pulo ${m.cls.toFixed(3)} ${JSON.stringify(m.q || []).slice(0, 400)}`);
      confere(m.lat <= 1 && !p.erros.length, `${QUE} macro ${d} ${tema} sem rolagem lateral e sem erro ${p.erros}`);
      await foto(p, `${QUE}-macro-${d}-${tema}-tela`, false); await foto(p, `${QUE}-macro-${d}-${tema}`); await fecha(p); });
    if (QUE === 'depois') for (const [hash, nome] of [['#juros', 'copom'], ['#educacao', 'ese']]) tarefas.push(async () => { const p = await abrir('macro.html' + hash, w, h, tema, HOJE); await foto(p, `aba-${nome}-${d}-${tema}`); await fecha(p); });
  }
  tarefas.push(async () => { for (const [d, w, h] of [['cel', 390, 844], ['pc', 1440, 900]]) { const p = await abrir('index.html', w, h, 'claro', HOJE); console.log(`${QUE} home 24/12 ${d}: ` + (await p.locator('#quadro').innerText()).replace(/\s+/g, ' ').slice(0, 170)); await foto(p, `${QUE}-home-${d}`, false); await p.locator('#quadro').screenshot({ path: `${OUT}/${QUE}-home-quadro-${d}.png` }); await fecha(p); } });
  tarefas.push(async () => { const p = await abrir('hoje.html', 1280, 900, 'claro', HOJE); console.log(`${QUE} hoje.html 24/12: ` + (await p.locator('#hj-quando').innerText()) + ' | ' + (await p.locator('#hj-resumo').innerText()).replace(/\s+/g, ' ').slice(0, 160)); await fecha(p); });
  if (QUE === 'depois') {
    // dia útil com dados
    for (const [d, w, h] of [['cel', 390, 844], ['pc', 1440, 900]]) tarefas.push(async () => {
      const cal = JSON.parse(fs.readFileSync('data/calendario.json', 'utf8')); cal.eventos.find(e => /IGP-M/.test(e.evento)).resultado = '0,95%';
      cal.eventos.push({ data: '2026-12-29', hora: '10h30', pais: 'US', evento: 'Payroll — criação de vagas (exemplo)', importancia: 3, consenso: '120 mil', anterior: '95 mil', impacto: { wdo: 'volatil' }, tipo: 'payroll', nota: 'Exemplo de teste.' });
      const p = await abrir('macro.html', w, h, 'claro', TER, { cal }); await foto(p, `dia-util-${d}`, false);
      const t = (await p.locator('.ag-hoje').innerText()).replace(/\s+/g, ' '); console.log(d + ' hoje: ' + t);
      confere(/Hoje, ter 29\/12/.test(t) && /Saiu: 0,95%/.test(t), `${d}: hoje primeiro, com o resultado que saiu`);
      await p.locator('.ag-hoje summary', { hasText: 'Payroll' }).click(); await p.locator('.ag-hoje [data-ese]').click(); await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({ aba: document.querySelector('#ag-abas [aria-selected="true"]').dataset.aba, tit: document.querySelector('#tx-head h3').innerText, y: document.getElementById('tx-head').getBoundingClientRect().top, nav: document.getElementById('ag-abas').getBoundingClientRect().bottom }));
      confere(r.aba === 'ese' && /Fed duro/.test(r.tit) && r.y >= r.nav - 2 && r.y < 500, `${d}: "E se" da agenda abre o cenário ${JSON.stringify(r)}`); await foto(p, `ese-pela-agenda-${d}`, false); await fecha(p); });
    // links antigos
    for (const [hash, aba] of [['#juros', 'juros'], ['#curva', 'curva'], ['#ct-wrap', 'curva'], ['#regimes', 'ese'], ['#educacao', 'ese'], ['#faixa-copom', 'curva'], ['#mc-agenda', 'curva']]) tarefas.push(async () => {
      const p = await abrir('macro.html' + hash, 390, 844, 'claro', SEG);
      const r = await p.evaluate(h => { const el = document.querySelector(h), nav = document.getElementById('ag-abas'); return { aba: nav.querySelector('[aria-selected="true"]').dataset.aba, y: Math.round(el.getBoundingClientRect().top), nav: Math.round(nav.getBoundingClientRect().bottom), hh: document.querySelector('header').offsetHeight, alt: el.offsetHeight, open: el.tagName !== 'DETAILS' || el.open }; }, hash);
      confere(r.aba === aba && r.alt > 0 && r.open && r.y > 0 && r.y < 300, `link ${hash} → aba ${r.aba} ${JSON.stringify(r)}`); await fecha(p); });
    tarefas.push(async () => { const p = await abrir('macro.html', 390, 844, 'claro', SEG);
      const antes = await p.locator('#ag-lista li').count(); if (await p.locator('#ag-mais').isVisible()) await p.click('#ag-mais'); const dep = await p.locator('#ag-lista li').count(); confere(dep >= antes, `Mostrar mais: ${antes} → ${dep}`); await foto(p, 'agenda-toda-cel');
      await p.click('[data-ct-k="ipca"]'); await p.click('[data-ct-c="21"]'); await p.waitForTimeout(400); console.log('curva: ' + (await p.locator('#curva').innerText()).replace(/\s+/g, ' ').slice(0, 900)); for (const s of await p.locator('#curva .ag-abre summary').all()) await s.click(); await foto(p, 'curva-ipca-cel');
      await p.click('[data-aba="ese"]'); await p.reload(); await p.waitForTimeout(1500); confere(await p.locator('#ag-abas [aria-selected="true"]').getAttribute('data-aba') === 'ese', 'a última aba fica lembrada'); 
      for (const s of await p.locator('#educacao .ag-abre summary').all()) await s.click(); await foto(p, 'ese-abertos-cel'); await p.click('.ag-q summary'); await p.evaluate(() => scrollTo(0, document.getElementById('faixa-copom').offsetTop - 120)); await foto(p, 'juros-ajuda-cel', false);
      confere(!p.erros.length, 'sem erro de JavaScript ' + p.erros); await fecha(p); });
    tarefas.push(async () => { const p = await abrir('macro.html', 360, 780, 'claro', SEG); const r = await p.evaluate(() => { const o = []; for (const a of ['curva', 'juros', 'ese']) { document.querySelector(`#ag-abas [data-aba="${a}"]`).click(); o.push(a + ':' + (document.documentElement.scrollWidth - innerWidth)); } return o; }); confere(r.every(x => +x.split(':')[1] <= 1), '360 px sem rolagem lateral ' + r); await fecha(p); });
    // sem dados: nada de quadro vazio ou "undefined"
    tarefas.push(async () => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), p = await ctx.newPage(), er = []; p.on('pageerror', e => er.push(e.message)); await p.route(/\/data\/|bcb\.gov|raw\.github/, r => r.abort()); await p.route(BLOQ, r => r.abort()); await p.goto(BASE + '/macro.html'); await p.waitForTimeout(6000); await p.screenshot({ path: `${OUT}/sem-dados-cel.png`, fullPage: true }); const t = await p.locator('main').innerText(); confere(!er.length && !/undefined|NaN/.test(t), 'sem dados: ' + er + ' ' + t.replace(/\s+/g, ' ').slice(0, 300)); await ctx.close(); });
  }
  const erro = []; await Promise.all(Array.from({ length: 5 }, async () => { for (let t; (t = tarefas.shift());) await t().catch(e => { falhas++; console.log('ERRO tarefa: ' + e.message.split('\n').slice(0, 3).join(' ')); }); }));
  await b.close(); console.log(falhas ? falhas + ' falha(s)' : 'Tudo certo'); process.exit(falhas ? 1 : 0);
})();

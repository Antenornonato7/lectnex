// TEMPORÁRIO (só no branch de prévia): fotos com o gráfico de verdade e conferência do que mudou na aba WIN & WDO.
const { chromium } = require('playwright'); const fs = require('fs');
const [, , BASE, OUT, QUE] = process.argv; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); let ruim = 0; const nota = (ok, m) => { console.log((ok ? 'OK   ' : 'RUIM ') + m); if (!ok) ruim++; };
  const abre = async (tela, tema, pg = 'futuros.html', store = {}) => {
    const cel = tela === 'celular', c = await b.newContext({ viewport: cel ? { width: 390, height: 844 } : { width: 1440, height: 900 }, deviceScaleFactor: cel ? 2 : 1.5, isMobile: cel, hasTouch: cel, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
    await c.addInitScript(([t, s]) => { if (!localStorage.getItem('__x')) { localStorage.setItem('__x', '1'); localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); for (const k in s) localStorage.setItem(k, s[k]); } }, [tema, store]);
    const p = await c.newPage(); p.erros = []; p.on('pageerror', e => p.erros.push(e.message)); p.on('console', m => { if (/Content Security|Refused to/.test(m.text())) p.erros.push(m.text().slice(0, 200)); });
    await p.goto(BASE + '/' + pg, { waitUntil: 'domcontentloaded' }); return p;
  };
  const fotos = async (tela, tema) => {
    const p = await abre(tela, tema); await p.waitForTimeout(13000); const n = `${QUE}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
    await p.screenshot({ path: `${OUT}/${n}.png` });
    if (tema === 'light') await p.screenshot({ path: `${OUT}/${n}-inteira.png`, fullPage: true, scale: 'css' });
    const r = await p.evaluate(() => { const g = [...document.querySelectorAll('.fu-ativo:not([hidden]) .fu-graf')].map(x => { const r = x.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), !!x.querySelector('iframe')]; }), t = document.querySelector('#lx-tabbar'); return { g, tab: t && t.offsetHeight ? Math.round(t.getBoundingClientRect().top) : innerHeight, altura: document.documentElement.scrollHeight, lado: document.documentElement.scrollWidth - innerWidth }; });
    console.log(n, JSON.stringify(r), 'pulo', await p.evaluate(() => window.__cls.toFixed(3)), 'erros', JSON.stringify(p.erros));
    if (QUE === 'depois') nota(r.g.length === (tela === 'celular' ? 1 : 2) && r.g.every(x => x[2] && x[1] <= r.tab) && r.lado <= 0 && !p.erros.length, `${n}: gráfico inteiro na primeira tela, sem rolagem lateral e sem erro`);
    await p.context().close();
  };
  await Promise.all([['celular', 'light'], ['celular', 'dark'], ['computador', 'light'], ['computador', 'dark']].map(x => fotos(...x)));
  if (QUE === 'depois') {
    // endereços antigos abrem a ferramenta certa
    await Promise.all([['#risco', 'risco'], ['#plano', 'plano'], ['#registrar', 'diario'], ['#diario', 'diario'], ['#vencimentos', 'vencimentos'], ['#specs', 'specs'], ['#paridade', 'paridade'], ['#placar', 'placar'], ['#salvar-plano', 'risco']].map(async ([h, id]) => {
      const p = await abre('celular', 'light', 'futuros.html' + h); await p.waitForTimeout(3500);
      const r = await p.evaluate(([h, id]) => { const el = document.querySelector(h), s = document.getElementById(id); return { vis: !!s && !!s.offsetHeight, topo: Math.round(el.getBoundingClientRect().top) }; }, [h, id]);
      nota(r.vis && r.topo > -40 && r.topo < 700 && !p.erros.length, `${h} abre ${id} (topo ${r.topo}px) ${p.erros}`); await p.context().close(); }));
    // dados salvos na versão antiga continuam: plano, diário, limites e aba
    const dia = '2026-12-23', st = JSON.stringify({ limits: { cap: 25000, maxloss: 3, goal: 400, maxtr: 4 }, limitsEditados: true, days: { [dia]: { checks: ['agenda', 'contrato'], trades: [{ r: 150, c: 2, a: 'WIN', t: '10:05', s: 'teste' }] } } });
    const p = await abre('computador', 'light', 'futuros.html', { 'lectnex-plano-v1': st, 'lx-fu-aba': 'ref' }); await p.waitForTimeout(2500);
    let v = await p.evaluate(() => ({ cap: document.querySelector('#pd-cap').value, tr: document.querySelector('#pd-maxtr').value, lista: document.querySelector('#dv-list').innerText, ref: !!document.querySelector('#specs').offsetHeight, par: !!document.querySelector('#paridade').offsetHeight }));
    nota(v.cap === '25000' && v.tr === '4' && /teste/.test(v.lista + '') || /148/.test(v.lista), `plano e diário antigos aparecem: capital ${v.cap}, máx ${v.tr}`); nota(v.ref && v.par, 'aba salva "ref" continua valendo');
    for (const a of ['plano', 'risco', 'diario', 'venc', 'ref']) { await p.click(`.fu-aba[data-aba="${a}"]`); await p.waitForTimeout(500); const vis = await p.evaluate(() => [...document.querySelectorAll('section[data-aba]')].filter(s => s.offsetHeight).map(s => s.id)); console.log('aba', a, vis.join('+')); await p.screenshot({ path: `${OUT}/aba-${a}.png` }); }
    await p.click('.fu-aba[data-aba="risco"]'); await p.waitForTimeout(400); await p.click('#rk-registrar'); await p.waitForTimeout(1500);
    nota(await p.evaluate(() => !!document.querySelector('#registrar').offsetParent && document.activeElement.id === 'dv-r'), 'Registrar operação, na calculadora, abre o formulário do Diário');
    await p.fill('#dv-r', '80'); await p.click('#dv-add'); await p.waitForTimeout(300);
    const s2 = await p.evaluate(() => JSON.parse(localStorage.getItem('lectnex-plano-v1'))); nota(s2.days['2026-12-23'].trades.some(t => t.s === 'teste') && s2.limits.cap === 25000, 'gravar operação nova não apaga a antiga nem os limites');
    nota(!p.erros.length, 'sem erro de página: ' + p.erros); await p.context().close();
    // troca WIN/WDO no celular e troca de tema
    const q = await abre('celular', 'light'); await q.waitForTimeout(6000); await q.tap('.fu-troca [data-fu="WDO"]'); await q.waitForTimeout(9000);
    nota(await q.evaluate(() => document.querySelector('.fu-ativo[data-fu="WIN"]').hidden && !!document.querySelector('#fu-g-wdo iframe')), 'celular: toque em Mini dólar mostra o WDO'); await q.screenshot({ path: `${OUT}/depois-celular-claro-wdo.png` });
    await q.evaluate(() => window.scrollTo(0, 620)); await q.waitForTimeout(1200); await q.screenshot({ path: `${OUT}/depois-celular-plano.png` }); await q.context().close();
    // sem TradingView
    const w = await abre('celular', 'light', 'privacidade.html'); await w.route(/tradingview/, r => r.abort()); await w.goto(BASE + '/futuros.html'); await w.waitForTimeout(13500);
    nota(/não abriu/.test(await w.innerText('.fu-ativo:not([hidden])')), 'sem TradingView: aviso com link'); await w.screenshot({ path: `${OUT}/sem-grafico.png` }); await w.context().close();
    // home: episódio
    for (const tela of ['celular', 'computador']) { const h = await abre(tela, 'light', 'index.html'); await h.waitForTimeout(4000); console.log('episódio:', await h.innerText('#ed-assista')); await h.locator('#ed-assista').scrollIntoViewIfNeeded(); await h.waitForTimeout(700); await h.screenshot({ path: `${OUT}/home-episodio-${tela}.png` });
      await h.click('#ep-abrir'); await h.waitForTimeout(5000); console.log('player:', await h.evaluate(() => { const f = document.querySelector('.lx-hm-video iframe, .lx-hm-video video'), r = f.getBoundingClientRect(); return f.tagName + ' ' + f.src + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }), h.erros); await h.screenshot({ path: `${OUT}/home-player-${tela}.png` }); await h.context().close(); }
  }
  await b.close(); process.exit(ruim ? 1 : 0);
})();

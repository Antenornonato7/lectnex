// TEMPORÁRIO: fotos da prévia (apagar antes de juntar)
const { chromium } = require('playwright'); const fs = require('fs');
const V = { antes: 8767, depois: 8766, cores: 8768 };
const F = [['analisar', 'acoes.html', 'celular', 'escuro', '#ticker-form'], ['painel', 'acoes.html', 'computador', 'claro', '#chart-ticker'], ['rodape', 'copom.html', 'celular', 'claro', '#lx-footer a[class*="1C7FB3"]'],
 ['convite', 'sobre.html', 'computador', 'claro', '#newsletter .term-label'], ['convite', 'sobre.html', 'celular', 'claro', '#newsletter .term-label'], ['contratos', 'futuros.html', 'computador', 'escuro', '#active-cards'], ['contratos', 'futuros.html', 'celular', 'escuro', '#active-cards'],
 ['copom', 'copom.html', 'computador', 'claro', 'table'], ['noticias', 'index.html', 'computador', 'claro', '#ms-news-t'], ['home', 'index.html', 'celular', 'claro', 'body'], ['home', 'index.html', 'computador', 'escuro', 'body'],
 ['academia', 'laboratorio.html', 'celular', 'claro', '#ac-trails'], ['academia', 'laboratorio.html', 'computador', 'claro', '#ac-trails'], ['academia', 'laboratorio.html', 'computador', 'escuro', '#ac-trails'], ['simulador', 'simulador.html', 'celular', 'claro', '#pg-play'], ['hoje', 'hoje.html', 'computador', 'claro', '#hj-ibov-v'], ['kelly', 'futuros.html', 'computador', 'claro', '#rk-kstats']];
const BLOQ = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|t\.me|instagram|tiktok|x\.com)/;
(async () => { fs.mkdirSync('/tmp/fotos', { recursive: true }); const b = await chromium.launch(), fila = F.flatMap(f => Object.keys(V).map(v => [v, ...f]));
 await Promise.all([1, 2, 3, 4, 5, 6].map(async () => { for (let x; (x = fila.shift());) { const [v, n, pg, tela, tema, sel] = x; try {
  const c = await b.newContext({ viewport: tela === 'celular' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: tela === 'celular' ? 2 : 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', reducedMotion: 'reduce' });
  await c.addInitScript(t => { localStorage.setItem('lectnex-theme', t); localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('lectnex-ab-menu', 'A'); }, tema === 'escuro' ? 'dark' : 'light');
  const p = await c.newPage(); await p.route(BLOQ, r => r.abort()); await p.goto(`http://localhost:${V[v]}/${pg}`, { waitUntil: 'load' }); await p.waitForTimeout(2500);
  if (sel !== 'body') { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await p.waitForTimeout(700); }
  await p.screenshot({ path: `/tmp/fotos/${n}-${tela}-${tema}-${v}.png` }); await c.close(); } catch (e) { console.log('foto falhou', x.join(' '), e.message.split('\n')[0]); } } }));
 await b.close(); })();

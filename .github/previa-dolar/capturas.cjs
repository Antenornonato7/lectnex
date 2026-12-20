// TEMPORÁRIO (prévia da branch melhoria/dolar-noticias-curva; sai antes do merge).
// Fotos antes/depois: faixa e notícias da home, "O que mexeu no mercado" e a curva de juros em Macro.
// Uso: node capturas.cjs <url> <prefixo> <pasta> [arquivo-ao-vivo.json]
const { chromium, webkit, devices } = require('playwright');
const { readFileSync } = require('node:fs');
const [BASE, PREFIXO, PASTA, AOVIVO_LOCAL] = process.argv.slice(2);
const BLOQ = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics)/;
const ALVOS = [
  ['home-faixa', 'index.html', '#faixa'],
  ['home-noticias', 'index.html', '#ms-news-lista'],
  ['oque-mexeu-resumo', 'hoje.html', '#hj-resumo'],
  ['oque-mexeu-lista', 'hoje.html', '#hj-lista'],
  ['macro-curva', 'macro.html', '#ct-src'],
];
const PERFIS = [
  ['computador', chromium, { viewport: { width: 1440, height: 900 } }],
  ['android', chromium, devices['Pixel 7']],
  ['iphone', webkit, devices['iPhone 14']],
];
(async () => {
  const erros = [];
  for (const [nomePerfil, tipo, cfg] of PERFIS) {
    const b = await tipo.launch();
    for (const [nome, pg, sel] of ALVOS) {
      const ctx = await b.newContext({ ...cfg, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', bypassCSP: nomePerfil === 'iphone' }); // WebKit aplica o upgrade-insecure-requests da CSP no http://localhost do teste e fica sem CSS
      const p = await ctx.newPage();
      p.on('pageerror', e => erros.push(`${PREFIXO} ${nomePerfil} ${pg}: ${e.message.split('\n')[0]}`));
      await p.route(BLOQ, r => r.abort());
      if (AOVIVO_LOCAL) await p.route(/raw\.githubusercontent\.com\/.*\/ao-vivo\/noticias-agora\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', body: readFileSync(AOVIVO_LOCAL, 'utf8') }));
      await p.goto(`${BASE}/${pg}`, { waitUntil: 'load', timeout: 30000 });
      await p.waitForTimeout(6000);
      await p.locator(sel).first().evaluate(el => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(800);
      await p.screenshot({ path: `${PASTA}/${PREFIXO}-${nome}-${nomePerfil}.png` });
      const txt = await p.locator(sel).first().evaluate(el => (el.closest('section,div.term-panel') || el.parentElement).innerText.replace(/\s+/g, ' ').slice(0, 700));
      console.log(`${PREFIXO} ${nomePerfil} ${nome}: ${txt}`);
      await ctx.close();
    }
    await b.close();
  }
  if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exitCode = 1; }
})();

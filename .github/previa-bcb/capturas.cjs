// TEMPORÁRIO (prévia da branch melhoria/bcb-dados; sai antes do merge).
// Fotos antes/depois simulando quem acessa de fora do Brasil: o Banco Central fica bloqueado no navegador.
// Uso: node capturas.cjs <url> <prefixo> <pasta>
const { chromium, webkit, devices } = require('playwright');
const [BASE, PREFIXO, PASTA] = process.argv.slice(2);
const BLOQ = /^https?:\/\/[^/]*(bcb\.gov\.br|tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics)/;
const ALVOS = [
  ['home', 'index.html', '[data-lx="selic"]'],
  ['macro', 'macro.html', '[data-lx="cdi"]'],
  ['acoes-fluxo', 'acoes.html', '#fx-foreign'],
];
const PERFIS = [
  ['computador', chromium, { viewport: { width: 1440, height: 900 } }],
  ['android', chromium, devices['Pixel 7']],
  // iPhone: tela e navegador do iPhone 14 emulados no Chromium (o WebKit do teste recusa http://localhost por causa da regra
  // upgrade-insecure-requests da página; no site de verdade, em https, isso não acontece)
  ['iphone', chromium, (({ defaultBrowserType, ...c }) => c)(devices['iPhone 14'])],
];
(async () => {
  const erros = [];
  for (const [nomePerfil, tipo, cfg] of PERFIS) {
    const b = await tipo.launch();
    for (const [nome, pg, sel] of ALVOS) {
      const ctx = await b.newContext({ ...cfg, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Chicago' });
      const p = await ctx.newPage();
      p.on('pageerror', e => erros.push(`${PREFIXO} ${nomePerfil} ${pg}: ${e.message.split('\n')[0]}`));
      await p.route(BLOQ, r => r.abort());
      await p.goto(`${BASE}/${pg}`, { waitUntil: 'load', timeout: 30000 });
      await p.waitForTimeout(6000);
      await p.locator(sel).first().evaluate(el => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(800);
      await p.screenshot({ path: `${PASTA}/${PREFIXO}-${nome}-${nomePerfil}.png` });
      const txt = await p.locator(sel).first().evaluate(el => (el.closest('section,div.term-panel') || el.parentElement).innerText.replace(/\s+/g, ' ').slice(0, 300));
      console.log(`${PREFIXO} ${nomePerfil} ${nome}: ${txt}`);
      await ctx.close();
    }
    await b.close();
  }
  if (erros.length) { console.log('ERROS:\n' + erros.join('\n')); process.exitCode = 1; }
})();

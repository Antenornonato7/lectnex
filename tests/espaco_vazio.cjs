// Guarda do visual (parte 2): procura buracos no desktop. Em cada grade de cartões, compara cartões que começam
// na mesma linha; se um termina mais de LIMITE px antes do vizinho, sobra área vazia. Também confere rolagem lateral.
// Uso: servir a pasta (python3 -m http.server 8766) e rodar `node tests/espaco_vazio.cjs [http://localhost:8766]`.
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '');
const PAGINAS = ['index.html', 'hoje.html', 'macro.html', 'futuros.html', 'risco-diario.html', 'acoes.html', 'ferramentas.html', 'ferramentas.html?tab=trade'];
const GRADES = '.lx-home-grid, .lx-home-side, main .grid';
const LIMITE = 260;
const BLOQUEAR = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|bcb\.gov|awesomeapi|brapi|yahoo)/;
(async () => {
  const b = await chromium.launch(); const problemas = [];
  for (const pg of PAGINAS) for (const w of [1280, 1440]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block' });
    await ctx.route(u => BLOQUEAR.test(u.href), r => r.abort());
    const p = await ctx.newPage();
    await p.goto(`${BASE}/${pg}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    const r = await p.evaluate(({ sel, lim }) => {
      const out = [];
      const nome = el => (el.querySelector('h2,h3,.term-label,[class*=label]')?.innerText || el.id || el.className).toString().trim().split('\n')[0].slice(0, 50);
      for (const g of document.querySelectorAll(sel)) {
        const filhos = [...g.children].filter(c => { const s = getComputedStyle(c); const r = c.getBoundingClientRect(); return s.display !== 'none' && !['absolute','sticky','fixed'].includes(s.position) && r.height > 40 && r.width > 120; });
        const rects = filhos.map(c => [c, c.getBoundingClientRect()]);
        for (const [a, ra] of rects) for (const [c, rc] of rects) {
          if (a === c || Math.abs(ra.top - rc.top) > 12 || ra.right > rc.left + 4 && rc.right > ra.left + 4) continue;  // só vizinhos lado a lado na mesma linha
          const sobra = rc.bottom - ra.bottom;
          // a área abaixo de "a" conta como preenchida se outro cartão da mesma coluna desce até perto do fim do vizinho
          const fundoColuna = Math.max(ra.bottom, ...rects.filter(([d, rd]) => d !== a && d !== c && rd.top >= ra.bottom - 4 && rd.left < ra.right - 4 && rd.right > ra.left + 4).map(([, rd]) => rd.bottom));
          if (rc.bottom - fundoColuna > lim && !a.contains(c) && !c.contains(a)) out.push(`"${nome(a)}" termina ${Math.round(sobra)} px antes de "${nome(c)}"`);
        }
      }
      if (document.documentElement.scrollWidth > innerWidth + 2) out.push(`rolagem lateral (${document.documentElement.scrollWidth}px)`);
      return [...new Set(out)];
    }, { sel: GRADES, lim: LIMITE });
    for (const m of r) { problemas.push(`${pg} @${w}: ${m}`); console.log(`::warning title=${pg} @${w}px::${m}`); }
    await ctx.close();
  }
  await b.close();
  console.log(problemas.length ? `⚠️ Espaço vazio: ${problemas.length} ponto(s)\n` + problemas.join('\n') : '✅ Espaço vazio: nenhum buraco grande no desktop');
  // falha só na Mercado Hoje (vitrine do site); nas outras páginas fica como aviso
  process.exit(problemas.some(x => x.startsWith('index.html')) ? 1 : 0);
})();

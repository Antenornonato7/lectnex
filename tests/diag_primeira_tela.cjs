// TEMPORÁRIO (prévia da correção da primeira tela): mede a primeira tela no celular em horários simulados. Sai antes do merge.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.argv[2] || 'https://lectnex.com.br/', OUT = process.argv[3] || 'diag';
const CEN = [['qua-0750', '2026-12-23T07:50:00-03:00'], ['qui-0750', '2026-12-24T07:50:00-03:00'], ['ter-0750', '2026-12-22T07:50:00-03:00'],
             ['qua-0915', '2026-12-23T09:15:00-03:00'], ['qua-1130', '2026-12-23T11:30:00-03:00'], ['qua-2000', '2026-12-23T20:00:00-03:00']];
const W = 360, H = 780;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch(), linhas = [];
  for (const [rot, iso] of CEN) for (const larg of (rot === 'qua-0750' || rot === 'qua-1130' ? [360, 390, 1366] : [360, 390])) {
    const ctx = await b.newContext({ viewport: { width: larg, height: larg > 800 ? 900 : H }, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    await ctx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'recusado'); } catch (_) { } });
    const p = await ctx.newPage(), erros = [];
    p.on('pageerror', e => erros.push(e.message));
    await p.clock.install({ time: new Date(iso) });
    await p.goto(BASE + (BASE.includes('?') ? '&' : '?') + 't=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(8000);
    const r = await p.evaluate(H => {
      const c = document.getElementById('lx-cookies'); if (c) c.remove();
      const m = s => { const el = document.querySelector(s); if (!el) return '-'; const r = el.getBoundingClientRect(); return r.height ? `${Math.round(r.top)}+${Math.round(r.height)}` : 'oculto'; };
      // 23/12/2026: a barra fixa de baixo (Mercado, Macro, Futuros...) cobre o fim da tela; o que fica atrás dela não conta como visível
      const tb = document.getElementById('lx-tabbar'), tbr = tb && getComputedStyle(tb).position === 'fixed' && tb.getBoundingClientRect(), fim = tbr && tbr.height > 0 && tbr.top < H ? tbr.top : H;
      const vis = (el, linha) => { if (!el) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top >= 0 && (linha ? b.top + 24 : b.bottom) <= fim; };
      const pl = document.getElementById('ed-plantao'), b3 = document.getElementById('ed-b3'), man = document.querySelector('#ed-lead .lx-ed-manchete'), ev = pl && !pl.hidden ? pl : document.querySelector('#ed-prox .lx-ed-meta');
      return { fim, med: ['#lx-topbar', '#lx-header', '#ed-plantao', '#ed-abertura', '#ed-prox', '#ed-b3', '#ed-lead', '#ed-lead .lx-ed-manchete'].map(s => s + ' ' + m(s)).join(' | '),
        b3: vis(b3), man: vis(man), ev: vis(ev, true), b3t: b3 ? b3.innerText.replace(/\s+/g, ' ') : '', mt: man ? man.innerText : '', sw: document.documentElement.scrollWidth };
    }, H);
    await p.screenshot({ path: `${OUT}/${rot}-${larg}.png` });
    await p.screenshot({ path: `${OUT}/${rot}-${larg}-longa.png`, clip: { x: 0, y: 0, width: larg, height: larg > 800 ? 1400 : 1600 }, fullPage: true });
    const ok = r.b3 && r.man && r.ev;
    linhas.push(`${ok ? 'OK    ' : 'FALHOU'} ${rot} ${larg}px · b3=${r.b3} manchete=${r.man} horário=${r.ev} · fim=${r.fim} scrollW=${r.sw} · ${r.b3t} · ${r.mt.slice(0, 60)}\n        ${r.med}${erros.length ? '\n        erro: ' + erros[0] : ''}`);
    await ctx.close();
  }
  await b.close();
  const txt = linhas.join('\n'); console.log(txt); fs.writeFileSync(`${OUT}/resultado.txt`, txt);
})().catch(e => { console.log('ERRO: ' + e.message); process.exit(1); });

// Guarda da primeira tela no celular (23/12/2026), roda antes de toda publicação.
// Promessa dos 15 segundos (20/11): num celular de 360 px, sem rolar, aparecem o estado da B3, a manchete e o próximo horário.
// Desde 24/12/2026 (home limpa) a linha da B3 traz o estado e o próximo horário do dia; à noite, o próximo horário é o da reabertura.
// O teste diário das 7h50 (primeira_tela.cjs) só via o site depois de publicado; este simula 3 momentos na cópia local:
//   1. 7h50 do próximo dia útil com dado forte (Plantão + Abertura em 1 minuto, o caso que falhou em 21 e 23/12)
//   2. 20 min depois do dado forte (pregão aberto, Plantão aguardando ou publicado)
//   3. 20h do mesmo dia (B3 encerrada)
// Uso: servir a pasta do site e rodar `node tests/primeira_tela_horarios.cjs [http://localhost:8766]`. Sai com código 1 se algo sair da primeira tela.
const { chromium } = require('playwright');
const fs = require('node:fs');
const BASE = (process.argv[2] || 'http://localhost:8766').replace(/\/$/, '') + '/';
const W = 360, H = 780;
const BLOQUEAR = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|t\.me|instagram|tiktok|x\.com)/;

// dia: o primeiro dia útil (seg–sex) de hoje em diante com dado forte (importância 3) e hora marcada na agenda; sem nenhum, o próximo dia útil
const hojeBR = new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const util = d => { const w = new Date(d + 'T12:00:00-03:00').getUTCDay(); return w > 0 && w < 6; };
let ag = []; try { ag = JSON.parse(fs.readFileSync('data/calendario.json', 'utf8')).eventos || []; } catch (_) { }
const forte = ag.filter(e => e.data >= hojeBR && util(e.data) && (e.importancia || 1) >= 3 && /^\d{1,2}h/.test(e.hora || '')).sort((a, b) => (a.data + a.hora).localeCompare(b.data + b.hora))[0];
let dia = forte ? forte.data : hojeBR; while (!util(dia)) dia = new Date(new Date(dia + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
const hm = h => { const m = /^(\d{1,2})h(\d{2})?/.exec(h); return `${m[1].padStart(2, '0')}:${m[2] || '00'}`; };
const depois = forte ? new Date(new Date(`${dia}T${hm(forte.hora)}:00-03:00`).getTime() + 20 * 6e4) : new Date(`${dia}T11:30:00-03:00`);
const CEN = [[`${dia} 7h50`, new Date(`${dia}T07:50:00-03:00`)], [`${dia} 20 min depois do dado forte`, depois], [`${dia} 20h`, new Date(`${dia}T20:00:00-03:00`)]];

(async () => {
  const b = await chromium.launch(), falhas = [];
  console.log(`Primeira tela no celular (${W} px), dia simulado ${dia}${forte ? ` · dado forte: ${forte.evento} às ${forte.hora}` : ' · sem dado forte na agenda'}`);
  for (const [rot, quando] of CEN) {
    const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'recusado'); } catch (_) { } });
    const p = await ctx.newPage(), erros = [];
    p.on('pageerror', e => erros.push(e.message.split('\n')[0]));
    await p.route(BLOQUEAR, r => r.abort());
    await p.clock.install({ time: quando });
    try {
      await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForTimeout(7000);
      const r = await p.evaluate(H => {
        const c = document.getElementById('lx-cookies'); if (c) c.remove();
        // a barra fixa de baixo cobre o fim da tela: o que fica atrás dela não conta como visível (mesma regra de primeira_tela.cjs)
        const tb = document.getElementById('lx-tabbar'), tbr = tb && getComputedStyle(tb).position === 'fixed' && tb.getBoundingClientRect(), fim = tbr && tbr.height > 0 && tbr.top < H ? tbr.top : H;
        const vis = (el, linha) => { if (!el) return false; const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.top >= 0 && (linha ? b.top + 24 : b.bottom) <= fim; };
        const pl = document.getElementById('ed-plantao'), b3 = document.getElementById('ed-b3'), man = document.querySelector('#ed-lead .lx-ed-manchete'), ev = pl && !pl.hidden ? pl : document.querySelector('#ed-prox .lx-ed-meta') || (b3 && /\d{1,2}h/.test(b3.innerText) ? b3 : null);
        const y = el => el ? Math.round(el.getBoundingClientRect().bottom) : '-';
        return { b3: !!b3 && vis(b3) && /B3 (abre|aberta|fechada|encerrada)/i.test(b3.innerText), man: !!man && vis(man) && man.innerText.trim().length > 10,
          ev: !!ev && vis(ev, true), fim, yb3: y(b3), yman: y(man), plantao: !!(pl && !pl.hidden), abertura: !!(document.getElementById('ed-abertura') && !document.getElementById('ed-abertura').hidden),
          lateral: document.documentElement.scrollWidth > window.innerWidth + 1 };
      }, H);
      const f = [!r.b3 && 'estado da B3', !r.man && 'manchete', !r.ev && 'próximo horário', r.lateral && 'rolagem lateral', erros.length && `erro de JavaScript: ${erros[0]}`].filter(Boolean);
      const info = `B3 até y=${r.yb3}, manchete até y=${r.yman}, limite ${r.fim}${r.plantao ? ' · com Plantão' : ''}${r.abertura ? ' · com Abertura' : ''}`;
      if (f.length) { falhas.push(`${rot}: ${f.join(', ')} (${info})`); console.log(`::error title=Primeira tela no celular::${rot}: fora da primeira tela: ${f.join(', ')} (${info})`); }
      else console.log(`ok   ${rot} · ${info}`);
    } catch (e) { falhas.push(`${rot}: ${e.message.split('\n')[0]}`); console.log(`ERRO ${rot}: ${e.message.split('\n')[0]}`); }
    await ctx.close();
  }
  await b.close();
  console.log(falhas.length ? `\n${falhas.length} falha(s) na primeira tela do celular` : '\nPrimeira tela do celular ok nos 3 momentos');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.log('ERRO: ' + e.message); process.exit(1); });

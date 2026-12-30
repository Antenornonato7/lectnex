const { chromium } = require('playwright'); const S = process.env.SAIDA, B = 'http://localhost:8766';
const BL = /^https?:\/\/[^/]*(tradingview|googleapis|gstatic|onesignal|googletagmanager|google-analytics|bcb\.gov|awesomeapi|brapi|yahoo|supabase)/;
(async () => {
  const b = await chromium.launch(); const erros = [];
  async function foto(nome, w, h, tema, passos, o = {}) {
    const c = await b.newContext({ viewport: { width: w, height: h }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', deviceScaleFactor: w < 700 ? 2 : 1.25, hasTouch: w < 700, isMobile: w < 700 });
    await c.addInitScript(t => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('theme', t); localStorage.setItem('lectnex-theme', t); } catch (_) { } }, tema);
    const p = await c.newPage(); p.on('pageerror', e => erros.push(nome + ': ' + e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(B)) erros.push(nome + ': ' + r.status() + ' ' + r.url()); });
    await p.route(BL, r => r.abort()); if (o.semEua) await p.route(/juros-eua/, r => r.fulfill({ status: 404, body: '' }));
    await p.clock.install({ time: new Date(o.quando || '2026-12-30T08:00:00-03:00') });
    await p.goto(B + '/macro.html' + (o.hash || ''), { waitUntil: 'load' }); await p.evaluate(t => document.documentElement.classList.toggle('dark', t === 'dark'), tema);
    await p.clock.runFor(2500); await p.waitForTimeout(900); if (passos) { await passos(p); await p.clock.runFor(600); await p.waitForTimeout(400); }
    const larg = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); if (larg[0] > larg[1]) erros.push(nome + ': rolagem lateral ' + larg);
    // texto que passa por cima de outro nas linhas da agenda
    const bate = await p.evaluate(() => [...document.querySelectorAll('.ag-dia summary, .ag-ln')].flatMap(l => { const k = [...l.children].filter(x => x.offsetWidth && !x.matches('.ag-im')).map(x => x.matches('.ag-v') ? (x.querySelector('b, small') || x) : x).map(x => { const r = document.createRange(); r.selectNodeContents(x.matches('b') ? x.lastChild : x); const q = r.getBoundingClientRect(); return [x.className, q.left, q.right, q.top, q.bottom]; }), o = []; for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) { const a = k[i], c = k[j]; if (a[1] < c[2] - 1 && c[1] < a[2] - 1 && a[3] < c[4] - 3 && c[3] < a[4] - 3) o.push(l.innerText.slice(0, 40).replace(/\n/g, ' ') + ': ' + a[0] + ' x ' + c[0]); } return o; }));
    (await p.evaluate(() => { const c = document.querySelector('#mc-agenda, .ag-card').getBoundingClientRect(); return [...document.querySelectorAll('.ag-dia summary > *, .ag-ln > *')].filter(x => x.offsetWidth && x.getBoundingClientRect().right > c.right - 12).map(x => x.innerText.slice(0, 30)); })).forEach(x => erros.push(nome + ': passa da borda ' + x)); bate.forEach(x => erros.push(nome + ': sobreposto ' + x));
    const y1 = o.ate ? await p.evaluate(s => document.querySelector(s).getBoundingClientRect().bottom + scrollY + 16, o.ate) : null;
    await p.screenshot({ path: `${S}/${nome}.png`, fullPage: true, ...(y1 ? { clip: { x: 0, y: 0, width: w, height: Math.round(y1) } } : {}) }); await c.close(); console.log(nome);
  }
  const sem = i => async p => { await p.locator('#ag-sems button').nth(i).click(); };
  await Promise.all([
    foto('pc-escuro', 1440, 900, 'dark', null, { ate: '#ct-wrap' }), foto('pc-claro', 1440, 900, 'light', null, { ate: '#ct-wrap' }),
    foto('cel-escuro', 390, 844, 'dark', null, { ate: '#ct-wrap' }), foto('cel-claro', 390, 844, 'light', null, { ate: '#ct-wrap' }) ]);
  await Promise.all([
    foto('pc-passada', 1440, 900, 'dark', sem(0), { ate: '.ag-topo' }), foto('pc-proxima', 1440, 900, 'dark', sem(2), { ate: '.ag-topo' }), foto('pc-11jan', 1440, 900, 'light', sem(3), { ate: '.ag-topo' }),
    foto('cel-passada', 390, 844, 'light', sem(0), { ate: '#mc-agenda' }), foto('cel-proxima', 390, 844, 'dark', sem(2), { ate: '#mc-agenda' }), foto('cel-18jan', 360, 800, 'dark', sem(4), { ate: '#mc-agenda' }) ]);
  await Promise.all([
    foto('tablet', 1100, 800, 'dark', null, { ate: '#ct-wrap' }), foto('tablet768', 768, 1024, 'light', null, { ate: '#ct-wrap' }), foto('cel320', 320, 700, 'light', null, { ate: '#mc-agenda' }),
    foto('pc-ipca-dia', 1440, 900, 'dark', async p => { await p.click('[data-ct-k="ipca"]'); await p.click('[data-ct-c="1"]'); }, { ate: '#ct-wrap' }), foto('pc-sem-eua', 1440, 900, 'light', null, { semEua: true, ate: '#ct-wrap' }),
    foto('cel-tarde', 390, 844, 'dark', async p => { await p.locator('.ag-dia summary').nth(1).click(); }, { quando: '2026-12-30T12:30:00-03:00', ate: '#mc-agenda' }), foto('pc-sabado', 1440, 900, 'light', null, { quando: '2027-01-02T11:00:00-03:00', ate: '.ag-topo' }) ]);
  await b.close(); console.log(erros.length ? 'PROBLEMAS\n' + erros.join('\n') : 'sem problemas'); 
})();

const { chromium, webkit } = require('playwright'), fs = require('fs'), S = process.env.SAIDA + '/', D = '.github/previa/dados/', ler = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const BASE = 'http://localhost:8766', EX = ler('tests/edicoes_exemplo.json'), H = ler(D + '2026-12-29.json'), O = ler(D + '2026-12-28.json'), N = ler(D + 'noticias-1229.json'), CAL = ler(D + 'calendario.json');
const corta = h => { const m = JSON.parse(JSON.stringify(H)); for (const k of ['ibov', 'dolar']) m[k].pontos = m[k].pontos.filter(p => p[0] <= h); m.atualizado_em = `2026-12-29T${h}-03:00`; return m; };
const so = (...c) => Object.fromEntries(Object.entries(EX).filter(([k]) => ['data', ...c].includes(k))), ONT = { ...EX, data: '2026-12-28' };
const notic = ate => { const todas = [...(N.noticias || []), ...(N.hoje || [])]; return todas.filter(n => n.publicado && new Date(n.publicado) <= new Date(ate + ':00-03:00')); };
const cal = h => ({ ...CAL, eventos: CAL.eventos.map(e => e.data === '2026-12-29' && (h < 13 || +e.hora.slice(0, 2) >= h) ? { ...e, resultado: null } : e) });
const CEN = { '1-manha-8h45': ['2026-12-29T08:45', ONT, [O], null, 8], '2-meio-13h05': ['2026-12-29T13:05', so('meio'), [O], '12:45', 13], '3-encerrado-18h40': ['2026-12-29T18:40', so('meio'), [O], '17:55', 19], '4-fechamento-19h45': ['2026-12-29T19:45', EX, [O, H], null, 20], '5-madrugada-4h27': ['2026-12-30T04:27', EX, [O, H], null, 20], '6-so-numeros-20h10': ['2026-12-29T20:10', so('meio'), [O, H], null, 20], '7-voltou-leitura': ['2026-12-29T19:45', EX, [O, H], null, 20, 'manha'] };
const AP = { pc: [0, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }], android: [0, { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }], iphone: [1, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }] };
const suf = t => t.startsWith('2026-12-29T') && t < '2026-12-29T19' ? '-' + t.slice(11).replace(':', '') : '';
(async () => {
  const B = [await chromium.launch(), await webkit.launch()];
  for (const [ap, [b, op]] of Object.entries(AP)) for (const tema of ap === 'pc' || ap === 'iphone' ? ['claro', 'escuro'] : ['claro']) for (const [nome, [t, ed, dias, h, hc, clique]] of Object.entries(CEN)) {
    if (tema === 'escuro' && !/^[45]/.test(nome)) continue;
    const cx = await B[b].newContext({ ...op, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await cx.newPage(); p.on('pageerror', e => console.log('ERRO', ap, nome, e.message));
    await p.addInitScript(esc => { try { localStorage.setItem('lectnex-cookies', 'recusado'); if (esc) localStorage.setItem('lectnex-theme', 'dark'); } catch (_) { } }, tema === 'escuro');
    await p.route(u => !u.href.startsWith(BASE), r => r.abort());
    const json = x => r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(x) });
    const nt = { atualizado_em: t + '-03:00', noticias: notic(t), hoje: [], mercado: h ? corta(h) : null };
    for (const [n, x] of Object.entries({ leitura: ler(D + 'leitura.json'), edicoes: ed, amplitude: ler(D + `amplitude${suf(t)}.json`), cotacoes: ler(D + `cotacoes${suf(t)}.json`), abertura: ler(D + 'abertura.json'), calendario: cal(hc), 'noticias-agora': nt })) await p.route(new RegExp(`/data/${n}\\.json`), json(x));
    await p.route(/\/data\/dias\/indice\.json/, json({ dias: dias.map(d => d.data) })); for (const d of dias) await p.route(new RegExp(`/data/dias/${d.data}\\.json`), json(d));
    if (b) await p.route(u => /index\.html$/.test(u.pathname), async r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: (await (await r.fetch()).text()).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') }));
    await p.clock.install({ time: new Date(t + ':00-03:00') }); await p.goto(BASE + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    if (clique) { await p.click(`#ed-segs [data-ed="${clique}"]`); await p.waitForTimeout(300); }
    await p.screenshot({ path: `${S}${nome}-${ap}${tema === 'escuro' ? '-escuro' : ''}.png` }); console.log(ap, tema, nome, (await p.locator('#ed-lead').innerText()).replace(/\s+/g, ' ').slice(0, 160));
    await cx.close();
  }
  for (const [ap, [b, op]] of Object.entries(AP)) { const cx = await B[b].newContext({ ...op, serviceWorkers: 'block', locale: 'pt-BR' }), p = await cx.newPage(); p.on('pageerror', e => console.log('ERRO', ap, 'dia', e.message));
    await p.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'recusado'); } catch (_) { } }); await p.route(u => !u.href.startsWith(BASE), r => r.abort());
    if (b) await p.route(u => /29\.html$/.test(u.pathname), async r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: (await (await r.fetch()).text()).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') }));
    await p.goto(BASE + "/leitura/2026-12-29.html", { waitUntil: "load" }); await p.waitForTimeout(1200); await p.evaluate(() => { const e = document.getElementById("fechamento"); scrollTo(0, e.getBoundingClientRect().top + scrollY - 110); }); await p.waitForTimeout(400); await p.screenshot({ path: `${S}8-pagina-do-dia-${ap}.png` });
    await cx.close(); }
  await Promise.all(B.map(b => b.close()));
})();

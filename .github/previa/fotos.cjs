// Prévia do aviso sem pulo (provisório: apagar antes do merge). uso: fotos.cjs <android|iphone|computador> <pasta antes> <pasta depois>
const pw = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const [, , d, ANTES, DEPOIS] = process.argv, OUT = process.env.SAIDA + '/';
const MT = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };
const DEV = { android: pw.devices['Pixel 7'], iphone: pw.devices['iPhone 14'], computador: { viewport: { width: 1440, height: 900 } } };
const res = [], ok = (n, c, i = '') => { res.push(!!c); console.log((c ? 'ok     ' : 'FALHOU ') + d + ' | ' + n + (i !== '' ? ' | ' + String(i).slice(0, 300) : '')); };
const serve = R => new Promise(r => { const s = http.createServer((q, w) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(R, p); if (!f.startsWith(R) || !fs.existsSync(f)) { w.writeHead(404); return w.end(); } w.writeHead(200, { 'content-type': MT[path.extname(f)] || 'application/octet-stream' }); if (f.endsWith('.html')) return w.end(fs.readFileSync(f, 'utf8').replace(/upgrade-insecure-requests;?/g, '')); /* o Safari de teste trocaria http por https */ fs.createReadStream(f).pipe(w); }); s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port)); });
const DIAS = { vespera: '2026-12-29T11:30:00-03:00', hoje: '2026-12-30T11:30:00-03:00', depois: '2027-01-04T11:30:00-03:00', win: '2027-02-17T11:30:00-03:00' };
(async () => {
    const U = { antes: await serve(path.resolve(ANTES)), depois: await serve(path.resolve(DEPOIS)) }, b = await pw[d === 'iphone' ? 'webkit' : 'chromium'].launch();
    async function abrir(lado, dia, { pg = 'index.html', escuro, vp } = {}) {
        const c = await b.newContext({ ...DEV[d], ...(vp ? { viewport: vp } : {}), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }), p = await c.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message)); await p.route(u => !u.href.startsWith(U[lado]), r => r.abort());
        await p.addInitScript(e => { try { localStorage.setItem('lectnex-cookies', 'nao'); localStorage.setItem('lectnex-theme', e ? 'dark' : 'light'); } catch (_) { }
            // posição do conteúdo em cada quadro desenhado (vale também no Safari, que não mede layout-shift)
            window.__y = []; const raf = window.requestAnimationFrame.bind(window), f = () => { const m = document.querySelector('main') || document.querySelector('body > section'); if (m) window.__y.push(Math.round(m.getBoundingClientRect().top)); if (window.__y.length < 400) raf(f); }; raf(f); }, !!escuro);
        await p.clock.setFixedTime(new Date(DIAS[dia])); await p.goto(U[lado] + '/' + pg, { waitUntil: 'load' }); await p.waitForTimeout(1800);
        const y = await p.evaluate(() => window.__y), pulo = Math.max(...y) - Math.min(...y);
        const av = await p.evaluate(() => { const e = document.getElementById('lx-roll'); if (!e) return null; const s = [...e.querySelectorAll('a > span')].filter(x => x.offsetWidth); return { h: e.offsetHeight, y: Math.round(e.getBoundingClientRect().top), txt: s.map(x => x.innerText).join(' | '), cortado: s.some(x => x.scrollWidth > x.clientWidth + 1), cor: getComputedStyle(e.querySelector('strong')).color, fundo: getComputedStyle(e).backgroundColor, lado: document.documentElement.scrollWidth - innerWidth }; });
        return { p, c, pulo, av, errs };
    }
    const foto = async (o, n) => { await o.p.evaluate(() => document.fonts.ready); await o.p.screenshot({ path: OUT + d + '-' + n + '.png' }); };
    const medidas = {};
    for (const lado of ['antes', 'depois']) for (const pg of ['index.html', 'futuros.html', 'macro.html', 'acoes.html', 'laboratorio.html', 'glossario/rolagem.html']) { const o = await abrir(lado, 'vespera', { pg }); medidas[lado + ' ' + pg] = o.pulo; console.log(`medida | ${d} | ${lado} | ${pg} | o conteúdo desce ${o.pulo} px | aviso ${o.av ? o.av.h + ' px' : 'ausente'}`); if (pg === 'index.html') await foto(o, lado + '-vespera'); if (lado === 'depois') ok(pg + ': aviso de uma linha (32 px)', o.av && o.av.h === 32 && !o.errs.length, JSON.stringify(o.av) + o.errs.join()); await o.c.close(); }
    for (const [dia, esc] of [['vespera', true], ['hoje', false], ['hoje', true]]) { const o = await abrir('depois', dia, { escuro: esc }); ok(`${dia} ${esc ? 'escuro' : 'claro'}: texto`, o.av && (dia === 'hoje' ? /HOJE até 18h25/ : /30\/12/).test(o.av.txt) && /WDOG27/.test(o.av.txt) && !o.av.cortado && o.av.lado <= 0, JSON.stringify(o.av)); await foto(o, `depois-${dia}-${esc ? 'escuro' : 'claro'}`); await o.c.close(); }
    { const o = await abrir('antes', 'vespera', { escuro: true }); await foto(o, 'antes-vespera-escuro'); await o.c.close(); }
    { const o = await abrir('depois', 'depois'); ok('depois de 30/12 (04/01/2027): sem aviso', !o.av && !o.errs.length, 'desce ' + o.pulo + ' px'); await foto(o, 'depois-de-30-12'); await o.c.close(); }
    { const o = await abrir('depois', 'win'); console.log('info | WIN | ' + JSON.stringify(o.av)); await o.c.close(); }
    { const o = await abrir('depois', 'vespera'); await o.p.click('#lx-roll a'); await o.p.waitForTimeout(800); ok('tocar no aviso abre o contrato vigente', /futuros\.html#placar/.test(o.p.url()), o.p.url()); await o.c.close(); }
    if (d !== 'computador') for (const w of [360, 320]) for (const dia of ['vespera', 'hoje']) { const o = await abrir('depois', dia, { vp: { width: w, height: 640 } }); ok(`${w} px, ${dia}: sem rolagem lateral`, o.av && o.av.lado <= 0 && o.av.h === 32, JSON.stringify(o.av)); await o.c.close(); }
    else for (const w of [700, 1024]) { const o = await abrir('depois', 'vespera', { vp: { width: w, height: 800 } }); ok(`${w} px: uma linha`, o.av && o.av.h === 32 && !o.av.cortado, JSON.stringify(o.av)); await o.c.close(); }
    console.log(d + ': ' + res.filter(Boolean).length + '/' + res.length); await b.close(); process.exit(res.every(Boolean) ? 0 : 1);
})();

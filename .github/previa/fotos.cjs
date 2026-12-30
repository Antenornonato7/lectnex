const { chromium, webkit } = require('playwright'), fs = require('fs'), S = process.env.SAIDA + '/', M = '.github/previa/momento/', ler = f => fs.readFileSync(f, 'utf8');
const AGORA = '2026-12-29T12:29:00-03:00', IX = JSON.parse(ler(M + 'comum/indice.json')), ANT = ler('data/dias/2026-12-28.json');
const AP = { pc: { b: 0, viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1.5 }, android: { b: 0, viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, iphone: { b: 1, viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
(async () => {
    const B = [await chromium.launch(), await webkit.launch()], INTRA = ler(M + 'pro/intraday.json');
    async function abre(ap, novo, pro, rota) {
        const { b, ...op } = AP[ap], base = `http://localhost:${(pro ? 8768 : 8766) + (novo ? 0 : 1)}`;
        const cx = await B[b].newContext({ ...op, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await cx.newPage(); p.on('pageerror', e => console.log('ERRO', ap, rota, e.message));
        await p.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        const json = s => r => r.fulfill({ contentType: 'application/json', body: s });
        await p.route(u => !u.href.startsWith(base), r => { const u = r.request().url(), m = u.match(/ao-vivo\/([a-z-]+)\.json/); const f = m && M + (novo ? 'novo/' : 'comum/') + m[1] + '.json'; return f && fs.existsSync(f) ? json(ler(f))(r) : r.abort(); });
        for (const f of ['cotacoes', 'calendario', 'acoes-dia', 'amplitude', 'leitura', 'abertura', 'antes']) if (fs.existsSync(`${M}comum/${f}.json`)) await p.route(`**/data/${f}.json*`, json(ler(`${M}comum/${f}.json`)));
        await p.route('**/data/noticias-agora.json*', json(ler(M + 'comum/noticias-agora.json')));
        await p.route('**/data/dias/indice.json*', json(JSON.stringify(IX))); await p.route('**/data/dias/2026-12-28.json*', json(ANT));
        // no PRO de demonstração, o Ibovespa e o dólar do dia são os de verdade (barras de 5 min guardadas)
        for (const f of ['semana/2026-12-28', 'agenda-futura']) if (fs.existsSync(`${M}comum/${f.replace('/', '-')}.json`)) await p.route(`**/data/${f}.json*`, json(ler(`${M}comum/${f.replace('/', '-')}.json`)));
        // o WebKit troca http por https no endereço local por causa da regra de segurança da página: só na foto, sem ela
        if (b) await p.route(u => /\.html$/.test(u.pathname) && u.href.startsWith(base), async r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: (await (await r.fetch()).text()).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') }));
        if (pro) await p.route('**/demo-supabase.js*', async r => { const t = (await (await r.fetch()).text()).replace('intraday: intraday()', `intraday: Object.assign(intraday(), ${INTRA})`); return r.fulfill({ contentType: 'text/javascript', body: t }); });
        await p.clock.install({ time: new Date(AGORA) }); await p.goto(base + rota, { waitUntil: 'load' }); await p.waitForTimeout(1500); await p.clock.runFor(3000); await p.waitForTimeout(900);
        return p;
    }
    const jobs = [];
    for (const ap of ['pc', 'android', 'iphone']) for (const novo of [false, true]) {
        const q = novo ? 'novo' : 'antes', N = n => `${S}${n}-${ap}-${q}.png`;
        jobs.push(async () => { const p = await abre(ap, novo, false, '/index.html'); await p.screenshot({ path: N('home') }); await p.locator('#eventos').scrollIntoViewIfNeeded(); await p.addStyleTag({ content: 'nav.fixed,.lx-tabbar,[class*=tabbar]{display:none!important}' }); await p.locator('#eventos').screenshot({ path: N('eventos') }); console.log('eventos', ap, q, (await p.locator('#ev-lista').innerText()).replace(/\s+/g, ' ')); await p.context().close(); });
        jobs.push(async () => { const p = await abre(ap, novo, false, '/macro.html'); await p.evaluate(() => document.querySelector('#ag-lista').scrollIntoView({ block: 'start' })); await p.evaluate(() => scrollBy(0, -170)); await p.waitForTimeout(300); await p.screenshot({ path: N('agenda') }); await p.context().close(); });
        jobs.push(async () => { const p = await abre(ap, novo, false, '/acoes.html'); await p.screenshot({ path: N('bolsa') }); console.log('bolsa', ap, q, (await p.locator('main').innerText()).match(/cota[^\n]{0,60}/gi)?.slice(0, 5)); await p.context().close(); });
        jobs.push(async () => { const p = await abre(ap, novo, true, '/index.html#/central'); await p.screenshot({ path: N('pro-central') }); console.log('pro', ap, q, (await p.locator('.ct-pregao').first().innerText()).replace(/\s+/g, ' ')); await p.context().close(); });
        jobs.push(async () => { const p = await abre(ap, novo, true, '/index.html#/market'); await p.screenshot({ path: N('pro-mercado') }); await p.context().close(); });
    }
    let i = 0; await Promise.all([0, 1, 2, 3].map(async () => { while (i < jobs.length) { const k = i++; await jobs[k]().catch(e => console.log('FALHA', k, e.message.slice(0, 200))); } }));
    await require('./.github/previa/quadros.cjs')(B[0], S);
    await Promise.all(B.map(b => b.close()));
})();

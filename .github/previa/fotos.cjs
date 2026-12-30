const { chromium, webkit } = require('playwright'), fs = require('fs'), S = process.env.SAIDA + '/';
const AP = { pc: { b: 0, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }, android: { b: 0, viewport: { width: 412, height: 860 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, iphone: { b: 1, viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
(async () => {
    const B = [await chromium.launch(), await webkit.launch()];
    await Promise.all(Object.entries(AP).flatMap(([ap, { b, ...op }]) => [['antes', 8767], ['novo', 8766]].map(async ([q, porta]) => {
        const base = `http://localhost:${porta}`, cx = await B[b].newContext({ ...op, serviceWorkers: 'block', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }), p = await cx.newPage(); p.on('pageerror', e => console.log('ERRO', ap, q, e.message));
        await p.addInitScript(() => { try { localStorage.setItem('lectnex-cookies', 'nao'); } catch (_) { } });
        await p.route(/tradingview|onesignal|googletagmanager|google-analytics|supabase/, r => r.abort());
        await p.route(/\.woff2/, async r => { await new Promise(x => setTimeout(x, 1500)); r.continue(); });   // fonte chega tarde, como numa internet comum
        if (b) await p.route(u => u.href.startsWith(base) && /\/$|\.html$/.test(u.pathname), async r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: (await (await r.fetch()).text()).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') }));
        await p.goto(base + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(5000);
        console.log(ap, q, JSON.stringify(await p.evaluate(() => { const c = document.getElementById('ms-chart'), s = c.querySelector('svg'), t = [...c.querySelectorAll('svg text')].map(x => x.getBoundingClientRect().bottom); return { svg: s && s.getBoundingClientRect().height, caixa: c.clientHeight, folga: Math.round(document.getElementById('ms-rapidos').getBoundingClientRect().top - Math.max(...t)), hora: document.getElementById('qd-hora').textContent }; })));
        if (ap === 'pc') await p.screenshot({ path: `${S}home-${ap}-${q}.png` });
        await p.locator('#quadro').scrollIntoViewIfNeeded(); await p.addStyleTag({ content: '#lx-tabbar{display:none!important}' }); await p.locator('#quadro').screenshot({ path: `${S}quadro-${ap}-${q}.png` });
        await cx.close();
    })));
    const im = n => `data:image/png;base64,${fs.readFileSync(`${S}${n}.png`).toString('base64')}`, card = (t, q, n) => `<div class="c ${q === 'novo' ? 'n' : ''}"><h2>${t}<span class="t">${q === 'novo' ? 'Prévia' : 'Hoje'}</span></h2><img src="${im(`${n}-${q}`)}"></div>`;
    const css = '*{box-sizing:border-box;margin:0}body{font:22px/1.4 Inter,Arial,sans-serif;background:#F1F5F9;color:#0F172A;padding:44px 48px}h1{font-size:40px;line-height:1.15;letter-spacing:-.02em}p.s{color:#475569;margin:10px 0 28px}.q{display:grid;gap:28px;align-items:start;margin-bottom:28px}.c{background:#fff;border:1px solid #DCE4ED;border-radius:18px;padding:20px;min-width:0}.c h2{font-size:23px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center}.t{font-size:17px;font-weight:700;border-radius:99px;padding:4px 14px;background:#E2E8F0;color:#334155}.n .t{background:#0B8074;color:#fff}.n{border:2px solid #0B8074}img{width:100%;display:block;border-radius:10px;border:1px solid #E2E8F0}';
    const pg = async (nome, html) => { const p = await B[0].newPage({ viewport: { width: 1900, height: 800 } }); await p.setContent(`<style>${css}</style>${html}`); await p.waitForTimeout(400); await p.screenshot({ path: `${S}${nome}.png`, fullPage: true }); };
    const par = (t, n) => card(t, 'antes', n) + card(t, 'novo', n);
    await pg('1-computador', `<h1>Gráfico da home no computador</h1><p class="s">As horas do gráfico ficam acima dos botões</p><div class="q" style="grid-template-columns:1fr 1fr">${par('De perto', 'quadro-pc')}${par('Página inteira', 'home-pc')}</div>`);
    await pg('2-celular', `<h1>Gráfico da home no celular</h1><p class="s">No celular já estava certo e continua igual</p><div class="q" style="grid-template-columns:repeat(4,1fr)">${par('Android', 'quadro-android')}${par('iPhone', 'quadro-iphone')}</div>`);
    await Promise.all(B.map(b => b.close()));
})();

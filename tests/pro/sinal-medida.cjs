// Só da prévia: mede a abertura antes/depois e tira os prints. Uso: node sinal-medida.cjs <perfil> <raizAntes> <raizDepois> <saida> <porta>
const pw = require('playwright'), fs = require('fs'); const { subir } = require('./rede-servidor.cjs');
const [, , perfil, antes, depois, OUT, porta0] = process.argv;
const PF = { android: ['chromium', pw.devices['Pixel 7']], iphone: ['webkit', pw.devices['iPhone 14']], computador: ['chromium', { viewport: { width: 1440, height: 900 } }] }[perfil];
const pausa = ms => new Promise(r => setTimeout(r, ms)); let porta = +porta0;
(async () => {
    fs.mkdirSync(OUT, { recursive: true }); const br = await pw[PF[0]].launch(), res = [];
    async function um(versao, raiz, modo, n) {
        const R = await subir({ raiz, porta: porta++ }), ctx = await br.newContext(Object.assign({}, PF[1], { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }));
        await ctx.route(u => !u.href.startsWith(R.base), async r => { // Google Fonts com a mesma rede do teste
            if (!/fonts\.googleapis/.test(r.request().url())) return r.abort();
            const m = R.S.modo; if (m === 'sem') return r.abort(); if (m === 'pendurado') return; if (m === 'fraco') await pausa(R.S.demora); return r.fulfill({ contentType: 'text/css', body: '' }).catch(() => { }); });
        let p = await ctx.newPage(); await p.goto(R.base + '/pro/offline.html'); await p.evaluate(s => localStorage.setItem('lx-pro-auth', s), JSON.stringify(R.sessao));
        await p.goto(R.base + '/pro/#/central'); await p.waitForSelector('#app:not([hidden]) #main .pg-tit', { state: 'attached', timeout: 30000 }); await pausa(2500); await p.reload(); await p.waitForSelector('#app:not([hidden]) #main .pg-tit', { state: 'attached', timeout: 30000 }); await pausa(1500);
        const foto = nome => n === 0 ? p.screenshot({ path: `${OUT}/${perfil}-${nome}.png`, timeout: 8000 }).catch(e => console.log('foto', nome, e.message.split('\n')[0])) : null;
        if (versao === 'depois' && modo === 'sem') { await foto('4-numeros-na-tela'); R.S.modo = 'sem'; await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 23 * 6e4; dispatchEvent(new Event('offline')); }); await pausa(400); await foto('5-rede-caiu-com-numeros'); }
        await p.close(); R.S.modo = modo; const teto = modo === 'fraco' ? 60000 : 12000;
        p = await ctx.newPage(); const t0 = Date.now(), r = { perfil, versao, modo, n };
        const g = p.goto(R.base + '/pro/#/central', { waitUntil: 'commit', timeout: teto }).catch(e => { r.goto = e.message.split('\n')[0]; });
        const ver = (sel, k) => (async () => { while (Date.now() - t0 < teto) { const v = await Promise.race([p.evaluate(s => { const e = document.querySelector(s), a = document.querySelector('#app'); return !!e && !!a && !a.hidden; }, sel).catch(() => false), pausa(1500)]); if (v === true) { r[k] = Date.now() - t0; return; } await pausa(40); } r[k] = null; })();
        const fotos = (async () => { if (modo === 'sem') { await pausa(3500); await foto(versao === 'depois' ? '3-sem-conexao' : '0-antes-sem-conexao'); } if (modo === 'pendurado') { await pausa(2600); if (versao === 'depois') await foto('1-conectando'); await pausa(4600); await foto(versao === 'depois' ? '2-sinal-fraco' : '0-antes-sinal-fraco'); } })();
        await Promise.all([ver('#main', 'menu'), modo === 'fraco' ? ver('#main .pg-tit', 'numeros') : null, fotos]);
        r.texto = await Promise.race([p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 140)).catch(() => ''), pausa(1500)]) || '(página em branco)'; res.push(r); console.log(JSON.stringify(r));
        await Promise.race([ctx.close(), pausa(3000)]); await R.parar(); await Promise.race([g, pausa(100)]);
    }
    const N = perfil === 'computador' ? 1 : 2;
    for (const modo of ['bom', 'fraco', 'pendurado', 'sem']) for (let n = 0; n < (modo === 'fraco' ? N : 1); n++) for (const [v, raiz] of [['antes', antes], ['depois', depois]]) { try { await um(v, raiz, modo, n); } catch (e) { console.log('ERRO', v, modo, e.message.split('\n')[0]); res.push({ perfil, versao: v, modo, n, erro: e.message.slice(0, 200) }); } }
    fs.writeFileSync(`${OUT}/medidas-${perfil}.json`, JSON.stringify(res, null, 1)); await br.close(); process.exit(0);
})();

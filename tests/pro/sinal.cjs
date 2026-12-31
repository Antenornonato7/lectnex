// O PRO com sinal fraco: abre do aparelho, não mostra número antigo como atual, não perde a sessão nem as preferências.
// Uso: node tests/pro/sinal.cjs [chromium|webkit]   (sobe o próprio servidor; ver rede-servidor.cjs)
const pw = require('playwright'), path = require('path');
const { subir, opcoes } = require('./rede-servidor.cjs');
const motor = process.argv[2] || 'chromium', raiz = path.resolve(__dirname, '../..');
(async () => {
    const falhas = [], ok = m => console.log('ok   ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); }, vale = (c, m, x) => c ? ok(m) : erro(m + (x ? ` (${String(x).slice(0, 200)})` : ''));
    const br = await pw[motor].launch(opcoes(motor));
    let porta = motor === 'webkit' ? 8790 : 8780;
    const PRONTO = '#app:not([hidden]) #main .pg-tit';   // só existe na tela já montada com dados (o esqueleto não tem)
    const pausa = ms => new Promise(r => setTimeout(r, ms));
    // aparelho que já entrou uma vez (service worker ativo e aparência guardada)
    async function aparelho({ prefs, sessao, papel, larg } = {}) {   // larg: janela de computador com essa largura, em vez do celular
        const R = await subir({ raiz, porta: porta++, prefs }); if (papel) R.S.papel = papel;
        const ctx = await br.newContext(Object.assign({}, larg ? { viewport: { width: larg, height: 900 } } : pw.devices[motor === 'webkit' ? 'iPhone 14' : 'Pixel 7'], { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }));
        if (motor !== 'chromium') await ctx.route(u => !u.href.startsWith(R.base), r => r.abort());   // nada sai para a internet no teste
        const p = await ctx.newPage(); p.on('pageerror', e => erro('pageerror: ' + e.message));
        await p.goto(R.base + '/pro/offline.html'); await p.evaluate(s => localStorage.setItem('lx-pro-auth', s), JSON.stringify(sessao || R.sessao));
        await p.goto(R.base + '/pro/#/central'); await p.waitForSelector(PRONTO, { state: 'attached', timeout: 20000 });
        for (let i = 0; ; i++) { if (await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!(r && r.active && r.active.state === 'activated' && navigator.serviceWorker.controller && await caches.match('/pro/')); })) break; if (i > 100) throw new Error('o service worker não ficou pronto'); await pausa(150); }
        await pausa(400); await p.waitForSelector(PRONTO, { state: 'attached', timeout: 15000 });
        return { R, ctx, p, S: R.S, fim: async () => { await ctx.close(); await R.parar(); } };
    }
    const abre = async (A, hash = '#/central') => { const p2 = await A.ctx.newPage(); p2.on('pageerror', e => erro('pageerror: ' + e.message)); const t = Date.now(); await p2.goto(A.R.base + '/pro/' + hash, { waitUntil: 'commit' }); await p2.waitForSelector('#app:not([hidden]) #main .sk, ' + PRONTO, { state: 'attached', timeout: 15000 }); p2.ms = Date.now() - t; return p2; };
    const tela = p => p.evaluate(() => { const r = document.querySelector('#rede'), c = document.querySelector('#conexao'); return { rede: r ? r.innerText.replace(/\s+/g, ' ') : '', pil: c && !c.hidden ? c.textContent : '', cabe: document.querySelector('#user-btn').getBoundingClientRect().right <= innerWidth, main: document.querySelector('#main').innerText, faixa: document.querySelector('#faixa').textContent, gate: !document.querySelector('#gate').hidden, app: !document.querySelector('#app').hidden }; });
    const casos = {
        async 'conexão pendurada'() {
            const A = await aparelho(); await A.p.close(); A.S.modo = 'pendurado';
            const p = await abre(A); vale(p.ms < 4000, `conexão pendurada: o terminal abre em ${p.ms} ms`);
            await pausa(1800); let t = await tela(p); vale(/Conectando/.test(t.rede), 'avisa que está conectando', t.rede);
            vale(!/R\$\s*\d|\d+,\d{2}%/.test(t.main + t.faixa), 'nenhum preço, saldo ou variação na tela enquanto não chega', t.main);
            await p.click('#tabbar [data-area="patrimonio"]'); await pausa(300); vale((await p.evaluate(() => location.hash)) === '#/patrimonio' && await p.isVisible('#main .sk'), 'dá para trocar de área enquanto espera');
            await pausa(4500); t = await tela(p); vale(/Sinal fraco/.test(t.rede), 'depois de 5 s diz que o sinal está fraco', t.rede);
            A.S.modo = 'bom'; await p.evaluate(() => window.dispatchEvent(new Event('online')));
            await A.fim();
        },
        async 'sem internet e volta'() {
            const A = await aparelho({ prefs: { metas: [{ id: 'x', alvo: 777 }] } }); await A.p.close(); A.S.modo = 'sem'; A.S.pedidos.length = 0;
            const p = await abre(A, '#/patrimonio'); vale(p.ms < 3000, `sem internet: o terminal abre em ${p.ms} ms`);
            await pausa(2500); let t = await tela(p); vale(/Sem conexão/.test(t.rede) && t.app && !t.gate, 'diz "Sem conexão" e continua no terminal', t.rede);
            await p.click('#privacy-btn'); await pausa(900);
            A.S.modo = 'bom'; await p.waitForSelector(PRONTO, { state: 'attached', timeout: 25000 }); await pausa(900); t = await tela(p);
            vale(!t.rede && /PETR4|Patrim/.test(t.main), 'quando o sinal volta, os números entram sozinhos', t.rede);
            const g = A.S.pedidos.filter(x => x.u.includes('/pro_config') && x.m === 'POST').map(x => { const d = JSON.parse(x.corpo); return (Array.isArray(d) ? d[0] : d).prefs; });
            vale(g.every(x => x.metas && x.metas[0].alvo === 777), `nenhuma gravação apaga as preferências (${g.length} gravações)`, JSON.stringify(g[0])); vale(g.some(x => x.privacidade === true), 'o botão de privacidade tocado antes de carregar vale depois');
            await A.fim();
        },
        async 'números na tela e a rede cai'() {
            const A = await aparelho(), p = A.p; let t = await tela(p); vale(!t.rede && !t.pil, 'com sinal bom não aparece aviso nenhum', t.rede + t.pil);
            A.S.modo = 'sem'; await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await pausa(200); t = await tela(p);
            vale(/Sem atualizar desde \d{2}:\d{2}/.test(t.rede) && /\d{2}:\d{2}/.test(t.pil) && t.cabe, 'a tela diz de que horas são os números', t.rede + ' | ' + t.pil);
            await p.click('#rede button'); await pausa(1500); t = await tela(p); vale(/Sem atualizar desde/.test(t.rede) && /Ibovespa/.test(t.faixa), 'tentar de novo sem rede mantém os números e o aviso', t.rede + ' | ' + t.faixa);
            A.S.modo = 'bom'; await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForFunction(() => !document.querySelector('#rede') && document.querySelector('#conexao').hidden, null, { timeout: 15000 }); ok('voltou a rede: atualiza e o aviso some');
            await A.fim();
        },
        /* No computador a barra de cima leva as áreas, a busca e o pregão por extenso, e o aviso "dados das HH:MM" entra no meio disso. Até 31/12/2026
           ele empurrava Configurações e a conta para fora da tela (81 px em 1440, 91 em 1366) e, sem aviso, a barra já passava em janelas de 861 a 1023
           e de 1281 a 1335 px. Vale para qualquer largura de janela e para o texto mais comprido do pregão. */
        async 'a rede cai no computador'() {
            const A = await aparelho({ larg: 1440 }), p = A.p, LONGO = 'Sem pregão hoje · volta qua 17/02 13h';
            const barra = txt => p.evaluate(txt => { const q = s => document.querySelector(s), l = s => Math.round(q(s).getBoundingClientRect().width), c = q('#conexao'); if (txt) q('#pregao span').textContent = txt;
                return { pil: c.hidden ? '' : c.textContent, sobra: document.documentElement.scrollWidth - innerWidth, conta: Math.round(q('#user-btn').getBoundingClientRect().right) - innerWidth, busca: l('#search-open'), bolinha: l('#pregao') }; }, txt);
            const varre = async (m, aviso) => { const ruins = [];
                for (const w of [861, 900, 960, 1023, 1024, 1100, 1280, 1281, 1300, 1366, 1440, 1535, 1536, 1920]) { await p.setViewportSize({ width: w, height: 900 });
                    for (const txt of ['', LONGO]) { const b = await barra(txt); if (!(b.sobra <= 0 && b.conta <= 0 && b.busca >= 40 && b.bolinha >= 7 && aviso === /^dados das\s\d{2}:\d{2}$/.test(b.pil))) ruins.push(`${w}px${txt ? ' (pregão comprido)' : ''} ${JSON.stringify(b)}`); } }
                vale(!ruins.length, m, ruins.join(' · ')); };
            await varre('computador, sinal bom: a barra de cima cabe da janela de 861 px à de 1920 px', false);
            A.S.modo = 'sem'; await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await pausa(200);
            await varre('computador, a rede cai: o aviso da hora dos dados cabe em qualquer largura, com a busca, o pregão e a conta na tela', true);
            await A.fim();
        },
        async 'volta do segundo plano'() {
            const A = await aparelho(), p = A.p; A.S.modo = 'fraco'; A.S.demora = 1500; A.S.kbps = 2000;
            await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 20 * 6e4; document.dispatchEvent(new Event('visibilitychange')); }); await pausa(400);
            const t = await tela(p); // perto da meia-noite os 20 min simulados viram o dia, e o app mostra a data junto da hora ("29/12, 23:56"): as duas formas valem
            vale(/Atualizando… Os números abaixo são de (\d{2}\/\d{2}, )?\d{2}:\d{2}/.test(t.rede), 'app que volta depois de 20 min avisa a hora dos números enquanto atualiza', t.rede);
            await p.waitForFunction(() => !document.querySelector('#rede'), null, { timeout: 25000 }); ok('terminou de atualizar: aviso some'); await A.fim();
        },
        async 'sessão'() {
            const A = await aparelho(); const venc = JSON.parse(JSON.stringify(A.R.sessao)); venc.expires_at = Math.floor(Date.now() / 1000) - 60; A.S.token = A.R.sessao;
            await A.p.evaluate(s => localStorage.setItem('lx-pro-auth', s), JSON.stringify(venc)); await A.p.goto('about:blank'); A.S.modo = 'sem';
            const p = await abre(A); await pausa(2000); let t = await tela(p); vale(t.app && !t.gate, 'sessão vencida e sem internet: não manda para o login'); vale(await p.evaluate(() => !!localStorage.getItem('lx-pro-auth')), 'a sessão continua guardada');
            A.S.modo = 'bom'; await p.waitForSelector(PRONTO, { state: 'attached', timeout: 45000 }); ok('renova a sessão e carrega quando o sinal volta');
            A.S.modo = 'sem'; await p.evaluate(() => document.querySelector('#logout').click()); await p.waitForSelector('#g-login', { timeout: 12000 });
            vale(await p.evaluate(() => !localStorage.getItem('lx-pro-auth') && !localStorage.getItem('lx-pro-ui')), 'encerrar sessão sem internet tira a sessão do aparelho');
            const p3 = await A.ctx.newPage(); await p3.goto(A.R.base + '/pro/'); await p3.waitForSelector('#g-login', { timeout: 8000 }); ok('depois de sair, abre no login'); await A.fim();
        },
        async 'conta negada e outra pessoa'() {
            const A = await aparelho({ papel: 'membro' }); await A.p.close(); A.S.modo = 'pendurado';
            let p = await abre(A, '#/visao'); vale(!(await p.content()).includes('data-go="site"'), 'conta convidada: a abertura não mostra a tela só do dono'); await p.close();
            A.S.modo = 'bom'; A.S.acesso = false; p = await A.ctx.newPage(); await p.goto(A.R.base + '/pro/'); await p.waitForSelector('text=Acesso negado', { timeout: 10000 }); vale(await p.evaluate(() => document.querySelector('#app').hidden && !localStorage.getItem('lx-pro-ui')), 'acesso retirado: fecha o terminal e esquece o aparelho'); await A.fim();
        },
        async 'versão nova'() {
            const A = await aparelho(); await A.p.close();
            const nova = h => h.replace('</body>', '<!-- versao-teste-2 --></body>'); A.S.html = nova;
            let p = await abre(A); vale((await p.content()).includes('versao-teste-2'), 'com sinal bom abre a versão nova na hora'); await p.close();
            A.S.html = h => h.replace('</body>', '<!-- versao-teste-3 --></body>'); A.S.modo = 'fraco'; A.S.demora = 2500; A.S.kbps = 4000;
            p = await abre(A); vale((await p.content()).includes('versao-teste-2'), 'com sinal fraco abre a guardada'); await p.waitForSelector('#pwa-nova', { timeout: 15000 }); ok('e oferece "Atualizar" quando a nova termina de baixar');
            A.S.modo = 'bom'; await Promise.all([p.waitForNavigation(), p.click('#pwa-nova button')]); vale((await p.content()).includes('versao-teste-3'), 'tocar em Atualizar abre a nova'); await p.close();
            // versão nova com um arquivo que não baixa: a guardada continua inteira
            A.S.html = h => h.replace('pwa.js?v=', 'pwa.js?v=quebrado').replace('</body>', '<!-- versao-teste-4 --></body>'); A.S.falhas = /quebrado/;
            p = await abre(A); vale((await p.content()).includes('versao-teste-3'), 'versão nova pela metade não abre: fica a completa'); await A.fim();
        },
        async 'só arquivos do app ficam no aparelho'() {
            const A = await aparelho({ prefs: { metas: [{ id: 'x', alvo: 123456789 }] } }); await A.p.goto(A.R.base + '/pro/#/patrimonio'); await pausa(2500);
            const g = await A.p.evaluate(async () => { const urls = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) urls.push(new URL(r.url).pathname); return { urls, ls: Object.entries(localStorage).filter(([k]) => k.startsWith('lx-pro-') && k !== 'lx-pro-auth').map(x => x.join('=')).join(' ') }; });
            vale(g.urls.length > 25 && g.urls.every(u => /^\/(pro\/|assets\/fonts\/)/.test(u) && !/\.json$/.test(u)), `cache só com arquivos do app (${g.urls.length})`, g.urls.filter(u => !/^\/(pro\/|assets\/fonts\/)/.test(u)).join());
            vale(!/123456789|PETR4|preco/.test(g.ls), 'nada financeiro em localStorage', g.ls); await A.fim();
        }
    };
    const so = process.argv[3]; const nomes = Object.keys(casos).filter(n => !so || n.includes(so));
    // dois casos por vez, cada um com o próprio servidor
    const fila = nomes.slice(); await Promise.all([0, 1].map(async () => { while (fila.length) { const n = fila.shift(); try { await casos[n](); } catch (e) { erro(`${n}: ${String(e.message || e).split('\n').slice(0, 3).join(' ')}`); } } }));
    await br.close();
    console.log(falhas.length ? `${falhas.length} FALHA(S) COM SINAL FRACO` : `PRO COM SINAL FRACO OK (${motor})`); process.exit(falhas.length ? 1 : 0);
})();

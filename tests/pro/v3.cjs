// Lectnex PRO 3.0: prints e verificações (Market Intelligence, Trading Desk, menu, celular, PWA) com dados de demonstração.
// 04/12/2026: o padrão virou o visual claro com navegação no topo; esta suíte testa o shell com menu lateral (tema "ouro"). O claro é testado em ui.cjs.
// Uso: node tests/pro/v3.cjs http://localhost:8766 [pasta-prints]
const { chromium, devices } = require('playwright');
const M = require('./mock.cjs');
const BASE = process.argv[2] || 'http://localhost:8766', OUT = process.argv[3];
const AGORA = Date.UTC(2026, 10, 27, 20, 25);   // sexta 27/11/2026 17h25 em Brasília
(async () => {
    const br = await chromium.launch(), falhas = [], ok = m => console.log('ok  ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); };
    async function abrir(w, h, rota, extra = {}) {
        const ctx = await br.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: OUT ? 2 : 1, serviceWorkers: 'block' }, extra)), p = await ctx.newPage(), errs = [];
        p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push(m.text()); });
        await p.clock.install({ time: new Date(AGORA) });
        await M.instalar(ctx, p, { agoraMs: AGORA });
        await p.goto(BASE + '/pro/?tema=ouro#/' + rota); await p.clock.runFor(2500);
        // Pronta = tela montada com os dados (.pg-tit não existe no esqueleto) e, no Mercado e no Trading Desk, o gráfico principal desenhado.
        // Até 31/12/2026 era só uma pausa de 600 ms: em máquina ocupada a conferência pegava a tela ainda vazia ("market 412px sem Monitor Intermercados").
        await p.waitForSelector('#app:not([hidden]) #main .pg-tit', { state: 'attached', timeout: 20000 }).catch(() => { });
        if (rota === 'market' || rota === 'desk') await p.waitForSelector('#main .d-graf', { state: 'attached', timeout: 20000 }).catch(() => { });
        await p.waitForTimeout(600);
        return { ctx, p, errs };
    }
    const vazaX = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const DESK = [[1920, 1080], [1536, 960], [1440, 900], [1366, 768]], CEL = [[360, 800], [390, 844], [393, 852], [412, 915], [430, 932]];
    for (const rota of ['market', 'desk']) {
        for (const [w, h] of DESK.concat(CEL)) {
            const { ctx, p, errs } = await abrir(w, h, rota);
            const v = await vazaX(p); v > 0 ? erro(`${rota} ${w}px vaza ${v}px para a direita`) : ok(`${rota} ${w}×${h} sem rolagem lateral`);
            errs.length ? erro(`${rota} ${w}px erros: ${errs.join(' | ').slice(0, 300)}`) : null;
            const txt = await p.textContent('#main');
            if (rota === 'market') ['Monitor Intermercados', 'Regime de Mercado', 'Lectnex Market Score', 'Cotações', 'Ritmo do dia', 'De onde vem o dólar', 'Agenda Macro', 'Leitura de Mercado'].forEach(t => txt.toLowerCase().includes(t.toLowerCase()) || erro(`${rota} ${w}px sem "${t}"`));
            else ['Resultado do dia', 'Taxa de Acerto', 'Profit Factor', 'Curva de Capital', 'Status operacional', 'Trading Score', 'Calendário de Resultados', 'Performance por Estratégia', 'Performance por Horário', 'Trades Recentes', 'Leitura Operacional'].forEach(t => txt.toLowerCase().includes(t.toLowerCase()) || erro(`${rota} ${w}px sem "${t}"`));
            const svgs = await p.$$eval('.d-graf', l => l.length); svgs ? ok(`${rota} ${w}px gráfico desenhado`) : erro(`${rota} ${w}px sem gráfico principal`);
            if (w <= 430) {
                const peq = await p.$$eval('#main *', l => l.filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width > 0 && parseFloat(getComputedStyle(e).fontSize) < 10).map(e => e.textContent.trim().slice(0, 20)));
                peq.length > 12 ? erro(`${rota} ${w}px: ${peq.length} textos abaixo de 10px (${peq.slice(0, 4).join(', ')})`) : ok(`${rota} ${w}px textos legíveis (${peq.length} rótulos de eixo < 10px)`);
                const toque = await p.$$eval('#tabbar button', l => l.every(b => b.getBoundingClientRect().height >= 44)); toque ? ok(`${rota} ${w}px barra inferior com toque ≥ 44px`) : erro(`${rota} ${w}px botões da barra < 44px`);
            }
            if (OUT) await p.screenshot({ path: `${OUT}/${rota}-${w}x${h}.png`, fullPage: true });
            await ctx.close();
        }
    }
    // menu lateral: recolher, tooltip, categorias, favoritos e recentes
    { const { ctx, p } = await abrir(1440, 900, 'market');
      (await p.isVisible('.side .cat.ativo[aria-current="true"]')) && (await p.textContent('.side .cat.ativo')).includes('Mercado') ? ok('menu v2.0: seção Mercado marcada') : erro('menu: item ativo');
      // menu v2.0: só as 7 seções; os módulos ficam na navegação contextual (abas) no topo do conteúdo
      await p.click('[data-sec="research"]'); await p.clock.runFor(2500); await p.waitForTimeout(800); (await p.$$eval('#main .abas-cart a', l => l.map(a => a.getAttribute('href')).join(' '))).includes('#/screener') ? ok('menu v2.0: seção Research abre com o Screener nas abas') : erro('menu: seção não abre');
      await p.click('#fav-mod'); await p.waitForTimeout(200); (await p.textContent('#side')).includes('Favoritos') ? ok('favoritar módulo aparece no menu') : erro('favoritos no menu');
      await p.click('[data-sec="trader"]'); await p.clock.runFor(1500); await p.waitForFunction(() => document.querySelector('#crumb').textContent.includes('Trading'), null, { timeout: 8000 }).catch(() => { });
      (await p.textContent('#crumb')).includes('Trading') ? ok('cabeçalho mostra Trading') : erro('cabeçalho');
      await p.click('#side-recolher'); await p.waitForTimeout(300); const wSide = await p.$eval('#side', e => e.getBoundingClientRect().width); wSide < 80 ? ok(`menu recolhido (${Math.round(wSide)}px)`) : erro('menu não recolheu');
      await p.hover('[data-sec="mi"]'); await p.waitForTimeout(200); (await p.isVisible('.side-tip')) ? ok('tooltip no menu recolhido') : erro('tooltip');
      if (OUT) await p.screenshot({ path: `${OUT}/menu-recolhido-1440.png` });
      await p.click('#side-recolher'); await p.keyboard.press('Control+k'); (await p.isVisible('#search')) ? ok('Ctrl+K abre a busca') : erro('Ctrl+K');
      await p.fill('#search-q', 'monitor'); await p.waitForTimeout(100); const rb = await p.textContent('#search-res'); rb.includes('Visão do mercado') ? ok('busca encontra a Visão do mercado') : erro('busca: ' + rb.slice(0, 100));
      await p.keyboard.press('Escape');
      await p.goto(BASE + '/pro/?tema=ouro#/correlacoes'); await p.clock.runFor(2000); (await p.textContent('#crumb')).includes('Matriz de correlação') ? ok('rota antiga #/correlacoes continua funcionando') : erro('rota antiga');
      await ctx.close(); }
    // celular: barra inferior e central "Mais"
    { const { ctx, p } = await abrir(390, 844, 'visao', { hasTouch: true, isMobile: true });
      for (const [tb, h] of [['market', '#/market'], ['desk', '#/desk'], ['favoritos', '#/favoritos'], ['visao', '#/visao']]) { await p.tap(`[data-tb="${tb}"]`); await p.clock.runFor(1500); (await p.evaluate(() => location.hash)) === h ? ok(`barra inferior: ${tb}`) : erro(`barra inferior ${tb}`); }
      await p.tap('[data-tb="mais"]'); await p.waitForTimeout(300); (await p.isVisible('#mais')) ? ok('Mais abre a central de módulos') : erro('Mais');
      if (OUT) await p.screenshot({ path: `${OUT}/mais-390.png` });
      const cats = await p.$$eval('#mais-body h3', l => l.map(x => x.textContent)); cats.length >= 6 ? ok('central com ' + cats.length + ' categorias: ' + cats.join(', ')) : erro('categorias: ' + cats);
      await p.tap('#mais-body [data-go="patrimonio"]'); await p.clock.runFor(1500); (await p.evaluate(() => location.hash)) === '#/patrimonio' && !(await p.isVisible('#mais')) ? ok('Mais → Patrimônio navega e fecha') : erro('Mais → navegação');
      await p.tap('#privacy-btn'); (await p.getAttribute('#app', 'class')).includes('priv') ? ok('modo privacidade no celular') : erro('privacidade');
      await ctx.close(); }
    // Fase 3: Indicadores Lectnex (webhook do TradingView)
    { const { ctx, p, errs } = await abrir(1440, 900, 'sinais');
      const t = await p.textContent('#main'); t.includes('Conexão com o TradingView') && t.includes('LECTNEX PRO 3.6') && t.includes('Entrada SMC') && t.includes('A++') && !t.includes('SMC PRO') ? ok('Indicador LECTNEX: só o 3.6, conexão e histórico') : erro('sinais: ' + t.slice(0, 200));
      await p.click('#sg-gerar'); await p.clock.runFor(1500); await p.waitForSelector('#sg-url', { timeout: 5000 }).catch(() => { });
      const u = await p.textContent('#sg-url').catch(() => ''); /functions\/v1\/tradingview\?t=[A-Za-z0-9_-]{43}$/.test(u.trim()) ? ok('gera endereço do webhook com token de 256 bits (mostrado uma vez)') : erro('endereço: ' + u);
      await p.click('#sg-teste'); await p.clock.runFor(6000); await p.waitForFunction(() => (document.querySelector('#sg-teste-res') || {}).textContent && document.querySelector('#sg-teste-res').textContent.includes('Gravado'), null, { timeout: 8000 }).catch(() => { });
      { const tr = await p.textContent('#sg-teste-res'); tr.includes('Servidor recebeu') && tr.includes('Gravado no histórico') && tr.includes('Notificação enviada') ? ok('alerta de teste: servidor, histórico e notificação') : erro('teste: ' + tr); }
      (await p.$$('[data-sp-tipo]')).length === 6 ? ok('aviso no celular por tipo de evento (6)') : erro('tipos do aviso');
      errs.length ? erro('sinais erros: ' + errs.join('|').slice(0, 200)) : ok('sinais sem erros');
      if (OUT) await p.screenshot({ path: `${OUT}/sinais-1440.png`, fullPage: true });
      await ctx.close(); }
    { const { ctx, p } = await abrir(390, 844, 'sinais'); const v = await vazaX(p); v > 0 ? erro('sinais 390 vaza ' + v) : ok('sinais 390 sem rolagem lateral'); if (OUT) await p.screenshot({ path: `${OUT}/sinais-390.png`, fullPage: true }); await ctx.close(); }
    // Painel LECTNEX ao vivo e Diário automático
    { const { ctx, p, errs } = await abrir(1440, 900, 'lectnex'); const posts = []; p.on('request', q => { if (q.url().includes('/rest/v1/pro_trades') && q.method() === 'POST') posts.push(q.postData() || ''); });
      const t = await p.textContent('#main');
      t.includes('LECTNEX PRO 3.6') && t.includes('COMPRA') && t.includes('128.520 / 128.370') && t.includes('Fase normal') && t.includes('ALTA (só compra)') ? ok('painel ao vivo: status, entrada/stop, saúde e viés vindos do indicador') : erro('painel: ' + t.slice(0, 300));
      (await p.$('#lx-graf svg')) ? ok('gráfico do pregão com os níveis') : erro('gráfico do painel');
      t.includes('Entradas para confirmar') && (await p.$('[data-lx-operei]')) ? ok('diário automático: entrada pendente com "Operei"') : erro('pendentes');
      if (OUT) await p.screenshot({ path: `${OUT}/lectnex-1440.png`, fullPage: true });
      await p.click('[data-lx-operei]'); await p.clock.runFor(2500); await p.waitForSelector('#td-form', { timeout: 6000 }).catch(() => { });
      (await p.inputValue('#td-e')) === '128450' && (await p.inputValue('#td-st')) === '128300' && (await p.textContent('#td-tit')).includes('Confirmar') && (await p.inputValue('#td-est')).includes('LECTNEX A++') ? ok('"Operei" abre o diário preenchido (entrada, stop, estratégia)') : erro('prefill: ' + (await p.inputValue('#td-e')) + ' ' + (await p.inputValue('#td-est')));
      await p.fill('#td-s', '128750'); await p.click('#td-btn'); await p.clock.runFor(1500); await p.waitForTimeout(500);
      posts.some(b => b.includes('"sinal_id":"s1"')) ? ok('operação gravada ligada ao sinal (sinal_id)') : erro('sinal_id: ' + posts.join(' | ').slice(0, 200));
      await p.goto(BASE + '/pro/?tema=ouro#/desk'); await p.clock.runFor(2500); await p.waitForSelector('.lx-faixa', { timeout: 6000 }).catch(() => { }); (await p.$('.lx-faixa')) ? ok('Trading Desk mostra a faixa do LECTNEX ao vivo') : erro('faixa no desk');
      errs.length ? erro('painel erros: ' + errs.join('|').slice(0, 200)) : ok('painel sem erros');
      await ctx.close(); }
    { const { ctx, p } = await abrir(390, 844, 'lectnex'); const v = await vazaX(p); v > 0 ? erro('painel 390 vaza ' + v) : ok('painel 390 sem rolagem lateral'); if (OUT) await p.screenshot({ path: `${OUT}/lectnex-390.png`, fullPage: true });
      await p.goto(BASE + '/pro/?tema=ouro#/desk'); await p.clock.runFor(2500); if (OUT) await p.screenshot({ path: `${OUT}/desk-lectnex-390.png` }); await ctx.close(); }
    // PWA: manifesto e service worker
    { const { ctx, p } = await abrir(1440, 900, 'visao', { serviceWorkers: 'allow' });
      const man = await p.evaluate(() => fetch('manifest.webmanifest').then(r => r.json())); man.display === 'standalone' && man.scope === '/pro/' && man.icons.length >= 3 ? ok('manifesto: standalone, escopo /pro/, ícones') : erro('manifesto');
      const sw = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? r.scope : null; }); sw && sw.endsWith('/pro/') ? ok('service worker registrado no escopo /pro/') : console.log('aviso: service worker não registrou neste navegador de teste (' + sw + ')');
      const swTxt = await p.evaluate(() => fetch('sw.js').then(r => r.text())); /supabase|\/data\//.test(swTxt) && swTxt.includes("!url.pathname.startsWith('/pro/')") ? ok('service worker não guarda Supabase nem /data/') : erro('service worker: regra de cache');
      await ctx.close(); }
    await br.close();
    console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : '\nTUDO OK'); process.exit(falhas.length ? 1 : 0);
})();

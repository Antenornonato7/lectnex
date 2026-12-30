// Teste da página /pro com o Supabase simulado na rede (só no teste): configuração pendente, sem login,
// conta não autorizada (o banco responde false) e dono autorizado. Uso: node tests/pro/ui.cjs http://localhost:8766 [pasta-prints]
let pedidosBC = 0;
const { chromium } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8766', OUT = process.argv[3];
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 3600, trades = [];
const user = email => ({ id: email.startsWith('dono') ? '11111111-1111-1111-1111-111111111111' : '22222222-2222-2222-2222-222222222222', aud: 'authenticated', role: 'authenticated', email, factors: [], app_metadata: { provider: 'google' }, user_metadata: {} });
const sessao = email => { const u = user(email); const jwt = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email, role: 'authenticated', aal: 'aal1', amr: [{ method: 'oauth', timestamp: exp - 3600 }], exp })}.x`;
    return { access_token: jwt, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: u }; };
(async () => {
    const br = await chromium.launch(), falhas = [], ok = m => console.log('ok  ' + m), erro = m => { falhas.push(m); console.log('ERRO ' + m); };
    async function pagina({ config = true, email = null, autorizado = false, largura = 1440, dados = false, muitas = 0 }) {
        const ctx = await br.newContext({ viewport: { width: largura, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' }), p = await ctx.newPage(), chamadas = [];
        p.on('pageerror', e => erro('pageerror: ' + e.message));
        // data fixa (domingo, 29/11/2026): os números esperados abaixo dependem do "hoje" (janela dos gráficos, meses, proventos a lançar)
        await p.clock.install({ time: new Date('2026-11-29T15:00:00-03:00') }); await p.clock.resume();
        await p.route('https://brapi.dev/**', r => r.abort());
        // o aviso "dado parado" vem do monitor real e cita ações da B3: aqui fica em dia, para o teste não depender do que o site tem hoje
        await p.route('**/data/status.json*', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ atualizado_em: '2026-11-29T14:50:00-03:00', dados: {}, agora: {} }) }));
        // sem o preço oficial do Tesouro neste teste: ele confere o fluxo do valor informado (o preço automático é testado na prévia)
        await p.route(/\/data\/(tesouro|cotas\/).*\.json/, r => r.fulfill({ status: 404, body: '' }));
        // PETR4 com preço fixo: os totais esperados abaixo não podem mudar com o fechamento do dia
        await p.route('**/data/cotacoes.json*', r => { const c = JSON.parse(require('fs').readFileSync(__dirname + '/../../data/cotacoes.json', 'utf8')); c.mapa.forEach(x => { if (x.ticker === 'PETR4') x.preco = 40.97; }); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(c) }); });
        await p.route('**/data/indices-mensais.json', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ indices: { IBOV: { '2026-08': 100000, '2026-09': 102000, '2026-10': 101000, '2026-11': 105000 }, IFIX: { '2026-08': 3500, '2026-09': 3535, '2026-10': 3570, '2026-11': 3600 } } }) }));
        await p.route('**/data/fundamentos/*.json', r => { const fs = require('fs'), n = r.request().url().split('/').pop().split('?')[0], f = __dirname + '/fixtures/' + n;
        if (n === 'fiis.json') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ atualizado_em: '2026-11-29', fiis: [{ tk: 'BTLG11', nome: 'Btg Pactual Logística', segmento: 'Logística', preco: 100, vpa: 98, pvp: 1.02, dy12: 0.0972, rend12: 9.72, vacancia: 2.1, liq: 9e6, cotistas: 300000, pl: 4e9, taxa_adm_mes: 0.07 }, { tk: 'HGLG11', nome: 'Cshg Logística', segmento: 'Logística', preco: 160, vpa: 160, pvp: 1, dy12: 0.085, rend12: 13.6, vacancia: 4, liq: 1e7, cotistas: 400000, pl: 6e9 }] }) });
        return fs.existsSync(f) ? r.fulfill({ contentType: 'application/json', body: fs.readFileSync(f, 'utf8') }) : r.fulfill({ status: 404, body: '' }); });
        await p.route('https://olinda.bcb.gov.br/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ value: [{ Indicador: 'IPCA', Data: '2026-11-21', DataReferencia: '2026', Mediana: 4.3 }] }) }));
        await p.route('https://api.bcb.gov.br/**', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(r.request().url().includes('4391') ? [{ data: '01/09/2026', valor: '1.0' }, { data: '01/10/2026', valor: '1.1' }] : [{ data: '01/09/2026', valor: '0.4' }, { data: '01/10/2026', valor: '0.3' }]) }));
        await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
        // PTAX de venda diária (série 1 do Banco Central) para o custo em reais dos ativos dos EUA: US$ 1 = R$ 5,60 em 01/09/2026 (o dólar médio do mês no exemplo é outro)
        await p.route(/api\.bcb\.gov\.br\/dados\/serie\/bcdata\.sgs\.1\/dados\?/, r => { pedidosBC++; return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify([{ data: '31/08/2026', valor: '5.4000' }, { data: '01/09/2026', valor: '5.6000' }, { data: '02/09/2026', valor: '5.7000' }]) }); });
        await p.route('**/pro/config.js*', r => r.fulfill({ contentType: 'application/javascript', body: config ? "window.LX_PRO_CONFIG={supabaseUrl:'https://teste.supabase.co',supabaseKey:'chave-publica-de-teste'};" : "window.LX_PRO_CONFIG={supabaseUrl:'',supabaseKey:''};" }));
        await p.route('https://teste.supabase.co/**', async r => {
            const u = r.request().url(); chamadas.push(u.replace('https://teste.supabase.co', ''));
            if (u.includes('/rpc/lx_registrar_acesso')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(autorizado) });
            if (u.includes('/auth/v1/logout')) return r.fulfill({ status: 204, body: '' });
            if (u.includes('/auth/v1/user')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(user(email || 'x@x.com')) });
            if (u.includes('/rest/v1/pro_config')) return r.fulfill({ contentType: 'application/json', body: r.request().method() === 'GET' ? 'null' : '[]', status: r.request().method() === 'GET' ? 406 : 201 });
            if (u.includes('/rest/v1/pro_carteiras')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'c1', nome: 'Toro ações', instituicao: 'Santander Toro', moeda: 'BRL' }]) });
            if (u.includes('/rest/v1/pro_ativos')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'a1', codigo: 'PETR4', classe: 'acao', moeda: 'BRL' }, { id: 'a2', codigo: 'TESOURO IPCA 2035', classe: 'tesouro', moeda: 'BRL', rf_vencimento: '2035-05-15', rf_indexador: 'ipca', rf_taxa: 6.2, rf_emissor: 'Tesouro Nacional', rf_liquidez: 'diaria' }, { id: 'a3', codigo: 'BTLG11', classe: 'fii', moeda: 'BRL' }, { id: 'a4', codigo: 'AAPL', classe: 'acao_us', moeda: 'USD', pais: 'US' }]) });
            if (u.includes('/rest/v1/pro_trades')) { if (r.request().method() !== 'GET') { trades.push(r.request().method() + ' ' + (r.request().postData() || '')); return r.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
                return r.fulfill({ contentType: 'application/json', body: JSON.stringify(dados ? Array.from({ length: 14 }, (_, i) => ({ id: 't' + i, data: `2026-11-${String(10 + i).padStart(2, '0')}`, hora_entrada: i % 2 ? '09:15:00' : '10:40:00', hora_saida: null, ativo: i % 3 ? 'WIN' : 'WDO', multiplicador: i % 3 ? 0.2 : 10, direcao: i % 2 ? 'compra' : 'venda', contratos: 2, entrada: 128000, saida: i % 3 ? 128000 + (i % 4 === 0 ? -150 : 200) * (i % 2 ? 1 : -1) : 128000 + (i % 2 ? 5 : -5) * (i % 4 === 0 ? -1 : 1), stop: i % 3 ? 128000 - 100 * (i % 2 ? 1 : -1) : 128000 - 4 * (i % 2 ? 1 : -1), alvo: null, custos: 2, estrategia: i % 2 ? 'Âncora' : 'Rompimento', regras_ok: i % 5 !== 0, nota: null })) : []) }); }
            // histórico grande: o banco entrega no máximo 1.000 linhas por resposta (como o Supabase), respeitando offset e limit
            if (muitas && u.includes('/rest/v1/pro_movimentacoes') && r.request().method() === 'GET') { const q = new URL(u).searchParams, de = +(q.get('offset') || 0), n = Math.min(+(q.get('limit') || 1000), 1000);
                const dia = i => new Date(Date.UTC(2023, 0, 2) + i * 864e5).toISOString().slice(0, 10);   // 1 ação de PETR4 a R$ 10 por dia; a resposta vem da mais nova para a mais antiga
                return r.fulfill({ contentType: 'application/json', body: JSON.stringify(Array.from({ length: muitas }, (_, i) => ({ id: 'g' + String(i).padStart(5, '0'), carteira_id: 'c1', ativo_id: 'a1', data: dia(i), tipo: 'compra', quantidade: 1, preco: 10, taxas: 0, valor: null })).reverse().slice(de, de + n)) }); }
            if (u.includes('/rest/v1/pro_movimentacoes')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(dados ? [
                { id: 'm1', carteira_id: 'c1', ativo_id: 'a1', data: '2026-11-03', tipo: 'compra', quantidade: 100, preco: 30, taxas: 0, valor: null },
                { id: 'm2', carteira_id: 'c1', ativo_id: 'a1', data: '2026-11-10', tipo: 'dividendo', quantidade: null, preco: null, valor: 50, taxas: 0 },
                { id: 'm3', carteira_id: 'c1', ativo_id: 'a2', data: '2026-11-05', tipo: 'compra', quantidade: 1, preco: 5000, taxas: 0, valor: null },
                { id: 'm4', carteira_id: 'c1', ativo_id: 'a2', data: '2026-11-25', tipo: 'avaliacao', quantidade: null, preco: null, valor: 5040, taxas: 0 },
                { id: 'm5', carteira_id: 'c1', ativo_id: 'a3', data: '2026-10-01', tipo: 'compra', quantidade: 100, preco: 100, taxas: 0, valor: null },
                { id: 'm6', carteira_id: 'c1', ativo_id: 'a4', data: '2026-09-01', tipo: 'compra', quantidade: 10, preco: 150, taxas: 0, valor: null }] : []) });
            if (u.includes('/functions/v1/cotacoes') && (r.request().postData() || '').includes('diario')) { const syms = JSON.parse(r.request().postData()).simbolos, out = {};
                const nDias = 250 * (JSON.parse(r.request().postData()).anos || 1); syms.forEach((s, j) => { let v = 100 + j * 10, seed = j + 1; const m = {}; for (let i = 0; i < nDias; i++) { seed = (seed * 9301 + 49297) % 233280; v *= 1 + (seed / 233280 - 0.5) * 0.03 + (s === '^BVSP' ? 0.0015 : 0); const d = new Date(Date.UTC(2026, 10, 27) - (nDias - i) * 864e5 * 1.4); m[d.toISOString().slice(0, 10)] = +v.toFixed(2); } const alvoU = { 'PETR4.SA': 36, AAPL: 200, 'BRL=X': 5.5, '^BVSP': 165000 }[s]; if (alvoU) { const ks = Object.keys(m), f = alvoU / m[ks[ks.length - 1]]; ks.forEach(k => { m[k] = +(m[k] * f).toFixed(4); }); } out[s] = m; });
                return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ historico: out }) }); }
            if (u.includes('/functions/v1/cotacoes') && (r.request().postData() || '').includes('historico')) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ historico: { 'PETR4.SA': { '2026-09': 30, '2026-10': 33, '2026-11': 36 }, AAPL: { '2026-09': 150, '2026-10': 160, '2026-11': 200 }, 'BRL=X': { '2026-09': 5.5, '2026-10': 5.5, '2026-11': 5.5 } } }) });
            if (u.includes('/functions/v1/cotacoes')) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ cotacoes: { 'BRL=X': { preco: 5.5, var: -1, quando: Date.now() }, AAPL: { preco: 200, var: 1.2, quando: Date.now() } } }) });
            if (u.includes('/rest/v1/pro_acessos')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ quando: new Date().toISOString(), email, autorizado: true, evento: 'login', navegador: 'teste' }]) });
            return r.fulfill({ contentType: 'application/json', body: '{}' });
        });
        if (email) await ctx.addInitScript(s => { localStorage.setItem('lx-pro-auth', s); }, JSON.stringify(sessao(email)));
        await p.goto(BASE + '/pro/'); await p.waitForTimeout(1500);
        return { p, ctx, chamadas };
    }
    // 1. sem configuração
    { const { p, ctx } = await pagina({ config: false }); (await p.textContent('#gate')).includes('Configuração pendente') ? ok('sem configuração: mostra "configuração pendente"') : erro('sem configuração'); (await p.isVisible('#app')) && erro('terminal visível sem configuração'); await ctx.close(); }
    // 2. sem login
    { const { p, ctx } = await pagina({}); (await p.isVisible('#g-login')) ? ok('sem login: botão "Entrar com Google"') : erro('sem login'); (await p.isVisible('#app')) && erro('terminal visível sem login'); await ctx.close(); }
    // 3. conta não autorizada
    { const { p, ctx, chamadas } = await pagina({ email: 'intruso@gmail.com', autorizado: false });
      const t = await p.textContent('#gate'); t.includes('Acesso negado') && t.includes('intruso@gmail.com') ? ok('conta não autorizada: "Acesso negado" com o e-mail') : erro('não autorizado: ' + t.slice(0, 120));
      (await p.isVisible('#app')) ? erro('terminal visível para intruso') : ok('intruso não vê o terminal');
      chamadas.some(c => c.includes('/auth/v1/logout')) ? ok('intruso é desconectado (logout no Supabase)') : erro('intruso não foi desconectado');
      chamadas.some(c => c.includes('/rest/v1/pro_')) ? erro('página consultou tabela privada para intruso') : ok('nenhuma tabela privada consultada para o intruso');
      await ctx.close(); }
    // 4. dono autorizado (desktop e celular)
    for (const largura of [1440, 390, 360]) {
        const { p, ctx } = await pagina({ email: 'dono@gmail.com', autorizado: true, largura });
        (await p.isVisible('#app')) ? ok(`dono (${largura}px): terminal aberto`) : erro(`dono (${largura}px): terminal não abriu`);
        const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ov > 0 ? erro(`${largura}px vaza ${ov}px`) : ok(`${largura}px sem rolagem lateral`);
        if (largura === 390) { await p.click('[data-tb="mais"]'); await p.waitForTimeout(300);
            const vis = await p.isVisible('#mais-body [data-go="screener"]'); if (vis) { await p.click('#mais-body [data-go="screener"]'); await p.waitForTimeout(1200); }
            vis && (await p.evaluate(() => location.hash)) === '#/screener' ? ok('celular: central "Mais" lista os módulos e tocar navega') : erro('celular: central Mais não navega');
            const aceso = () => p.evaluate(() => [...document.querySelectorAll('#tabbar .on')].map(b => b.textContent.trim()).join('|'));
            await p.click('#tabbar [data-area="daytrade"]'); await p.waitForTimeout(1200); (await p.evaluate(() => location.hash)) === '#/market' && (await p.locator('.abas-cart a').count()) === 11 && (await aceso()) === 'Day Trade' ? ok('celular: Day Trade abre no Mercado, com as 11 abas') : erro('Day Trade: ' + await aceso());
            await p.click('[data-tb="mais"]'); await p.waitForTimeout(300); (await p.locator('#mais-body h3').first().textContent()).includes('Trading') ? ok('celular: Trading é a 1ª seção do Mais') : erro('Mais sem Trading no alto');
            await p.click('#mais-body [data-go="desk"]'); await p.waitForTimeout(1200); (await p.evaluate(() => location.hash)) === '#/desk' && (await p.locator('.abas-cart a').count()) === 8 && (await aceso()) === 'Mais' ? ok('celular: Trading abre pelo Mais, com as 8 abas') : erro('Trading pelo Mais: ' + await aceso()); }
        if (OUT) await p.screenshot({ path: `${OUT}/pro-visao-${largura}.png`, fullPage: largura > 1000 });
        if (largura === 1440) {
            { const tx = await p.textContent('#main'); tx.includes('Meu Dia') && tx.includes('Pregão') && tx.includes('Seu dia') ? ok('Central (tela inicial): Meu Dia, pregão e o seu dia de trader') : erro('central: ' + tx.replace(/\s+/g, ' ').slice(0, 200)); }
            await p.keyboard.press('Control+k'); (await p.isVisible('#search')) ? ok('Ctrl+K abre a busca') : erro('busca');
            await p.fill('#search-q', 'assistente'); const r = await p.textContent('#search-res'); r.includes('Lectnex AI') ? ok('busca acha o Lectnex AI (assistente)') : erro('busca: ' + r);
            await p.keyboard.press('Enter'); await p.waitForTimeout(300); await p.waitForTimeout(1200); (await p.textContent('#main')).includes('Não escreva dados pessoais') ? ok('Lectnex AI abre o assistente (Gemini) com o aviso de privacidade') : erro('Lectnex AI');
            { const topo = await p.evaluate(() => [...document.querySelectorAll('header a, header button')].map(e => e.textContent.trim())), menuTxt = await p.textContent('#side');
              ['Central', 'Patrimônio', 'Day Trade', 'Fit'].every(x => topo.includes(x)) && menuTxt.includes('Ferramentas') && menuTxt.includes('Recolher menu') && !menuTxt.includes('SITE') ? ok('menu do visual Terminal: Central, Patrimônio, Day Trade e Fit no topo; seção atual e Ferramentas na lateral, sem links para o site') : erro('menu: ' + topo.join('|') + ' // ' + menuTxt.replace(/\s+/g, ' ').slice(0, 200)); }
            await p.evaluate(() => document.activeElement && document.activeElement.blur());   // o atalho não vale com o cursor num campo de texto (o assistente abre com o foco na pergunta)
            { let recarregou = 0; p.on('framenavigated', () => recarregou++);
              await p.keyboard.press('p'); await p.waitForTimeout(400); (await p.getAttribute('#app', 'class')).includes('priv') && (await p.getAttribute('#privacy-btn', 'aria-pressed')) === 'true' ? ok('tecla P liga o modo privacidade') : erro('privacidade');
              await p.click('#privacy-btn'); await p.waitForTimeout(400); !(await p.getAttribute('#app', 'class')).includes('priv') && !recarregou && (await p.evaluate(() => document.documentElement.dataset.visual)) === 'terminal' ? ok('botão desliga a privacidade sem recarregar a página; conta nova continua no visual Terminal') : erro('privacidade: recarregou ' + recarregou + ' vez(es) ou saiu do visual Terminal'); }
            await p.goto(BASE + '/pro/#/fontes'); await p.waitForTimeout(800); (await p.textContent('#main')).includes('Fontes de dados') ? ok('página Fontes de dados') : erro('fontes');
            if (OUT) await p.screenshot({ path: `${OUT}/pro-fontes-1440.png` });
            await p.goto(BASE + '/pro/#/seguranca'); await p.waitForTimeout(1200); (await p.textContent('#main')).includes('Últimos acessos') ? ok('página Segurança com o registro de acessos') : erro('segurança');
            if (OUT) await p.screenshot({ path: `${OUT}/pro-seguranca-1440.png` });
        }
        await ctx.close();
    }
    // 4b. patrimônio com dados (PETR4 tem cotação no arquivo do site; Tesouro entra pelo custo)
    { const { p, ctx } = await pagina({ email: 'dono@gmail.com', autorizado: true, dados: true });
      await p.goto(BASE + '/pro/#/patrimonio'); await p.waitForTimeout(1500);
      const t = await p.textContent('#main'); t.includes('Patrimônio · Brasil') && t.includes('R$ 19.137,00') && t.includes('Valor investido') && t.includes('R$ 18.000,00') && !t.includes('R$ 26.250,00') ? ok('patrimônio do bloco Brasil: R$ 19.137,00, valor investido R$ 18.000,00 (a AAPL em dólar fica no bloco EUA, nunca somada)') : erro('patrimônio: ' + t.replace(/\s+/g, ' ').slice(300, 700));
      t.includes('R$ 50,00') ? ok('proventos R$ 50,00') : erro('proventos');
      t.includes('Lançamento automático') && t.includes('R$ 81,00') ? ok('sugestão de rendimento do BTLG11: 100 cotas × 0,81 = R$ 81,00') : erro('sugestão FII: ' + t.slice(0, 400));
      await p.waitForTimeout(1200); const te = await p.textContent('#evo');
      te.includes('Rentabilidade no período') && te.includes('CDI') && te.includes('out/26') && te.includes('+2,94% · +1,84%') ? ok('evolução patrimonial com CDI, IPCA, Ibovespa (+2,94% = 102.000 → 105.000, desde o fim de setembro) e IFIX (+1,84%)') : erro('evolução: ' + te.replace(/\s+/g, ' ').slice(0, 900));
      if (OUT) await p.screenshot({ path: `${OUT}/pro-patrimonio-1440.png`, fullPage: true });
      await p.click('#evo-per [data-per="ano"]'); await p.waitForTimeout(400);
      { const tx = await p.textContent('#evo'); const on = await p.textContent('#evo-per .on'); on.includes('2026') && tx.includes('MESES · DESDE') ? ok('filtro de período troca a janela (' + on.trim() + ')') : erro('filtro de período: ' + on); }
      await p.click('#evo-per [data-per="tudo"]'); await p.waitForTimeout(300);
      await p.goto(BASE + '/pro/#/ativos'); await p.waitForTimeout(800); const ta = await p.textContent('#main'); ta.includes('PETR4') && ta.includes('informado 25/11') ? ok('Meus ativos: PETR4 e Tesouro "informado 25/11"') : erro('meus ativos: ' + ta.slice(0, 300));
      await p.click('a[href*="cod=TESOURO"]'); await p.waitForTimeout(600); (await p.inputValue('#mv-tipo')) === 'avaliacao' && (await p.inputValue('#mv-cod')) === 'TESOURO IPCA 2035' ? ok('"Atualizar valor" abre o formulário já preenchido') : erro('atalho atualizar valor');
      if (OUT) await p.screenshot({ path: `${OUT}/pro-ativos-1440.png` });
      await p.goto(BASE + '/pro/#/internacional'); await p.waitForTimeout(800); const ti = await p.textContent('#main');
      ti.includes('US$ 2.000,00') && ti.includes('R$ 11.000,00') && ti.includes('US$ 500,00') ? ok('Internacional: AAPL US$ 2.000 = R$ 11.000, resultado US$ 500') : erro('internacional: ' + ti.slice(0, 400));
      if (OUT) await p.screenshot({ path: `${OUT}/pro-int-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/renda-fixa'); await p.waitForTimeout(800); const trf = await p.textContent('#main');
      trf.includes('IPCA + 6,20%') && trf.includes('15/05/2035') ? ok('Renda fixa: IPCA + 6,20%, vencimento 15/05/2035') : erro('renda fixa: ' + trf.slice(0, 300));
      await p.click('[data-rf="a2"]'); (await p.isVisible('#rf-ed-a2')) ? ok('editar dados da renda fixa abre o formulário') : erro('editar rf');
      if (OUT) await p.screenshot({ path: `${OUT}/pro-rf-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/dividendos'); await p.waitForTimeout(800); const td = await p.textContent('#main');
      td.includes('Proventos por mês') && td.includes('R$ 50,00') ? ok('Dividendos: gráfico e R$ 50,00 recebidos') : erro('dividendos: ' + td.slice(0, 300));
      if (OUT) await p.screenshot({ path: `${OUT}/pro-div-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/favoritos'); await p.waitForTimeout(800);
      await p.fill('#fv-cod', 'aapl'); await p.fill('#fv-nota', 'comprar abaixo de 180'); await p.click('#fv-form button[type=submit]'); await p.waitForTimeout(900);
      await p.keyboard.press('Control+k'); await p.fill('#search-q', 'petr4'); { const r = await p.textContent('#search-res'); r.includes('Adicionar PETR4 aos favoritos') ? ok('busca oferece "Adicionar PETR4 aos favoritos"') : erro('busca favoritos: ' + r);
        /^\s*Abrir PETR4/.test(r) ? ok('busca: Enter abre a Página da ação') : erro('busca, 1ª linha: ' + r.slice(0, 80)); }
      await p.locator('#search-res button', { hasText: 'Adicionar PETR4' }).click(); await p.waitForTimeout(1200);
      { const tx = await p.textContent('#fv-tab'), nota = await p.inputValue('.fv-nota[data-cod="AAPL"]');
        tx.includes('AAPL') && tx.includes('US$ 200,00') && tx.includes('PETR4') && tx.includes('na carteira') && nota === 'comprar abaixo de 180' ? ok('Favoritos: AAPL US$ 200 com anotação e PETR4 (na carteira)') : erro('favoritos: ' + tx.replace(/\s+/g, ' ').slice(0, 700)); }
      if (OUT) await p.screenshot({ path: `${OUT}/pro-fav-1440.png`, fullPage: true });
      await p.click('[data-fv-del="AAPL"]'); await p.waitForTimeout(300); (await p.textContent('#fv-tab')).includes('AAPL') ? erro('remover favorito') : ok('tirar da lista remove o ativo');
      // Visão geral com dados reais e botões ativos
      await p.goto(BASE + '/pro/#/visao'); await p.waitForTimeout(1500);
      { const tx = await p.textContent('#main'); tx.includes('Posições') && tx.includes('PETR4') && tx.includes('Seu dia de trader') && tx.includes('Próximo evento') && !tx.includes('Fase 2') ? ok('Visão geral "Mesa": posições, dia de trader e agenda reais') : erro('visão: ' + tx.slice(0, 300)); }
      await p.click('[data-vper="1A"]'); await p.waitForTimeout(1200);
      { const tx = await p.textContent('#main'); tx.includes('No período') && tx.includes('R$') && tx.includes('Desempenho em 12 meses') && tx.includes('CDI') && (await p.$('#vs-graf svg')) ? ok('botão de período (1A) funciona; gráfico e desempenho de 12 meses no bloco Brasil') : erro('botões visão: ' + tx.slice(0, 400)); }
      if (OUT) await p.screenshot({ path: `${OUT}/pro-visao-1440.png`, fullPage: true });
      await p.click('[data-vper="5D"]'); await p.waitForTimeout(1500);
      { const tx = await p.textContent('#vs-graf'); (await p.$('#vs-graf svg')) && /\d{2}\/\d{2}/.test(tx) ? ok('período 5D monta o gráfico diário da carteira') : erro('5D: ' + tx.slice(0, 200)); }
      await p.click('[data-vper="1D"]'); await p.waitForTimeout(1200); (await p.$('#vs-graf svg')) ? ok('período 1D funciona') : erro('1D sem gráfico');
      await p.click('[data-vper="Máx."]'); await p.waitForTimeout(800);
      await p.goto(BASE + '/pro/#/diario'); await p.waitForTimeout(1200); await p.goto(BASE + '/pro/#/visao'); await p.waitForTimeout(1500);
      // bloco EUA: o mesmo painel em dólar, sem os ativos do Brasil (os dois blocos nunca são somados)
      await p.click('[data-bloco="US"]'); await p.waitForTimeout(1500);
      { const tx = await p.textContent('#main'); tx.includes('US$') && tx.includes('AAPL') && !tx.includes('PETR4') ? ok('bloco EUA na Visão geral: valores em US$, só a AAPL') : erro('bloco EUA: ' + tx.replace(/\s+/g, ' ').slice(0, 400)); }
      await p.click('[data-bloco="BR"]'); await p.waitForTimeout(1200);
      { const tx = await p.textContent('#main'); tx.includes('PETR4') && !tx.includes('AAPL') ? ok('de volta ao bloco Brasil: PETR4, sem a AAPL') : erro('bloco Brasil: ' + tx.replace(/\s+/g, ' ').slice(0, 400)); }
      // troca de tela rápida (no visual Terminal, padrão desde 20/12/2026, não há estrela de favoritos nem lista de favoritos no menu)
      { await p.goto(BASE + '/pro/#/diario'); await p.waitForTimeout(1200);
        const t0 = Date.now(); await p.goto(BASE + '/pro/#/visao'); await p.waitForSelector('#vs-graf', { timeout: 3000 }); const dt = Date.now() - t0; dt < 1200 ? ok('volta para a Visão geral rápido (' + dt + ' ms)') : erro('troca lenta: ' + dt + ' ms'); }
      // Trader PRO
      await p.goto(BASE + '/pro/#/diario'); await p.waitForTimeout(900);
      { const tx = await p.textContent('#main'); tx.includes('Resultado líquido') && tx.includes('Âncora') && tx.includes('Nova operação') ? ok('Diário: indicadores, operações e formulário') : erro('diário: ' + tx.slice(0, 300)); }
      await p.fill('#td-e', '128000'); await p.fill('#td-s', '128250'); await p.fill('#td-st', '127900'); await p.fill('#td-q', '3'); await p.fill('#td-c', '3');
      { const pv = await p.textContent('#td-prev'); pv.includes('250 pts') && pv.includes('147,00') && pv.includes('2,45R') ? ok('prévia: 250 pts × 0,20 × 3 − 3 = R$ 147,00 = 2,45R') : erro('prévia: ' + pv); }
      await p.click('#td-btn'); await p.waitForTimeout(700);
      trades.some(x => x.startsWith('POST') && x.includes('"entrada":128000') && x.includes('"multiplicador":0.2')) ? ok('gravar operação envia o INSERT') : erro('insert do diário: ' + trades.join(' | '));
      if (OUT) await p.screenshot({ path: `${OUT}/pro-diario-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/estatisticas'); await p.waitForTimeout(900);
      { const tx = await p.textContent('#main'); tx.includes('Profit factor') && tx.includes('Por estratégia') && tx.includes('Seguindo as regras') && !/acerto/i.test(tx) ? ok('Estatísticas: payoff, profit factor, por estratégia, regras (sem taxa de acerto)') : erro('estatísticas: ' + tx.slice(0, 300)); }
      if (OUT) await p.screenshot({ path: `${OUT}/pro-estat-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/risco'); await p.waitForTimeout(800);
      await p.fill('#rk-custo', '0'); await p.fill('#rk-stop', '150'); await p.fill('#rk-rs', '300'); { const o = await p.textContent('#rk-out'); o.includes('10 contrato') ? ok('calculadora: R$ 300 ÷ (150 pts × 0,20) = 10 contratos') : erro('calculadora: ' + o); }
      await p.fill('#rk-custo', '1'); { const o = await p.textContent('#rk-out'); o.includes('9 contrato') && o.includes('5,0 pts') && o.includes('199 pts') ? ok('calculadora com custo: 9 contratos, 5 pts para empatar, 199 pts para 1R líquido') : erro('calculadora com custo: ' + o); }
      await p.fill('#rk-cap', '20000'); await p.fill('#rk-pct', '1'); await p.fill('#rk-dia', '400'); await p.fill('#rk-reg', 'Parar depois de 2 stops'); await p.click('#rk-form button[type=submit]'); await p.waitForTimeout(500);
      { const tx = await p.textContent('#main'); tx.includes('R$ 200,00') && tx.includes('Checklist antes de operar') ? ok('regras salvas: risco R$ 200 por operação e checklist') : erro('regras: ' + tx.slice(0, 300)); }
      await p.goto(BASE + '/pro/#/montecarlo'); await p.waitForTimeout(1200);
      { const tx = await p.textContent('#main'); tx.includes('Fração de Kelly') && tx.includes('14 OPERAÇÕES REAIS') ? ok('Monte Carlo com as 14 operações do diário') : erro('monte carlo: ' + tx.slice(0, 300)); }
      if (OUT) await p.screenshot({ path: `${OUT}/pro-mc-1440.png`, fullPage: true });
      // Sistema: alertas e backups
      await p.goto(BASE + '/pro/#/alertas'); await p.waitForTimeout(1000);
      { const tx = await p.textContent('#main'); tx.includes('provento(s) para lançar') ? ok('Alertas: proventos a lançar') : erro('alertas: ' + tx.slice(0, 300)); }
      await p.fill('#al-cod', 'aapl'); await p.selectOption('#al-cond', 'acima'); await p.fill('#al-preco', '150'); await p.click('#al-form button[type=submit]'); await p.waitForTimeout(1000);
      { const tx = await p.textContent('#main'); tx.includes('AAPL acima de 150,00') && tx.includes('Histórico') ? ok('alerta de preço dispara (AAPL 200 ≥ 150) e entra no histórico') : erro('alerta de preço: ' + tx.slice(0, 400)); }
      { const n = await p.textContent('#bell-n'); Number(n) > 0 && await p.isVisible('#bell-n') ? ok('sino mostra ' + n + ' alerta(s)') : erro('sino sem contador'); }
      if (OUT) await p.screenshot({ path: `${OUT}/pro-alertas-1440.png`, fullPage: true });
      await p.goto(BASE + '/pro/#/backups'); await p.waitForTimeout(700);
      { const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(() => null), p.click('#bk-json')]);
        if (dl) { const fs = require('fs'), cam = await dl.path(), j = JSON.parse(fs.readFileSync(cam, 'utf8')); j.app === 'Lectnex PRO' && j.tabelas.pro_movimentacoes.length === 6 && j.tabelas.pro_trades.length === 14 && j.prefs ? ok('backup .json com 6 movimentações, 14 operações e preferências') : erro('backup: conteúdo ' + Object.keys(j.tabelas || {})); }
        else erro('backup não baixou'); }
      // Research
      for (const [aba, txt] of [['fundamentos', 'Pontos fortes'], ['fundamentos?tk=PETR4&aba=balancos', 'Indicadores × mediana do setor'], ['screener', 'LECTNEX SCORE'], ['rankings', 'Top'], ['comparador', 'Mediana'], ['valuation', 'Sensibilidade do DCF'], ['resultados', 'Últimos resultados'], ['fiis', 'BTLG11'], ['etfs', 'Tracking difference']]) {
          await p.goto(BASE + '/pro/#/' + aba); await p.waitForTimeout(1300);
          const tx = await p.textContent('#main'); tx.includes(txt) && !tx.includes('O que esta aba vai ter') ? ok(`${aba}: "${txt}"`) : erro(`${aba}: ` + tx.slice(0, 200));
          if (OUT) await p.screenshot({ path: `${OUT}/pro-${aba}-1440.png`, fullPage: true });
      }
      await p.goto(BASE + '/pro/#/fundamentos'); await p.waitForTimeout(1000); { const tx = await p.textContent('#main'); tx.includes('Petrobras') && tx.includes('4,15x') ? ok('fundamentos da PETR4 (P/L 4,15x)') : erro('fundamentos PETR4: ' + tx.slice(0, 300)); }
      // Quant e Lectnex AI
      for (const [aba, txt] of [['backtest', 'Retorno anual (CAGR)'], ['quantlab', 'Walk-forward'], ['relatorios', 'Alocação por classe'], ['inteligencia', 'Resumo de agora'], ['documentos', 'DuPont'], ['importacao', 'Planilha CSV']]) {
          await p.goto(BASE + '/pro/#/' + aba); await p.waitForTimeout(1500);
          const tx = await p.textContent('#main'); tx.includes(txt) && !tx.includes('O que esta aba vai ter') ? ok(`${aba}: "${txt}"`) : erro(`${aba}: ` + tx.slice(0, 200));
          if (OUT) await p.screenshot({ path: `${OUT}/pro-${aba}-1440.png`, fullPage: true });
      }
      { const fs = require('fs'), cam = require('os').tmpdir() + '/lx-import.csv'; fs.writeFileSync(cam, 'data;ativo;tipo;quantidade;preco;valor;taxas\n03/11/2026;PETR4;C;100;30,00;;0\n15/11/2026;ITSA4;Compra;50;10,50;;0,5\n20/11/2026;ITSA4;Dividendo;;;12,30;\n21/11/2026;;C;1;1;;\n');
        await p.goto(BASE + '/pro/#/importacao'); await p.waitForTimeout(800); await p.setInputFiles('#im-file', cam); await p.waitForTimeout(600);
        const tx = await p.textContent('#im-prev'); tx.includes('já existe') && tx.includes('falta ativo') && tx.includes('Importar 2 lançamento') && tx.includes('ITSA4') ? ok('importação CSV: 2 prontas, 1 duplicada (PETR4), 1 sem ativo; ITSA4 será cadastrado') : erro('importação: ' + tx.replace(/\s+/g, ' ').slice(0, 400)); }
      // Market Intelligence
      for (const [aba, txt] of [['correlacoes', 'Matriz de correlação'], ['fluxo', 'Força relativa'], ['mapa', 'Quem puxou o Ibovespa'], ['regimes', 'Regime agora'], ['macro', 'Boletim Focus'], ['cenarios', 'Choques de dados'], ['premarket', 'Estudo: S&P forte']]) {
          await p.goto(BASE + '/pro/#/' + aba); await p.waitForTimeout(1300);
          const tx = await p.textContent('#main'); tx.includes(txt) && !tx.includes('O que esta aba vai ter') ? ok(`${aba}: "${txt}"`) : erro(`${aba}: ` + tx.slice(0, 200));
          if (OUT) await p.screenshot({ path: `${OUT}/pro-${aba}-1440.png`, fullPage: true });
      }
      await p.goto(BASE + '/pro/#/movimentacoes'); await p.waitForTimeout(800); (await p.isVisible('#mv-form')) ? ok('formulário de movimentação') : erro('formulário');
      await p.selectOption('#mv-tipo', 'dividendo'); (await p.isVisible('#mv-v')) && !(await p.isVisible('#mv-q')) ? ok('tipo dividendo mostra só o valor') : erro('campos do dividendo');
      if (OUT) await p.screenshot({ path: `${OUT}/pro-mov-1440.png`, fullPage: true });
      { let postAt = null; p.on('request', rq => { if (rq.method() === 'POST' && rq.url().includes('pro_ativos')) postAt = rq.postData(); });
        await p.selectOption('#mv-tipo', 'compra');
        await p.fill('#mv-cod', 'CDB Banco X 110% CDI 2028'); await p.waitForTimeout(900);
        const cl = await p.inputValue('#mv-cl'), idx = await p.inputValue('#mv-rf-idx'), tx = await p.inputValue('#mv-rf-taxa'), vis = await p.isVisible('#mv-rf'), lb = await p.textContent('label.q:nth-of-type(2)').catch(() => '');
        cl === 'cdb' && idx === 'cdi' && tx === '110' && vis ? ok('renda fixa: "CDB … 110% CDI" vira CDB, indexador CDI 110%, com o bloco de dados do título') : erro(`renda fixa: ${cl} ${idx} ${tx} ${vis}`);
        { const fx = await p.evaluate(() => [...document.querySelectorAll('#mv-form label.q')].map(l => (l.hidden ? '[oculto]' : '') + l.firstChild.textContent).join(' | ')); fx.includes('Valor aplicado (R$)') ? ok('CDB pede "Valor aplicado" em vez de quantidade × preço') : erro('rótulo valor aplicado: ' + fx); }
        await p.fill('#mv-rf-venc', '2028-03-10'); await p.fill('#mv-p', '5000'); await p.click('#mv-btn'); await p.waitForTimeout(800);
        postAt && postAt.includes('"classe":"cdb"') && postAt.includes('"rf_indexador":"cdi"') && postAt.includes('"rf_vencimento":"2028-03-10"') ? ok('grava o CDB já com indexador, taxa e vencimento') : erro('post ativo: ' + postAt);
        await p.goto(BASE + '/pro/#/movimentacoes'); await p.waitForTimeout(900);
        await p.fill('#mv-cod', 'Tesouro Prefixado 2029'); await p.waitForTimeout(900);
        (await p.inputValue('#mv-cl')) === 'tesouro' && (await p.inputValue('#mv-rf-idx')) === 'pre' && (await p.inputValue('#mv-rf-venc')) === '2029-01-01' ? ok('Tesouro Prefixado 2029: classe, indexador e vencimento 01/01/2029') : erro('tesouro prefixado');
        await p.goto(BASE + '/pro/#/movimentacoes'); await p.waitForTimeout(900); }
      { let patch = null; p.on('request', rq => { if (rq.method() === 'PATCH' && rq.url().includes('pro_movimentacoes')) patch = { url: rq.url(), body: rq.postData() }; });
        await p.click('[data-edit="m5"]'); await p.waitForTimeout(400);
        const tit = await p.textContent('#mv-tit'), q = await p.inputValue('#mv-q'), d0 = await p.inputValue('#mv-data');
        tit.includes('Editar') && q === '100' && d0 === '2026-10-01' ? ok('editar preenche o formulário com o lançamento') : erro(`editar: ${tit} q=${q} d=${d0}`);
        await p.fill('#mv-data', '2025-03-10'); await p.click('#mv-btn'); await p.waitForTimeout(800);
        patch && patch.url.includes('id=eq.m5') && patch.body.includes('"data":"2025-03-10"') && patch.body.includes('"quantidade":100') ? ok('salvar alteração envia o UPDATE do mesmo lançamento') : erro('update: ' + JSON.stringify(patch));
        (await p.textContent('#mv-tit')).includes('Nova movimentação') ? ok('depois de salvar o formulário volta a "Nova movimentação"') : erro('formulário não voltou'); }
      let apagou = false; p.on('request', rq => { if (rq.method() === 'DELETE' && rq.url().includes('pro_movimentacoes')) apagou = true; });
      await p.click('[data-del="m1"]'); await p.waitForTimeout(200); await p.click('[data-sim]'); await p.waitForTimeout(800);
      apagou ? ok('excluir com confirmação na linha envia o DELETE') : erro('exclusão não enviada');
      await ctx.close(); }
    // 4b. histórico com mais de 1.000 movimentações é lido inteiro, em páginas (antes só as 1.000 mais novas entravam na conta)
    { const { p, ctx, chamadas } = await pagina({ email: 'dono@gmail.com', autorizado: true, muitas: 1200 });
      await p.goto(BASE + '/pro/#/patrimonio'); await p.waitForTimeout(2500);
      const t = await p.textContent('#main'), pg = chamadas.filter(c => c.includes('/rest/v1/pro_movimentacoes') && c.includes('offset='));
      t.includes('R$ 12.000,00') ? ok('1.200 compras de R$ 10: valor investido R$ 12.000,00 (histórico inteiro)') : erro('histórico cortado: ' + (t.match(/Valor investido\s*R\$ [\d.,]+/) || [t.slice(0, 160)])[0]);
      pg.some(c => c.includes('offset=1000')) ? ok('segunda página pedida ao banco (offset 1000)') : erro('sem segunda página: ' + pg.join(' | ').slice(0, 200));
      t.includes('podem estar incompletos') ? erro('aviso de corte sem corte') : ok('sem aviso de corte quando tudo foi lido');
      await ctx.close(); }
    // 4c. favoritos no visual Terminal (computador e celular) e regra do limite de R$ 20 mil em Configurações
    { const { p, ctx } = await pagina({ email: 'dono@gmail.com', autorizado: true, dados: true });
      await p.goto(BASE + '/pro/#/patrimonio'); await p.waitForTimeout(1500);
      (await p.isVisible('#fav-topo')) ? ok('computador: estrela de favoritos na barra do topo') : erro('estrela do topo ausente');
      await p.click('#fav-topo'); await p.waitForTimeout(300);
      (await p.getAttribute('#fav-topo', 'aria-pressed')) === 'true' && (await p.textContent('#side')).includes('Favoritos') ? ok('favoritar: estrela ligada e seção "Favoritos" no menu') : erro('favorito não apareceu no menu');
      await p.goto(BASE + '/pro/#/ir'); await p.waitForTimeout(900);
      (await p.getAttribute('#fav-topo', 'aria-pressed')) === 'false' ? ok('outra tela: estrela desligada') : erro('estrela ligada em tela não favorita');
      await p.keyboard.press('Alt+1'); await p.waitForTimeout(700);
      p.url().endsWith('#/patrimonio') ? ok('Alt+1 abre o primeiro favorito') : erro('Alt+1 não abriu o favorito: ' + p.url());
      await p.click('#side .t-fav [data-go="patrimonio"]').catch(() => erro('item de favorito sem clique')); await p.click('#fav-topo'); await p.waitForTimeout(300);
      (await p.textContent('#side')).includes('Favoritos') ? erro('favorito não saiu do menu') : ok('desfavoritar: a seção some do menu');
      // relatórios: Brasil em reais e EUA em dólar, em blocos separados (antes somava os dois em reais pelo dólar de hoje)
      await p.goto(BASE + '/pro/#/relatorios'); await p.waitForTimeout(1800);
      { const t = await p.textContent('#rp-doc'), nb = await p.locator('#rp-doc [data-rp-bloco]').count();
        nb === 2 ? ok('relatórios: dois blocos (Brasil e EUA)') : erro('relatórios: esperava 2 blocos, achei ' + nb);
        /capital investido US\$ 1\.500,00/.test(t) ? ok('relatórios: EUA pelo custo em dólar (10 × US$ 150 = US$ 1.500,00)') : erro('relatórios: custo dos EUA em dólar ausente: ' + (t.match(/capital investido[^A-Z]{0,40}/g) || []).join(' | '));
        const br = t.split('EUA EM DÓLAR')[0]; /AAPL/.test(br) ? erro('relatórios: AAPL apareceu no bloco Brasil') : ok('relatórios: AAPL fora do bloco Brasil');
        /câmbio atual/.test(t) ? erro('relatórios ainda fala em conversão pelo câmbio atual') : ok('relatórios: sem conversão de dólar para real'); }
      // declaração anual: 10 AAPL a US$ 150 compradas em 01/09/2026 entram pelo dólar PTAX de venda daquele dia (R$ 5,60), não pelo do mês
      await p.goto(BASE + '/pro/#/ir-anual'); await p.waitForTimeout(2500);
      { const t = await p.textContent('#main');
        t.includes('R$ 8.400,00') ? ok('declaração anual: AAPL pelo dólar do dia (10 × US$ 150 × 5,60 = R$ 8.400,00)') : erro('declaração anual sem o dólar do dia: ' + (t.match(/AAPL[^R]*R\$ [\d.,]+/) || ['?'])[0].slice(0, 120));
        /PTAX de venda do Banco Central no dia/.test(t) ? ok('declaração anual diz que usou a PTAX do dia') : erro('declaração anual não diz qual dólar usou: ' + ((t.match(/Ativos dos EUA[^.]*\./) || ['sem frase'])[0]) + ' | pedidos ao BC: ' + pedidosBC); }
      await p.goto(BASE + '/pro/#/config'); await p.waitForTimeout(900);
      (await p.getAttribute('#main button[data-irdt=""]', 'class')).includes('on') ? ok('Configurações: regra do limite começa em "Não decidi"') : erro('estado inicial da regra do limite');
      await p.click('#main button[data-irdt="sim"]'); await p.waitForTimeout(400);
      (await p.getAttribute('#main button[data-irdt="sim"]', 'class')).includes('on') ? ok('Configurações: escolha "Contam" marcada') : erro('escolha "Contam" não marcou');
      await p.evaluate(() => { location.hash = '#/ir'; }); await p.waitForTimeout(1200);   // sem recarregar: o banco simulado não guarda as preferências
      /day trade de ações\s*contam/.test((await p.textContent('#ir-escolha-dt').catch(() => '')) || '') ? ok('IR do mês mostra a regra escolhida ("contam")') : erro('IR do mês não mostra a regra escolhida');
      await ctx.close(); }
    { const { p, ctx } = await pagina({ email: 'dono@gmail.com', autorizado: true, dados: true, largura: 400 });
      await p.goto(BASE + '/pro/#/patrimonio'); await p.waitForTimeout(1500);
      (await p.isVisible('.pg-fav')) && !(await p.isVisible('#fav-topo')) ? ok('celular: estrela no título da página (e não na barra do topo)') : erro('celular: estrela fora do lugar');
      const cx = await p.locator('.pg-fav').boundingBox(); cx && cx.width >= 44 && cx.height >= 44 ? ok('celular: estrela com área de toque de 44 px') : erro('estrela pequena para o dedo: ' + JSON.stringify(cx));
      await p.click('.pg-fav'); await p.waitForTimeout(300); await p.click('[data-tb="mais"]'); await p.waitForTimeout(500);
      (await p.textContent('#mais-body')).includes('Favoritos') ? ok('celular: favoritos no alto da folha "Mais"') : erro('celular: favoritos fora da folha "Mais"');
      const lg = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); lg <= 0 ? ok('celular: sem rolagem lateral') : erro('celular: rolagem lateral de ' + lg + ' px');
      await ctx.close(); }
    // 5. a página não é indexável e o site não guarda /pro no cache
    { const ctx = await br.newContext(), p = await ctx.newPage(); await p.route(/fonts\./, r => r.abort()); await p.goto(BASE + '/pro/');
      (await p.getAttribute('meta[name=robots]', 'content')).includes('noindex') ? ok('meta noindex') : erro('noindex'); await ctx.close(); }
    await br.close();
    console.log(falhas.length ? `\n${falhas.length} FALHA(S)` : '\nTODOS OS TESTES DA PÁGINA PASSARAM');
    process.exit(falhas.length ? 1 : 0);
})();

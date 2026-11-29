/* Lectnex PRO · Private Terminal (Fase 1: fundação).
   Segurança: a página só decide o que MOSTRAR. Quem protege os dados é o banco (Row Level Security em
   supabase/migrations/0001_fundacao.sql): sem e-mail autorizado, nenhuma consulta devolve dado privado.
   Nada aqui é simulado: módulos ainda não construídos aparecem como "em construção", com a fase prevista. */
(function () {
    'use strict';
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (v, d = 2) => v == null || !isFinite(v) ? '—' : Number(v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
    const pct = v => v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v), 2) + '%';
    const cls = v => v > 0 ? 'pos' : v < 0 ? 'neg' : 'muted';
    const BRT = { timeZone: 'America/Sao_Paulo' };
    const dataHora = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleString('pt-BR', { ...BRT, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    const INATIVIDADE_MIN = 30;
    const VAZIO = '<span class="vazio">— — —</span>';
    const ic = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
    const I = {
        terminal: ic('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>'),
        invest: ic('<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>'),
        research: ic('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
        mi: ic('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
        trader: ic('<path d="M7 4v16M17 4v16"/><rect x="4" y="8" width="6" height="7" rx="1"/><rect x="14" y="6" width="6" height="8" rx="1"/>'),
        ai: ic('<path d="M9 3a3 3 0 0 0-3 3v1a3 3 0 0 0-2 5 3 3 0 0 0 2 5v1a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM15 3a3 3 0 0 1 3 3v1a3 3 0 0 1 2 5 3 3 0 0 1-2 5v1a3 3 0 0 1-6 0"/>'),
        sistema: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
        car: '<svg class="car" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
        db: ic('<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/>'),
        up: ic('<path d="m4 16 6-6 4 4 6-7"/><path d="M14 7h6v6"/>'),
        doc: ic('<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>'),
        bars: ic('<path d="M6 20v-6M12 20V9M18 20V4"/>')
    };

    /* ---------- módulos (status honesto: pronto = funciona com dado real nesta fase) ---------- */
    const GRUPOS = [
        { id: 'terminal', nome: 'Terminal', ico: I.terminal, itens: [
            ['visao', 'Visão geral', 1, true], ['alertas', 'Central de alertas', 6], ['favoritos', 'Favoritos', 2], ['busca', 'Busca global', 1, true], ['fases', 'Próximas fases', 1, true]] },
        { id: 'investimentos', nome: 'Investimentos', ico: I.invest, itens: [
            ['patrimonio', 'Patrimônio', 2], ['ativos', 'Meus ativos', 2], ['movimentacoes', 'Movimentações', 2], ['dividendos', 'Dividendos', 2],
            ['renda-fixa', 'Renda fixa', 2], ['internacional', 'Internacional', 2], ['importacao', 'Importação de documentos', 2]] },
        { id: 'research', nome: 'Research', ico: I.research, itens: [
            ['fundamentos', 'Análise fundamentalista', 3], ['fiis', 'Análise de FIIs', 3], ['etfs', 'Análise de ETFs', 3], ['screener', 'Screener', 3],
            ['rankings', 'Rankings', 3], ['comparador', 'Comparador', 3], ['valuation', 'Valuation', 3], ['resultados', 'Resultados corporativos', 3], ['insiders', 'Insiders (CVM)', 3]] },
        { id: 'mi', nome: 'Market Intelligence', ico: I.mi, itens: [
            ['correlacoes', 'Correlações', 4], ['fluxo', 'Fluxo e tendências', 4], ['mapa', 'Mapa de calor', 4], ['regimes', 'Regimes de mercado', 4],
            ['macro', 'Análise macro', 4], ['cenarios', 'Cenários econômicos', 4], ['premarket', 'Pre-Market Intelligence', 4]] },
        { id: 'trader', nome: 'Trader PRO', ico: I.trader, itens: [
            ['diario', 'Diário operacional', 5], ['estatisticas', 'Estatísticas', 5], ['risco', 'Gerenciamento de risco', 5], ['backtest', 'Backtest', 5],
            ['montecarlo', 'Monte Carlo', 5], ['quantlab', 'Quant Lab', 5]] },
        { id: 'ai', nome: 'Lectnex AI', ico: I.ai, itens: [
            ['assistente', 'Assistente financeiro', 6], ['documentos', 'Análise de documentos', 6], ['inteligencia', 'Inteligência de mercado', 6], ['relatorios', 'Relatórios personalizados', 6]] },
        { id: 'sistema', nome: 'Sistema', ico: I.sistema, itens: [
            ['config', 'Configurações', 1, true], ['fontes', 'Fontes de dados', 1, true], ['seguranca', 'Segurança', 1, true], ['backups', 'Backups', 7]] }
    ];
    // o que cada módulo vai ter (do documento do projeto) e o que do site atual será reaproveitado
    const PLANO = {
        alertas: ['Preço, dividend yield, balanços, proventos, vencimentos de renda fixa', 'Mudanças de volatilidade e de correlação, concentração e limites de risco', 'Histórico com horário e condição de cada disparo, sem duplicados'],
        favoritos: ['Listas de ativos acompanhados, com cotação e variação'],
        patrimonio: ['Patrimônio total, capital investido, resultado realizado e não realizado', 'Rentabilidade por TWR e XIRR, separando aportes de retorno', 'Comparação com CDI, IPCA, Ibovespa, IFIX e S&P 500, em BRL ou USD'],
        ativos: ['Ações, FIIs, ETFs, BDRs, Tesouro, CDB, LCI/LCA, previdência, ações e ETFs dos EUA, REITs e caixa', 'Várias carteiras e instituições, consolidadas'],
        movimentacoes: ['Compras, vendas, aportes, resgates, proventos, JCP, desdobramentos, grupamentos, bonificações, taxas e impostos', 'Preço médio com metodologia documentada, histórico de alterações e bloqueio de duplicidade'],
        dividendos: ['Calendário (data com, ex e pagamento), histórico, yield on cost, projeção separada do que foi anunciado'],
        'renda-fixa': ['Títulos, vencimentos, taxas e marcação'], internacional: ['Ativos em dólar, câmbio e exposição por país'],
        importacao: ['Notas de corretagem e extratos (PDF, CSV, XLSX), começando pela Santander Toro', 'Prévia com nota de confiança por campo, detecção de duplicidade, confirmação e desfazer', 'Leitura no próprio navegador/servidor; nada enviado automaticamente a terceiros'],
        fundamentos: ['Indicadores e demonstrações trimestrais e anuais das demonstrações abertas da CVM, com fonte e competência', 'Métricas próprias para bancos, seguradoras e holdings'],
        fiis: ['P/VP, DY, vacância, liquidez, cotistas, rendimentos e taxas, quando houver fonte'], etfs: ['Índice, taxa, composição, tracking difference e tracking error'],
        screener: ['Filtros combináveis e salvos, exportação, LECTNEX SCORE com pesos configuráveis e metodologia aberta'], rankings: ['Ordenação por múltiplos critérios normalizados por setor'],
        comparador: ['Empresas lado a lado, com médias do setor'], valuation: ['Graham, Bazin, DCF, Gordon, múltiplos, reverse DCF e sensibilidade, com fórmulas e premissas à vista'],
        resultados: ['Calendário e resumo dos resultados trimestrais'],
        correlacoes: ['Matriz e correlação móvel de 20, 60 e 120 pregões (Ibovespa, EWZ, S&P, Nasdaq, DXY, dólar, VIX, juros, petróleo, ouro, bitcoin)', 'Só cruza séries do mesmo horário de fechamento'],
        fluxo: ['Força relativa e tendências; reaproveita o fluxo estrangeiro e a captação de fundos já publicados no site'], mapa: ['Reaproveita o Mapa da bolsa e o Termômetro do site'],
        regimes: ['Modelo experimental documentado (risk-on, risk-off, tendência, lateral, volatilidade alta, inconclusivo); reaproveita os Regimes de risco do site'],
        macro: ['Reaproveita Macro & Juros (Copom, Focus, curva DI, "E se…?")'], cenarios: ['Choques e caminhos até WIN, WDO e DI'],
        premarket: ['Reaproveita os sinais da manhã, a agenda e o fechamento do site', 'Estudos históricos com tamanho da amostra, período e limitações; sem sinal de compra ou venda'],
        diario: ['Reaproveita o diário do Futuros B3, agora gravado no banco privado (hoje fica só no navegador)', 'Data, horário, ativo, direção, contratos, entrada, saída, stop, alvo, custos, estratégia, print, regras respeitadas'],
        estatisticas: ['Payoff, profit factor, expectativa, drawdown, resultado por horário, dia e estratégia, em R, líquido de custos'],
        risco: ['Reaproveita a calculadora de risco e o Plano do Dia; regras pessoais com aviso visual ao atingir limites'],
        backtest: ['Só com histórico real e licenciado; para o WIN intradiário falta fonte gratuita de barras de minuto', 'Regras do Âncora e do SMC só a partir do código que você fornecer'],
        montecarlo: ['Reaproveita o Monte Carlo e a curva de Kelly do Futuros B3, ligados ao diário'], quantlab: ['Walk-forward, fora da amostra, sensibilidade e bootstrap, sem look-ahead'],
        assistente: ['Precisa de chave de API paga (só com sua autorização e limite de gasto)', 'Responde com fonte, data e metodologia; você escolhe o que pode ser enviado'],
        documentos: ['Leitura de balanços e relatórios com cálculo determinístico'], inteligencia: ['Resumo de mercado com dados do próprio terminal'], relatorios: ['Relatórios periódicos do patrimônio e do diário'],
        backups: ['Exportação completa dos seus dados e restauração']
    };
    const FERRAMENTAS = [ // ferramentas públicas que já existem, para a busca levar até elas (sem duplicar)
        ['Mercado Hoje', '../index.html'], ['Termômetro da bolsa', '../index.html#termometro'], ['Agenda econômica', '../index.html#ms-agenda'],
        ['Calculadora de risco (Futuros)', '../futuros.html'], ['Diário de trades (Futuros)', '../futuros.html'], ['Monte Carlo e Kelly (Futuros)', '../futuros.html'],
        ['Macro & Juros: Copom, Focus, curva DI', '../macro.html'], ['Regimes de risco', '../macro.html#regimes'], ['Ações B3: mapa, fundos donos, insiders', '../acoes.html'],
        ['Insiders: diretores e controladores', '../insiders/'], ['Simulador de pregão', '../simulador.html'], ['Laboratório e Academia', '../laboratorio.html']
    ];
    // enquanto a versão privada não fica pronta, o item abre a ferramenta que já funciona no site público (nova aba)
    const ATALHOS = {
        risco: '../futuros.html#risco', montecarlo: '../futuros.html#risco', diario: '../futuros.html#diario',
        mapa: '../acoes.html#mapa', fluxo: '../acoes.html#fluxo', macro: '../macro.html', regimes: '../macro.html#regimes',
        cenarios: '../macro.html#educacao', insiders: '../insiders/', premarket: '../index.html'
    };
    const MOD = {}; GRUPOS.forEach(g => g.itens.forEach(([id, nome, fase, ok]) => MOD[id] = { id, nome, fase, ok: !!ok, grupo: g }));

    /* ---------- portão ---------- */
    const gate = html => { $('app').hidden = true; $('gate').hidden = false; $('gate-body').innerHTML = html; };
    const cfg = window.LX_PRO_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseKey) {
        gate('<h1>Configuração pendente</h1><p class="muted">O terminal ainda não está ligado ao banco seguro (Supabase). Assim que o projeto for criado e os dois dados públicos forem colocados em <span class="mono">pro/config.js</span>, o login com Google passa a funcionar.</p><p class="note">Nenhum dado é mostrado sem login e sem autorização no banco.</p>');
        return;
    }
    if (!window.supabase || !window.supabase.createClient) { gate('<div class="alert">Não foi possível carregar a biblioteca de login. Recarregue a página.</div>'); return; }
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'lx-pro-auth' }
    });
    const URL_VOLTA = location.origin + location.pathname;

    function telaLogin(msg) {
        gate(`<h1>Acesso privado</h1><p class="muted">Área exclusiva do proprietário. Entre com a conta Google autorizada.</p>${msg ? `<div class="alert" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
            <button id="g-login" class="btn btn-gold w100"><svg viewBox="0 0 24 24"><path d="M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.1a4.4 4.4 0 0 1-1.9 2.9v2.4h3.1c1.8-1.7 2.7-4.1 2.7-7z"/><path d="M12 21c2.6 0 4.7-.9 6.3-2.3l-3.1-2.4c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-3.9H3.5v2.5A9.5 9.5 0 0 0 12 21z"/></svg>Entrar com Google</button>
            <p class="muted small" style="margin-top:14px">Tentativas de acesso ficam registradas.</p>`);
        $('g-login').onclick = async () => {
            $('g-login').disabled = true;
            const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: URL_VOLTA, queryParams: { prompt: 'select_account' } } });
            if (error) telaLogin('Não foi possível iniciar o login: ' + error.message);
        };
    }

    async function telaMfa(fatores) {
        const f = fatores[0];
        gate(`<h1>Segundo fator</h1><p class="muted">Digite o código de 6 dígitos do seu app autenticador.</p><input id="mfa-code" class="code-in" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="Código de 6 dígitos"><div id="mfa-msg"></div><button id="mfa-ok" class="btn btn-gold w100">Confirmar</button><button id="mfa-sair" class="btn btn-ghost w100" style="margin-top:8px">Sair</button>`);
        $('mfa-code').focus();
        $('mfa-sair').onclick = sair;
        const ok = async () => {
            const code = $('mfa-code').value.replace(/\D/g, '');
            if (code.length !== 6) return;
            const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: f.id, code });
            if (error) { $('mfa-msg').innerHTML = '<div class="alert" style="margin-bottom:10px">Código inválido.</div>'; return; }
            verificar();
        };
        $('mfa-ok').onclick = ok; $('mfa-code').onkeydown = e => { if (e.key === 'Enter') ok(); };
    }

    let SESSAO = null, PREFS = {}, inicio = false;
    async function verificar() {
        const { data: { session } } = await sb.auth.getSession();
        if (!session) return telaLogin();
        SESSAO = session;
        const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') {
            const { data } = await sb.auth.mfa.listFactors();
            return telaMfa((data && data.totp || []).filter(x => x.status === 'verified'));
        }
        const primeira = !sessionStorage.getItem('lx-pro-log');
        const { data: ok, error } = await sb.rpc('lx_registrar_acesso', { p_evento: primeira ? 'login' : 'sessao', p_navegador: navigator.userAgent.slice(0, 300) });
        if (error) return gate(`<div class="alert">O banco recusou a verificação (${esc(error.message)}). Tente de novo em um minuto.</div><button id="r" class="btn btn-ghost w100" style="margin-top:12px">Tentar de novo</button>`), ($('r').onclick = verificar);
        if (ok !== true) {
            const mail = session.user && session.user.email;
            await sb.auth.signOut();
            return gate(`<h1>Acesso negado</h1><p class="muted">A conta <span class="mono">${esc(mail)}</span> não está autorizada a usar este terminal. A tentativa foi registrada.</p><button id="outra" class="btn btn-ghost w100">Entrar com outra conta</button>`), ($('outra').onclick = () => telaLogin());
        }
        try { sessionStorage.setItem('lx-pro-log', '1'); } catch (_) { }
        if (!inicio) iniciar();
    }

    async function sair() {
        try { await sb.rpc('lx_registrar_acesso', { p_evento: 'logout' }); } catch (_) { }
        try { sessionStorage.removeItem('lx-pro-log'); } catch (_) { }
        await sb.auth.signOut();
        telaLogin();
    }

    /* ---------- preferências (no banco; nada financeiro no navegador) ---------- */
    let salvaT;
    async function carregarPrefs() {
        const { data } = await sb.from('pro_config').select('prefs').maybeSingle();
        PREFS = (data && data.prefs) || {};
    }
    function salvarPrefs() {
        clearTimeout(salvaT);
        salvaT = setTimeout(() => sb.from('pro_config').upsert({ user_id: SESSAO.user.id, prefs: PREFS, atualizado_em: new Date().toISOString() }), 600);
    }

    /* ---------- dados públicos do site (os mesmos do Mercado Hoje) ---------- */
    const pub = n => fetch(`../data/${n}.json?t=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    let PUB = {};
    async function carregarPublicos() {
        const [cot, sin, cal, amp, ins, curva, idx] = await Promise.all(['cotacoes', 'sinais', 'calendario', 'amplitude', 'insiders', 'curva', 'dias/indice'].map(pub));
        let dia = null;
        const ult = idx && (idx.dias || []).slice(-1)[0];
        if (ult) dia = await pub('dias/' + (ult.data || ult));
        PUB = { cot, sin, cal, amp, ins, curva, dia };
        frescor();
    }
    function fontes() {
        const P = PUB;
        return [
            ['Cotações (Ibovespa e ações)', 'brapi.dev, atraso ~30 min', P.cot && P.cot.atualizado_em, 60 * 26],
            ['Fechamento do dia (Ibovespa e dólar)', 'Yahoo Finance', P.dia && P.dia.atualizado_em, 60 * 80],
            ['Sinais pré-abertura (S&P, Nasdaq, EWZ, DXY, Brent, VIX)', 'Yahoo Finance', P.sin && P.sin.data ? `${P.sin.data}T${P.sin.hora || '07:30'}:00-03:00` : null, 60 * 80],
            ['Termômetro da bolsa (amplitude)', 'B3 (carteira) + Yahoo', P.amp && P.amp.atualizado_em, 60 * 80],
            ['Curva de juros (DI)', 'site Lectnex', P.curva && P.curva.atualizado_em, 60 * 80],
            ['Calendário econômico', 'Leitura do Dia (fontes oficiais)', P.cal && P.cal.atualizado_em, 60 * 30],
            ['Insiders (diretores e controladores)', 'CVM, dados abertos', P.ins && P.ins.gerado_em, 60 * 24 * 9]
        ].map(([nome, origem, quando, maxMin]) => {
            const idade = quando ? (Date.now() - new Date(quando)) / 6e4 : null;
            return { nome, origem, quando, idade, ok: idade != null && idade <= maxMin };
        });
    }
    function frescor() {
        const f = fontes(), el = $('fresh'); if (!el) return;
        const falta = f.filter(x => x.quando == null).length, velhos = f.filter(x => x.quando && !x.ok).length;
        el.className = 'fresh' + (falta ? ' erro' : velhos ? ' velho' : '');
        el.textContent = falta ? `${falta} fonte(s) sem dado` : velhos ? `${velhos} fonte(s) desatualizada(s)` : 'dados em dia';
        el.title = f.map(x => `${x.nome}: ${x.quando ? dataHora(x.quando) : 'sem dado'}`).join('\n');
    }
    const spark = pts => {
        if (!pts || pts.length < 2) return '';
        const v = pts.map(p => p[1]), lo = Math.min(...v), hi = Math.max(...v), r = hi - lo || 1;
        const d = v.map((y, i) => `${(i / (v.length - 1) * 70).toFixed(1)},${(18 - (y - lo) / r * 16).toFixed(1)}`).join(' ');
        return `<svg class="spark" viewBox="0 0 70 20" style="stroke:${v[v.length - 1] >= v[0] ? 'var(--pos)' : 'var(--neg)'}"><polyline points="${d}" fill="none" stroke-width="1.4"/></svg>`;
    };

    /* ---------- páginas ---------- */
    const paginas = {
        visao() {
            const P = PUB, linhas = [];
            const dia = P.dia;
            if (dia && dia.ibov && dia.ibov.pontos) { const p = dia.ibov.pontos, v = (p[p.length - 1][1] / dia.ibov.anterior - 1) * 100; linhas.push(['Ibovespa', num(p[p.length - 1][1], 0), v, spark(p), `fech. ${esc(dia.data.slice(8, 10))}/${esc(dia.data.slice(5, 7))}`]); }
            if (dia && dia.dolar && dia.dolar.pontos) { const p = dia.dolar.pontos, v = (p[p.length - 1][1] / dia.dolar.anterior - 1) * 100; linhas.push(['Dólar (USD/BRL)', num(p[p.length - 1][1], 4), v, spark(p), `fech. ${esc(dia.data.slice(8, 10))}/${esc(dia.data.slice(5, 7))}`]); }
            const sinTs = P.sin ? `pré ${esc((P.sin.data || '').slice(8, 10))}/${esc((P.sin.data || '').slice(5, 7))} ${esc(P.sin.hora || '')}` : '';
            ((P.sin && P.sin.ativos) || []).filter(a => a.id !== 'brl').forEach(a => linhas.push([a.nome, '', a.var, '', sinTs]));
            const amp = P.amp;
            const evs = ((P.cal && P.cal.eventos) || []).filter(e => e.data >= new Date().toLocaleDateString('sv-SE', BRT) && (e.importancia || 0) >= 2).slice(0, 7);
            const kpi = (ico, lbl, sub) => `<div class="panel kpi"><span class="ico">${ico}</span><div><div class="lbl">${lbl}</div><div class="val pv">${VAZIO}</div><div class="sub">${sub}</div></div></div>`;
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Visão geral</em></h1>
                <div class="seg" title="Disponível na Fase 2, com as movimentações">${['1D', '5D', '1M', '3M', '6M', 'YTD', '1A', 'Máx.'].map(x => `<button disabled class="${x === 'YTD' ? 'on' : ''}">${x}</button>`).join('')}</div>
                <div class="seg" title="Disponível na Fase 2"><button disabled class="on">BRL</button><button disabled>USD</button></div></div>
            <div class="grid kpis">
                ${kpi(I.db, 'Patrimônio total', 'Fase 2 · movimentações')}${kpi(I.up, 'Capital investido', 'Fase 2')}${kpi(I.up, 'Resultado (total)', 'Fase 2')}${kpi(I.doc, 'Dividendos (recebidos)', 'Fase 2')}${kpi(I.bars, 'Rentabilidade (TWR)', 'Fase 2')}
            </div>
            <div class="grid g3" style="margin-top:14px">
                <div class="panel"><h2>Evolução patrimonial <span class="src">FASE 2</span></h2><div class="empty">Aparece quando houver movimentações cadastradas ou importadas. Nenhum número é estimado.</div>
                    <h2 style="margin-top:18px">Alocação por classe · setor · moeda · país <span class="src">FASE 2</span></h2><div class="empty">Calculada das suas posições reais.</div></div>
                <div class="panel"><h2>Mercado hoje <span class="src">DADOS DO SITE</span></h2>
                    <table><thead><tr><th>Índice / ativo</th><th class="r">Último</th><th class="r">Variação</th><th class="r">Intraday</th></tr></thead><tbody>
                    ${linhas.map(([n, u, v, s, quando]) => `<tr><td>${esc(n)}<div class="muted small mono">${quando}</div></td><td class="r num">${u}</td><td class="r num ${cls(v)}">${pct(v)}</td><td class="r">${s}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sem dados públicos agora.</td></tr>'}
                    </tbody></table>
                    ${amp ? `<p class="small muted" style="margin:12px 0 0">Termômetro (${esc(amp.pregao.slice(8, 10))}/${esc(amp.pregao.slice(5, 7))}): <b class="pos">${amp.sobem}</b> sobem · <b class="neg">${amp.caem}</b> caem de ${amp.total} ações do Ibovespa.</p>` : ''}
                    <p class="small muted" style="margin:6px 0 0">Cada linha mostra o horário do próprio dado; futuros dos EUA e EWZ são da pré-abertura, não do mesmo instante do Ibovespa.</p></div>
                <div class="panel"><h2>Próximos eventos <span class="src">AGENDA</span></h2><ul class="list-ev">
                    ${evs.map(e => `<li><span>${esc(e.evento.replace(/\s*\([^)]*\)/g, ''))}<br><span class="muted small mono">${esc(e.data.slice(8, 10))}/${esc(e.data.slice(5, 7))} ${esc(e.hora || '')} · ${esc(e.pais || '')}</span></span><span class="pill ${(e.importancia || 0) >= 3 ? 'forte' : ''}">${(e.importancia || 0) >= 3 ? 'ALTO' : 'MÉDIO'}</span></li>`).join('') || '<li class="muted">Sem eventos no calendário.</li>'}
                    </ul><p class="small muted" style="margin:10px 0 0">Eventos corporativos (balanços, proventos, renda fixa) entram na Fase 2.</p></div>
            </div>
            <div class="grid g2" style="margin-top:14px">
                <div class="panel"><h2>Performance vs. benchmarks <span class="src">FASE 2</span></h2><table><thead><tr><th>Índice</th>${['1M', '3M', '6M', 'YTD', '1A'].map(x => `<th class="r">${x}</th>`).join('')}</tr></thead><tbody>${['Carteira', 'CDI', 'IPCA', 'Ibovespa', 'IFIX', 'S&P 500'].map(n => `<tr><td>${n}</td>${'<td class="r num muted">—</td>'.repeat(5)}</tr>`).join('')}</tbody></table></div>
                <div class="panel"><h2>Principais posições <span class="src">FASE 2</span></h2><div class="empty">Ativo, classe, % da carteira, preço médio, cotação e resultado das suas posições.</div></div>
            </div>`;
        },
        fases() {
            const NOMES = { 2: 'Patrimônio e importador', 3: 'Research', 4: 'Market Intelligence', 5: 'Trader PRO', 6: 'Lectnex AI e alertas', 7: 'Validação e backups' };
            const porFase = {};
            Object.values(MOD).filter(m => !m.ok).forEach(m => (porFase[m.fase] = porFase[m.fase] || []).push(m));
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Próximas fases</em></h1></div>
            <p class="muted" style="margin:-6px 0 16px">O menu mostra só o que já funciona. Itens com <span class="tag">SITE ↗</span> abrem a ferramenta atual do site enquanto a versão privada não fica pronta.</p>
            <div class="grid g2">${Object.keys(porFase).sort().map(f => `<div class="panel build"><h2><span class="fase">FASE ${f}</span>${esc(NOMES[f] || '')}</h2>
                <ul>${porFase[f].map(m => `<li><b>${esc(m.nome)}</b>${ATALHOS[m.id] ? ` · <a href="${ATALHOS[m.id]}" target="_blank" rel="noopener">usar a versão do site ↗</a>` : ''}<div class="muted small">${esc((PLANO[m.id] || []).join(' · '))}</div></li>`).join('')}</ul></div>`).join('')}</div>`;
        },
        busca() { setTimeout(abrirBusca, 50); return `<div class="page-h"><h1>Busca global</h1></div><p class="muted">Atalho em qualquer tela: <kbd>Ctrl</kbd> + <kbd>K</kbd> (ou <kbd>⌘</kbd> + <kbd>K</kbd>).</p>`; },
        fontes() {
            const f = fontes();
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Fontes de dados</em></h1></div>
            <div class="panel"><table><thead><tr><th>Dado</th><th>Origem</th><th class="r">Atualizado</th><th class="r">Situação</th></tr></thead><tbody>
            ${f.map(x => `<tr><td>${esc(x.nome)}</td><td class="muted">${esc(x.origem)}</td><td class="r num">${x.quando ? dataHora(x.quando) : '—'}</td><td class="r">${x.quando == null ? '<span class="neg">sem dado</span>' : x.ok ? '<span class="pos">em dia</span>' : '<span class="gold">atrasado</span>'}</td></tr>`).join('')}
            </tbody></table><p class="small muted" style="margin:12px 0 0">Todos são dados públicos já coletados pelos robôs do site. Fins de semana e feriados aparecem como atrasados, porque não há pregão. Dados privados (carteira, diário) ficam só no banco protegido.</p></div>`;
        },
        config() {
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Configurações</em></h1></div>
            <div class="panel build"><h2>Preferências</h2>
                <p><label><input type="checkbox" id="cf-priv" ${PREFS.privacidade ? 'checked' : ''}> Abrir o terminal com o <b>modo privacidade</b> ligado (valores borrados)</label></p>
                <p><label><input type="checkbox" id="cf-rec" ${PREFS.recolhido ? 'checked' : ''}> Menu lateral recolhido</label></p>
                <p class="small muted">Salvo no banco privado e vale em qualquer aparelho. Encerramento automático da sessão após ${INATIVIDADE_MIN} min sem uso.</p>
                <h2 style="margin-top:18px">Atalhos de teclado</h2>
                <table><tbody><tr><td><kbd>Ctrl</kbd> + <kbd>K</kbd></td><td>Busca global</td></tr><tr><td><kbd>[</kbd></td><td>Recolher/abrir o menu</td></tr><tr><td><kbd>P</kbd></td><td>Modo privacidade</td></tr><tr><td><kbd>G</kbd> depois <kbd>V</kbd> / <kbd>F</kbd> / <kbd>S</kbd></td><td>Visão geral / Fontes / Segurança</td></tr></tbody></table></div>`;
        },
        async seguranca() {
            setTimeout(montarSeguranca, 0);
            const exp = SESSAO && SESSAO.expires_at ? new Date(SESSAO.expires_at * 1000) : null;
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Segurança</em></h1></div>
            <div class="grid g2">
                <div class="panel"><h2>Sessão</h2><table><tbody>
                    <tr><td>Conta</td><td class="r mono">${esc(SESSAO.user.email)}</td></tr>
                    <tr><td>Token de acesso vale até</td><td class="r num">${exp ? dataHora(exp) : '—'} <span class="muted small">(renovado sozinho)</span></td></tr>
                    <tr><td>Saída automática</td><td class="r">após ${INATIVIDADE_MIN} min sem uso</td></tr>
                    <tr><td>Proteção dos dados</td><td class="r">regras no banco (RLS) + lista de e-mails</td></tr></tbody></table>
                    <button id="sg-sair" class="btn btn-ghost" style="margin-top:14px">Sair agora</button></div>
                <div class="panel"><h2>Segundo fator (app autenticador)</h2><div id="sg-mfa" class="muted">Carregando…</div></div>
            </div>
            <div class="panel" style="margin-top:14px"><h2>Últimos acessos <span class="src">REGISTRO NO BANCO</span></h2><div id="sg-log" class="muted">Carregando…</div></div>`;
        }
    };
    async function montarSeguranca() {
        const s = $('sg-sair'); if (s) s.onclick = sair;
        const { data: log, error } = await sb.from('pro_acessos').select('quando,email,autorizado,evento,navegador').order('quando', { ascending: false }).limit(40);
        if ($('sg-log')) $('sg-log').innerHTML = error ? `<div class="alert">${esc(error.message)}</div>` : `<table><thead><tr><th>Quando</th><th>Conta</th><th>Evento</th><th class="r">Resultado</th></tr></thead><tbody>${(log || []).map(r => `<tr><td class="num">${dataHora(r.quando)}</td><td class="mono small">${esc(r.email)}</td><td>${esc(r.evento)}<div class="muted small" title="${esc(r.navegador)}">${esc((r.navegador || '').slice(0, 60))}</div></td><td class="r">${r.autorizado ? '<span class="pos">autorizado</span>' : '<span class="neg">negado</span>'}</td></tr>`).join('')}</tbody></table>`;
        const box = $('sg-mfa'); if (!box) return;
        const { data } = await sb.auth.mfa.listFactors();
        const ativos = (data && data.totp || []).filter(f => f.status === 'verified');
        if (ativos.length) {
            box.innerHTML = `<p class="pos">Ativado. Toda leitura do banco exige a sessão com o código do app.</p><p class="small">Para trocar de celular, desative e ative de novo.</p><button id="mfa-off" class="btn btn-ghost">Desativar</button>`;
            $('mfa-off').onclick = async () => { const { error: e } = await sb.auth.mfa.unenroll({ factorId: ativos[0].id }); if (e) alertar(e.message); else montarSeguranca(); };
            return;
        }
        box.innerHTML = `<p>Recomendado. Com o 2º fator, mesmo quem roubar a sua sessão do Google não lê os dados: o banco passa a exigir o código do app (Google Authenticator, 1Password, Authy…).</p><button id="mfa-on" class="btn btn-gold">Ativar 2º fator</button>`;
        $('mfa-on').onclick = async () => {
            (data && data.totp || []).filter(f => f.status !== 'verified').forEach(f => sb.auth.mfa.unenroll({ factorId: f.id }));
            const { data: en, error: e } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Lectnex PRO ' + new Date().toISOString().slice(0, 10) });
            if (e) return alertar(e.message);
            box.innerHTML = `<p>1. Escaneie no app autenticador:</p><img src="${en.totp.qr_code}" alt="QR code do 2º fator" width="180" height="180" style="background:#fff;padding:8px;border-radius:6px"><p class="small muted">Ou digite a chave: <span class="mono">${esc(en.totp.secret)}</span></p><p>2. Digite o código de 6 dígitos:</p><input id="mfa-c" class="code-in" inputmode="numeric" maxlength="6"><button id="mfa-v" class="btn btn-gold">Confirmar</button>`;
            $('mfa-v').onclick = async () => { const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: en.id, code: $('mfa-c').value.replace(/\D/g, '') }); if (e2) alertar('Código inválido.'); else montarSeguranca(); };
        };
    }
    const alertar = m => { const d = document.createElement('div'); d.className = 'alert'; d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:60'; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 5000); };
    function emConstrucao(m) {
        const plano = PLANO[m.id] || [];
        return `<div class="page-h"><h1>${esc(m.grupo.nome)}<span class="dot">·</span><em>${esc(m.nome)}</em></h1></div>
        <div class="panel build"><p><span class="fase">FASE ${m.fase}</span><b>Em construção.</b> <span class="muted">Este módulo ainda não funciona e não mostra dado nenhum.</span></p>
        ${plano.length ? `<p class="muted" style="margin-top:14px">O que ele vai ter:</p><ul>${plano.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>`;
    }

    /* ---------- navegação ---------- */
    function menu() {
        const atual = rota();
        $('side').innerHTML = GRUPOS.map(g => {
            const itens = g.itens.filter(([id, , , ok]) => ok || ATALHOS[id]);
            if (!itens.length) return '';
            return `<div class="grp ${(PREFS.fechados || []).includes(g.id) ? 'fechado' : ''}" data-g="${g.id}">
            <button class="grp-h" data-grp="${g.id}" title="${esc(g.nome)}">${g.ico}<span>${esc(g.nome)}</span>${I.car}</button>
            <div class="itens">${itens.map(([id, nome, , ok]) => ok
                ? `<button class="item ${id === atual ? 'ativo' : ''}" data-go="${id}"><span>${esc(nome)}</span></button>`
                : `<a class="item" href="${ATALHOS[id]}" target="_blank" rel="noopener" title="Abre a ferramenta atual do site; a versão privada chega na Fase ${MOD[id].fase}"><span>${esc(nome)}</span><span class="tag">SITE ↗</span></a>`).join('')}</div></div>`;
        }).join('');
    }
    const rota = () => (location.hash.replace(/^#\/?/, '') || 'visao').split('?')[0];
    async function render() {
        const id = rota(), m = MOD[id] || MOD.visao;
        const html = paginas[m.id] && m.ok ? await paginas[m.id]() : emConstrucao(m);
        $('main').innerHTML = html;
        if (m.id === 'config') {
            $('cf-priv').onchange = e => { PREFS.privacidade = e.target.checked; aplicar(); salvarPrefs(); };
            $('cf-rec').onchange = e => { PREFS.recolhido = e.target.checked; aplicar(); salvarPrefs(); };
        }
        menu();
        document.title = `${m.nome} · Lectnex PRO`;
        $('app').classList.remove('menu-aberto');
    }
    const ir = id => { if (MOD[id]) { location.hash = '#/' + id; } };
    function aplicar() {
        $('app').classList.toggle('recolhido', !!PREFS.recolhido);
        $('app').classList.toggle('priv', !!PREFS.privacidade);
        $('privacy-btn').setAttribute('aria-pressed', PREFS.privacidade ? 'true' : 'false');
    }

    /* ---------- busca global ---------- */
    let selB = 0, resB = [];
    function abrirBusca() { $('search').hidden = false; $('search-q').value = ''; buscar(''); $('search-q').focus(); }
    const fecharBusca = () => { $('search').hidden = true; };
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    function buscar(q) {
        const n = norm(q.trim());
        const mods = Object.values(MOD).map(m => ({ t: m.nome, sub: m.ok ? m.grupo.nome : ATALHOS[m.id] ? 'versão do site ↗' : `${m.grupo.nome} · Fase ${m.fase}`, go: () => m.ok ? ir(m.id) : ATALHOS[m.id] ? window.open(ATALHOS[m.id], '_blank', 'noopener') : ir('fases'), k: norm(m.nome + ' ' + m.grupo.nome + ' ' + (PLANO[m.id] || []).join(' ')) }));
        const ext = FERRAMENTAS.map(([t, u]) => ({ t, sub: 'site Lectnex ↗', go: () => window.open(u, '_blank', 'noopener'), k: norm(t) }));
        resB = (n ? [...mods, ...ext].filter(x => n.split(/\s+/).every(p => x.k.includes(p))) : mods.filter(x => MOD[Object.keys(MOD).find(k => MOD[k].nome === x.t)].ok).concat(ext.slice(0, 6))).slice(0, 14);
        selB = 0;
        $('search-res').innerHTML = resB.map((x, i) => `<li><button data-i="${i}" class="${i === 0 ? 'sel' : ''}"><span>${esc(x.t)}</span><span class="muted small">${esc(x.sub)}</span></button></li>`).join('') || '<li class="muted small" style="padding:8px">Nada encontrado.</li>';
        $('search-res').querySelectorAll('button').forEach(b => b.onclick = () => { fecharBusca(); resB[+b.dataset.i].go(); });
    }

    /* ---------- início ---------- */
    let ultimoUso = Date.now(), gPend = false;
    async function iniciar() {
        inicio = true;
        await carregarPrefs();
        $('gate').hidden = true; $('app').hidden = false;
        const mail = SESSAO.user.email || '';
        $('user-btn').textContent = mail.slice(0, 1).toUpperCase(); $('user-mail').textContent = mail;
        aplicar();
        await carregarPublicos();
        render();
        window.addEventListener('hashchange', render);
        setInterval(() => carregarPublicos().then(() => { if (['visao', 'fontes'].includes(rota())) render(); }), 5 * 6e4);
        document.addEventListener('click', e => {
            const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); $('user-menu').hidden = true; ir(go.dataset.go); return; }
            const g = e.target.closest('[data-grp]');
            if (g) { if ($('app').classList.contains('recolhido') && innerWidth > 860) { PREFS.recolhido = false; aplicar(); salvarPrefs(); return; } const f = new Set(PREFS.fechados || []); f.has(g.dataset.grp) ? f.delete(g.dataset.grp) : f.add(g.dataset.grp); PREFS.fechados = [...f]; salvarPrefs(); menu(); return; }
            if (!e.target.closest('.user')) $('user-menu').hidden = true;
            if (e.target.id === 'search') fecharBusca();
        });
        $('menu-btn').onclick = () => { if (innerWidth <= 860) $('app').classList.toggle('menu-aberto'); else { PREFS.recolhido = !PREFS.recolhido; aplicar(); salvarPrefs(); } };
        $('privacy-btn').onclick = () => { PREFS.privacidade = !PREFS.privacidade; aplicar(); salvarPrefs(); };
        $('user-btn').onclick = () => { const m = $('user-menu'); m.hidden = !m.hidden; $('user-btn').setAttribute('aria-expanded', String(!m.hidden)); };
        $('logout').onclick = sair;
        $('search-open').onclick = abrirBusca;
        $('search-q').oninput = e => buscar(e.target.value);
        $('search-q').onkeydown = e => {
            const bs = $('search-res').querySelectorAll('button');
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); selB = (selB + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % Math.max(1, bs.length); bs.forEach((b, i) => b.classList.toggle('sel', i === selB)); }
            if (e.key === 'Enter' && resB[selB]) { fecharBusca(); resB[selB].go(); }
        };
        document.addEventListener('keydown', e => {
            ultimoUso = Date.now();
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrirBusca(); return; }
            if (e.key === 'Escape') { fecharBusca(); $('user-menu').hidden = true; return; }
            if (/^(input|textarea|select)$/i.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
            if (gPend) { gPend = false; const alvo = { v: 'visao', f: 'fontes', s: 'seguranca', c: 'config' }[e.key.toLowerCase()]; if (alvo) ir(alvo); return; }
            if (e.key === 'g') { gPend = true; setTimeout(() => gPend = false, 1200); }
            else if (e.key === '[') $('menu-btn').click();
            else if (e.key.toLowerCase() === 'p') $('privacy-btn').click();
        });
        ['pointerdown', 'scroll'].forEach(ev => document.addEventListener(ev, () => { ultimoUso = Date.now(); }, { passive: true }));
        setInterval(() => { if (Date.now() - ultimoUso > INATIVIDADE_MIN * 6e4) { sair().then(() => telaLogin('Sessão encerrada por inatividade.')); ultimoUso = Date.now(); } }, 30000);
    }

    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && inicio) { inicio = false; telaLogin(); } });
    verificar().catch(err => gate(`<div class="alert">Erro ao verificar a sessão: ${esc(err && err.message)}</div>`));
})();

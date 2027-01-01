/* estado vazio ilustrado (ilustrações da série Lectnex, geradas no Gemini; sem imagem, cai no texto puro) */
window.LXVazio = (img, titulo, texto, href, rotulo) => `<div class="vz"><img src="img/vazio-${img}-240.webp" srcset="img/vazio-${img}-240.webp 240w, img/vazio-${img}-480.webp 480w" sizes="160px" width="480" height="480" alt="" loading="lazy" decoding="async" onerror="this.remove()"><div><b>${titulo}</b><p>${texto}</p>${href ? `<a class="btn" href="${href}">${rotulo}</a>` : ''}</div></div>`;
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
    const BRT = { timeZone: 'America/Sao_Paulo' }, PG = window.LXPregao;   // PG: calendário do pregão da B3 (pregao.js)
    const dataHora = s => { if (!s) return '—'; const d = new Date(s); return isNaN(d) ? esc(s) : d.toLocaleString('pt-BR', { ...BRT, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    const INATIVIDADE_MIN = 30;
    const VAZIO = '<span class="vazio">— — —</span>';
    const ic = p => `<svg viewBox="0 0 24 24">${p}</svg>`;
    const V2 = true; // Design System PRO v2.0 (Command Workspace): menu lateral com as 7 seções + navegação contextual
    const I = {
        faisca: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.5 4.9 4.6 9 9.5 9.5-4.9.5-9 4.6-9.5 9.5-.5-4.9-4.6-9-9.5-9.5 4.9-.5 9-4.6 9.5-9.5Z" fill="currentColor"/></svg>',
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

    // ícones no traço do Lucide (desenhados aqui, sem biblioteca externa)
    Object.assign(I, {
        home: ic('<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
        mkt: ic('<path d="M3 3v18h18"/><path d="M7 15v2M11 10v7M15 12v5M19 6v11"/>'),
        desk: ic('<path d="M9 5v4M9 15v4M15 3v5M15 14v3"/><rect x="7" y="9" width="4" height="6" rx="1"/><rect x="13" y="8" width="4" height="6" rx="1"/>'),
        wealth: ic('<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/>'),
        lupa: ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
        lab: ic('<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>'),
        estrela: ic('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>'),
        relogio: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
        brilho: ic('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
        grade: ic('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
        mais: ic('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
        recolher: ic('<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>'),
        ajuda: ic('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>'),
        fit: ic('<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>')
    });
    // Um ícone por módulo (01/01/2027, desenhos aprovados pelo Antenor): menu lateral, favoritos do menu estreito, abas da Patrimônio e "Mais" do celular.
    // Módulo novo em GRUPOS precisa de um desenho aqui (caixa de 24, traço de 1,8): o tests/pro/menu.cjs acusa quando falta.
    const DESENHO = {
        // Central
        central: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
        // Visão Geral
        visao: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
        site: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6 6.5h.01M9 6.5h.01M7 13h10M7 16.5h6"/>',
        // Mercado
        market: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'painel-br': '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m12 7.5 7 4.5-7 4.5L5 12z"/><circle cx="12" cy="12" r="1.8"/>',
        premarket: '<path d="M2 18h20M6 18a6 6 0 0 1 12 0M12 3v5M9.5 5.5 12 3l2.5 2.5M4.5 10.5 6 12M19.5 10.5 18 12"/>',
        regimes: '<path d="M3 17a9 9 0 1 1 18 0"/><path d="m12 17 4.5-5.5M3 17h2M19 17h2M12 8v2"/><circle cx="12" cy="17" r="1"/>',
        mapa: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M13 3v18M3 13h10M13 9h8M17 9v12"/>',
        correlacoes: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
        fluxo: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
        macro: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M9 18l6-5M9 13.5h.01M15 17.5h.01"/>',
        cenarios: '<path d="M3 12h6M9 12c4 0 4-7 9-7h3M9 12h12M9 12c4 0 4 7 9 7h3"/>',
        inteligencia: '<path d="M10 4c.5 4.3 2.7 6.5 7 7-4.3.5-6.5 2.7-7 7-.5-4.3-2.7-6.5-7-7 4.3-.5 6.5-2.7 7-7z"/><path d="M19 3v4M17 5h4M19 17v4M17 19h4"/>',
        pregoes: '<path d="M4 4h13v16H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v9a2 2 0 0 1-2 2M7.5 8h6M7.5 12h6M7.5 16h4"/>',
        // Trading
        desk: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M7 12l3-3 2.5 2 4-4"/>',
        lectnex: '<path d="M4 20v-5M9.3 20v-8M14.7 20V8M20 20V4" stroke-width="3"/>',
        diario: '<path d="M12 20h8M16 4l4 4L8 20H4v-4z"/><path d="m13.5 6.5 4 4"/>',
        estatisticas: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.5c0 3 1.2 4.5 3.8 5M17 6h3.5c0 3-1.2 4.5-3.8 5M12 14v4M8 20.5h8"/>',
        risco: '<path d="M12 3l8 3v6c0 4.5-3.3 7.7-8 9-4.7-1.3-8-4.5-8-9V6z"/><path d="M12 8v5M12 16v.01"/>',
        sinais: '<circle cx="12" cy="12" r="2"/><path d="M8 16a5.7 5.7 0 0 1 0-8M16 8a5.7 5.7 0 0 1 0 8M5 19A9.9 9.9 0 0 1 5 5M19 5a9.9 9.9 0 0 1 0 14"/>',
        indicadores: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
        montecarlo: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.6"/>',
        // Carteira
        patrimonio: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/>',
        consolidacao: '<path d="M12 3v9l7 4"/><circle cx="12" cy="12" r="9"/>',
        ativos: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M9 4v16"/>',
        rentabilidade: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
        analise: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
        metas: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
        ativo: '<path d="M12.5 3H20a1 1 0 0 1 1 1v7.5L12 20.5a1.5 1.5 0 0 1-2 0L3.5 14a1.5 1.5 0 0 1 0-2z"/><circle cx="16.5" cy="7.5" r="1.2"/>',
        movimentacoes: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
        dividendos: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6M12 6v2M12 16v2"/>',
        ir: '<path d="M7 3h10l4 4v14H7z"/><path d="M11 12h6M11 16h6"/>',
        'ir-anual': '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
        'renda-fixa': '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
        internacional: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
        relatorios: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 17v-2M12 17v-5M15 17v-3"/>',
        // Análises
        fundamentos: '<path d="M4 21V4a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v17M15 10h4a1 1 0 0 1 1 1v10M2 21h20M8 7h3M8 11h3M8 15h3"/>',
        fiis: '<path d="M3 21h18M5 21V10l7-6 7 6v11M9.5 21v-5h5v5M12 10.5v.01"/>',
        etfs: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5" transform="translate(0 -1)"/>',
        screener: '<path d="M3 4h18l-7 9v6l-4 2v-8z"/>',
        comparador: '<path d="M12 4v16M8 20h8M5 7h14M5 7l-3 7h6zM19 7l-3 7h6zM2 14a3 3 0 0 0 6 0M16 14a3 3 0 0 0 6 0"/>',
        rankings: '<path d="M3 21v-7h6v7M9 21V6h6v15M15 21V11h6v10M2 21h20M12 9.5v.01"/>',
        valuation: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16.5h.01M12 16.5h.01M15.5 16.5h.01"/>',
        resultados: '<path d="M3 10v4h3l9 5V5L6 10zM18.5 9a4 4 0 0 1 0 6M7 14.5 8.5 20h3l-1.2-4"/>',
        favoritos: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
        // Laboratório
        assistente: '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"/><path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" stroke-width="2.4"/>',
        backtest: '<path d="M3.5 9A9 9 0 1 1 3 12M3 4v5h5M12 7.5V12l3 2"/>',
        quantlab: '<path d="M18 5H6l6.5 7L6 19h12"/>',
        documentos: '<path d="M3 6a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>',
        importacao: '<path d="M12 3v11M7.5 10l4.5 4.5 4.5-4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
        alertas: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
        // Sistema
        config: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
        fontes: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
        seguranca: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11M12 15v2.5"/>',
        backups: '<rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/>',
        busca: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
    };
    const icA = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const icMod = id => icA(DESENHO[id] || '<circle cx="12" cy="12" r="3"/>');
    const NOME_MENU = { consolidacao: 'Consolidação', movimentacoes: 'Movimentações' };   // no menu lateral, com o ícone, o nome inteiro não cabe
    // favoritos do menu estreito (64 px): só o ícone, com o nome ao passar o mouse. São os nove que têm atalho, Alt+1 a Alt+9
    const favTip = (id, i) => esc(MOD[id].nome) + (i < 9 ? ' (Alt+' + (i + 1) + ')' : '');
    const favEstreito = (fav, atual) => fav.length ? `<div class="fav-est">${fav.slice(0, 9).map((id, i) => `<button class="cat solo ${id === atual ? 'ativo' : ''}" data-go="${id}" data-tip="${favTip(id, i)}" aria-label="${esc(MOD[id].nome)}"${id === atual ? ' aria-current="page"' : ''}>${icMod(id)}<span>${esc(MOD[id].nome)}</span></button>`).join('')}</div>` : '';
    // Lectnex Fit: app de treino separado (/pro/fit/), com o mesmo acesso privado; não carrega dados de mercado
    const FIT_LINK = c => `<a class="${c}" href="fit/" data-tip="Lectnex Fit" aria-label="Lectnex Fit" style="text-decoration:none">${I.fit}<span>Lectnex Fit</span></a>`;
    // Lectnex Business (/pro/business/): em construção, por enquanto só o dono vê a entrada, ao lado do Fit (barra de cima e menu lateral no computador, "Mais" no celular)
    const BIZ_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/></svg>';

    /* ---------- módulos (status honesto: pronto = funciona com dado real nesta fase) ----------
       Arquitetura 3.0: seções (Workspace, Research Center, Intelligence Lab, System) → categorias → páginas.
       Os ids das páginas antigas não mudam: links e favoritos salvos continuam funcionando. */
    const SECOES = { ws: 'Área de trabalho', rc: 'Análises', il: 'Laboratório', sy: 'Sistema' };
    const GRUPOS = [
        { id: 'central', secao: 'ws', nome: 'Central', ico: I.grade, sub: 'Meu Dia · pregão, compromissos e treino', itens: [['central', 'Central', 1, true]] },
        { id: 'inicio', secao: 'ws', nome: 'Visão Geral', ico: I.home, sub: 'Resumo financeiro · operacional · mercado', itens: [
            ['visao', 'Visão geral', 1, true], ['site', 'Nota do site', 1]] },
        { id: 'mi', secao: 'ws', nome: 'Mercado', ico: I.mkt, sub: 'Visão integrada dos mercados · Fluxos · Regime · Oportunidades', itens: [
            ['market', 'Visão do mercado', 4], ['painel-br', 'Painel do Brasil', 4], ['premarket', 'Pré-mercado', 4], ['regimes', 'Regime de mercado', 4], ['mapa', 'Mapa da bolsa', 4],
            ['correlacoes', 'Matriz de correlação', 4], ['fluxo', 'Movimentos do dia', 4], ['macro', 'Agenda e juros', 4], ['cenarios', 'Cenários econômicos', 4], ['inteligencia', 'Lectnex AI · leitura', 6], ['pregoes', 'Diário do mercado', 6]] },
        { id: 'trader', secao: 'ws', nome: 'Trading', ico: I.desk, sub: 'Execução · Performance · Risco · Disciplina', itens: [
            ['desk', 'Visão operacional', 5], ['lectnex', 'Painel LECTNEX', 5], ['diario', 'Diário', 5], ['estatisticas', 'Performance', 5], ['risco', 'Gestão de risco', 5], ['sinais', 'Indicador LECTNEX', 5], ['indicadores', 'Meus Indicadores', 5, true], ['montecarlo', 'Monte Carlo', 5]] },
        { id: 'investimentos', secao: 'ws', nome: 'Carteira', ico: I.wealth, sub: 'Patrimônio · Alocação · Rentabilidade · Proventos', itens: [
            ['patrimonio', 'Patrimônio', 2, true], ['consolidacao', 'Consolidação do patrimônio', 2, true], ['ativos', 'Investimentos', 2, true], ['rentabilidade', 'Rentabilidade', 2, true], ['analise', 'Análise da carteira', 2, true], ['metas', 'Metas', 2, true], ['ativo', 'Ficha do ativo', 2, true], ['movimentacoes', 'Aportes e movimentações', 2, true], ['dividendos', 'Dividendos', 2, true], ['ir', 'IR do mês', 2, true], ['ir-anual', 'Declaração anual', 2, true],
            ['renda-fixa', 'Renda fixa', 2, true], ['internacional', 'Exposição cambial', 2, true], ['relatorios', 'Relatórios', 6]] },
        { id: 'research', secao: 'rc', nome: 'Análises', ico: I.lupa, sub: 'Explorador · Página da ação · Filtro · Comparador', itens: [
            ['fundamentos', 'Página da ação', 3], ['fiis', 'Fundos imobiliários', 3], ['etfs', 'ETFs', 3], ['screener', 'Filtro de ações', 3], ['comparador', 'Comparador', 3],
            ['rankings', 'Rankings', 3], ['valuation', 'Valuation', 3], ['resultados', 'Resultados corporativos', 3], ['favoritos', 'Watchlists', 2, true]] },
        { id: 'ai', secao: 'il', nome: 'Laboratório', ico: I.lab, sub: 'Lectnex AI · Backtests · Estudos · Alertas', itens: [
            ['assistente', 'Lectnex AI', 6], ['backtest', 'Backtests', 5], ['quantlab', 'Análise quantitativa', 5], ['documentos', 'Documentos', 6], ['importacao', 'Importação', 2], ['alertas', 'Central de alertas', 6]] },
        { id: 'sistema', secao: 'sy', nome: 'Sistema', ico: I.sistema, sub: 'Configurações · Fontes · Segurança · Backup', itens: [
            ['config', 'Configurações', 1, true], ['fontes', 'Fontes de dados', 1, true], ['seguranca', 'Segurança', 1, true], ['backups', 'Backup e exportação', 7], ['busca', 'Busca global', 1, true]] }
    ];
    // o que cada módulo vai ter (do documento do projeto) e o que do site atual será reaproveitado
    const PLANO = {
        lectnex: ['Painel LECTNEX 3.6 ao vivo, níveis da Âncora, 4H, viés, saúde do setup, entradas para confirmar, diário automático'],
        sinais: ['LECTNEX PRO 3.6, webhook do TradingView, alertas SMC A+ A++, Âncora 4H, Barra Elefante, dia encerrado, histórico de sinais, recusas, aviso no celular'],
        market: ['Cards com sparklines, Monitor Intermercados, Regime de mercado, Lectnex Market Score, Heatmap Brasil, Matriz de correlação, Agenda Macro e leitura de mercado'],
        'painel-br': ['Bolsa, juros, inflação, dólar e Focus numa tela só: lista de ações com gráfico em cada linha e gráfico grande da ação escolhida, com fonte e data em cada número'],
        desk: ['Resultado do dia e do mês, taxa de acerto, profit factor, drawdown, curva de capital, status operacional, Trading Score, calendário de resultados, performance por estratégia e por horário, trades recentes'],
        alertas: ['Preço, dividend yield, balanços, proventos, vencimentos de renda fixa', 'Mudanças de volatilidade e de correlação, concentração e limites de risco', 'Histórico com horário e condição de cada disparo, sem duplicados'],
        favoritos: ['Listas de ativos acompanhados, com cotação e variação'],
        patrimonio: ['Patrimônio total, capital investido, resultado realizado e não realizado', 'Rentabilidade por TWR e XIRR, separando aportes de retorno', 'Comparação com CDI, IPCA, Ibovespa, IFIX e S&P 500, em BRL ou USD'],
        ativos: ['Ações, FIIs, ETFs, BDRs, Tesouro, CDB, LCI/LCA, previdência, ações e ETFs dos EUA, REITs e caixa', 'Várias carteiras e instituições, consolidadas'],
        movimentacoes: ['Compras, vendas, aportes, resgates, proventos, JCP, desdobramentos, grupamentos, bonificações, taxas e impostos', 'Preço médio com metodologia documentada, histórico de alterações e bloqueio de duplicidade'],
        dividendos: ['Calendário (data com, ex e pagamento), histórico, yield on cost, projeção separada do que foi anunciado'],
        'renda-fixa': ['Títulos, vencimentos, taxas e marcação'], internacional: ['Ativos em dólar, câmbio e exposição por país'],
        importacao: ['Notas de corretagem e extratos (PDF, CSV, XLSX), começando pela Santander Toro', 'Prévia com nota de confiança por campo, detecção de duplicidade, confirmação e desfazer', 'Leitura no próprio navegador/servidor; nada enviado automaticamente a terceiros'],
        fundamentos: ['Análise fundamentalista: gráfico de velas, médias, preço justo, comparar, dividendos, manchetes, diretores e a sua posição na mesma ação', 'Indicadores e demonstrações trimestrais e anuais das demonstrações abertas da CVM, com fonte e competência', 'Métricas próprias para bancos, seguradoras e holdings'],
        fiis: ['P/VP, DY, vacância, liquidez, cotistas, rendimentos e taxas, quando houver fonte'], etfs: ['Índice, taxa, composição, tracking difference e tracking error'],
        screener: ['Screener: filtros prontos (dividendos, preço baixo para o lucro, pouca dívida, perto da máxima), regras, filtros guardados, tabela, gráficos, mapa e comparação', 'LECTNEX SCORE com pesos configuráveis e planilha'], rankings: ['Ordenação por múltiplos critérios normalizados por setor'],
        comparador: ['Empresas lado a lado, com médias do setor'], valuation: ['Graham, Bazin, DCF, Gordon, múltiplos, reverse DCF e sensibilidade, com fórmulas e premissas à vista'],
        resultados: ['Calendário e resumo dos resultados trimestrais'],
        correlacoes: ['Matriz e correlação móvel de 20, 60 e 120 pregões (Ibovespa, EWZ, S&P, Nasdaq, DXY, dólar, VIX, juros, petróleo, ouro, bitcoin)', 'Só cruza séries do mesmo horário de fechamento'],
        fluxo: ['Maiores altas e baixas, volume fora do normal, máximas e mínimas do ano, IFR, dividendos a pagar, balanços entregues', 'Fluxos e tendências: força relativa, captação dos fundos, insiders (diretores e controladores)'], mapa: ['Mapa de calor da bolsa (heatmap Brasil) por setor e período, quem puxou o Ibovespa, força do pregão e amplitude (quantas ações sobem e caem)'],
        regimes: ['Modelo experimental documentado (risk-on, risk-off, tendência, lateral, volatilidade alta, inconclusivo)'],
        macro: ['Agenda econômica da semana: o que saiu, esperado e anterior, vencimento do WIN e do WDO, feriados da B3 e como o Ibovespa reagiu', 'Análise macro: Copom, Focus, curva DI e cenários de transmissão até WIN, WDO e DI'], cenarios: ['Choques e caminhos até WIN, WDO e DI'],
        premarket: ['Fechamento anterior, Ásia, Europa, futuros dos EUA, EWZ, commodities, dólar, juros e agenda', 'Estudos históricos com tamanho da amostra, período e limitações; sem sinal de compra ou venda'],
        diario: ['Diário das operações gravado no banco privado', 'Data, horário, ativo, direção, contratos, entrada, saída, stop, alvo, custos, estratégia, print, regras respeitadas'],
        estatisticas: ['Payoff, profit factor, expectativa, drawdown, resultado por horário, dia e estratégia, em R, líquido de custos'],
        risco: ['Risco por operação, contratos, limites diário e semanal, risco de ruína; regras pessoais com aviso visual ao atingir limites'],
        backtest: ['Só com histórico real e licenciado; para o WIN intradiário falta fonte gratuita de barras de minuto', 'Regras do Âncora e do SMC só a partir do código que você fornecer'],
        montecarlo: ['Monte Carlo e curva de Kelly ligados ao seu diário'], quantlab: ['Walk-forward, fora da amostra, sensibilidade e bootstrap, sem look-ahead'],
        documentos: ['Leitura de balanços e relatórios com cálculo determinístico'], inteligencia: ['Resumo de mercado com dados do próprio terminal'], relatorios: ['Relatórios periódicos do patrimônio e do diário'],
        backups: ['Exportação completa dos seus dados e restauração'],
        site: ['Nota do Antenor e frase da Abertura das 8h45, escritas aqui e mostradas no site (só o que estiver publicado)']
    };
    const FERRAMENTAS = [];
    const ATALHOS = {};  // sem links para o site público: tudo acontece dentro do terminal
    const MOD = {}; GRUPOS.forEach(g => g.itens.forEach(([id, nome, fase, ok]) => MOD[id] = { id, nome, fase, ok: !!ok, grupo: g }));
    // módulos em arquivos separados (pro/mod-*.js, carregados antes deste): cada um registra {id, html(ctx), ligar(ctx)}
    const EXT = {}; (window.LXPRO_MODS || []).forEach(x => { if (x && MOD[x.id]) { EXT[x.id] = x; MOD[x.id].ok = true; } });

    /* ---------- portão ---------- */
    const gate = html => { $('app').hidden = true; $('gate').hidden = false; $('gate-body').innerHTML = html; };
    const cfg = window.LX_PRO_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseKey) {
        gate('<h1>Configuração pendente</h1><p class="muted">O terminal ainda não está ligado ao banco seguro (Supabase). Assim que o projeto for criado e os dois dados públicos forem colocados em <span class="mono">pro/config.js</span>, o login com Google passa a funcionar.</p><p class="note">Nenhum dado é mostrado sem login e sem autorização no banco.</p>');
        return;
    }
    if (!window.supabase || !window.supabase.createClient) { gate('<div class="alert">Não foi possível carregar a biblioteca de login. Recarregue a página.</div>'); return; }
    /* Prazo das consultas: com sinal fraco a conexão pode ficar pendurada por minutos sem dar erro. Passou do prazo, conta como falta de rede
       e o terminal tenta de novo. Só leituras têm prazo: gravação nunca é cortada no meio. */
    const comPrazo = (u, o, ms) => { if (!ms || (o && o.signal)) return fetch(u, o); const c = new AbortController(); setTimeout(() => c.abort(), ms); return fetch(u, Object.assign({}, o, { signal: c.signal })); };
    const prazoDe = (u, o) => /\/rpc\/(lx_registrar_acesso|lx_papel)/.test(u) ? 20000 : /\/functions\/v1\/cotacoes/.test(u) ? 30000 : /\/rest\/v1\//.test(u) && String(o && o.method || 'GET').toUpperCase() === 'GET' ? 45000 : 0;
    const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'lx-pro-auth' },
        global: { fetch: (u, o) => comPrazo(u, o, prazoDe(String(u && u.url || u), o)) }
    });
    const URL_VOLTA = location.origin + location.pathname;

    function telaLogin(msg) {
        gate(`<h1>Acesso privado</h1><p class="muted">Área privada. Entre com a sua conta Google autorizada.</p>${msg ? `<div class="alert" style="margin-bottom:14px">${esc(msg)}</div>` : ''}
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

    /* ---------- abrir com sinal fraco ----------
       O terminal (menus e tela) abre na hora do próprio aparelho; os números só entram quando chegam da rede.
       Nenhuma cotação, saldo ou lançamento fica guardado: enquanto não chega, a tela mostra só o esqueleto e diz por quê.
       No aparelho ficam apenas escolhas de aparência (tema, menu recolhido, privacidade) e o papel da conta, em 'lx-pro-ui'.
       Com os números já na tela, se a rede cair ou o app voltar do segundo plano, o aviso diz de que horas eles são. */
    const UI = 'lx-pro-ui';
    let casca = false, DADOS = false, PREFS_OK = false, privCasca = null;
    let REDE = 'ok', redeT, ultOk = 0, tentT, tentN = 0, verificando = false;
    // falta de rede (e não uma recusa do banco): mensagens dos três navegadores e o prazo de comPrazo()
    const ehRede = e => !!e && (e.name === 'AuthRetryableFetchError' || e.name === 'FunctionsFetchError' || e.name === 'AbortError' || (!(typeof e.code === 'string' && e.code) && /failed to fetch|load failed|networkerror|network connection|abort|offline/i.test(e.message || '')));
    const horaBR = t => new Date(t).toLocaleTimeString('pt-BR', { ...BRT, hour: '2-digit', minute: '2-digit' });
    const quandoOk = () => { const h = d => new Date(d).toLocaleDateString('sv-SE', BRT); return h(ultOk) === h(Date.now()) ? horaBR(ultOk) : dataHora(ultOk); };
    const AVISO_REDE = {
        conectando: () => ['', 'Conectando…', 'Seus números aparecem assim que chegarem.'],
        fraco: () => ['', 'Sinal fraco.', 'Ainda buscando seus dados. Nenhum número antigo é mostrado enquanto isso.'],
        sem: () => ['ruim', 'Sem conexão.', 'O terminal abriu do aparelho, sem números. Eles entram sozinhos quando o sinal voltar.'],
        parado: () => ['ruim', `Sem atualizar desde ${quandoOk()}.`, 'Os números abaixo são desse horário, não de agora.'],
        atualizando: () => ['', 'Atualizando…', `Os números abaixo são de ${quandoOk()}.`],
        parcial: () => { const q = PUB.cot && PUB.cot.atualizado_em; return ['ruim', 'Parte dos dados não chegou.', `O que faltar aparece como "—".${q ? ` Preço de ação sem cotação ao vivo é o do arquivo do site, de ${dataHora(q)}.` : ''} Vou tentar de novo sozinho.`]; }
    };
    const GIRA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.4-5.7M20 4v5h-5"/></svg>';
    // "Tentar agora" do aviso da página e toque no selo do topo: a mesma tentativa. O ícone gira um instante mesmo quando a resposta é imediata.
    function tentarAgora() {
        const pil = $('conexao'); if (pil) { pil.classList.add('gira'); setTimeout(() => pil.classList.remove('gira'), 800); }
        tentN = 0; DADOS ? renovar() : (rede('conectando', 0), verificar());
    }
    function pintarRede() {
        const main = $('main'); if (!main) return;
        const v = main.querySelector('#rede'); if (v) v.remove();
        const pil = $('conexao'), velho = DADOS && (REDE === 'parado' || REDE === 'atualizando');
        // o selo é um botão: um toque faz o mesmo que "Tentar agora" (o aviso da página some quando a tela rola; o selo fica sempre à mão)
        if (pil) {
            pil.hidden = !(velho || REDE === 'sem' || !navigator.onLine); pil.innerHTML = GIRA + (velho ? `<span class="so-desk">dados das&nbsp;</span>${horaBR(ultOk)}` : 'offline');
            pil.title = velho ? 'Horário dos números na tela. Toque para atualizar agora' : 'Sem internet: toque para tentar de novo';
            pil.setAttribute('aria-label', velho ? `Dados das ${horaBR(ultOk)}: atualizar agora` : 'Offline: tentar de novo');
            pil.setAttribute('aria-busy', REDE === 'atualizando' || REDE === 'conectando' ? 'true' : 'false'); pil.onclick = tentarAgora;
            document.documentElement.classList.toggle('rede-aviso', !pil.hidden);
        }
        if (REDE === 'ok') return;
        const [c, t, x] = AVISO_REDE[REDE](), d = document.createElement('div');
        d.id = 'rede'; d.className = 'rede ' + c; d.setAttribute('role', 'status');
        d.innerHTML = `<i aria-hidden="true"></i><p><b>${esc(t)}</b> ${esc(x)}</p>${c ? '<button type="button">Tentar agora</button>' : ''}`;
        const b = d.querySelector('button'); if (b) b.onclick = tentarAgora;
        main.insertBefore(d, main.firstChild);
    }
    // espera: só mostra o aviso se o estado durar (com sinal bom ele nem aparece)
    function rede(st, espera) {
        clearTimeout(redeT);
        if (espera) { redeT = setTimeout(() => rede(st), espera); return; }
        const mudou = REDE !== st; REDE = st; if (mudou || !$('rede')) pintarRede();
        if (st === 'conectando') redeT = setTimeout(() => { if (!DADOS) rede('fraco'); }, 5000);
    }
    // tentativas com intervalo crescente; o evento "online" do aparelho tenta na hora
    const ESPERAS = [3, 6, 12, 20, 30];
    function agendar(f) { clearTimeout(tentT); tentT = setTimeout(f, ESPERAS[Math.min(tentN++, ESPERAS.length - 1)] * 1000); }
    function semRede() {
        rede('sem');
        if (!casca) gate('<h1>Sem conexão</h1><p class="muted">Não consegui falar com o banco agora. Vou tentar de novo sozinho.</p><button id="r" class="btn btn-ghost w100" style="margin-top:12px">Tentar agora</button>'), ($('r').onclick = verificar);
        agendar(verificar);
    }
    window.addEventListener('offline', () => { if (DADOS) rede(ultOk ? 'parado' : 'parcial'); else if (casca) rede('sem'); else pintarRede(); });
    window.addEventListener('online', () => { tentN = 0; if (DADOS) renovar(); else if (casca || (REDE !== 'ok')) verificar(); });

    // abre o terminal vazio antes de falar com a rede, só se este aparelho já entrou com esta conta (e, com 2º fator, já passou por ele)
    function abrirCasca() {
        if (casca || inicio || /[?&](code|error)=/.test(location.search)) return;
        let s, ui, aal = ''; try { s = JSON.parse(localStorage.getItem('lx-pro-auth')); ui = JSON.parse(localStorage.getItem(UI)); aal = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal; } catch (_) { return; }
        if (!s || !s.refresh_token || !s.user || !ui || ui.uid !== s.user.id) return;
        if ((s.user.factors || []).some(f => f.status === 'verified') && aal !== 'aal2') return;
        casca = true; SESSAO = s;
        PREFS = { temaV2: 1, temaV3: 1, tema: ui.tema, recolhido: !!ui.recolhido, privacidade: !!ui.privacidade };
        if (ui.papel !== 'dono') virarMembro();
        mostrarApp(); render();
        navigator.onLine ? rede('conectando', 1200) : rede('sem');
    }
    function guardarUi() {
        if (!PREFS_OK || !SESSAO) return;
        try { localStorage.setItem(UI, JSON.stringify({ uid: SESSAO.user.id, papel: PAPEL, tema: PREFS.tema, recolhido: !!PREFS.recolhido, privacidade: !!PREFS.privacidade })); } catch (_) { }
    }

    async function verificar() {
        if (verificando) return; verificando = true; clearTimeout(tentT);
        try { await conferirAcesso(); tentN = 0; }
        catch (e) { if (ehRede(e)) semRede(); else casca = false, gate(`<div class="alert">Erro ao verificar a sessão: ${esc(e && e.message)}</div>`); }
        finally { verificando = false; }
    }
    async function conferirAcesso() {
        const { data: { session }, error: eS } = await sb.auth.getSession();
        if (!session) { if (ehRede(eS)) throw eS; casca = false; return telaLogin(); }
        SESSAO = session;
        const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') {
            const { data, error } = await sb.auth.mfa.listFactors();
            if (ehRede(error)) throw error;
            casca = false; return telaMfa((data && data.totp || []).filter(x => x.status === 'verified'));
        }
        let primeira = true; try { primeira = !sessionStorage.getItem('lx-pro-log'); } catch (_) { }
        const { data: ok, error } = await sb.rpc('lx_registrar_acesso', { p_evento: primeira ? 'login' : 'sessao', p_navegador: navigator.userAgent.slice(0, 300) });
        if (ehRede(error)) throw error;
        if (error) { casca = false; return gate(`<div class="alert">O banco recusou a verificação (${esc(error.message)}). Tente de novo em um minuto.</div><button id="r" class="btn btn-ghost w100" style="margin-top:12px">Tentar de novo</button>`), ($('r').onclick = verificar); }
        if (ok !== true) {
            const mail = session.user && session.user.email;
            casca = false; esquecerUi();
            await sb.auth.signOut();
            return gate(`<h1>Acesso negado</h1><p class="muted">A conta <span class="mono">${esc(mail)}</span> não está autorizada a usar este terminal. A tentativa foi registrada.</p><button id="outra" class="btn btn-ghost w100">Entrar com outra conta</button>`), ($('outra').onclick = () => telaLogin());
        }
        try { sessionStorage.setItem('lx-pro-log', '1'); } catch (_) { }
        await Promise.all([carregarPapel(), carregarPrefs()]);
        if (!inicio) await iniciar();
    }

    /* ---------- papel: 'dono' (Antenor) ou 'membro' (outra pessoa autorizada, com a área só dela) ----------
       Só decide o que MOSTRAR; quem separa os dados é o banco (migração 0023: cada um lê e grava só as próprias linhas).
       Antes da 0023 rodar no Supabase a função não existe e só o dono está na lista: aí vale 'dono'. */
    let PAPEL = 'dono';
    const SO_DONO = ['site'];   // texto público do site (Nota do Antenor e frase da Abertura)
    async function carregarPapel() {
        const { data, error } = await sb.rpc('lx_papel');
        if (ehRede(error)) throw error;   // sem rede não é "membro": tenta de novo
        const semFuncao = error && (error.code === 'PGRST202' || /lx_papel/.test(error.message || ''));
        PAPEL = !error && data === 'dono' ? 'dono' : semFuncao ? 'dono' : 'membro';
        if (PAPEL === 'dono') { if (SO_DONO.some(id => !MOD[id])) { PREFS_OK = false; esquecerUi(); location.reload(); } return; }   // virou dono desde a última vez: recarrega com o menu completo
        virarMembro();
    }
    function virarMembro() {
        SO_DONO.forEach(id => { delete MOD[id]; });
        GRUPOS.forEach(g => { g.itens = g.itens.filter(([id]) => MOD[id]); });
        document.documentElement.dataset.papel = 'membro';
    }

    const esquecerUi = () => { try { localStorage.removeItem(UI); } catch (_) { } };
    async function sair() {
        const ate = (p, ms) => Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => setTimeout(r, ms))]);
        clearTimeout(tentT); clearTimeout(renT); esquecerUi();
        await ate(sb.rpc('lx_registrar_acesso', { p_evento: 'logout' }), 4000);
        try { sessionStorage.removeItem('lx-pro-log'); } catch (_) { }
        await ate(sb.auth.signOut(), 4000);
        try { localStorage.removeItem('lx-pro-auth'); } catch (_) { }   // sem sinal, o Supabase não confirma a saída: aqui ela vale do mesmo jeito
        casca = false; inicio = false; DADOS = false;
        telaLogin();
    }

    /* ---------- preferências (no banco; nada financeiro no navegador) ---------- */
    let salvaT;
    async function carregarPrefs() {
        const { data, error } = await sb.from('pro_config').select('prefs').maybeSingle();
        if (ehRede(error)) throw error;
        PREFS = (data && data.prefs) || {};
        // leitura que falhou não é "sem preferências": gravar agora trocaria metas, favoritos e regras de risco por um registro vazio
        PREFS_OK = !error || error.code === 'PGRST116';   // PGRST116 = ainda não tem linha gravada
        if (!PREFS_OK) avisoPrefs('Não consegui ler suas preferências. O que você mudar agora não será salvo; recarregue em um minuto.');
        if (PREFS_OK && privCasca != null) { PREFS.privacidade = privCasca; privCasca = null; salvarPrefs(); }
    }
    // O cliente do Supabase só envia quando a consulta é aguardada (.then/await): antes, o upsert ficava montado e nunca saía,
    // e nenhuma preferência (metas, tema, favoritos…) era gravada. Agora grava de verdade, avisa se falhar e não perde nada ao fechar a página.
    let prefsPend = false, prefsAviso = false;
    async function gravarPrefs() {
        clearTimeout(salvaT); if (!prefsPend || !SESSAO || !PREFS_OK) return; prefsPend = false; const avisar = prefsAviso; prefsAviso = false;
        const { error } = await sb.from('pro_config').upsert({ user_id: SESSAO.user.id, prefs: PREFS, atualizado_em: new Date().toISOString() });
        if (!error) { if (avisar) avisoPrefs('✓ Salvo', true); return; }
        if (error) { prefsPend = true; prefsAviso = avisar; avisoPrefs('Não consegui salvar suas preferências: ' + (error.message || 'erro') + '. Vou tentar de novo.'); salvaT = setTimeout(gravarPrefs, 5000); }
    }
    // salvarPrefs(true): mudança feita de propósito pelo usuário (meta, nota, favorito…) → mostra "✓ Salvo" quando o banco confirmar
    function salvarPrefs(aviso) { if (!PREFS_OK) return; prefsPend = true; if (aviso === true) prefsAviso = true; clearTimeout(salvaT); salvaT = setTimeout(gravarPrefs, 600); }
    function avisoPrefs(t, bom) {
        let el = document.getElementById('prefs-aviso');
        if (!el) { el = document.createElement('div'); el.id = 'prefs-aviso'; el.className = 'prefs-aviso'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
        el.textContent = t; el.classList.toggle('ok', !!bom); el.hidden = false; clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, bom ? 1800 : 6000);
    }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') gravarPrefs(); });
    window.addEventListener('pagehide', () => { gravarPrefs(); });

    /* ---------- dados públicos do site (os mesmos do Mercado Hoje) ---------- */
    let pubFalhas = new Set();   // arquivos que não chegaram por falta de rede (diferente de arquivo que não existe)
    const pub = n => comPrazo(`../data/${n}.json?t=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-store' }, 25000).then(r => r.ok ? r.json() : null).then(j => { pubFalhas.delete(n); return j; }).catch(e => { if (ehRede(e)) pubFalhas.add(n); return null; });
    let PUB = {};
    async function carregarPublicos() {
        const A = { cot: 'cotacoes', sin: 'sinais', cal: 'calendario', amp: 'amplitude', ins: 'insiders', curva: 'curva', idx: 'dias/indice', fiip: 'fii-proventos', acap: 'acoes-proventos', status: 'status' };
        const V = {}; let falhou = false;
        // o que não chegou por falta de rede mantém o que já estava na tela (o aviso diz de que horas é); arquivo ausente continua "sem dado"
        await Promise.all(Object.entries(A).map(async ([k, n]) => { const j = await pub(n); if (pubFalhas.has(n)) { falhou = true; V[k] = j || PUB[k] || null; } else V[k] = j; }));
        const ult = V.idx && (V.idx.dias || []).slice(-1)[0];
        if (ult) { const n = 'dias/' + (ult.data || ult); V.dia = await pub(n); if (pubFalhas.has(n)) { falhou = true; V.dia = PUB.arq || null; } }
        PUB = Object.assign({ dia: null, arq: V.dia || null }, V);   // arq = último pregão arquivado (sai depois das 19h)
        await Promise.race([diaVivo(), new Promise(r => setTimeout(r, 4000))]);   // sinal fraco não segura a abertura
        frescor();
        return !falhou;
    }
    /* Pregão de hoje: Ibovespa e dólar da função privada (Yahoo, 15 min de atraso no Ibovespa), no mesmo formato do arquivo do dia.
       Até 30/12/2026 a faixa do topo, a Central e o Painel do Brasil mostravam o fechamento de ontem durante todo o pregão, porque o arquivo
       do dia só é gravado à noite. Sem resposta, ou antes do primeiro preço do Ibovespa, continua o último arquivado, com a data dele. */
    let VIVO = null;
    async function diaVivo() {
        const { iso, min } = PG.agora(), s = PG.sessao(iso), arq = PUB.arq;
        if (!sb || !s || min < s.abre || (arq && arq.data >= iso)) return;
        if (!VIVO || VIVO.dia.data !== iso || Date.now() - VIVO.lido > 55e3) {
            try {
                const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: ['^BVSP', 'BRL=X'], intraday: true } }), I = (data && data.intraday) || {};
                const serie = (x, ate) => ((x && x.pts) || []).map(([t, v]) => [new Date(t).toLocaleString('sv-SE', BRT), v]).filter(([t]) => t.slice(0, 10) === iso && t.slice(11, 16) >= '09:00' && t.slice(11, 16) < ate).map(([t, v]) => [t.slice(11, 16), v]);
                const ib = serie(I['^BVSP'], '18:30'), us = serie(I['BRL=X'], '17:00');   // dólar à vista fecha às 17h
                if (ib.length) {
                    const pa = arq && arq.data === PG.anterior(iso) && arq.dolar && arq.dolar.pontos, fechou = pa && pa.length ? pa[pa.length - 1][1] : I['BRL=X'] && I['BRL=X'].prev;
                    VIVO = { lido: Date.now(), dia: { data: iso, vivo: true, atualizado_em: new Date().toISOString(), ibov: { anterior: I['^BVSP'].prev, pontos: ib }, dolar: { anterior: fechou || null, pontos: us } } };
                }
            } catch (_) { /* fica o que já estava */ }
        }
        if (VIVO && VIVO.dia.data === iso) PUB.dia = VIVO.dia;
    }
    function fontes() {
        const P = PUB;
        return [
            ['Cotações (Ibovespa e ações)', 'Yahoo Finance e brapi.dev, 15 min de atraso na fonte', P.cot && P.cot.atualizado_em, 60 * 26],
            ['Fechamento do dia (Ibovespa e dólar)', 'Yahoo Finance', P.arq && P.arq.atualizado_em, 60 * 80],
            ['Sinais pré-abertura (S&P, Nasdaq, EWZ, DXY, Brent, VIX)', 'Yahoo Finance', P.sin && P.sin.data ? `${P.sin.data}T${P.sin.hora || '07:30'}:00-03:00` : null, 60 * 80],
            ['Termômetro da bolsa (amplitude)', 'B3 (carteira) + Yahoo', P.amp && P.amp.atualizado_em, 60 * 80],
            ['Curva de juros (DI)', 'site Lectnex', P.curva && P.curva.atualizado_em, 60 * 80],
            ['Calendário econômico', 'Leitura do Dia (fontes oficiais)', P.cal && P.cal.atualizado_em, 60 * 30],
            ['Insiders (diretores e controladores)', 'CVM, dados abertos', P.ins && P.ins.gerado_em, 60 * 24 * 9],
            ['Rendimentos anunciados dos FIIs (IFIX)', 'B3 · fundos listados', P.fiip && P.fiip.atualizado_em, 60 * 24 * 4],
            ['Dividendos e JCP anunciados das ações (IBrA)', 'B3 · empresas listadas', P.acap && P.acap.atualizado_em, 60 * 24 * 4]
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

    /* ---------- patrimônio: dados do banco privado + cotações ---------- */
    const CLASSES = { acao: 'Ações', fii: 'FIIs', etf: 'ETFs', bdr: 'BDRs', tesouro: 'Tesouro Direto', cdb: 'CDB', lci_lca: 'LCI/LCA', cri_cra: 'CRI/CRA', lc: 'LC', debenture: 'Debêntures', poupanca: 'Poupança', fundo_rf: 'Fundo de renda fixa', previdencia: 'Previdência',
        acao_us: 'Ações EUA', etf_us: 'ETFs EUA', reit: 'REITs', cripto: 'Cripto', caixa: 'Caixa', outro: 'Outros' };
    const TIPOS = { compra: 'Compra', venda: 'Venda', saldo_inicial: 'Saldo inicial', dividendo: 'Dividendo', jcp: 'JCP', rendimento: 'Rendimento (FII)', amortizacao: 'Amortização',
        desdobramento: 'Desdobramento', grupamento: 'Grupamento', bonificacao: 'Bonificação', taxa: 'Taxa', imposto: 'Imposto', transferencia_entrada: 'Transferência (entrada)', transferencia_saida: 'Transferência (saída)', avaliacao: 'Atualizar valor (saldo atual)' };
    const COM_QTD = ['compra', 'venda', 'saldo_inicial', 'bonificacao', 'transferencia_entrada', 'transferencia_saida'];
    const COM_VALOR = ['dividendo', 'jcp', 'rendimento', 'amortizacao', 'taxa', 'imposto', 'avaliacao'];
    const COTAVEL = ['acao', 'fii', 'etf', 'bdr'], COTAVEL_US = ['acao_us', 'etf_us', 'reit'];
    // fundos dos EUA lançados pelo nome: o ticker público usado para a cotação (a posição continua com o nome que o dono deu)
    const VANGUARD_TR = { 2020: 'VTWNX', 2025: 'VTTVX', 2030: 'VTHRX', 2035: 'VTTHX', 2040: 'VFORX', 2045: 'VTIVX', 2050: 'VFIFX', 2055: 'VFFVX', 2060: 'VTTSX', 2065: 'VLXVX', 2070: 'VSVNX' };
    function symUS(a) {
        const c = String(a.codigo || '').toUpperCase().trim(), t = c + ' ' + String(a.nome || '').toUpperCase();
        const v = t.match(/VANGUARD.*TARGET.*?(20[2-7][05])/); if (v && VANGUARD_TR[v[1]]) return VANGUARD_TR[v[1]];
        // formas comuns de escrever o ticker: "NASDAQ:AAPL", "AAPL US", "BRK.B" / "BRK B" (no Yahoo, classe de ação vai com hífen: BRK-B)
        let k = c.replace(/^(NASDAQ|NYSE|NYSEARCA|ARCA|AMEX|BATS|OTC)\s*[:\-]\s*/, '').replace(/\s+(US|UN|UW|UQ|UP|EQUITY)$/, '').trim();
        const cls = k.match(/^([A-Z]{1,5})[.\s/]([A-Z])$/); if (cls) k = `${cls[1]}-${cls[2]}`;
        return k;
    }
    // ação ou ETF dos EUA cadastrado com classe da B3 (ex.: VOO como "ETF"): código sem número não existe na B3
    const pareceUS = a => COTAVEL.includes(a.classe) && !/\d/.test(a.codigo) && /^[A-Z]{1,5}([.\-\s][A-Z])?$/.test(String(a.codigo).toUpperCase().trim());
    const escUS = id => (DB.escUS && DB.escUS[id]) || 1;   // ver "acompanha" em cotar()
    let DB = { carteiras: [], ativos: [], movs: [], pos: new Map(), cot: {}, erro: null, fx: null };
    const brl = (v, d = 2) => v == null || !isFinite(v) ? '—' : 'R$ ' + num(v, d);
    async function carregarPatrimonio() { await lerPatrimonio(); await cotar(); }
    // Lê a tabela inteira em páginas de 1.000 linhas: o Supabase corta cada resposta nesse tamanho, mesmo quando o limit pedido é maior,
    // e uma carteira lida pela metade dá posição e IR errados sem nenhum erro na tela. "cortado" só liga no teto de segurança.
    async function lerTudo(pagina, teto = 60000) {
        const L = [];
        for (let de = 0; de < teto; de += 1000) {
            const { data, error } = await pagina(de, de + 999);
            if (error) return { data: L, error };
            L.push(...(data || []));
            if (!data || data.length < 1000) return { data: L, error: null, cortado: false };
        }
        return { data: L, error: null, cortado: true };
    }
    async function lerPatrimonio() {
        const [c, a, m] = await Promise.all([
            sb.from('pro_carteiras').select('*').order('nome'),
            sb.from('pro_ativos').select('*').order('codigo'),
            lerTudo((de, ate) => sb.from('pro_movimentacoes').select('*').order('data', { ascending: false }).order('id').range(de, ate))]);
        DB.erro = c.error || a.error || m.error; DB.cortado = !!m.cortado;
        DB.carteiras = c.data || []; DB.ativos = a.data || []; DB.movs = m.data || [];
        DB.pos = window.LXCalc.posicoes(DB.movs);
    }
    let idxAtivos = { L: null, n: -1, m: new Map() };
    const ativoPor = id => { if (idxAtivos.L !== DB.ativos || idxAtivos.n !== DB.ativos.length) idxAtivos = { L: DB.ativos, n: DB.ativos.length, m: new Map(DB.ativos.map(x => [x.id, x])) }; return idxAtivos.m.get(id); };
    // dólar à vista sem o fechamento oficial da Leitura do Dia = barra das 16h55 do Yahoo: provisório entre as 17h e a abertura do
    // pregão seguinte (9h). Mesma regra do site (LX.dolarProvisorio em assets/lectnex-core.js).
    const dolarProv = d => {
        const x = d && d.dolar; if (!x || !x.pontos || !x.pontos.length || (x.oficial && x.oficial.valor) || !/^\d{4}-\d{2}-\d{2}$/.test(String(d.data || ''))) return false;
        if (!PG.temPregao(d.data)) return false;
        const { iso: hoje, min } = PG.agora();
        if (d.data > hoje || (d.data === hoje && min < 1020)) return false;
        const p = PG.proximo(d.data);
        return !(hoje > p || (hoje === p && min >= 540));
    };
    const usdbrl = () => { if (DB.fx && DB.fx.preco) return DB.fx.preco; const d = PUB.dia; return d && d.dolar && d.dolar.pontos ? d.dolar.pontos[d.dolar.pontos.length - 1][1] : null; };
    const fxFonte = () => DB.fx && DB.fx.preco ? `Yahoo ${DB.fx.quando ? new Date(DB.fx.quando).toLocaleString('pt-BR', { ...BRT, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}` : 'fechamento do site';
    // pregão da B3 (com folga para o leilão e o atraso da fonte): 09h55–18h40 de Brasília nos dias de pregão (12h55 na Quarta-feira de Cinzas).
    // Feriado só no Brasil: a bolsa dos EUA abre, então quem tem ativo dos EUA continua com a cotação automática de seg. a sex.
    const pregaoAberto = () => {
        const { iso, min } = PG.agora(), s = PG.sessao(iso), w = new Date(iso + 'T12:00:00Z').getUTCDay();
        const eua = w > 0 && w < 6 && DB.ativos.some(a => COTAVEL_US.includes(a.classe) && (DB.pos.get(a.id) || {}).qtd > 0);
        return min <= 1120 && min >= (eua ? 595 : s ? s.abre - 5 : Infinity);
    };
    async function cotar() {
        // ações, FIIs, ETFs e BDRs da B3: servidor do Lectnex (Yahoo, cache de 1 min); reserva: arquivo do site. Nada vai direto do navegador para a brapi.
        // Só o código do ativo sai do navegador; quantidade e valores nunca.
        const cot = PUB.cot || {}, doSite = {};
        [...(cot.itens || []), ...(cot.mapa || [])].forEach(x => { if (x.ticker && x.preco) doSite[x.ticker] = { preco: x.preco, var: x.var_pct, quando: x.hora || cot.atualizado_em, fonte: 'site' }; });
        const precisa = DB.ativos.filter(a => COTAVEL.includes(a.classe) && (DB.pos.get(a.id) || {}).qtd > 0);
        const usa = DB.ativos.filter(a => COTAVEL_US.includes(a.classe) && (DB.pos.get(a.id) || {}).qtd > 0);
        let vivo = true;   // false = as cotações ao vivo não chegaram por falta de rede
        // 1) função privada do Supabase (Yahoo, só responde com login autorizado): EUA, B3 e dólar ao vivo
        try {
            const simb = [...new Set([...usa.map(symUS), ...precisa.map(a => a.codigo.toUpperCase() + '.SA'), 'BRL=X'])];
            if (!DB.cache || Date.now() - DB.cache.lido > (pregaoAberto() ? 2 : 10) * 6e4 || simb.some(x => !(x in DB.cache.cot))) {
                // a função atende até 40 símbolos por chamada: pede em lotes
                const lotes = []; for (let i = 0; i < simb.length; i += 40) lotes.push(simb.slice(i, i + 40));
                const R = await Promise.all(lotes.map(l => sb.functions.invoke('cotacoes', { body: { simbolos: l } }).catch(e => ({ error: e }))));
                if (R.some(r => ehRede(r.error))) vivo = false;
                const cot = Object.assign({}, ...R.map(r => (!r.error && r.data && r.data.cotacoes) || {}));
                if (R.some(r => !r.error && r.data && r.data.cotacoes)) DB.cache = { lido: Date.now(), cot: Object.assign(Object.fromEntries(simb.map(x => [x, null])), cot) };
            }
        } catch (e) { if (ehRede(e)) vivo = false; }
        const fc = (DB.cache && DB.cache.cot) || {};
        if (fc['BRL=X']) DB.fx = fc['BRL=X'];
        for (const a of usa) {
            const sy = symUS(a), c = fc[sy]; if (!c || !c.preco) continue;
            let k = 1;
            if (sy !== a.codigo.toUpperCase().trim()) {
                // lançado pelo nome: se o preço lançado não bate com a cota pública (outra classe, como o Trust do 401(k)),
                // acompanha a variação do fundo desde a data de cada compra
                const M = DB.movs.filter(m => m.ativo_id === a.id && ['compra', 'saldo_inicial', 'transferencia_entrada'].includes(m.tipo) && Number(m.preco) > 0);
                const pm = M.reduce((x, m) => x + m.quantidade * m.preco, 0) / (M.reduce((x, m) => x + Number(m.quantidade), 0) || 1);
                if (pm && (c.preco / pm < 0.6 || c.preco / pm > 1.6)) {
                    DB.escUS = DB.escUS || {};
                    if (!DB.escUS[a.id]) {
                        let H = {};
                        try { const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: [sy], historico: true, diario: true, anos: 5 } }); H = (data && data.historico && data.historico[sy]) || {}; } catch (_) { }
                        const ks = Object.keys(H).sort(), q = d => { const k0 = ks.filter(x => x <= d).pop(); return k0 ? H[k0] : (d >= new Date().toLocaleDateString('sv-SE', BRT).slice(0, 10) ? c.preco : null); };
                        let num_ = 0, den = 0; for (const m of M) { const qd = q(m.data) || (m.data >= (ks[ks.length - 1] || '9') ? c.preco : null); if (!qd) { num_ = 0; break; } num_ += m.quantidade * m.preco; den += m.quantidade * qd; }
                        DB.escUS[a.id] = den ? num_ / den : pm / c.preco;
                    }
                    k = DB.escUS[a.id];
                }
            }
            DB.cot[a.id] = { preco: c.preco * k, var: c.var, quando: c.quando, fonte: k !== 1 ? `acompanha ${sy} (Yahoo · US$)` : sy !== a.codigo.toUpperCase().trim() ? `${sy} · Yahoo · US$` : 'Yahoo · US$' };
        }
        for (const a of precisa) {
            const cf = fc[a.codigo.toUpperCase() + '.SA'];
            if (cf && cf.preco) { DB.cot[a.id] = { preco: cf.preco, var: cf.var, quando: cf.quando, fonte: 'Yahoo' }; continue; }
            const k = a.codigo.toUpperCase();
            if (doSite[k]) { DB.cot[a.id] = doSite[k]; continue; }
            let c = null;
            if (c && c.preco) DB.cot[a.id] = c;   // sem servidor e sem arquivo: fica o último preço lançado
        }
        // renda fixa depende do Banco Central e dos arquivos do dia: com sinal fraco não segura a tela (o que faltar entra na próxima atualização)
        try { if (await Promise.race([cotarRendaFixa().then(() => true), new Promise(r => setTimeout(r, 20000))]) !== true || [...pubFalhas].some(n => /^(tesouro$|cotas\/)/.test(n))) vivo = false; } catch (_) { /* sem o arquivo do dia, vale o último valor informado */ }
        return vivo;
    }
    /* ---------- Tesouro Direto e previdência: preço oficial do dia (arquivos públicos do site; nada da carteira sai do navegador) ---------- */
    const semAcento = t => String(t || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    function tipoTesouro(a) {
        const t = semAcento(a.codigo + ' ' + (a.nome || '')), juros = /JUROS|SEMESTR|NTN-?B(?!.*PRINC)|NTN-?F/.test(t);
        if (/RENDA\s*\+|RENDA MAIS|APOSENTADORIA/.test(t)) return 'Tesouro Renda+ Aposentadoria Extra';
        if (/EDUCA/.test(t)) return 'Tesouro Educa+';
        if (/IGPM|IGP-M/.test(t)) return 'Tesouro IGPM+ com Juros Semestrais';
        if (/IPCA|NTN-?B/.test(t)) return juros ? 'Tesouro IPCA+ com Juros Semestrais' : 'Tesouro IPCA+';
        if (/SELIC|LFT/.test(t)) return 'Tesouro Selic';
        if (/PREFIXADO|\bPRE\b|LTN|NTN-?F/.test(t)) return juros ? 'Tesouro Prefixado com Juros Semestrais' : 'Tesouro Prefixado';
        return null;
    }
    // código ISIN do título (como aparece no extrato da corretora): BRSTN + família (LTN, LFT, NTN-B, NTN-F, NTN-C) + série
    function familiaIsin(a) {
        const c = semAcento(a.codigo).replace(/[^A-Z0-9]/g, ''); if (!/^BRSTN/.test(c)) return null;
        if (/^BRSTNCLTN/.test(c)) return ['Tesouro Prefixado'];
        if (/^BRSTNCLF/.test(c)) return ['Tesouro Selic'];
        if (/^BRSTNCNTF/.test(c)) return ['Tesouro Prefixado com Juros Semestrais'];
        if (/^BRSTNCNTC/.test(c)) return ['Tesouro IGPM+ com Juros Semestrais'];
        if (/^BRSTNCNTB/.test(c)) return ['Tesouro IPCA+', 'Tesouro IPCA+ com Juros Semestrais', 'Tesouro Renda+ Aposentadoria Extra', 'Tesouro Educa+'];
        return null;
    }
    // nome legível do título do Tesouro: "Tesouro IPCA+ 2050" (no lugar do código ISIN do extrato)
    const nomeTitulo = t => `${t.tipo} ${t.vencimento.slice(0, 4)}`;
    const nomeAtivo = a => a.nome || (DB.cot[a.id] && DB.cot[a.id].titulo ? nomeTitulo(DB.cot[a.id].titulo) : '');
    function tituloTesouro(a, T) {
        if (!T || !T.titulos) return null;
        // custo médio do título: desempata tipos com o mesmo vencimento (ex.: IPCA+ e IPCA+ com juros em 15/08/2050)
        const p = DB.pos.get(a.id), pm = p && p.qtd > 0 ? p.custo / p.qtd : null;
        const maisPerto = L => !L.length ? null : L.length === 1 || !pm ? (L.length === 1 ? L[0] : null) : L.slice().sort((x, y) => Math.abs(Math.log(x.pu_venda / pm)) - Math.abs(Math.log(y.pu_venda / pm)))[0];
        const fam = familiaIsin(a);
        if (fam) {
            const doTipo = T.titulos.filter(x => fam.some(f => f.toUpperCase() === x.tipo.toUpperCase()));
            if (a.rf_vencimento) { const t = maisPerto(doTipo.filter(x => x.vencimento === a.rf_vencimento)); if (t) return t; }
            return null;
        }
        const tipo = tipoTesouro(a), ano = (a.rf_vencimento || '').slice(0, 4) || ((semAcento(a.codigo).match(/\b(20[2-8]\d)\b/) || [])[1]);
        if (!tipo || !ano) {
            // sem tipo no nome: usa o vencimento cadastrado e o preço médio para achar o título
            if (a.rf_vencimento) return maisPerto(T.titulos.filter(x => x.vencimento === a.rf_vencimento));
            return null;
        }
        // Renda+ e Educa+ têm no nome o ano em que começam os pagamentos; o vencimento do título é 19 (Renda+) ou 4 (Educa+) anos depois
        const anos = [ano, /Renda/.test(tipo) ? String(+ano + 19) : /Educa/.test(tipo) ? String(+ano + 4) : ano];
        const doTipo = T.titulos.filter(x => x.tipo.toUpperCase() === tipo.toUpperCase()), ord = !a.rf_vencimento && anos[1] !== anos[0] ? [anos[1], anos[0]] : anos, c0 = doTipo.filter(x => x.vencimento.startsWith(ord[0])), c = c0.length ? c0 : doTipo.filter(x => x.vencimento.startsWith(ord[1]));
        return c.find(x => x.vencimento === a.rf_vencimento) || (c.length === 1 ? c[0] : null);
    }
    // cota do fundo numa data: exata se estiver nos últimos dias guardados; senão, a do fim do mês mais próximo (aproximada)
    function cotaEm(f, data) {
        const dias = f.dias || {}, ks = Object.keys(dias).sort();
        if (ks.length && data >= ks[0]) { const k = ks.filter(x => x <= data).pop(); if (k) return { c: dias[k], exata: true }; }
        const ms = f.meses || {}, mk = Object.keys(ms).sort(); if (!mk.length) return null;
        const m = data.slice(0, 7), dia = +data.slice(8, 10), alvo = dia <= 15 ? mk.filter(x => x < m).pop() : (ms[m] != null ? m : mk.filter(x => x < m).pop());
        return alvo && ms[alvo] != null ? { c: ms[alvo], exata: false } : null;
    }
    // previdência lançada como "valor aplicado" (quantidade 1): converte cada aporte e resgate em cotas pela cota da data
    function valorPrevidencia(a, p, f) {
        const M = DB.movs.filter(m => m.ativo_id === a.id).sort((x, y) => x.data.localeCompare(y.data));
        const compras = M.filter(m => ['compra', 'saldo_inicial', 'transferencia_entrada'].includes(m.tipo));
        if (!compras.length) return null;
        if (compras.some(m => Number(m.quantidade) !== 1)) return { preco: f.c, cotas: p.qtd, aprox: false };   // lançada em cotas
        let cotas = 0, aprox = false;
        for (const m of M) {
            const s = ['compra', 'saldo_inicial', 'transferencia_entrada'].includes(m.tipo) ? 1 : ['venda', 'transferencia_saida'].includes(m.tipo) ? -1 : 0; if (!s) continue;
            const ce = cotaEm(f, m.data); if (!ce) return null;
            cotas += s * Number(m.quantidade || 0) * Number(m.preco || 0) / ce.c; aprox = aprox || !ce.exata;
        }
        return cotas > 0 && p.qtd > 0 ? { preco: cotas * f.c / p.qtd, cotas, aprox } : null;
    }
    // CDI diário (série 12 do SGS, % ao dia) desde a aplicação mais antiga; guardado na sessão por 6 horas
    async function cdiDiario(ativos) {
        const ids = new Set(ativos.map(a => a.id)), ini = inicioPos(DB.movs.filter(m => ids.has(m.ativo_id)), '9999');
        if (ini === '9999') return null;
        let c = CTX.cache.cdiDia;
        if (!c) { try { c = JSON.parse(sessionStorage.getItem('lx-pro-cdi12') || 'null'); } catch (_) { } }
        if (c && c.ini <= ini && Date.now() - c.lido < 6 * 36e5) return (CTX.cache.cdiDia = c);
        const pega = async (de, ate) => { const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial=${de}&dataFinal=${ate}`); return r.ok ? r.json() : []; };
        const br = d => d.split('-').reverse().join('/'), serie = {};
        // a API devolve no máximo 10 anos por consulta
        for (let y = +ini.slice(0, 4); y <= new Date().getFullYear(); y += 9) {
            const de = y === +ini.slice(0, 4) ? ini : `${y}-01-01`, ate = `${Math.min(y + 8, new Date().getFullYear())}-12-31`;
            try { (await pega(br(de), br(ate))).forEach(x => { serie[x.data.split('/').reverse().join('-')] = Number(x.valor); }); } catch (_) { return null; }
        }
        if (!Object.keys(serie).length) return null;
        c = { ini, lido: Date.now(), dias: Object.keys(serie).sort(), tx: serie };
        CTX.cache.cdiDia = c; try { sessionStorage.setItem('lx-pro-cdi12', JSON.stringify(c)); } catch (_) { }
        return c;
    }
    // IPCA mensal (série 433 do SGS, % no mês) desde o mês da aplicação mais antiga
    // índice mensal do SGS (% no mês): 433 = IPCA, 189 = IGP-M
    async function indiceMensal(cod, ini) {
        const k = 'sgs' + cod; CTX.cache[k] = CTX.cache[k] || null;
        if (CTX.cache[k] && CTX.cache[k].ini <= ini) return CTX.cache[k];
        try {
            const de = new Date(Date.UTC(+ini.slice(0, 4), +ini.slice(5, 7) - 13, 1)).toISOString();   // 12 meses antes: compra recente ainda tem índice publicado para projetar
            const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${cod}/dados?formato=json&dataInicial=01/${de.slice(5, 7)}/${de.slice(0, 4)}`), j = r.ok ? await r.json() : [];
            const m = {}; (Array.isArray(j) ? j : []).forEach(x => { m[x.data.slice(6, 10) + '-' + x.data.slice(3, 5)] = Number(x.valor) / 100; });
            const ks = Object.keys(m).sort(); if (!ks.length) return null;
            return (CTX.cache[k] = { ini, m, ult: ks[ks.length - 1] });
        } catch (_) { return null; }
    }
    const ipcaMensal = async ini => (CTX.cache.ipcaMes = await indiceMensal(433, ini));
    // debênture incentivada (Lei 12.431): isenta de IR para pessoa física; marcada em Renda fixa → Editar dados ou pelo nome
    const debIsenta = a => a.classe === 'debenture' && ((PREFS.rfIsentos || {})[a.id] ?? /INCENTIVAD|12\.?431/i.test(`${a.codigo} ${a.nome || ''}`));
    // Lei 15.588/2026 (arts. 36, 38 e 40, IV): LCI, LCA, LIG, CRI e CRA pagam 5% de IR na fonte sobre o rendimento da pessoa física desde 01/01/2027.
    // Os emitidos E integralizados até 31/12/2026 seguem isentos até o fim, mesmo vendidos depois no mercado secundário: decide a emissão, não a compra.
    // Sem a emissão informada (Renda fixa → Editar dados), vale a data de cada aplicação: comprado até 31/12/2026 só pode ter sido emitido até ali.
    const IR5 = 0.05, IR5_DE = '2027-01-01', IR5_CL = ['lci_lca', 'cri_cra'];
    const emissaoRF = a => (PREFS.rfEmissao || {})[a.id] || '';   // 'ate2026' | 'de2027' | '' (pela data da compra)
    const pagaIR5 = (a, data) => IR5_CL.includes(a.classe) && (emissaoRF(a) ? emissaoRF(a) === 'de2027' : data >= IR5_DE);
    // situação das aplicações que ainda estão na carteira em "ate" (resgates baixam primeiro as mais antigas): 'isento', 'ir5' ou 'misto'; null = outra classe
    function tribRF(a, ate) {
        if (!IR5_CL.includes(a.classe)) return null;
        let L = [];
        DB.movs.filter(m => m.ativo_id === a.id && (!ate || m.data <= ate)).sort((x, y) => x.data.localeCompare(y.data)).forEach(m => {
            let q = Number(m.quantidade || 0);
            if (['compra', 'saldo_inicial', 'transferencia_entrada'].includes(m.tipo)) L.push({ q, p: pagaIR5(a, m.data) });
            else if (['venda', 'transferencia_saida'].includes(m.tipo)) { for (const l of L) { const t = Math.min(l.q, q); l.q -= t; q -= t; } L = L.filter(l => l.q > 1e-9); }
        });
        const n = L.filter(l => l.p).length;
        return !L.length ? (emissaoRF(a) === 'de2027' ? 'ir5' : 'isento') : n === L.length ? 'ir5' : n ? 'misto' : 'isento';
    }
    // IR regressivo da renda fixa pelo prazo de cada aplicação
    const irRegressivo = dias => dias <= 180 ? 0.225 : dias <= 360 ? 0.20 : dias <= 720 ? 0.175 : 0.15;
    // IOF regressivo sobre o rendimento nos primeiros 29 dias corridos (dia 1 = 96% … dia 29 = 3%; do 30º em diante, zero)
    const IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3];
    const iofRegressivo = dias => dias >= 1 && dias <= 29 ? IOF[dias - 1] / 100 : 0;
    // dias úteis (seg a sex) de um mês do calendário: denominador da inflação mensal mesmo quando a série do CDI começa no meio do mês
    const duCalendario = k => { const [y, m] = k.split('-').map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate(); let c = 0; for (let d = 1; d <= n; d++) { const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); if (w > 0 && w < 6) c++; } return c; };
    // valor corrido: parte da última atualização de saldo informada (se houver) ou das aplicações; resgates saem pelo valor resgatado
    function valorPos(a, cdi, ipca) {
        const ORD = { saldo_inicial: 0, transferencia_entrada: 1, compra: 2, venda: 3, transferencia_saida: 4, amortizacao: 5, avaliacao: 9 };
        const M = DB.movs.filter(m => m.ativo_id === a.id).sort((x, y) => x.data.localeCompare(y.data) || (ORD[x.tipo] ?? 6) - (ORD[y.tipo] ?? 6)), p = DB.pos.get(a.id);
        if (!M.length || !p || !(p.qtd > 0)) return null;
        const av = M.filter(m => m.tipo === 'avaliacao').pop(), taxa = Number(a.rf_taxa) / 100;
        // dias úteis por mês: os da série do CDI quando o mês está inteiro nela; senão (1º mês, mês corrente) os dias úteis do calendário
        const duMes = {}; cdi.dias.forEach(d => { duMes[d.slice(0, 7)] = (duMes[d.slice(0, 7)] || 0) + 1; });
        const mesIni = cdi.dias[0].slice(0, 7), mesAtual = cdi.dias[cdi.dias.length - 1].slice(0, 7);
        const du = k => k === mesIni || k === mesAtual || !duMes[k] ? duCalendario(k) : duMes[k];
        let projetado = false;
        const fatorIpca = d => {
            const k = d.slice(0, 7); let i = ipca.m[k];
            if (i == null) { i = ipca.m[ipca.ult]; projetado = true; }   // mês ainda sem índice divulgado: usa o último conhecido
            return Math.pow(1 + i, 1 / du(k));
        };
        const fator = d => a.rf_indexador === 'cdi' ? 1 + (cdi.tx[d] / 100) * taxa : ['ipca', 'igpm'].includes(a.rf_indexador) ? fatorIpca(d) * Math.pow(1 + taxa, 1 / 252) : Math.pow(1 + taxa, 1 / 252);
        // lotes (para o IR e o IOF por prazo): cada aplicação rende desde a sua data; resgates e amortizações baixam pelo PEPS
        let lotes = [];
        const fluxos = M.filter(m => ['compra', 'saldo_inicial', 'transferencia_entrada', 'venda', 'transferencia_saida', 'amortizacao'].includes(m.tipo));
        const aplica = m => {
            const v = m.tipo === 'amortizacao' ? Number(m.valor || 0) : Number(m.quantidade || 0) * Number(m.preco || 0);
            if (['venda', 'transferencia_saida', 'amortizacao'].includes(m.tipo)) { let r = v; for (const l of lotes) { const t = Math.min(l.v, r); l.base *= l.v ? (l.v - t) / l.v : 0; l.v -= t; r -= t; } lotes = lotes.filter(l => l.v > 0.005); }
            else lotes.push({ data: m.data, base: v, v, inicial: m.tipo !== 'compra' });   // saldo inicial/transferência: a data real da aplicação é desconhecida (sem IOF)
        };
        // saldo informado (avaliação): é o valor no fim daquele dia; os lotes guardam a data e o valor aplicado (o IR continua sobre todo o rendimento)
        let avFeita = !av;
        const ajustaAv = () => { avFeita = true; const tot = lotes.reduce((x, l) => x + l.v, 0), alvo = Number(av.valor);
            if (tot > 0.005) lotes.forEach(l => { l.v *= alvo / tot; }); else lotes = [{ data: av.data, base: alvo, v: alvo }]; };
        const ultimo = cdi.dias[cdi.dias.length - 1], venc = a.rf_vencimento;
        let k = 0;
        for (const d of cdi.dias) {
            if (!avFeita && d > av.data) { while (k < fluxos.length && fluxos[k].data <= av.data) aplica(fluxos[k++]); ajustaAv(); }
            if (venc && d >= venc) break;                     // no vencimento o título para de render
            while (k < fluxos.length && fluxos[k].data <= d) aplica(fluxos[k++]);
            if (!lotes.length) continue;
            const f = fator(d); if (!isFinite(f)) continue;
            lotes.forEach(l => { if (d >= l.data) l.v *= f; });
        }
        // fluxos depois do último CDI divulgado (ou do vencimento): aplicações entram pelo valor, resgates e amortizações baixam
        if (!avFeita) { while (k < fluxos.length && fluxos[k].data <= av.data) aplica(fluxos[k++]); ajustaAv(); }
        while (k < fluxos.length) aplica(fluxos[k++]);
        const bruto = lotes.reduce((x, l) => x + l.v, 0); if (!(bruto > 0)) return null;
        const cl5 = IR5_CL.includes(a.classe), n5 = lotes.filter(l => pagaIR5(a, l.data)).length, trib = !cl5 ? null : !n5 ? 'isento' : n5 === lotes.length ? 'ir5' : 'misto';
        const isento = trib === 'isento' || debIsenta(a), hojeD = new Date().toLocaleDateString('sv-SE', BRT), ate = venc && venc < hojeD ? venc : hojeD;
        const dias = l => Math.round((new Date(ate) - new Date(l.data)) / 864e5);
        // IOF (CDB e LC) sobre o rendimento; o IR incide sobre o rendimento já sem o IOF. Debênture não entra: o Decreto 6.306/2007,
        // art. 32, § 2º, VI (redação do Decreto 7.487/2011) dá alíquota zero às debêntures do art. 52 da Lei 6.404, aos CRI e às Letras Financeiras
        const temIof = ['cdb', 'lc'].includes(a.classe) && !isento;
        const iofL = l => temIof && !l.inicial ? iofRegressivo(dias(l)) : 0;
        const iof = lotes.reduce((x, l) => x + Math.max(0, l.v - l.base) * iofL(l), 0);
        const ir = isento ? 0 : lotes.reduce((x, l) => { const g = Math.max(0, l.v - l.base); return x + (g - g * iofL(l)) * (cl5 ? (pagaIR5(a, l.data) ? IR5 : 0) : irRegressivo(dias(l))); }, 0);
        const taxaTxt = a.rf_indexador === 'cdi' ? `${num(a.rf_taxa, a.rf_taxa % 1 ? 1 : 0)}% do CDI` : a.rf_indexador === 'ipca' ? `IPCA + ${num(a.rf_taxa, 2)}%` : a.rf_indexador === 'igpm' ? `IGP-M + ${num(a.rf_taxa, 2)}%` : `${num(a.rf_taxa, 2)}% a.a.`;
        const curva = ['debenture', 'cri_cra'].includes(a.classe) ? ' · na curva' : '';
        const ref = a.rf_indexador === 'igpm' ? `IGP-M até ${ipca.ult.slice(5, 7)}/${ipca.ult.slice(2, 4)}${projetado ? ' + projeção' : ''}` : a.rf_indexador === 'ipca' ? `IPCA até ${ipca.ult.slice(5, 7)}/${ipca.ult.slice(2, 4)}${projetado ? ' + projeção' : ''}` : a.rf_indexador === 'cdi' ? `CDI até ${dBR(ultimo).slice(0, 5)}` : `até ${dBR(ultimo).slice(0, 5)}`;
        return { preco: bruto / p.qtd, var: null, quando: ultimo + 'T12:00:00-03:00', fonte: `${taxaTxt} · ${ref} · bruto${curva}`,
            det: `Valor bruto estimado ${brl(bruto)}${isento ? ' (isento de IR)' : ` · líquido de IR${iof > 0.005 ? ' e IOF' : ''} ≈ ${brl(bruto - ir - iof)} (${trib === 'ir5' ? '5% na fonte, Lei 15.588/2026' : trib === 'misto' ? '5% só nas aplicações de 2027 em diante, Lei 15.588/2026' : 'tabela regressiva'}${iof > 0.005 ? `; IOF ${brl(iof)} nos primeiros 30 dias` : ''})`}${av ? ` · a partir do saldo informado em ${dBR(av.data)}` : ''}${a.rf_indexador === 'igpm' ? ` · IGP-M mensal da FGV (Banco Central, série 189)${projetado ? '; meses ainda sem IGP-M divulgado usam o último conhecido' : ''}` : ''}${a.rf_indexador === 'ipca' ? ` · IPCA mensal do IBGE (Banco Central, série 433)${projetado ? '; meses ainda sem IPCA divulgado usam o último conhecido' : ''}` : ''} · calendário de dias úteis pelo CDI (série 12)${curva ? ' · valor na curva do papel, sem marcação a mercado' : ''}`, liquido: bruto - ir, trib };
    }
    async function cotarRendaFixa() {
        const ab = cl => DB.ativos.filter(a => a.classe === cl && (DB.pos.get(a.id) || {}).qtd > 0);
        const tes = ab('tesouro');
        if (tes.length) {
            const T = await pub('tesouro');
            tes.forEach(a => { const t = tituloTesouro(a, T); if (t && t.pu_venda) DB.cot[a.id] = { preco: t.pu_venda, var: null, quando: t.data_base + 'T12:00:00-03:00', fonte: `${familiaIsin(a) || !tipoTesouro(a) ? t.tipo.replace('Tesouro ', '').replace(' com Juros Semestrais', ' c/ juros').replace(' Aposentadoria Extra', '') + ' ' + t.vencimento.slice(0, 4) + ' · ' : 'Tesouro Direto · '}PU de venda de ${dBR(t.data_base).slice(0, 5)}`, det: `${t.tipo} ${dBR(t.vencimento)} · taxa ${num(t.taxa_venda, 2)}% · Tesouro Transparente`, titulo: t }; });
        }
        // CDB, LCI, LCA e LC pós (% do CDI) ou pré (% a.a.): valor bruto corrido pelo CDI diário do Banco Central
        // debêntures, CRI e CRA também, "na curva" (sem marcação a mercado); IPCA+: inflação mensal do IBGE (série 433) + taxa real
        const pos = ['cdb', 'lci_lca', 'lc', 'debenture', 'cri_cra'].flatMap(ab).filter(a => ['cdi', 'pre', 'ipca', 'igpm'].includes(a.rf_indexador) && Number(a.rf_taxa) >= 0 && a.rf_taxa != null);
        if (pos.length) {
            const cdi = await cdiDiario(pos);
            const ipca = pos.some(a => a.rf_indexador === 'ipca') && cdi ? await ipcaMensal(cdi.ini) : null, igpm = pos.some(a => a.rf_indexador === 'igpm') && cdi ? await indiceMensal(189, cdi.ini) : null;
            if (cdi) pos.forEach(a => { const ix = a.rf_indexador === 'igpm' ? igpm : ipca; if (['ipca', 'igpm'].includes(a.rf_indexador) && !ix) return; if (a.rf_indexador === 'cdi' && !(Number(a.rf_taxa) > 0)) return; const r = valorPos(a, cdi, ix); if (r) DB.cot[a.id] = r; });
        }
        const prev = ab('previdencia').filter(a => a.cnpj_fundo);
        for (const a of prev) {
            const k = a.cnpj_fundo.slice(0, 2); CTX.cache.cotas = CTX.cache.cotas || {};
            if (!CTX.cache.cotas[k]) CTX.cache.cotas[k] = await pub('cotas/' + k);
            const f = CTX.cache.cotas[k] && CTX.cache.cotas[k].fundos && CTX.cache.cotas[k].fundos[a.cnpj_fundo]; if (!f) continue;
            const r = valorPrevidencia(a, DB.pos.get(a.id), f);
            if (r) DB.cot[a.id] = { preco: r.preco, var: null, quando: f.d + 'T12:00:00-03:00', fonte: `CVM · cota de ${dBR(f.d).slice(0, 5)}${r.aprox ? ' · aprox.' : ''}`, det: `${f.n} · ${num(r.cotas, 4)} cotas × R$ ${num(f.c, 6)}${r.aprox ? ' · aportes antigos convertidos pela cota do fim do mês (aproximado)' : ''}`, cotas: r.cotas };
        }
    }
    // identifica a classe pelo código (regra da B3) e, se precisar, pelo nome registrado (servidor do Lectnex/Yahoo) (só o código sai do navegador)
    const regraClasse = cod => /^[A-Z]{4}(3|4|5|6|7|8)$/.test(cod) ? 'acao' : /^[A-Z]{4}3[2-5]$/.test(cod) ? 'bdr' : /^[A-Z]{4}11B?$/.test(cod) ? '11' : null;
    const RF_CLASSES = ['tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf', 'previdencia'];
    // renda fixa pelo nome digitado: classe, indexador, taxa e (quando a regra é fixa) vencimento
    function lerRendaFixa(cod) {
        const t = cod.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const classe = /TESOURO|\bNTN|\bLTN|\bLFT/.test(t) ? 'tesouro' : /\bCDB\b|\bRDB\b/.test(t) ? 'cdb' : /\bLCI\b|\bLCA\b|\bLIG\b/.test(t) ? 'lci_lca' : /\bCRI\b|\bCRA\b/.test(t) ? 'cri_cra'
            : /\bLC\b/.test(t) ? 'lc' : /DEBENTURE|\bDEB\b/.test(t) ? 'debenture' : /POUPANCA/.test(t) ? 'poupanca' : /PGBL|VGBL|PREVID/.test(t) ? 'previdencia' : /\bFUNDO\b|\bFIC\b|\bFI\b|RENDA FIXA|\bDI\b/.test(t) ? 'fundo_rf' : null;
        if (!classe) return null;
        const o = { classe };
        const pctCdi = t.match(/(\d{2,3}(?:[.,]\d+)?)\s*%\s*(?:DO\s*)?(?:CDI|DI)\b/), ipca = t.match(/IPCA\s*\+?\s*(\d{1,2}(?:[.,]\d+)?)/), pre = t.match(/(?:PRE|PREFIXADO)?\s*(\d{1,2}(?:[.,]\d+)?)\s*%\s*(?:A\.?A\.?|AO ANO)/), ano = t.match(/\b(20[2-6]\d)\b/);
        if (pctCdi) { o.rf_indexador = 'cdi'; o.rf_taxa = Number(pctCdi[1].replace(',', '.')); }
        else if (/IGP-?M/.test(t)) { o.rf_indexador = 'igpm'; const g = t.match(/IGP-?M\s*\+?\s*(\d{1,2}(?:[.,]\d+)?)/); if (g) o.rf_taxa = Number(g[1].replace(',', '.')); }
        else if (/IPCA/.test(t)) { o.rf_indexador = 'ipca'; if (ipca) o.rf_taxa = Number(ipca[1].replace(',', '.')); }
        else if (/SELIC|\bLFT\b/.test(t)) { o.rf_indexador = 'selic'; o.rf_taxa = 0; }
        else if (/PREFIXADO|\bPRE\b|\bLTN\b/.test(t) || pre) { o.rf_indexador = 'pre'; if (pre) o.rf_taxa = Number(pre[1].replace(',', '.')); }
        else if (/\bCDI\b|\bDI\b/.test(t)) { o.rf_indexador = 'cdi'; o.rf_taxa = 100; }
        if (classe === 'tesouro' && ano) { if (o.rf_indexador === 'pre') o.rf_vencimento = `${ano[1]}-01-01`; else if (o.rf_indexador === 'selic') o.rf_vencimento = `${ano[1]}-03-01`; }
        if (classe === 'poupanca') { o.rf_indexador = 'outro'; o.rf_liquidez = 'diaria'; }
        if (['cdb', 'lci_lca', 'lc', 'poupanca'].includes(classe)) o.rf_fgc = true;
        if (classe === 'tesouro') { o.rf_emissor = 'Tesouro Nacional'; o.rf_liquidez = 'diaria'; o.rf_fgc = false; }
        return o;
    }
    async function identificar(cod) {
        const r = regraClasse(cod);
        if (r && r !== '11') return { classe: r, motivo: r === 'acao' ? 'código de ação (final 3 a 8)' : 'código de BDR (final 32 a 35)' };
        if (r !== '11') return null;
        // final 11: pode ser FII, ETF ou unit → olha o nome registrado
        try {
            const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: [cod.toUpperCase() + '.SA'] } });   // servidor do Lectnex (Yahoo)
            const y = data && data.cotacoes && data.cotacoes[cod.toUpperCase() + '.SA']; if (!y || !y.nome) return null;
            const q = { longName: y.nome, shortName: '' };
            const nome = `${q.longName || ''} ${q.shortName || ''}`.toUpperCase();
            if (/\bFII\b|IMOBILI|IMOB\b|FDO INV IMOB|REAL ESTATE|FUNDO IMOB/.test(nome)) return { classe: 'fii', motivo: 'fundo imobiliário', nome: q.longName || q.shortName };
            if (/\bETF\b|ISHARES|FUNDO DE [IÍ]NDICE|INDEX|IT NOW|TREND/.test(nome)) return { classe: 'etf', motivo: 'ETF', nome: q.longName || q.shortName };
            if (/\bUNT\b|UNIT/.test(nome)) return { classe: 'acao', motivo: 'unit de ações', nome: q.longName || q.shortName };
            return { classe: null, nome: q.longName || q.shortName };
        } catch (_) { return null; }
    }
    // começo da carteira = primeira posição; provento recebido antes dela (lançado depois, com a data certa) não abre meses vazios no gráfico
    const inicioPos = (L, nada = '9999-12-31') => L.filter(m => !['dividendo', 'jcp', 'rendimento'].includes(m.tipo)).reduce((x, m) => m.data < x ? m.data : x, nada);
    // rendimentos de um ativo nos últimos 12 meses (dividendos, JCP e rendimentos de FII), em moeda do ativo
    const prov12m = id => { const lim = new Date(Date.now() - 365 * 864e5).toLocaleDateString('sv-SE', BRT); return DB.movs.filter(m => m.ativo_id === id && ['dividendo', 'jcp', 'rendimento'].includes(m.tipo) && m.data >= lim).reduce((a, m) => a + Number(m.valor || 0), 0); };

    // proventos de FIIs e ações: cotas que você tinha na data com × valor anunciado na B3 (a conta mora em mod-proventos.js)
    const dBR = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '—';
    const temEvento = () => !DB.movs.length || 'evento' in DB.movs[0];   // coluna da migração 0027; sem ela, tudo segue no modo "Lançar"
    const provAuto = () => temEvento() && !!PREFS.provAuto;
    const provHoje = () => new Date().toLocaleDateString('sv-SE', BRT);
    function proventosCalc() {
        return window.LXProv.calcular({ ativos: DB.ativos, movs: DB.movs, fundos: (PUB.fiip && PUB.fiip.fundos) || {}, acoes: (PUB.acap && PUB.acap.acoes) || {}, hoje: provHoje(), apagados: new Set([...(DB.provApag || []), ...(PREFS.provFora || [])]) });
    }
    // o que falta lançar ou ainda vai pagar (Central, Central de alertas e a página Proventos)
    function sugestoesFII() {
        return proventosCalc().filter(x => ['lancar', 'receber', 'semdata'].includes(x.estado)).map(x => Object.assign(x, { futuro: x.estado !== 'lancar' }));
    }
    async function gravarProvento(x) {
        const reg = window.LXProv.registro(x);
        if (!temEvento()) { delete reg.evento; delete reg.origem; }
        const { error } = await sb.from('pro_movimentacoes').insert(reg);
        if (error && !/duplicate|assinatura|evento_unico/i.test(error.message)) throw error;   // outro aparelho lançou antes: está certo
        return !error;
    }
    // o que você apagou não volta sozinho: a chave da parcela fica no histórico do banco
    async function lerApagados() {
        if (!temEvento()) return;
        const { data, error } = await sb.from('pro_mov_historico').select('antes').eq('acao', 'delete').not('antes->>evento', 'is', null).limit(2000);
        if (error) throw error;
        DB.provApag = new Set((data || []).map(x => x.antes).filter(a => a && a.evento).map(a => `${a.carteira_id}|${a.ativo_id}|${a.evento}`));
    }
    /* Lançamento automático: roda depois de cada tela e quando os dados públicos se renovam; sem nada a lançar, só faz a conta.
       Só com a chave ligada por você (PREFS.provAuto) e com o histórico de apagados lido. */
    let provRodando = false, provErro = 0;
    const digitando = () => !!document.querySelector('#main input:not([type=checkbox]):focus, #main textarea:focus, #main select:focus');
    async function autoProventos() {
        if (provRodando || !provAuto() || DB.erro || provErro > 2 || digitando()) return;
        provRodando = true;
        try {
            const falta = () => proventosCalc().filter(x => x.estado === 'lancar' || x.atualizar);
            if (!falta().length) return;
            await lerApagados();   // sempre relido antes de gravar: outro aparelho pode ter apagado
            await carregarPatrimonio();
            const L = falta(); let novos = [], mud = 0;
            for (const x of L) {
                if (x.atualizar) {
                    const { error } = await sb.from('pro_movimentacoes').update({ valor: x.total, observacao: window.LXProv.texto(x) }).eq('id', x.mov.id).eq('origem', 'automatico'); if (error) throw error; mud++;
                } else if (await gravarProvento(x)) novos.push(x);
            }
            if (!novos.length && !mud) return;
            await carregarPatrimonio(); if (!digitando()) await render();
            const t = novos.reduce((a, x) => a + x.total, 0);
            avisoPrefs(novos.length ? `${novos.length === 1 ? 'Provento lançado' : novos.length + ' proventos lançados'}: ${brl(t)}` : 'Proventos atualizados pelas suas cotas', true);
        } catch (e) { provErro++; console.warn('proventos', e); }
        finally { provRodando = false; }
    }
    const provOpc = () => ({ ligado: provAuto(), pronto: temEvento(), din: v => brl(v), esc, atualizado: [PUB.fiip, PUB.acap].map(x => x && x.atualizado_em).filter(Boolean).sort()[0] || '',
        vazios: DB.ativos.filter(a => a.classe === 'acao' && a.moeda !== 'USD' && ((DB.pos.get(a.id) || {}).qtd || 0) > 0 && ((PUB.acap && PUB.acap.sem_lista) || []).includes(a.codigo.toUpperCase())).map(a => a.codigo) });
    function painelProventos(sempre) {
        const L = proventosCalc(), abertos = L.filter(x => x.estado === 'conferir' || (x.estado === 'lancar' && !provAuto()));
        return sempre || abertos.length ? window.LXProv.painelHTML(L, provOpc()) : '';
    }
    function ligarProventos() {
        const fim = async () => { await carregarPatrimonio(); render(); };
        const pega = k => proventosCalc().find(x => `${x.cid}|${x.a.id}|${x.chave}` === k && !x.mov);
        document.querySelectorAll('#main [data-prov]').forEach(b => b.onclick = async () => { b.disabled = true; try { const x = pega(b.dataset.prov); if (x) await gravarProvento(x); await fim(); } catch (e) { alertar(e.message); b.disabled = false; } });
        document.querySelectorAll('#main [data-prov-fora]').forEach(b => b.onclick = () => { PREFS.provFora = [...(PREFS.provFora || []), b.dataset.provFora].slice(-300); salvarPrefs(true); render(); });
        const t = $('pv-todos'); if (t) t.onclick = async () => { t.disabled = true; try { for (const x of proventosCalc().filter(y => y.estado === 'lancar')) await gravarProvento(x); await fim(); } catch (e) { alertar(e.message); t.disabled = false; } };
        const l = $('pv-liga'); if (l) l.onchange = () => { PREFS.provAuto = l.checked; provErro = 0; salvarPrefs(true); render(); };
    }

    // preço atual em reais (USD convertido pelo dólar do fechamento do site); null = sem cotação
    const precoBRL = id => { const c = DB.cot[id], a = ativoPor(id); if (!c || !c.preco) return null; return a && a.moeda === 'USD' ? (usdbrl() ? c.preco * usdbrl() : null) : c.preco; };
    /* 22/12/2026: Brasil (R$) e EUA (US$) são blocos separados. Nas telas da carteira um bloco nunca soma com o outro:
       o bloco Brasil mostra só ativos em real e o bloco EUA só ativos em dólar, em dólar (sem conversão).
       Fora dessas telas (Lançamentos, IR, Câmbio, Relatórios, Ficha do ativo) nada muda. */
    const ROTAS_BLOCO = ['visao', 'patrimonio', 'consolidacao', 'ativos', 'rentabilidade', 'analise', 'metas', 'dividendos'];
    const BLOCO_NOME = { BR: 'Brasil', US: 'EUA' };
    const blocoDe = a => a && a.moeda === 'USD' ? 'US' : 'BR';
    const blocoAtivo = () => ROTAS_BLOCO.includes(rota()) ? (PREFS.bloco === 'US' ? 'US' : 'BR') : null;
    const naBloco = (a, B = blocoAtivo()) => !B || blocoDe(a) === B;
    const temUS = () => DB.ativos.some(a => a.moeda === 'USD' && (DB.pos.get(a.id) || {}).qtd > 0);
    const dinB = (v, B, d = 2) => v == null || !isFinite(v) ? '—' : (B === 'US' ? 'US$ ' : 'R$ ') + num(v, d);
    const din = (v, d = 2) => dinB(v, blocoAtivo(), d);
    const fxB = (a, B) => a && a.moeda === 'USD' ? (B === 'US' ? 1 : (usdbrl() || null)) : 1;
    const precoB = (id, B) => { const c = DB.cot[id], a = ativoPor(id); if (B === 'US' && a && a.moeda === 'USD') return c && c.preco ? c.preco : null; return precoBRL(id); };
    const fx = a => fxB(a, blocoAtivo());
    // ativo de bolsa com posição aberta e sem cotação hoje: fica pelo custo ou valor informado em TODOS os meses
    // (antes o passado usava o histórico de preço e o mês atual o custo, e a rentabilidade saía inventada)
    const semCotHoje = (id, B) => { const a = ativoPor(id); return !!a && (COTAVEL.includes(a.classe) || COTAVEL_US.includes(a.classe)) && (DB.pos.get(id) || {}).qtd > 0 && precoB(id, B) == null; };
    // movimentações e preço mensal de um bloco (base da evolução, da rentabilidade e das metas)
    function baseSerie(H, B, atual) {
        const fxMes = mes => B === 'US' ? 1 : (H.px['BRL=X'] || {})[mes] || usdbrl();
        const movs = DB.movs.filter(m => naBloco(ativoPor(m.ativo_id) || {}, B)).map(m => { const a = ativoPor(m.ativo_id); return a && a.moeda === 'USD' && B !== 'US' ? Object.assign({}, m, { fx: fxMes(m.data.slice(0, 7)) }) : m; });
        const precoMes = (id, mes) => { const a = ativoPor(id); if (!a || semCotHoje(id, B)) return null; if (mes === atual) { const p = precoB(id, B); if (p != null) return p; }
            if (COTAVEL.includes(a.classe)) return (H.px[a.codigo.toUpperCase() + '.SA'] || {})[mes] ?? null;
            if (a.classe === 'previdencia') return precoPrevMes(a, mes);
            if (COTAVEL_US.includes(a.classe)) { const p = (H.px[symUS(a)] || {})[mes], f = fxMes(mes); return p != null && f ? p * escUS(a.id) * f : null; } return null; };
        return { movs, precoMes };
    }
    function blocoBarra() {
        const B = blocoAtivo(); if (!B) return '';
        return `<div class="bloco-bar" role="group" aria-label="Bloco da carteira"><div class="seg">${['BR', 'US'].map(k => `<button type="button" data-bloco="${k}" class="${k === B ? 'on' : ''}" aria-pressed="${k === B}">${BLOCO_NOME[k]} <small>${k === 'US' ? 'US$' : 'R$'}</small></button>`).join('')}</div>
            <span class="small muted">${B === 'US' ? 'Só ativos em dólar, em dólar. Nunca soma com o Brasil.' : 'Só ativos em real. Nunca soma com os EUA.'}</span></div>`;
    }
    function resumoPat(Bx) {
        const B = Bx === undefined ? blocoAtivo() : Bx;
        let custo = 0, mercado = 0, realizado = 0, proventos = 0, semCot = 0, erros = [], velhos = [];
        const porClasse = {}, porMoeda = {}, porCarteira = {}, linhas = [];
        for (const p of DB.pos.values()) {
            const a = ativoPor(p.ativo_id); if (!a || !naBloco(a, B)) continue;
            const f = fxB(a, B); if (f == null) { erros.push(`${a.codigo}: sem dólar para converter`); continue; }
            realizado += p.realizado * f; proventos += p.proventos * f;
            p.erros.forEach(e => erros.push(`${a.codigo} · ${e}`));
            if (p.qtd <= 0) continue;
            const pr = precoB(a.id, B), cst = p.custo * f, inf = pr == null && p.valorInformado != null ? p.valorInformado * f : null;
            const val = pr != null ? p.qtd * pr : inf != null ? inf : cst;
            if (pr == null && inf == null) semCot++;
            if (inf != null) { const dias = Math.round((Date.now() - new Date(p.avaliacao.data + 'T12:00:00-03:00')) / 864e5); if (dias > 45) velhos.push(`${a.codigo} (há ${dias} dias)`); }
            custo += cst; mercado += val;
            porClasse[a.classe] = (porClasse[a.classe] || 0) + val; porMoeda[a.moeda] = (porMoeda[a.moeda] || 0) + val;
            Object.entries(p.porCarteira).forEach(([cid, q]) => { if (q > 0) porCarteira[cid] = (porCarteira[cid] || 0) + val * q / p.qtd; });
            linhas.push({ a, p, pr, cst, val, inf });
        }
        return { bloco: B, custo, mercado, realizado, proventos, semCot, velhos, erros, porClasse, porMoeda, porCarteira, linhas: linhas.sort((x, y) => y.val - x.val) };
    }
    const barras = (obj, nomes, total) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div style="display:grid;grid-template-columns:minmax(0,9rem) 1fr 4.5rem;gap:10px;align-items:center;margin:7px 0">
        <span class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(nomes(k))}</span><span style="height:8px;background:var(--surface);border-radius:2px;position:relative"><span style="position:absolute;inset:0 auto 0 0;width:${(v / total * 100).toFixed(1)}%;background:var(--gold);border-radius:2px"></span></span><span class="num small" style="text-align:right">${num(v / total * 100, 1)}%</span></div>`).join('');

    // mercado em blocos de calor da Visão geral: os mesmos números da faixa do topo, com a data ou a hora quando não são de agora
    function calorHTML() {
        const T = daB3().map(x => [x.nome + (x.prov ? ' prov.' : ''), x.preco, x.v, x.de || x.quando]);
        foraDaFaixa().forEach(x => T.push([x.nome.replace(' (Brasil em NY)', ''), x.preco, x.v, x.quando]));
        const corC = v => { const a = Math.min(1, Math.abs(v || 0) / 3); return (v || 0) >= 0 ? `rgba(47,191,138,${(.14 + a * .55).toFixed(2)})` : `rgba(240,82,91,${(.14 + a * .55).toFixed(2)})`; };
        return T.map(([n, v, p, q]) => `<a class="m-tile" href="#/premarket" style="background:${corC(p)}"><span class="n">${esc(n)}${q ? ` <small>${esc(q)}</small>` : ''}</span><span class="v">${v}</span><span class="p">${pct(p)}</span></a>`).join('') || '<p class="muted small">Sem dados agora.</p>';
    }

    /* ---------- páginas ---------- */
    const paginas = {
        visao() {
            const per = PREFS.visaoPer || 'Máx.', BV = blocoAtivo() || 'BR', moe = BV === 'US' ? 'USD' : 'BRL', cv = v => v;   // bloco Brasil em R$, bloco EUA em US$ (nunca somados)
            const din = (v, d = 2) => v == null || !isFinite(v) ? '—' : (moe === 'USD' ? 'US$ ' : 'R$ ') + num(cv(v), d);
            const rp = DB.movs.length ? resumoPat() : null;
            let hoje = 0, baseH = 0; if (rp) rp.linhas.forEach(l => { const c = DB.cot[l.a.id]; if (c && c.var != null && l.pr) { hoje += l.val * c.var / 100 / (1 + c.var / 100); baseH += l.val; } });
            const agora = new Date(), dataTxt = agora.toLocaleDateString('pt-BR', Object.assign({ weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }, BRT)) + ' · ' + agora.toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BRT));
            // mercado em blocos de calor
            const P = PUB;
            // agenda: próximo evento com horário
            const hojeISO = new Date().toLocaleDateString('sv-SE', BRT), evs = ((P.cal && P.cal.eventos) || []).filter(e => e.data >= hojeISO && (e.importancia || 0) >= 2);
            const quando = e => { const m = String(e.hora || '').match(/(\d{1,2})h(\d{2})?/); return m ? new Date(`${e.data}T${m[1].padStart(2, '0')}:${m[2] || '00'}:00-03:00`) : null; };
            const prox = evs.find(e => { const q = quando(e); return q && q > agora; }), resto = evs.filter(e => e !== prox).slice(0, 3);
            const total = rp ? rp.mercado || 1 : 1, CL = rp ? Object.entries(rp.porClasse).sort((a, b) => b[1] - a[1]) : [];
            const AZ = ['linear-gradient(160deg,#1E4E86,#16365C)', 'linear-gradient(160deg,#2B3F7A,#1F2D57)', 'linear-gradient(160deg,#3B2F6E,#2A2150)', 'linear-gradient(160deg,#4A2E5E,#331F42)', 'linear-gradient(160deg,#3A3A52,#26263A)', 'linear-gradient(160deg,#2E4A55,#1F333B)'];
            const big = CL.slice(0, 2), rest = CL.slice(2);
            const tree = CL.length ? `<div class="m-tree" style="grid-template-columns:${[...big.map(c => c[1]), rest.reduce((a, c) => a + c[1], 0)].filter(v => v > 0).map(v => (v / total * 100).toFixed(1) + 'fr').join(' ')};grid-template-rows:repeat(${Math.max(1, rest.length)},1fr)">
                ${big.map((c, k) => `<div style="grid-row:1 / -1;background:${AZ[k]}"><b>${esc(CLASSES[c[0]] || c[0])}</b><span>${num(c[1] / total * 100, 1)}%</span></div>`).join('')}${rest.map((c, k) => `<div style="background:${AZ[k + 2] || AZ[5]}"><b>${esc(CLASSES[c[0]] || c[0])}</b><span>${num(c[1] / total * 100, 1)}%</span></div>`).join('')}</div>` : '<div class="empty">Calculada das suas posições.</div>';
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Visão geral</em></h1><span class="small muted mono" style="margin-left:auto">${esc(dataTxt)}</span></div>
            <div id="vs-resumo"></div>${dadoParadoHTML()}${irpfCardHTML()}${paradasHTML()}
            <div class="mesa${(() => { const { iso, min } = PG.agora(), s = PG.sessao(iso); return s && min >= s.abreFut - 10 && min <= 1095 ? ' em-pregao' : ''; })()}">
                <section class="panel m8 vs-pat">
                    ${rp ? `<div style="display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 26px">
                        <div><div class="small muted" style="letter-spacing:.12em;text-transform:uppercase;margin-bottom:6px">Patrimônio · ${BLOCO_NOME[BV]}</div><div class="m-big num pv"><small>${moe === 'USD' ? 'US$' : 'R$'}</small>${num(cv(rp.mercado), 2)}</div></div>
                        <div class="m-delta"><div><span>Hoje</span><b class="pv ${cls(hoje)}">${baseH ? din(hoje) + ' · ' + pct(hoje / (baseH - hoje) * 100) : '—'}</b></div><div><span>No período</span><b id="vs-rent">…</b></div><div><span>CDI no período</span><b id="vs-cdi" class="muted">…</b></div><div><span>Resultado total</span><b class="pv ${cls(rp.mercado - rp.custo + rp.realizado)}">${din(rp.mercado - rp.custo + rp.realizado)}</b></div></div>
                        <div class="seg" id="vs-per" style="margin-left:auto">${['1D', '5D', '15D', '1M', '3M', '6M', 'YTD', '1A', 'Máx.'].map(x => `<button type="button" data-vper="${x}" class="${x === per ? 'on' : ''}">${x}</button>`).join('')}</div></div>
                    <div class="m-leg"><span><i style="background:var(--dado,#4FA3F7)"></i>Patrimônio</span><span><i style="background:var(--faint,#5C6577)"></i>Aportes</span><span><i style="background:var(--dado2,#9B7BF2)"></i>Se tudo estivesse no CDI</span></div>
                    <div class="m-graf" id="vs-graf"><div class="m-tip" id="vs-tip"></div><p class="muted small">Carregando o histórico…</p></div>`
                    : `<h2>Patrimônio</h2><div class="empty">Lance a primeira compra em <a href="#/movimentacoes">Movimentações</a> ou importe uma planilha em <a href="#/importacao">Importação</a>.</div>`}
                </section>
                <section class="panel m4" id="vs-dia"><h2>Seu dia de trader <span class="src">WIN · WDO</span></h2><p class="muted small">Carregando o diário…</p></section>
                <section class="panel m3"><h2>Próximo evento <span class="src">AGENDA</span></h2>
                    ${prox ? `<div><div class="m-quando" id="vs-cont" data-alvo="${quando(prox).getTime()}">--:--:--</div><div style="margin-top:6px;font-weight:600">${esc(prox.evento.replace(/\s*\([^)]*\)/g, ''))}</div><div class="small muted">${esc(prox.data.slice(8, 10))}/${esc(prox.data.slice(5, 7))} ${esc(prox.hora || '')} · ${esc(prox.pais || '')}${prox.nota ? ' · ' + esc(prox.nota.slice(0, 90)) + (prox.nota.length > 90 ? '…' : '') : ''}</div></div>` : '<p class="muted small">Sem evento com horário marcado nos próximos dias.</p>'}
                    <div class="m-lista">${resto.map(e => `<div><span class="num muted">${esc(e.data.slice(8, 10))}/${esc(e.data.slice(5, 7))}</span><span>${esc(e.evento.replace(/\s*\([^)]*\)/g, '').slice(0, 48))}</span><span class="m-imp ${(e.importancia || 0) >= 3 ? 'a' : 'm'}">${(e.importancia || 0) >= 3 ? 'ALTO' : 'MÉDIO'}</span></div>`).join('')}</div></section>
                <section class="panel m5 vs-mkt"><h2>Mercado <span class="src">${P.amp ? `${P.amp.sobem} sobem · ${P.amp.caem} caem` : ''}</span></h2>
                    <div class="m-calor">${calorHTML()}</div></section>
                <section class="panel m4" id="vs-al"><h2>Alertas <span class="src"><a href="#/alertas">ver todos</a></span></h2><p class="muted small">Carregando…</p></section>
                <section class="panel m7"><h2>Posições <span class="src">${rp ? rp.linhas.length + ' ATIVO(S) · POR PESO' : ''}</span></h2>
                    ${rp && rp.linhas.length ? `<div style="overflow-x:auto"><table><thead><tr><th>Ativo</th><th class="r">Peso</th><th class="r">Valor</th><th class="r">Dia</th><th class="r">Resultado</th><th class="r">30 dias</th></tr></thead><tbody>
                    ${rp.linhas.slice(0, 8).map(l => { const c = DB.cot[l.a.id]; return `<tr><td><a class="mono" style="font-weight:700;text-decoration:none" href="#/movimentacoes?ativo=${l.a.id}">${esc(l.a.codigo)}</a><div class="muted small">${esc(CLASSES[l.a.classe] || l.a.classe)}</div></td>
                        <td class="r"><div class="m-peso"><span class="num">${num(l.val / total * 100, 1)}%</span><i><em style="width:${Math.min(100, l.val / total * 100 * 2.2).toFixed(1)}%"></em></i></div></td><td class="r num pv">${din(l.val)}</td>
                        <td class="r num ${cls(c && c.var)}">${c && c.var != null ? pct(c.var) : '—'}</td><td class="r num ${cls(l.val - l.cst)}">${l.cst ? pct((l.val / l.cst - 1) * 100) : '—'}</td><td class="r" data-spark="${esc(l.a.id)}"></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="empty">Suas posições aparecem aqui.</div>'}</section>
                <section class="panel m5"><h2>Alocação <span class="src">POR CLASSE</span></h2>${tree}<h2 style="margin-top:4px">Desempenho em 12 meses</h2><div class="m-bench" id="vs-bench">${rp ? '<p class="muted small">Carregando…</p>' : '<div class="empty">Aparece com as suas movimentações.</div>'}</div></section>
            </div>
            <section class="panel vs-pregao" id="vs-pregao" style="margin-top:14px" hidden></section>
            <section class="panel vs-news" id="vs-news" style="margin-top:14px"><h2>Manchetes de agora <span class="src">TOQUE EM <b>PERGUNTAR</b> PARA O LECTNEX AI EXPLICAR</span></h2><p class="muted small">Carregando…</p></section>
            ${rp ? calendarioHTML() : ""}`;
        },
        patrimonio() {
            if (DB.erro) return `<div class="alert">Erro ao ler o banco: ${esc(DB.erro.message)}</div>`;
            const r = resumoPat(), total = r.mercado || 1, nr = r.mercado - r.custo;
            const k = (lbl, v, sub, c) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val pv ${c || ''}">${v}</div><div class="sub">${sub}</div></div></div>`;
            if (!DB.movs.length && window.LXPRO_CARTEIRA) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Patrimônio</em></h1></div>${window.LXPRO_CARTEIRA.assistenteHTML(CTX)}`;
            if (!DB.movs.length) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Patrimônio</em></h1></div>${window.LXVazio('patrimonio', 'Comece pelo cadastro', 'Escolha (ou crie) a carteira e o ativo em Movimentações e lance o saldo inicial ou as compras. O patrimônio, o preço médio e o resultado são calculados daí, nunca digitados.', '#/movimentacoes', 'Abrir Movimentações')}`;
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Patrimônio</em></h1></div>
            ${window.LXPRO_CARTEIRA ? window.LXPRO_CARTEIRA.assistenteHTML(CTX) + window.LXPRO_CARTEIRA.alertaSetorHTML(CTX) + window.LXPRO_CARTEIRA.resumoTopoHTML(CTX) : ''}
            ${DB.cortado ? `<div class="alert" style="margin-top:14px">Só as ${num(DB.movs.length, 0)} movimentações mais recentes foram lidas. As posições, o preço médio e o IR podem estar incompletos.</div>` : ''}
            ${r.erros.length ? `<div class="alert" style="margin-top:14px">${r.erros.map(esc).join('<br>')}</div>` : ''}
            ${r.semCot ? `<div class="note" style="margin-top:14px">${r.semCot} ativo(s) ainda pelo custo, sem cotação nem valor informado. Em <a href="#/ativos">Meus ativos</a>, use <b>Atualizar valor</b> com o saldo do extrato.</div>` : ''}
            ${r.velhos.length ? `<div class="note" style="margin-top:8px">Valor informado antigo: ${r.velhos.map(esc).join(', ')}. Atualize com o extrato mais recente.</div>` : ''}
            <div class="rs-ph" style="margin:22px 0 0"><h2 style="margin:0;font-size:18px">Meus ativos <span class="muted" style="font-weight:400">(${r.linhas.length})</span></h2><a class="small" href="#/ativos">ver posições completas →</a></div>
            ${window.LXPRO_CARTEIRA ? window.LXPRO_CARTEIRA.gruposHTML(CTX, r.linhas, false) : ''}
            <div class="grid g2" style="margin-top:14px">
                <div class="panel"><h2>Por classe</h2>${barras(r.porClasse, k2 => CLASSES[k2] || k2, total)}</div>
                <div class="panel"><h2>Por carteira</h2>${barras(r.porCarteira, id => (DB.carteiras.find(c => c.id === id) || {}).nome || '?', total)}</div>
            </div>
            <div id="meta" class="panel" style="margin-top:14px"><h2>Meta de patrimônio</h2><p class="muted small">Calculando…</p></div>
            <div id="rebal" class="panel" style="margin-top:14px"></div>
            <div id="evo" class="panel" style="margin-top:14px"><h2>Evolução patrimonial</h2><p class="muted small">Carregando o histórico de cotações…</p></div>
            ${(() => { const fiis = r.linhas.filter(l => l.a.classe === 'fii'); if (!fiis.length) return ''; const tv = fiis.reduce((a, l) => a + l.val, 0), tc = fiis.reduce((a, l) => a + l.cst, 0), tr = fiis.reduce((a, l) => a + prov12m(l.a.id), 0);
                return `<div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Fundos imobiliários (FIIs) <span class="src">${fiis.length} FII(s) · ${num(tv / total * 100, 1)}% DO PATRIMÔNIO</span></h2>
                <table><thead><tr><th>FII</th><th class="r">Cotas</th><th class="r">Preço médio</th><th class="r">Cotação</th><th class="r">Valor</th><th class="r">Rendimentos 12m</th><th class="r">Yield on cost 12m</th><th class="r">% dos FIIs</th></tr></thead><tbody>
                ${fiis.map(({ a, p, pr, cst, val }) => { const rd = prov12m(a.id); return `<tr><td><a class="mono" style="font-weight:700;text-decoration:none" href="#/movimentacoes?ativo=${a.id}">${esc(a.codigo)}</a>${a.nome ? `<div class="muted small">${esc(a.nome)}</div>` : ''}</td><td class="r num pv">${num(p.qtd, 0)}</td><td class="r num pv">${num(p.pm, 2)}</td><td class="r num">${pr != null ? num(pr, 2) : '<span class="muted small">sem cotação</span>'}</td><td class="r num pv">${din(val)}</td><td class="r num pv">${rd ? din(rd) : '—'}</td><td class="r num">${rd && cst ? pct(rd / cst * 100) : '—'}</td><td class="r num">${num(val / (tv || 1) * 100, 1)}%</td></tr>`; }).join('')}
                <tr><td><b>Total</b></td><td></td><td></td><td></td><td class="r num pv"><b>${din(tv)}</b></td><td class="r num pv"><b>${tr ? din(tr) : '—'}</b></td><td class="r num"><b>${tr && tc ? pct(tr / tc * 100) : '—'}</b></td><td></td></tr></tbody></table>
                <p class="small muted" style="margin:10px 0 0">Rendimentos = os que você lançou (tipo "Rendimento (FII)") nos últimos 12 meses. Yield on cost = rendimentos ÷ custo das cotas. Não é projeção.</p></div>`; })()}
            ${blocoAtivo() === 'US' ? '' : painelProventos()}`;
        },
        ativos() {
            const r0 = resumoPat(), fc = new URLSearchParams(location.hash.split('?')[1] || '').get('classe');
            const r = Object.assign({}, r0, { linhas: r0.linhas.filter(l => !fc || l.a.classe === fc) });
            const chips = [...new Set(r0.linhas.map(l => l.a.classe))];
            if (!r.linhas.length) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Meus ativos</em></h1></div>${window.LXVazio('ativos', 'Nenhuma posição aberta', 'Lance compras e o saldo inicial em Movimentações e cada ativo aparece aqui com preço médio, resultado e peso na carteira.', '#/movimentacoes', 'Lançar movimentação')}`;
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Meus ativos</em></h1>
                ${chips.length > 1 ? `<div class="seg"><button class="${fc ? '' : 'on'}" data-go-h="#/ativos">Todos</button>${chips.map(c => `<button class="${fc === c ? 'on' : ''}" data-go-h="#/ativos?classe=${c}">${esc(CLASSES[c])}</button>`).join('')}</div>` : ''}</div>
            ${!fc && window.LXPRO_CARTEIRA ? window.LXPRO_CARTEIRA.destaquesHTML(CTX) : ''}
            ${window.LXPRO_CARTEIRA && !fc ? `<div class="seg" style="margin:0 0 4px"><button type="button" data-vis-pos="grupos" class="${(PREFS.visPos || 'grupos') === 'grupos' ? 'on' : ''}">Por classe</button><button type="button" data-vis-pos="tabela" class="${PREFS.visPos === 'tabela' ? 'on' : ''}">Tabela completa</button></div>` : ''}
            ${window.LXPRO_CARTEIRA && !fc && (PREFS.visPos || 'grupos') === 'grupos' ? window.LXPRO_CARTEIRA.gruposHTML(CTX, r.linhas, true) : ''}
            <div class="panel" style="overflow-x:auto;${window.LXPRO_CARTEIRA && !fc && (PREFS.visPos || 'grupos') === 'grupos' ? 'display:none' : ''}"><table><thead><tr><th>Ativo</th><th>Classe</th><th class="r">Qtd.</th><th class="r">Preço médio</th><th class="r">Custo</th><th class="r">Cotação</th><th class="r">Valor</th><th class="r">Resultado</th><th class="r">% carteira</th></tr></thead><tbody>
            ${r.linhas.map(({ a, p, pr, cst, val, inf }) => { const res = val - cst, c = DB.cot[a.id]; return `<tr><td><a href="#/movimentacoes?ativo=${a.id}" class="mono" style="font-weight:700;text-decoration:none">${esc(a.codigo)}</a>${nomeAtivo(a) ? `<div class="muted small">${esc(nomeAtivo(a))}</div>` : ''}</td><td class="small">${esc(CLASSES[a.classe])}${a.moeda === 'USD' ? ' · USD' : ''}</td>
                <td class="r num pv">${num(p.qtd, p.qtd % 1 ? 4 : 0)}</td><td class="r num pv">${num(p.pm, 2)}</td><td class="r num pv">${din(cst)}</td>
                <td class="r num">${pr != null ? `${num(c.preco, 2)}<div class="muted small">${esc(c.fonte || '')}</div>` : `${inf != null ? `<span class="small">informado ${esc(p.avaliacao.data.slice(8, 10))}/${esc(p.avaliacao.data.slice(5, 7))}</span><br>` : '<span class="muted small">sem cotação</span><br>'}${pareceUS(a) ? `<a class="small gold" href="#" data-viraus="${a.id}">É dos EUA? Corrigir</a><br>` : ''}<a class="small" href="#/movimentacoes?novo=avaliacao&cod=${encodeURIComponent(a.codigo)}">Atualizar valor</a>`}</td>
                <td class="r num pv">${din(val)}</td><td class="r num pv ${pr != null || inf != null ? cls(res) : 'muted'}">${pr != null || inf != null ? `${din(res)}<div class="small">${pct(cst ? res / cst * 100 : 0)}</div>` : '—'}</td><td class="r num">${num(val / (r.mercado || 1) * 100, 1)}%</td></tr>`; }).join('')}
            </tbody></table></div>
            <p class="small muted" style="margin-top:10px">Preço médio ponderado com taxas, somando todas as carteiras. Sem cotação pública (renda fixa, previdência, EUA por enquanto): vale o último valor que você informou (saldo do extrato); sem ele, entra pelo custo, sem inventar rendimento.</p>`;
        },
        movimentacoes() {
            const filtro = new URLSearchParams(location.hash.split('?')[1] || '').get('ativo');
            const lista = DB.movs.filter(m => !filtro || m.ativo_id === filtro).slice(0, 400);
            const opCart = DB.carteiras.map(c => `<option value="${c.id}">${esc(c.nome)}${c.instituicao ? ' · ' + esc(c.instituicao) : ''}</option>`).join('');
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Movimentações</em></h1></div>
            <div class="panel" id="imp" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
                <div><h2 style="margin:0">Importar extrato da B3</h2><p class="small muted" style="margin:4px 0 0">Área do Investidor da B3 → Extratos → <b>Negociação</b> (compras e vendas) e <b>Movimentação</b> (proventos e Tesouro Direto), em Excel. Também aceita <b>notas de aplicação e resgate</b> de CDB, LCI e LCA em PDF (ex.: C6), várias de uma vez. Os arquivos são lidos no seu aparelho e você confere tudo antes de gravar.</p></div>
                <label class="btn btn-gold" style="cursor:pointer">Escolher arquivos<input id="imp-arq" type="file" accept=".xlsx,.csv,.pdf" multiple hidden></label></div>
                <div id="imp-res"></div></div>
            <div class="panel" id="pr" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
                <div><h2 style="margin:0">Lançar pelo print</h2><p class="small muted" style="margin:4px 0 0">Print da tela de posições do app da corretora (Ágora, C6, WeBull, Fidelity…). A leitura é feita <b>no seu aparelho</b>: a imagem não sai dele. Você confere e corrige tudo antes de gravar.</p></div>
                <label class="btn btn-gold" style="cursor:pointer">Escolher prints<input id="pr-arq" type="file" accept="image/*" multiple hidden></label></div>
                <div id="pr-res"></div></div>
            <div class="grid g2">
            <form id="mv-form" class="panel" autocomplete="off"><h2 id="mv-tit">Nova movimentação</h2>
                <div class="fgrid">
                    <label>Carteira<select id="mv-cart" required>${opCart}<option value="__nova">+ nova carteira…</option></select></label>
                    <label id="mv-nc-l" hidden>Nome da nova carteira<input id="mv-nc" maxlength="60" placeholder="Ex.: Toro · ações"></label>
                    <label id="mv-ni-l" hidden>Instituição<input id="mv-ni" maxlength="60" placeholder="Ex.: Santander Toro"></label>
                    <label>Ativo (código)<input id="mv-cod" required maxlength="40" list="mv-cods" placeholder="PETR4, HGLG11, Tesouro IPCA 2035…" style="text-transform:uppercase"></label>
                    <p id="mv-id" class="small muted full" style="margin:-4px 0 0"></p>
                    <datalist id="mv-cods">${DB.ativos.map(a => `<option value="${esc(a.codigo)}">`).join('')}</datalist>
                    <label id="mv-cl-l" hidden>Classe (ativo novo)<select id="mv-cl">${Object.entries(CLASSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
                    <label id="mv-mo-l" hidden>Moeda<select id="mv-mo"><option>BRL</option><option>USD</option></select></label>
                    <div id="mv-rf" class="full rf-bloco" hidden><div class="rf-tit">Dados da renda fixa <span class="muted">(dá para editar depois em Renda fixa)</span></div><div class="fgrid">
                        <label>Indexador<select id="mv-rf-idx"><option value="">—</option><option value="cdi">% do CDI</option><option value="ipca">IPCA +</option><option value="igpm">IGP-M +</option><option value="pre">Prefixado</option><option value="selic">Selic +</option><option value="outro">Outro</option></select></label>
                        <label>Taxa<input id="mv-rf-taxa" type="number" step="0.01" min="0" inputmode="decimal" placeholder="110 (CDI) · 6,2 (IPCA+)"></label>
                        <label>Vencimento<input id="mv-rf-venc" type="date"></label>
                        <label>Emissor<input id="mv-rf-emi" maxlength="80" placeholder="Banco, empresa ou Tesouro"></label>
                        <label>Liquidez<select id="mv-rf-liq"><option value="">—</option><option value="diaria">Diária</option><option value="vencimento">No vencimento</option><option value="carencia">Com carência</option></select></label>
                        <label>Garantia do FGC<select id="mv-rf-fgc"><option value="">—</option><option value="true">Sim</option><option value="false">Não</option></select></label>
                    </div></div>
                    <label id="mv-rf-cnpj-l" class="full" hidden>CNPJ do fundo de previdência <span class="muted">(opcional: com ele o valor atualiza todo dia pela cota da CVM)</span><input id="mv-rf-cnpj" maxlength="120" list="lista-prev" inputmode="search" placeholder="Digite o nome do fundo ou o CNPJ"></label><datalist id="lista-prev"></datalist>
                    <label>Tipo<select id="mv-tipo">${Object.entries(TIPOS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
                    <label>Data<input id="mv-data" type="date" required value="${new Date().toLocaleDateString('sv-SE', BRT)}"></label>
                    <label class="q">Quantidade<input id="mv-q" type="number" step="any" min="0" inputmode="decimal"></label>
                    <label class="q">Preço unitário<input id="mv-p" type="number" step="any" min="0" inputmode="decimal"></label>
                    <label class="q">Taxas (corretagem, emolumentos)<input id="mv-t" type="number" step="0.01" min="0" value="0" inputmode="decimal"></label>
                    <label class="v" hidden>Valor recebido/pago (R$)<input id="mv-v" type="number" step="0.01" min="0" inputmode="decimal"></label>
                    <label class="f" hidden>Fator (1 vira quantos / quantos viram 1)<input id="mv-f" type="number" step="any" min="0" inputmode="decimal"></label>
                    <label class="full">Observação<input id="mv-o" maxlength="300"></label>
                </div>
                <div id="mv-msg" style="margin:10px 0 0"></div>
                <button class="btn btn-gold" id="mv-btn" type="submit" style="margin-top:10px">Gravar</button> <button class="btn btn-ghost" id="mv-cancel" type="button" style="margin-top:10px" hidden>Cancelar edição</button>
                <p class="small muted" style="margin:10px 0 0">Movimentação igual a uma já gravada (mesma carteira, ativo, data, tipo e valores) é recusada pelo banco. Tudo fica no histórico de alterações.</p>
            </form>
            <div class="panel" id="gc"><h2>Minhas carteiras</h2><p class="small muted" style="margin:0 0 8px">${DB.movs.length} movimentação(ões) · ${DB.ativos.length} ativo(s) · ${DB.carteiras.length} carteira(s)</p>
                ${filtro ? `<p class="note">Filtrando: <b>${esc((ativoPor(filtro) || {}).codigo)}</b> · <a href="#/movimentacoes">ver todas</a></p>` : ''}
                ${painelCarteiras()}</div>
            </div>
            ${painelProventos()}
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Lançamentos ${filtro ? '' : '(mais recentes)'}</h2>
            ${lista.length ? `<table><thead><tr><th>Data</th><th>Ativo</th><th>Tipo</th><th class="r">Qtd.</th><th class="r">Preço</th><th class="r">Valor</th><th class="r">Taxas</th><th>Carteira</th><th></th></tr></thead><tbody>
            ${lista.map(m => { const a = ativoPor(m.ativo_id) || {}; const c = DB.carteiras.find(x => x.id === m.carteira_id) || {}; return `<tr><td class="num">${esc(m.data.split('-').reverse().join('/'))}</td><td class="mono">${esc(a.codigo)}</td><td>${esc(TIPOS[m.tipo])} ${window.LXProv.selo(m)}${m.fator ? ` ×${num(m.fator, 2)}` : ''}${m.observacao ? `<div class="muted small">${esc(m.observacao.replace(/^Automático · /, ''))}</div>` : ''}</td>
                <td class="r num pv">${m.quantidade != null ? num(m.quantidade, m.quantidade % 1 ? 4 : 0) : ''}</td><td class="r num pv">${m.preco != null ? num(m.preco, 2) : ''}</td><td class="r num pv">${m.valor != null ? num(m.valor, 2) : ''}</td><td class="r num pv">${Number(m.taxas) ? num(m.taxas, 2) : ''}</td><td class="small">${esc(c.nome)}</td>
                <td class="r"><div style="display:flex;gap:4px;justify-content:flex-end"><button class="icon-btn" data-edit="${m.id}" title="Editar este lançamento" aria-label="Editar"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button><button class="icon-btn" data-del="${m.id}" title="Excluir este lançamento" aria-label="Excluir"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div></td></tr>`; }).join('')}
            </tbody></table>` : '<div class="empty">Nenhum lançamento ainda.</div>'}</div>`;
        },
        favoritos() {
            const L = favLista();
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Favoritos</em></h1></div>
            <form id="fv-form" class="panel" autocomplete="off" style="margin-bottom:14px"><h2>Adicionar ativo <span class="src">${L.length}/${FAV_MAX}</span></h2>
                <div class="fgrid"><label>Código<input id="fv-cod" required maxlength="12" placeholder="PETR4, HGLG11, AAPL…" style="text-transform:uppercase"></label>
                <label>Anotação (opcional)<input id="fv-nota" maxlength="140" placeholder="Ex.: comprar abaixo de 30"></label></div>
                <div id="fv-msg" style="margin-top:8px"></div><button class="btn btn-gold" type="submit" style="margin-top:8px">Adicionar</button>
                <p class="small muted" style="margin:10px 0 0">Ações, FIIs, ETFs e BDRs da B3 pelo código (PETR4, HGLG11) e ativos dos EUA pelo ticker (AAPL, VOO). A lista fica só na sua conta. Também dá para adicionar pela busca (Ctrl+K): digite o código e escolha "Adicionar aos favoritos".</p></form>
            <div id="fv-tab" class="panel" style="overflow-x:auto"><h2>Acompanhando</h2>${L.length ? '<p class="muted small">Carregando cotações…</p>' : '<div class="empty">Nenhum ativo na lista ainda. Adicione acima.</div>'}</div>`;
        },
        internacional() {
            const r = resumoPat(), us = r.linhas.filter(l => l.a.moeda === 'USD'), fxv = usdbrl();
            const k = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val pv">${v}</div><div class="sub">${sub}</div></div></div>`;
            const usd = v => v == null || !isFinite(v) ? '—' : 'US$ ' + num(v, 2);
            if (!us.length) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Internacional</em></h1></div>${window.LXVazio('exterior', 'Nenhuma posição em dólar', 'Em Movimentações, cadastre o ativo com a classe "Ações EUA", "ETFs EUA" ou "REITs" e moeda USD (ex.: AAPL, VOO, O) e lance a compra com o preço em dólar.', '#/movimentacoes', 'Lançar movimentação')}`;
            const totUSD = us.reduce((a, l) => a + (fxv ? l.val / fxv : 0), 0), totBRL = us.reduce((a, l) => a + l.val, 0), custoUSD = us.reduce((a, l) => a + l.p.custo, 0);
            const provUSD = us.reduce((a, l) => a + prov12m(l.a.id), 0);
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Internacional</em></h1></div>
            <div class="grid kpis">${k('Total em dólar', usd(totUSD), `${us.length} ativo(s)`)}${k('Em reais', brl(totBRL), 'só referência, pelo dólar de hoje')}${k('Resultado em dólar', usd(totUSD - custoUSD), custoUSD ? pct((totUSD - custoUSD) / custoUSD * 100) : '—')}${k('Dólar usado', fxv ? 'R$ ' + num(fxv, 4) : '—', esc(fxFonte()))}${k('Proventos 12m', usd(provUSD), 'dividendos lançados (US$)')}</div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Ativos em dólar <span class="src">COTAÇÃO YAHOO · ATRASO ~15 MIN</span></h2><table><thead><tr><th>Ativo</th><th>Classe</th><th class="r">Qtd.</th><th class="r">Preço médio</th><th class="r">Cotação</th><th class="r">Valor (US$)</th><th class="r">Valor (R$)</th><th class="r">Resultado (US$)</th><th class="r">Dia</th></tr></thead><tbody>
            ${us.map(({ a, p, pr, val }) => { const c = DB.cot[a.id], vu = fxv ? val / fxv : null, ru = vu != null ? vu - p.custo : null; return `<tr><td class="mono"><b>${esc(a.codigo)}</b>${a.nome ? `<div class="muted small">${esc(a.nome)}</div>` : ''}</td><td class="small">${esc(CLASSES[a.classe])}</td>
                <td class="r num pv">${num(p.qtd, p.qtd % 1 ? 4 : 0)}</td><td class="r num pv">${usd(p.pm)}</td><td class="r num">${c && c.preco ? usd(c.preco) : '<span class="muted small">sem cotação</span>'}</td>
                <td class="r num pv">${usd(vu)}</td><td class="r num pv">${brl(val)}</td><td class="r num pv ${pr != null ? cls(ru) : 'muted'}">${pr != null ? `${usd(ru)}<div class="small">${pct(p.custo ? ru / p.custo * 100 : 0)}</div>` : '—'}</td><td class="r num ${c ? cls(c.var) : ''}">${c && c.var != null ? pct(c.var) : '—'}</td></tr>`; }).join('')}
            </tbody></table>
            <p class="small muted" style="margin:10px 0 0">Preço médio e resultado em dólar (moeda do ativo). O valor em reais usa o dólar atual; o efeito do câmbio desde a compra entra quando você informar o câmbio de cada compra (próxima etapa, junto com a importação).</p></div>`;
        },
        'renda-fixa'() {
            const RF = RF_CLASSES, FGC_ELEG = ['cdb', 'lci_lca', 'lc', 'poupanca'];
            const IDX = { pre: 'Prefixado', cdi: 'CDI', ipca: 'IPCA+', igpm: 'IGP-M+', selic: 'Selic', outro: 'Outro' };
            const r = resumoPat('BR'), linhas = r.linhas.filter(l => RF.includes(l.a.classe));
            const hoje = new Date(new Date().toLocaleDateString('sv-SE', BRT) + 'T12:00:00-03:00');
            const dias = d => d ? Math.round((new Date(d + 'T12:00:00-03:00') - hoje) / 864e5) : null;
            const taxaTxt = a => a.rf_indexador == null ? '—' : a.rf_indexador === 'cdi' ? `${num(a.rf_taxa, 1)}% do CDI` : a.rf_indexador === 'ipca' ? `IPCA + ${num(a.rf_taxa, 2)}%` : a.rf_indexador === 'pre' ? `${num(a.rf_taxa, 2)}% a.a.` : a.rf_indexador === 'selic' ? `Selic + ${num(a.rf_taxa, 2)}%` : a.rf_indexador === 'igpm' ? `IGP-M + ${num(a.rf_taxa, 2)}%` : `${num(a.rf_taxa, 2)}`;
            const tot = linhas.reduce((x, l) => x + l.val, 0);
            const vencs = linhas.filter(l => l.a.rf_vencimento).sort((x, y) => x.a.rf_vencimento.localeCompare(y.a.rf_vencimento));
            const prox = vencs.find(l => dias(l.a.rf_vencimento) >= 0), em90 = vencs.filter(l => { const d = dias(l.a.rf_vencimento); return d >= 0 && d <= 90; });
            // FGC: até R$ 250 mil por CPF por instituição (CDB, LCI/LCA, LC); Tesouro e debênture não têm FGC
            const porEmissor = {}; linhas.filter(l => FGC_ELEG.includes(l.a.classe) && l.a.rf_fgc !== false).forEach(l => { const e = (l.a.rf_emissor || 'emissor não informado').trim(); porEmissor[e] = (porEmissor[e] || 0) + l.val; });
            const acima = Object.entries(porEmissor).filter(([e, v]) => v > 250000 && e !== 'emissor não informado');
            const porIdx = {}; linhas.forEach(l => { const k = l.a.rf_indexador || 'nao'; porIdx[k] = (porIdx[k] || 0) + l.val; });
            const semDados = linhas.filter(l => !l.a.rf_vencimento || !l.a.rf_indexador).length;
            const k = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val pv">${v}</div><div class="sub">${sub}</div></div></div>`;
            if (!linhas.length) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Renda fixa</em></h1></div>${window.LXVazio('rf', 'Nenhuma posição de renda fixa', 'Lance Tesouro, CDB, LCI/LCA, debêntures ou previdência em Movimentações (compra com quantidade 1 e o valor aplicado como preço, por exemplo) e depois preencha aqui vencimento e taxa.', '#/movimentacoes', 'Lançar movimentação')}`;
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Renda fixa</em></h1></div>
            <div class="grid kpis">${k('Total em renda fixa', brl(tot), `${num(tot / (r.mercado || 1) * 100, 1)}% do patrimônio`)}${k('Próximo vencimento', prox ? dBR(prox.a.rf_vencimento) : '—', prox ? `${esc(prox.a.codigo)} · em ${dias(prox.a.rf_vencimento)} dias` : 'preencha os vencimentos')}${k('Vencem em 90 dias', brl(em90.reduce((x, l) => x + l.val, 0)), `${em90.length} título(s)`)}${k('Títulos', String(linhas.length), semDados ? `${semDados} sem vencimento ou taxa` : 'todos com dados')}${k('Maior exposição no FGC', Object.keys(porEmissor).length ? brl(Math.max(...Object.values(porEmissor))) : '—', 'limite R$ 250 mil por instituição')}</div>
            ${acima.length ? `<div class="alert" style="margin-top:14px">Acima do limite do FGC (R$ 250 mil por CPF por instituição): ${acima.map(([e, v]) => `${esc(e)} ${brl(v)}`).join(' · ')}. O valor acima do limite não tem garantia do FGC.</div>` : ''}
            ${em90.filter(l => dias(l.a.rf_vencimento) <= 30).map(l => `<div class="note" style="margin-top:8px"><b>${esc(l.a.codigo)}</b> vence em ${dias(l.a.rf_vencimento)} dia(s) (${dBR(l.a.rf_vencimento)}).</div>`).join('')}
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Títulos</h2><table><thead><tr><th>Título</th><th>Emissor</th><th>Rentabilidade contratada</th><th>Vencimento</th><th>Liquidez</th><th class="r">Aplicado</th><th class="r">Valor atual</th><th class="r">Resultado</th><th></th></tr></thead><tbody>
            ${linhas.map(({ a, p, cst, val, inf }) => { const d = dias(a.rf_vencimento), res = val - cst; return `<tr><td><b class="mono">${esc(a.codigo)}</b>${nomeAtivo(a) && nomeAtivo(a) !== a.codigo ? `<div class="small">${esc(nomeAtivo(a))}</div>` : ''}<div class="muted small">${esc(CLASSES[a.classe])}${FGC_ELEG.includes(a.classe) ? (a.rf_fgc === false ? ' · sem FGC' : ' · FGC') : ''}</div></td>
                <td class="small">${esc(a.rf_emissor || '—')}</td><td class="small">${taxaTxt(a)}</td>
                <td class="num small">${a.rf_vencimento ? `${dBR(a.rf_vencimento)}<div class="${d != null && d <= 30 ? 'gold' : 'muted'} small">${d < 0 ? 'vencido' : `${d} dias`}</div>` : '—'}</td>
                <td class="small">${{ diaria: 'Diária', vencimento: 'No vencimento', carencia: a.rf_carencia ? 'Carência até ' + dBR(a.rf_carencia) : 'Com carência' }[a.rf_liquidez] || '—'}</td>
                <td class="r num pv">${brl(cst)}</td><td class="r num pv">${brl(val)}<div class="${DB.cot[a.id] ? 'pos' : 'muted'} small"${DB.cot[a.id] && DB.cot[a.id].det ? ` title="${esc(DB.cot[a.id].det)}"` : ''}>${DB.cot[a.id] ? esc(DB.cot[a.id].fonte) : inf != null ? 'informado ' + dBR(p.avaliacao.data).slice(0, 5) : a.classe === 'previdencia' ? 'pelo custo · informe o CNPJ do fundo' : 'pelo custo'}</div>${DB.cot[a.id] && DB.cot[a.id].liquido != null ? `<div class="small muted">${DB.cot[a.id].trib === 'isento' || debIsenta(a) ? 'isento de IR' : `líquido de IR${DB.cot[a.id].trib === 'ir5' ? ' (5%)' : DB.cot[a.id].trib === 'misto' ? ' (5% em parte)' : ''} ≈ ` + brl(DB.cot[a.id].liquido)}</div>` : IR5_CL.includes(a.classe) ? `<div class="small muted">${{ isento: 'isento de IR', ir5: 'IR de 5% no rendimento', misto: 'parte isenta, parte com IR de 5%' }[tribRF(a)]}</div>` : ''}</td>
                <td class="r num pv ${inf != null || DB.cot[a.id] ? cls(res) : 'muted'}">${inf != null || DB.cot[a.id] ? brl(res) : '—'}</td>
                <td class="r" style="white-space:nowrap"><button class="btn btn-ghost" style="min-height:30px;padding:0 10px" data-rf="${a.id}">Editar dados</button> <a class="small" href="#/movimentacoes?novo=avaliacao&cod=${encodeURIComponent(a.codigo)}">Atualizar valor</a></td></tr>
                <tr id="rf-ed-${a.id}" hidden><td colspan="9"><div class="fgrid rf-ed">
                    <label>Emissor<input data-k="rf_emissor" maxlength="80" value="${esc(a.rf_emissor || '')}" placeholder="Banco, Tesouro Nacional…"></label>
                    <label>Indexador<select data-k="rf_indexador"><option value="">—</option>${Object.entries(IDX).map(([k2, v]) => `<option value="${k2}" ${a.rf_indexador === k2 ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
                    <label>Taxa (% do CDI, % a.a. ou spread)<input data-k="rf_taxa" type="number" step="0.01" min="0" value="${a.rf_taxa ?? ''}"></label>
                    <label>Vencimento<input data-k="rf_vencimento" type="date" value="${a.rf_vencimento || ''}"></label>
                    <label>Liquidez<select data-k="rf_liquidez"><option value="">—</option><option value="diaria" ${a.rf_liquidez === 'diaria' ? 'selected' : ''}>Diária</option><option value="vencimento" ${a.rf_liquidez === 'vencimento' ? 'selected' : ''}>No vencimento</option><option value="carencia" ${a.rf_liquidez === 'carencia' ? 'selected' : ''}>Com carência</option></select></label>
                    <label>Fim da carência<input data-k="rf_carencia" type="date" value="${a.rf_carencia || ''}"></label>
                    ${a.classe === 'previdencia' ? `<label>CNPJ do fundo (atualiza pela cota da CVM)<input data-k="cnpj_fundo" maxlength="120" inputmode="search" list="lista-prev" value="${esc(a.cnpj_fundo ? mascCnpj(a.cnpj_fundo) : '')}" placeholder="00.000.000/0000-00 ou nome"></label>` : ''}
                    ${a.classe === 'debenture' ? `<label>Debênture incentivada (isenta de IR)<select data-p="isenta"><option value="nao"${debIsenta(a) ? '' : ' selected'}>Não</option><option value="sim"${debIsenta(a) ? ' selected' : ''}>Sim</option></select></label>` : ''}
                    ${IR5_CL.includes(a.classe) ? `<label class="rf-ed-ir">Emissão do papel (define o IR)<select data-p="emissao"><option value="">Pela data da compra</option><option value="ate2026"${emissaoRF(a) === 'ate2026' ? ' selected' : ''}>Até 31/12/2026: isento</option><option value="de2027"${emissaoRF(a) === 'de2027' ? ' selected' : ''}>De 2027 em diante: IR de 5%</option></select></label>` : ''}
                    <label>Garantia do FGC<select data-k="rf_fgc"><option value="">—</option><option value="true" ${a.rf_fgc === true ? 'selected' : ''}>Sim</option><option value="false" ${a.rf_fgc === false ? 'selected' : ''}>Não</option></select></label>
                    <label>&nbsp;<button class="btn btn-gold" data-rf-salvar="${a.id}">Salvar</button></label></div></td></tr>`; }).join('')}
            </tbody></table></div>
            ${linhas.some(l => IR5_CL.includes(l.a.classe)) ? '<div class="note" style="margin-top:8px"><b>IR de LCI, LCA, CRI e CRA:</b> os emitidos de 01/01/2027 em diante pagam 5% sobre o rendimento; os emitidos e pagos até 31/12/2026 seguem isentos (Lei 15.588/2026). Comprou em 2027 um papel emitido antes? Informe em Editar dados.</div>' : ''}
            <div class="panel" style="margin-top:14px"><h2>Por indexador</h2>${barras(porIdx, x => IDX[x] || 'Sem indexador informado', tot || 1)}
                <p class="small muted" style="margin:8px 0 0">Valor atual: <b>Tesouro Direto</b> pelo preço de venda (resgate) oficial do dia, do Tesouro Transparente (1x por dia útil); <b>previdência</b> com o CNPJ do fundo informado, pela cota diária da CVM (sai com cerca de 1 dia de atraso). <b>CDB, LCI, LCA, LC, debêntures, CRI e CRA</b> em % do CDI, prefixados ou IPCA+: valor bruto corrido pelo CDI diário ou pelo IPCA mensal do Banco Central (debêntures, CRI e CRA na curva, sem marcação a mercado) desde a aplicação (ou desde o último saldo que você informou), parando no vencimento; o líquido de IR aparece ao passar o dedo no valor. Os demais: o último saldo informado (Atualizar valor); sem ele, o valor aplicado. Não há fonte aberta em tempo real para esses produtos.</p></div>
            ${linhas.some(l => l.a.classe === 'previdencia' && l.a.cnpj_fundo) ? '<div class="panel" id="rf-prev" style="margin-top:14px"><h2>Previdência × CDI</h2><div class="lx-skel" style="height:160px"></div></div>' : ''}<div class="panel" id="rf-cmp" style="margin-top:14px"></div><datalist id="lista-prev"></datalist>`;
        },
        dividendos() {
            const PROV = ['dividendo', 'jcp', 'rendimento'];
            const movs = DB.movs.filter(m => PROV.includes(m.tipo) && naBloco(ativoPor(m.ativo_id) || {}));
            const hoje = new Date(), iso = d => d.toLocaleDateString('sv-SE', BRT), h = iso(hoje);
            const lim12 = iso(new Date(Date.now() - 365 * 864e5)), ano = h.slice(0, 4);
            const emBRL = m => Number(m.valor || 0) * (fx(ativoPor(m.ativo_id)) || 0);
            const r12 = movs.filter(m => m.data >= lim12 && m.data <= h).reduce((a, m) => a + emBRL(m), 0);
            const rAno = movs.filter(m => m.data.slice(0, 4) === ano && m.data <= h).reduce((a, m) => a + emBRL(m), 0);
            const rTot = movs.filter(m => m.data <= h).reduce((a, m) => a + emBRL(m), 0);
            const US = blocoAtivo() === 'US', sug = US ? [] : sugestoesFII();
            // a receber: o que a B3 já anunciou para as suas cotas + o que você lançou com data futura
            const aReceber = sug.filter(x => x.futuro).map(x => ({ id: x.a.id, cod: x.a.codigo, com: x.e.com, pag: x.e.pag, tipo: x.e.tipo, v: x.total, det: `${num(x.cotas, 0)} × ${num(x.e.valor, 4)}${x.ir ? ' − IR' : ''}` }))
                .concat(movs.filter(m => m.data > h).map(m => ({ id: m.ativo_id, cod: (ativoPor(m.ativo_id) || {}).codigo, com: ((m.evento || '').split('|')[1]) || null, pag: m.data, tipo: m.tipo, v: emBRL(m), det: 'já lançado' })))
                .sort((x, y) => (x.pag || '9').localeCompare(y.pag || '9'));
            const custoAtual = resumoPat().custo;
            // por mês, 24 meses
            const meses = []; for (let i = 23; i >= 0; i--) { const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1); meses.push(iso(d).slice(0, 7)); }
            const porMes = Object.fromEntries(meses.map(k => [k, { dividendo: 0, jcp: 0, rendimento: 0 }]));
            movs.forEach(m => { const k = m.data.slice(0, 7); if (porMes[k] && m.data <= h) porMes[k][m.tipo] += emBRL(m); });
            const tot = k => porMes[k].dividendo + porMes[k].jcp + porMes[k].rendimento, mx = Math.max(1, ...meses.map(tot));
            const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
            const W = 720, H = 180, bw = W / meses.length;
            const grafico = `<svg viewBox="0 0 ${W} ${H + 24}" style="width:100%;height:auto" role="img" aria-label="Proventos por mês">
                ${meses.map((k, i) => { const t = tot(k), hh = t / mx * H, x = i * bw; return `<rect x="${(x + 3).toFixed(1)}" y="${(H - hh).toFixed(1)}" width="${(bw - 6).toFixed(1)}" height="${Math.max(0, hh).toFixed(1)}" fill="${k.slice(0, 4) === ano ? 'var(--gold)' : '#6f5e38'}" rx="1"><title>${MES[+k.slice(5) - 1]}/${k.slice(2, 4)}: R$ ${num(t, 2)} (dividendos ${num(porMes[k].dividendo, 2)} · JCP ${num(porMes[k].jcp, 2)} · FII ${num(porMes[k].rendimento, 2)})</title></rect>
                    ${i % 3 === 0 ? `<text x="${(x + bw / 2).toFixed(1)}" y="${H + 16}" fill="var(--muted)" font-size="10" text-anchor="middle" font-family="JetBrains Mono, monospace">${MES[+k.slice(5) - 1]}/${k.slice(2, 4)}</text>` : ''}`; }).join('')}
                <line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="var(--line2)"/></svg>`;
            // por ativo
            const porAtivo = {};
            movs.filter(m => m.data <= h).forEach(m => { const o = porAtivo[m.ativo_id] = porAtivo[m.ativo_id] || { t12: 0, tot: 0, ult: null }; const v = emBRL(m); o.tot += v; if (m.data >= lim12) o.t12 += v; if (!o.ult || m.data > o.ult.data) o.ult = m; });
            const linhasAt = Object.entries(porAtivo).map(([id, o]) => { const a = ativoPor(id) || {}, p = DB.pos.get(id), cst = p ? p.custo * (fx(a) || 0) : 0; return { a, o, yoc: cst ? o.t12 / cst * 100 : null }; }).sort((x, y) => y.o.t12 - x.o.t12);
            const k = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val pv">${v}</div><div class="sub">${sub}</div></div></div>`;
            const topo = US ? '' : painelProventos(true);
            if (!movs.length && !sug.length) return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Dividendos</em></h1></div>${topo}${window.LXVazio('dividendos', 'Nenhum provento lançado ainda', US ? 'Nos EUA os dividendos ainda são lançados à mão, em Movimentações.' : 'Quando um FII ou uma ação sua pagar, o provento aparece aqui, pelas cotas que você tinha na data com.', '#/movimentacoes', 'Lançar provento')}`;
            return `<div class="page-h"><h1>Investimentos<span class="dot">·</span><em>Dividendos</em></h1></div>
            <div class="grid kpis">${k('Recebidos em 12 meses', din(r12), 'dividendos + JCP + FIIs')}${k('Renda passiva média', din(r12 / 12), 'por mês, últimos 12 meses')}${k(`Recebidos em ${ano}`, din(rAno), 'no ano')}${k('Yield on cost 12m', custoAtual ? pct(r12 / custoAtual * 100) : '—', 'recebido ÷ custo das posições')}${k('A receber (anunciado)', din(aReceber.reduce((a, x) => a + x.v, 0)), aReceber.length ? `${aReceber.length} pagamento(s)` : 'nenhum anunciado')}</div>
            ${topo}
            ${window.LXProv.mesesHTML(movs.filter(m => m.data <= h), { din, esc, ativo: ativoPor })}
            <div class="panel" style="margin-top:14px"><h2>Proventos por mês <span class="src">24 MESES · ${ano} EM DESTAQUE</span></h2><div class="pv">${grafico}</div><p class="small muted" style="margin:6px 0 0">Passe o cursor numa barra para ver o detalhe por tipo.</p></div>
            <div class="grid g2" style="margin-top:14px">
                <div class="panel" style="overflow-x:auto"><h2>Por ativo</h2>${linhasAt.length ? `<table><thead><tr><th>Ativo</th><th class="r">12 meses</th><th class="r">Desde o início</th><th class="r">YoC 12m</th><th class="r">Último</th></tr></thead><tbody>
                    ${linhasAt.map(({ a, o, yoc }) => `<tr><td class="mono"><b>${esc(a.codigo)}</b></td><td class="r num pv">${din(o.t12)}</td><td class="r num pv">${din(o.tot)}</td><td class="r num">${yoc != null ? pct(yoc) : '—'}</td><td class="r num small">${dBR(o.ult.data)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nada recebido ainda.</div>'}</div>
                <div class="panel" style="overflow-x:auto"><h2>Anunciados (a receber) <span class="src">${US ? 'EUA' : 'B3 · FIIs E AÇÕES'}</span></h2>${aReceber.length ? `<table><thead><tr><th>Ativo</th><th>Data com</th><th>Pagamento</th><th class="r">Valor</th></tr></thead><tbody>
                    ${aReceber.map(x => `<tr><td class="mono"><b>${esc(x.cod)}</b><div class="muted small">${esc((TIPOS[x.tipo] || 'Outro').replace(' (FII)', ''))}</div></td><td class="num small">${dBR(x.com)}</td><td class="num small">${x.pag ? dBR(x.pag) : 'a definir'}</td><td class="r num pv">${din(x.v)}<div class="muted small">${x.det}</div></td></tr>`).join('')}</tbody></table>` : `<div class="empty">Nenhum pagamento futuro anunciado para os seus ativos.</div>`}
                    <p class="small muted" style="margin:10px 0 0">${US ? 'Dividendos dos EUA ainda não são calculados sozinhos: falta uma fonte com a data de pagamento.' : 'Só o que o fundo ou a empresa já anunciou. A B3 publica depois que a data com passa. JCP já sem o imposto de 17,5%.'}</p></div>
            </div>
            ${window.LXPRO_CARTEIRA ? window.LXPRO_CARTEIRA.proventosHTML(CTX) : ''}
            ${previsaoDividendos()}`;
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
            ${f.map(x => `<tr><td>${esc(x.nome)}</td><td class="muted">${esc(x.origem)}</td><td class="r num">${x.quando ? dataHora(x.quando) : '—'}</td><td class="r">${x.quando == null ? '<span class="st-chip st-indisp">Indisponível</span>' : x.ok ? '<span class="st-chip st-ok">Em dia</span>' : '<span class="st-chip st-atraso">Atrasado</span>'}</td></tr>`).join('')}
            </tbody></table><p class="small muted" style="margin:12px 0 0">Todos são dados públicos já coletados pelos robôs do site. Fins de semana e feriados aparecem como atrasados, porque não há pregão. Dados privados (carteira, diário) ficam só no banco protegido.</p></div>`;
        },
        config() {
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Configurações</em></h1></div>
            <div class="panel build"><h2>Preferências</h2>
                <p><label><input type="checkbox" id="cf-priv" ${PREFS.privacidade ? 'checked' : ''}> Abrir o terminal com o <b>modo privacidade</b> ligado (valores borrados)</label></p>
                <p><label><input type="checkbox" id="cf-rec" ${PREFS.recolhido ? 'checked' : ''}> Menu lateral recolhido</label></p>
                <p><label><input type="checkbox" id="cf-resumo" ${PREFS.resumoPush === false ? '' : 'checked'}> Aviso no celular com o resumo do mês (todo dia 1º, 9h de Brasília)</label></p>
                <p><label><input type="checkbox" id="cf-mudo" ${PREFS.mudoPush === false ? '' : 'checked'}> Aviso se o indicador LECTNEX não mandar nada até as 10h em dia de pregão</label></p>
                <p><label><input type="checkbox" id="cf-darf" ${PREFS.darfPush === false ? '' : 'checked'}> Lembrete do DARF 6015 (5 dias úteis antes e no dia do vencimento)</label></p>
                <p><label><input type="checkbox" id="cf-irpf" ${PREFS.irpfPush === false ? '' : 'checked'}> Lembrete da declaração anual do IR (16 de março e 15 de maio)</label></p>
                <p>IR · vendas de day trade de ações no limite de isenção de R$ 20.000 por mês: <span class="seg" style="margin-left:8px" role="group" aria-label="Vendas de day trade no limite de R$ 20.000"><button type="button" data-irdt="" class="${PREFS.irDtLimite === 'sim' || PREFS.irDtLimite === 'nao' ? '' : 'on'}">Não decidi (avisar)</button><button type="button" data-irdt="nao" class="${PREFS.irDtLimite === 'nao' ? 'on' : ''}">Não contam</button><button type="button" data-irdt="sim" class="${PREFS.irDtLimite === 'sim' ? 'on' : ''}">Contam</button></span><br><span class="small muted">A Receita não diz de forma expressa. Sem escolha, o cálculo não conta e avisa no mês em que faria diferença. Confirme com seu contador.</span></p>
                <p>Visual do terminal: <span class="seg" style="margin-left:8px"><button type="button" data-tema="terminal" class="${temaAtual() === 'terminal' ? 'on' : ''}">Terminal (padrão)</button><button type="button" data-tema="claro" class="${temaAtual() === 'claro' ? 'on' : ''}">Daylight PRO (claro)</button><button type="button" data-tema="ouro" class="${temaAtual() === 'ouro' ? 'on' : ''}">Midnight PRO (escuro)</button></span></p>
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
    /* ---------- evolução patrimonial (histórico mensal + CDI e IPCA do Banco Central) ---------- */
    async function carregarHistorico() {
        if (DB.hist && Date.now() - DB.hist.lido < 30 * 6e4) return DB.hist;
        const usados = DB.ativos.filter(a => DB.movs.some(m => m.ativo_id === a.id));
        const simb = [...new Set([...usados.filter(a => COTAVEL.includes(a.classe)).map(a => a.codigo.toUpperCase() + '.SA'), ...usados.filter(a => COTAVEL_US.includes(a.classe)).map(symUS), 'BRL=X', '^GSPC'])].slice(0, 40);
        let hist = {};
        try { const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: simb, historico: true } }); hist = (data && data.historico) || {}; } catch (_) { }
        const ini = DB.movs.reduce((x, m) => m.data < x ? m.data : x, '9999-12-31');
        const dIni = `01/${ini.slice(5, 7)}/${ini.slice(0, 4)}`, bcb = n => fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados?formato=json&dataInicial=${dIni}`).then(r => r.ok ? r.json() : []).catch(() => []);
        const [cdi, ipca, idx] = await Promise.all([bcb(4391), bcb(433), fetch('../data/indices-mensais.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]);
        const porMes = l => Object.fromEntries((Array.isArray(l) ? l : []).map(x => [x.data.slice(6, 10) + '-' + x.data.slice(3, 5), Number(x.valor) / 100]));
        await carregarCotasPrev();
        DB.hist = { lido: Date.now(), px: hist, cdi: porMes(cdi), ipca: porMes(ipca), idx: (idx && idx.indices) || {} };
        return DB.hist;
    }
    async function serieCarteira(Bx) {
        const H = await carregarHistorico(), B = Bx === undefined ? blocoAtivo() : Bx;
        const ini = inicioPos(DB.movs.filter(m => naBloco(ativoPor(m.ativo_id) || {}, B))).slice(0, 7), atual = new Date().toLocaleDateString('sv-SE', BRT).slice(0, 7);
        const meses = []; for (let y = +ini.slice(0, 4), mm = +ini.slice(5, 7); ; mm++) { if (mm > 12) { mm = 1; y++; } const k = `${y}-${String(mm).padStart(2, '0')}`; if (k > atual) break; meses.push(k); }
        while (meses.length > 60) meses.shift();
        if (ini === '9999-12') return { H, atual, sm: [] };
        const { movs, precoMes } = baseSerie(H, B, atual);
        return { H, atual, sm: await rentDiaria(window.LXCalc.serieMensal(movs, meses, precoMes), B) };
    }
    /* 22/12/2026: a rentabilidade do mês pelo método de Dietz (aporte pesado pelos dias do mês) explode quando a carteira é
       pequena e recebe um aporte grande (o bloco EUA chegou a +234%). Onde o histórico diário cobre o mês inteiro, o retorno
       do mês passa a ser o encadeado dos retornos de cada dia (cada aporte conta no dia em que entrou). Sem histórico, fica o Dietz.
       Vale para blocos só com ativos de bolsa (o EUA hoje); o Brasil, com renda fixa e previdência, segue no Dietz (base grande, estável). */
    async function rentDiaria(sm, B) {
        if (!sm.length) return sm;
        // só quando todo ativo do bloco tem preço diário (bolsa e caixa): renda fixa e previdência sem histórico diário
        // ficariam pelo custo nos dias anteriores e o ganho todo cairia no dia de hoje. Aí fica o Dietz mensal.
        const usados = DB.ativos.filter(a => naBloco(a, B) && DB.movs.some(m => m.ativo_id === a.id));
        if (!usados.length || usados.some(a => !(COTAVEL.includes(a.classe) || COTAVEL_US.includes(a.classe) || a.classe === 'caixa'))) return sm;
        let D = null; try { D = await serieDiaria(B); } catch (_) { }
        const sd = D && D.sd; if (!sd || sd.length < 2) return sm;
        const ini0 = sd[0].mes, iniBloco = inicioPos(DB.movs.filter(m => naBloco(ativoPor(m.ativo_id) || {}, B)));
        const porMes = {}; sd.forEach(x => { const k = x.mes.slice(0, 7); porMes[k] = (porMes[k] == null ? 1 : porMes[k]) * (1 + (x.r || 0)); });
        let acum = 1;
        return sm.map(x => { const k = x.mes, cobre = porMes[k] != null && ini0 <= (iniBloco > k + '-01' ? iniBloco : k + '-01');
            const r = cobre ? porMes[k] - 1 : x.r; acum *= 1 + r; return Object.assign({}, x, { r, acum: acum - 1, rDietz: x.r }); });
    }
    async function serieDiaria(Bx) {
        const B = Bx === undefined ? blocoAtivo() : Bx; DB.sdB = DB.sdB || {};
        const kB = String(B); if (DB.sdB[kB] && Date.now() - DB.sdB[kB].lido < 15 * 6e4) return DB.sdB[kB];
        const usados = DB.ativos.filter(a => DB.movs.some(m => m.ativo_id === a.id));
        const sim = a => COTAVEL.includes(a.classe) ? a.codigo.toUpperCase() + '.SA' : COTAVEL_US.includes(a.classe) ? symUS(a) : null;
        let h = {}; try { const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: [...new Set([...usados.map(sim).filter(Boolean), 'BRL=X', '^BVSP'])].slice(0, 40), historico: true, diario: true } }); h = (data && data.historico) || {}; } catch (_) { }
        const hoje = new Date().toLocaleDateString('sv-SE', BRT), ini = DB.movs.reduce((x, m) => m.data < x ? m.data : x, '9999-12-31');
        const ks = {}; Object.keys(h).forEach(k => { ks[k] = Object.keys(h[k]).sort(); });
        const ult = (k, d) => { const A = ks[k]; if (!A || !A.length) return null; let lo = 0, hi = A.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (A[m] <= d) { r = m; lo = m + 1; } else hi = m - 1; } return r < 0 ? null : h[k][A[r]]; };
        const fxD = d => B === 'US' ? 1 : ult('BRL=X', d) || usdbrl();
        let dias = (ks['^BVSP'] || []).filter(d => d >= ini.slice(0, 10) || true).slice(-260); if (!dias.length || dias[dias.length - 1] < hoje) dias = [...dias, hoje];
        const movs = DB.movs.filter(m => naBloco(ativoPor(m.ativo_id) || {}, B)).map(m => { const a = ativoPor(m.ativo_id); return a && a.moeda === 'USD' && B !== 'US' ? Object.assign({}, m, { fx: fxD(m.data) }) : m; });
        // fundo dos EUA lançado pelo nome (ex.: 401(k)) acompanha a cota pública pela mesma escala do preço de hoje (escUS)
        const precoDia = (id, d) => { const a = ativoPor(id); if (!a || semCotHoje(id, B)) return null; if (d === hoje) { const p = precoB(id, B); if (p != null) return p; } const s0 = sim(a); if (!s0) return null; const v = ult(s0, d); return v == null ? null : COTAVEL_US.includes(a.classe) ? v * escUS(a.id) * fxD(d) : v; };
        return (DB.sdB[kB] = { b: B, lido: Date.now(), sd: window.LXCalc.serieMensal(movs, dias, precoDia) });
    }
    const mesAntK = k => { let [y, m] = k.split('-').map(Number); m--; if (!m) { m = 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
    function contagem() {
        clearInterval(window.__lxCont); const ct = $('vs-cont'); if (!ct) return;
        const alvo = +ct.dataset.alvo, tic = () => { const el = $('vs-cont'); if (!el) return clearInterval(window.__lxCont); let s = Math.max(0, Math.round((alvo - Date.now()) / 1000)); const dd = Math.floor(s / 86400); s %= 86400; el.textContent = (dd ? dd + 'd ' : '') + [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':'); };
        tic(); window.__lxCont = setInterval(tic, 1000);
    }
    async function montarVisao() {
        const BV = blocoAtivo() || 'BR', cv = v => v, pre = BV === 'US' ? 'US$ ' : 'R$ ';
        // contagem regressiva do próximo evento
        contagem();
        // seu dia de trader
        (async () => {
            const box = $('vs-dia'); if (!box) return; const hoje = new Date().toLocaleDateString('sv-SE', BRT), r = PREFS.risco || {};
            let L = []; try { const { data } = await sb.from('pro_trades').select('*').eq('data', hoje).order('hora_entrada', { ascending: true, nullsFirst: true }); L = data || []; } catch (_) { }
            if (!$('vs-dia')) return;
            const liq = t => (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos - (Number(t.custos) || 0);
            const res = L.reduce((a, t) => a + liq(t), 0), lim = r.dia ? Math.abs(r.dia) : null, usado = lim ? Math.max(0, -res) / lim : 0, comR = L.filter(t => t.stop != null && t.stop != t.entrada);
            const R = comR.reduce((a, t) => a + liq(t) / (Math.abs(t.entrada - t.stop) * t.multiplicador * t.contratos), 0);
            const arco = 226, cor = usado >= 1 ? 'var(--neg)' : usado >= .7 ? 'var(--warn,#F2A93B)' : 'var(--pos)';
            let acc = 0; const pts = [0, ...L.map(t => (acc += liq(t)))], mx = Math.max(1, ...pts.map(Math.abs), lim || 0), X = k => pts.length > 1 ? k / (pts.length - 1) * 296 + 2 : 150, Y = v => 34 - v / mx * 30;
            box.innerHTML = `<h2>Seu dia de trader <span class="src">WIN · WDO</span></h2>
                <div class="m-gauge"><svg viewBox="0 0 120 120" aria-label="Limite de perda do dia usado"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--line2)" stroke-width="10" stroke-dasharray="${arco} 302" stroke-linecap="round" transform="rotate(135 60 60)"/>
                    <circle cx="60" cy="60" r="48" fill="none" stroke="${cor}" stroke-width="10" stroke-dasharray="${(Math.min(1, usado) * arco).toFixed(1)} 302" stroke-linecap="round" transform="rotate(135 60 60)"/>
                    <text x="60" y="58" text-anchor="middle" fill="var(--text)" stroke="none" font-family="JetBrains Mono, monospace" font-size="22" font-weight="700">${lim ? Math.round(usado * 100) + '%' : '—'}</text><text x="60" y="76" text-anchor="middle" fill="var(--muted)" stroke="none" font-family="Inter, sans-serif" font-size="10">${lim ? 'do limite' : 'sem limite'}</text></svg>
                    <div class="m-kv"><div><span>Resultado</span><b class="num pv ${cls(res)}">${brl(res)}</b></div><div><span>Limite do dia</span><b class="num">${lim ? brl(-lim) : '<a href="#/risco">definir</a>'}</b></div><div><span>Operações</span><b class="num">${L.length}${r.maxOps ? ' de ' + r.maxOps : ''}</b></div><div><span>Em R</span><b class="num ${cls(R)}">${comR.length ? num(R, 2) + 'R' : '—'}</b></div></div></div>
                ${L.length ? `<div><div class="small muted" style="margin-bottom:6px">Resultado acumulado no dia</div><svg viewBox="0 0 300 70" style="width:100%;height:auto" aria-label="Resultado acumulado das operações de hoje"><line x1="0" x2="300" y1="34" y2="34" stroke="var(--line2)" stroke-dasharray="3 3"/>
                    <polyline fill="none" stroke="${res >= 0 ? 'var(--pos)' : 'var(--neg)'}" stroke-width="2" points="${pts.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>${pts.slice(1).map((v, k) => `<circle cx="${X(k + 1).toFixed(1)}" cy="${Y(v).toFixed(1)}" r="3.5" fill="${liq(L[k]) >= 0 ? 'var(--pos)' : 'var(--neg)'}" stroke="none"/>`).join('')}
                    ${lim ? `<line x1="0" x2="300" y1="${Y(-lim).toFixed(1)}" y2="${Y(-lim).toFixed(1)}" stroke="var(--neg)" stroke-opacity=".4"/>` : ''}</svg></div>
                <div><div class="small muted" style="margin-bottom:6px">Regras seguidas hoje</div><div class="m-chk">${L.map(t => `<i class="${t.regras_ok === true ? 'ok' : t.regras_ok === false ? 'no' : ''}"></i>`).join('')}${r.maxOps ? '<i></i>'.repeat(Math.max(0, r.maxOps - L.length)) : ''}</div></div>` : '<p class="muted small" style="margin:0">Nenhuma operação lançada hoje.</p>'}
                <div class="m-acoes"><a class="btn btn-gold" href="#/diario" style="text-decoration:none">+ Lançar operação</a><a class="btn btn-ghost" href="#/risco" style="text-decoration:none">Checklist</a></div>`;
        })();
        // alertas
        (async () => { const box = $('vs-al'); if (!box) return; let A = []; try { A = EXT.alertas && EXT.alertas.listar ? await EXT.alertas.listar(CTX) : []; } catch (_) { } if (!$('vs-al')) return;
            const COR = { alto: 'var(--neg)', medio: 'var(--warn,#F2A93B)', info: 'var(--faint,#5C6577)' }, n = A.filter(a => a.nivel !== 'info').length;
            box.innerHTML = `<h2>Alertas <span class="src">${n ? n + ' pedem atenção' : 'nada urgente'} · <a href="#/alertas">ver todos</a></span></h2><div style="display:grid;gap:8px">${A.slice(0, 4).map(a => `<a class="m-al" href="${a.ir}"><i style="background:${COR[a.nivel]}"></i><div><b>${esc(a.titulo)}</b><small>${esc(a.texto.slice(0, 90))}${a.texto.length > 90 ? '…' : ''}</small></div><span></span></a>`).join('') || '<p class="muted small">Nenhum alerta agora.</p>'}</div>`; })();
        // minigráficos de 30 dias das posições
        (async () => { const cel = [...document.querySelectorAll('[data-spark]')]; if (!cel.length) return;
            const sim = a => COTAVEL.includes(a.classe) ? a.codigo.toUpperCase() + '.SA' : COTAVEL_US.includes(a.classe) ? symUS(a) : null;
            const alvo = cel.map(c => ativoPor(c.dataset.spark)).filter(a => a && sim(a));
            if (!DB.spark || Date.now() - DB.spark.lido > 30 * 6e4) { try { const { data } = await sb.functions.invoke('cotacoes', { body: { simbolos: [...new Set(alvo.map(sim))], historico: true, diario: true } }); DB.spark = { lido: Date.now(), h: (data && data.historico) || {} }; } catch (_) { DB.spark = { lido: Date.now(), h: {} }; } }
            cel.forEach(c => { const a = ativoPor(c.dataset.spark), S = a && sim(a) ? DB.spark.h[sim(a)] : null; if (!S) { c.innerHTML = '<span class="muted small">—</span>'; return; }
                const v = Object.keys(S).sort().slice(-22).map(k => S[k]); if (v.length < 3) return; const lo = Math.min(...v), hi = Math.max(...v), up = v[v.length - 1] >= v[0], col = up ? 'var(--pos)' : 'var(--neg)';
                const pts = v.map((p, i) => `${(i / (v.length - 1) * 90 + 1).toFixed(1)},${(24 - (p - lo) / ((hi - lo) || 1) * 22).toFixed(1)}`);
                c.innerHTML = `<svg width="92" height="26" viewBox="0 0 92 26" style="display:inline-block;width:92px;height:26px" aria-label="Últimos 30 dias"><polyline fill="none" stroke="${col}" stroke-width="1.6" points="${pts.join(' ')}"/><circle cx="91" cy="${pts[pts.length - 1].split(',')[1]}" r="2" fill="${col}" stroke="none"/></svg>`; }); })();
        if (!$('vs-graf') || !DB.movs.length) return;
        const { H, atual, sm } = await serieCarteira(); if (!$('vs-graf') || !sm.length) return;
        const per = PREFS.visaoPer || 'Máx.', nM = { '6M': 6, '1A': 12 }[per], nD = { '1D': 1, '5D': 5, '15D': 15, '1M': 21, '3M': 63 }[per];
        const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], rot = k => k.length > 7 ? `${k.slice(8, 10)}/${k.slice(5, 7)}` : `${MES[+k.slice(5) - 1]}/${k.slice(2, 4)}`;
        let serie = sm, cdiDe = k => H.cdi[k] || 0, antes = mesAntK;
        if (nD) {
            const D = await serieDiaria(); if (!$('vs-graf')) return; serie = D.sd;
            const meses = Object.keys(H.cdi).sort(), cdiM = k => H.cdi[k.slice(0, 7)] ?? (meses.length ? H.cdi[meses[meses.length - 1]] : 0);
            cdiDe = k => Math.pow(1 + cdiM(k), 1 / 21) - 1; antes = k => { const i = serie.findIndex(x => x.mes === k); return i > 0 ? serie[i - 1].mes : null; };
        }
        const J0 = nD ? serie.slice(-nD) : per === 'YTD' ? serie.filter(x => x.mes.slice(0, 4) === atual.slice(0, 4)) : nM ? serie.slice(-nM) : serie, J = J0.length ? J0 : serie, k0 = serie.indexOf(J[0]), base = k0 > 0 ? serie[k0 - 1].patrimonio : 0;
        let ac = 1, ap = base, cdiEq = base, cdiAc = 1; const S = J.map(x => { ac *= 1 + x.r; ap += x.aporte; const c = cdiDe(x.mes); cdiAc *= 1 + c; cdiEq = cdiEq * (1 + c) + x.aporte; return { mes: x.mes, pat: x.patrimonio, apo: ap, cdi: cdiEq, acum: ac - 1 }; });
        const u = S[S.length - 1], r1 = $('vs-rent'), r2 = $('vs-cdi'); if (r1) { r1.textContent = pct(u.acum * 100); r1.className = cls(u.acum); } if (r2) r2.textContent = pct((cdiAc - 1) * 100);
        const Pts = [{ mes: base ? antes(S[0].mes) : null, pat: base, apo: base, cdi: base }, ...S].filter(x => x.mes || base === 0);
        if (!base) Pts[0] = { mes: null, pat: 0, apo: 0, cdi: 0 };
        // v2.2: o desenho acompanha a largura real (no celular os eixos ficam em ~11 px e a área útil passa de 200 px)
        const larg = ($('vs-graf') && $('vs-graf').clientWidth) || 760, W = Math.round(Math.max(300, Math.min(900, larg))), Hh = innerWidth <= 767 ? 240 : 250, pl = W < 500 ? 46 : 56, vals = Pts.flatMap(x => [x.pat, x.apo, x.cdi]), lo = Math.min(...vals) * .97, hi = Math.max(...vals) * 1.03 || 1;
        const X = j => pl + j / Math.max(1, Pts.length - 1) * (W - pl - 8), Y = v => 10 + (1 - (v - lo) / ((hi - lo) || 1)) * (Hh - 40), lin = k => Pts.map((x, j) => `${X(j).toFixed(1)},${Y(x[k]).toFixed(1)}`).join(' ');
        const grid = [0, .25, .5, .75, 1].map(f => { const v = lo + (hi - lo) * f; return `<line x1="${pl}" x2="${W - 8}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line)"/><text x="${pl - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end" fill="var(--faint,#5C6577)" stroke="none" font-family="Inter, sans-serif" font-size="11">${v >= 1e6 ? num(cv(v) / 1e6, 1) + ' mi' : num(cv(v) / 1e3, hi < 2e4 ? 1 : 0) + ' mil'}</text>`; }).join('');
        const marcas = Pts.map((x, j) => x.mes && (j === 0 || j === Pts.length - 1 || Pts.length <= 7 || j % Math.ceil(Pts.length / 6) === 0) ? `<text x="${X(j).toFixed(1)}" y="${Hh - 8}" text-anchor="${j === 0 ? 'start' : j === Pts.length - 1 ? 'end' : 'middle'}" fill="var(--faint,#5C6577)" stroke="none" font-family="Inter, sans-serif" font-size="11">${rot(x.mes)}</text>` : '').join('');
        const g = $('vs-graf'); g.querySelectorAll('svg,p').forEach(e => e.remove());
        g.insertAdjacentHTML('afterbegin', `<svg class="pv" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Patrimônio, aportes e CDI no período"><defs><linearGradient id="vs-ar" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--pro-chart-equity,#4FA3F7)" stop-color="#4FA3F7" stop-opacity=".32"/><stop offset="1" style="stop-color:var(--pro-chart-equity,#4FA3F7)" stop-color="#4FA3F7" stop-opacity="0"/></linearGradient></defs>
            ${grid}<polygon fill="url(#vs-ar)" stroke="none" points="${X(0)},${Hh - 30} ${lin('pat')} ${X(Pts.length - 1)},${Hh - 30}"/>
            <polyline fill="none" style="stroke:var(--pro-chart-contribution,#5C6577)" stroke="#5C6577" stroke-width="1.4" stroke-dasharray="4 4" points="${lin('apo')}"/><polyline fill="none" style="stroke:var(--pro-chart-benchmark,#9B7BF2)" stroke="#9B7BF2" stroke-width="1.4" points="${lin('cdi')}"/><polyline fill="none" style="stroke:var(--pro-chart-equity,#4FA3F7)" stroke="#4FA3F7" stroke-width="2.2" points="${lin('pat')}"/>
            ${Pts.map((x, j) => Pts.length > 26 && j !== Pts.length - 1 ? '' : `<circle cx="${X(j).toFixed(1)}" cy="${Y(x.pat).toFixed(1)}" r="${j === Pts.length - 1 ? 4 : 2.5}" style="fill:var(--pro-chart-equity,#4FA3F7)" fill="#4FA3F7" stroke="var(--panel)" stroke-width="2"/>`).join('')}${marcas}
            <line id="vs-cx" x1="0" x2="0" y1="10" y2="${Hh - 30}" stroke="var(--line2)" stroke-dasharray="3 3" opacity="0"/><rect x="${pl}" y="0" width="${W - pl}" height="${Hh - 30}" fill="transparent" stroke="none" id="vs-hit"/></svg>`);
        const svg = g.querySelector('svg'), cx = svg.querySelector('#vs-cx'), tip = $('vs-tip');
        svg.querySelector('#vs-hit').addEventListener('pointermove', e => { const b = svg.getBoundingClientRect(), xx = (e.clientX - b.left) / b.width * W, j = Math.max(0, Math.min(Pts.length - 1, Math.round((xx - pl) / (W - pl - 8) * (Pts.length - 1)))), x = Pts[j];
            cx.setAttribute('x1', X(j)); cx.setAttribute('x2', X(j)); cx.setAttribute('opacity', 1);
            tip.innerHTML = `<b>${x.mes ? rot(x.mes) : 'início'}</b>Patrimônio ${pre}${num(cv(x.pat), 2)}<br><span style="color:var(--muted)">Aportes ${pre}${num(cv(x.apo), 2)}</span><br><span style="color:#9B7BF2">No CDI ${pre}${num(cv(x.cdi), 2)}</span>`;
            tip.style.left = (X(j) / W * 100) + '%'; tip.style.top = (Y(x.pat) / Hh * b.height) + 'px'; tip.style.opacity = 1; });
        svg.querySelector('#vs-hit').addEventListener('pointerleave', () => { cx.setAttribute('opacity', 0); tip.style.opacity = 0; });
        // desempenho 12 meses
        const idx = H.idx || {}, mesesN = n => { const L = []; let k = atual; for (let i = 0; i < n; i++) { L.unshift(k); k = mesAntK(k); } return L; }, M12 = mesesN(12);
        const taxa = T => M12.some(k => k in T) ? M12.reduce((a, k) => a * (1 + (T[k] || 0)), 1) - 1 : null, nivel = S0 => { const b = S0[mesAntK(M12[0])], f = S0[atual] || S0[mesAntK(atual)]; return b && f ? f / b - 1 : null; };
        const L12 = sm.slice(-12), cart = L12.reduce((a, x) => a * (1 + x.r), 1) - 1;
        const B = [[`Carteira${L12.length < 12 ? " (" + L12.length + "m)" : ""}`, cart, '#4FA3F7'], ['CDI', taxa(H.cdi), '#9B7BF2'], ['IPCA', taxa(H.ipca), '#5C6577'], ['Ibovespa', nivel(idx.IBOV || {}), '#5C7CA8'], ['IFIX', nivel(idx.IFIX || {}), '#5C7CA8']].filter(b => b[1] != null);
        const bm = Math.max(.0001, ...B.map(b => Math.abs(b[1])));
        const be = $('vs-bench'); if (be) be.innerHTML = B.map(([n, v, c], i) => `<div><span style="${i ? 'color:var(--muted)' : 'font-weight:600'}">${n}</span><span class="barra"><em style="left:${v < 0 ? (50 - Math.abs(v) / bm * 50).toFixed(1) : 0}%;width:${(Math.abs(v) / bm * (B.some(b => b[1] < 0) ? 50 : 100)).toFixed(1)}%;background:${c};${B.some(b => b[1] < 0) && v >= 0 ? 'left:50%' : ''}"></em></span><span class="num r ${cls(v)}">${pct(v * 100)}</span></div>`).join('');
    }
    /* ---------- cotação parada: ativo de bolsa (B3 ou EUA) sem preço, ou com preço de mais de 1 dia útil atrás ---------- */
    /* ---------- alarme de dado parado: lê o status.json do monitor (de hora em hora) e avisa aqui, não no Telegram ---------- */
    function dadoParadoHTML() {
        const st = PUB.status; if (!st) return '';
        const idade = st.atualizado_em ? (Date.now() - Date.parse(st.atualizado_em)) / 36e5 : 99, L = [];
        if (idade > 6) L.push(['Monitor do site', `sem verificar há ${Math.floor(idade)} h`]);
        else {
            Object.entries(st.dados || {}).forEach(([k, [ok, det]]) => { if (ok === false) L.push([k, det]); });
            Object.entries(st.agora || {}).forEach(([k, [ok, det]]) => { if (ok === false) L.push([k, det]); });
        }
        if (!L.length) return '';
        const dica = { 'Fechamento do dia': 'sem ele não sai o gráfico do dia para aprovar no Telegram', 'Ibovespa': 'o fechamento só roda com o Ibovespa do dia', 'Monitor do site': 'o robô que confere o site parou de rodar' };
        return `<div class="note" style="margin-bottom:14px;border-color:rgba(229,72,77,.55)"><b>⚠️ Dado parado no site</b> <span class="muted small">(conferido às ${esc(new Date(st.atualizado_em).toLocaleTimeString('pt-BR', { ...BRT, hour: '2-digit', minute: '2-digit' }))})</span>
            <ul style="margin:6px 0 0 18px;padding:0">${L.map(([k, d]) => `<li><b>${esc(k)}</b>: ${esc(d)}${dica[k] ? ` <span class="muted small">· ${esc(dica[k])}</span>` : ''}</li>`).join('')}</ul>
            <div class="small muted" style="margin-top:6px">Me avise no chat que eu conserto.</div></div>`;
    }
    function paradasHTML() {
        const agora = Date.now(), L = [];
        const ms = q => q == null ? null : typeof q === 'number' ? (q < 1e12 ? q * 1000 : q) : Date.parse(q);
        // limite: 1 dia de pregão + folga de meio dia. Na B3 os dias sem pregão no caminho (fim de semana e feriado) não contam;
        // nos EUA, que têm outro calendário, só o fim de semana
        const dow = new Date().getDay(), limUS = (dow === 1 ? 3.5 : dow === 0 ? 2.5 : 1.5) * 864e5, hojeB = PG.agora().iso;
        const limBR = t => Math.max(limUS, (1.5 + PG.diasSemPregao(PG.agora(t).iso, hojeB)) * 864e5);
        DB.ativos.filter(a => (COTAVEL.includes(a.classe) || COTAVEL_US.includes(a.classe)) && (DB.pos.get(a.id) || {}).qtd > 0).forEach(a => {
            const c = DB.cot[a.id], t = c ? ms(c.quando) : null, cod = String(a.codigo || '');
            if (c && c.preco && (!t || isNaN(t) || agora - t < (COTAVEL_US.includes(a.classe) ? limUS : limBR(t)))) return;   // sem data conhecida: não acusa
            const motivo = pareceUS(a) ? 'parece ser dos EUA, mas está com classe da B3 (toque em "É dos EUA? Corrigir" em Investimentos)'
                : /\s/.test(cod.trim()) && COTAVEL_US.includes(a.classe) && symUS(a) === cod.toUpperCase().trim() ? 'o código tem espaços: use o ticker (ex.: VOO, BRK.B)'
                : COTAVEL.includes(a.classe) && !/^[A-Z]{4}\d{1,2}B?$/.test(cod.toUpperCase().trim()) ? 'o código não segue o padrão da B3 (4 letras + número)'
                : c && c.preco ? `último preço de ${new Date(t).toLocaleDateString('pt-BR', BRT)}: pode ter mudado de código, estar suspenso ou ter saído da bolsa`
                : 'a fonte não devolveu preço: confira o código (pode ter mudado por fusão, grupamento ou saída da bolsa)';
            L.push(`<li><b class="mono">${esc(cod)}</b> <span class="muted small">(${esc(CLASSES[a.classe] || a.classe)})</span>: ${esc(motivo)}</li>`);
        });
        if (!L.length) return '';
        return `<details class="note aviso-dobra" style="margin-bottom:14px"><summary><b>⚠ Cotação parada em ${L.length} ativo${L.length > 1 ? 's' : ''}</b> <span class="muted small">· ver quais</span></summary><p class="small muted" style="margin:6px 0 0">O valor usa o último preço ou o custo:</p><ul style="margin:6px 0 0 18px;padding:0">${L.join('')}</ul></details>`;
    }
    /* ---------- comparador de renda fixa: duas ofertas, mesmo prazo, valor líquido de IR no vencimento ---------- */
    function montarComparador() {
        const box = $('rf-cmp'); if (!box) return;
        const cdi = CTX.cache.cdiDia, cdiAA = cdi ? (Math.pow(1 + cdi.tx[cdi.dias[cdi.dias.length - 1]] / 100, 252) - 1) * 100 : null;
        const ip = CTX.cache.ipcaMes, ks = ip ? Object.keys(ip.m).sort().slice(-12) : [], ip12 = ks.length === 12 ? (ks.reduce((x, k) => x * (1 + ip.m[k]), 1) - 1) * 100 : null;
        const C = Object.assign({ cdi: cdiAA != null ? +cdiAA.toFixed(2) : 14.9, ipca: ip12 != null ? +ip12.toFixed(2) : 4.5, dias: 720, valor: 10000,
            a: { tipo: 'cdb', idx: 'cdi', taxa: 110 }, b: { tipo: new Date().toLocaleDateString('sv-SE', BRT) >= IR5_DE ? 'lci_ir5' : 'lci_lca', idx: 'cdi', taxa: 92 } }, CTX.cache.cmp || {});
        const anual = o => o.idx === 'cdi' ? C.cdi / 100 * o.taxa / 100 : o.idx === 'ipca' ? (1 + C.ipca / 100) * (1 + o.taxa / 100) - 1 : o.taxa / 100;
        const aliq = o => o.tipo === 'lci_lca' ? 0 : o.tipo === 'lci_ir5' ? IR5 : irRegressivo(C.dias);
        const calc = o => { const aa = anual(o), bruto = C.valor * Math.pow(1 + aa, C.dias / 365), ganho = bruto - C.valor, ir = ganho * aliq(o), liq = bruto - ir; return { aa, bruto, ir, liq, aaLiq: Math.pow(liq / C.valor, 365 / C.dias) - 1 }; };
        const A = calc(C.a), B = calc(C.b), venceA = A.liq >= B.liq, dif = Math.abs(A.liq - B.liq);
        // taxa que um CDB precisaria pagar (em % do CDI) para empatar com a LCI/LCA (isenta ou com IR de 5%), no mesmo prazo
        const equiv = o => { const R = calc(o); if (o.tipo === 'cdb') return null; const alvoAA = Math.pow(1 + (R.liq / C.valor - 1) / (1 - irRegressivo(C.dias)), 365 / C.dias) - 1; return alvoAA / (C.cdi / 100) * 100; };
        const eqA = equiv(C.a), eqB = equiv(C.b);
        const sel = (lado, k, ops) => `<select data-c="${lado}.${k}" style="max-width:100%">${ops.map(([v, t]) => `<option value="${v}"${C[lado][k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
        const col = (lado, R, nome) => `<div class="pc-k${(lado === 'a') === venceA ? '" style="border-color:var(--gold)' : ''}"><b>${nome}</b>
            <label class="small">Tipo${sel(lado, 'tipo', [['cdb', 'CDB, LC, RDB, debênture (com IR)'], ['lci_ir5', 'LCI, LCA, CRI, CRA 2027+ (IR 5%)'], ['lci_lca', 'LCI, LCA, CRI, CRA até 2026 (isento)']])}</label>
            <label class="small">Indexador${sel(lado, 'idx', [['cdi', '% do CDI'], ['ipca', 'IPCA +'], ['pre', 'Prefixado (% a.a.)']])}</label>
            <label class="small">Taxa<input data-c="${lado}.taxa" type="number" step="0.05" inputmode="decimal" value="${C[lado].taxa}"></label>
            <div class="small" style="margin-top:6px">Bruto no vencimento: <b class="pv">${brl(R.bruto)}</b><br>IR: <span class="pv">${R.ir ? brl(R.ir) : 'isento'}</span><br>Líquido: <b class="pv ${(lado === 'a') === venceA ? 'pos' : ''}" style="font-size:16px">${brl(R.liq)}</b><br><span class="muted">${num(R.aaLiq * 100, 2)}% ao ano líquido</span>${(lado === 'a' ? eqA : eqB) != null ? `<br><span class="muted">equivale a um CDB de ${num(lado === 'a' ? eqA : eqB, 1)}% do CDI</span>` : ''}</div></div>`;
        box.innerHTML = `<h2>Comparar ofertas de renda fixa <span class="pill">SIMULAÇÃO</span></h2>
            <div class="fgrid" style="margin-top:8px"><label>Valor (R$)<input data-c="valor" type="number" step="1000" inputmode="decimal" value="${C.valor}"></label>
                <label>Prazo (dias corridos)<input data-c="dias" type="number" step="30" min="30" inputmode="numeric" value="${C.dias}"></label>
                <label>CDI ao ano (%)<input data-c="cdi" type="number" step="0.05" inputmode="decimal" value="${C.cdi}"></label>
                <label>IPCA ao ano (%)<input data-c="ipca" type="number" step="0.05" inputmode="decimal" value="${C.ipca}"></label></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-top:10px">${col('a', A, 'Oferta A')}${col('b', B, 'Oferta B')}</div>
            <p style="margin:10px 0 0"><b class="gold">${venceA ? 'Oferta A' : 'Oferta B'}</b> rende <b class="pv">${brl(dif)}</b> a mais no prazo, já descontado o IR${dif < C.valor * 0.001 ? ' (praticamente empatadas)' : ''}.</p>
            <p class="small muted" style="margin:6px 0 0">Mantém o CDI e o IPCA informados durante todo o prazo (${cdiAA != null ? 'CDI de hoje pelo Banco Central' : 'CDI aproximado'}${ip12 != null ? ', IPCA dos últimos 12 meses' : ''}). IR pela tabela regressiva (22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% acima); LCI, LCA, CRI e CRA emitidos de 01/01/2027 em diante pagam 5% (Lei 15.588/2026) e os anteriores são isentos. Não considera IOF (resgate antes de 30 dias), FGC nem liquidez. Educacional, não é recomendação.</p>`;
        box.querySelectorAll('[data-c]').forEach(el => el.addEventListener('change', () => {
            const [k1, k2] = el.dataset.c.split('.'), v = el.tagName === 'SELECT' ? el.value : Number(String(el.value).replace(',', '.'));
            CTX.cache.cmp = JSON.parse(JSON.stringify(C)); if (k2) CTX.cache.cmp[k1][k2] = v; else CTX.cache.cmp[k1] = v;
            montarComparador();
        }));
    }
    /* ---------- rebalanceamento: alvo por grupo de classes, distância de hoje e divisão do próximo aporte ---------- */
    const GRUPOS_RB = [['rf', 'Renda fixa', ['tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf']], ['prev', 'Previdência', ['previdencia']],
        ['br', 'Ações e ETFs Brasil', ['acao', 'etf', 'bdr']], ['fii', 'FIIs', ['fii']], ['us', 'Exterior', ['acao_us', 'etf_us', 'reit']], ['cripto', 'Cripto', ['cripto']], ['outro', 'Caixa e outros', ['caixa', 'outro']]];
    function dividirAporte(G, aporte) {   // G: [{k, atual, alvoPct}], total de hoje = soma de atual
        const tot = G.reduce((x, g) => x + g.atual, 0) + aporte, out = {};
        const falta = G.map(g => ({ k: g.k, f: Math.max(0, tot * g.alvoPct / 100 - g.atual) })), sf = falta.reduce((x, g) => x + g.f, 0);
        falta.forEach(g => out[g.k] = sf > 0 ? aporte * g.f / sf : 0);
        return out;   // se faltar mais do que o aporte, divide pelo tamanho da falta; se o aporte cobrir tudo, cada grupo chega no alvo
    }
    function montarRebal() {
        const box = $('rebal'); if (!box) return;
        const r = resumoPat(), alvo = Object.assign({}, PREFS.alvo || {}), total = r.mercado || 0;
        const G = GRUPOS_RB.map(([k, nome, cls]) => ({ k, nome, atual: cls.reduce((x, c) => x + (r.porClasse[c] || 0), 0), alvoPct: Number(alvo[k]) || 0 }));
        const vis = G.filter(g => g.atual > 0 || g.alvoPct > 0), soma = G.reduce((x, g) => x + g.alvoPct, 0), aporte = Number(CTX.cache.rbAporte) || 0;
        const ok = Math.abs(soma - 100) < 0.01, dentro = G.filter(g => g.alvoPct > 0), div = ok && aporte > 0 ? dividirAporte(dentro, aporte) : null;
        // grupo sem alvo fica fora da conta (ex.: previdência que você não quer mexer); a base é o que tem alvo
        const base = soma > 0 ? dentro.reduce((x, g) => x + g.atual, 0) : total;
        const outros = G.filter(g => !(g.atual > 0 || g.alvoPct > 0));
        box.innerHTML = `<h2>Rebalanceamento <span class="pill">SIMULAÇÃO</span></h2>
            <p class="small muted" style="margin:0 0 10px">Defina quanto quer em cada grupo (a soma fecha 100%). O painel mostra a distância de hoje até o alvo e como dividir o próximo aporte sem precisar vender nada. Grupo com alvo vazio fica fora da conta.</p>
            <div style="overflow-x:auto"><table class="rb"><thead><tr><th>Grupo</th><th class="r">Hoje</th><th class="r">Alvo</th><th class="rb-b" style="min-width:110px"></th><th class="r rb-d">Diferença</th>${div ? '<th class="r">No aporte</th>' : ''}</tr></thead><tbody>
            ${vis.map(g => { const fora = soma > 0 && !g.alvoPct, hp = fora ? (total ? g.atual / total * 100 : 0) : base ? g.atual / base * 100 : 0, dif = base * g.alvoPct / 100 - g.atual;
                const dTxt = fora ? 'fora da conta' : ok ? (Math.abs(dif) < base * 0.01 ? 'no alvo' : (dif > 0 ? 'faltam ' : 'sobram ') + din(Math.abs(dif))) : '';
                return `<tr><td>${esc(g.nome)}<div class="muted small pv">${din(g.atual)}</div>${dTxt ? `<div class="rb-dm small pv ${fora ? 'muted' : dif > 0 && Math.abs(dif) >= base * 0.01 ? 'gold' : Math.abs(dif) >= base * 0.01 ? 'neg' : ''}">${dTxt}</div>` : ''}</td><td class="r num">${num(hp, 1)}%</td>
                <td class="r"><input class="rb-in" data-rb="${g.k}" type="number" min="0" max="100" step="1" inputmode="decimal" value="${g.alvoPct || ''}" placeholder="0" aria-label="Alvo de ${esc(g.nome)} em %"></td>
                <td class="rb-b"><div class="rb-bar"><i style="width:${Math.min(100, hp).toFixed(1)}%"></i>${g.alvoPct ? `<b style="left:${Math.min(100, g.alvoPct).toFixed(1)}%"></b>` : ''}</div></td>
                <td class="r num pv rb-d ${fora ? 'muted' : ok ? (Math.abs(dif) < base * 0.01 ? '' : dif > 0 ? 'gold' : 'neg') : 'muted'}">${fora ? '<span class="small">fora da conta</span>' : ok ? (Math.abs(dif) < base * 0.01 ? 'no alvo' : (dif > 0 ? 'faltam ' : 'sobram ') + din(Math.abs(dif))) : '—'}</td>
                ${div ? `<td class="r num pv ${div[g.k] > 0.5 ? 'pos' : 'muted'}">${div[g.k] > 0.5 ? din(div[g.k]) : '—'}</td>` : ''}</tr>`; }).join('')}
            </tbody></table></div>
            ${outros.length ? `<details class="small" style="margin-top:6px"><summary class="muted">Incluir outro grupo</summary><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">${outros.map(g => `<label class="small">${esc(g.nome)} <input class="rb-in" data-rb="${g.k}" type="number" min="0" max="100" step="1" inputmode="decimal" placeholder="0" style="width:70px"> %</label>`).join('')}</div></details>` : ''}
            <div style="display:flex;gap:14px;flex-wrap:wrap;align-items:end;margin-top:10px">
                <div class="small">Soma dos alvos: <b class="num ${ok ? 'pos' : soma ? 'neg' : 'muted'}">${num(soma, 0)}%</b>${ok ? '' : soma ? ' · precisa fechar 100%' : ''}</div>
                <label class="small" style="margin-left:auto">Próximo aporte (R$)<input id="rb-ap" type="number" min="0" step="100" inputmode="decimal" value="${aporte || ''}" placeholder="ex.: 3000" style="width:140px;display:block"></label></div>
            <p class="small muted" style="margin:8px 0 0">${div ? 'O aporte vai só para os grupos abaixo do alvo, na proporção do que falta em cada um. ' : ''}Com alvos definidos, o "Hoje" é a fatia dentro dos grupos que entram na conta. Educacional: não é recomendação de investimento.</p>`;
        box.querySelectorAll('.rb-in').forEach(inp => inp.addEventListener('change', () => {
            const v = Number(inp.value); const a = Object.assign({}, PREFS.alvo || {}); if (v > 0) a[inp.dataset.rb] = Math.min(100, v); else delete a[inp.dataset.rb];
            PREFS.alvo = a; salvarPrefs(); montarRebal(); }));
        $('rb-ap').addEventListener('change', e => { CTX.cache.rbAporte = Number(e.target.value) || 0; montarRebal(); });
    }
    /* ---------- dividendos previstos: o que cada ativo pagou por cota em 12 meses × as cotas de hoje, nos mesmos meses ---------- */
    function qtdEm(id, data) {
        const p = window.LXCalc.posicoes(DB.movs.filter(m => m.ativo_id === id && m.data <= data)).get(id);   // respeita desdobramento e grupamento
        return p ? p.qtd : 0;
    }
    // "Por que o mercado mexeu": números do fechamento (calculados aqui) + manchetes do dia; o Lectnex AI só escreve o texto. 1 resposta por pregão (memória por data).
    // números do fechamento + manchetes de um dia (data/dias/AAAA-MM-DD.json) → texto enviado ao Lectnex AI; também usado no Diário do mercado
    function dadosPregao(D) {
        if (!D || !D.ibov || !D.dolar || !D.data) return null;
        const resumo = (s, casas) => { const P = (s.pontos || []).map(p => p[1]).filter(v => v > 0); if (!P.length) return null; const f = P[P.length - 1], ant = s.anterior || P[0];
            return { ab: P[0], f, max: Math.max(...P), min: Math.min(...P), v: (f / ant - 1) * 100, t: `abertura ${num(P[0], casas)}, máxima ${num(Math.max(...P), casas)}, mínima ${num(Math.min(...P), casas)}, fechamento ${num(f, casas)} (${pct((f / ant - 1) * 100)} sobre o dia anterior)` }; };
        const ib = resumo(D.ibov, 0), us = resumo(D.dolar, 4); if (!ib || !us) return null;
        const dd = `${D.data.slice(8, 10)}/${D.data.slice(5, 7)}`;
        const M = (D.marcadores || []).slice(0, 10).map(m => `${m.hora} — ${m.titulo}${m.fonte ? ' (' + m.fonte + ')' : ''}`);
        return { ib, us, dd, texto: `Pregão de ${dd}/${D.data.slice(0, 4)}.\nIbovespa: ${ib.t}.\nDólar à vista: ${us.t}.\nManchetes do dia:\n${M.join('\n') || '(sem manchetes registradas)'}` };
    }
    async function montarPregao() {
        const box = $('vs-pregao'), D = PUB.arq || PUB.dia; if (!box || !D || !D.ibov || !D.dolar) return;
        const agora = new Date().toLocaleString('sv-SE', BRT), hoje = agora.slice(0, 10), fechado = D.data < hoje || agora.slice(11, 16) >= '18:45';
        const dd = `${D.data.slice(8, 10)}/${D.data.slice(5, 7)}`;
        const P0 = dadosPregao(D); if (!P0) return; const { ib, us } = P0;
        const kp = `<div class="vs-pg-k"><span>Ibovespa <b class="num ${cls(ib.v)}">${pct(ib.v)}</b></span><span>Dólar <b class="num ${cls(us.v)}">${pct(us.v)}</b></span></div>`;
        box.hidden = false;
        if (!fechado) { box.innerHTML = `<h2>Por que o mercado mexeu <span class="src">PREGÃO EM ANDAMENTO</span></h2>${kp}<p class="muted small" style="margin:8px 0 0">O Lectnex AI escreve a explicação depois do fechamento (perto das 18h45 de Brasília, quando os dados do dia fecham).</p>`; return; }
        box.innerHTML = `<h2>Por que o mercado mexeu <span class="src">PREGÃO DE ${esc(dd)} · LECTNEX AI</span></h2>${kp}<p class="muted small" style="margin:8px 0 0">Escrevendo…</p>`;
        const texto = P0.texto;
        let r = {};
        try { const { data, error } = await sb.functions.invoke('gemini', { body: { tarefa: 'pregao', texto, data: D.data } }); if (error) { try { r = await error.context.json(); } catch (_) { } } else r = data || {}; } catch (_) { }
        const alvo = $('vs-pregao'); if (!alvo) return;
        const corpo = r.resposta ? `<p class="vs-pg-t">${esc(r.resposta).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n+/g, ' ')}</p><div class="small muted">Explicação gerada por IA (Gemini) a partir dos números do fechamento e das manchetes do dia; os números acima são calculados pelo PRO. ${r.modelo ? esc(r.modelo) : ''}</div>`
            : `<p class="muted small" style="margin:8px 0 0">${esc(r.mensagem || 'O Lectnex AI não respondeu agora; tente mais tarde.')}</p>`;
        alvo.innerHTML = `<h2>Por que o mercado mexeu <span class="src">PREGÃO DE ${esc(dd)} · LECTNEX AI</span></h2>${kp}${corpo}`;
    }
    // Manchetes públicas na Visão geral; "Perguntar" abre a conversa do Lectnex AI já com a notícia
    async function montarManchetes() {
        const box = $('vs-news'); if (!box) return;
        const N = await pub('noticias-agora');
        const L = ((N && N.noticias) || []).slice().sort((a, b) => (b.impacto === 'alto') - (a.impacto === 'alto') || String(b.publicado).localeCompare(String(a.publicado))).slice(0, 6);
        if (!L.length) { box.hidden = true; return; }
        const hm = t => t ? String(t).slice(8, 10) + '/' + String(t).slice(5, 7) + ' ' + String(t).slice(11, 16) : '';
        box.innerHTML = `<h2>Manchetes de agora <span class="src">${N.atualizado_em ? 'ATUALIZADO ' + esc(String(N.atualizado_em).slice(11, 16)) : ''}</span></h2>
            <ul class="vs-nl">${L.map((n, i) => `<li><div><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.titulo)}</a><div class="small muted">${esc(n.fonte || '')}${n.publicado ? ' · ' + esc(hm(n.publicado)) : ''}${n.impacto === 'alto' ? ' · <b class="neg">alto impacto</b>' : ''}</div></div>
                <button type="button" class="vs-ask" data-vs-ask="${i}" aria-label="Perguntar ao Lectnex AI sobre esta manchete">${I.faisca}<span>Perguntar</span></button></li>`).join('')}</ul>`;
        box.querySelectorAll('[data-vs-ask]').forEach(b => b.onclick = () => { const n = L[+b.dataset.vsAsk]; if (n && window.LXPRO_CHAT_MANCHETE) window.LXPRO_CHAT_MANCHETE(n); });
    }
    function previsaoDividendos() {
        const h = new Date().toLocaleDateString('sv-SE', BRT), lim = new Date(Date.now() - 365 * 864e5).toLocaleDateString('sv-SE', BRT);
        const porA = {}, meses = {};
        for (let i = 1; i <= 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); meses[d.toLocaleDateString('sv-SE').slice(0, 7)] = 0; }
        DB.movs.filter(m => ['dividendo', 'jcp', 'rendimento'].includes(m.tipo) && m.data >= lim && m.data <= h).forEach(m => {
            const a = ativoPor(m.ativo_id); if (!a || !naBloco(a)) return; const hoje = (DB.pos.get(a.id) || {}).qtd || 0; if (hoje <= 0) return;
            const qd = qtdEm(a.id, m.data); if (qd <= 0) return;
            const v = Number(m.valor || 0) / qd * hoje * (fx(a) || 0); if (!(v > 0)) return;
            const o = porA[a.id] = porA[a.id] || { a, v: 0, n: 0, meses: new Set() }; o.v += v; o.n++;
            const d = new Date(m.data + 'T12:00:00'); d.setFullYear(d.getFullYear() + 1); let k = d.toISOString().slice(0, 7);
            if (!(k in meses)) { const ks = Object.keys(meses); k = k < ks[0] ? ks[0] : ks[ks.length - 1]; }
            meses[k] += v; o.meses.add(+k.slice(5));
        });
        const L = Object.values(porA).sort((x, y) => y.v - x.v); if (!L.length) return '';
        const tot = L.reduce((x, o) => x + o.v, 0), pat = resumoPat().mercado || 0, mx = Math.max(1, ...Object.values(meses));
        const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
        const W = 720, H = 140, ks = Object.keys(meses), bw = W / 12;
        return `<div class="panel" style="margin-top:14px"><h2>Previsão para os próximos 12 meses <span class="pill">ESTIMATIVA</span></h2>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px">
                <div class="pc-k"><div class="muted small">Total previsto</div><div class="num pv gold" style="font-size:18px;font-weight:700">${din(tot)}</div><div class="small muted">${L.length} ativo(s) pagadores</div></div>
                <div class="pc-k"><div class="muted small">Média por mês</div><div class="num pv" style="font-size:18px;font-weight:700">${din(tot / 12)}</div><div class="small muted">renda passiva estimada</div></div>
                <div class="pc-k"><div class="muted small">Yield sobre o patrimônio</div><div class="num" style="font-size:18px;font-weight:700">${pat ? pct(tot / pat * 100) : '—'}</div><div class="small muted">previsto ÷ valor de hoje</div></div></div>
            <svg viewBox="0 0 ${W} ${H + 22}" style="width:100%;height:auto" role="img" aria-label="Proventos previstos por mês">
            ${ks.map((k, i) => { const v = meses[k], hh = v / mx * H, x = i * bw; return `<rect x="${(x + 4).toFixed(1)}" y="${(H - hh).toFixed(1)}" width="${(bw - 8).toFixed(1)}" height="${Math.max(0, hh).toFixed(1)}" fill="var(--gold)" opacity=".75"><title>${MS[+k.slice(5) - 1]}/${k.slice(2, 4)}: ${din(v)}</title></rect>
                <text x="${(x + bw / 2).toFixed(1)}" y="${H + 15}" fill="var(--muted)" font-size="15" text-anchor="middle" font-family="JetBrains Mono, monospace">${MS[+k.slice(5) - 1]}</text>`; }).join('')}
            <line x1="0" x2="${W}" y1="${H}" y2="${H}" stroke="var(--line2)"/></svg>
            <div style="overflow-x:auto;margin-top:8px"><table><thead><tr><th>Ativo</th><th class="r">Previsto 12m</th><th class="r">Por mês</th><th>Meses de pagamento</th></tr></thead><tbody>
            ${L.map(o => `<tr><td class="mono"><b>${esc(o.a.codigo)}</b></td><td class="r num pv">${din(o.v)}</td><td class="r num pv">${din(o.v / 12)}</td><td class="small">${[...o.meses].sort((x, y) => x - y).map(m => MS[m - 1]).join(', ')}</td></tr>`).join('')}
            </tbody></table></div>
            <p class="small muted" style="margin:8px 0 0">Conta: o que cada ativo pagou por cota nos últimos 12 meses × as cotas que você tem hoje, repetido nos mesmos meses. Empresas mudam o valor e a data; trate como ordem de grandeza, não como promessa.</p></div>`;
    }
    /* ---------- lembrete da declaração anual: card na Visão geral de março a maio ---------- */
    function irpfCardHTML() {
        const h = new Date().toLocaleDateString('sv-SE', BRT), y = +h.slice(0, 4), m = +h.slice(5, 7), ano = y - 1;
        if (m < 3 || m > 5 || PREFS.irpfVisto === y) return '';
        const pronto = ano >= 2027;
        return `<div class="panel" id="vs-irpf" style="margin-top:14px;border-color:rgba(212,179,106,.5);display:flex;gap:14px;align-items:center;flex-wrap:wrap">
            <div style="font-size:26px" aria-hidden="true">🧾</div>
            <div style="flex:1;min-width:220px"><b>Declaração do IR ${y} (ano de ${ano})</b>
                <div class="small muted">${pronto ? `Bens e Direitos em 31/12/${ano}, rendimentos e renda variável mês a mês já estão montados.` : `O Lectnex monta a declaração a partir do ano de 2027. Para a de ${ano}, use os informes de rendimentos das corretoras.`} ${m === 5 ? 'Reta final: o prazo costuma terminar no fim de maio, confira a data na Receita.' : 'Entregar cedo adianta a restituição.'}</div></div>
            ${pronto ? '<a class="btn btn-ghost" href="#/ir-anual">Abrir Declaração anual</a>' : ''}<button type="button" class="btn btn-ghost" id="vs-irpf-ok" aria-label="Dispensar o lembrete deste ano">Ok</button></div>`;
    }
    /* ---------- meta de patrimônio: ritmo atual (aporte médio e rentabilidade dos últimos 12 meses) projetado até a data ---------- */
    function projetarMeta(sm, meta) {
        if (!meta || !(meta.valor > 0) || !meta.data || !sm.length) return null;
        const ult = sm[sm.length - 1], ult12 = sm.slice(-12), P = ult.patrimonio;
        const hoje = new Date(), alvo = new Date(meta.data + 'T12:00:00'), n = Math.max(0, (alvo.getFullYear() - hoje.getFullYear()) * 12 + alvo.getMonth() - hoje.getMonth());
        const aporte = ult12.reduce((x, e) => x + e.aporte, 0) / ult12.length;
        // rentabilidade mensal média (geométrica) dos últimos 12 meses, limitada a 0%–2% ao mês para a projeção não explodir
        const g = Math.pow(ult12.reduce((x, e) => x * (1 + (e.r || 0)), 1), 1 / ult12.length) - 1, r = meta.taxa != null ? Math.pow(1 + meta.taxa / 100, 1 / 12) - 1 : Math.min(0.02, Math.max(0, g));
        const fv = (a, nn) => r ? P * Math.pow(1 + r, nn) + a * (Math.pow(1 + r, nn) - 1) / r : P + a * nn;
        const proj = fv(aporte, n), falta = meta.valor - P * Math.pow(1 + r, n);
        const aporteNec = n ? (r ? falta * r / (Math.pow(1 + r, n) - 1) : falta / n) : Math.max(0, meta.valor - P);
        let quando = null; for (let k = 0; k <= 600; k++) if (fv(aporte, k) >= meta.valor) { quando = k; break; }
        return { P, n, aporte, r, rAno: Math.pow(1 + r, 12) - 1, proj, aporteNec: Math.max(0, aporteNec), ok: proj >= meta.valor, pct: Math.min(100, P / meta.valor * 100), quando, meses12: ult12.length };
    }
    function metaTexto(sm) {
        const M = projetarMeta(sm, PREFS.meta); if (!M) return null;
        return { v: `${num(M.pct, 0)}% de ${brl(PREFS.meta.valor)}`, s: M.ok ? `no ritmo para ${dBR(PREFS.meta.data).slice(3)}` : `faltam ${brl(M.aporteNec - M.aporte)}/mês de aporte`, ok: M.ok };
    }
    async function montarMeta() {
        const box = $('meta'); if (!box) return;
        const { sm } = await serieCarteira(); if (!$('meta')) return;
        const chM = blocoAtivo() === 'US' ? 'metaUS' : 'meta', meta = PREFS[chM] || {}, M = projetarMeta(sm, meta);
        const mesAno = k => { const [y, m] = [Math.floor(k / 12), k % 12], d = new Date(); d.setMonth(d.getMonth() + k); return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }); };
        box.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><h2 style="margin:0">Meta de patrimônio · ${BLOCO_NOME[blocoAtivo() || 'BR']} <span class="pill">SIMULAÇÃO</span></h2></div>
            <div class="fgrid" style="margin-top:8px"><label>Quero chegar a (${blocoAtivo() === 'US' ? 'US$' : 'R$'})<input id="mt-v" type="number" min="0" step="1000" inputmode="decimal" value="${meta.valor || ''}" placeholder="ex.: 500000"></label>
                <label>Até<input id="mt-d" type="month" value="${(meta.data || '').slice(0, 7)}"></label>
                <label>Rentabilidade anual da projeção (%)<input id="mt-t" type="number" step="0.1" inputmode="decimal" value="${meta.taxa ?? ''}" placeholder="vazio = a sua dos últimos 12 meses"></label></div>
            ${!M ? '<p class="small muted" style="margin:8px 0 0">Informe o valor e a data para ver se o seu ritmo de aportes e de rentabilidade chega lá.</p>' : `
            <div style="margin-top:12px;height:12px;border-radius:6px;background:var(--line);overflow:hidden"><div style="height:100%;width:${M.pct.toFixed(1)}%;background:var(--gold)"></div></div>
            <div class="small" style="display:flex;justify-content:space-between;margin-top:4px"><span class="pv">${din(M.P)} hoje (${num(M.pct, 1)}%)</span><span class="pv">meta ${din(meta.valor)}</span></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px">
                <div class="pc-k"><div class="muted small">No ritmo atual, em ${mesAno(M.n)}</div><div class="num pv ${M.ok ? 'pos' : 'gold'}" style="font-size:18px;font-weight:700">${din(M.proj)}</div><div class="small muted">${M.ok ? 'chega na meta' : `${num(M.proj / meta.valor * 100, 0)}% da meta`}</div></div>
                <div class="pc-k"><div class="muted small">Aporte médio (${M.meses12} meses)</div><div class="num pv" style="font-size:18px;font-weight:700">${din(M.aporte)}/mês</div><div class="small muted">rentabilidade ${num(M.rAno * 100, 1)}% ao ano${meta.taxa == null ? ' (a sua)' : ' (a informada)'}</div></div>
                <div class="pc-k"><div class="muted small">Aporte necessário para a meta</div><div class="num pv ${M.ok ? 'pos' : 'gold'}" style="font-size:18px;font-weight:700">${din(M.aporteNec)}/mês</div><div class="small muted">${M.ok ? 'você já aporta o suficiente' : `${din(M.aporteNec - M.aporte)} a mais por mês`}</div></div>
                <div class="pc-k"><div class="muted small">No ritmo atual, chega em</div><div class="num" style="font-size:18px;font-weight:700">${M.quando == null ? 'mais de 50 anos' : M.quando === 0 ? 'já chegou' : mesAno(M.quando)}</div><div class="small muted">mantendo aporte e rentabilidade</div></div></div>
            <p class="small muted" style="margin:8px 0 0">Projeção educacional com juros compostos: patrimônio de hoje e o aporte médio dos últimos meses rendendo a taxa acima (a sua rentabilidade média mensal dos últimos 12 meses, limitada a 0%–2% ao mês, se você não informar outra). Não considera inflação nem IR futuro: para pensar em valores de hoje, informe uma rentabilidade real (descontada a inflação).</p>`}`;
        const salvar = () => { const v = Number($('mt-v').value), d = $('mt-d').value, t = $('mt-t').value; PREFS[chM] = v > 0 && d ? { valor: v, data: d + '-01', taxa: t === '' ? null : Number(t) } : null; clearTimeout(box._t); box._t = setTimeout(() => { salvarPrefs(true); montarMeta(); }, 700); };
        ['mt-v', 'mt-d', 'mt-t'].forEach(id => $(id).addEventListener('change', salvar));
    }
    /* ---------- resumo do mês que fechou: aparece na Visão geral nos primeiros dias do mês (o aviso no celular sai no dia 1º) ---------- */
    const mesAnterior = () => { const h = new Date().toLocaleDateString('sv-SE', BRT), y = +h.slice(0, 4), m = +h.slice(5, 7); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };
    async function resumoDoMes(mes) {
        const { H, sm } = await serieCarteira('BR'), x = sm.find(e => e.mes === mes); if (!x) return null;
        const i = sm.indexOf(x), ant = i > 0 ? sm[i - 1] : null;
        const [y, m] = mes.split('-').map(Number), prox = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
        const venc = DB.ativos.filter(a => RF_CLASSES.includes(a.classe) && (a.rf_vencimento || '').startsWith(prox) && (DB.pos.get(a.id) || {}).qtd > 0);
        // day trade (Diário de trades): mesmo código de DARF (6015), soma com o swing trade
        let TT = []; try { if (window.LXPRO_TRADER) TT = await (window.LXPRO_TRADER.tradesIR || window.LXPRO_TRADER.trades)(CTX); } catch (_) { }
        const AP = window.LXCalc.apuracaoIR(DB.movs, DB.ativos, TT, window.LXCalc.opcIR(PREFS)).mes(mes), IR = AP.swing || undefined, DT = AP.dayTrade;
        // DARF único (swing + day trade, mínimo de R$ 10 sobre a soma)
        const DF = AP.darf || { darf: 0 };
        const darfSw = DF.darf ? DF.sw + (DF.acumAnterior || 0) : 0, darfDt = DF.darf ? DF.dt : 0;
        return { darfSw, darfDt, dtRes: DT ? DT.resultado : null, metaTxt: metaTexto(sm),
            mes, pat: x.patrimonio, patAnt: ant ? ant.patrimonio : null, r: x.r, cdi: H.cdi[mes] ?? null, aporte: x.aporte, prov: x.proventos, estimado: x.estimado,
            darf: Math.round((darfSw + darfDt) * 100) / 100, darfVenc: DF.vencimento || null, venc: venc.map(a => ({ codigo: a.codigo, data: a.rf_vencimento })), prox };
    }
    async function montarResumoMensal() {
        const box = $('vs-resumo'); if (!box || !DB.movs.length) return;
        const mes = mesAnterior(), dia = +new Date().toLocaleDateString('sv-SE', BRT).slice(8, 10);
        if (dia > 10 || PREFS.resumoVisto === mes) return;
        const R = await resumoDoMes(mes); if (!R || !$('vs-resumo')) return;
        // guarda um retrato pequeno do mês (histórico em Relatórios)
        PREFS.resumos = PREFS.resumos || {};
        if (!PREFS.resumos[mes]) { PREFS.resumos[mes] = { pat: R.pat, r: R.r, cdi: R.cdi, aporte: R.aporte, prov: R.prov, darf: R.darf }; const ks = Object.keys(PREFS.resumos).sort(); while (ks.length > 24) delete PREFS.resumos[ks.shift()]; salvarPrefs(); }
        const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'], nm = k => MES[+k.slice(5) - 1];
        const pc = v => v == null ? '—' : (v >= 0 ? '+' : '') + num(v * 100, 2) + '%';
        const k = (t, v, s, c) => `<div class="pc-k"><div class="muted small">${t}</div><div class="num pv ${c || ''}" style="font-size:18px;font-weight:700">${v}</div>${s ? `<div class="small muted">${s}</div>` : ''}</div>`;
        box.innerHTML = `<section class="panel rs-mes" style="margin-bottom:14px;border-color:var(--gold)"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
                <h2 style="margin:0">Resumo de ${nm(mes)} <span class="src">MÊS FECHADO · BRASIL (R$)</span></h2>
                <button type="button" class="rs-mes-ab" aria-expanded="false" onclick="const s=this.closest('.rs-mes');s.classList.toggle('aberto');this.setAttribute('aria-expanded',s.classList.contains('aberto'));this.textContent=s.classList.contains('aberto')?'Fechar':'${brl(R.pat).replace(/'/g, '')} · ${pc(R.r)} ▸'">${brl(R.pat)} · ${pc(R.r)} ▸</button>
                <div style="display:flex;gap:8px"><a class="btn" href="#/relatorios" id="rs-rel">Relatório completo</a><button class="btn" id="rs-ok" type="button">Dispensar</button></div></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:10px">
                ${k('Patrimônio no fim do mês', brl(R.pat), R.patAnt != null ? `${R.pat - R.patAnt >= 0 ? '+' : ''}${brl(R.pat - R.patAnt)} no mês${R.estimado ? ' · parte pelo custo' : ''}` : '')}
                ${k('Rentabilidade da carteira', pc(R.r), R.cdi != null ? `CDI ${pc(R.cdi)} · ${R.cdi ? num(R.r / R.cdi * 100, 0) + '% do CDI' : ''}` : 'CDI do mês ainda não saiu', R.r > 0 ? 'pos' : R.r < 0 ? 'neg' : '')}
                ${k('Aportes líquidos', brl(R.aporte), '')}${k('Proventos recebidos', brl(R.prov), '', R.prov > 0 ? 'pos' : '')}
                ${k('IR a pagar (DARF 6015)', R.darf ? brl(R.darf) : 'nada', R.darf ? `vence ${dBR(R.darfVenc)}${R.darfSw && R.darfDt ? ` · swing ${brl(R.darfSw)} + day trade ${brl(R.darfDt)}` : R.darfDt ? ' · day trade' : ' · swing trade'}` : R.dtRes != null ? `day trade no mês: ${brl(R.dtRes)}` : 'sem imposto de renda variável', R.darf ? 'gold' : '')}
                ${R.metaTxt ? k('Meta de patrimônio', R.metaTxt.v, R.metaTxt.s, R.metaTxt.ok ? 'pos' : 'gold') : ''}
                ${k(`Vencimentos em ${nm(R.prox)}`, String(R.venc.length), R.venc.length ? R.venc.map(v => `${esc(v.codigo)} (${dBR(v.data).slice(0, 5)})`).join(', ') : 'nenhum título vence')}</div></section>`;
        $('rs-ok').onclick = () => { PREFS.resumoVisto = mes; salvarPrefs(); box.innerHTML = ''; };
        $('rs-rel').onclick = () => { CTX.cache.relPer = 'mesant'; };
    }
    /* ---------- calendário dos próximos 12 meses: vencimentos de renda fixa, cupons do Tesouro e proventos de FIIs ---------- */
    function calendarioHTML() {
        const hoje = new Date().toLocaleDateString('sv-SE', BRT), fim = new Date(Date.now() + 366 * 864e5).toLocaleDateString('sv-SE', BRT), ev = [];
        const qtd = a => (DB.pos.get(a.id) || {}).qtd || 0;
        const valAtual = a => { const p = DB.pos.get(a.id), pr = precoBRL(a.id); return p && p.qtd > 0 ? (pr != null ? p.qtd * pr : p.valorInformado != null ? p.valorInformado : p.custo) : 0; };
        const cdi = CTX.cache.cdiDia, cdiAA = cdi ? Math.pow(1 + cdi.tx[cdi.dias[cdi.dias.length - 1]] / 100, 252) - 1 : null;
        const ip = CTX.cache.ipcaMes, ipAA = ip ? Math.pow(1 + ip.m[ip.ult], 12) - 1 : null;
        // vencimentos: valor de hoje levado até o vencimento pela taxa contratada (CDI e IPCA de hoje mantidos)
        DB.ativos.filter(a => RF_CLASSES.includes(a.classe) && a.rf_vencimento && a.rf_vencimento > hoje && a.rf_vencimento <= fim && qtd(a) > 0).forEach(a => {
            const v = valAtual(a), anos = (new Date(a.rf_vencimento) - new Date(hoje)) / 864e5 / 365, t = Number(a.rf_taxa) / 100;
            const aa = a.rf_indexador === 'cdi' && cdiAA != null && t ? cdiAA * t : a.rf_indexador === 'pre' && t ? t : a.rf_indexador === 'ipca' && ipAA != null && a.rf_taxa != null ? (1 + ipAA) * (1 + t) - 1 : null;
            const titulo = DB.cot[a.id] && DB.cot[a.id].titulo;
            const vf = titulo && /^Tesouro Prefixado$/.test(titulo.tipo) ? qtd(a) * 1000 : aa != null ? v * Math.pow(1 + aa, anos) : null;
            ev.push({ data: a.rf_vencimento, tipo: 'Vencimento', a, valor: vf != null ? vf : v, est: vf == null ? 'valor de hoje' : 'estimado', ico: '⏳' });
        });
        // cupons semestrais do Tesouro: prefixado com juros (10% a.a. → R$ 48,81 por título); IPCA+ com juros (6% a.a. sobre o valor nominal atualizado)
        DB.ativos.filter(a => a.classe === 'tesouro' && qtd(a) > 0 && DB.cot[a.id] && DB.cot[a.id].titulo).forEach(a => {
            const t = DB.cot[a.id].titulo, v = t.vencimento; if (!/Juros Semestrais/.test(t.tipo)) return;
            const mesV = +v.slice(5, 7), meses = [mesV, ((mesV + 5) % 12) + 1], dia = v.slice(8, 10);
            for (let y = +hoje.slice(0, 4); y <= +fim.slice(0, 4); y++) meses.forEach(m => {
                const d = `${y}-${String(m).padStart(2, '0')}-${dia}`; if (d <= hoje || d > fim || d > v) return;
                const pf = /Prefixado/.test(t.tipo), valor = pf ? qtd(a) * 48.81 : qtd(a) * t.pu_base * 0.029563;
                ev.push({ data: d, tipo: 'Cupom do Tesouro', a, valor, est: pf ? 'bruto' : '≈ bruto', ico: '💵' });
            });
        });
        // FIIs: rendimentos já anunciados (B3) e, nos meses seguintes, o último valor por cota repetido como estimativa
        const fundos = (PUB.fiip && PUB.fiip.fundos) || {};
        DB.ativos.filter(a => a.classe === 'fii' && qtd(a) > 0).forEach(a => {
            const evs = (fundos[a.codigo.toUpperCase()] || []).filter(e => e.pag).sort((x, y) => x.pag.localeCompare(y.pag));
            const anunc = evs.filter(e => e.pag > hoje); anunc.forEach(e => ev.push({ data: e.pag, tipo: 'Rendimento anunciado', a, valor: qtd(a) * e.valor, est: 'anunciado', ico: '🏢' }));
            const ult = evs[evs.length - 1]; if (!ult) return;
            let d = new Date((anunc.length ? anunc[anunc.length - 1].pag : ult.pag) + 'T12:00:00Z');
            for (let k = 0; k < 3; k++) { d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, Math.min(d.getUTCDate(), 28))); const ds = d.toISOString().slice(0, 10); if (ds > hoje && ds <= fim) ev.push({ data: ds, tipo: 'Rendimento estimado', a, valor: qtd(a) * ult.valor, est: 'pelo último valor', ico: '🏢' }); }
        });
        // ações: dividendos e JCP já anunciados, pelas ações que você tinha na data com
        proventosCalc().filter(x => x.estado === 'receber' && x.fonte === 'acao' && x.e.pag <= fim).forEach(x => ev.push({ data: x.e.pag, tipo: x.e.tipo === 'jcp' ? 'JCP anunciado (líquido)' : 'Dividendo anunciado', a: x.a, valor: x.total, est: 'anunciado', ico: '🏭' }));
        if (!ev.length) return '';
        ev.sort((x, y) => x.data.localeCompare(y.data));
        const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
        const porMes = {}; ev.forEach(e => (porMes[e.data.slice(0, 7)] = porMes[e.data.slice(0, 7)] || []).push(e));
        const nomeA = a => esc(a.classe === 'tesouro' && nomeAtivo(a) ? nomeAtivo(a) : a.codigo);
        return `<section class="panel" style="margin-top:14px"><h2>Próximos 12 meses <span class="src">VENCIMENTOS · CUPONS · PROVENTOS</span></h2>
            <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin-top:8px">
            ${Object.entries(porMes).map(([m, L]) => `<div class="pc-k"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>${MES[+m.slice(5) - 1]}/${m.slice(2, 4)}</b><span class="num pv gold">${brl(L.reduce((x, e) => x + (e.valor || 0), 0))}</span></div>
                ${L.map(e => `<div class="small" style="display:flex;justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding-top:4px"><span>${e.ico} ${dBR(e.data).slice(0, 5)} · <b class="mono">${nomeA(e.a)}</b><br><span class="muted">${e.tipo} · ${e.est}</span></span><span class="num pv">${brl(e.valor)}</span></div>`).join('')}</div>`).join('')}
            </div><p class="small muted" style="margin:10px 0 0">Vencimentos: valor de hoje levado até a data pela taxa contratada, mantendo o CDI e o IPCA atuais (estimativa, antes do IR). Cupons do Tesouro com juros: prefixado R$ 48,81 por título; IPCA+ cerca de 2,96% do valor nominal atualizado, brutos. FIIs: rendimentos já anunciados pela B3 e, depois deles, o último valor por cota repetido (estimativa).</p></section>`;
    }
    /* ---------- previdência no histórico mensal: valor de cada mês pela cota do fundo (CVM) no fim do mês ---------- */
    async function carregarCotasPrev() {
        CTX.cache.cotas = CTX.cache.cotas || {};
        const ks = [...new Set(DB.ativos.filter(a => a.classe === 'previdencia' && a.cnpj_fundo).map(a => a.cnpj_fundo.slice(0, 2)))];
        await Promise.all(ks.filter(k => !CTX.cache.cotas[k]).map(async k => { CTX.cache.cotas[k] = await pub('cotas/' + k); }));
    }
    // preço "por unidade" no fim do mês, coerente com a quantidade que a série mensal usa:
    // lançada em cotas → a própria cota; lançada como valor aplicado (quantidade 1 por aporte) → cotas acumuladas × cota do mês ÷ quantidade
    function precoPrevMes(a, mes) {
        if (!a.cnpj_fundo) return null;
        const sh = (CTX.cache.cotas || {})[a.cnpj_fundo.slice(0, 2)], f = sh && sh.fundos && sh.fundos[a.cnpj_fundo];
        const cm = f && f.meses && f.meses[mes]; if (!cm) return null;
        const fim = mes + '-31', E = ['compra', 'saldo_inicial', 'transferencia_entrada'], S = ['venda', 'transferencia_saida'];
        const M = DB.movs.filter(m => m.ativo_id === a.id && m.data <= fim).sort((x, y) => x.data.localeCompare(y.data));
        if (!M.length) return null;
        if (M.filter(m => E.includes(m.tipo)).some(m => Number(m.quantidade) !== 1)) return cm;
        let cotas = 0, qtd = 0;
        for (const m of M) {
            const s = E.includes(m.tipo) ? 1 : S.includes(m.tipo) ? -1 : 0; if (!s) continue;
            const ce = cotaEm(f, m.data); if (!ce) return null;
            cotas += s * Number(m.quantidade || 0) * Number(m.preco || 0) / ce.c; qtd += s * Number(m.quantidade || 0);
        }
        return cotas > 0 && qtd > 0 ? cotas * cm / qtd : null;
    }
    /* ---------- previdência × CDI: a cota do fundo (já líquida da taxa de administração) contra o CDI acumulado, até 36 meses ---------- */
    async function montarPrevCdi() {
        const box = $('rf-prev'); if (!box) return;
        CTX.cache.cotas = CTX.cache.cotas || {};
        const L = DB.ativos.filter(a => a.classe === 'previdencia' && a.cnpj_fundo && (DB.pos.get(a.id) || {}).qtd > 0);
        const F = [];
        for (const a of L) { const k = a.cnpj_fundo.slice(0, 2); if (!CTX.cache.cotas[k]) CTX.cache.cotas[k] = await pub('cotas/' + k); const f = CTX.cache.cotas[k] && CTX.cache.cotas[k].fundos && CTX.cache.cotas[k].fundos[a.cnpj_fundo]; if (f && Object.keys(f.meses || {}).length > 2) F.push({ a, f }); }
        if (!$('rf-prev')) return;
        if (!F.length) { box.innerHTML = '<h2>Previdência × CDI</h2><p class="muted small">O histórico das cotas deste fundo ainda não está disponível. Ele é atualizado todo dia útil com os dados da CVM.</p>'; return; }
        const ini = F.map(x => Object.keys(x.f.meses).sort()[0]).sort()[0];
        if (!CTX.cache.cdiMes) {
            const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.4391/dados?formato=json&dataInicial=01/${ini.slice(5, 7)}/${ini.slice(0, 4)}`).then(r => r.ok ? r.json() : []).catch(() => []);
            CTX.cache.cdiMes = Object.fromEntries((Array.isArray(r) ? r : []).map(x => [x.data.slice(6, 10) + '-' + x.data.slice(3, 5), Number(x.valor) / 100]));
        }
        const CDI = CTX.cache.cdiMes, temCdi = Object.keys(CDI).length > 0;
        const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], rot = m => `${MES[+m.slice(5) - 1]}/${m.slice(2, 4)}`;
        const pct = v => v == null ? '—' : (v >= 0 ? '+' : '') + num(v * 100, 1) + '%';
        const blocos = F.map(({ a, f }) => {
            // a cota do fim de cada mês; o último mês só entra quando o CDI dele já saiu (o Banco Central publica após o fechamento)
            let ms = Object.keys(f.meses).sort().slice(-37);
            if (temCdi) { while (ms.length > 2 && !(ms[ms.length - 1] in CDI)) ms.pop(); }
            const b = f.meses[ms[0]], cel = innerWidth < 640, W = cel ? 400 : 720, G = cel ? 210 : 170;
            let c = 1; const s = ms.map((m, k) => { if (k) c *= 1 + (CDI[m] || 0); return { m, f: f.meses[m] / b - 1, cdi: temCdi ? c - 1 : null }; });
            const per = (n) => { if (s.length <= n) return null; const x = s[s.length - 1], y = s[s.length - 1 - n], rf = (1 + x.f) / (1 + y.f) - 1, rc = temCdi ? (1 + x.cdi) / (1 + y.cdi) - 1 : null; return { rf, rc, pc: rc ? rf / rc * 100 : null }; };
            const p12 = per(12), pT = per(s.length - 1), nT = s.length - 1;
            const vals = s.flatMap(x => [x.f, x.cdi]).filter(v => v != null), lo = Math.min(0, ...vals), hi = Math.max(.01, ...vals);
            const X = k => k / (s.length - 1) * W, Y = v => G - (v - lo) / (hi - lo) * G;
            const pl = key => s.map((x, k) => `${X(k).toFixed(1)},${Y(x[key]).toFixed(1)}`).join(' ');
            const passo = Math.max(1, Math.ceil(s.length / (cel ? 4 : 7)));
            const eixo = s.map((x, k) => k % passo === 0 || k === s.length - 1 ? `<text x="${X(k).toFixed(1)}" y="${G + 20}" fill="var(--muted)" stroke="none" font-size="14" text-anchor="middle" font-family="JetBrains Mono, monospace">${rot(x.m)}</text>` : '').join('');
            const fim = s[s.length - 1], abaixo = temCdi && pT && pT.pc != null && pT.pc < 100;
            const card = (t, o) => `<div class="pc-k"><div class="muted small">${t}</div>${o ? `<div class="num"><b class="${cls(o.rf)}">${pct(o.rf)}</b> <span class="muted small">fundo</span></div><div class="num small">${pct(o.rc)} <span class="muted">CDI</span>${o.pc != null ? ` · <b class="${o.pc >= 100 ? 'pos' : 'neg'}">${num(o.pc, 0)}% do CDI</b>` : ''}</div>` : '<div class="muted small">histórico curto</div>'}</div>`;
            return `<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;align-items:baseline"><b class="mono">${esc(a.codigo)}</b><span class="muted small">${esc(f.n)}</span></div>
                <svg viewBox="-28 -6 ${W + 56} ${G + 30}" style="width:100%;height:auto;margin-top:6px" role="img" aria-label="Cota do fundo contra o CDI acumulado">
                    <line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line)" stroke-dasharray="4 4"/>
                    ${temCdi ? `<polyline points="${pl('cdi')}" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="6 4"/>` : ''}
                    <polyline points="${pl('f')}" fill="none" stroke="var(--gold)" stroke-width="2.4"/>
                    <circle cx="${X(s.length - 1).toFixed(1)}" cy="${Y(fim.f).toFixed(1)}" r="4" fill="var(--gold)"/>${eixo}</svg>
                <div class="small" style="display:flex;gap:14px;flex-wrap:wrap;margin:2px 0 8px"><span><span style="display:inline-block;width:14px;height:3px;background:var(--gold);vertical-align:middle"></span> Cota do fundo</span>${temCdi ? '<span class="muted"><span style="display:inline-block;width:14px;border-top:2px dashed var(--muted);vertical-align:middle"></span> CDI acumulado</span>' : '<span class="muted">CDI indisponível agora (Banco Central)</span>'}</div>
                <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">${card('12 meses', p12)}${card(`${nT} meses (${rot(s[0].m)} a ${rot(fim.m)})`, pT)}</div>
                <div class="rx" data-rx="${a.id}" data-r12="${p12 ? p12.rf : temCdi && pT ? pT.rc / Math.max(1, nT / 12) : 0.1}" style="margin-top:10px"></div>
                ${abaixo ? `<div class="note" style="margin-top:8px">No período, o fundo rendeu <b>${num(pT.pc, 0)}% do CDI</b>. Vale comparar com outros fundos da mesma seguradora ou pedir portabilidade (não paga IR nem muda a tabela).</div>` : ''}</div>`;
        }).join('<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">');
        box.innerHTML = `<h2>Previdência × CDI</h2>${blocos}`;
        box.querySelectorAll('.rx').forEach(raioX);
        box.insertAdjacentHTML('beforeend', `<p class="small muted" style="margin:10px 0 0">Rentabilidade da cota do fundo (CVM, fim de cada mês), já líquida da taxa de administração e antes do IR. Não inclui taxa de carregamento cobrada pela seguradora sobre os aportes. CDI mensal do Banco Central (série 4391).</p>`);
    }
    /* ---------- Raio-X de custos da previdência: quanto a taxa de administração consome por ano e em 10 anos (simulação) ---------- */
    function raioX(el) {
        const id = el.dataset.rx, a = ativoPor(id), p = DB.pos.get(id), pr = precoBRL(id);
        const saldo = p && p.qtd > 0 ? (pr != null ? p.qtd * pr : p.custo) : 0;
        PREFS.prevTaxas = PREFS.prevTaxas || {};
        const cfg = Object.assign({ adm: null, alvo: 0.5 }, PREFS.prevTaxas[id] || {});
        const liq12 = Number(el.dataset.r12) || 0.1;
        const desenhar = () => {
            const t1 = cfg.adm, t2 = cfg.alvo;
            let res = '<span class="muted">Informe a taxa de administração do plano (está na lâmina ou no extrato da seguradora).</span>';
            if (t1 != null && t1 >= 0 && saldo > 0) {
                const bruto = (1 + liq12) * (1 + t1 / 100) - 1;          // rendimento antes da taxa, estimado pelo último ano da cota
                const v1 = saldo * Math.pow(1 + bruto - t1 / 100, 10), v2 = saldo * Math.pow(1 + bruto - t2 / 100, 10);
                const custoAno = saldo * t1 / 100;
                res = `Hoje a taxa custa cerca de <b class="pv">${brl(custoAno)}</b> por ano sobre ${brl(saldo)} de saldo.
                    ${t1 > t2 ? `Em 10 anos, sem novos aportes e com o mesmo rendimento bruto, um plano com taxa de ${num(t2, 2)}% teria cerca de <b class="pos pv">${brl(v2 - v1)}</b> a mais (${brl(v1)} contra ${brl(v2)}).` : `A taxa já está no nível do fundo comparado.`}`;
            }
            el.querySelector('.rx-res').innerHTML = res;
        };
        el.innerHTML = `<div class="rf-bloco" style="padding:10px 12px"><div class="rf-tit">Raio-X de custos <span class="pill">SIMULAÇÃO</span></div>
            <div class="fgrid" style="margin-top:6px"><label>Taxa de administração do plano (% a.a.)<input type="number" step="0.01" min="0" max="10" inputmode="decimal" data-k="adm" value="${cfg.adm ?? ''}" placeholder="ex.: 1,5"></label>
            <label>Comparar com taxa de (% a.a.)<input type="number" step="0.01" min="0" max="10" inputmode="decimal" data-k="alvo" value="${cfg.alvo}"></label></div>
            <p class="small rx-res" style="margin:8px 0 0"></p>
            <p class="small muted" style="margin:6px 0 0">Estimativa educacional: usa o rendimento da cota nos últimos 12 meses como base, não considera IR, carregamento nem novos aportes. Portabilidade entre planos não paga IR.</p></div>`;
        el.querySelectorAll('input[data-k]').forEach(inp => inp.addEventListener('input', () => {
            const v = inp.value === '' ? null : Number(String(inp.value).replace(',', '.'));
            cfg[inp.dataset.k] = v == null || !isFinite(v) ? (inp.dataset.k === 'alvo' ? 0.5 : null) : v;
            PREFS.prevTaxas[id] = cfg; clearTimeout(el._t); el._t = setTimeout(salvarPrefs, 800); desenhar();
        }));
        desenhar();
    }
    async function montarEvolucao() {
        const box = $('evo'); if (!box) return;
        const B = blocoAtivo(), MB = DB.movs.filter(m => naBloco(ativoPor(m.ativo_id) || {}, B));
        if (!MB.length) { box.innerHTML = '<h2>Evolução patrimonial</h2><p class="muted small">Aparece quando houver movimentações lançadas.</p>'; return; }
        const H = await carregarHistorico(); if (!$('evo')) return;
        const ini = inicioPos(MB).slice(0, 7), atual = new Date().toLocaleDateString('sv-SE', BRT).slice(0, 7);
        const meses = []; for (let y = +ini.slice(0, 4), mm = +ini.slice(5, 7); ; mm++) { if (mm > 12) { mm = 1; y++; } const k = `${y}-${String(mm).padStart(2, '0')}`; if (k > atual) break; meses.push(k); }
        while (meses.length > 60) meses.shift();
        const { movs, precoMes } = baseSerie(H, B, atual);
        const smTodo = window.LXCalc.serieMensal(movs, meses, precoMes);
        if (!smTodo.length) return;
        // filtro de período: recomeça a rentabilidade, os aportes e os índices a partir do primeiro mês da janela
        let per = 'tudo'; try { per = localStorage.getItem('lx-pro-evo-per') || 'tudo'; } catch (_) { }
        const PER = [['12m', '12 meses'], ['ano', `${atual.slice(0, 4)}`], ['tudo', 'Desde o início']];
        let janela = per === '12m' ? smTodo.slice(-12) : per === 'ano' ? smTodo.filter(x => x.mes.slice(0, 4) === atual.slice(0, 4)) : smTodo;
        if (!janela.length) janela = smTodo;
        const k0 = smTodo.indexOf(janela[0]), base = k0 > 0 ? smTodo[k0 - 1].patrimonio : 0;
        let ac = 1, ap = base; const sm = janela.map(x => { ac *= 1 + x.r; ap += x.aporte; return Object.assign({}, x, { acum: ac - 1, aportesAcum: ap }); });
        let c = 1, i = 1; const bench = sm.map(x => { c *= 1 + (H.cdi[x.mes] || 0); i *= 1 + (H.ipca[x.mes] || 0); return { cdi: c - 1, ipca: i - 1, temCdi: x.mes in H.cdi }; });
        // Ibovespa e IFIX: variação acumulada desde o fechamento do mês anterior ao primeiro mês (mesma base do CDI)
        const mesAnt = k => { let [y, m] = k.split('-').map(Number); m--; if (!m) { m = 12; y--; } return `${y}-${String(m).padStart(2, '0')}`; };
        const serieIdx = nome => { const S = (H.idx || {})[nome] || {}, b = S[mesAnt(sm[0].mes)]; if (!b) return null; let ult = 0; return sm.map(x => { if (S[x.mes]) ult = S[x.mes] / b - 1; return ult; }); };
        const ibov = serieIdx('IBOV'), ifix = serieIdx('IFIX'), varMes = (nome, k) => { const S = (H.idx || {})[nome] || {}; return S[k] && S[mesAnt(k)] ? S[k] / S[mesAnt(k)] - 1 : null; };
        const ult = sm[sm.length - 1];
        const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], rot = m => `${MES[+m.slice(5) - 1]}/${m.slice(2, 4)}`;
        // Os dois gráficos usam o mesmo desenhador do Trading Desk: eixo de valores, grade e leitura ao passar o mouse ou o dedo.
        const ouro = () => getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#19D3C5';
        const corIbov = document.documentElement.dataset.tema === 'claro' ? '#475467' : '#E8E3D3';   // o tom claro some no fundo branco
        const curto = v => { const a = Math.abs(v), sn = v < 0 ? '−' : ''; return sn + (a >= 1e6 ? num(a / 1e6, a >= 1e7 ? 1 : 2) + ' mi' : a >= 1e4 ? num(a / 1e3, 0) + ' mil' : a >= 1e3 ? num(a / 1e3, 1) + ' mil' : num(a, 0)); };
        const alt = window.innerWidth < 768 ? 220 : 260, xs = sm.map(x => rot(x.mes)), umMes = '<p class="muted small" style="margin:8px 0">O gráfico aparece a partir do segundo mês de histórico.</p>';
        const g1 = sm.length < 2 || !window.LXPRO_GRAFICO_HTML ? umMes : window.LXPRO_GRAFICO_HTML(() => ({ rot: 'Patrimônio e aportes por mês', h: alt, esq: 62, x: xs, nt: 5, areaPrimeira: true, fmt: curto, fmtTip: v => din(v),
            series: [{ nome: 'Patrimônio', cor: ouro(), v: sm.map(x => x.patrimonio), larg: 2.2 }, { nome: base ? 'Inicial + aportes' : 'Aportes acumulados', cor: '#9299A6', v: sm.map(x => x.aportesAcum), larg: 1.5, tracejado: true }] }), alt);
        const g2 = sm.length < 2 || !window.LXPRO_GRAFICO_HTML ? umMes : window.LXPRO_GRAFICO_HTML(() => ({ rot: 'Rentabilidade acumulada contra CDI, IPCA, Ibovespa e IFIX', h: alt, esq: 62, x: xs, nt: 5, zero: true, fmt: v => num(v * 100, 0) + '%', fmtTip: v => pct(v * 100),
            series: [{ nome: 'Sua carteira', cor: ouro(), v: sm.map(x => x.acum), larg: 2.5 }, { nome: 'CDI', cor: '#5AA9E6', v: bench.map(b => b.cdi), larg: 1.6 }, { nome: 'IPCA', cor: '#B48CF0', v: bench.map(b => b.ipca), larg: 1.6 }]
                .concat(ibov ? [{ nome: 'Ibovespa', cor: corIbov, v: ibov, larg: 1.4 }] : []).concat(ifix ? [{ nome: 'IFIX', cor: '#E07BA0', v: ifix, larg: 1.4 }] : []) }), alt);
        const leg = (cor, t, tr) => `<span class="small" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><span style="width:14px;height:0;border-top:${tr ? '2px dashed' : '3px solid'} ${cor};display:inline-block"></span>${t}</span>`;
        const ganho = ult.patrimonio - ult.aportesAcum, bU = bench[bench.length - 1], aportesPer = ult.aportesAcum - base;
        const faltaBench = bench.some(b => !b.temCdi) ? ' O CDI e o IPCA do mês corrente entram quando o Banco Central divulga.' : '';
        box.innerHTML = `<h2>Evolução patrimonial <span class="src">${sm.length} ${sm.length === 1 ? 'MÊS' : 'MESES'} · DESDE ${rot(sm[0].mes).toUpperCase()}</span></h2>
            <div class="seg" id="evo-per" style="margin-bottom:12px">${PER.map(([k, t]) => `<button type="button" class="${per === k ? 'on' : ''}" data-per="${k}">${t}</button>`).join('')}</div>
            ${base ? `<p class="small muted" style="margin:-4px 0 12px">Período começa com o patrimônio de ${rot(smTodo[k0 - 1].mes)}: <span class="num pv">${din(base)}</span>. Rentabilidade, aportes e índices contam a partir daí.</p>` : ''}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:14px">
                <div><div class="muted small">Patrimônio</div><div class="num pv" style="font-weight:700">${din(ult.patrimonio)}</div></div>
                <div><div class="muted small">Aportes líquidos${base ? ' no período' : ''}</div><div class="num pv" style="font-weight:700">${din(aportesPer)}</div></div>
                <div><div class="muted small">${base ? 'Ganho no período' : 'Ganho (patrimônio − aportes)'}</div><div class="num pv ${cls(ganho)}" style="font-weight:700">${din(ganho)}</div></div>
                <div><div class="muted small">Rentabilidade no período</div><div class="num ${cls(ult.acum)}" style="font-weight:700">${pct(ult.acum * 100)}</div></div>
                <div><div class="muted small">CDI · IPCA no período</div><div class="num" style="font-weight:700">${pct(bU.cdi * 100)} · ${pct(bU.ipca * 100)}</div></div>
                ${ibov || ifix ? `<div><div class="muted small">Ibovespa · IFIX no período</div><div class="num" style="font-weight:700">${ibov ? pct(ibov[ibov.length - 1] * 100) : '—'} · ${ifix ? pct(ifix[ifix.length - 1] * 100) : '—'}</div></div>` : ''}
            </div>
            <div class="grid g2"><div><div style="margin-bottom:6px">${leg('var(--gold)', 'Patrimônio')}${leg('#9299A6', base ? 'Patrimônio inicial + aportes' : 'Aportes acumulados', 1)}</div><div class="pv">${g1}</div></div>
                <div><div style="margin-bottom:6px">${leg('var(--gold)', 'Sua carteira')}${leg('#5AA9E6', 'CDI')}${leg('#B48CF0', 'IPCA')}${ibov ? leg(corIbov, 'Ibovespa') : ''}${ifix ? leg('#E07BA0', 'IFIX') : ''}</div>${g2}</div></div>
            <div style="overflow-x:auto;margin-top:14px"><table><thead><tr><th>Mês</th><th class="r">Patrimônio</th><th class="r">Aporte</th><th class="r">Proventos</th><th class="r">Rentab. mês</th><th class="r">CDI mês</th><th class="r">Ibovespa mês</th><th class="r">IFIX mês</th><th class="r">Acumulado</th></tr></thead><tbody>
                ${sm.slice(-12).reverse().map(x => `<tr><td class="num">${rot(x.mes)}</td><td class="r num pv">${din(x.patrimonio)}</td><td class="r num pv">${x.aporte ? din(x.aporte) : '—'}</td><td class="r num pv">${x.proventos ? din(x.proventos) : '—'}</td><td class="r num ${cls(x.r)}">${pct(x.r * 100)}</td><td class="r num">${x.mes in H.cdi ? pct(H.cdi[x.mes] * 100) : '—'}</td><td class="r num">${pct(varMes('IBOV', x.mes) == null ? null : varMes('IBOV', x.mes) * 100)}</td><td class="r num">${pct(varMes('IFIX', x.mes) == null ? null : varMes('IFIX', x.mes) * 100)}</td><td class="r num ${cls(x.acum)}">${pct(x.acum * 100)}</td></tr>`).join('')}</tbody></table></div>
            <p class="small muted" style="margin:10px 0 0">Rentabilidade pelo método de Dietz modificado, mês a mês e encadeada: aportes e resgates não contam como ganho e proventos contam como retorno. Cotações: fechamento mensal do Yahoo (sem ajuste; o mês atual usa a cotação do momento). CDI e IPCA: Banco Central (séries 4391 e 433). Ibovespa e IFIX: B3, fechamento do último dia do mês (os dois índices já incluem os proventos reinvestidos).${faltaBench}${sm.some(x => x.estimado) ? ' Ativos sem cotação histórica (renda fixa, previdência) entram pelo valor informado ou pelo custo, então o ganho deles só aparece quando você atualiza o valor.' : ''}</p>`;
        box.querySelectorAll('[data-per]').forEach(b => b.addEventListener('click', () => { try { localStorage.setItem('lx-pro-evo-per', b.dataset.per); } catch (_) { } montarEvolucao(); }));
    }
    /* ---------- favoritos (lista guardada nas preferências da conta, protegida pelo RLS) ---------- */
    const FAV_MAX = 60;
    const favLista = () => Array.isArray(PREFS.favoritos) ? PREFS.favoritos : [];
    const favSimb = cod => /^[A-Z]{4}\d{1,2}B?$/.test(cod) ? cod + '.SA' : cod;
    function favAdd(cod, nota) {
        cod = String(cod || '').trim().toUpperCase().replace(/\.SA$/, '');
        if (!/^[A-Z0-9.\-]{1,12}$/.test(cod)) return 'Código inválido.';
        const L = favLista(); if (L.some(x => x.cod === cod)) return `${cod} já está na lista.`;
        if (L.length >= FAV_MAX) return `A lista tem o limite de ${FAV_MAX} ativos.`;
        PREFS.favoritos = [...L, { cod, nota: (nota || '').trim().slice(0, 140), desde: new Date().toLocaleDateString('sv-SE', BRT) }]; DB.fav = null; salvarPrefs(true); return null;
    }
    async function montarFavoritos() {
        const box = $('fv-tab'), L = favLista();
        if (box && L.length) {
            if (!DB.fav || Date.now() - DB.fav.lido > 10 * 6e4) {
                const simb = L.map(x => favSimb(x.cod));
                const [q, h] = await Promise.all([sb.functions.invoke('cotacoes', { body: { simbolos: simb } }).then(r => (r.data && r.data.cotacoes) || {}).catch(() => ({})),
                    sb.functions.invoke('cotacoes', { body: { simbolos: simb, historico: true } }).then(r => (r.data && r.data.historico) || {}).catch(() => ({}))]);
                DB.fav = { lido: Date.now(), q, h };
            }
            if (!$('fv-tab')) return;
            const { q, h } = DB.fav, atual = new Date().toLocaleDateString('sv-SE', BRT).slice(0, 7);
            const linhas = L.map(x => {
                const s = favSimb(x.cod), at = DB.ativos.find(a => a.codigo === x.cod), cc = at && DB.cot[at.id], c = q[s] || (cc ? { preco: cc.preco, var: cc.var } : {}), H = h[s] || {}, meses = Object.keys(H).sort(), pr = c.preco;
                const ant = meses.filter(k => k < atual).pop(), varMes = pr && ant ? (pr / H[ant] - 1) * 100 : null;
                const ult12 = meses.filter(k => k < atual).slice(-12).map(k => H[k]).concat(pr ? [pr] : []);
                const mx = ult12.length ? Math.max(...ult12) : null, mn = ult12.length ? Math.min(...ult12) : null;
                const naCart = DB.ativos.some(a => a.codigo === x.cod && (DB.pos.get(a.id) || {}).qtd > 0);
                return { x, pr, moeda: c.moeda || (s.endsWith('.SA') ? 'BRL' : 'USD'), dia: c.var, varMes, mx, mn, dist: pr && mx ? (pr / mx - 1) * 100 : null, naCart };
            });
            const faixa = l => l.pr && l.mx && l.mn && l.mx > l.mn ? `<div style="display:flex;align-items:center;gap:6px;min-width:150px"><span class="num small muted">${num(l.mn, 2)}</span><span style="position:relative;flex:1;height:4px;background:var(--line2);border-radius:2px"><span style="position:absolute;top:-3px;left:calc(${Math.max(0, Math.min(100, (l.pr - l.mn) / (l.mx - l.mn) * 100)).toFixed(1)}% - 5px);width:10px;height:10px;border-radius:50%;background:var(--gold)"></span></span><span class="num small muted">${num(l.mx, 2)}</span></div>` : '—';
            box.innerHTML = `<h2>Acompanhando <span class="src">${L.length} ATIVO(S) · COTAÇÃO COM ATRASO</span></h2><p class="small" style="margin:-4px 0 10px"><a href="#/painel-br?lista=minha">Ver esta lista com gráficos →</a></p>
            <table><thead><tr><th>Ativo</th><th class="r">Cotação</th><th class="r">Dia</th><th class="r">Mês</th><th>Faixa de 12 meses</th><th class="r">Da máxima</th><th>Anotação</th><th></th></tr></thead><tbody>
            ${linhas.map(l => `<tr><td><span class="mono" style="font-weight:700">${esc(l.x.cod)}</span>${l.naCart ? ' <span class="small gold">· na carteira</span>' : ''}<div class="muted small">desde ${esc(l.x.desde.split('-').reverse().join('/'))}</div></td>
                <td class="r num">${l.pr != null ? (l.moeda === 'USD' ? 'US$ ' : 'R$ ') + num(l.pr, 2) : '<span class="muted small">sem cotação</span>'}</td>
                <td class="r num ${cls(l.dia)}">${pct(l.dia)}</td><td class="r num ${cls(l.varMes)}">${pct(l.varMes)}</td><td>${faixa(l)}</td><td class="r num ${cls(l.dist)}">${pct(l.dist)}</td>
                <td><input class="fv-nota" data-cod="${esc(l.x.cod)}" value="${esc(l.x.nota)}" maxlength="140" placeholder="anotar…" style="min-width:160px;width:100%;background:transparent;border:1px solid var(--line);border-radius:6px;color:var(--text);padding:6px 8px;font:inherit;font-size:13px"></td>
                <td class="r"><div style="display:flex;gap:4px;justify-content:flex-end"><button class="icon-btn" data-fv-mov="${esc(l.x.cod)}" title="Lançar compra deste ativo" aria-label="Lançar compra"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button><button class="icon-btn" data-fv-del="${esc(l.x.cod)}" title="Tirar da lista" aria-label="Tirar da lista"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div></td></tr>`).join('')}</tbody></table>
            <p class="small muted" style="margin:10px 0 0">Cotação e variação do dia: Yahoo Finance (atraso de ~15 min). Mês: contra o fechamento do mês anterior. Faixa de 12 meses e distância da máxima: pelos fechamentos mensais dos últimos 12 meses mais a cotação atual (não pega máximas dentro do mês). Não é recomendação.</p>`;
        }
        const f = $('fv-form'); if (f) f.onsubmit = e => { e.preventDefault(); const err = favAdd($('fv-cod').value, $('fv-nota').value); if (err) { $('fv-msg').innerHTML = `<div class="alert">${esc(err)}</div>`; return; } render(); };
        document.querySelectorAll('.fv-nota').forEach(inp => inp.onchange = () => { const it = favLista().find(x => x.cod === inp.dataset.cod); if (it) { it.nota = inp.value.trim().slice(0, 140); salvarPrefs(true); } });
        document.querySelectorAll('[data-fv-del]').forEach(b => b.onclick = () => { PREFS.favoritos = favLista().filter(x => x.cod !== b.dataset.fvDel); salvarPrefs(); render(); });
        document.querySelectorAll('[data-fv-mov]').forEach(b => b.onclick = () => { location.hash = `#/movimentacoes?novo=compra&cod=${encodeURIComponent(b.dataset.fvMov)}`; });
    }
    function ligarFormulario() {
        const f = $('mv-form'); if (!f) return;
        const vis = () => {
            const t = $('mv-tipo').value, nova = $('mv-cart').value === '__nova' || !DB.carteiras.length;
            $('mv-nc-l').hidden = $('mv-ni-l').hidden = !nova;
            const cod = $('mv-cod').value.trim().toUpperCase(), novoAtivo = cod && !DB.ativos.some(a => a.codigo === cod);
            $('mv-cl-l').hidden = $('mv-mo-l').hidden = !novoAtivo;
            f.querySelectorAll('label.q').forEach(l => l.hidden = !COM_QTD.includes(t));
            f.querySelector('label.v').hidden = !COM_VALOR.includes(t);
            f.querySelector('label.v').firstChild.textContent = t === 'avaliacao' ? 'Valor atual da posição inteira (saldo bruto do extrato)' : 'Valor recebido/pago (R$)';
            f.querySelector('label.f').hidden = !['desdobramento', 'grupamento'].includes(t);
            // renda fixa: dados do título quando o ativo é novo; valor aplicado no lugar de quantidade × preço (menos Tesouro, que tem preço por título)
            const clRf = novoAtivo ? $('mv-cl').value : ((DB.ativos.find(a => a.codigo === cod) || {}).classe), ehRf = RF_CLASSES.includes(clRf);
            $('mv-rf').hidden = !(novoAtivo && ehRf);
            const atPrev = !novoAtivo && DB.ativos.find(a => a.codigo === cod);
            $('mv-rf-cnpj-l').hidden = clRf !== 'previdencia' || !!(atPrev && atPrev.cnpj_fundo);
            const valorAplicado = ehRf && clRf !== 'tesouro' && ['compra', 'saldo_inicial', 'venda'].includes(t);
            const lq = f.querySelectorAll('label.q');
            lq[0].hidden = lq[0].hidden || valorAplicado; if (valorAplicado && !$('mv-q').value) $('mv-q').value = 1;
            lq[1].firstChild.textContent = valorAplicado ? (t === 'venda' ? 'Valor resgatado (R$)' : 'Valor aplicado (R$)') : 'Preço unitário';
            if (t === 'bonificacao') f.querySelectorAll('label.q')[2].hidden = true;
        };
        if (!DB.carteiras.length) $('mv-cart').value = '__nova';
        const qs = new URLSearchParams(location.hash.split('?')[1] || '');
        if (qs.get('novo') && TIPOS[qs.get('novo')]) $('mv-tipo').value = qs.get('novo');
        if (qs.get('cod')) { $('mv-cod').value = qs.get('cod'); const at = DB.ativos.find(a => a.codigo === qs.get('cod')), mv = at && DB.movs.find(m => m.ativo_id === at.id); if (mv) $('mv-cart').value = mv.carteira_id; }
        ['mv-tipo', 'mv-cart', 'mv-cod', 'mv-cl'].forEach(id => $(id).addEventListener('input', vis)); vis();
        ligarListaPrev();
        let idT, ultimo = '';
        $('mv-cod').addEventListener('input', () => {
            clearTimeout(idT);
            idT = setTimeout(async () => {
                const el = $('mv-id'); if (!el || !$('mv-cod')) return;   // saiu da tela antes de a busca começar
                const cod = $('mv-cod').value.trim().toUpperCase(); if (cod === ultimo) return; ultimo = cod;
                if (!cod || DB.ativos.some(a => a.codigo === cod)) { el.textContent = ''; return; }
                const fam = familiaIsin({ codigo: cod });
                if (fam) {
                    // código ISIN do Tesouro (extrato da corretora): mostra os títulos dessa família à venda hoje para escolher o vencimento
                    el.textContent = 'identificando o título…';
                    CTX.cache.tesouro = CTX.cache.tesouro || await pub('tesouro');
                    if ($('mv-cod').value.trim().toUpperCase() !== cod) return;
                    const L = ((CTX.cache.tesouro && CTX.cache.tesouro.titulos) || []).filter(x => fam.includes(x.tipo)).sort((x, y) => (x.tipo + x.vencimento).localeCompare(y.tipo + y.vencimento));
                    $('mv-cl').value = 'tesouro';
                    const put = (id, v) => { if (v != null && $(id)) $(id).value = String(v); };
                    put('mv-rf-emi', 'Tesouro Nacional'); put('mv-rf-liq', 'diaria'); put('mv-rf-fgc', 'false');
                    const aplicar = t => {
                        if (!t) return;
                        put('mv-rf-venc', t.vencimento); put('mv-rf-idx', /IPCA|Renda|Educa/.test(t.tipo) ? 'ipca' : /Selic/.test(t.tipo) ? 'selic' : /IGPM/.test(t.tipo) ? 'outro' : 'pre'); put('mv-rf-taxa', t.taxa_compra);
                        $('mv-cl').dataset.nome = nomeTitulo(t);
                        $('mv-isin-info').innerHTML = `<b class="gold">${esc(nomeTitulo(t))}</b> · vence ${dBR(t.vencimento)} · taxa hoje ${num(t.taxa_compra, 2)}% · PU de compra R$ ${num(t.pu_compra, 2)}, de venda R$ ${num(t.pu_venda, 2)}`;
                    };
                    el.innerHTML = `Código ISIN do <b class="gold">${esc(fam.length > 1 ? 'Tesouro IPCA+ (NTN-B)' : fam[0])}</b>. Qual título é?
                        <select id="mv-isin" style="display:block;width:100%;margin:6px 0 4px">${L.length ? '<option value="">Escolha o vencimento…</option>' + L.map((t, i) => `<option value="${i}">${esc(nomeTitulo(t))} · vence ${dBR(t.vencimento)} · R$ ${num(t.pu_venda, 2)}</option>`).join('') : '<option value="">Lista do Tesouro indisponível agora; preencha o vencimento abaixo</option>'}</select>
                        <span id="mv-isin-info" class="small muted">Dica: escolha pelo vencimento do extrato; o preço ao lado ajuda a confirmar.</span>`;
                    $('mv-isin').onchange = e => aplicar(L[+e.target.value]);
                    vis(); return;
                }
                if (!/^[A-Z]{4}\d{1,2}B?$/.test(cod)) {
                    const rf = lerRendaFixa(cod);
                    // código sem número (SPCX, VOO, BRK.B, NASDAQ:MSFT): não existe na B3 → sugere EUA em dólar
                    if (!rf && pareceUS({ classe: 'acao', codigo: cod.replace(/^(NASDAQ|NYSE|NYSEARCA|ARCA|AMEX)\s*:\s*/, '') })) {
                        $('mv-cl').value = 'acao_us'; if ($('mv-mo')) $('mv-mo').value = 'USD';
                        el.innerHTML = `Identificado: <b class="gold">${esc(CLASSES.acao_us)}</b> em dólar (código sem número não existe na B3; a cotação vem do Yahoo como ${esc(symUS({ codigo: cod }))}). Se for ETF ou REIT, troque a classe abaixo.`;
                        vis(); return;
                    }
                    if (!rf) { el.textContent = ''; return; }
                    $('mv-cl').value = rf.classe; const put = (id, v) => { if (v != null && $(id) && !$(id).value) $(id).value = String(v); };
                    put('mv-rf-idx', rf.rf_indexador); put('mv-rf-taxa', rf.rf_taxa); put('mv-rf-venc', rf.rf_vencimento); put('mv-rf-emi', rf.rf_emissor); put('mv-rf-liq', rf.rf_liquidez); put('mv-rf-fgc', rf.rf_fgc);
                    el.innerHTML = `Identificado: <b class="gold">${esc(CLASSES[rf.classe])}</b>${rf.rf_indexador ? ' · ' + ({ cdi: (rf.rf_taxa || 100) + '% do CDI', ipca: 'IPCA+' + (rf.rf_taxa != null ? ' ' + num(rf.rf_taxa, 2) + '%' : ''), pre: 'prefixado' + (rf.rf_taxa ? ' ' + num(rf.rf_taxa, 2) + '% a.a.' : ''), selic: 'Selic', outro: '' }[rf.rf_indexador] || '') : ''}. Confira os dados abaixo.`;
                    vis(); return;
                }
                el.textContent = 'identificando…';
                const r = await identificar(cod);
                if ($('mv-cod').value.trim().toUpperCase() !== cod) return;
                if (r && r.classe) { $('mv-cl').value = r.classe; if ($('mv-mo')) $('mv-mo').value = 'BRL'; el.innerHTML = `Identificado: <b class="gold">${esc(CLASSES[r.classe])}</b> · ${esc(r.motivo)}${r.nome ? ' · ' + esc(r.nome) : ''}. Confira a classe abaixo.`; $('mv-cl').dataset.nome = r.nome || ''; }
                else el.textContent = r && r.nome ? `${r.nome}: não deu para saber a classe; escolha abaixo.` : 'Não identificado; escolha a classe abaixo.';
            }, 500);
        });
        const n = id => { const v = $(id).value; return v === '' ? null : Number(v); };
        f.onsubmit = async e => {
            e.preventDefault();
            const msg = t => { $('mv-msg').innerHTML = t; };
            const t = $('mv-tipo').value;
            try {
                let cid = $('mv-cart').value;
                if (cid === '__nova' || !DB.carteiras.length) {
                    const nome = $('mv-nc').value.trim(); if (!nome) return msg('<div class="alert">Dê um nome à nova carteira.</div>');
                    const { data, error } = await sb.from('pro_carteiras').insert({ nome, instituicao: $('mv-ni').value.trim() || null }).select().single();
                    if (error) throw error; cid = data.id;
                }
                let cod = $('mv-cod').value.trim().toUpperCase();
                if (familiaIsin({ codigo: cod }) && !DB.ativos.some(a => a.codigo === cod)) cod = cod.replace(/[^A-Z0-9]/g, '');   // ISIN sem ponto ou espaço sobrando
                let at = DB.ativos.find(a => a.codigo === cod);
                if (!at) {
                    const cl = $('mv-cl').value;
                    const rfx = RF_CLASSES.includes(cl) ? { rf_indexador: $('mv-rf-idx').value || null, rf_taxa: n('mv-rf-taxa'), rf_vencimento: $('mv-rf-venc').value || null, rf_emissor: $('mv-rf-emi').value.trim() || null, rf_liquidez: $('mv-rf-liq').value || null, rf_fgc: $('mv-rf-fgc').value === '' ? null : $('mv-rf-fgc').value === 'true' } : {};
                    if (cl === 'previdencia' && $('mv-rf-cnpj').value.trim()) { const c = cnpjDe($('mv-rf-cnpj').value); if (!c) return msg('<div class="alert">CNPJ do fundo inválido: escolha o fundo na lista ou digite os 14 números (ou deixe em branco).</div>'); rfx.cnpj_fundo = c; }
                    if (COTAVEL.includes(cl) && pareceUS({ classe: cl, codigo: cod })) return msg(`<div class="alert">${esc(cod)} não é um código da B3 (eles terminam em número). Se for dos EUA, escolha a classe <b>${esc(CLASSES.acao_us)}</b>, <b>${esc(CLASSES.etf_us)}</b> ou <b>${esc(CLASSES.reit)}</b> e a moeda US$.</div>`);
                    const { data, error } = await sb.from('pro_ativos').insert(Object.assign({ codigo: cod, nome: ($('mv-cl').dataset.nome || '').slice(0, 120) || null, classe: cl, moeda: $('mv-mo').value, pais: ['acao_us', 'etf_us', 'reit'].includes(cl) ? 'US' : 'BR' }, rfx)).select().single();
                    if (error) throw error; at = data;
                }
                if (at.classe === 'previdencia' && !at.cnpj_fundo && $('mv-rf-cnpj').value.trim()) {
                    const c = cnpjDe($('mv-rf-cnpj').value); if (!c) return msg('<div class="alert">CNPJ do fundo inválido: escolha o fundo na lista ou digite os 14 números (ou deixe em branco).</div>');
                    const { error } = await sb.from('pro_ativos').update({ cnpj_fundo: c }).eq('id', at.id); if (error) throw error; at.cnpj_fundo = c;
                }
                const ed = f.dataset.edit ? DB.movs.find(x => x.id === f.dataset.edit) : null;
                const reg = { carteira_id: cid, ativo_id: at.id, data: $('mv-data').value, tipo: t, observacao: $('mv-o').value.trim() || null };
                if (ed) Object.assign(reg, { quantidade: null, preco: null, valor: null, fator: null, taxas: 0 });
                if (ed && ed.origem === 'automatico') reg.origem = 'manual';   // corrigido por você: o automático não mexe mais (a chave da parcela fica e evita repetir)
                if (COM_QTD.includes(t)) { reg.quantidade = n('mv-q'); reg.preco = n('mv-p'); reg.taxas = n('mv-t') || 0; if (!reg.quantidade) return msg('<div class="alert">Informe a quantidade.</div>'); if (t !== 'transferencia_saida' && t !== 'transferencia_entrada' && reg.preco == null) return msg('<div class="alert">Informe o preço unitário.</div>'); }
                if (COM_VALOR.includes(t)) { reg.valor = n('mv-v'); if (!reg.valor) return msg('<div class="alert">Informe o valor.</div>'); }
                if (['desdobramento', 'grupamento'].includes(t)) { reg.fator = n('mv-f'); if (!reg.fator) return msg('<div class="alert">Informe o fator.</div>'); }
                if (t === 'avaliacao' && !((DB.pos.get(at.id) || {}).qtd > 0)) return msg(`<div class="alert">${esc(cod)} não tem posição aberta. Lance antes a compra ou o saldo inicial.</div>`);
                // venda maior que a posição: avisa antes de gravar
                if (t === 'venda' || t === 'transferencia_saida') { const p = DB.pos.get(at.id), dev = ed && ed.ativo_id === at.id && ['venda', 'transferencia_saida'].includes(ed.tipo) ? Number(ed.quantidade || 0) : 0; if (!p || reg.quantidade > p.qtd + dev + 1e-9) return msg(`<div class="alert">A posição atual de ${esc(cod)} é ${num(p ? p.qtd : 0, 4)}. Lance antes as compras ou o saldo inicial.</div>`); }
                const { error } = ed ? await sb.from('pro_movimentacoes').update(reg).eq('id', ed.id) : await sb.from('pro_movimentacoes').insert(reg);
                if (error) { if (/assinatura|duplicate/i.test(error.message)) return msg('<div class="alert">Essa movimentação já está gravada (duplicada).</div>'); throw error; }
                await carregarPatrimonio();
                // trocou o ativo na edição: o antigo sem nenhuma movimentação sai da lista de ativos
                if (ed && ed.ativo_id !== at.id && !DB.movs.some(x => x.ativo_id === ed.ativo_id)) { await sb.from('pro_ativos').delete().eq('id', ed.ativo_id); await carregarPatrimonio(); }
                render();
                setTimeout(() => { const el = $('mv-msg'); if (el) el.innerHTML = `<div class="note">${ed ? 'Alterado' : 'Gravado'}: ${esc(TIPOS[t])} de ${esc(cod)}${ed ? ' (a versão anterior fica no histórico)' : ''}.</div>`; }, 50);
            } catch (err) { msg(`<div class="alert">${esc(err.message || err)}</div>`); }
        };
        // editar: preenche o formulário com o lançamento e grava por cima (o banco guarda a versão anterior no histórico)
        document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => {
            const m = DB.movs.find(x => x.id === b.dataset.edit); if (!m) return;
            const a = ativoPor(m.ativo_id) || {}, put = (id, v) => { const el = $(id); if (el) el.value = v == null ? '' : v; };
            put('mv-tipo', m.tipo); put('mv-cart', m.carteira_id); put('mv-cod', a.codigo); put('mv-data', m.data);
            put('mv-q', m.quantidade); put('mv-p', m.preco); put('mv-t', Number(m.taxas) ? m.taxas : ''); put('mv-v', m.valor); put('mv-f', m.fator); put('mv-o', m.observacao);
            ['mv-tipo', 'mv-cart', 'mv-cod'].forEach(id => $(id).dispatchEvent(new Event('input')));
            f.dataset.edit = m.id; $('mv-tit').textContent = `Editar movimentação · ${a.codigo || ''}`; $('mv-btn').textContent = 'Salvar alteração'; $('mv-cancel').hidden = false;
            $('mv-msg').innerHTML = `<div class="note">Editando o lançamento de ${esc(m.data.split('-').reverse().join('/'))}. Troque o que precisar (a data, por exemplo) e salve.</div>`;
            document.querySelectorAll('tr.editando').forEach(tr => tr.classList.remove('editando')); b.closest('tr').classList.add('editando');
            f.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => { const d = $('mv-data'); if (d) d.focus(); }, 300);   // a tela pode ter mudado nesse meio tempo
        });
        $('mv-cancel').onclick = () => render();
        { const id = new URLSearchParams(location.hash.split('?')[1] || '').get('editar'), b = id && [...document.querySelectorAll('[data-edit]')].find(x => x.dataset.edit === id); if (id) history.replaceState(null, '', location.hash.replace(/([?&])editar=[^&]*&?/, '$1').replace(/[?&]$/, '')); if (b) b.click(); }   // veio do "Corrigir" da página Proventos
        // confirmação na própria linha (sem janela do navegador, que alguns navegadores bloqueiam)
        document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
            const m = DB.movs.find(x => x.id === b.dataset.del); if (!m) return;
            const td = b.parentElement;
            td.innerHTML = `<span class="small" style="white-space:nowrap">Excluir? <button class="btn btn-gold" style="min-height:30px;padding:0 10px" data-sim>Sim</button> <button class="btn btn-ghost" style="min-height:30px;padding:0 10px" data-nao>Não</button></span>`;
            td.querySelector('[data-nao]').onclick = () => render();
            td.querySelector('[data-sim]').onclick = async () => {
                const { error } = await sb.from('pro_movimentacoes').delete().eq('id', m.id);
                if (error) return alertar(error.message);
                const a = ativoPor(m.ativo_id);
                await carregarPatrimonio(); render();
                // ativo sem nenhuma movimentação restante sai da lista de ativos também
                if (a && !DB.movs.some(x => x.ativo_id === a.id)) { await sb.from('pro_ativos').delete().eq('id', a.id); await carregarPatrimonio(); render(); }
                setTimeout(() => { const el = $('mv-msg'); if (el) el.innerHTML = '<div class="note">Lançamento excluído (fica registrado no histórico).</div>'; }, 50);
            };
        });
    }
    // CNPJ de fundo: 14 números, com ou sem máscara, ou "Nome · 00.000.000/0000-00" escolhido na lista
    function cnpjDe(v) {
        const t = String(v || '').trim(), m = t.match(/(\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2})\s*$/);
        const d = (m ? m[1] : t).replace(/\D/g, '');
        return /^\d{14}$/.test(d) ? d : null;
    }
    const mascCnpj = c => c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
    // a lista de fundos de previdência (nome + CNPJ) só é baixada quando o campo recebe foco
    function ligarListaPrev() {
        const dl = $('lista-prev'); if (!dl) return;
        document.querySelectorAll('input[list="lista-prev"]').forEach(inp => inp.addEventListener('focus', async () => {
            if (dl.childElementCount) return;
            CTX.cache.indicePrev = CTX.cache.indicePrev || await pub('cotas/indice');
            const L = (CTX.cache.indicePrev && CTX.cache.indicePrev.fundos) || [];
            dl.innerHTML = L.map(([c, n]) => `<option value="${esc(n)} · ${mascCnpj(c)}">`).join('');
        }, { once: true }));
    }
    /* ---------- importação dos extratos da B3 (pro/importar.js lê o arquivo; aqui: conferência e gravação) ---------- */


    /* ---------- Lançar pelo print (pro/print.js lê a imagem no aparelho; aqui: conferência e gravação) ---------- */
    const CL_PRINT = [['', 'automática'], ['acao', 'Ação'], ['fii', 'FII'], ['etf', 'ETF'], ['bdr', 'BDR'], ['acao_us', 'Ação EUA'], ['etf_us', 'ETF/fundo EUA'], ['tesouro', 'Tesouro'], ['cdb', 'CDB'], ['lci_lca', 'LCI/LCA'], ['cri_cra', 'CRI/CRA'], ['lc', 'LC'], ['debenture', 'Debênture'], ['caixa', 'Caixa']];
    function codPrint(t) { t = semAcento(t).replace(/[^A-Z0-9+/()., -]/g, '').replace(/\s+/g, ' ').trim(); if (t.length <= 40) return t; const k = t.replace(/\s+COM\s+JUROS\s+SEMESTRAIS/, ' JUROS SEMESTRAIS').replace(/\s+APOSENTADORIA\s+EXTRA/, ''); return (k.length <= 40 ? k : k.slice(0, 40)).trim(); }
    function ligarPrint() {
        const inp = $('pr-arq'), box = $('pr-res'); if (!inp) return;
        inp.onchange = async () => {
            const fs = [...inp.files]; inp.value = ''; if (!fs.length || !window.LXPrint) return;
            const st = t => { box.innerHTML = `<p class="small muted" style="margin:10px 0 0">${t}</p>`; };
            st('Preparando o leitor (a primeira vez baixa ~12 MB; depois fica guardado no aparelho)…');
            const [E, F, T] = await Promise.all([pub('fundamentos/resumo'), pub('fundamentos/fiis'), pub('tesouro')]);
            const conhecidos = [...new Set([...((E && E.empresas) || []).flatMap(e => e.tks || [e.tk]), ...((F && F.fiis) || []).map(f => f.tk)])];
            const linhas = []; let corretora = '';
            for (let k = 0; k < fs.length; k++) {
                try {
                    const txt = await window.LXPrint.lerImagem(fs[k], m => { if (m.status === 'recognizing text') st(`Lendo print ${k + 1} de ${fs.length}… ${Math.round((m.progress || 0) * 100)}%`); else if (/load|initializ/i.test(m.status)) st(`Preparando o leitor… ${m.status}`); });
                    const r = window.LXPrint.interpretar(txt, { conhecidos }); corretora = corretora || r.corretora;
                    r.itens.forEach(x => linhas.push(Object.assign({ arq: fs[k].name, corretora: r.corretora }, x)));
                } catch (e) { linhas.push({ erro: `${fs[k].name}: ${e.message || e}` }); }
            }
            const hj = new Date().toLocaleDateString('sv-SE', BRT), titulos = (T && (T.titulos || Object.values(T).find(Array.isArray))) || [];
            const R = linhas.filter(x => !x.erro).map((x, i) => {
                const r = { i, corretora: x.corretora || '', incl: true, cod: '', classe: '', moeda: x.moeda || 'BRL', qtd: x.qtd, preco: x.preco, saldo: null, data: x.data || hj, tipo: x.tipo === 'compra' ? (x.venda ? 'venda' : 'compra') : 'saldo_inicial', nome: x.nome || null, idx: x.indexador || null, venc: x.venc || null, obs: '' };
                if (x.tipo === 'pos' || x.tipo === 'compra') { r.cod = codPrint(x.codigo || ''); if (r.moeda === 'USD' && !r.classe) r.classe = /VANGUARD|TARGET|FUND|TRUST/.test(r.cod) ? 'etf_us' : ''; }
                if (x.tipo === 'rf') {
                    r.classe = x.classe; r.saldo = x.saldo;
                    if (x.classe === 'tesouro') {
                        r.cod = codPrint(x.nome.replace(/^Tesouro\s+/i, 'TESOURO '));
                        const fam = tipoTesouro({ codigo: r.cod }), t = titulos.find(y => y.tipo === fam && x.venc && y.vencimento === x.venc);
                        if (t && t.pu_venda) { r.qtd = Math.max(0.01, Math.round(x.saldo / t.pu_venda * 100) / 100); r.preco = +((x.aplicado || x.saldo) / r.qtd).toFixed(2); r.obs = `qtd. estimada: saldo ÷ PU de ${t.data_base.split('-').reverse().join('/')}`; }
                        else r.obs = 'informe a quantidade';
                        r.saldo = null;
                    } else { r.cod = codPrint(x.nome); r.qtd = 1; r.preco = x.aplicado != null ? x.aplicado : x.saldo; r.obs = 'aplicado + saldo atual'; }
                }
                const at = DB.ativos.find(a => a.codigo === r.cod), p = at && DB.pos.get(at.id);
                if (p && p.qtd > 0 && r.tipo === 'saldo_inicial') { r.incl = false; r.obs = 'já tem posição: gravar soma'; }
                if (at && r.tipo === 'compra' && DB.movs.some(m => m.ativo_id === at.id && m.data === r.data && m.tipo === 'compra' && Math.abs(Number(m.quantidade) - r.qtd) < 1e-6)) { r.incl = false; r.obs = 'já lançada'; }
                return r;
            });
            const erros = linhas.filter(x => x.erro);
            if (!R.length) { box.innerHTML = `<div class="alert" style="margin-top:10px">Não encontrei posições nesse print.${erros.length ? ' ' + esc(erros.map(e => e.erro).join(' · ')) : ''} Dica: use a tela que mostra quantidade e preço médio de cada ativo.</div>`; return; }
            const cartDe = nome => DB.carteiras.find(c => nome && semAcento(c.nome) === semAcento(nome));
            const novas = [...new Set(R.map(r => r.corretora).filter(n => n && !cartDe(n)))];
            const cartIgual = cartDe(corretora);
            const opC = `<option value="__nova">Nova carteira…</option>${DB.carteiras.map(c => `<option value="${c.id}" ${cartIgual && cartIgual.id === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}`;
            const opR = r => { const c = cartDe(r.corretora), alvo = c ? c.id : r.corretora ? '__nova:' + r.corretora : '';
                return `<option value="" ${alvo === '' ? 'selected' : ''}>a de cima</option>${novas.map(n => `<option value="__nova:${esc(n)}" ${alvo === '__nova:' + n ? 'selected' : ''}>nova: ${esc(n)}</option>`).join('')}${DB.carteiras.map(c => `<option value="${c.id}" ${alvo === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}`; };
            const sel = (v) => CL_PRINT.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
            box.innerHTML = `<div class="note" style="margin-top:10px">${R.length} linha(s) lida(s)${corretora ? ` · parece ser <b>${esc(corretora)}</b>` : ''}. Confira código, quantidade e preço: o leitor pode errar um número.${erros.length ? `<br><span class="neg">${esc(erros.map(e => e.erro).join(' · '))}</span>` : ''}</div>
                <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:10px 0"><label class="small">Carteira (para as linhas sem corretora reconhecida)<br><select id="pr-cart">${opC}</select></label>
                <label class="small" id="pr-nova-l" ${cartIgual ? 'hidden' : ''}>Nome da nova carteira<br><input id="pr-nova" type="text" maxlength="60" value="${esc(corretora || '')}" placeholder="ex.: Ágora"></label></div>
                <div style="overflow-x:auto"><table class="pr-tb"><thead><tr><th><input type="checkbox" id="pr-all" checked aria-label="Marcar todas"></th><th>Código</th><th>Classe</th><th>Tipo</th><th class="r">Qtd.</th><th class="r">Preço médio / aplicado</th><th class="r">Saldo atual</th><th>Data</th><th>Moeda</th><th>Carteira</th><th></th></tr></thead><tbody>
                ${R.map(r => `<tr data-pr="${r.i}"><td data-l="Incluir"><input type="checkbox" data-f="incl" ${r.incl ? 'checked' : ''}></td><td data-l="Código" class="pr-cod"><input data-f="cod" value="${esc(r.cod)}" maxlength="40" placeholder="${esc(r.nome || 'código')}" style="min-width:150px">${r.nome && r.nome !== r.cod ? `<div class="small muted">${esc(r.nome)}</div>` : ''}</td>
                    <td data-l="Classe"><select data-f="classe">${sel(r.classe)}</select></td><td data-l="Tipo" class="small">${r.tipo === 'saldo_inicial' ? 'Saldo' : r.tipo === 'compra' ? 'Compra' : 'Venda'}</td>
                    <td data-l="Qtd." class="r"><input data-f="qtd" type="number" step="any" min="0" inputmode="decimal" value="${r.qtd ?? ''}" style="width:96px"></td><td data-l="Preço médio / aplicado" class="r"><input data-f="preco" type="number" step="any" min="0" inputmode="decimal" value="${r.preco ?? ''}" style="width:110px"></td>
                    <td data-l="Saldo atual" class="r"><input data-f="saldo" type="number" step="any" min="0" inputmode="decimal" value="${r.saldo ?? ''}" style="width:110px" ${['tesouro', ''].includes(r.classe) && r.saldo == null ? 'placeholder="—"' : ''}></td>
                    <td data-l="Data"><input data-f="data" type="date" value="${r.data}"></td><td data-l="Moeda"><select data-f="moeda"><option ${r.moeda === 'BRL' ? 'selected' : ''}>BRL</option><option ${r.moeda === 'USD' ? 'selected' : ''}>USD</option></select></td><td data-l="Carteira"><select data-f="cart">${opR(r)}</select></td><td class="small muted" data-obs>${esc(r.obs)}</td></tr>`).join('')}
                </tbody></table></div>
                <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn btn-gold" id="pr-ok">Gravar selecionadas</button><span id="pr-msg" class="small"></span></div>
                <p class="small muted" style="margin:8px 0 0">"Saldo" entra como saldo inicial na data escolhida. Em renda fixa, o saldo atual vira "Atualizar valor". Tesouro usa o preço oficial do dia.</p>`;
            $('pr-cart').onchange = () => { $('pr-nova-l').hidden = $('pr-cart').value !== '__nova'; };
            $('pr-all').onchange = e => box.querySelectorAll('[data-f="incl"]').forEach(c => { c.checked = e.target.checked; });
            $('pr-ok').onclick = async () => {
                const btn = $('pr-ok'), msg = $('pr-msg'); btn.disabled = true;
                const val = (tr, f) => { const e = tr.querySelector(`[data-f="${f}"]`); return e.type === 'checkbox' ? e.checked : e.value.trim(); };
                const sel = [...box.querySelectorAll('tr[data-pr]')].map(tr => ({ tr, r: Object.assign({}, R[+tr.dataset.pr], { incl: val(tr, 'incl'), cod: codPrint(val(tr, 'cod').toUpperCase()), classe: val(tr, 'classe'), qtd: Number(val(tr, 'qtd')), preco: Number(val(tr, 'preco')), saldo: val(tr, 'saldo') === '' ? null : Number(val(tr, 'saldo')), data: val(tr, 'data'), moeda: val(tr, 'moeda'), cart: val(tr, 'cart') }) })).filter(x => x.r.incl);
                const falta = sel.find(x => !x.r.cod || !(x.r.qtd > 0) || !(x.r.preco >= 0) || !x.r.data); if (falta) { msg.className = 'small neg'; msg.textContent = 'Preencha código, quantidade, preço e data das linhas marcadas.'; btn.disabled = false; return; }
                let ok = 0, ruins = 0;
                try {
                    const garante = async nome => { nome = (nome || 'Nova carteira').trim().slice(0, 60); const ex = DB.carteiras.find(c => semAcento(c.nome) === semAcento(nome)); if (ex) return ex.id;
                        const { data, error } = await sb.from('pro_carteiras').insert({ nome, instituicao: nome }).select().single(); if (error) throw error; DB.carteiras.push(data); return data.id; };
                    let cidTopo = null;
                    for (const { tr, r } of sel) {
                        let cid = r.cart;
                        if (!cid) { if (!cidTopo) cidTopo = $('pr-cart').value === '__nova' ? await garante($('pr-nova').value) : $('pr-cart').value; cid = cidTopo; }
                        else if (cid.startsWith('__nova:')) cid = await garante(cid.slice(7));
                        const obs = tr.querySelector('[data-obs]');
                        try {
                            msg.textContent = `gravando ${r.cod}…`;
                            let at = DB.ativos.find(a => a.codigo === r.cod);
                            if (!at) {
                                let classe = r.classe, nome = r.nome ? String(r.nome).slice(0, 120) : null;
                                if (!classe) { if (r.moeda === 'USD') classe = 'acao_us'; else { const id = await identificar(r.cod); classe = (id && id.classe) || (/11$/.test(r.cod) ? 'fii' : 'acao'); if (id && id.nome && !nome) nome = String(id.nome).slice(0, 120); } }
                                const reg = { codigo: r.cod, nome, classe, moeda: r.moeda, pais: r.moeda === 'USD' ? 'US' : 'BR' };
                                if (RF_CLASSES.includes(classe)) Object.assign(reg, { rf_indexador: r.idx, rf_vencimento: r.venc, rf_emissor: classe === 'tesouro' ? 'Tesouro Nacional' : null, rf_liquidez: classe === 'tesouro' ? 'diaria' : null });
                                const { data, error } = await sb.from('pro_ativos').insert(reg).select().single(); if (error) throw error; DB.ativos.push(data); at = data;
                            }
                            const base = { carteira_id: cid, ativo_id: at.id, data: r.data, origem: 'manual', observacao: `Lançado pelo print (${r.arq || 'imagem'})`.slice(0, 300) };
                            const { error } = await sb.from('pro_movimentacoes').insert(Object.assign({}, base, { tipo: r.tipo, quantidade: r.qtd, preco: r.preco, taxas: 0 })); if (error) throw error;
                            if (r.saldo != null && r.saldo > 0 && at.classe !== 'tesouro') { const e2 = (await sb.from('pro_movimentacoes').insert(Object.assign({}, base, { tipo: 'avaliacao', valor: r.saldo }))).error; if (e2) throw e2; }
                            ok++; tr.querySelector('[data-f="incl"]').checked = false; if (obs) { obs.className = 'small pos'; obs.textContent = 'gravado'; }
                        } catch (e) { ruins++; if (obs) { obs.className = 'small neg'; obs.textContent = /duplicate|23505/i.test(e.message + e.code) ? 'já existia igual' : (e.message || String(e)); } }
                    }
                } catch (e) { msg.className = 'small neg'; msg.textContent = 'Erro: ' + (e.message || e); btn.disabled = false; return; }
                await carregarPatrimonio();
                msg.className = ruins ? 'small neg' : 'small pos'; msg.textContent = `${ok} gravada(s)${ruins ? ` · ${ruins} com problema (veja o motivo na linha)` : ''}.`; btn.disabled = false;
                if (!ruins) alertar(`${ok} lançamento(s) gravado(s) pelo print.`);
            };
        };
    }
    /* ---------- Minhas carteiras: renomear, apagar uma, ou apagar tudo para recomeçar (sempre baixa um backup antes) ---------- */
    function painelCarteiras() {
        if (!DB.carteiras.length) return '<p class="small muted">Nenhuma carteira ainda. Importe um extrato ou crie uma ao lançar.</p>';
        const n = id => DB.movs.filter(m => m.carteira_id === id).length;
        return `<div class="gc-l">${DB.carteiras.map(c => `<div class="gc-i" data-gc="${c.id}"><div class="gc-n"><b>${esc(c.nome)}</b>${c.instituicao && c.instituicao !== c.nome ? `<div class="small muted">${esc(c.instituicao)}</div>` : ''}</div>
            <span class="small muted num">${n(c.id)} mov.</span><span class="gc-b"><button type="button" class="btn btn-ghost" data-gc-ren="${c.id}">Renomear</button><button type="button" class="btn btn-ghost gc-del" data-gc-del="${c.id}">Apagar</button></span></div>`).join('')}</div>
            <div class="gc-tudo"><button type="button" class="btn btn-ghost gc-del" data-gc-del="__tudo">Apagar toda a carteira de investimentos</button><span class="small muted">Para recomeçar do zero. Os trades do Trading Desk não são tocados.</span></div>
            <div id="gc-conf"></div>`;
    }
    function ligarCarteiras() {
        const box = $('gc'); if (!box) return;
        const conf = $('gc-conf'), baixar = (nome, obj) => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 1)], { type: 'application/json' }));
            a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
        box.querySelectorAll('[data-gc-ren]').forEach(b => b.onclick = () => {
            const c = DB.carteiras.find(x => x.id === b.dataset.gcRen), cel = box.querySelector(`[data-gc="${c.id}"] .gc-n`);
            cel.innerHTML = `<input type="text" maxlength="60" value="${esc(c.nome)}" aria-label="Novo nome"> <button type="button" class="btn btn-gold">Salvar</button> <span class="small"></span>`;
            const inp = cel.querySelector('input'), msg = cel.querySelector('span'); inp.focus(); inp.select();
            const salvar = async () => { const nome = inp.value.trim().slice(0, 60); if (!nome || nome === c.nome) { render(); return; }
                const { error } = await sb.from('pro_carteiras').update({ nome }).eq('id', c.id);
                if (error) { msg.className = 'small neg'; msg.textContent = /duplicate|23505/i.test(error.message + error.code) ? 'Já existe uma carteira com esse nome.' : error.message; return; }
                c.nome = nome; render(); };
            cel.querySelector('button').onclick = salvar; inp.onkeydown = e => { if (e.key === 'Enter') salvar(); if (e.key === 'Escape') render(); };
        });
        box.querySelectorAll('[data-gc-del]').forEach(b => b.onclick = () => {
            const tudo = b.dataset.gcDel === '__tudo', alvo = tudo ? DB.carteiras.slice() : DB.carteiras.filter(c => c.id === b.dataset.gcDel), ids = alvo.map(c => c.id);
            const movs = DB.movs.filter(m => ids.includes(m.carteira_id)), usados = new Set(DB.movs.filter(m => !ids.includes(m.carteira_id)).map(m => m.ativo_id));
            const ativos = tudo ? DB.ativos.slice() : DB.ativos.filter(a => movs.some(m => m.ativo_id === a.id) && !usados.has(a.id));
            conf.innerHTML = `<div class="gc-c"><b>${tudo ? 'Apagar toda a carteira de investimentos?' : `Apagar a carteira ${esc(alvo[0].nome)}?`}</b>
                <p class="small" style="margin:6px 0">Vai apagar ${alvo.length} carteira(s), ${movs.length} movimentação(ões) e ${ativos.length} ativo(s)${tudo ? '' : ' que só existiam nela'}. Antes, o PRO baixa um arquivo de backup (.json) no seu aparelho. Os trades do Trading Desk ficam.</p>
                <label class="small">Para confirmar, digite <b>APAGAR</b>: <input id="gc-txt" type="text" autocomplete="off" style="width:120px"></label>
                <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn gc-go" id="gc-go" disabled>Baixar backup e apagar</button><button type="button" class="btn btn-ghost" id="gc-cancel">Cancelar</button></div><div id="gc-msg" class="small" style="margin-top:6px"></div></div>`;
            conf.scrollIntoView({ block: 'nearest' });
            const txt = $('gc-txt'), go = $('gc-go'), msg = $('gc-msg'); txt.focus();
            txt.oninput = () => { go.disabled = txt.value.trim().toUpperCase() !== 'APAGAR'; };
            $('gc-cancel').onclick = () => { conf.innerHTML = ''; };
            go.onclick = async () => {
                go.disabled = true; txt.disabled = true;
                try {
                    baixar(`lectnex-backup-carteira-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`, { versao: 1, criado_em: new Date().toISOString(), carteiras: alvo, ativos, movimentacoes: movs });
                    msg.textContent = 'Backup baixado. Apagando…';
                    for (const id of ids) { const { error } = await sb.from('pro_movimentacoes').delete().eq('carteira_id', id); if (error) throw error; }
                    for (let i = 0; i < ativos.length; i += 100) { const { error } = await sb.from('pro_ativos').delete().in('id', ativos.slice(i, i + 100).map(a => a.id)); if (error) throw error; }
                    for (const id of ids) { const { error } = await sb.from('pro_carteiras').delete().eq('id', id); if (error) throw error; }
                    await carregarPatrimonio(); alertar && alertar(tudo ? 'Carteira apagada. Pronto para importar de novo.' : 'Carteira apagada.'); render();
                } catch (e) { msg.className = 'small neg'; msg.textContent = 'Parou com erro: ' + (e.message || e) + '. O backup já foi baixado; recarregue a página para ver o que ficou.'; await carregarPatrimonio().catch(() => {}); }
            };
        });
    }
    function ligarImportacao() {
        const inp = $('imp-arq'), box = $('imp-res'); if (!inp || !window.LXImport) return;
        inp.onchange = async () => {
            const fs = [...(inp.files || [])]; if (!fs.length) return;
            box.innerHTML = '<p class="small muted">Lendo…</p>';
            const R = { formato: '', linhas: [] }, falhas = [], forms = new Set();
            for (const f of fs) {
                try { const r = await window.LXImport.lerArquivo(f); if (!r.formato) { falhas.push(`${f.name}: ${r.motivo || 'formato não reconhecido'}`); continue; } forms.add(r.formato); R.linhas.push(...r.linhas); }
                catch (e) { falhas.push(`${f.name}: ${e.message || e}`); }
            }
            inp.value = ''; R.formato = [...forms].join(' + ');
            const avisoFalha = falhas.length ? `<div class="alert" style="margin-top:10px">Não li: ${falhas.map(esc).join(' · ')}. Use os extratos de Negociação ou Movimentação da B3 (Excel) ou notas de aplicação/resgate em PDF.</div>` : '';
            if (!R.linhas.length) { box.innerHTML = avisoFalha || '<div class="alert">Nada para importar nesses arquivos.</div>'; return; }
            // nota de renda fixa: o mesmo título pode já existir pelo código CETIP guardado no nome
            const codDe = (c, cetip) => (DB.ativos.find(a => a.codigo === c) || DB.ativos.find(a => a.codigo.replace(/[^A-Z0-9]/g, '') === String(c).replace(/[^A-Z0-9]/g, '')) || (cetip ? DB.ativos.find(a => (a.nome || '').includes(cetip)) : null));
            const semAc = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
            const nomeInst = i => String(i || '').replace(/\(brasil\)|\bs\s*[\/.]\s*a\b\.?|\bsa\b/gi, ' ').replace(/\b(banco|corretora|distribuidora|de|e|titulos|t[ií]tulos|valores|mobili[aá]rios|ctvm|cctvm|ccvm|dtvm|ltda|investimentos)\b/gi, ' ').replace(/[^\wÀ-ú ]/g, ' ').replace(/\s+/g, ' ').trim() || String(i).trim();
            // a carteira certa para a instituição do extrato: mesmo nome curto (C6, XP, Ágora = AGORA) ou palavra marcante em comum
            const cartDe = inst => { const t = semAc(inst), curto = semAc(nomeInst(inst)); if (!t) return null;
                return DB.carteiras.find(c => [semAc(c.nome), semAc(c.instituicao)].some(n => n && (n === curto || n === t || (curto.length >= 2 && n.startsWith(curto + ' ') && n.length <= curto.length + 2))))
                    || DB.carteiras.find(c => { const n = semAc(`${c.instituicao || ''} ${c.nome}`); return t.split(/[\s.,-]+/).filter(w => w.length > 3 && !/LTDA|CORRETORA|DISTRIBUIDORA|TITULOS|VALORES|MOBILIARIOS|BANCO|INVESTIMENTOS/.test(w)).some(w => n.split(/[\s.,-]+/).includes(w)); }) || null; };
            // já lançada? mesmo ativo, data, tipo e quantidade (ou valor)
            const repetida = r => { const a = codDe(r.codigo, r.cetip); return a && DB.movs.some(m => m.ativo_id === a.id && m.data === r.data && m.tipo === r.tipo && (r.quantidade != null && m.quantidade != null ? Math.abs(m.quantidade - r.quantidade) < 1e-6 : Math.abs((m.valor || 0) - (r.valor || 0)) < 0.01)); };
            const temNeg = R.formato.includes('Negociação');
            // o banco só aceita código de até 40 letras: "TESOURO PREFIXADO COM JUROS SEMESTRAIS 2037" (43) vira "TESOURO PREFIXADO JUROS SEMESTRAIS 2037"; o nome completo vai para o nome do ativo
            const curto = c => { c = String(c || '').trim(); if (c.length <= 40) return c; const k = c.replace(/\s+COM\s+JUROS\s+SEMESTRAIS/i, ' JUROS SEMESTRAIS').replace(/\s+APOSENTADORIA\s+EXTRA/i, ''); return (k.length <= 40 ? k : k.slice(0, 40)).trim(); };
            R.linhas.forEach(r => { const c = curto(r.codigo); if (c !== r.codigo) { r.nomeLongo = String(r.codigo).trim(); r.codigo = c; } });
            const L = R.linhas.map((r, i) => Object.assign(r, { i, rep: !r.ignorar && repetida(r), cart: cartDe(r.instituicao) }));
            // provento do extrato × o que o PRO calculou: em vez de lançar outro, corrige o automático (cada um só uma vez)
            { const ja = new Set(); L.forEach(r => { if (r.ignorar || r.rep || !temEvento()) return; const a = codDe(r.codigo, r.cetip), m = a && window.LXProv.autoDoExtrato(DB.movs.filter(x => !ja.has(x.id)), a.id, r); if (m) { ja.add(m.id); r.corrige = m; } }); }
            const validas = L.filter(r => !r.ignorar);
            const tipoTxt = r => TIPOS[r.tipo] || r.mov || r.tipo;
            const novasInst = [...new Set(L.filter(r => !r.ignorar && !r.cart && r.instituicao).map(r => r.instituicao.trim()))];
            const opC = DB.carteiras.map(c => `<option value="${c.id}">${esc(c.nome)}${c.instituicao ? ' · ' + esc(c.instituicao) : ''}</option>`).join('');
            box.innerHTML = avisoFalha + `<div class="note" style="margin-top:10px"><b>${esc(R.formato)}</b>: ${validas.length} movimentação(ões) para lançar, ${L.filter(r => r.rep).length} já lançada(s) (desmarcadas), ${L.length - validas.length} ignorada(s).
                ${!temNeg && L.some(r => r.liquidacao) ? '<br>As compras e vendas deste extrato vêm das linhas de liquidação. Se você também importar o extrato de Negociação, as repetidas aparecem desmarcadas.' : ''}</div>
                <div class="fgrid" style="margin-top:10px"><label>Carteira (quando a instituição não bater com nenhuma)<select id="imp-cart">${novasInst.length ? '<option value="__inst">Criar uma carteira para cada instituição nova</option>' : ''}${opC}</select></label>
                ${novasInst.length ? `<p class="small muted" style="margin:0;align-self:end">Instituições sem carteira: ${novasInst.map(esc).join(', ')}</p>` : ''}</div>
                <div style="overflow-x:auto;margin-top:8px;max-height:420px;overflow-y:auto"><table><thead><tr><th><input type="checkbox" id="imp-todos" checked></th><th>Data</th><th>Tipo</th><th>Ativo</th><th class="r">Qtd.</th><th class="r">Preço</th><th class="r">Valor</th><th>Carteira</th></tr></thead><tbody>
                ${L.map(r => `<tr class="${r.ignorar ? 'muted' : ''}"><td>${r.ignorar ? '' : `<input type="checkbox" data-imp="${r.i}" ${r.rep ? '' : 'checked'}>`}</td><td class="num small">${r.data ? dBR(r.data) : '—'}</td>
                    <td class="small">${esc(tipoTxt(r))}${r.ignorar ? `<div class="small">${esc(r.ignorar)}</div>` : r.rep ? '<div class="small gold">já lançada</div>' : r.corrige ? `<div class="small gold">corrige o automático (${brl(Number(r.corrige.valor))})</div>` : ''}</td>
                    <td class="mono small"><b>${esc(r.codigo)}</b>${r.ativo && r.ativo.rf_vencimento ? `<div class="muted">vence ${dBR(r.ativo.rf_vencimento)}${r.cetip ? ' · ' + esc(r.cetip) : ''}</div>` : ''}${codDe(r.codigo, r.cetip) ? '' : r.ignorar ? '' : ' <span class="pill">novo</span>'}</td>
                    <td class="r num small">${r.quantidade != null ? num(r.quantidade, r.quantidade % 1 ? 2 : 0) : '—'}</td><td class="r num small">${r.preco != null ? num(r.preco, 2) : '—'}</td><td class="r num small pv">${r.valor != null ? brl(r.valor) : '—'}</td>
                    <td class="small">${r.cart ? esc(r.cart.nome) : '<span class="muted">a escolhida</span>'}</td></tr>`).join('')}
                </tbody></table></div>
                <div style="display:flex;gap:10px;align-items:center;margin-top:10px;flex-wrap:wrap"><button class="btn btn-gold" id="imp-ok">Lançar selecionadas</button><span id="imp-msg" class="small muted"></span></div>`;
            $('imp-todos').onchange = e => box.querySelectorAll('[data-imp]').forEach(c => { c.checked = e.target.checked; });
            $('imp-ok').onclick = async () => {
                const sel = [...box.querySelectorAll('[data-imp]:checked')].map(c => L[+c.dataset.imp]); if (!sel.length) return;
                let cartPadrao = $('imp-cart').value; const porInst = cartPadrao === '__inst';
                if (porInst) cartPadrao = (DB.carteiras[0] || {}).id || '';
                if (!cartPadrao && !porInst && sel.some(r => !r.cart)) { $('imp-msg').textContent = 'Escolha a carteira.'; return; }
                $('imp-ok').disabled = true; let ok = 0;
                try {
                    if (porInst) for (const inst of [...new Set(sel.filter(r => !r.cart && r.instituicao).map(r => r.instituicao.trim()))]) {
                        // reaproveita a carteira que já existe com esse nome (evita "duplicate key" em pro_carteiras_user_id_nome_key)
                        let data = cartDe(inst) || DB.carteiras.find(c => semAc(c.nome) === semAc(nomeInst(inst).slice(0, 60)));
                        if (!data) { const q = await sb.from('pro_carteiras').insert({ nome: nomeInst(inst).slice(0, 60), instituicao: inst.slice(0, 60) }).select().single();
                            if (q.error && /duplicate|23505/i.test(q.error.message + q.error.code)) { const g = await sb.from('pro_carteiras').select('*').eq('nome', nomeInst(inst).slice(0, 60)).single(); if (g.error) throw g.error; data = g.data; }
                            else if (q.error) throw q.error; else data = q.data;
                            if (!DB.carteiras.some(c => c.id === data.id)) DB.carteiras.push(data); } sel.filter(r => !r.cart && r.instituicao.trim() === inst).forEach(r => { r.cart = data; });
                    }
                    if (!cartPadrao && sel.some(r => !r.cart)) { let data = DB.carteiras.find(c => c.nome === 'Importada da B3'); if (!data) { const q = await sb.from('pro_carteiras').insert({ nome: 'Importada da B3' }).select().single(); if (q.error) throw q.error; data = q.data; DB.carteiras.push(data); } cartPadrao = data.id; }
                    // ativos novos: classe pela regra da B3, Tesouro pelo nome do título
                    for (const cod of [...new Set(sel.map(r => r.codigo))]) {
                        const r0 = sel.find(r => r.codigo === cod);
                        if (codDe(cod, r0.cetip)) continue;
                        $('imp-msg').textContent = `cadastrando ${cod}…`;
                        let reg = { codigo: cod, moeda: 'BRL', pais: 'BR' }; if (r0.nomeLongo) reg.nome = r0.nomeLongo.slice(0, 120);
                        const rf = /^TESOURO/.test(cod) ? lerRendaFixa(cod) : null;
                        if (r0.ativo) { reg = Object.assign(reg, r0.ativo); }
                        else if (rf) { reg = Object.assign(reg, { classe: 'tesouro', rf_indexador: rf.rf_indexador || null, rf_emissor: 'Tesouro Nacional', rf_liquidez: 'diaria', nome: (r0.nomeLongo || cod).replace(/^TESOURO/, 'Tesouro').slice(0, 120) }); }
                        else { const r = await identificar(cod); reg.classe = (r && r.classe) || (/11B?$/.test(cod) ? 'fii' : 'acao'); if (r && r.nome) reg.nome = String(r.nome).slice(0, 120); }
                        const { data, error } = await sb.from('pro_ativos').insert(reg).select().single(); if (error) throw error; DB.ativos.push(data);
                    }
                    for (const r of sel.filter(x => x.corrige)) { const { error } = await sb.from('pro_movimentacoes').update({ data: r.data, tipo: r.tipo, valor: r.valor, origem: 'importacao', observacao: `conferido no extrato da B3 · ${(r.corrige.observacao || '').replace(/^Automático · /, 'calculado: ')}`.slice(0, 300) }).eq('id', r.corrige.id); if (error) throw error; ok++; }
                    const corr = ok, regs = sel.filter(r => !r.corrige).map(r => { const a = codDe(r.codigo, r.cetip), reg = { carteira_id: (r.cart && r.cart.id) || cartPadrao, ativo_id: a.id, data: r.data, tipo: r.tipo, observacao: `importado da B3 (${r.origem})`, taxas: 0 };
                        if (COM_QTD.includes(r.tipo)) { reg.quantidade = r.quantidade; reg.preco = r.preco != null ? r.preco : (r.valor && r.quantidade ? r.valor / r.quantidade : null); }
                        if (COM_VALOR.includes(r.tipo)) reg.valor = r.valor;
                        return reg; });
                    for (let i = 0; i < regs.length; i += 100) { $('imp-msg').textContent = `gravando ${Math.min(i + 100, regs.length)} de ${regs.length}…`; const { error } = await sb.from('pro_movimentacoes').insert(regs.slice(i, i + 100)); if (error) throw error; ok = corr + Math.min(i + 100, regs.length); }
                    await carregarPatrimonio(); render();
                    alertar(`${ok} movimentação(ões) importada(s) da B3.`);
                } catch (e) { $('imp-msg').textContent = `Parou com erro depois de ${ok} gravada(s): ${e.message || e}`; $('imp-ok').disabled = false; }
            };
        };
    }
    const alertar = m => { const d = document.createElement('div'); d.className = 'alert'; d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:60'; d.textContent = m; document.body.appendChild(d); setTimeout(() => d.remove(), 5000); };
    const FASE_NOME = { 2: 'Patrimônio', 3: 'Research', 4: 'Market Intelligence', 5: 'Trader PRO', 6: 'Lectnex AI e alertas', 7: 'Validação e backups' };
    function emConstrucao(m) {
        const plano = PLANO[m.id] || [];
        return `<div class="page-h"><h1>${esc(m.grupo.nome)}<span class="dot">·</span><em>${esc(m.nome)}</em></h1></div>
        <div class="panel build"><p><span class="fase">FASE ${m.fase}</span><b>${esc(FASE_NOME[m.fase] || '')}</b> <span class="muted">· aba planejada, entra quando a fase ${m.fase} for feita</span></p>
        ${plano.length ? `<p class="muted" style="margin-top:14px">O que esta aba vai ter:</p><ul>${plano.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        <p class="small muted" style="margin-top:14px">Ordem do plano: Fase 1 fundação (feita) → Fase 2 patrimônio (em andamento) → 3 research → 4 market intelligence → 5 trader → 6 IA e alertas → 7 validação.</p></div>`;
    }

    /* ---------- navegação 3.0: menu lateral hierárquico (desktop), barra inferior + central "Mais" (celular) ---------- */
    const TABBAR = [['visao', 'Início', I.home], ['market', 'Mercado', I.mkt], ['desk', 'Trading', I.desk], ['favoritos', 'Ativos', I.lupa]];
    /* ---------- visual Terminal: Central + 3 áreas (Patrimônio, Day Trade, Fit) + ferramentas ---------- */
    const AREAS = [{ id: 'central', nome: 'Central', ico: I.grade, go: 'central', grupos: ['central'] }, { id: 'patrimonio', nome: 'Patrimônio', ico: I.wealth, go: 'patrimonio', grupos: ['investimentos'] },
        { id: 'daytrade', nome: 'Day Trade', ico: I.desk, go: 'market', grupos: ['mi', 'trader'] }, { id: 'fit', nome: 'Fit', ico: I.fit, href: 'fit/', grupos: [] }];
    const FERRAM = [['inicio', 'Visão geral clássica'], ['research', 'Research'], ['ai', 'Laboratório'], ['sistema', 'Configurações']];
    const NOME_GRUPO_T = { investimentos: 'Patrimônio', trader: 'Trading', mi: 'Mercado' };
    const areaDe = m => (AREAS.find(a => m && m.grupo && a.grupos.includes(m.grupo.id)) || { id: 'ferramentas' }).id;
    /* pedido do dono (29/12/2026): Day Trade abre no Mercado. No celular o Trading fica em "Mais", como 1ª seção, e é "Mais" que acende
       na barra com ele aberto; no computador os dois seguem no menu lateral do Day Trade, com o Mercado primeiro. */
    const noMais = m => terminal() && !!m && !!m.grupo && m.grupo.id === 'trader';
    function areasTopo(m) {
        const el = $('areas'); if (!el) return;
        const a = areaDe(m);
        el.innerHTML = AREAS.map(x => `<a href="${x.href || '#/' + x.go}" class="${x.id === a ? 'on' : ''}"${x.id === a ? ' aria-current="true"' : ''}>${x.ico}<span>${esc(x.nome)}</span></a>`).join('') + (PAPEL === 'dono' ? `<a href="business/" class="area-biz" title="Lectnex Business · em construção" aria-label="Lectnex Business, em construção">${BIZ_ICO}<span>Business</span></a>` : '');
    }
    function tabbarArea() {
        const tb = $('tabbar'); if (!tb) return;
        if (!terminal()) { if (tb.dataset.modo === 't') location.reload(); return; }
        if (tb.dataset.modo === 't') return; tb.dataset.modo = 't';
        tb.innerHTML = AREAS.map(x => x.href ? `<a href="${x.href}" class="tb-a" data-area="${x.id}">${x.ico}${esc(x.nome)}</a>` : `<button type="button" data-tb="${x.go}" data-area="${x.id}">${x.ico}${esc(x.nome)}</button>`).join('') + `<button type="button" data-tb="mais">${I.grade}Mais</button>`;
    }
    function menuTerminal(atual, m) {
        const a = AREAS.find(x => x.id === areaDe(m));
        const item = (id, nome) => `<button class="item ${id === atual ? 'ativo' : ''}" data-go="${id}" data-tip="${esc(nome)}"${id === atual ? ' aria-current="page"' : ''}>${icMod(id)}<span>${esc(NOME_MENU[id] || nome)}</span>${MOD[id].ok ? '' : `<span class="tag">F${MOD[id].fase}</span>`}</button>`;
        let h = '';
        const fav = (PREFS.favMods || []).filter(id => MOD[id]);   // atalhos Alt+1 a Alt+9, na ordem em que foram marcados
        if (fav.length) h += favEstreito(fav, atual) + `<div class="sec">Favoritos</div><div class="t-itens t-fav">${fav.map((id, i) => `<button class="item ${id === atual ? 'ativo' : ''}" data-go="${id}" data-tip="${favTip(id, i)}">${icMod(id)}<span>${esc(NOME_MENU[id] || MOD[id].nome)}</span></button>`).join('')}</div>`;
        const prim = g => (g.itens.find(([id]) => MOD[id] && MOD[id].ok) || g.itens[0])[0];
        // Menu estreito (tela de 1024 a 1279 px, ou recolhido): os módulos são só texto e não cabem em 64 px. Fica um ícone por grupo (.t-grp, que o
        // pro.css só mostra nessa hora) e os módulos do grupo seguem nas abas da página. Com o menu largo, o ícone some e vale a lista.
        const grupo = (g, nome) => `<button class="cat solo t-grp ${m.grupo === g && !fav.slice(0, 9).includes(atual) ? 'ativo' : ''}" data-go="${m.grupo === g ? atual : prim(g)}" data-tip="${esc(nome)}" aria-label="${esc(nome)}"${m.grupo === g ? ' aria-current="true"' : ''}>${g.ico}<span>${esc(nome)}</span></button><div class="sec">${esc(nome)}</div><div class="t-itens">${g.itens.filter(([id]) => MOD[id]).map(([id, nome]) => item(id, nome)).join('')}</div>`;
        if (a && a.grupos.length && a.id !== 'central') a.grupos.forEach(gid => { const g = GRUPOS.find(x => x.id === gid); if (g) h += grupo(g, NOME_GRUPO_T[gid] || g.nome); });
        else if (m.grupo) h += grupo(m.grupo, m.grupo.nome);
        h += `<div class="side-fim"><div class="sec">Ferramentas</div>${FERRAM.map(([gid, nome]) => { const g = GRUPOS.find(x => x.id === gid); return g ? `<button class="cat solo ${m.grupo === g ? 'ativo' : ''}" data-go="${prim(g)}" data-tip="${esc(nome)}" aria-label="${esc(nome)}">${g.ico}<span>${esc(nome)}</span></button>` : ''; }).join('')}<button class="cat recolher" id="side-recolher" data-tip="Expandir menu" aria-label="${PREFS.recolhido ? 'Expandir menu' : 'Recolher menu'}">${I.recolher}<span>Recolher menu</span></button></div>`;
        $('side').innerHTML = h;
        $('app').classList.toggle('na-central', m.id === 'central');
        areasTopo(m);
    }
    function menu() {
        const atual = rota(), gAtual = (MOD[atual] || MOD.central).grupo;
        if (terminal()) return menuTerminal(atual, MOD[atual] || MOD.central);
        $('app').classList.remove('na-central');
        const abertos = new Set(PREFS.gruposAbertos || []); abertos.add(gAtual.id);
        const fav = (PREFS.favMods || []).filter(id => MOD[id]), recs = (PREFS.recentes || []).filter(id => MOD[id] && id !== atual && !fav.includes(id)).slice(0, 4);
        const item = (id, ico) => `<button class="item ${id === atual ? 'ativo' : ''}" data-go="${id}" data-tip="${esc(MOD[id].nome)}">${ico || ''}<span>${esc(MOD[id].nome)}</span>${MOD[id].ok ? '' : `<span class="tag">F${MOD[id].fase}</span>`}</button>`;
        let h = '';
        if (V2) {
            const prim = g => (g.itens.find(([id]) => MOD[id] && MOD[id].ok) || g.itens[0])[0];
            h = GRUPOS.map(g => { const on = g === gAtual; return `<button class="cat solo ${on ? 'ativo' : ''}" data-go="${prim(g)}" data-sec="${g.id}" data-tip="${esc(SEC_CURTO[g.id] || g.nome)}" aria-label="${esc(SEC_CURTO[g.id] || g.nome)}"${on ? ' aria-current="true"' : ''}>${g.ico}<span>${esc(SEC_CURTO[g.id] || g.nome)}</span></button>`; }).join('');
            if (fav.length) h += `<div class="sec">Favoritos</div><div class="rapidos">${fav.map(id => item(id, icMod(id))).join('')}</div>` + favEstreito(fav, atual);
            h += FIT_LINK('cat solo');
            if (PAPEL === 'dono') h += `<a class="cat solo side-biz" href="business/" data-tip="Lectnex Business" aria-label="Lectnex Business" style="text-decoration:none">${BIZ_ICO}<span>Lectnex Business</span></a>`;
            h += `<div class="side-fim"><button class="cat recolher" id="side-recolher" data-tip="Expandir menu" aria-label="${PREFS.recolhido ? 'Expandir menu' : 'Recolher menu'}">${I.recolher}<span>Recolher menu</span></button></div>`;
            $('side').innerHTML = h; return;
        }
        if (fav.length) h += `<div class="sec">Favoritos</div><div class="rapidos">${fav.map(id => item(id, icMod(id))).join('')}</div>` + favEstreito(fav, atual);
        if (recs.length) h += `<div class="sec">Recentes</div><div class="rapidos">${recs.map(id => item(id, I.relogio)).join('')}</div>`;
        Object.keys(SECOES).forEach(sc => {
            h += `<div class="sec">${SECOES[sc]}</div>`;
            GRUPOS.filter(g => g.secao === sc).forEach(g => {
                const tem = g.itens.some(it => it[0] === atual);
                if (g.itens.length === 1) { h += `<button class="cat solo ${tem ? 'ativo' : ''}" data-go="${g.itens[0][0]}" data-tip="${esc(g.nome)}">${g.ico}<span>${esc(g.nome)}</span></button>`; return; }
                h += `<div class="cat-w ${abertos.has(g.id) ? 'aberto' : ''} ${tem ? 'atual' : ''}"><button class="cat" data-cat="${g.id}" data-tip="${esc(g.nome)}" aria-expanded="${abertos.has(g.id)}">${g.ico}<span>${esc(g.nome)}</span>${I.car}</button>
                    <div class="itens">${g.itens.map(it => item(it[0])).join('')}</div></div>`;
            });
        });
        h += `<button class="cat recolher" id="side-recolher" data-tip="Expandir menu">${I.recolher}<span>Recolher menu</span></button>`;
        $('side').innerHTML = h;
    }
    function maisSheet() {
        const atual = rota(), na = new Set(terminal() ? ['central'] : TABBAR.map(t => t[0])), fav = (PREFS.favMods || []).filter(id => MOD[id]);
        $('mais-body').innerHTML = `<a class="mais-fit" href="fit/" style="display:flex;align-items:center;gap:10px;min-height:52px;margin:4px 0 10px;padding:0 14px;border:0;border-radius:10px;background:#14B3A6;color:#0E1C3A;font-weight:700;text-decoration:none">${I.fit.replace('<svg ', '<svg width="20" height="20" style="flex:none" ')}<span>Lectnex Fit · meu treino</span></a>${PAPEL === 'dono' ? `<a class="mais-biz" href="business/" style="display:flex;align-items:center;gap:10px;min-height:52px;margin:4px 0 10px;padding:0 14px;border:1px solid #2C4B65;border-radius:10px;background:#0C1A2A;color:#fff;font-weight:700;text-decoration:none"><span>Lectnex Business · em construção</span></a>` : ''}` + (fav.length ? `<section class="mais-fav"><h3>${I.estrela}<span>Favoritos</span></h3><div class="mais-grade">${fav.map(id => `<button data-go="${id}" class="${id === atual ? 'on' : ''}">${icMod(id)}<span>${esc(MOD[id].nome)}</span></button>`).join('')}</div></section>` : '') + GRUPOS.slice().sort((a, b) => terminal() ? (b.id === 'trader') - (a.id === 'trader') : 0).filter(g => g.itens.some(it => !na.has(it[0]))).map(g => `<section><h3>${g.ico}<span>${esc(g.nome)}</span></h3><div class="mais-grade">${g.itens.filter(it => !na.has(it[0])).map(([id]) => `<button data-go="${id}" class="${id === atual ? 'on' : ''}">${icMod(id)}<span>${esc(MOD[id].nome)}</span>${MOD[id].ok ? '' : `<em>F${MOD[id].fase}</em>`}</button>`).join('')}</div></section>`).join('')
            + `<button class="mais-sair" id="mais-sair">Encerrar sessão</button>`;
        $('mais-sair').onclick = sair;
    }
    const abrirMais = v => { $('mais').hidden = !v; document.documentElement.classList.toggle('sheet-aberta', v); if (v) maisSheet(); document.querySelectorAll('[data-tb="mais"]').forEach(b => b.classList.toggle('on', v || noMais(MOD[rota()]))); };
    function cabecalho(m) {
        const g = m.grupo, principal = g.itens[0][0] === m.id, fav = (PREFS.favMods || []).includes(m.id);
        $('crumb').innerHTML = `<div class="crumb-t"><b>${esc(principal ? g.nome : m.nome)}</b><button class="estrela ${fav ? 'on' : ''}" id="fav-mod" aria-pressed="${fav}" title="${fav ? 'Tirar dos favoritos' : 'Favoritar este módulo'}">${I.estrela}</button></div>
            <span class="crumb-s">${principal ? esc(g.sub) : `<a href="#/${g.itens[0][0]}">${esc(g.nome)}</a> › ${esc(SECOES[g.secao])}`}</span>`;
        $('fav-mod').onclick = () => favAlternar(m);
        pintarEstrelas(m);
    }
    // no visual Terminal o cabeçalho antigo fica escondido: a estrela vai para a barra do topo (computador) e para o título da página (celular)
    function pintarEstrelas(m) {
        const fav = (PREFS.favMods || []).includes(m.id);
        document.querySelectorAll('[data-fav]').forEach(b => { b.classList.toggle('on', fav); b.setAttribute('aria-pressed', fav); b.title = fav ? 'Tirar dos favoritos' : 'Favoritar esta tela'; b.setAttribute('aria-label', b.title); });
    }
    function favAlternar(m) { const L = new Set(PREFS.favMods || []); L.has(m.id) ? L.delete(m.id) : L.add(m.id); PREFS.favMods = [...L]; salvarPrefs(); cabecalho(m); menu(); }
    const rota = () => (location.hash.replace(/^#\/?/, '') || 'central').split('?')[0];
    function recolherNotas() {
        document.querySelectorAll('#main .panel > p.small.muted, #main > p.small.muted').forEach(p => {
            if (p.closest('details') || p.textContent.length < 140) return;
            const d = document.createElement('details'); d.className = 'como'; d.innerHTML = '<summary>Como é calculado</summary>';
            p.replaceWith(d); d.appendChild(p);
        });
    }
    // o que os módulos externos enxergam do terminal
    /* visual profissional: navegação toda no topo (seções + abas da seção), sem menu lateral no computador */
    const SEC_CURTO = { inicio: 'Visão geral', mi: 'Mercado', trader: 'Trading', investimentos: 'Carteira', research: 'Research', ai: 'Lab', sistema: 'Sistema' };
    // v2.1: no celular o título completo da página fica na área de conteúdo (o cabeçalho mantém só marca e controles)
    function tituloCel(m) {
        const g = m.grupo; if (!g) return '';
        const principal = g.itens[0][0] === m.id, sec = SEC_CURTO[g.id] || g.nome, tit = principal ? g.nome : m.nome;
        return `<div class="pg-tit">${terminal() ? `<button type="button" class="estrela pg-fav" data-fav aria-pressed="false">${I.estrela}</button>` : ''}<span class="pg-tit-c">${esc(sec)}${principal ? '' : ' / ' + esc(m.nome)}</span><h1>${esc(tit)}</h1>${g.sub ? `<p>${esc(g.sub)}</p>` : ''}</div>`;
    }
    function navTopo(m) {
        const prim = g => (g.itens.find(([id]) => MOD[id] && MOD[id].ok) || [])[0];
        const secs = GRUPOS.map(g => ({ g, id: prim(g) })).filter(x => x.id);
        const sec = `<nav class="nav-sec" aria-label="Seções">${secs.map(({ g, id }) => `<a href="#/${id}" class="${m.grupo === g ? 'on' : ''}" ${m.grupo === g ? 'aria-current="true"' : ''}>${g.ico || ''}<span>${esc(SEC_CURTO[g.id] || g.nome)}</span></a>`).join('')}</nav>`;
        let sub = '';
        if (m.grupo.id === 'investimentos') sub = abasCarteira(m.id);
        else { const itens = m.grupo.itens.filter(([id]) => MOD[id] && MOD[id].ok); if (itens.length > 1) sub = `<nav class="abas-cart" aria-label="${esc(m.grupo.nome)}">${itens.map(([id, nome]) => `<a href="#/${id}" class="${id === m.id ? 'on' : ''}" ${id === m.id ? 'aria-current="page"' : ''}>${esc(nome)}</a>`).join('')}</nav>`; }
        return (V2 ? '' : sec) + sub;
    }
    /* abas da carteira no topo das telas de Wealth Management (rolam na horizontal no celular) */
    const ABAS_CART = [['patrimonio', 'Resumo'], ['ativos', 'Posições'], ['dividendos', 'Proventos'], ['consolidacao', 'Patrimônio'], ['rentabilidade', 'Rentabilidade'], ['analise', 'Análise'], ['movimentacoes', 'Lançamentos'], ['ir', 'DARF'], ['ir-anual', 'IRPF'], ['metas', 'Metas'], ['renda-fixa', 'Renda fixa'], ['internacional', 'Câmbio']];
    function abasCarteira(id) {
        if (id === 'ativo') id = 'ativos';
        const nomes = Object.fromEntries(ABAS_CART.map(([k, t]) => [k, t]));
        const G = [['Posição', ['patrimonio', 'ativos', 'consolidacao']], ['Renda e caixa', ['dividendos', 'rf', 'internacional']], ['Desempenho', ['rentabilidade', 'analise', 'metas']], ['Registros e impostos', ['movimentacoes', 'ir', 'irpf']]];
        const usados = new Set(G.flatMap(g => g[1])), resto = ABAS_CART.map(a => a[0]).filter(k => !usados.has(k));
        const sel = `<label class="abas-sel"><span class="sr-only">Seção da carteira</span><select onchange="location.hash='#/'+this.value" aria-label="Seção da carteira">${G.map(([g, ks]) => `<optgroup label="${g}">${ks.filter(k => nomes[k]).map(k => `<option value="${k}" ${k === id ? 'selected' : ''}>${nomes[k]}</option>`).join('')}</optgroup>`).join('')}${resto.length ? `<optgroup label="Mais">${resto.map(k => `<option value="${k}" ${k === id ? 'selected' : ''}>${nomes[k]}</option>`).join('')}</optgroup>` : ''}</select></label>`;
        return `<nav class="abas-cart" aria-label="Carteira">${ABAS_CART.map(([k, t]) => `<a href="#/${k}" class="${k === id ? 'on' : ''}" ${k === id ? 'aria-current="page"' : ''}>${icMod(k)}${t}</a>`).join('')}</nav>${sel}`;
    }
    const CTX = {
        sb, get DB() { return DB; }, get PREFS() { return PREFS; }, get PUB() { return PUB; }, salvarPrefs: a => salvarPrefs(a), render: () => render(), alertar: m => alertar(m), aviso: (t, bom) => avisoPrefs(t, bom !== false),
        $, esc, num, pct, cls, brl: (v, d) => din(v, d), brlFixo: brl, BRT, bloco: () => blocoAtivo(), blocoNome: BLOCO_NOME, temUS: () => temUS(), dinB, usdbrl: () => usdbrl(), hoje: () => new Date().toLocaleDateString('sv-SE', BRT), dBR: d => d ? d.split('-').reverse().join('/') : '—',
        favoritos: { lista: () => favLista(), add: (cod, nota) => favAdd(cod, nota) }, dolarProv: d => dolarProv(d),
        recarregarPatrimonio: () => carregarPatrimonio(), lerTudo, varDia: a => { const fc = (DB.cache && DB.cache.cot) || {}, c = fc[a.moeda === 'USD' ? symUS(a) : a.codigo.toUpperCase().trim() + '.SA']; return c && c.var != null && isFinite(c.var) ? c.var : null; }, cache: {}, usuario: () => SESSAO && SESSAO.user ? SESSAO.user.id : null, nome: () => { const u = SESSAO && SESSAO.user, md = u && u.user_metadata || {}; return String(PREFS.nome || md.given_name || (md.full_name || md.name || '').split(' ')[0] || '').trim(); },
        tribRF: (a, ate) => tribRF(a, ate), sugestoesFII: () => sugestoesFII(), provAuto: () => provAuto(), resumoPat: b => resumoPat(b), precoBRL: id => precoBRL(id), ativoPor: id => ativoPor(id), serieCarteira: b => serieCarteira(b), historico: () => carregarHistorico(), simbolo: id => { const a = ativoPor(id); return !a ? null : COTAVEL.includes(a.classe) ? a.codigo.toUpperCase() + '.SA' : COTAVEL_US.includes(a.classe) ? symUS(a) : null; }, classes: CLASSES, tipos: TIPOS
    };
    // troca de abas: tela recém-vista volta na hora (até 2 min); salvar algo limpa o cache
    const VIEW = new Map(); let ATUAL_H = null;
    function guardarTela() { const main = $('main'); if (!ATUAL_H || !main.firstChild) return; const f = document.createDocumentFragment(); while (main.firstChild) f.appendChild(main.firstChild); VIEW.set(ATUAL_H, { f, t: Date.now(), y: window.scrollY }); }
    function esqueleto(m) { return `<div class="page-h"><h1>${esc(m.grupo.nome)}<span class="dot">·</span><em>${esc(m.nome)}</em></h1></div><div class="sk-grid"><div class="sk"></div><div class="sk"></div><div class="sk"></div><div class="sk"></div></div><div class="sk sk-alto"></div>`; }
    function posRender(m) {
        const R = (PREFS.recentes || []).filter(x => x !== m.id); R.unshift(m.id); if (DADOS && (PREFS.recentes || [])[0] !== m.id) { PREFS.recentes = R.slice(0, 8); salvarPrefs(); }
        menu(); cabecalho(m);
        document.querySelectorAll('[data-tb]').forEach(b => b.classList.toggle('on', (terminal() && b.dataset.area ? b.dataset.area === areaDe(m) && !noMais(m) : b.dataset.tb === m.id) || (b.dataset.tb === 'mais' && !$('mais').hidden)));
        setTimeout(recolherNotas, 1600);
        faixa();
        document.title = `${m.nome} · Lectnex PRO`;
        abrirMais(false);
    }
    async function render(nav, quieto) {   // quieto = atualização sozinha: sem esqueleto piscando e com os blocos abertos como estavam
        const id = rota(), m = MOD[id] || MOD.central, h = location.hash || '#/central';
        if (!DADOS) { ATUAL_H = h; $('main').innerHTML = esqueleto(m); posRender(m); pintarRede(); return; }   // terminal aberto do aparelho: sem números até chegarem
        if (nav === true) guardarTela(); else VIEW.clear();
        ATUAL_H = h;
        const c = nav === true && VIEW.get(h);
        if (c && Date.now() - c.t < 120000) { VIEW.delete(h); $('main').appendChild(c.f); pintarRede(); window.scrollTo(0, c.y || 0); posRender(m); if (id === 'visao') contagem(); return; }
        VIEW.delete(h);
        const sk = quieto ? 0 : setTimeout(() => { if (ATUAL_H === h) { $('main').innerHTML = esqueleto(m); pintarRede(); } }, 90);
        const lento = setTimeout(() => { if (ATUAL_H === h && REDE === 'ok') { const d = document.createElement('div'); d.id = 'rede'; d.className = 'rede'; d.innerHTML = '<i aria-hidden="true"></i><p><b>Sinal fraco.</b> Esta tela ainda está carregando.</p>'; $('main').prepend(d); } }, 5000);
        let html;
        try { html = EXT[m.id] ? await EXT[m.id].html(CTX) : paginas[m.id] && m.ok ? await paginas[m.id]() : emConstrucao(m); }
        catch (e) { html = `<div class="page-h"><h1>${esc(m.grupo.nome)}<span class="dot">·</span><em>${esc(m.nome)}</em></h1></div><div class="alert">Esta aba não carregou: ${esc((e && (e.message || e.msg)) || String(e))}. Recarregue a página; se continuar, me avise.</div>`; }
        clearTimeout(sk); clearTimeout(lento); if (ATUAL_H !== h) return;
        if (quieto && (rascunho() || document.hidden)) return;
        const abertos = quieto ? [...document.querySelectorAll('#main details')].map(x => x.open) : null;
        $('main').innerHTML = (V2 ? tituloCel(m) : '') + (V2 || temaAtual() === 'claro' ? navTopo(m) : m.grupo && m.grupo.id === 'investimentos' ? abasCarteira(m.id) : '') + (DB.movs.length ? blocoBarra() : '') + html; if (abertos) { const D = document.querySelectorAll('#main details'); if (D.length === abertos.length) D.forEach((x, i) => { x.open = abertos[i]; }); } pintarRede(); if (nav === true) window.scrollTo(0, 0); { const ab = document.querySelector('#main .abas-cart a.on'), bar = ab && ab.parentElement; if (bar && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, ab.offsetLeft - (bar.clientWidth - ab.offsetWidth) / 2); }
        if (EXT[m.id] && EXT[m.id].ligar) Promise.resolve().then(() => EXT[m.id].ligar(CTX)).catch(e => alertar(e.message || String(e)));
        if (m.id === 'movimentacoes') { ligarFormulario(); ligarImportacao(); ligarCarteiras(); ligarPrint(); }
        // ação/ETF dos EUA cadastrado como B3: um toque corrige classe, moeda e país (os lançamentos ficam como estão)
        document.querySelectorAll('[data-viraus]').forEach(el => el.addEventListener('click', async e => {
            e.preventDefault(); const a = ativoPor(el.dataset.viraus); if (!a) return;
            const nova = a.classe === 'etf' ? 'etf_us' : a.classe === 'fii' ? 'reit' : 'acao_us';
            if (!confirm(`${a.codigo}: mudar para ${CLASSES[nova]} em dólar (US$)? Confira se os preços que você lançou estão em dólar.`)) return;
            const { error } = await sb.from('pro_ativos').update({ classe: nova, moeda: 'USD', pais: 'US' }).eq('id', a.id);
            if (error) return alertar('Não foi possível corrigir: ' + error.message);
            Object.assign(a, { classe: nova, moeda: 'USD', pais: 'US' }); DB.cache = null; await carregarPatrimonio(); render();
        }));
        document.querySelectorAll('#main [data-bloco]').forEach(b => b.onclick = () => { if (PREFS.bloco === b.dataset.bloco || (!PREFS.bloco && b.dataset.bloco === 'BR')) return; PREFS.bloco = b.dataset.bloco; salvarPrefs(); VIEW.clear(); render(); });
        if (['movimentacoes', 'patrimonio', 'dividendos'].includes(m.id)) ligarProventos();
        setTimeout(autoProventos, 400);
        if (m.id === 'visao') {
            const irOk = $('vs-irpf-ok'); if (irOk) irOk.onclick = () => { PREFS.irpfVisto = +new Date().toLocaleDateString('sv-SE', BRT).slice(0, 4); salvarPrefs(); const c = $('vs-irpf'); if (c) c.remove(); };
            document.querySelectorAll('[data-vper]').forEach(b => b.onclick = () => { PREFS.visaoPer = b.dataset.vper; salvarPrefs(); render(); });
            montarResumoMensal().catch(() => { });
            montarPregao().catch(() => { const b = $('vs-pregao'); if (b) b.hidden = true; });
            montarManchetes().catch(() => { const b = $('vs-news'); if (b) b.hidden = true; });
            montarVisao().catch(e => { const b = $('vs-evo'); if (b) b.innerHTML = `<div class="alert">Não foi possível montar o histórico: ${esc(e.message || e)}</div>`; });
        }
        if (m.id === 'patrimonio' && window.LXPRO_CARTEIRA) window.LXPRO_CARTEIRA.ligarAssistente(CTX);
        if ((m.id === 'patrimonio' || m.id === 'ativos') && window.LXPRO_CARTEIRA) { window.LXPRO_CARTEIRA.ligarGrupos(CTX); if (m.id === 'patrimonio') window.LXPRO_CARTEIRA.montarResumoEvo(CTX); }
        document.querySelectorAll('#main [data-vis-pos]').forEach(b => b.onclick = () => { PREFS.visPos = b.dataset.visPos; salvarPrefs(); render(); });
        if (m.id === 'patrimonio') { try { montarRebal(); } catch (e) { const b = $('rebal'); if (b) b.innerHTML = `<h2>Rebalanceamento</h2><div class="alert">${esc(e.message || e)}</div>`; } }
        if (m.id === 'patrimonio') montarMeta().catch(e => { const b = $('meta'); if (b) b.innerHTML = `<h2>Meta de patrimônio</h2><div class="alert">${esc(e.message || e)}</div>`; });
        if (m.id === 'patrimonio') montarEvolucao().catch(e => { const b = $('evo'); if (b) b.innerHTML = `<h2>Evolução patrimonial</h2><div class="alert">Não foi possível montar o histórico: ${esc(e.message || e)}</div>`; });
        if (m.id === 'renda-fixa') {
            ligarListaPrev(); montarComparador();
            montarPrevCdi().catch(e => { const b = $('rf-prev'); if (b) b.innerHTML = `<h2>Previdência × CDI</h2><div class="alert">Não foi possível montar a comparação: ${esc(e.message || e)}</div>`; });
            document.querySelectorAll('[data-rf]').forEach(b => b.onclick = () => { const tr = $('rf-ed-' + b.dataset.rf); tr.hidden = !tr.hidden; });
            document.querySelectorAll('[data-rf-salvar]').forEach(b => b.onclick = async () => {
                const id = b.dataset.rfSalvar, upd = {};
                $('rf-ed-' + id).querySelectorAll('[data-k]').forEach(el => { const v = el.value; upd[el.dataset.k] = v === '' ? null : el.dataset.k === 'rf_taxa' ? Number(v) : el.dataset.k === 'rf_fgc' ? v === 'true' : el.dataset.k === 'cnpj_fundo' ? (cnpjDe(v) || null) : v; });
                if ('cnpj_fundo' in upd && upd.cnpj_fundo == null && !('cnpj_fundo' in (DB.ativos.find(a => a.id === id) || {}))) delete upd.cnpj_fundo;   // coluna ainda não criada
                if ('cnpj_fundo' in upd && $('rf-ed-' + id).querySelector('[data-k="cnpj_fundo"]').value && !upd.cnpj_fundo) { alertar('CNPJ inválido: use os 14 números ou escolha o fundo na lista.'); b.disabled = false; return; }
                b.disabled = true;
                const isen = $('rf-ed-' + id).querySelector('[data-p="isenta"]'); if (isen) { PREFS.rfIsentos = PREFS.rfIsentos || {}; PREFS.rfIsentos[id] = isen.value === 'sim'; salvarPrefs(); }
                const emis = $('rf-ed-' + id).querySelector('[data-p="emissao"]'); if (emis && emis.value !== emissaoRF({ id })) { PREFS.rfEmissao = PREFS.rfEmissao || {}; if (emis.value) PREFS.rfEmissao[id] = emis.value; else delete PREFS.rfEmissao[id]; salvarPrefs(); }
                const { error } = await sb.from('pro_ativos').update(upd).eq('id', id);
                if (error) { alertar(error.message); b.disabled = false; return; }
                await carregarPatrimonio(); render();
            });
        }
        if (m.id === 'favoritos') montarFavoritos().catch(e => { const b = $('fv-tab'); if (b) b.innerHTML = `<h2>Acompanhando</h2><div class="alert">Não foi possível carregar as cotações: ${esc(e.message || e)}</div>`; });
        if (m.id === 'config') {
            $('cf-priv').onchange = e => { PREFS.privacidade = e.target.checked; aplicar(); salvarPrefs(); };
            $('cf-rec').onchange = e => { PREFS.recolhido = e.target.checked; aplicar(); salvarPrefs(); };
            $('cf-resumo').onchange = e => { PREFS.resumoPush = e.target.checked; salvarPrefs(); };
            $('cf-mudo').onchange = e => { PREFS.mudoPush = e.target.checked; salvarPrefs(); };
            $('cf-darf').onchange = e => { PREFS.darfPush = e.target.checked; salvarPrefs(); };
            $('cf-irpf').onchange = e => { PREFS.irpfPush = e.target.checked; salvarPrefs(); };
            document.querySelectorAll('#main button[data-tema]').forEach(b => b.onclick = () => { PREFS.tema = b.dataset.tema; salvarPrefs(); if (location.search.includes('tema=')) history.replaceState(null, '', location.pathname + location.hash); aplicar(); render(); });
        }
        posRender(m);
    }
    const ir = id => { if (MOD[id]) { if (location.hash === '#/' + id) render(); else location.hash = '#/' + id; } };
    // dois visuais: claro (padrão) e escuro "ouro"; os antigos "Mesa" e "Clássico" (aposentados em 06/12/2026) abrem no escuro
    // 20/12/2026: visual "Terminal" (escuro, cara de mesa de operação) vira o padrão; claro e Midnight continuam em Configurações
    const TEMAS = ['terminal', 'claro', 'ouro'], LEGADO = { novo: 'ouro', classico: 'ouro' };
    function temaAtual() { const q = new URLSearchParams(location.search).get('tema'), t = LEGADO[q] || q, pr = LEGADO[PREFS.tema] || PREFS.tema; return TEMAS.includes(t) ? t : TEMAS.includes(pr) ? pr : 'terminal'; }
    const terminal = () => temaAtual() === 'terminal';
    function relogio() {
        const { win, wdo } = PG.contratos(), dd = v => `${v.slice(8, 10)}/${v.slice(5, 7)}`;
        const c = $('contratos'); if (c && win && wdo) { c.innerHTML = `WIN<span>${win.c}</span>&nbsp;·&nbsp;WDO<span>${wdo.c}</span>`; c.title = `Contratos vigentes · WIN vence ${dd(win.v)} · WDO vence ${dd(wdo.v)}, último pregão ${dd(wdo.ultimo)}`; }
        const rl = $('relogios'); if (rl) { const hm = tz => new Date().toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' }); rl.innerHTML = `Brasília<b>${hm('America/Sao_Paulo')}</b> Chicago<b>${hm('America/Chicago')}</b>`; }
        const p = $('pregao'); if (!p) return;
        const E = PG.estado(), fmtD = m => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
        const txt = E.aberto ? `${E.soWdo ? 'WDO' : 'WIN/WDO'} aberto · fecha em ${fmtD(E.faltaFechar)}` : E.fase === 'antes' ? `WIN/WDO fechado · abre hoje ${E.abre}`
            : E.motivo ? `Sem pregão hoje · volta ${E.volta.txt}` : `WIN/WDO fechado · abre ${E.volta.txt}`;
        p.classList.toggle('aberto', E.aberto); p.querySelector('span').textContent = txt;
        const S = E.sessao, grade = S ? `WIN ${PG.hora(S.abreFut)} às ${PG.hora(S.fechaWin)} · WDO ${PG.hora(S.abreFut)} às ${PG.hora(S.fechaWdo)} · ações ${PG.hora(S.abre)} às ${PG.hora(S.fecha)}` : '';
        p.title = E.motivo ? `${E.motivo}: a B3 não abre hoje. Volta ${E.volta.frase} (Brasília)` : S ? `${S.especial ? S.especial + ': ' : 'Hoje: '}${grade} (Brasília)` : `${txt} (Brasília)`;
    }
    /* S&P, Nasdaq, EWZ, DXY, Brent e VIX da faixa: a mesma leitura do quadro "O que está mexendo agora" (mod-mexe.js). Até 31/12/2026 vinham da leitura
       das 7h30 (sinais.json) e ficavam o dia todo iguais, sem hora. Ela agora só entra se a cotação não responder, com a data e a hora dela. */
    const LA_FORA = [['ES=F', 'sp', 'S&P 500 fut'], ['NQ=F', 'nq', 'Nasdaq fut'], ['EWZ', 'ewz', 'EWZ (Brasil em NY)'], ['DX-Y.NYB', 'dxy', 'DXY'], ['BZ=F', 'brent', 'Brent'], ['^VIX', 'vix', 'VIX']];
    function foraDaFaixa() {
        const X = window.LXPRO_MEXE; if (!X) return [];
        const s = PUB.sin || {}, hoje = PG.agora().iso, h = String(s.hora || '07:30').split(':'), pre = s.data ? `${s.data === hoje ? '' : s.data.slice(8, 10) + '/' + s.data.slice(5, 7) + ' '}${+h[0]}h${h[1] || '00'}` : '';
        return LA_FORA.map(([k, id, nome]) => {
            const q = X.cota(k); if (q) return { nome, preco: num(q.preco, X.casas[k]), v: q.var, quando: X.parado(q.quando) };
            const r = X.falhou() && pre && (s.ativos || []).find(a => a.id === id); return r ? { nome, preco: '', v: r.var, quando: pre } : null;
        }).filter(Boolean);
    }
    // Ibovespa e dólar com a data de hoje: durante o pregão, avisa se a última barra passou do atraso normal; depois, que é o fechamento.
    // As barras do Ibovespa no Yahoo param às 17h, e a bolsa fecha às 18h: nesse intervalo vai a hora da barra
    function paradoB3(p, fecha) {
        const { min } = PG.agora(), m = /^(\d\d):(\d\d)$/.exec(p[0]), d = m ? min - (+m[1] * 60 + +m[2]) : 0;
        return min >= fecha + 10 ? 'fechou' : d > 35 && p[0] === '17:00' ? '17h00' : d > 35 ? `há ${d < 60 ? d + ' min' : Math.floor(d / 60) + 'h' + String(d % 60).padStart(2, '0')}` : '';
    }
    // Ibovespa e dólar da faixa e da Visão geral: número de outro dia leva a data (de)
    function daB3() {
        const d = PUB.dia, L = []; if (!d) return L;
        const { iso } = PG.agora(), S0 = d.data === iso && PG.sessao(iso), de = d.data && d.data !== iso ? `${d.data.slice(8, 10)}/${d.data.slice(5, 7)}` : '', prov = dolarProv(d);
        const poe = (x, nome, casas, fecha, extra) => { const u = x && x.anterior && x.pontos && x.pontos[x.pontos.length - 1]; if (u) L.push(Object.assign({ nome, preco: num(u[1], casas), v: (u[1] / x.anterior - 1) * 100, de, quando: S0 && !(extra && extra.prov) ? paradoB3(u, fecha) : '' }, extra)); };
        poe(d.ibov, 'Ibovespa', 0, S0 && S0.fecha); poe(d.dolar, 'Dólar', 4, 1020, { prov });
        return L;
    }
    function faixa() {
        const f = $('faixa'); if (!f) return;
        const it = daB3().map(x => [x.nome + (x.de ? ' ' + x.de : '') + (x.prov ? ' (provisório)' : ''), x.preco, x.v, x.quando]);
        foraDaFaixa().forEach(x => it.push([x.nome, x.preco, x.v, x.quando]));
        let hoje = 0, base = 0, ult = 0; if (DB.movs.length) { try { resumoPat('BR').linhas.forEach(l => { const c = DB.cot[l.a.id]; if (c && c.var != null && l.pr) { hoje += l.val * c.var / 100 / (1 + c.var / 100); base += l.val; const t = new Date(c.quando || 0).getTime(); if (t > ult) ult = t; } }); } catch (_) { } }
        const diaC = ult ? new Date(ult).toLocaleDateString('sv-SE', BRT) : '', carteira = 'Carteira Brasil' + (!diaC || diaC === PG.agora().iso ? ' hoje' : ` ${diaC.slice(8, 10)}/${diaC.slice(5, 7)}`);   // sem pregão hoje, a variação é a do último
        const h = it.map(([n, u, v, q]) => `<span${q && q !== 'fechou' ? ' class="velho"' : ''}><b>${esc(n)}</b>${u ? u + ' ' : ''}<span class="${cls(v)}">${pct(v)}</span>${q ? ` <small>${esc(q)}</small>` : ''}</span>`).join('') + (base ? `<span><b>${carteira}</b><span class="pv ${cls(hoje)}">${brl(hoje)}</span> <span class="${cls(hoje)}">${pct(hoje / (base - hoje) * 100)}</span></span>` : '');
        // troca só os números: a faixa continua andando de onde estava
        const dentro = f.firstElementChild; if (dentro) { if (f._h !== h) dentro.innerHTML = h + h; } else f.innerHTML = `<div class="faixa-in">${h}${h}</div>`; f._h = h;
        relogio();
    }
    function aplicar() {
        if (!PREFS.temaV2 && PREFS.tema !== undefined) { PREFS.temaV2 = 1; PREFS.temaAntes = PREFS.tema; PREFS.tema = 'claro'; salvarPrefs(); }   // 04/12/2026: visual profissional claro vira o padrão (volta em Configurações)
        if (!PREFS.temaV3) { PREFS.temaV3 = 1; PREFS.temaV2 = 1; if (PREFS.tema !== undefined) PREFS.temaAntesV3 = PREFS.tema; PREFS.tema = 'terminal'; salvarPrefs(); }   // (marca também a V2: em conta nova, sem ela, a chamada seguinte trocava o Terminal por "claro" e recarregava a página) 20/12/2026: visual Terminal vira o padrão
        const t = temaAtual(); document.documentElement.dataset.tema = t === 'terminal' ? 'ouro' : t; document.documentElement.dataset.visual = t === 'terminal' ? 'terminal' : ''; tabbarArea(); faixa();
        $('app').classList.toggle('recolhido', !!PREFS.recolhido); if ($('side').innerHTML) menu();
        $('app').classList.toggle('priv', !!PREFS.privacidade);
        $('privacy-btn').setAttribute('aria-pressed', PREFS.privacidade ? 'true' : 'false');
        guardarUi();
    }

    /* ---------- busca global ---------- */
    let selB = 0, resB = [];
    function abrirBusca() { $('search').hidden = false; $('search-q').value = ''; buscar(''); $('search-q').focus(); }
    const fecharBusca = () => { $('search').hidden = true; };
    const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    function buscar(q) {
        const n = norm(q.trim());
        const mods = Object.values(MOD).map(m => ({ t: m.nome, sub: m.ok ? m.grupo.nome : `${m.grupo.nome} · Fase ${m.fase}`, go: () => ir(m.id), k: norm(m.id + ' ' + m.nome + ' ' + m.grupo.nome + ' ' + (PLANO[m.id] || []).join(' ')) }));
        const ext = FERRAMENTAS.map(([t, u]) => ({ t, sub: 'site Lectnex ↗', go: () => window.open(u, '_blank', 'noopener'), k: norm(t) }));
        resB = (n ? [...mods, ...ext].filter(x => n.split(/\s+/).every(p => x.k.includes(p))) : mods.filter(x => MOD[Object.keys(MOD).find(k => MOD[k].nome === x.t)].ok).concat(ext.slice(0, 6))).slice(0, 14);
        const tk = q.trim().toUpperCase().replace(/\.SA$/, '');
        const fvOp = { t: `Adicionar ${tk} aos favoritos`, sub: favLista().some(x => x.cod === tk) ? 'já está na lista · abrir' : 'Favoritos', go: () => { favAdd(tk, ''); location.hash = '#/favoritos'; render(); } };
        // código da B3 (PETR4, HGLG11) vem primeiro; ticker curto dos EUA (AAPL) entra no fim, para não atrapalhar a busca por palavras
        if (/^[A-Z][A-Z0-9]{3}\d{1,2}B?$/.test(tk)) resB = [{ t: `Abrir ${tk}`, sub: 'Página da ação', go: () => { location.hash = '#/fundamentos?tk=' + tk; } }, fvOp, ...resB].slice(0, 14); else if (/^[A-Z]{2,5}$/.test(tk)) resB = [...resB.slice(0, 13), fvOp];
        selB = 0;
        $('search-res').innerHTML = resB.map((x, i) => `<li><button data-i="${i}" class="${i === 0 ? 'sel' : ''}"><span>${esc(x.t)}</span><span class="muted small">${esc(x.sub)}</span></button></li>`).join('') || '<li class="muted small" style="padding:8px">Nada encontrado.</li>';
        $('search-res').querySelectorAll('button').forEach(b => b.onclick = () => { fecharBusca(); resB[+b.dataset.i].go(); });
    }

    /* ---------- início ---------- */
    let ultimoUso = Date.now(), gPend = false;
    function mostrarApp() {
        $('gate').hidden = true; $('app').hidden = false;
        const mail = SESSAO.user.email || '';
        $('user-btn').textContent = mail.slice(0, 1).toUpperCase(); $('user-mail').textContent = mail;
        aplicar(); ligarUi();
    }
    async function iniciar() {
        inicio = true;
        try {
            mostrarApp();
            if (!casca) { render(); rede('conectando', 1200); }
            const [okPub] = await Promise.all([carregarPublicos(), lerPatrimonio()]);
            if (ehRede(DB.erro)) throw DB.erro;   // carteira que não chegou não é carteira vazia
            const okCot = await cotar();
            DADOS = true; ultOk = okPub && okCot ? Date.now() : 0; tentN = 0;
            rede(ultOk ? 'ok' : 'parcial'); if (!ultOk) agendarRenovar();
        } catch (e) { inicio = false; casca = casca || !$('app').hidden; throw e; }
        render();
        ligarDados();
    }
    /* Atualiza dados públicos e cotações. Enquanto não terminar, o aviso no topo diz de que horas são os números da tela. */
    let renovando = false, renT, renN = 0;
    const agendarRenovar = () => { clearTimeout(renT); renT = setTimeout(renovar, [15, 30, 60, 120][Math.min(renN++, 3)] * 1000); };
    // formulário com algo digitado não é refeito
    const rascunho = () => digitando() || [...document.querySelectorAll('#main input:not([type=checkbox]):not([type=radio]):not([type=search]), #main textarea')].some(x => x.value !== x.defaultValue);
    async function renovar() {
        if (renovando || !DADOS) return; renovando = true; clearTimeout(renT);
        let lento; const atrasado = REDE !== 'ok' || Date.now() - ultOk > 6 * 6e4;
        try {
            if (atrasado && ultOk) rede('atualizando');
            lento = setTimeout(() => { if (ultOk) rede('atualizando'); }, 45000);   // atualização normal que demora: avisa também
            const okPub = await carregarPublicos(), okCot = await cotar();
            if (!DADOS) return;
            if (okPub && okCot) { ultOk = Date.now(); renN = 0; rede('ok'); }
            else { rede(ultOk ? 'parado' : 'parcial'); agendarRenovar(); }
            if ((okPub && okCot || !ultOk) && (['visao', 'central', 'fontes'].includes(rota()) || (atrasado && !rascunho()))) await render();
        } finally { clearTimeout(lento); renovando = false; }
    }
    let uiLigada = false, dadosLigados = false;
    function ligarDados() {
        if (window.LXPRO_CHAT && !dadosLigados) window.LXPRO_CHAT(CTX);   // conversa flutuante com o Lectnex AI (Gemini)
        // pré-carrega em segundo plano o que as telas mais pesadas usam
        (window.requestIdleCallback || (f => setTimeout(f, 1500)))(() => { if (DB.movs.length) { serieCarteira().catch(() => { }); serieDiaria().catch(() => { }); } fetch('../data/fundamentos/resumo.json').then(r => r.ok ? r.json() : null).then(j => { if (j && !CTX.cache.fres) CTX.cache.fres = j; }).catch(() => { }); });
        // contador de alertas no sino (módulo de alertas, quando existir)
        const contarAlertas = () => EXT.alertas && EXT.alertas.contar ? EXT.alertas.contar(CTX).then(n => { const b = $('bell-n'); if (b) { b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; } }).catch(() => { }) : null;
        CTX.contarAlertas = contarAlertas; contarAlertas();
        CTX.dadosPregao = dadosPregao;
        if (dadosLigados) return; dadosLigados = true;
        setInterval(renovar, 5 * 6e4);
        // cotações de fora na faixa: a cada minuto refaz as horas ("há 25 min") e só pergunta à fonte no ritmo do mercado, com a faixa na tela
        const baterFora = () => { const X = window.LXPRO_MEXE; if (!X || document.hidden || !DADOS) return; faixa(); if (navigator.onLine !== false && (rota() === 'visao' || $('faixa').offsetHeight)) X.lerFora(CTX, X.ritmo() - 5e3); };
        document.addEventListener('lx-fora', () => { if (!DADOS) return; faixa(); const c = rota() === 'visao' && document.querySelector('#main .m-calor'); if (c) c.innerHTML = calorHTML(); });
        document.addEventListener('visibilitychange', baterFora); setInterval(baterFora, 6e4); baterFora();
        // app que volta do segundo plano (o celular pausa os relógios): atualiza na hora, sem passar número de antes por atual
        document.addEventListener('visibilitychange', () => { if (!document.hidden && DADOS && Date.now() - ultOk > 5 * 6e4) renovar(); });
        // ao vivo: no pregão, a carteira se atualiza sozinha de 2 em 2 min pelo servidor do Lectnex (só com a aba visível)
        setInterval(async () => {
            if (!pregaoAberto() || document.hidden || !DADOS || renovando) return;
            try { await diaVivo(); faixa(); } catch (_) { }
            if (['central', 'market'].includes(rota()) && !document.querySelector('input:focus, textarea:focus, select:focus, dialog[open]')) await render(undefined, true).catch(() => { });
            if (!DB.ativos.length) return;
            try { if (!await cotar()) { if (ultOk) rede('parado'); agendarRenovar(); return; } if (['visao', 'patrimonio', 'ativos', 'internacional'].includes(rota()) && !document.querySelector('input:focus, textarea:focus, select:focus')) render(); } catch (_) { }
        }, 2 * 6e4);
    }
    function ligarUi() {
        if (uiLigada) return; uiLigada = true;
        window.addEventListener('hashchange', () => render(true));
        $('tabbar').addEventListener('click', e => { const b = e.target.closest('[data-tb]'); if (!b) return; if (b.dataset.tb === 'mais') abrirMais($('mais').hidden); else { abrirMais(false); ir(b.dataset.tb); } });
        // Alt+1…9 abre os módulos favoritos na ordem do menu
        document.addEventListener('click', e => { const b = e.target.closest('[data-fav]'); if (b) favAlternar(MOD[rota()] || MOD.central); });
        // regra do limite de R$ 20 mil do IR: os botões ficam no aviso do IR do mês e em Configurações
        document.addEventListener('click', e => { const b = e.target.closest('button[data-irdt]'); if (!b) return; const v = b.dataset.irdt; if (v === 'sim' || v === 'nao') PREFS.irDtLimite = v; else delete PREFS.irDtLimite; salvarPrefs(); render(); });
        document.addEventListener('keydown', e => { if (!e.altKey || e.ctrlKey || e.metaKey || !/^Digit[1-9]$/.test(e.code)) return; const id = (PREFS.favMods || [])[+e.code.slice(5) - 1]; if (id) { e.preventDefault(); ir(id); } });
        // tooltip do menu estreito: recolhido, ou em tela de 1024 a 1279 px, onde ele é sempre estreito (posição fixa, para não ser cortado pela rolagem do menu)
        const estreito = () => innerWidth >= 1024 && (innerWidth <= 1279 || $('app').classList.contains('recolhido'));
        const cortado = t => { const s = t.querySelector('span'); return !!s && s.scrollWidth > s.clientWidth + 1; };   // nome que não coube no menu largo ("Consolidação do patrimônio")
        const tip = document.createElement('div'); tip.className = 'side-tip'; tip.hidden = true; document.body.appendChild(tip);
        $('side').addEventListener('mouseover', e => { const t = e.target.closest('[data-tip]'); if (!t || !(estreito() || cortado(t))) { tip.hidden = true; return; } const r = t.getBoundingClientRect(); tip.textContent = t.dataset.tip; tip.style.top = (r.top + r.height / 2) + 'px'; tip.style.left = (r.right + 10) + 'px'; tip.hidden = false; });
        $('side').addEventListener('mouseleave', () => { tip.hidden = true; });
        setInterval(relogio, 30000); relogio();
        document.addEventListener('keydown', e => { if (e.key === 'Escape') abrirMais(false); });
        document.addEventListener('click', e => {
            const gh = e.target.closest('[data-go-h]'); if (gh) { location.hash = gh.dataset.goH; return; }
            if (e.target.closest('#side-recolher')) { PREFS.recolhido = !PREFS.recolhido; aplicar(); salvarPrefs(); return; }
            if (e.target.closest('[data-fecha-mais]')) { abrirMais(false); return; }
            const go = e.target.closest('[data-go]'); if (go) { e.preventDefault(); $('user-menu').hidden = true; abrirMais(false); ir(go.dataset.go); return; }
            const c = e.target.closest('[data-cat]');
            if (c) {
                const g = GRUPOS.find(x => x.id === c.dataset.cat);
                if ($('app').classList.contains('recolhido') && innerWidth > 860) { ir(g.itens[0][0]); return; }  // recolhido: o ícone leva à página principal da categoria
                const A = new Set(PREFS.gruposAbertos || []); A.has(g.id) ? A.delete(g.id) : A.add(g.id); PREFS.gruposAbertos = [...A]; salvarPrefs(); menu(); return;
            }
            if (!e.target.closest('.user')) $('user-menu').hidden = true;
            if (e.target.id === 'search') fecharBusca();
        });
        $('menu-btn').onclick = () => { if (innerWidth <= 860) abrirMais($('mais').hidden); else { PREFS.recolhido = !PREFS.recolhido; aplicar(); salvarPrefs(); } };
        $('privacy-btn').onclick = () => { PREFS.privacidade = !PREFS.privacidade; if (!PREFS_OK) privCasca = PREFS.privacidade; aplicar(); salvarPrefs(); };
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
            if (gPend) { gPend = false; const alvo = { v: 'central', f: 'fontes', s: 'seguranca', c: 'config' }[e.key.toLowerCase()]; if (alvo) ir(alvo); return; }
            if (e.key === 'g') { gPend = true; setTimeout(() => gPend = false, 1200); }
            else if (e.key === '[') $('menu-btn').click();
            else if (e.key.toLowerCase() === 'p') $('privacy-btn').click();
        });
        ['pointerdown', 'scroll'].forEach(ev => document.addEventListener(ev, () => { ultimoUso = Date.now(); }, { passive: true }));
        setInterval(() => { if ((inicio || casca) && Date.now() - ultimoUso > INATIVIDADE_MIN * 6e4) { sair().then(() => telaLogin('Sessão encerrada por inatividade.')); ultimoUso = Date.now(); } }, 30000);
    }

    sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT' && (inicio || casca)) { inicio = false; casca = false; DADOS = false; esquecerUi(); telaLogin(); } });
    abrirCasca();
    verificar();
})();

/* Tabelas mais largas que a tela (celular): a primeira coluna fica parada enquanto os números rolam, e a borda direita esmaece
   enquanto houver coluna escondida. A regra é geral: vale para qualquer tabela do PRO que não caiba, sem mexer em cada tela. */
(function () {
    const rolador = t => { for (let a = t.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === 'auto' || o === 'scroll') return a; } return null; };
    const rgba = c => { const m = (c || '').match(/[\d.]+/g) || [0, 0, 0, 0]; return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1]; };
    // cor de fundo que o olho vê atrás de um elemento: sobe pelos pais somando as transparências até achar um fundo cheio
    function fundo(el) { const cam = []; for (let a = el; a; a = a.parentElement) { const c = rgba(getComputedStyle(a).backgroundColor); if (c[3] > 0) cam.push(c); if (c[3] >= .99) break; }
        let r = rgba(getComputedStyle(document.body).backgroundColor); if (cam.length && cam[cam.length - 1][3] >= .99) r = cam.pop();
        for (let i = cam.length - 1; i >= 0; i--) { const c = cam[i]; r = [0, 1, 2].map(k => c[k] * c[3] + r[k] * (1 - c[3])); }
        return `rgb(${r.slice(0, 3).map(Math.round).join(',')})`; }
    const medir = r => { r.classList.toggle('lx-mais', r.scrollWidth - r.clientWidth - r.scrollLeft > 4); r.classList.toggle('lx-rolou', r.scrollLeft > 2); };
    function varrer() {
        const m = document.getElementById('main'); if (!m) return; const estreita = window.innerWidth <= 860, vistos = new Set();
        m.querySelectorAll('table').forEach(t => { const r = estreita && t.offsetParent ? rolador(t) : null, larga = !!r && r.scrollWidth > r.clientWidth + 4;
            if (!larga) { t.classList.remove('lx-fixa'); return; }
            vistos.add(r); r.classList.add('lx-rola'); if (!r._lxRola) { r._lxRola = true; r.addEventListener('scroll', () => medir(r), { passive: true }); } medir(r);
            const c1 = t.rows[0] && t.rows[0].cells[0], c2 = t.tBodies[0] && t.tBodies[0].rows[0] && t.tBodies[0].rows[0].cells[0];
            if (!c1 || (!t.classList.contains('lx-fixa') && getComputedStyle(c1).position === 'sticky')) return;   // já tem coluna fixa própria
            if (!t.classList.contains('lx-fixa')) { t.style.setProperty('--lx-fixa-bgh', fundo(c1)); t.style.setProperty('--lx-fixa-bg', fundo(c2 || c1)); t.classList.add('lx-fixa'); } });
        m.querySelectorAll('.lx-rola').forEach(r => { if (!vistos.has(r)) r.classList.remove('lx-rola', 'lx-mais', 'lx-rolou'); });
    }
    let t0 = 0; const agendar = () => { clearTimeout(t0); t0 = setTimeout(varrer, 120); };
    const ligar = () => { new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true }); window.addEventListener('resize', agendar); agendar(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ligar); else ligar();
})();


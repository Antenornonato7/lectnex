/* Lectnex PRO · Painel LECTNEX 3.6 ao vivo e Diário automático.
   Nada é recalculado aqui: o próprio indicador (versão 3.6.2 no TradingView) manda o conteúdo do painel a cada candle de 9 min fechado
   (tabela pro_lectnex_estados) e as entradas (pro_sinais). Se a atualização parar durante o pregão, a tela avisa em vez de mostrar dado velho.
   Diário automático: cada entrada do LECTNEX vira um rascunho para confirmar com um toque (a operação fica ligada ao sinal por sinal_id). */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const COR_ESC = { pos: '#31D17C', neg: '#FF6B81', ouro: '#19D3C5', ouro2: '#FFB14A', azul: '#78A8FF', roxo: '#A99BFF', muted: '#95A9C6', line: '#19324D', txt: '#EAF2FF' };
    const COR_CLA = { pos: '#087A4C', neg: '#BE3451', ouro: '#087F79', ouro2: '#A65A0A', azul: '#245FC5', roxo: '#7255BD', muted: '#53657D', line: '#DCE4EE', txt: '#14243A' };
    const COR = {}; Object.keys(COR_ESC).forEach(k => Object.defineProperty(COR, k, { get: () => (document.documentElement.dataset.tema === 'claro' ? COR_CLA : COR_ESC)[k] }));
    const ENTRADAS = ['entrada_smc', 'entrada_ancora_4h'];
    const brtParts = d => { const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d), g = t => f.find(x => x.type === t).value; return { data: `${g('year')}-${g('month')}-${g('day')}`, hm: `${g('hour')}:${g('minute')}`, wd: g('weekday') }; };
    const hora = s => s ? brtParts(new Date(s)).hm : '—';
    // futuros: das 9h (13h na Quarta-feira de Cinzas) às 18h35, só nos dias de pregão da B3
    const PG = window.LXPregao, pregaoAgora = () => { const { iso, min } = PG.agora(), s = PG.sessao(iso); return !!s && min >= s.abreFut && min <= 1115; };
    const n0 = (ctx, v) => v == null || !isFinite(v) ? '—' : ctx.num(v, 0);
    const extra = (x, k) => x && x.bruto ? x.bruto[k] : undefined;

    async function dados(ctx) {
        const desde = new Date(Date.now() - 12 * 864e5).toISOString();
        const [e, s] = await Promise.all([
            ctx.sb.from('pro_lectnex_estados').select('barra_em,recebido_em,dados').order('barra_em', { ascending: false }).limit(130),
            ctx.sb.from('pro_sinais').select('*').in('tipo', ENTRADAS).gte('recebido_em', desde).order('recebido_em', { ascending: false }).limit(60)]);
        if (e.error) throw new Error(e.error.message);
        const T = window.LXPRO_TRADER, L = T ? await T.trades(ctx) : [];
        return { est: e.data || [], ent: (s.data || []), L };
    }
    // entradas ainda não confirmadas no diário nem descartadas
    function pendentes(ctx, ent, L) {
        const usados = new Set(L.map(t => t.sinal_id).filter(Boolean)), ign = new Set(ctx.PREFS.sinaisIgnorados || []);
        return ent.filter(x => !usados.has(x.id) && !ign.has(x.id));
    }
    function linhaPend(ctx, x) {
        const g = extra(x, 'grau'), st = extra(x, 'setup');
        return `<tr><td class="num lp-q">${ctx.dBR(brtParts(new Date(x.recebido_em)).data).slice(0, 5)} ${hora(x.barra_em)}</td><td class="lp-s"><b class="gold">${ctx.esc(g === '4H' ? 'Âncora 4H' : g || '')}</b> <span class="small muted">${ctx.esc(st || '')}</span></td>
            <td class="lp-d"><span class="d-dir ${x.direcao}">${ctx.esc(x.direcao)}</span></td><td class="r num lp-n" data-l="Entrada">${n0(ctx, x.preco)}</td><td class="r num lp-n" data-l="Stop">${n0(ctx, x.stop)}</td><td class="r num lp-n" data-l="Alvo">${n0(ctx, x.alvo)}</td>
            <td class="r lp-a" style="white-space:nowrap"><button type="button" class="btn btn-gold" style="min-height:34px;padding:0 12px" data-lx-operei="${x.id}">Operei</button> <button type="button" class="btn btn-ghost" style="min-height:34px;padding:0 10px" data-lx-ignorar="${x.id}">Não operei</button></td></tr>`;
    }
    const tabelaPend = (ctx, P) => `<table class="lx-pend"><thead><tr><th>Quando</th><th>Sinal</th><th>Direção</th><th class="r">Entrada</th><th class="r">Stop</th><th class="r">Alvo</th><th></th></tr></thead><tbody>${P.slice(0, 8).map(x => linhaPend(ctx, x)).join('')}</tbody></table>`;
    function ligarPendentes(ctx, ent) {
        document.querySelectorAll('[data-lx-operei]').forEach(b => b.onclick = () => {
            const x = (ent || ctx.cache.lxEnt || []).find(y => y.id === b.dataset.lxOperei); if (!x) return;
            const g = extra(x, 'grau'), st = extra(x, 'setup'), p = brtParts(new Date(x.barra_em || x.recebido_em));
            const ult = (ctx.cache.lxEst || [])[0], ctr = ult && ult.dados && ult.dados.contratos;
            ctx.cache.prefillSinal = { id: x.id, data: p.data, hora: p.hm, direcao: x.direcao, entrada: x.preco, stop: x.stop, alvo: x.alvo, contratos: ctr || null, estrategia: `LECTNEX ${g === '4H' ? 'Âncora 4H' : (g || '') + (st ? ' ' + st.toLowerCase() : '')}`.trim().slice(0, 60) };
            if (location.hash === '#/diario') ctx.render(); else location.hash = '#/diario';
        });
        document.querySelectorAll('[data-lx-ignorar]').forEach(b => b.onclick = () => { const L = new Set(ctx.PREFS.sinaisIgnorados || []); L.add(b.dataset.lxIgnorar); ctx.PREFS.sinaisIgnorados = [...L].slice(-300); ctx.salvarPrefs(); ctx.render(); });
    }
    // gráfico dos níveis: fechamento a cada candle (enviado pelo indicador) e linhas da Âncora, 4H, PDH/PDL e operação
    function grafico(el, est, ctx) {
        if (!el) return;
        const W = Math.max(280, el.clientWidth), H = innerWidth > 860 ? 300 : 240, L = 8, R = innerWidth > 860 ? 128 : 112, T = 12, B = 22;
        if (est.length < 2) { el.innerHTML = '<div class="empty">O gráfico aparece a partir do segundo candle recebido no pregão.</div>'; return; }
        const u = est[est.length - 1].dados, pts = est.map(e => e.dados.preco).filter(v => v != null);
        const niveis = [['Âncora máx.', u.anc_max, COR.ouro, 0], ['Âncora 50%', u.anc_meio, COR.ouro, 1], ['Âncora mín.', u.anc_min, COR.ouro, 0], ['Proj. +100%', u.proj_cima, COR.pos, 1], ['Proj. −100%', u.proj_baixo, COR.neg, 1],
            ['4H máx.', u.max4h, COR.azul, 2], ['4H mín.', u.min4h, COR.roxo, 2], ['PDH', u.pdh, COR.muted, 1], ['PDL', u.pdl, COR.muted, 1]];
        if (u.lado) niveis.push(['Entrada', u.entrada, '#FFD54F', 0], ['Stop', u.stop, COR.neg, 0], ['Alvo', u.alvo, COR.pos, 0]);
        const lo0 = Math.min(...pts), hi0 = Math.max(...pts), pad = Math.max((hi0 - lo0) * 0.25, 60);
        const visiveis = niveis.filter(n => n[1] != null && n[1] >= lo0 - pad * 2 && n[1] <= hi0 + pad * 2);
        const lo = Math.min(lo0, ...visiveis.map(n => n[1])) - pad * .3, hi = Math.max(hi0, ...visiveis.map(n => n[1])) + pad * .3;
        const X = i => L + i / (est.length - 1) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
        let s = `<svg width="${W}" height="${H}" style="width:${W}px;height:${H}px" viewBox="0 0 ${W} ${H}" role="img" aria-label="Fechamentos do pregão e níveis do LECTNEX">`;
        const usados = [];
        visiveis.forEach(([nome, v, cor, tr]) => { const y = Y(v); let ly = y; while (usados.some(z => Math.abs(z - ly) < 12)) ly += 12; usados.push(ly);
            s += `<line x1="${L}" x2="${W - R}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${cor}" stroke-opacity="${tr === 1 ? .55 : .9}" stroke-dasharray="${tr === 1 ? '4 4' : tr === 2 ? '1 4' : '0'}" stroke-width="${tr === 0 ? 1.4 : 1}"/>
                <text x="${W - R + 6}" y="${(ly + 4).toFixed(1)}" fill="${cor}" stroke="none" font-size="10.5" font-family="Inter, sans-serif">${nome} ${ctx.num(v, 0)}</text>`; });
        const d = est.map((e, i) => e.dados.preco == null ? '' : `${i && est[i - 1].dados.preco != null ? 'L' : 'M'}${X(i).toFixed(1)},${Y(e.dados.preco).toFixed(1)}`).join('');
        s += `<path d="${d}" fill="none" stroke="${document.documentElement.dataset.tema === 'claro' ? '#101828' : '#F1F5F9'}" stroke-width="1.8" stroke-linejoin="round"/>`;
        est.forEach((e, i) => { if (i && e.dados.lado && !est[i - 1].dados.lado) { const c = e.dados.lado > 0 ? COR.pos : COR.neg, x = X(i), y = Y(e.dados.preco || e.dados.entrada); s += `<path d="M${x - 6},${y + (e.dados.lado > 0 ? 14 : -14)} L${x + 6},${y + (e.dados.lado > 0 ? 14 : -14)} L${x},${y + (e.dados.lado > 0 ? 4 : -4)} Z" fill="${c}" stroke="none"/>`; } });
        const ul = est[est.length - 1]; s += `<circle cx="${X(est.length - 1).toFixed(1)}" cy="${Y(ul.dados.preco).toFixed(1)}" r="4" fill="${document.documentElement.dataset.tema === 'claro' ? '#101828' : '#F1F5F9'}" stroke="none"/>`;
        [0, Math.floor(est.length / 2), est.length - 1].forEach((i, k) => { s += `<text x="${X(i).toFixed(1)}" y="${H - 6}" fill="#9CA3AF" stroke="none" font-size="11" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}" font-family="Inter, sans-serif">${hora(est[i].barra_em)}</text>`; });
        el.innerHTML = s + '</svg>';
    }
    function saudeOperacoes(ctx, L, ent) {
        const porId = new Map(ent.map(x => [x.id, x])), lig = L.filter(t => t.sinal_id);
        if (!lig.length) return '<div class="empty">Quando você confirmar operações vindas do LECTNEX (botão "Operei"), a saúde de cada grau aparece aqui com o seu resultado real.</div>';
        const grupos = {}; lig.forEach(t => { const s = porId.get(t.sinal_id), g = s ? (extra(s, 'grau') === '4H' ? 'Âncora 4H' : extra(s, 'grau') || 'outro') : (/(A\+\+|A\+|Âncora 4H)/.exec(t.estrategia || '') || ['', 'outro'])[1]; (grupos[g] = grupos[g] || []).push(t); });
        return `<table><thead><tr><th>Grau</th><th class="r">Operações</th><th class="r">Resultado</th><th class="r">Em R</th><th class="r">Profit factor</th><th class="r">Acerto</th><th>Fase</th></tr></thead><tbody>${Object.entries(grupos).map(([g, A]) => {
            const liq = A.reduce((a, t) => a + t.liq, 0), comR = A.filter(t => t.R != null), somaR = comR.reduce((a, t) => a + t.R, 0), gan = A.filter(t => t.liq > 0).reduce((a, t) => a + t.liq, 0), per = -A.filter(t => t.liq < 0).reduce((a, t) => a + t.liq, 0), pf = per > 0 ? gan / per : null;
            const fase = A.length < 10 ? '<span class="muted">pouca amostra</span>' : (liq < 0 || (pf != null && pf < 1)) ? '<span class="neg">fase ruim: reduza a mão</span>' : '<span class="pos">fase normal</span>';
            return `<tr><td><b>${ctx.esc(g)}</b></td><td class="r num">${A.length}</td><td class="r num pv ${ctx.cls(liq)}">${ctx.brl(liq)}</td><td class="r num ${ctx.cls(somaR)}">${comR.length ? ctx.num(somaR, 1) + 'R' : '—'}</td><td class="r num">${pf == null ? '—' : ctx.num(pf, 2)}</td><td class="r num">${ctx.num(A.filter(t => t.liq > 0).length / A.length * 100, 0)}%</td><td class="small">${fase}</td></tr>`; }).join('')}</tbody></table>
            <p class="small muted" style="margin:8px 0 0">Suas operações reais ligadas aos sinais (líquidas de custos). O monitor de saúde do indicador, no painel acima, mede os sinais teóricos; aqui é a sua execução.</p>`;
    }

    MODS.push({
        id: 'lectnex',
        async html(ctx) {
            const { est, ent, L } = await dados(ctx);
            ctx.cache.lxEst = est; ctx.cache.lxEnt = ent;
            const u = est[0], D = u ? u.dados : null, idade = u ? (Date.now() - new Date(u.recebido_em)) / 6e4 : null, aberto = pregaoAgora();
            const ultDia = u ? brtParts(new Date(u.barra_em)).data : null, hoje = brtParts(new Date()).data;
            const sessao = u ? est.filter(e => brtParts(new Date(e.barra_em)).data === ultDia).reverse() : [];
            let aviso;
            if (!u) aviso = '<div class="note">Nenhum estado recebido ainda. Use a versão <b>3.6.2</b> do LECTNEX no TradingView com o alerta "Qualquer chamada de função alert()" ligado ao webhook: o painel passa a atualizar a cada candle de 9 min.</div>';
            else if (aberto && ultDia === hoje && idade > 20) aviso = `<div class="alert"><b>Sem atualização há ${Math.round(idade)} min.</b> O pregão está aberto e o painel deveria chegar a cada 9 min: confira se o alerta do LECTNEX está ativo no TradingView. Os números abaixo são do candle das ${hora(u.barra_em)}.</div>`;
            else if (aberto && ultDia !== hoje) aviso = `<div class="alert"><b>Nenhum candle de hoje recebido ainda.</b> Último estado: ${ctx.dBR(ultDia)} ${hora(u.barra_em)}. Se o pregão já passou das ${PG.hora(PG.sessao(hoje).abreFut + 15)}, confira o alerta no TradingView.</div>`;
            else if (!aberto) aviso = `<div class="note">${PG.estado().motivo ? `Sem pregão hoje (${PG.estado().motivo}).` : 'Pregão fechado.'} Último estado: ${ctx.dBR(ultDia)}, candle das ${hora(u.barra_em)}.</div>`;
            else aviso = `<div class="note" style="border-left-color:var(--pos)">Ao vivo: candle das ${hora(u.barra_em)} (recebido há ${Math.max(0, Math.round(idade))} min). Próxima atualização no fechamento do próximo candle de 9 min.</div>`;
            const status = !D ? 'SEM DADOS' : D.lado === 1 ? 'COMPRA' : D.lado === -1 ? 'VENDA' : 'SEM SINAL', cs = !D ? COR.muted : D.lado === 1 ? COR.pos : D.lado === -1 ? COR.neg : COR.ouro2;
            const P = pendentes(ctx, ent, L);
            const linha = (k, v, cor) => `<div class="lx-l"><span>${k}</span><b ${cor ? `style="color:${cor}"` : ''}>${v}</b></div>`;
            const painel = D ? [
                linha('Grau | Setup', D.lado ? `${ctx.esc(D.grau || '')} | ${ctx.esc(D.setup || '')}` : '--'),
                linha('Entrada / Stop', D.lado ? `${n0(ctx, D.entrada)} / ${n0(ctx, D.stop)}` : '--'),
                linha('Alvo', D.lado ? n0(ctx, D.alvo) : '--', COR.pos),
                linha('Contratos | Risco R$', D.lado ? `${ctx.esc(D.contratos)} | <span class="pv">${ctx.num(D.risco_rs, 2)}</span>` : '--', COR.ouro2),
                linha('Sinais / Stops hoje', `${ctx.esc(D.sinais_dia)} / ${ctx.esc(D.stops_dia)}`),
                linha('Resultado do dia', `${D.dia_r > 0 ? '+' : ''}${ctx.num(D.dia_r, 2)}R${D.dia_encerrado ? ' · 🛑 DIA ENCERRADO' : ''}`, D.dia_encerrado ? COR.neg : D.dia_r > 0 ? COR.pos : ''),
                linha('Âncora máx / mín', D.anc_max != null ? `${n0(ctx, D.anc_max)} / ${n0(ctx, D.anc_min)}` : '--', COR.ouro),
                linha('Âncora 50%', n0(ctx, D.anc_meio), COR.ouro),
                linha('4H máx / mín', D.max4h != null ? `${n0(ctx, D.max4h)} / ${n0(ctx, D.min4h)}` : '--', COR.azul),
                linha('Ontem máx / mín', D.pdh != null ? `${n0(ctx, D.pdh)} / ${n0(ctx, D.pdl)}` : '--'),
                linha('Viés diário', D.vies === 'alta' ? 'ALTA (só compra)' : D.vies === 'baixa' ? 'BAIXA (só venda)' : 'NEUTRO', D.vies === 'alta' ? COR.pos : D.vies === 'baixa' ? COR.neg : COR.muted),
                linha(`Saúde (últ. ${ctx.esc(D.saude_n)})`, D.saude_n ? `${D.saude_r >= 0 ? '+' : ''}${ctx.num(D.saude_r, 1)}R | PF ${D.saude_pf == null ? '--' : ctx.num(D.saude_pf, 2)} | ${ctx.num(D.saude_acerto, 0)}%` : '--', D.saude_r >= 0 ? COR.pos : COR.neg),
                linha('Status do setup', D.saude_status === 'fase ruim' ? '⚠️ Fase ruim: reduza a mão' : D.saude_status === 'fase normal' ? '✅ Fase normal' : 'Pouca amostra', D.saude_status === 'fase ruim' ? COR.neg : D.saude_status === 'fase normal' ? COR.pos : COR.muted),
                linha('Gráfico', `${ctx.esc(D.ticker || '')} | ${D.grafico_9m ? '9m OK' : 'use 9m'}`, D.grafico_9m ? COR.pos : '#FFD54F')].join('') : '<div class="empty">Sem dados do indicador.</div>';
            return `<div class="page-h"><h1>Trading<span class="dot">·</span><em>Painel LECTNEX</em></h1></div>
            <div style="margin-bottom:14px">${aviso}</div>
            <div class="grid lx-g" style="margin-bottom:14px">
                <section class="panel lx-painel"><div class="d-tit"><div><h2>LECTNEX PRO 3.6</h2><p>${D ? `candle das ${hora(u.barra_em)} · ${ctx.dBR(ultDia)}` : 'aguardando o indicador'}</p></div></div>
                    <div class="d-selo" style="--c:${cs}">${status}</div><div class="lx-lin">${painel}</div></section>
                <section class="panel lx-graf"><div class="d-tit"><div><h2>Pregão e níveis</h2><p>fechamento de cada candle de 9 min, enviado pelo indicador · ${sessao.length} candle(s)</p></div></div><div id="lx-graf" style="position:relative"></div>
                    <p class="d-nota">Linhas: Âncora (máx., 50%, mín.) e projeções de 100%, máx./mín. do 4H anterior, máxima e mínima de ontem e, com operação aberta, entrada, stop e alvo. Os candles do WIN não aparecem porque a fonte de barras da B3 é paga.</p></section>
            </div>
            <section class="panel" style="margin-bottom:14px;overflow-x:auto"><h2>Entradas para confirmar no diário <span class="src">DIÁRIO AUTOMÁTICO</span></h2>
                ${P.length ? tabelaPend(ctx, P) + '<p class="small muted" style="margin:8px 0 0">"Operei" abre o diário já preenchido com entrada, stop, alvo e estratégia; você ajusta o preço real e informa a saída. "Não operei" só tira da lista.</p>' : '<div class="empty">Nenhuma entrada pendente. As entradas do LECTNEX (SMC A+/A++ e Âncora 4H) aparecem aqui assim que chegam.</div>'}</section>
            <section class="panel" style="overflow-x:auto"><h2>Saúde das suas operações por grau</h2>${saudeOperacoes(ctx, L, ent)}</section>`;
        },
        ligar(ctx) {
            const est = ctx.cache.lxEst || [], u = est[0];
            const ultDia = u ? brtParts(new Date(u.barra_em)).data : null, sessao = est.filter(e => brtParts(new Date(e.barra_em)).data === ultDia).reverse();
            const desenhar = () => grafico(ctx.$('lx-graf'), sessao, ctx); desenhar();
            ligarPendentes(ctx);
            window.removeEventListener('resize', ctx.cache.lxRz || (() => { })); ctx.cache.lxRz = () => { clearTimeout(ctx.cache.lxRzT); ctx.cache.lxRzT = setTimeout(() => { if (ctx.$('lx-graf')) desenhar(); }, 200); }; window.addEventListener('resize', ctx.cache.lxRz);
            // atualização sozinha durante o pregão (a cada 60 s, só nesta tela)
            clearInterval(ctx.cache.lxTimer); ctx.cache.lxTimer = setInterval(() => { if (location.hash !== '#/lectnex') { clearInterval(ctx.cache.lxTimer); return; } if (pregaoAgora() && !document.hidden) ctx.render(); }, 60000);
        }
    });

    // usado pelo Diário (pendentes no topo) e pelo Trading Desk (faixa do LECTNEX)
    window.LXPRO_LECTNEX = {
        async pendentesHTML(ctx) {
            const { est, ent, L } = await dados(ctx); ctx.cache.lxEst = est; ctx.cache.lxEnt = ent;
            const P = pendentes(ctx, ent, L); if (!P.length) return '';
            return `<section class="panel" style="margin-bottom:14px;overflow-x:auto;border-color:rgba(212,175,55,.55)"><h2>Entradas do LECTNEX para confirmar <span class="src">${P.length} PENDENTE(S)</span></h2>${tabelaPend(ctx, P)}</section>`;
        },
        ligarPendentes(ctx) { ligarPendentes(ctx); },
        async faixa(ctx) {
            const { data } = await ctx.sb.from('pro_lectnex_estados').select('barra_em,recebido_em,dados').order('barra_em', { ascending: false }).limit(1);
            const u = data && data[0]; if (!u) return '';
            const D = u.dados, idade = (Date.now() - new Date(u.recebido_em)) / 6e4, velho = pregaoAgora() && idade > 20;
            const st = D.lado === 1 ? 'COMPRA' : D.lado === -1 ? 'VENDA' : 'SEM SINAL', cor = D.lado === 1 ? COR.pos : D.lado === -1 ? COR.neg : COR.ouro2;
            return `<a href="#/lectnex" class="lx-faixa o-lectnex"><span class="lx-fx-t">LECTNEX 3.6</span><b style="color:${cor}">${st}</b>${D.lado ? `<span>${ctx.esc(D.grau || '')} · entrada ${n0(ctx, D.entrada)} · stop ${n0(ctx, D.stop)} · alvo ${n0(ctx, D.alvo)}</span>` : ''}<span>dia ${D.dia_r > 0 ? '+' : ''}${ctx.num(D.dia_r, 2)}R${D.dia_encerrado ? ' · 🛑 encerrado' : ''}</span><span class="${velho ? 'neg' : 'muted'}">${velho ? `⚠ sem atualização há ${Math.round(idade)} min` : `candle das ${hora(u.barra_em)}`}</span><em>abrir painel ›</em></a>`;
        }
    };
})();

/* Lectnex PRO · Sistema: Backups (exportar e restaurar tudo) e Central de alertas (calculada no próprio terminal).
   Nada sai do navegador sem você clicar: o backup é um arquivo baixado no seu aparelho. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const TABELAS = [['pro_carteiras', 'Carteiras'], ['pro_ativos', 'Ativos'], ['pro_movimentacoes', 'Movimentações'], ['pro_trades', 'Diário operacional']];

    async function lerTudo(ctx, t) {
        const out = []; for (let i = 0; ; i += 1000) {
            const { data, error } = await ctx.sb.from(t).select('*').range(i, i + 999);
            if (error) throw new Error(`${t}: ${error.message}`); out.push(...(data || [])); if (!data || data.length < 1000) break;
        } return out;
    }
    function baixar(nome, conteudo, tipo) {
        const url = URL.createObjectURL(new Blob([conteudo], { type: tipo })), a = document.createElement('a');
        a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    }
    const csv = (cab, linhas) => '﻿' + [cab, ...linhas].map(l => l.map(v => { const s = v == null ? '' : String(v); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(';')).join('\n');

    /* ---------- Backups ---------- */
    MODS.push({
        id: 'backups',
        html(ctx) {
            const ult = ctx.PREFS.ultimoBackup;
            return `<div class="page-h"><h1>Sistema<span class="dot">·</span><em>Backups</em></h1></div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Exportar <span class="src">${ult ? 'ÚLTIMO: ' + ctx.dBR(ult) : 'NUNCA EXPORTADO'}</span></h2>
                <p>Baixa um arquivo com <b>tudo</b>: carteiras, ativos, movimentações, diário operacional e preferências (favoritos, regras de risco, alertas). Guarde em lugar seguro: o arquivo tem os seus valores.</p>
                <button class="btn btn-gold" id="bk-json" type="button">Baixar backup completo (.json)</button>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn btn-ghost" id="bk-csv-mov" type="button">Movimentações (.csv)</button><button class="btn btn-ghost" id="bk-csv-tr" type="button">Diário (.csv)</button></div>
                <div id="bk-msg" style="margin-top:10px"></div>
                <p class="small muted" style="margin:10px 0 0">O CSV abre no Excel e no Google Planilhas (separador ponto e vírgula). O banco já guarda o histórico de alterações; este arquivo é a sua cópia fora dele.</p></div>
            <div class="panel"><h2>Restaurar</h2>
                <p>Escolha um backup .json do Lectnex PRO. Primeiro aparece uma prévia; nada é gravado antes de você confirmar. A restauração <b>só adiciona o que falta</b> (o que já existe com o mesmo identificador fica como está).</p>
                <input id="bk-file" type="file" accept="application/json,.json" style="margin-top:6px">
                <div id="bk-prev" style="margin-top:10px"></div></div>
            </div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, msg = h => { $('bk-msg').innerHTML = h; };
            const hoje = ctx.hoje();
            $('bk-json').onclick = async () => {
                try {
                    msg('<p class="muted small">Lendo o banco…</p>');
                    const tabelas = {}; for (const [t] of TABELAS) tabelas[t] = await lerTudo(ctx, t);
                    const prefs = Object.assign({}, ctx.PREFS); delete prefs.ultimoBackup;
                    baixar(`lectnex-pro-backup-${hoje}.json`, JSON.stringify({ app: 'Lectnex PRO', formato: 1, gerado_em: new Date().toISOString(), tabelas, prefs }, null, 1), 'application/json');
                    ctx.PREFS.ultimoBackup = hoje; ctx.salvarPrefs(); if (ctx.contarAlertas) ctx.contarAlertas();
                    msg(`<div class="note">Backup baixado: ${TABELAS.map(([t, n]) => `${tabelas[t].length} ${n.toLowerCase()}`).join(' · ')}.</div>`);
                } catch (e) { msg(`<div class="alert">${ctx.esc(e.message)}</div>`); }
            };
            $('bk-csv-mov').onclick = async () => {
                const [m, a, c] = await Promise.all([lerTudo(ctx, 'pro_movimentacoes'), lerTudo(ctx, 'pro_ativos'), lerTudo(ctx, 'pro_carteiras')]);
                const A = Object.fromEntries(a.map(x => [x.id, x])), C = Object.fromEntries(c.map(x => [x.id, x]));
                baixar(`lectnex-movimentacoes-${hoje}.csv`, csv(['data', 'carteira', 'ativo', 'classe', 'tipo', 'quantidade', 'preco', 'valor', 'taxas', 'fator', 'observacao'],
                    m.sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, (C[x.carteira_id] || {}).nome, (A[x.ativo_id] || {}).codigo, (A[x.ativo_id] || {}).classe, x.tipo, x.quantidade, x.preco, x.valor, x.taxas, x.fator, x.observacao])), 'text/csv');
            };
            $('bk-csv-tr').onclick = async () => {
                const t = await lerTudo(ctx, 'pro_trades');
                baixar(`lectnex-diario-${hoje}.csv`, csv(['data', 'hora_entrada', 'hora_saida', 'ativo', 'direcao', 'contratos', 'entrada', 'saida', 'stop', 'alvo', 'multiplicador', 'custos', 'estrategia', 'regras_ok', 'nota'],
                    t.sort((x, y) => x.data.localeCompare(y.data)).map(x => [x.data, x.hora_entrada, x.hora_saida, x.ativo, x.direcao, x.contratos, x.entrada, x.saida, x.stop, x.alvo, x.multiplicador, x.custos, x.estrategia, x.regras_ok, x.nota])), 'text/csv');
            };
            $('bk-file').onchange = async e => {
                const f = e.target.files[0], box = $('bk-prev'); if (!f) return;
                let j; try { j = JSON.parse(await f.text()); } catch (_) { box.innerHTML = '<div class="alert">Arquivo inválido (não é JSON).</div>'; return; }
                if (!j || j.app !== 'Lectnex PRO' || !j.tabelas) { box.innerHTML = '<div class="alert">Este arquivo não é um backup do Lectnex PRO.</div>'; return; }
                const exist = {}; for (const [t] of TABELAS) exist[t] = new Set((await lerTudo(ctx, t)).map(x => x.id));
                const novos = Object.fromEntries(TABELAS.map(([t]) => [t, (j.tabelas[t] || []).filter(x => x && x.id && !exist[t].has(x.id))]));
                const total = Object.values(novos).reduce((a, l) => a + l.length, 0);
                box.innerHTML = `<table><thead><tr><th>Tabela</th><th class="r">No arquivo</th><th class="r">Faltam no banco</th></tr></thead><tbody>${TABELAS.map(([t, n]) => `<tr><td>${n}</td><td class="r num">${(j.tabelas[t] || []).length}</td><td class="r num">${novos[t].length}</td></tr>`).join('')}</tbody></table>
                    <p class="small muted">Backup de ${ctx.esc(String(j.gerado_em || '').slice(0, 10).split('-').reverse().join('/'))}.</p>
                    ${j.prefs ? '<label style="display:flex;gap:8px;align-items:center;margin:6px 0"><input type="checkbox" id="bk-prefs" style="width:auto"> Também substituir as preferências (favoritos, regras de risco, alertas)</label>' : ''}
                    <button class="btn btn-gold" id="bk-go" type="button" ${total || j.prefs ? '' : 'disabled'}>${total ? `Restaurar ${total} registro(s)` : 'Nada a restaurar'}</button><div id="bk-res" style="margin-top:8px"></div>`;
                const go = $('bk-go'); if (!go) return;
                go.onclick = async () => {
                    go.disabled = true; const res = $('bk-res'), falhas = [];
                    for (const [t, n] of TABELAS) {
                        const linhas = novos[t].map(x => { const y = Object.assign({}, x); delete y.user_id; delete y.assinatura; return y; });
                        for (let i = 0; i < linhas.length; i += 300) {
                            const parte = linhas.slice(i, i + 300);
                            const { error } = await ctx.sb.from(t).upsert(parte, { onConflict: 'id', ignoreDuplicates: true });
                            if (error) for (const l of parte) { const r = await ctx.sb.from(t).insert(l); if (r.error && !/duplicate|assinatura/i.test(r.error.message)) falhas.push(`${n}: ${r.error.message}`); }
                        }
                    }
                    if ($('bk-prefs') && $('bk-prefs').checked && j.prefs) { const ult = ctx.PREFS.ultimoBackup; Object.keys(ctx.PREFS).forEach(k => delete ctx.PREFS[k]); Object.assign(ctx.PREFS, j.prefs, { ultimoBackup: ult }); ctx.salvarPrefs(); }
                    ctx.cache.trades = null; await ctx.recarregarPatrimonio();
                    res.innerHTML = falhas.length ? `<div class="alert">Restaurado com ${falhas.length} falha(s): ${ctx.esc(falhas.slice(0, 3).join(' · '))}</div>` : '<div class="note">Restauração concluída.</div>';
                };
            };
        }
    });

    /* ---------- Central de alertas ---------- */
    const semanaDe = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return x.toISOString().slice(0, 10); };
    const diasAte = (d, hoje) => Math.round((new Date(d + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5);
    async function levantar(ctx, comPreco) {
        const A = [], hoje = ctx.hoje(), DB = ctx.DB, P = ctx.PREFS, r = P.risco || {};
        const add = (nivel, chave, titulo, texto, ir) => A.push({ nivel, chave, titulo, texto, ir });
        // risco do dia e da semana (diário)
        if (r.dia || r.semana || r.maxOps) {
            const sem = semanaDe(hoje), { data } = await ctx.sb.from('pro_trades').select('data,entrada,saida,multiplicador,contratos,custos,direcao').gte('data', sem).lte('data', hoje);
            const liq = t => (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos - (Number(t.custos) || 0);
            const L = data || [], dH = L.filter(t => t.data === hoje), rH = dH.reduce((a, t) => a + liq(t), 0), rS = L.reduce((a, t) => a + liq(t), 0);
            if (r.dia && rH <= -Math.abs(r.dia)) add('alto', 'risco-dia-' + hoje, 'Limite de perda do dia atingido', `Resultado de hoje ${ctx.brl(rH)}; limite ${ctx.brl(-Math.abs(r.dia))}. Sua regra diz para parar.`, '#/risco');
            else if (r.dia && rH <= -Math.abs(r.dia) * 0.7) add('medio', 'risco-dia70-' + hoje, 'Perto do limite do dia', `Resultado de hoje ${ctx.brl(rH)} (70% do limite).`, '#/risco');
            if (r.semana && rS <= -Math.abs(r.semana)) add('alto', 'risco-sem-' + sem, 'Limite de perda da semana atingido', `Semana em ${ctx.brl(rS)}; limite ${ctx.brl(-Math.abs(r.semana))}.`, '#/risco');
            if (r.maxOps && dH.length >= r.maxOps) add('medio', 'risco-ops-' + hoje, `Máximo de ${r.maxOps} operações no dia`, `${dH.length} operações lançadas hoje.`, '#/risco');
        }
        // renda fixa: vencimentos
        DB.ativos.filter(a => a.rf_vencimento && (DB.pos.get(a.id) || {}).qtd > 0).forEach(a => {
            const d = diasAte(a.rf_vencimento, hoje);
            if (d < 0) add('alto', 'rf-venceu-' + a.id, `${a.codigo} venceu`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}. Lance o resgate em Movimentações.`, '#/renda-fixa');
            else if (d <= 30) add('medio', 'rf-30-' + a.id, `${a.codigo} vence em ${d} dia(s)`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}.`, '#/renda-fixa');
            else if (d <= 90) add('info', 'rf-90-' + a.id, `${a.codigo} vence em ${d} dias`, `Vencimento em ${ctx.dBR(a.rf_vencimento)}.`, '#/renda-fixa');
            if (a.rf_carencia && diasAte(a.rf_carencia, hoje) >= 0 && diasAte(a.rf_carencia, hoje) <= 15) add('info', 'rf-car-' + a.id, `Carência de ${a.codigo} termina em ${diasAte(a.rf_carencia, hoje)} dia(s)`, `Fim da carência: ${ctx.dBR(a.rf_carencia)}.`, '#/renda-fixa');
        });
        // proventos de FII já pagos e não lançados
        const sg = ctx.sugestoesFII().filter(s => !s.futuro);
        if (sg.length) add('medio', 'fii-' + sg.map(s => s.a.codigo + s.e.com).join(',').slice(0, 80), `${sg.length} rendimento(s) de FII para lançar`, `Total ${ctx.brl(sg.reduce((a, s) => a + s.total, 0))}, calculado com as suas cotas na data com.`, '#/patrimonio');
        // patrimônio: erros, valores velhos, sem cotação, concentração
        const R = ctx.resumoPat();
        R.erros.slice(0, 5).forEach((e, i) => add('alto', 'erro-' + i + '-' + e.slice(0, 40), 'Lançamento inconsistente', e, '#/movimentacoes'));
        if (R.velhos.length) add('info', 'velhos-' + R.velhos.length, 'Valores informados desatualizados', `Atualize o saldo do extrato: ${R.velhos.join(', ')}.`, '#/ativos');
        if (R.semCot) add('info', 'semcot-' + R.semCot, `${R.semCot} ativo(s) pelo custo`, 'Sem cotação nem valor informado. Use "Atualizar valor" em Meus ativos.', '#/ativos');
        if (R.mercado > 0) R.linhas.filter(l => l.val / R.mercado > 0.25 && R.linhas.length > 2).forEach(l => add('info', 'conc-' + l.a.id, `${l.a.codigo} é ${ctx.num(l.val / R.mercado * 100, 0)}% do patrimônio`, 'Concentração acima de 25% em um só ativo.', '#/patrimonio'));
        // backup
        if ((DB.movs.length || ctx.cache.trades && ctx.cache.trades.length) && (!P.ultimoBackup || diasAte(P.ultimoBackup, hoje) < -30)) add('info', 'backup-' + hoje.slice(0, 7), P.ultimoBackup ? `Último backup há ${-diasAte(P.ultimoBackup, hoje)} dias` : 'Nenhum backup baixado ainda', 'Baixe uma cópia completa dos seus dados.', '#/backups');
        // alertas de preço
        const AP = Array.isArray(P.alertasPreco) ? P.alertasPreco : [];
        if (comPreco && AP.length) {
            const simb = c => /^[A-Z]{4}\d{1,2}B?$/.test(c) ? c + '.SA' : c;
            let q = {}; try { const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: [...new Set(AP.map(x => simb(x.cod)))] } }); q = (data && data.cotacoes) || {}; } catch (_) { }
            ctx.cache.precosAlerta = q;
            AP.forEach(x => { const c = q[simb(x.cod)]; if (!c || !c.preco) return; const bateu = x.cond === 'abaixo' ? c.preco <= x.preco : c.preco >= x.preco;
                if (bateu) add('alto', `preco-${x.cod}-${x.cond}-${x.preco}-${hoje}`, `${x.cod} ${x.cond === 'abaixo' ? 'abaixo de' : 'acima de'} ${ctx.num(x.preco, 2)}`, `Cotação ${ctx.num(c.preco, 2)} (Yahoo, atraso de ~15 min).${x.nota ? ' Nota: ' + x.nota : ''}`, '#/favoritos'); });
        }
        const ordem = { alto: 0, medio: 1, info: 2 };
        return A.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
    }
    function registrar(ctx, A) {
        const H = ctx.PREFS.alertasHist = ctx.PREFS.alertasHist && typeof ctx.PREFS.alertasHist === 'object' ? ctx.PREFS.alertasHist : {};
        let mudou = false; const agora = new Date().toISOString();
        A.filter(a => a.nivel !== 'info').forEach(a => { if (!H[a.chave]) { H[a.chave] = { q: agora, t: a.titulo, x: a.texto.slice(0, 160) }; mudou = true; } });
        const ks = Object.keys(H).sort((a, b) => H[b].q.localeCompare(H[a].q));
        if (ks.length > 150) { ks.slice(150).forEach(k => delete H[k]); mudou = true; }
        if (mudou) ctx.salvarPrefs();
        return ks.slice(0, 40).map(k => H[k]);
    }
    const COR = { alto: 'var(--neg)', medio: '#E8A04C', info: 'var(--muted)' }, NOME = { alto: 'URGENTE', medio: 'ATENÇÃO', info: 'INFO' };
    MODS.push({
        id: 'alertas',
        async contar(ctx) { return (await levantar(ctx, true)).filter(a => a.nivel !== 'info').length; },
        listar(ctx) { return levantar(ctx, false); },
        async html(ctx) {
            const A = await levantar(ctx, true), hist = registrar(ctx, A), AP = Array.isArray(ctx.PREFS.alertasPreco) ? ctx.PREFS.alertasPreco : [], q = ctx.cache.precosAlerta || {};
            if (ctx.contarAlertas) ctx.contarAlertas();
            const simb = c => /^[A-Z]{4}\d{1,2}B?$/.test(c) ? c + '.SA' : c;
            return `<div class="page-h"><h1>Terminal<span class="dot">·</span><em>Central de alertas</em></h1></div>
            <div class="panel" style="margin-bottom:14px"><h2>Agora <span class="src">${A.length} ALERTA(S)</span></h2>
            ${A.length ? A.map(a => `<a href="${a.ir}" style="display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--line);text-decoration:none;color:inherit">
                <span class="mono small" style="flex:none;min-width:74px;color:${COR[a.nivel]};font-weight:700">${NOME[a.nivel]}</span><span><b>${ctx.esc(a.titulo)}</b><div class="small muted">${ctx.esc(a.texto)}</div></span></a>`).join('') : '<div class="empty">Nenhum alerta agora.</div>'}
            </div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Alertas de preço</h2>
                <form id="al-form" class="fgrid" autocomplete="off"><label>Código<input id="al-cod" required maxlength="12" style="text-transform:uppercase" placeholder="PETR4, AAPL…"></label>
                    <label>Condição<select id="al-cond"><option value="abaixo">Cotação abaixo de</option><option value="acima">Cotação acima de</option></select></label>
                    <label>Preço<input id="al-preco" type="number" step="any" min="0" required inputmode="decimal"></label><label>Nota (opcional)<input id="al-nota" maxlength="100"></label>
                    <div class="full"><button class="btn btn-gold" type="submit">Criar alerta</button></div></form>
                ${AP.length ? `<table style="margin-top:12px"><thead><tr><th>Ativo</th><th>Condição</th><th class="r">Cotação</th><th></th></tr></thead><tbody>${AP.map((x, i) => { const c = q[simb(x.cod)]; return `<tr><td class="mono">${ctx.esc(x.cod)}</td><td>${x.cond === 'abaixo' ? 'abaixo de' : 'acima de'} ${ctx.num(x.preco, 2)}${x.nota ? `<div class="small muted">${ctx.esc(x.nota)}</div>` : ''}</td><td class="r num">${c && c.preco ? ctx.num(c.preco, 2) : '—'}</td><td class="r"><button class="icon-btn" data-al-del="${i}" aria-label="Apagar alerta" title="Apagar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></td></tr>`; }).join('')}</tbody></table>` : '<p class="small muted" style="margin-top:10px">Nenhum alerta de preço.</p>'}
                <p class="small muted" style="margin:10px 0 0">Conferidos quando você abre o terminal ou esta página (cotação com atraso de ~15 min). Aviso no Telegram exigiria um robô com acesso ao banco: fica para quando você autorizar.</p></div>
            <div class="panel"><h2>Histórico <span class="src">SEM REPETIDOS</span></h2>
                ${hist.length ? hist.map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="small mono muted">${new Date(h.q).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT))}</div><b>${ctx.esc(h.t)}</b><div class="small muted">${ctx.esc(h.x)}</div></div>`).join('') : '<p class="muted small">Os alertas urgentes e de atenção ficam registrados aqui, com o horário em que apareceram pela primeira vez.</p>'}</div>
            </div>
            <p class="small muted" style="margin:10px 0 0">O que entra: limites de risco do Diário, vencimentos e carências da renda fixa, rendimentos de FII a lançar, lançamentos inconsistentes, valores desatualizados, ativos sem cotação, concentração acima de 25%, backup e alertas de preço. O número no sino conta os urgentes e de atenção.</p>`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('al-form'); if (!f) return;
            f.onsubmit = e => {
                e.preventDefault();
                const cod = $('al-cod').value.trim().toUpperCase().replace(/\.SA$/, ''), preco = Number($('al-preco').value);
                if (!/^[A-Z0-9.\-]{1,12}$/.test(cod) || !(preco > 0)) return;
                const L = Array.isArray(ctx.PREFS.alertasPreco) ? ctx.PREFS.alertasPreco : [];
                if (L.length >= 50) return ctx.alertar('Limite de 50 alertas de preço.');
                ctx.PREFS.alertasPreco = [...L, { cod, cond: $('al-cond').value, preco, nota: $('al-nota').value.trim().slice(0, 100) }]; ctx.salvarPrefs(); ctx.render();
            };
            document.querySelectorAll('[data-al-del]').forEach(b => b.onclick = () => { const L = (ctx.PREFS.alertasPreco || []).slice(); L.splice(+b.dataset.alDel, 1); ctx.PREFS.alertasPreco = L; ctx.salvarPrefs(); ctx.render(); });
        }
    });
})();

/* Lectnex PRO · Lectnex AI (determinístico) e Importação de documentos.
   Relatórios, Inteligência de mercado e Análise de documentos são montados por regras e cálculos à vista, sem enviar nada a terceiros.
   Importação: planilha CSV (exportada da corretora ou do próprio PRO), com prévia, confiança por linha, detecção de duplicidade e desfazer. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const cab = (g, t) => `<div class="page-h"><h1>${g}<span class="dot">·</span><em>${t}</em></h1></div>`;
    const kpi = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    const CLASSE = { acao: 'Ações', fii: 'FIIs', etf: 'ETFs', bdr: 'BDRs', tesouro: 'Tesouro Direto', cdb: 'CDB', lci_lca: 'LCI/LCA', cri_cra: 'CRI/CRA', lc: 'LC', debenture: 'Debêntures', poupanca: 'Poupança', fundo_rf: 'Fundo de renda fixa', previdencia: 'Previdência', acao_us: 'Ações EUA', etf_us: 'ETFs EUA', reit: 'REITs', caixa: 'Caixa', outro: 'Outros' };


    /* ---------- Assistente (Gemini, plano gratuito): perguntas e explicação de manchetes públicas ---------- */
    async function gemini(ctx, corpo) {
        try {
            const { data, error } = await ctx.sb.functions.invoke('gemini', { body: corpo });
            if (!error) return data || {};
            let j = {}; try { j = await error.context.json(); } catch (_) { }
            return Object.assign({ erro: 'falha', mensagem: 'Não consegui falar com o assistente agora.' }, j);
        } catch (e) { return { erro: 'falha', mensagem: 'Sem conexão com o servidor.' }; }
    }
    const fmtIA = (ctx, t) => ctx.esc(t).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
    const BR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.5 4.9 4.6 9 9.5 9.5-4.9.5-9 4.6-9.5 9.5-.5-4.9-4.6-9-9.5-9.5 4.9-.5 9-4.6 9.5-9.5Z" fill="currentColor"/></svg>';
    function contadorIA(ctx, r) { const el = ctx.$('ia-uso'); if (el && r && r.usados != null) el.textContent = `${r.usados} de ${r.limite || 300} respostas novas hoje${r.memoria != null && typeof r.memoria === 'number' ? ` · ${r.memoria} da memória` : ''}`; }
    function erroIA(ctx, r) {
        if (r.erro === 'chave') return `<div class="note">A chave grátis do Gemini ainda não foi salva no Supabase. Em <b>Edge Functions → Secrets</b>, crie <code>GEMINI_API_KEY</code> com a chave do Google AI Studio.</div>`;
        return `<div class="note">${ctx.esc(r.mensagem || 'O assistente não respondeu agora.')}</div>`;
    }
    MODS.push({
        id: 'assistente',
        async html(ctx) {
            const N = await pub('noticias-agora'), L = ((N && N.noticias) || []).slice().sort((a, b) => (b.impacto === 'alto') - (a.impacto === 'alto') || String(b.publicado).localeCompare(String(a.publicado))).slice(0, 12);
            ctx.cache.iaNews = L;
            return `${cab('Lectnex AI', 'Gemini')}
            <div class="note" style="margin-bottom:14px">Usa o <b>Gemini</b> (Google), plano gratuito. <b>Não escreva dados pessoais</b> (carteira, valores, CPF): no plano gratuito o Google pode usar as perguntas para melhorar os produtos dele. Contas, IR e preço médio continuam no próprio PRO, sem IA. <span class="muted small" id="ia-uso"></span></div>
            <div class="panel"><h2>Pergunte</h2>
                <textarea id="ia-q" rows="3" maxlength="600" placeholder="Ex.: o que é ajuste diário do WIN? Como funciona o come-cotas? Por que o payroll mexe no dólar?" style="width:100%;margin-top:8px"></textarea>
                <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap"><button type="button" class="btn btn-gold" id="ia-ok">Perguntar</button><span class="small muted">Respostas repetidas vêm da memória e não gastam a cota.</span></div>
                <div id="ia-r" style="margin-top:10px"></div></div>
            <div class="panel" style="margin-top:14px"><div class="rs-ph"><h2>Manchetes de agora</h2><span class="src">${N && N.atualizado_em ? 'ATUALIZADO ' + ctx.esc(String(N.atualizado_em).slice(11, 16)) : ''}</span></div>
                ${L.length ? `<ul class="ia-news">${L.map((n, i) => `<li><div class="ia-n"><a href="${ctx.esc(n.url)}" target="_blank" rel="noopener">${ctx.esc(n.titulo)}</a><div class="small muted">${ctx.esc(n.fonte || '')}${n.publicado ? ' · ' + ctx.esc(String(n.publicado).slice(8, 10) + '/' + String(n.publicado).slice(5, 7) + ' ' + String(n.publicado).slice(11, 16)) : ''}${n.impacto === 'alto' ? ' · <b class="neg">alto impacto</b>' : ''}</div></div>
                    <button type="button" class="btn btn-ghost" data-ia-n="${i}">Explicar</button><div class="ia-x" id="ia-x${i}"></div></li>`).join('')}</ul>` : '<p class="muted small">Sem manchetes no momento.</p>'}</div>`;
        },
        async ligar(ctx) {
            gemini(ctx, { status: true }).then(r => contadorIA(ctx, r));
            const ok = ctx.$('ia-ok'), q = ctx.$('ia-q'), out = ctx.$('ia-r');
            const pergunta = async () => { const t = (q.value || '').trim(); if (t.length < 3) return; ok.disabled = true; out.innerHTML = '<p class="muted small">Pensando…</p>';
                const r = await gemini(ctx, { tarefa: 'pergunta', texto: t }); ok.disabled = false;
                out.innerHTML = r.resposta ? `<div class="ia-resp"><p>${fmtIA(ctx, r.resposta)}</p><div class="small muted">${r.memoria ? 'da memória · ' : ''}${ctx.esc(r.modelo || '')} · educacional, confira dados que mudam</div></div>` : erroIA(ctx, r); contadorIA(ctx, r); };
            if (ok) ok.onclick = pergunta;
            if (q) q.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) pergunta(); };
            document.querySelectorAll('[data-ia-n]').forEach(b => b.onclick = async () => {
                const n = (ctx.cache.iaNews || [])[+b.dataset.iaN], box = ctx.$('ia-x' + b.dataset.iaN); if (!n || !box) return;
                b.disabled = true; box.innerHTML = '<p class="muted small">Explicando…</p>';
                const r = await gemini(ctx, { tarefa: 'manchete', texto: `${n.titulo}${n.fonte ? ' (' + n.fonte + ')' : ''}` }); b.disabled = false;
                box.innerHTML = r.resposta ? `<p class="ia-resp">${fmtIA(ctx, r.resposta)}</p>` : erroIA(ctx, r); contadorIA(ctx, r);
            });
        }
    });

    /* ---------- Diário do mercado: resumos "Por que o mercado mexeu" guardados, um por pregão ---------- */
    MODS.push({
        id: 'pregoes',
        async html(ctx) {
            const idx = await pub('dias/indice'), dias = ((idx && idx.dias) || []).map(d => d.data || d).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-30).reverse();
            let G = {}; try { const { data } = await ctx.sb.rpc('pro_ia_pregoes', { p_n: 60 }); (data || []).forEach(x => { G[String(x.dia).slice(0, 10)] = x; }); } catch (_) { }
            const D = await Promise.all(dias.map(d => pub('dias/' + d).catch(() => null)));
            const agora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }), hoje = agora.slice(0, 10), depois = agora.slice(11, 16) >= '18:45';
            const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
            ctx.cache.pgDias = {};
            const linhas = dias.map((d, i) => {
                const P = ctx.dadosPregao ? ctx.dadosPregao(D[i]) : null; if (P) ctx.cache.pgDias[d] = P;
                const g = G[d], fechado = d < hoje || depois, wd = SEM[new Date(d + 'T12:00:00Z').getUTCDay()];
                const kp = P ? `<span>Ibovespa <b class="num ${ctx.cls(P.ib.v)}">${ctx.pct(P.ib.v)}</b></span><span>Dólar <b class="num ${ctx.cls(P.us.v)}">${ctx.pct(P.us.v)}</b></span>` : '<span class="muted">sem dados do fechamento</span>';
                const corpo = g ? `<p class="vs-pg-t">${fmtIA(ctx, g.resposta).replace(/<\/p><p>|<br>/g, ' ')}</p>`
                    : P && fechado ? `<button type="button" class="vs-ask" data-pg="${d}">${BR}<span>Gerar resumo</span></button><span class="small muted"> usa 1 resposta da cota grátis</span>`
                    : `<p class="small muted">${P ? 'Sai depois do fechamento.' : ''}</p>`;
                return `<article class="pg-item" id="pg-${d}"><div class="pg-h"><b>${d.slice(8, 10)}/${d.slice(5, 7)}</b> <span class="muted small">${wd}</span><div class="vs-pg-k">${kp}</div></div><div class="pg-c">${corpo}</div></article>`;
            });
            const n = Object.keys(G).length;
            return `${cab('Diário do mercado', 'Lectnex AI')}
                <div class="note" style="margin-bottom:14px">Um resumo por pregão: os números são calculados pelo PRO (Ibovespa, referência do WIN, e dólar à vista, referência do WDO) e o texto é do Lectnex AI (Gemini), a partir das manchetes do dia. Compare com o seu diário de trades do mesmo dia. ${n ? `<b>${n}</b> resumo(s) guardado(s).` : ''}</div>
                <div class="panel">${linhas.length ? linhas.join('') : '<p class="muted small">Ainda não há pregões registrados.</p>'}</div>`;
        },
        ligar(ctx) {
            document.querySelectorAll('[data-pg]').forEach(b => b.onclick = async () => {
                const d = b.dataset.pg, P = (ctx.cache.pgDias || {})[d], box = b.closest('.pg-c'); if (!P || !box) return;
                box.innerHTML = '<p class="muted small">Escrevendo…</p>';
                const r = await gemini(ctx, { tarefa: 'pregao', texto: P.texto, data: d });
                box.innerHTML = r.resposta ? `<p class="vs-pg-t">${fmtIA(ctx, r.resposta).replace(/<\/p><p>|<br>/g, ' ')}</p>` : erroIA(ctx, r);
            });
        }
    });
    /* ---------- Relatórios personalizados ---------- */
    const PER = [['mes', 'Mês atual'], ['mesant', 'Mês anterior'], ['ano', 'Ano'], ['12m', '12 meses']];
    function intervalo(ctx, p) {
        const h = ctx.hoje(), y = +h.slice(0, 4), m = +h.slice(5, 7), z = n => String(n).padStart(2, '0');
        if (p === 'mes') return [`${y}-${z(m)}-01`, h];
        if (p === 'mesant') { const yy = m === 1 ? y - 1 : y, mm = m === 1 ? 12 : m - 1, ult = new Date(yy, mm, 0).getDate(); return [`${yy}-${z(mm)}-01`, `${yy}-${z(mm)}-${z(ult)}`]; }
        if (p === 'ano') return [`${y}-01-01`, h];
        const d = new Date(h + 'T12:00:00'); d.setFullYear(d.getFullYear() - 1); return [d.toISOString().slice(0, 10), h];
    }
    MODS.push({
        id: 'relatorios',
        async html(ctx) {
            // Brasil (R$) e EUA (US$) nunca são somados: cada bloco tem os seus números, na sua moeda, sem conversão
            const per = ctx.cache.relPer || 'mes', [ini, fim] = intervalo(ctx, per);
            const blocoM = m => (ctx.ativoPor(m.ativo_id) || {}).moeda === 'USD' ? 'US' : 'BR';
            const Mtodo = ctx.DB.movs.filter(m => m.data >= ini && m.data <= fim);
            const val = m => Number(m.quantidade || 0) * Number(m.preco || 0) + (m.tipo === 'compra' ? Number(m.taxas || 0) : -Number(m.taxas || 0));
            let T = []; try { const { data } = await ctx.sb.from('pro_trades').select('*').gte('data', ini).lte('data', fim); T = data || []; } catch (_) { }
            const liq = t => (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos - (Number(t.custos) || 0);
            const tl = T.map(liq), tG = tl.filter(v => v > 0).reduce((a, b) => a + b, 0), tP = -tl.filter(v => v < 0).reduce((a, b) => a + b, 0);
            const temEUA = ctx.DB.ativos.some(a => a.moeda === 'USD' && ctx.DB.movs.some(m => m.ativo_id === a.id));
            const bloco = B => {
                const R = ctx.resumoPat(B), M = Mtodo.filter(m => blocoM(m) === B), d = v => ctx.dinB(v, B), total = R.mercado || 1;
                const comp = M.filter(m => ['compra', 'saldo_inicial'].includes(m.tipo)).reduce((a, m) => a + val(m), 0), vend = M.filter(m => m.tipo === 'venda').reduce((a, m) => a + val(m), 0);
                const provM = M.filter(m => ['dividendo', 'jcp', 'rendimento'].includes(m.tipo)), prov = provM.reduce((a, m) => a + Number(m.valor || 0), 0);
                const provPor = {}; provM.forEach(m => { const c = (ctx.ativoPor(m.ativo_id) || {}).codigo || '?'; provPor[c] = (provPor[c] || 0) + Number(m.valor || 0); });
                return `${temEUA ? `<h2 class="rp-bloco" data-rp-bloco="${B}" style="margin:18px 0 10px">${B === 'US' ? 'EUA <span class="src">EM DÓLAR (US$)</span>' : 'Brasil <span class="src">EM REAIS (R$)</span>'}</h2>` : ''}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:14px">
                ${kpi('Patrimônio hoje', `<span class="pv">${d(R.mercado)}</span>`, `capital investido ${d(R.custo)}`)}${kpi('Resultado não realizado', `<span class="pv ${ctx.cls(R.mercado - R.custo)}">${d(R.mercado - R.custo)}</span>`, R.custo ? ctx.pct((R.mercado / R.custo - 1) * 100) : '')}
                ${kpi('Aportes no período', `<span class="pv">${d(comp - vend)}</span>`, `compras ${d(comp)} · vendas ${d(vend)}`)}${kpi('Proventos no período', `<span class="pv pos">${d(prov)}</span>`, `${Object.keys(provPor).length} ativo(s)`)}
                ${B === 'BR' ? kpi('Day trade no período', `<span class="pv ${ctx.cls(tl.reduce((a, b) => a + b, 0))}">${ctx.brl(tl.reduce((a, b) => a + b, 0))}</span>`, `${T.length} operações · PF ${tP ? ctx.num(tG / tP, 2) : '—'}`) : ''}
            </div>
            <div class="grid g2" style="align-items:start">
                <div class="panel" style="overflow-x:auto"><h2>Alocação por classe</h2><table><tbody>${Object.entries(R.porClasse).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${CLASSE[k] || k}</td><td class="r num pv">${d(v)}</td><td class="r num">${ctx.num(v / total * 100, 1)}%</td></tr>`).join('')}</tbody></table></div>
                <div class="panel" style="overflow-x:auto"><h2>Maiores posições</h2><table><tbody>${R.linhas.slice(0, 10).map(l => `<tr><td class="mono">${ctx.esc(l.a.codigo)}</td><td class="r num pv">${d(l.val)}</td><td class="r num">${ctx.num(l.val / total * 100, 1)}%</td><td class="r num ${ctx.cls(l.val - l.cst)}">${l.cst ? ctx.pct((l.val / l.cst - 1) * 100) : '—'}</td></tr>`).join('')}</tbody></table></div>
                <div class="panel" style="overflow-x:auto"><h2>Proventos recebidos</h2>${Object.keys(provPor).length ? `<table><tbody>${Object.entries(provPor).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<tr><td class="mono">${ctx.esc(c)}</td><td class="r num pv">${d(v)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted small">Nenhum provento lançado no período.</p>'}</div>
                <div class="panel" style="overflow-x:auto"><h2>Movimentações do período <span class="src">${M.length}</span></h2>${M.length ? `<table><tbody>${M.slice(0, 25).map(m => `<tr><td class="num">${ctx.dBR(m.data)}</td><td class="mono">${ctx.esc((ctx.ativoPor(m.ativo_id) || {}).codigo || '')}</td><td>${ctx.esc(m.tipo)}</td><td class="r num pv">${m.valor != null ? d(m.valor) : m.quantidade != null ? ctx.num(m.quantidade, 0) + ' × ' + ctx.num(m.preco, 2) : ''}</td></tr>`).join('')}</tbody></table>${M.length > 25 ? `<p class="small muted">+${M.length - 25} lançamentos.</p>` : ''}` : '<p class="muted small">Nenhuma movimentação no período.</p>'}</div>
            </div>`; };
            return `${cab('Lectnex AI', 'Relatórios personalizados')}
            <div class="noprint" style="display:flex;gap:10px;flex-wrap:wrap;margin:-6px 0 14px"><div class="seg" style="margin-left:0">${PER.map(([k, t]) => `<button type="button" data-rp="${k}" class="${per === k ? 'on' : ''}">${t}</button>`).join('')}</div><button class="btn btn-gold" id="rp-print" type="button">Imprimir ou salvar em PDF</button></div>
            ${(() => { const RS = ctx.PREFS.resumos || {}, ks = Object.keys(RS).sort().reverse(); if (!ks.length) return ''; const pc = v => v == null ? '—' : (v >= 0 ? '+' : '') + ctx.num(v * 100, 2) + '%';
                return `<div class="panel noprint" style="margin-bottom:14px;overflow-x:auto"><h2>Resumos mensais <span class="src">MÊS A MÊS</span></h2><table><thead><tr><th>Mês</th><th class="r">Patrimônio</th><th class="r">Rentab.</th><th class="r">CDI</th><th class="r">Aportes</th><th class="r">Proventos</th><th class="r">DARF</th></tr></thead><tbody>
                ${ks.map(k => { const r = RS[k]; return `<tr><td class="num">${k.slice(5)}/${k.slice(0, 4)}</td><td class="r num pv">${ctx.brl(r.pat)}</td><td class="r num ${ctx.cls(r.r)}">${pc(r.r)}</td><td class="r num">${pc(r.cdi)}</td><td class="r num pv">${ctx.brl(r.aporte)}</td><td class="r num pv">${ctx.brl(r.prov)}</td><td class="r num pv">${r.darf ? ctx.brl(r.darf) : '—'}</td></tr>`; }).join('')}</tbody></table></div>`; })()}
            <div id="rp-doc">
            <div class="panel" style="margin-bottom:14px"><h2>Relatório Lectnex PRO <span class="src">${ctx.dBR(ini)} A ${ctx.dBR(fim)}</span></h2><p class="small muted">Gerado em ${new Date().toLocaleString('pt-BR', ctx.BRT)} com os seus dados do terminal. ${temEUA ? 'Brasil em reais e EUA em dólar, sem somar um com o outro e sem conversão.' : 'Valores em reais.'}</p></div>
            ${bloco('BR')}${temEUA ? bloco('US') : ''}
            </div>`;
        },
        ligar(ctx) { document.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { ctx.cache.relPer = b.dataset.rp; ctx.render(); }); const p = ctx.$('rp-print'); if (p) p.onclick = () => window.print(); }
    });

    /* ---------- Inteligência de mercado ---------- */
    MODS.push({
        id: 'inteligencia',
        async html(ctx) {
            const sims = ['^BVSP', 'BRL=X', 'ES=F', 'EWZ', 'BZ=F', '^VIX'];
            const [qr, hr, amp, cal, cop] = await Promise.all([ctx.sb.functions.invoke('cotacoes', { body: { simbolos: sims } }).catch(() => ({})), ctx.sb.functions.invoke('cotacoes', { body: { simbolos: ['^BVSP'], historico: true, diario: true } }).catch(() => ({})), pub('amplitude'), pub('calendario'), pub('copom')]), calC = await pub('copom-calendario');
            const q = (qr.data && qr.data.cotacoes) || {}, H = (hr.data && hr.data.historico && hr.data.historico['^BVSP']) || {}, d = Object.keys(H).sort(), v = d.map(k => H[k]);
            const mm = n => v.length >= n ? v.slice(-n).reduce((a, b) => a + b, 0) / n : null, p = v[v.length - 1], m50 = mm(50), m200 = mm(200);
            const tend = p && m50 && m200 ? (p > m50 && m50 > m200 ? 'de alta (acima das médias de 50 e 200 dias)' : p < m50 && m50 < m200 ? 'de baixa (abaixo das médias de 50 e 200 dias)' : 'indefinida (entre as médias de 50 e 200 dias)') : null;
            const r20 = v.length > 21 ? (p / v[v.length - 21] - 1) * 100 : null, hoje = ctx.hoje(), ev = ((cal && cal.eventos) || []).filter(e => e.data === hoje && (e.importancia || 0) >= 2);
            // sua carteira hoje: variação do dia das posições com cotação
            let varC = 0, baseC = 0; ctx.DB.ativos.forEach(a => { const ps = ctx.DB.pos.get(a.id), c = ctx.DB.cot[a.id], pr = ctx.precoBRL(a.id); if (ps && ps.qtd > 0 && c && c.var != null && pr) { const vl = ps.qtd * pr; baseC += vl; varC += vl * c.var / 100 / (1 + c.var / 100); } });
            const f = (s, n) => q[s] && q[s].var != null ? `${n} ${q[s].var >= 0 ? 'sobe' : 'cai'} ${ctx.num(Math.abs(q[s].var), 2)}%` : null;
            const B = [
                q['^BVSP'] ? `O Ibovespa está em <b>${ctx.num(q['^BVSP'].preco, 0)} pontos</b> (${ctx.pct(q['^BVSP'].var)} no dia)${r20 != null ? `, ${ctx.pct(r20)} em 20 pregões` : ''}${tend ? `; tendência ${tend}` : ''}.` : null,
                amp ? `Amplitude: <b>${amp.sobem}</b> ações do índice subiram e <b>${amp.caem}</b> caíram no pregão de ${ctx.dBR(amp.pregao)}${amp.sobem > amp.caem * 1.5 ? ' (alta espalhada)' : amp.caem > amp.sobem * 1.5 ? ' (queda espalhada)' : ''}.` : null,
                [f('BRL=X', 'O dólar'), f('ES=F', 'o futuro do S&P'), f('EWZ', 'o EWZ'), f('BZ=F', 'o Brent')].filter(Boolean).join('; ').replace(/^./, c => c.toUpperCase()) + '.',
                q['^VIX'] ? `VIX em ${ctx.num(q['^VIX'].preco, 1)}: ${q['^VIX'].preco > 25 ? 'medo elevado lá fora' : q['^VIX'].preco < 16 ? 'ambiente calmo lá fora' : 'nível de cautela normal'}.` : null,
                ev.length ? `Agenda de hoje: ${ev.map(e => `${ctx.esc(e.hora || '')} ${ctx.esc(e.evento)}`).join('; ')}.` : 'Sem divulgações de alta importância hoje na agenda.',
                cop ? (() => { const K = window.LXPRO_MERCADO, RC = K ? K.copomDatas(calC) : [], fs = K ? K.copomFase(cop, RC, hoje) : 'previa', px = RC.find(d => d >= hoje);
                    return `Selic em ${ctx.num(cop.selic_atual, 2)}%. ${ctx.esc(fs === 'resultado' ? `${cop.resultado.titulo}.` : fs === 'previa' ? (cop.expectativa && cop.expectativa.resumo) || '' : `Dado da reunião de ${ctx.dBR(cop.data)}; a decisão seguinte ainda não entrou aqui.`)}${px ? ` Próxima decisão em ${ctx.dBR(px)}.` : ''}`; })() : null,
                baseC ? `<b>Sua carteira</b> (posições com cotação): <span class="pv ${ctx.cls(varC)}">${ctx.brl(varC)}</span> hoje (${ctx.pct(varC / (baseC - varC) * 100)}).` : null
            ].filter(Boolean);
            return `${cab('Lectnex AI', 'Inteligência de mercado')}
            <div class="panel"><h2>Resumo de agora <span class="src">${new Date().toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, ctx.BRT))} · REGRAS, SEM IA PAGA</span></h2>
                <ul style="margin:0;padding-left:18px;line-height:1.7">${B.map(b => `<li>${b}</li>`).join('')}</ul>
                <p class="small muted" style="margin:10px 0 0">Texto montado por regras fixas com os dados do terminal: cotações do Yahoo (atraso de ~15 min), amplitude da B3, agenda e Copom do site. Cada frase vem de um número que você pode conferir nas abas de Market Intelligence. Não é recomendação.</p></div>`;
        }
    });

    /* ---------- Análise de documentos (balanços da CVM) ---------- */
    // regras fixas sobre as demonstrações da CVM: usadas aqui e na Página da ação
    function pontos(ctx, e, D) {
        const A = (D && D.anual) || [], T = (D && D.trimestral) || [], pc = v => v == null || !isFinite(v) ? '—' : ctx.num(v * 100, 1) + '%';
        const dup = A.map(a => ({ ano: a.ano, m: a.lucro && a.receita ? a.lucro / a.receita : null, g: a.receita && a.ativo ? a.receita / a.ativo : null, al: a.ativo && a.pl ? a.ativo / a.pl : null, roe: a.lucro && a.pl ? a.lucro / a.pl : null }));
        const bons = [], aten = [], u = A[A.length - 1] || {}, p3 = A[A.length - 4];
        if (p3 && u.receita && p3.receita > 0) { const c = Math.pow(u.receita / p3.receita, 1 / 3) - 1; (c > 0.08 ? bons : c < 0 ? aten : bons).push(`Receita ${c >= 0 ? 'cresceu' : 'caiu'} ${ctx.num(Math.abs(c) * 100, 1)}% ao ano em 3 anos.`); }
        const ms = A.filter(a => a.receita && a.ebit != null).map(a => a.ebit / a.receita); if (ms.length >= 3) { const d = ms[ms.length - 1] - ms[ms.length - 3]; if (Math.abs(d) > 0.02) (d > 0 ? bons : aten).push(`Margem EBIT ${d > 0 ? 'subiu' : 'caiu'} ${ctx.num(Math.abs(d) * 100, 1)} ponto(s) em 2 anos (agora ${pc(ms[ms.length - 1])}).`); }
        if (A.some(a => a.lucro != null && a.lucro < 0)) aten.push(`Teve prejuízo em ${A.filter(a => a.lucro < 0).map(a => a.ano).join(', ')}.`); else if (A.length >= 3) bons.push(`Lucro positivo em todos os ${A.length} anos disponíveis.`);
        if (!e.fin && u.pl && u.divida != null) { const dl = (u.divida - u.caixa) / u.pl; if (dl > 1.5) aten.push(`Dívida líquida de ${ctx.num(dl, 2)}x o patrimônio.`); else if (dl < 0) bons.push('Caixa maior que a dívida (dívida líquida negativa).'); }
        if (e.dlebitda != null && e.dlebitda > 3) aten.push(`Dívida líquida de ${ctx.num(e.dlebitda, 2)}x o EBITDA (acima de 3x costuma pesar).`);
        if (e.payout != null && e.payout > 1) aten.push(`Pagou em dividendos mais do que lucrou nos últimos 12 meses (payout ${pc(e.payout)}).`);
        if (u.pl != null && u.pl <= 0) aten.push('Patrimônio líquido negativo.');
        if (e.roe != null) (e.roe > 0.15 ? bons : e.roe < 0.06 ? aten : bons).push(`ROE de ${pc(e.roe)} nos últimos 12 meses.`);
        if (T.length >= 5) { const a = T[T.length - 1], b = T.find(x => x.fim.slice(5) === a.fim.slice(5) && +x.fim.slice(0, 4) === +a.fim.slice(0, 4) - 1); if (b && a.lucro != null && b.lucro) { const v = (a.lucro - b.lucro) / Math.abs(b.lucro); (v >= 0 ? bons : aten).push(`Último trimestre: lucro ${v >= 0 ? '+' : ''}${ctx.num(v * 100, 1)}% contra o mesmo trimestre do ano anterior.`); } }
        return { bons, aten, dup };
    }
    window.LXPRO_PONTOS = pontos;
    MODS.push({
        id: 'documentos',
        async html(ctx) {
            const R = ctx.cache.fres || (ctx.cache.fres = await pub('fundamentos/resumo'));
            if (!R) return cab('Lectnex AI', 'Análise de documentos') + '<div class="empty">Os dados de balanços ainda não foram gerados pelo robô "Fundamentos (CVM)".</div>';
            const tk = (ctx.cache.docTk || ctx.cache.fTk || R.empresas[0].tk).toUpperCase(), e = R.empresas.find(z => z.tk === tk || z.tks.includes(tk)) || R.empresas[0];
            const D = await pub('fundamentos/' + e.tk);
            const pc = v => v == null || !isFinite(v) ? '—' : ctx.num(v * 100, 1) + '%';
            const { bons, aten, dup } = pontos(ctx, e, D);
            return `${cab('Lectnex AI', 'Análise de documentos')}
            <div class="panel" style="margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><input id="doc-tk" value="${ctx.esc(e.tk)}" list="doc-tk-l" maxlength="8" style="text-transform:uppercase;width:120px"><datalist id="doc-tk-l">${R.empresas.map(z => `<option value="${ctx.esc(z.tk)}">${ctx.esc(z.nome)}</option>`).join('')}</datalist><button class="btn btn-gold" id="doc-ir" type="button">Analisar</button>
                <div><b>${ctx.esc(e.nome)}</b><div class="small muted">DFP e ITR entregues à CVM até ${ctx.dBR(e.ref)}</div></div></div>
            <div class="grid g2" style="align-items:start;margin-bottom:14px">
                <div class="panel"><h2>Pontos fortes</h2>${bons.length ? `<ul style="margin:0;padding-left:18px;line-height:1.7">${bons.map(b => `<li>${b}</li>`).join('')}</ul>` : '<p class="muted small">Nenhum destaque pelas regras.</p>'}</div>
                <div class="panel"><h2>Pontos de atenção</h2>${aten.length ? `<ul style="margin:0;padding-left:18px;line-height:1.7">${aten.map(b => `<li>${b}</li>`).join('')}</ul>` : '<p class="muted small">Nenhum alerta pelas regras.</p>'}</div>
            </div>
            <div class="panel" style="overflow-x:auto"><h2>Decomposição do ROE (DuPont)</h2><table><thead><tr><th>Ano</th><th class="r">Margem líquida</th><th class="r">× Giro do ativo</th><th class="r">× Alavancagem</th><th class="r">= ROE</th></tr></thead><tbody>
                ${dup.map(x => `<tr><td class="num">${x.ano}</td><td class="r num">${pc(x.m)}</td><td class="r num">${x.g != null ? ctx.num(x.g, 2) + 'x' : '—'}</td><td class="r num">${x.al != null ? ctx.num(x.al, 2) + 'x' : '—'}</td><td class="r num"><b>${pc(x.roe)}</b></td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">ROE = lucro ÷ receita × receita ÷ ativo × ativo ÷ patrimônio. Mostra se o retorno vem de margem, de eficiência no uso dos ativos ou de endividamento. Regras dos pontos: crescimento de receita em 3 anos, variação da margem EBIT em 2 anos, prejuízos, dívida líquida/PL acima de 1,5x, dívida líquida/EBITDA acima de 3x, payout acima de 100%, ROE abaixo de 6% ou acima de 15% e lucro do último trimestre contra o mesmo trimestre do ano anterior. Cálculo determinístico sobre as demonstrações; não é recomendação.</p></div>`;
        },
        ligar(ctx) { const b = ctx.$('doc-ir'); if (b) b.onclick = () => { ctx.cache.docTk = ctx.$('doc-tk').value.trim().toUpperCase(); ctx.render(); }; }
    });

    /* ---------- Importação de documentos (CSV) ---------- */
    const CAMPOS = [['data', 'Data', ['data', 'date', 'dt', 'data do negócio', 'data negocio', 'data pregão']], ['ativo', 'Ativo (código)', ['ativo', 'codigo', 'código', 'ticker', 'papel', 'produto', 'código de negociação']], ['tipo', 'Tipo', ['tipo', 'operacao', 'operação', 'c/v', 'movimentação', 'movimentacao', 'entrada/saída']],
        ['quantidade', 'Quantidade', ['quantidade', 'qtd', 'qtde', 'quant']], ['preco', 'Preço', ['preco', 'preço', 'preço unitário', 'preco unitario', 'price']], ['valor', 'Valor (proventos)', ['valor', 'valor da operação', 'valor operação', 'total']], ['taxas', 'Taxas', ['taxas', 'custos', 'taxa', 'corretagem']], ['carteira', 'Carteira', ['carteira', 'conta', 'instituição', 'instituicao', 'corretora']]];
    const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    function lerCSV(txt) {
        txt = txt.replace(/^﻿/, ''); const sep = (txt.split('\n')[0].match(/;/g) || []).length >= (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
        const out = []; let lin = [], cel = '', aspas = false;
        for (let i = 0; i < txt.length; i++) { const c = txt[i]; if (aspas) { if (c === '"' && txt[i + 1] === '"') { cel += '"'; i++; } else if (c === '"') aspas = false; else cel += c; } else if (c === '"') aspas = true; else if (c === sep) { lin.push(cel); cel = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; lin.push(cel); cel = ''; if (lin.some(x => x.trim())) out.push(lin); lin = []; } else cel += c; }
        if (cel || lin.length) { lin.push(cel); if (lin.some(x => x.trim())) out.push(lin); }
        return out;
    }
    const numBR = s => { s = String(s ?? '').replace(/[R$\s]/g, ''); if (!s) return null; if (/,\d{1,10}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); const v = Number(s); return isFinite(v) ? v : null; };
    const dataISO = s => { s = String(s || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if (m) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return null; };
    const TIPO = s => { const t = norm(s); if (!t) return null; if (/^(c|compra|buy|credito compra)$/.test(t) || t.startsWith('compra')) return 'compra'; if (/^(v|venda|sell)$/.test(t) || t.startsWith('venda')) return 'venda';
        if (t.includes('juros sobre') || t === 'jcp' || t === 'jscp') return 'jcp'; if (t.includes('dividend')) return 'dividendo'; if (t.includes('rendimento')) return 'rendimento'; if (t.includes('desdobr')) return 'desdobramento'; if (t.includes('grupament')) return 'grupamento'; if (t.includes('bonific')) return 'bonificacao';
        if (t.includes('amortiz')) return 'amortizacao'; if (t.includes('saldo')) return 'saldo_inicial'; if (t.includes('transfer') && (t.includes('entr') || t.includes('receb'))) return 'transferencia_entrada'; if (t.includes('transfer')) return 'transferencia_saida'; if (t.includes('taxa')) return 'taxa'; if (t.includes('imposto') || t.includes('ir ')) return 'imposto';
        if (['compra', 'venda', 'saldo_inicial', 'transferencia_entrada', 'transferencia_saida', 'desdobramento', 'grupamento', 'bonificacao', 'dividendo', 'jcp', 'rendimento', 'amortizacao', 'taxa', 'imposto'].includes(t)) return t; return null; };
    const classeDe = cod => /^[A-Z]{4}11$/.test(cod) ? 'fii' : /^[A-Z]{4}3[2-9]$/.test(cod) ? 'bdr' : /^[A-Z]{4}\d{1,2}$/.test(cod) ? 'acao' : /^[A-Z]{1,5}$/.test(cod) ? 'acao_us' : 'outro';
    MODS.push({
        id: 'importacao',
        html(ctx) {
            const H = Array.isArray(ctx.PREFS.importacoes) ? ctx.PREFS.importacoes : [];
            return `${cab('Investimentos', 'Importação de documentos')}
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Planilha CSV</h2><p>Envie um CSV com as suas movimentações: o extrato exportado da corretora (salve o Excel como CSV) ou o arquivo de movimentações do próprio PRO. O arquivo é lido <b>só no seu navegador</b>.</p>
                <input id="im-file" type="file" accept=".csv,text/csv" style="margin-top:6px">
                <label style="display:block;margin-top:10px" class="small">Carteira de destino (se o arquivo não tiver a coluna)<select id="im-cart" style="width:100%">${ctx.DB.carteiras.map(c => `<option value="${c.id}">${ctx.esc(c.nome)}</option>`).join('') || '<option value="">crie uma carteira em Movimentações</option>'}</select></label>
                <p class="small muted" style="margin:10px 0 0">Colunas reconhecidas automaticamente: data, ativo, tipo (compra/venda/dividendo/JCP/rendimento…), quantidade, preço, valor, taxas e carteira. Notas de corretagem em PDF da Toro entram quando houver exemplos reais para calibrar a leitura.</p></div>
            <div class="panel"><h2>Importações feitas</h2>${H.length ? `<table><tbody>${H.slice().reverse().map((h, i) => `<tr><td class="num">${new Date(h.q).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, ctx.BRT))}</td><td>${ctx.esc(h.arq || '')}</td><td class="r num">${h.ids.length} lançamento(s)</td><td class="r"><button class="btn btn-ghost" style="min-height:30px;padding:0 10px" data-im-undo="${H.length - 1 - i}" type="button">Desfazer</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted small">Nenhuma importação ainda.</p>'}</div>
            </div>
            <div id="im-prev" style="margin-top:14px"></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('im-file'); if (!f) return;
            document.querySelectorAll('[data-im-undo]').forEach(b => b.onclick = () => {
                const box = b.parentElement; box.innerHTML = `<span class="small" style="white-space:nowrap">Apagar esses lançamentos? <button class="btn btn-gold" style="min-height:30px;padding:0 10px" data-sim>Sim</button> <button class="btn btn-ghost" style="min-height:30px;padding:0 10px" data-nao>Não</button></span>`;
                box.querySelector('[data-nao]').onclick = () => ctx.render();
                box.querySelector('[data-sim]').onclick = async () => { const H = ctx.PREFS.importacoes, h = H[+b.dataset.imUndo]; for (let i = 0; i < h.ids.length; i += 200) { const { error } = await ctx.sb.from('pro_movimentacoes').delete().in('id', h.ids.slice(i, i + 200)); if (error) return ctx.alertar(error.message); } H.splice(+b.dataset.imUndo, 1); ctx.salvarPrefs(); await ctx.recarregarPatrimonio(); ctx.render(); };
            });
            f.onchange = async () => {
                const arq = f.files[0]; if (!arq) return; const L = lerCSV(await arq.text()); const box = $('im-prev');
                if (L.length < 2) { box.innerHTML = '<div class="alert">Arquivo vazio ou sem linhas de dados.</div>'; return; }
                const cab0 = L[0].map(norm), mapa = {}; CAMPOS.forEach(([k, , nomes]) => { const i = cab0.findIndex(c => nomes.includes(c)); if (i >= 0) mapa[k] = i; });
                const desenhar = () => {
                    const cods = new Set(ctx.DB.ativos.map(a => a.codigo)), cartNome = Object.fromEntries(ctx.DB.carteiras.map(c => [norm(c.nome), c.id]));
                    const existe = new Set(ctx.DB.movs.map(m => [m.data, (ctx.ativoPor(m.ativo_id) || {}).codigo, m.tipo, Number(m.quantidade || 0), Number(m.preco || 0), Number(m.valor || 0)].join('|')));
                    const rows = L.slice(1).map((l, i) => {
                        const g = k => mapa[k] != null ? l[mapa[k]] : '', r = { n: i + 2, data: dataISO(g('data')), ativo: String(g('ativo')).trim().toUpperCase().replace(/^([A-Z]{4}\d{1,2})F$/, '$1'), tipo: TIPO(g('tipo')), quantidade: numBR(g('quantidade')), preco: numBR(g('preco')), valor: numBR(g('valor')), taxas: numBR(g('taxas')) || 0, cart: cartNome[norm(g('carteira'))] || $('im-cart').value };
                        if (r.quantidade != null) r.quantidade = Math.abs(r.quantidade); if (r.valor != null) r.valor = Math.abs(r.valor);
                        if (!r.tipo && r.quantidade && r.preco) { r.tipo = 'compra'; r.inferido = true; }
                        const prob = []; if (!r.data) prob.push('data'); if (!r.ativo) prob.push('ativo'); if (!r.tipo) prob.push('tipo');
                        const qtdT = ['compra', 'venda', 'saldo_inicial', 'bonificacao', 'transferencia_entrada', 'transferencia_saida'].includes(r.tipo), valT = ['dividendo', 'jcp', 'rendimento', 'amortizacao', 'taxa', 'imposto', 'avaliacao'].includes(r.tipo);
                        if (qtdT && !r.quantidade) prob.push('quantidade'); if (qtdT && !['transferencia_entrada', 'transferencia_saida'].includes(r.tipo) && r.preco == null) prob.push('preço'); if (valT && !r.valor) prob.push('valor'); if (!r.cart) prob.push('carteira');
                        r.dup = existe.has([r.data, r.ativo, r.tipo, Number(qtdT ? r.quantidade : 0), Number(qtdT ? r.preco || 0 : 0), Number(valT ? r.valor : 0)].join('|'));
                        r.conf = prob.length ? 'baixa' : r.inferido || !cods.has(r.ativo) ? 'média' : 'alta'; r.prob = prob; r.qtdT = qtdT; r.valT = valT; return r;
                    });
                    ctx.cache.imRows = rows; const ok = rows.filter(r => !r.prob.length && !r.dup), novos = [...new Set(ok.map(r => r.ativo).filter(c => !cods.has(c)))];
                    const COR = { alta: 'var(--pos)', 'média': '#E8A04C', baixa: 'var(--neg)' };
                    box.innerHTML = `<div class="panel" style="overflow-x:auto"><h2>Prévia: ${ctx.esc(arq.name)} <span class="src">${rows.length} LINHAS</span></h2>
                        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-bottom:10px">${CAMPOS.map(([k, n]) => `<label class="small">${n}<select data-map="${k}" style="width:100%"><option value="">(não tem)</option>${L[0].map((c, i) => `<option value="${i}" ${mapa[k] === i ? 'selected' : ''}>${ctx.esc(c)}</option>`).join('')}</select></label>`).join('')}</div>
                        <p><b>${ok.length}</b> prontas · <b>${rows.filter(r => r.dup).length}</b> já gravadas (puladas) · <b>${rows.filter(r => r.prob.length).length}</b> com problema (puladas)${novos.length ? ` · ativos novos que serão cadastrados: <span class="mono">${novos.map(ctx.esc).join(', ')}</span> (classe deduzida pelo código; ajuste depois se precisar)` : ''}.</p>
                        <table style="font-size:12px"><thead><tr><th>Linha</th><th>Confiança</th><th>Data</th><th>Ativo</th><th>Tipo</th><th class="r">Qtd.</th><th class="r">Preço</th><th class="r">Valor</th><th class="r">Taxas</th><th>Situação</th></tr></thead><tbody>
                        ${rows.slice(0, 300).map(r => `<tr><td class="num">${r.n}</td><td style="color:${COR[r.conf]}">${r.conf}</td><td class="num">${r.data ? ctx.dBR(r.data) : '—'}</td><td class="mono">${ctx.esc(r.ativo || '—')}</td><td>${ctx.esc(r.tipo || '—')}${r.inferido ? ' <span class="muted">(deduzido)</span>' : ''}</td><td class="r num">${r.quantidade ?? ''}</td><td class="r num">${r.preco ?? ''}</td><td class="r num">${r.valor ?? ''}</td><td class="r num">${r.taxas || ''}</td><td class="small">${r.dup ? '<span class="muted">já existe</span>' : r.prob.length ? `<span class="neg">falta ${r.prob.join(', ')}</span>` : '<span class="pos">ok</span>'}</td></tr>`).join('')}</tbody></table>
                        <button class="btn btn-gold" id="im-go" type="button" style="margin-top:10px" ${ok.length ? '' : 'disabled'}>Importar ${ok.length} lançamento(s)</button><div id="im-res" style="margin-top:8px"></div></div>`;
                    box.querySelectorAll('[data-map]').forEach(s => s.onchange = () => { if (s.value === '') delete mapa[s.dataset.map]; else mapa[s.dataset.map] = +s.value; desenhar(); });
                    const go = $('im-go'); if (go) go.onclick = async () => {
                        go.disabled = true; const res = $('im-res'), ids = [];
                        try {
                            for (const c of novos) { const cl = classeDe(c); const { error } = await ctx.sb.from('pro_ativos').insert({ codigo: c, classe: cl, moeda: ['acao_us', 'etf_us', 'reit'].includes(cl) ? 'USD' : 'BRL', pais: ['acao_us', 'etf_us', 'reit'].includes(cl) ? 'US' : 'BR' }); if (error && !/duplicate/i.test(error.message)) throw error; }
                            await ctx.recarregarPatrimonio(); const porCod = Object.fromEntries(ctx.DB.ativos.map(a => [a.codigo, a.id]));
                            const regs = ok.map(r => { const g = { carteira_id: r.cart, ativo_id: porCod[r.ativo], data: r.data, tipo: r.tipo, observacao: `importado de ${arq.name}`.slice(0, 300) }; if (r.qtdT) { g.quantidade = r.quantidade; g.preco = r.preco; g.taxas = r.taxas; } if (r.valT) g.valor = r.valor; return g; });
                            for (let i = 0; i < regs.length; i += 200) { const { data, error } = await ctx.sb.from('pro_movimentacoes').insert(regs.slice(i, i + 200)).select('id'); if (error) throw error; (data || []).forEach(x => ids.push(x.id)); }
                            const H = Array.isArray(ctx.PREFS.importacoes) ? ctx.PREFS.importacoes : []; H.push({ q: new Date().toISOString(), arq: arq.name.slice(0, 80), ids }); ctx.PREFS.importacoes = H.slice(-20); ctx.salvarPrefs();
                            await ctx.recarregarPatrimonio(); await ctx.render();
                            setTimeout(() => { const p = ctx.$('im-prev'); if (p) p.innerHTML = `<div class="note">${ids.length} lançamento(s) importado(s). Dá para desfazer em "Importações feitas".</div>`; }, 50);
                        } catch (e) { res.innerHTML = `<div class="alert">${ctx.esc(e.message || String(e))}${ids.length ? ` (${ids.length} gravados antes do erro: use Desfazer se quiser apagar)` : ''}</div>`; if (ids.length) { const H = Array.isArray(ctx.PREFS.importacoes) ? ctx.PREFS.importacoes : []; H.push({ q: new Date().toISOString(), arq: arq.name.slice(0, 80) + ' (parcial)', ids }); ctx.PREFS.importacoes = H.slice(-20); ctx.salvarPrefs(); } }
                    };
                };
                desenhar();
            };
        }
    });
})();

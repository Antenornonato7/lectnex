/* Lectnex PRO · Página da ação (tela "fundamentos"): gráfico, indicadores contra o setor, balanços, preço justo, comparação, dividendos,
   manchetes, diretores e a sua posição, tudo da mesma empresa. Endereço: #/fundamentos?tk=PETR4&aba=resumo.
   Fontes: Yahoo Finance pela função privada "cotacoes" (velas com {velas:true}; sem ela, linha de fechamentos), data/medidas.json, CVM (balanços e
   diretores), B3 (proventos) e as manchetes do site. Nada aqui é recomendação. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [], U = window.LXPRO_MAPA, Q = window.LXPRO_RESEARCH;
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const ABAS = [['resumo', 'Resumo'], ['balancos', 'Balanços'], ['justo', 'Preço justo'], ['comparar', 'Comparar'], ['dividendos', 'Dividendos'], ['posicao', 'Minha posição']];
    const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    const rota = () => new URLSearchParams(location.hash.split('?')[1] || '');
    const vai = (tk, aba) => `#/fundamentos?tk=${encodeURIComponent(tk)}${aba && aba !== 'resumo' ? '&aba=' + aba : ''}`;
    const kv = (n, v, c) => `<div class="fx-kv"><span>${n}</span><b class="${c || ''}">${v}</b></div>`;

    async function dados(ctx) {
        const [B, R] = await Promise.all([U.base(ctx), Q.resumo(ctx)]), q = rota();
        const E = (R && R.empresas) || [], A = (B && B.A) || {}, mi = U.carteira(ctx);
        const padrao = mi.find(t => A[t] || E.some(e => e.tks.includes(t))) || (A.PETR4 ? 'PETR4' : (E[0] || {}).tk) || 'PETR4';
        const tk = String(q.get('tk') || ctx.cache.fTk || padrao).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); ctx.cache.fTk = tk;
        const e = E.find(z => z.tk === tk || z.tks.includes(tk)) || null, m = A[tk] || null;
        // preço por ação do código aberto (PN, ON ou unit), não o do código principal da empresa
        const eu = e && m && e.tk === tk ? Object.assign({}, e, { preco: m.p }) : e;
        const D = e ? await Q.detalhe(ctx, e.tk) || { anual: [], trimestral: [] } : null;
        return { B, R, E, A, tk, e, eu, m, D, nome: m ? m.nome : e ? U.nomeDe(tk, e) : tk, setor: m ? m.setor : e ? U.setorDe(tk, e) : null, aba: ABAS.some(a => a[0] === q.get('aba')) ? q.get('aba') : 'resumo' };
    }
    function posicao(ctx, X) {
        const L = ctx.DB.ativos.filter(a => String(a.codigo).toUpperCase().trim() === X.tk && a.moeda !== 'USD'), ids = new Set(L.map(a => a.id));
        const movs = ctx.DB.movs.filter(m => ids.has(m.ativo_id)).sort((a, b) => b.data.localeCompare(a.data)); let qtd = 0, custo = 0;
        L.forEach(a => { const p = ctx.DB.pos.get(a.id); if (p && p.qtd > 0) { qtd += p.qtd; custo += p.custo != null ? p.custo : p.pm * p.qtd; } });
        const preco = X.m ? X.m.p : X.e ? X.e.preco : null, val = qtd && preco ? qtd * preco : null, lim = new Date(Date.now() - 365 * 864e5).toLocaleDateString('sv-SE', ctx.BRT);
        const prov = movs.filter(m => m.valor != null && ['dividendo', 'jcp', 'rendimento'].includes(m.tipo));
        return { L, movs, qtd, custo, pm: qtd ? custo / qtd : null, val, res: val != null && custo ? val / custo - 1 : null, provT: prov.reduce((a, m) => a + Number(m.valor), 0), prov12: prov.filter(m => m.data > lim).reduce((a, m) => a + Number(m.valor), 0) };
    }

    /* ---------- partes ---------- */
    function topo(ctx, X) {
        const m = X.m, fav = U.minhaLista(ctx).includes(X.tk), lista = [...new Map([...X.E.map(e => [e.tk, U.nomeDe(e.tk, e)]), ...Object.values(X.A).map(a => [a.t, a.nome])]).entries()].sort();
        return `<section class="panel fx-topo"><div class="fx-ac"><span class="tk">${ctx.esc(X.tk)}</span><span class="nm">${ctx.esc(X.nome)}</span><span class="fx-pr"><b id="ac-p">${m ? 'R$ ' + ctx.num(m.p, 2) : X.e ? 'R$ ' + ctx.num(X.e.preco, 2) : '—'}</b> <b id="ac-v" class="num ${m ? U.cl(m.d1) : ''}">${m ? U.sg(ctx, m.d1) : ''}</b></span><span class="small muted" id="ac-em">${X.B ? U.quandoTxt(ctx, X.B) : ''}</span>
            <form class="fx-busca" id="ac-form" autocomplete="off"><input id="fu-tk" list="fu-tk-l" maxlength="40" placeholder="Trocar de ação" aria-label="Trocar de ação: código ou nome" enterkeyhint="go"><datalist id="fu-tk-l">${lista.map(([t, n]) => `<option value="${ctx.esc(t)}">${ctx.esc(n)}</option>`).join('')}</datalist><button class="btn btn-gold" id="fu-ir" type="submit">Abrir</button></form></div>
            <div class="fx-chips fx-tags">${X.setor && X.setor !== 'Outros' ? `<span class="fx-chip">${X.setor}</span>` : ''}${m && m.pt ? `<span class="fx-chip">${ctx.num(m.pt, 2)}% do Ibovespa</span>` : ''}<button type="button" class="fx-chip ${fav ? 'on' : ''}" id="ac-fav" aria-pressed="${fav}">${fav ? '★ Na minha lista' : '☆ Acompanhar'}</button>${X.e ? `<span class="small muted fx-ref">Balanço até ${ctx.dBR(X.e.ref)}${X.e.fin ? ' · empresa financeira: EV, EBITDA e dívida não se aplicam' : ''}</span>` : ''}</div>
            <nav class="fx-abas" aria-label="Seções da ação">${ABAS.map(([k, t]) => `<a href="${vai(X.tk, k)}" data-aba="${k}" class="${X.aba === k ? 'on' : ''}" ${X.aba === k ? 'aria-current="page"' : ''}>${t}</a>`).join('')}</nav></section>`;
    }
    function metricas(ctx, X) {
        const e = X.eu, S = X.E.filter(z => z.setor === e.setor), med = k => Q.mediana(S.map(z => z[k]));
        const mt = k => { const [, n, , s] = Q.MK[k], v = e[k], q = med(k), ok = s && v != null && q != null && Math.abs(v - q) > Math.abs(q) * .05 && !(s < 0 && v < 0) ? (s > 0 ? v > q : v < q) : null; return `<div class="fx-m"><span>${n}</span><b class="${ok == null ? '' : ok ? 'pos' : 'neg'}">${Q.fmt(ctx, k, v)}</b><em>${Q.fmt(ctx, k, q)}</em></div>`; };
        const g = (t, ks) => `<section class="panel">${U.h2(t, 'mediana do setor')}${ks.map(mt).join('')}</section>`;
        return `<div class="fx-gr">${g('Preço', ['pl', 'pvp', 'evebit', 'evebitda'])}${g('Lucro', ['roe', 'roic', 'ml', 'cagr'])}${g('Dívida e dividendos', ['dlebitda', 'dlpl', 'dy', 'payout'])}<section class="panel">${U.h2('Receita e lucro', 'por ano')}${Q.barras(ctx, X.D.anual.map(a => Object.assign({ rot: String(a.ano) }, a)), ['receita', 'lucro'], ['var(--pro-ch-bench, #5B9DFF)', 'var(--pro-primary, var(--gold))'], 'Receita e lucro por ano', 230, 120)}<div class="small muted">${Q.leg('var(--pro-ch-bench, #5B9DFF)', 'Receita')}${Q.leg('var(--pro-primary, var(--gold))', 'Lucro')}</div></section></div>
            <p class="small muted" style="margin:0">Verde: melhor que a mediana das ${S.length} empresas do setor na CVM. Vermelho: pior. Sem cor: parecido ou sem comparação.</p>`;
    }
    function resumo(ctx, X) {
        const m = X.m, P = posicao(ctx, X), pts = X.e && window.LXPRO_PONTOS ? window.LXPRO_PONTOS(ctx, X.eu, X.D) : null, li = (t, L, v, c) => `<section class="panel">${U.h2(t)}${L.length ? `<ul class="fx-ul ${c}">${L.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="small muted">${v}</p>`}</section>`;
        const ins = X.e && ctx.PUB.ins && ctx.PUB.ins.empresas ? X.e.tks.map(t => ctx.PUB.ins.empresas[t]).find(Boolean) : null, ms = ((ins && ins.meses) || []).slice(0, 4), PV = proventos(ctx, X), ult = PV.L.find(p => p.com <= ctx.hoje());
        return `<div class="fx-2"><section class="panel"><div class="fx-gbar">${U.seg('gp', [['21', '1M'], ['63', '3M'], ['126', '6M'], ['252', '1A']], ctx.cache.acPer || (window.innerWidth <= 860 ? '63' : '126'), 'Período do gráfico')}<span class="fx-legg"><i style="background:var(--pro-info, #5B9DFF)"></i>média 50</span><span class="fx-legg"><i style="background:var(--pro-warn, #F5B83D)"></i>média 200</span></div><div class="fx-tip small" id="ac-tip" aria-live="off">&nbsp;</div><div class="fx-vel" id="ac-graf"><div class="sk sk-alto"></div></div><p class="small muted fx-n" id="ac-gn"></p></section>
            <div class="fx"><section class="panel">${U.h2('Sua posição')}${P.qtd ? kv('Quantidade', `<span class="pv">${ctx.num(P.qtd, P.qtd % 1 ? 4 : 0)}</span>`) + kv('Preço médio', `<span class="pv">${ctx.brlFixo(P.pm)}</span>`) + kv('Valor hoje', `<span class="pv">${P.val != null ? ctx.brlFixo(P.val) : '—'}</span>`) + kv('Resultado', U.sg(ctx, P.res != null ? P.res * 100 : null), U.cl(P.res)) : `<p class="small muted">Você não tem ${ctx.esc(X.tk)} na carteira.</p>`}</section>
            ${m ? `<section class="panel">${U.h2('Onde está o preço')}${kv('No ano (mín. e máx.)', `${ctx.num(m.mn, 2)} a ${ctx.num(m.mx, 2)}`)}<div class="fx-pos" role="img" aria-label="Preço a ${Math.round((m.p - m.mn) / ((m.mx - m.mn) || 1) * 100)}% do caminho entre a mínima e a máxima do ano"><i style="left:${Math.min(100, Math.max(0, (m.p - m.mn) / ((m.mx - m.mn) || 1) * 100)).toFixed(0)}%"></i></div>${[['Na semana', m.s1], ['No mês', m.m1], ['Em 3 meses', m.m3], ['Em 1 ano', m.a1], ['Contra a média de 200', m.mm200]].map(([n, v]) => kv(n, U.sg(ctx, v, 1), U.cl(v))).join('')}${m.vr ? kv('Volume do dia', ctx.num(m.vr, 1) + 'x a média') : ''}${m.ifr != null ? kv('IFR de 14 dias', m.ifr) : ''}<p class="small muted fx-n">Variações já com os proventos.</p></section>` : ''}</div></div>
            ${X.e ? metricas(ctx, X) : ''}
            ${pts ? `<div class="fx-gr fx-gr2">${li('Pontos fortes', pts.bons, 'Nenhum destaque pelas regras.', 'bom')}${li('Pontos de atenção', pts.aten, 'Nenhum alerta pelas regras.', 'ruim')}</div>` : ''}
            <div class="fx-gr fx-gr2"><section class="panel">${U.h2('Manchetes', 'arquivo do site')}<div id="ac-man"><p class="small muted">Carregando…</p></div></section>
            <section class="panel">${U.h2('Donos e diretores', 'CVM, com cerca de um mês de atraso')}${ms.length ? ms.map(x => { const v = x.compras - x.vendas; return kv(x.mes.split('-').reverse().join('/'), `${v >= 0 ? 'compraram' : 'venderam'} ${Math.abs(v) >= 1e5 ? U.mi(ctx, Math.abs(v)) : 'R$ ' + ctx.num(Math.abs(v), 0)}`, U.cl(v)); }).join('') + '<p class="small muted fx-n">Compras menos vendas de controladores, conselheiros e diretores no mês.</p>' : '<p class="small muted">Sem compra ou venda informada nos últimos meses.</p>'}${ult ? kv('Último provento', `R$ ${ctx.num(ult.v, ult.v < 1 ? 3 : 2)} em ${ctx.dBR(ult.com)}`) : ''}</section></div>
            ${X.R ? Q.metodo(X.R) : ''}`;
    }
    // proventos da B3 do código aberto, somados por data-com
    function proventos(ctx, X) {
        const l = ((ctx.PUB.acap && ctx.PUB.acap.acoes) || {})[X.tk] || [], g = new Map();
        l.forEach(p => { const k = (p.com || '') + (p.pag || ''), a = g.get(k) || { com: p.com, pag: p.pag, v: 0, t: new Set() }; a.v += p.valor || 0; a.t.add({ dividendo: 'dividendo', jcp: 'JCP' }[p.tipo] || p.nome || 'rendimento'); g.set(k, a); });
        return { L: [...g.values()].filter(p => p.com).sort((a, b) => b.com.localeCompare(a.com)) };
    }
    function dividendos(ctx, X) {
        const { L } = proventos(ctx, X), hoje = ctx.hoje(), fut = L.filter(p => p.pag && p.pag >= hoje).sort((a, b) => a.pag.localeCompare(b.pag)), P = posicao(ctx, X), an = (X.D && X.D.dpa_anual) || [], mx = Math.max(...an.map(a => a.dpa || 0), 1e-9);
        const dado = (n, v, s) => `<div class="panel kpi"><div><div class="lbl">${n}</div><div class="val">${v}</div><div class="sub">${s}</div></div></div>`;
        return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${dado('Pago em 12 meses', X.e ? Q.pc(ctx, X.e.dy) : '—', 'do preço da ação')}${dado('Do lucro', X.e ? Q.pc(ctx, X.e.payout) : '—', 'foi pago em 12 meses')}${dado('Próximo pagamento', fut[0] ? ctx.dBR(fut[0].pag) : '—', fut[0] ? `R$ ${ctx.num(fut[0].v, 3)} por ação` : 'nada marcado')}${P.qtd && fut.length ? dado('Você recebe', `<span class="pv">${ctx.brlFixo(fut.filter(p => p.com < hoje).reduce((a, p) => a + p.v * P.qtd, 0))}</span>`, 'já marcado, antes do imposto, pela quantidade de hoje') : ''}</div>
            <div class="fx-gr fx-gr2"><section class="panel">${U.h2('Por ação, ano a ano', 'pago, CVM e B3')}${an.length ? an.map(a => `<div class="fx-set fx-anos"><span class="num">${a.ano}</span><span class="bx"><i style="width:${Math.max(1, (a.dpa || 0) / mx * 100).toFixed(1)}%;background:var(--pro-primary, var(--gold))"></i></span><b class="num">R$ ${ctx.num(a.dpa || 0, 2)}</b></div>`).join('') : '<p class="small muted">Sem histórico anual para este código.</p>'}</section>
            <section class="panel" style="overflow-x:auto">${U.h2('Anunciados', 'B3, antes do imposto')}${L.length ? `<table><thead><tr><th>Data-com</th><th>Pagamento</th><th>Tipo</th><th class="r">Por ação</th></tr></thead><tbody>${L.slice(0, 24).map(p => `<tr><td class="num">${ctx.dBR(p.com)}${p.com >= hoje ? ' <span class="small pos">ainda dá direito</span>' : ''}</td><td class="num">${p.pag ? ctx.dBR(p.pag) : 'a definir'}</td><td class="small">${ctx.esc([...p.t].join(' e '))}</td><td class="r num">R$ ${ctx.num(p.v, 4)}</td></tr>`).join('')}</tbody></table><p class="small muted fx-n">Quem tinha a ação no fim da data-com recebe. O JCP tem 17,5% de imposto retido.</p>` : '<p class="small muted">Nenhum provento na lista da B3 para este código.</p>'}</section></div>`;
    }
    function minha(ctx, X) {
        const P = posicao(ctx, X), T = ctx.tipos || {};
        if (!P.movs.length) return `<section class="panel"><div class="empty">Nenhum lançamento de ${ctx.esc(X.tk)}.<br><a class="btn btn-gold" style="margin-top:12px" href="#/movimentacoes?novo=compra&cod=${encodeURIComponent(X.tk)}">Lançar uma compra</a></div></section>`;
        const c = (n, v, s) => `<div class="panel kpi"><div><div class="lbl">${n}</div><div class="val"><span class="pv">${v}</span></div><div class="sub">${s || '&nbsp;'}</div></div></div>`;
        return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">${c('Quantidade', P.qtd ? ctx.num(P.qtd, P.qtd % 1 ? 4 : 0) : 'zerada')}${c('Preço médio', P.pm ? ctx.brlFixo(P.pm) : '—', P.custo ? 'custo ' + `<span class="pv">${ctx.brlFixo(P.custo)}</span>` : '')}${c('Valor hoje', P.val != null ? ctx.brlFixo(P.val) : '—', P.res != null ? `<span class="${U.cl(P.res)}">${U.sg(ctx, P.res * 100)}</span>` : '')}${c('Proventos em 12 meses', ctx.brlFixo(P.prov12), P.custo && P.prov12 ? ctx.num(P.prov12 / P.custo * 100, 1) + '% do que você pagou' : '')}</div>
            <section class="panel" style="overflow-x:auto">${U.h2('Lançamentos', `<a href="#/ativo?id=${encodeURIComponent(P.L[0].id)}">ficha completa</a> · <a href="#/movimentacoes?ativo=${encodeURIComponent(P.L[0].id)}">editar</a>`)}<table><thead><tr><th>Data</th><th>Tipo</th><th class="r">Quant.</th><th class="r">Preço</th><th class="r">Valor</th></tr></thead><tbody>${P.movs.slice(0, 40).map(m => { const v = m.valor != null ? Number(m.valor) : Number(m.quantidade || 0) * Number(m.preco || 0); return `<tr><td class="num">${ctx.dBR(m.data)}</td><td>${ctx.esc(T[m.tipo] || m.tipo)}</td><td class="r num pv">${m.quantidade != null ? ctx.num(Number(m.quantidade), Number(m.quantidade) % 1 ? 4 : 0) : '—'}</td><td class="r num pv">${m.preco != null ? ctx.num(Number(m.preco), 2) : '—'}</td><td class="r num pv">${ctx.brlFixo(v)}</td></tr>`; }).join('')}</tbody></table></section>`;
    }
    function comparar(ctx, X) {
        const pares = X.E.filter(z => z.tk !== X.e.tk && U.setorDe(z.tk, z) === X.setor && (z.liq || 0) >= 1e6).sort((a, b) => (b.mcap || 0) - (a.mcap || 0));
        const c = ctx.cache.acCmp && ctx.cache.acCmp.de === X.e.tk ? ctx.cache.acCmp : (ctx.cache.acCmp = { de: X.e.tk, L: pares.slice(0, 3).map(z => z.tk) });
        const sel = [X.eu, ...c.L.map(t => X.E.find(z => z.tk === t || z.tks.includes(t))).filter(Boolean)], S = X.E.filter(z => z.setor === X.e.setor), cot = z => X.A[z.tk] || {};
        const lin = (n, f, best) => `<tr><td>${n}</td>${sel.map((z, i) => `<td class="r num ${best === i ? 'fx-best' : ''}">${f(z)}</td>`).join('')}`;
        return `<section class="panel"><div class="fx-chips">${c.L.map(t => `<button type="button" class="fx-chip on" data-tira="${ctx.esc(t)}" aria-label="Tirar ${ctx.esc(t)}">${ctx.esc(t)} ✕</button>`).join('')}${pares.filter(z => !c.L.includes(z.tk)).slice(0, 6).map(z => `<button type="button" class="fx-chip" data-poe="${ctx.esc(z.tk)}">+ ${ctx.esc(z.tk)}</button>`).join('')}<form id="ac-cmp" class="fx-busca" autocomplete="off"><input id="ac-cmp-i" list="fu-tk-l" maxlength="8" placeholder="Outra ação" aria-label="Comparar com outra ação"><button class="btn btn-ghost" type="submit">Pôr</button></form></div></section>
            <section class="panel" style="overflow-x:auto"><table class="fx-cmp"><thead><tr><th></th>${sel.map(z => `<th class="r"><a href="${vai(z.tk)}" class="mono">${ctx.esc(z.tk)}</a><div class="small muted">${ctx.esc(U.nomeDe(z.tk, z))}</div></th>`).join('')}<th class="r small muted">Mediana<br>do setor</th></tr></thead><tbody>
                ${lin('Cotação', z => 'R$ ' + ctx.num(cot(z).p || z.preco, 2))}<td></td></tr>${[['d1', 'No dia'], ['m1', 'No mês'], ['a1', 'Em 1 ano']].map(([k, n]) => lin(n, z => `<span class="${U.cl(cot(z)[k])}">${U.sg(ctx, cot(z)[k], 1)}</span>`) + '<td></td></tr>').join('')}
                ${Q.MET.map(([k, n, , s]) => { const vs = sel.map(z => z[k]), ok = vs.filter(v => v != null && (s > 0 || v > 0)), b = s && ok.length > 1 ? vs.indexOf(s > 0 ? Math.max(...ok) : Math.min(...ok)) : -1; return lin(n, z => Q.fmt(ctx, k, z[k]), b) + `<td class="r num muted">${Q.fmt(ctx, k, Q.mediana(S.map(z => z[k])))}</td></tr>`; }).join('')}</tbody></table>
                <p class="small muted fx-n">Destaque: o melhor número da linha (menor é melhor em preço e dívida). Mediana das ${S.length} empresas do setor na CVM.</p></section>`;
    }

    /* ---------- gráfico ---------- */
    async function velas(ctx, X) {
        const c = ctx.cache.velas = ctx.cache.velas || {}, g = c[X.tk]; if (g && Date.now() - g.lido < 5 * 6e4) return g;
        const s = X.tk + '.SA', r = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: [s], velas: true, anos: 2 } }).catch(() => null), v = r && r.data && r.data.velas && r.data.velas[s];
        let L = null, soLinha = false; if (v && v.length > 1) L = v;
        else {   // função ainda sem as velas: linha com os fechamentos
            const h = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: [s], historico: true, diario: true, anos: 2 } }).catch(() => null), H = h && h.data && h.data.historico && h.data.historico[s];
            if (H) { L = Object.keys(H).sort().map(d => [d, H[d], H[d], H[d], H[d], 0]); soLinha = true; }
        }
        if (!L || L.length < 2) return null; return c[X.tk] = { lido: Date.now(), L, soLinha };
    }
    function desenhar(ctx, X, V, el, tip) {
        const cel = window.innerWidth <= 860, per = +(ctx.cache.acPer || (cel ? 63 : 126)), n = Math.min(per, V.L.length), F = V.L.map(b => b[4]), K = V.L.slice(-n), W = el.clientWidth; if (W < 50) return;
        const temVol = K.some(b => b[5]), H = cel ? 300 : 470, Hv = temVol ? (cel ? 46 : 64) : 0, Hp = H - Hv - 34, dir = 50, PW = W - dir, mm = w => K.map((_, i) => { const k = F.length - n + i; return k + 1 >= w ? F.slice(k + 1 - w, k + 1).reduce((a, b) => a + b, 0) / w : null; });
        const m50 = mm(50), m200 = mm(200), vs = [...K.map(b => b[2]), ...K.map(b => b[3]), ...m50, ...m200].filter(v => v != null), hi = Math.max(...vs), lo = Math.min(...vs), x = i => (i + .5) / n * PW, y = v => 10 + (hi - v) / ((hi - lo) || 1) * (Hp - 20), vm = Math.max(...K.map(b => b[5]), 1), bw = Math.max(1, PW / n * .64), f = v => ctx.num(v, 2);
        const lin = (a, k) => { const p = a.map((v, i) => v == null ? null : x(i).toFixed(1) + ' ' + y(v).toFixed(1)).filter(Boolean); return p.length > 1 ? `<path d="M${p.join('L')}" stroke="${k}" stroke-width="1.6"/>` : ''; };
        const idx = d => K.findIndex(b => b[0] >= d), dentro = d => d >= K[0][0] && d <= K[n - 1][0], marca = (i, l, k, t, dy) => `<g><title>${t}</title><circle cx="${x(i).toFixed(1)}" cy="${Hp + 4 - dy}" r="8" fill="var(--panel, #0D1219)" stroke="${k}"/><text x="${x(i).toFixed(1)}" y="${Hp + 8 - dy}" text-anchor="middle" font-size="10" font-weight="700" fill="${k}">${l}</text></g>`;
        const PV = proventos(ctx, X).L.filter(p => dentro(p.com)), rs = ctx.cache.resu && X.e ? (ctx.cache.resu.resultados || []).find(r => r.tk === X.e.tk && r.receb && dentro(r.receb.slice(0, 10))) : null, P = posicao(ctx, X), meus = P.movs.filter(m => ['compra', 'venda'].includes(m.tipo) && dentro(m.data) && m.preco != null);
        const ms = K.map((b, i) => [b[0].slice(0, 7), i]).filter((q, i, a) => i && q[0] !== a[i - 1][0]), pula = Math.ceil(ms.length / (cel ? 5 : 12)), u = K[n - 1];
        el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Preço de ${ctx.esc(X.tk)} em ${n} pregões: de R$ ${f(K[0][4])} a R$ ${f(u[4])}">
            ${[0, 1, 2, 3, 4].map(i => lo + (hi - lo) * i / 4).map(v => `<line x1="0" x2="${PW}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)"/>${Math.abs(y(v) - y(u[4])) < 16 ? '' : `<text x="${PW + 6}" y="${(y(v) + 4).toFixed(1)}" class="e">${f(v)}</text>`}`).join('')}
            ${ms.filter((_, i) => i % pula === 0).map(([k, i]) => `<text x="${x(i).toFixed(1)}" y="${H - 4}" class="e" text-anchor="middle">${MESES[+k.slice(5) - 1]}${k.slice(5) === '01' ? '/' + k.slice(2, 4) : ''}</text>`).join('')}
            ${V.soLinha ? `<path d="M${K.map((b, i) => x(i).toFixed(1) + ' ' + y(b[4]).toFixed(1)).join('L')}" stroke="var(--pro-primary, var(--gold))" stroke-width="2"/>` : K.map((b, i) => { const c = b[4] >= b[1] ? 'var(--pos)' : 'var(--neg)', a = Math.min(y(b[1]), y(b[4])); return `<line x1="${x(i).toFixed(1)}" x2="${x(i).toFixed(1)}" y1="${y(b[2]).toFixed(1)}" y2="${y(b[3]).toFixed(1)}" stroke="${c}"/><rect x="${(x(i) - bw / 2).toFixed(1)}" y="${a.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Math.abs(y(b[1]) - y(b[4]))).toFixed(1)}" fill="${c}"/>${temVol ? `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(H - 20 - b[5] / vm * (Hv - 8)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(b[5] / vm * (Hv - 8)).toFixed(1)}" fill="${c}" opacity=".42"/>` : ''}`; }).join('')}
            ${lin(m200, 'var(--pro-warn, #F5B83D)')}${lin(m50, 'var(--pro-info, #5B9DFF)')}
            ${P.pm && P.pm < hi && P.pm > lo ? `<line x1="0" x2="${PW}" y1="${y(P.pm).toFixed(1)}" y2="${y(P.pm).toFixed(1)}" stroke="var(--pro-ch-infl, #A78BFA)" stroke-dasharray="6 4"/>` : ''}
            ${PV.map(p => marca(idx(p.com), 'D', 'var(--pro-primary, var(--gold))', `Data-com ${ctx.dBR(p.com)}: R$ ${ctx.num(p.v, 3)} por ação`, 0)).join('')}${rs ? marca(idx(rs.receb.slice(0, 10)), 'B', 'var(--pro-ch-infl, #A78BFA)', `Balanço entregue em ${ctx.dBR(rs.receb.slice(0, 10))}`, 20) : ''}
            ${meus.map(m => { const i = idx(m.data), c = m.tipo === 'compra', yy = y(Math.min(hi, Math.max(lo, +m.preco))); return `<g><title>${c ? 'Sua compra' : 'Sua venda'} em ${ctx.dBR(m.data)}</title><path d="M${x(i).toFixed(1)} ${(yy + (c ? 3 : -3)).toFixed(1)}l-6 ${c ? 10 : -10}h12z" fill="${c ? 'var(--pos)' : 'var(--neg)'}" stroke="#fff"/></g>`; }).join('')}
            <rect x="${PW + 1}" y="${(y(u[4]) - 10).toFixed(1)}" width="${dir - 1}" height="20" rx="3" fill="var(--pro-primary, var(--gold))"/><text x="${PW + 6}" y="${(y(u[4]) + 4).toFixed(1)}" class="u">${f(u[4])}</text><line id="ac-mira" y1="0" y2="${H - 20}" stroke="var(--muted)" stroke-dasharray="3 3" visibility="hidden"/></svg>`;
        const mostra = i => { const b = K[i], ant = V.L[V.L.length - n + i - 1], v = ant ? (b[4] / ant[4] - 1) * 100 : null; tip.innerHTML = `<b>${ctx.dBR(b[0])}</b> ${V.soLinha ? 'fechou' : `abriu ${f(b[1])} · máx. ${f(b[2])} · mín. ${f(b[3])} · fechou`} <b>${f(b[4])}</b> <span class="${U.cl(v)}">${U.sg(ctx, v)}</span>${b[5] ? ` · ${ctx.num(b[5] / 1e6, 1)} mi de ações` : ''}`; };
        mostra(n - 1); const svg = el.firstElementChild, mira = svg.querySelector('#ac-mira');
        const mv = ev => { const r = svg.getBoundingClientRect(), i = Math.min(n - 1, Math.max(0, Math.floor((ev.clientX - r.left) / r.width * W / PW * n))); mira.setAttribute('x1', x(i)); mira.setAttribute('x2', x(i)); mira.setAttribute('visibility', 'visible'); mostra(i); };
        svg.addEventListener('pointermove', mv); svg.addEventListener('pointerdown', mv); svg.addEventListener('pointerleave', () => { mira.setAttribute('visibility', 'hidden'); mostra(n - 1); });
        ctx.$('ac-gn').innerHTML = `${PV.length ? '<b style="color:var(--pro-primary, var(--gold))">D</b> data-com de provento. ' : ''}${rs ? '<b style="color:var(--pro-ch-infl, #A78BFA)">B</b> balanço entregue. ' : ''}${meus.length ? '▲▼ suas compras e vendas. ' : ''}${P.pm ? 'Linha tracejada: seu preço médio. ' : ''}Preço de tela, sem descontar proventos.`;
    }

    MODS.push({
        id: 'fundamentos',
        async html(ctx) {
            const X = await dados(ctx); ctx.cache.acX = X; const sem = t => `<section class="panel"><div class="empty">${t}</div></section>`;
            const semCvm = `${ctx.esc(X.tk)} não tem balanço na base que o robô lê da CVM${X.m ? '. O gráfico, os dividendos e a sua posição continuam nas outras abas.' : '. Confira o código: aqui entram só ações da B3.'}`;
            const corpo = X.aba === 'resumo' ? (X.m || X.e ? '' : sem(semCvm)) + resumo(ctx, X) : X.aba === 'dividendos' ? dividendos(ctx, X) : X.aba === 'posicao' ? minha(ctx, X) : !X.e ? sem(semCvm) : X.aba === 'balancos' ? Q.balancosCorpo(ctx, X.E, X.eu, X.D) + dupont(ctx, X) + Q.metodo(X.R) : X.aba === 'justo' ? Q.valorCorpo(ctx, X.eu) : comparar(ctx, X);
            return `<div class="page-h"><h1>Análises<span class="dot">·</span><em>Página da ação</em></h1></div><div class="fx" id="fx-acao">${topo(ctx, X)}${corpo}</div>`;
        },
        ligar(ctx) {
            const raiz = ctx.$('fx-acao'), X = ctx.cache.acX, $ = ctx.$; if (!raiz || !X) return;
            const achar = q => { const t = q.trim().toUpperCase(); if (X.A[t] || X.E.some(e => e.tks.includes(t))) return t; const n = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), a = Object.values(X.A).find(z => n(z.nome).startsWith(n(t))) || Object.values(X.A).find(z => n(z.nome).includes(n(t))); return a ? a.t : t.replace(/[^A-Z0-9]/g, '').slice(0, 8); };
            const ab = raiz.querySelector('.fx-abas .on'); if (ab) ab.parentElement.scrollLeft = Math.max(0, ab.offsetLeft - 60);
            $('ac-form').onsubmit = e => { e.preventDefault(); const v = $('fu-tk').value; if (v.trim()) location.hash = vai(achar(v), X.aba); };
            raiz.querySelectorAll('[data-aba]').forEach(a => a.onclick = e => { e.preventDefault(); history.replaceState(null, '', vai(X.tk, a.dataset.aba)); ctx.render(); });
            $('ac-fav').onclick = () => { const L = ctx.favoritos.lista(); if (L.some(x => x.cod === X.tk)) { ctx.PREFS.favoritos = L.filter(x => x.cod !== X.tk); ctx.DB.fav = null; ctx.salvarPrefs(); } else ctx.favoritos.add(X.tk, ''); ctx.render(); };
            Q.valorLigar(ctx);
            const cm = $('ac-cmp'); if (cm) { const c = ctx.cache.acCmp, poe = t => { if (t && t !== X.e.tk && !c.L.includes(t)) c.L = [...c.L, t].slice(-4); ctx.render(); }; raiz.querySelectorAll('[data-tira]').forEach(b => b.onclick = () => { c.L = c.L.filter(t => t !== b.dataset.tira); ctx.render(); }); raiz.querySelectorAll('[data-poe]').forEach(b => b.onclick = () => poe(b.dataset.poe)); cm.onsubmit = e => { e.preventDefault(); const t = achar($('ac-cmp-i').value), z = X.E.find(q => q.tks.includes(t)); if (z) poe(z.tk); else ctx.aviso('Não achei essa empresa na base da CVM.', false); }; }
            if (X.m) U.vivo(ctx, X.B, [X.tk]).then(n => { if (!n || !raiz.isConnected) return; $('ac-p').textContent = 'R$ ' + ctx.num(X.m.p, 2); $('ac-v').textContent = U.sg(ctx, X.m.d1); $('ac-v').className = 'num ' + U.cl(X.m.d1); $('ac-em').textContent = U.quandoTxt(ctx, X.B); });
            const man = $('ac-man'); if (man) (ctx.cache.manA ? Promise.resolve(ctx.cache.manA) : pub('manchetes-acoes')).then(j => { ctx.cache.manA = j; if (!man.isConnected) return; const T = X.e ? X.e.tks : [X.tk], vis = new Set(), L = T.flatMap(t => ((j && j.acoes) || {})[t] || []).filter(x => !vis.has(x.t) && vis.add(x.t)).sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h)).slice(0, 6);
                man.innerHTML = L.length ? L.map(x => `<div class="fx-man"><span class="num">${U.dm(x.d)} ${ctx.esc(x.h)}</span><div>${/^https:\/\//.test(x.u || '') ? `<a href="${ctx.esc(x.u)}" target="_blank" rel="noopener noreferrer">${ctx.esc(x.t)}</a>` : ctx.esc(x.t)} <small class="muted">${ctx.esc(x.f)}</small></div></div>`).join('') : '<p class="small muted">Nenhuma manchete desta empresa no arquivo (desde novembro).</p>'; });
            const g = $('ac-graf'); if (!g) return; let V = null; const des = () => { if (V && g.isConnected) desenhar(ctx, X, V, g, $('ac-tip')); };
            Promise.all([velas(ctx, X), ctx.cache.resu ? null : pub('fundamentos/resultados').then(r => { ctx.cache.resu = r; })]).then(([v]) => { if (!g.isConnected) return; V = v; if (!v) { g.innerHTML = '<div class="empty">Sem gráfico para este código agora.</div>'; $('ac-tip').textContent = ''; return; } des(); });
            raiz.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { ctx.cache.acPer = b.dataset.gp; raiz.querySelectorAll('[data-gp]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); des(); });
            let larg = g.clientWidth, t = 0; if (window.ResizeObserver) new ResizeObserver(() => { if (!g.clientWidth || g.clientWidth === larg) return; larg = g.clientWidth; clearTimeout(t); t = setTimeout(des, 120); }).observe(g);
        }
    });
    function dupont(ctx, X) {
        const P = window.LXPRO_PONTOS && window.LXPRO_PONTOS(ctx, X.eu, X.D); if (!P || !P.dup.length) return '';
        const pc = v => v == null || !isFinite(v) ? '—' : ctx.num(v * 100, 1) + '%';
        return `<section class="panel" style="overflow-x:auto">${U.h2('De onde vem o ROE', 'DuPont')}<table><thead><tr><th>Ano</th><th class="r">Margem líquida</th><th class="r">× Giro do ativo</th><th class="r">× Alavancagem</th><th class="r">= ROE</th></tr></thead><tbody>${P.dup.map(x => `<tr><td class="num">${x.ano}</td><td class="r num">${pc(x.m)}</td><td class="r num">${x.g != null ? ctx.num(x.g, 2) + 'x' : '—'}</td><td class="r num">${x.al != null ? ctx.num(x.al, 2) + 'x' : '—'}</td><td class="r num"><b>${pc(x.roe)}</b></td></tr>`).join('')}</tbody></table><p class="small muted fx-n">Mostra se o retorno vem de margem, de vender mais com os mesmos ativos ou de dívida.</p></section>`;
    }
})();

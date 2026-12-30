/* Lectnex PRO · Carteira: Rentabilidade (ano × mês contra CDI e IPCA), Análise da carteira (nota por pilar com diagnóstico),
   Metas (patrimônio, ativo e renda mensal), painel de renda passiva e destaques das posições.
   Tudo calculado no aparelho a partir das suas movimentações; CDI e IPCA do Banco Central (via serieCarteira do pro.js). */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const RV = ['acao', 'fii', 'etf', 'bdr', 'acao_us', 'etf_us', 'reit', 'cripto'], EXT = ['acao_us', 'etf_us', 'reit'];
    const RF = ['tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf', 'caixa'];
    const PROV = ['dividendo', 'jcp', 'rendimento'];
    const cab = (t, s) => `<div class="page-h"><h1>Carteira<span class="dot">·</span><em>${t}</em></h1>${s ? `<p class="muted small" style="margin:4px 0 0">${s}</p>` : ''}</div>`;
    const pc = (v, d = 2) => { if (v == null || !isFinite(v)) return '—'; if (Math.abs(v) < 0.5 * Math.pow(10, -d - 2)) v = 0; return `${v > 0 ? '+' : ''}${(v * 100).toFixed(d).replace('.', ',')}%`; };
    const cor = v => v == null || Math.abs(v) < 5e-5 ? '' : v > 0 ? 'pos' : 'neg';
    const mesK = d => d.slice(0, 7);
    const somaObj = o => Object.values(o).reduce((a, b) => a + b, 0);

    /* proventos por mês e por ativo, do bloco da tela: Brasil em reais, EUA em dólar (os dois nunca somam).
       Fora das telas com bloco, ativos em dólar entram convertidos pelo dólar de hoje. */
    function proventos(ctx) {
        const B = ctx.bloco ? ctx.bloco() : null, usd = B === 'US' ? 1 : ctx.usdbrl() || 0, porMes = {}, porAtivo12 = {}, h = ctx.hoje(), lim = new Date(Date.now() - 365 * 864e5).toLocaleDateString('sv-SE', ctx.BRT);
        ctx.DB.movs.filter(m => PROV.includes(m.tipo) && m.data <= h).forEach(m => {
            const a = ctx.ativoPor(m.ativo_id); if (B && (a && a.moeda === 'USD' ? 'US' : 'BR') !== B) return;
            const v = Number(m.valor || 0) * (a && a.moeda === 'USD' ? usd : 1); if (!(v > 0)) return;
            porMes[mesK(m.data)] = (porMes[mesK(m.data)] || 0) + v;
            if (m.data > lim) { const k = a ? a.codigo : '?'; porAtivo12[k] = (porAtivo12[k] || 0) + v; }
        });
        const meses12 = []; for (let i = 11; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); meses12.push(d.toLocaleDateString('sv-SE').slice(0, 7)); }
        const tot12 = meses12.reduce((x, k) => x + (porMes[k] || 0), 0);
        return { porMes, porAtivo12, meses12, tot12, media12: tot12 / 12 };
    }

    /* ---------- renda passiva (entra na página Dividendos) ---------- */
    function proventosHTML(ctx) {
        const P = proventos(ctx); if (!Object.keys(P.porMes).length) return '';
        const { brl, esc, num } = ctx, metaR = ctx.bloco && ctx.bloco() === 'US' ? 0 : Number((ctx.PREFS.metaRenda || 0)), pctMeta = metaR ? Math.min(100, P.media12 / metaR * 100) : 0;
        const dist = Object.entries(P.porAtivo12).sort((a, b) => b[1] - a[1]), top = dist.slice(0, 8), resto = dist.slice(8).reduce((x, [, v]) => x + v, 0);
        const anos = [...new Set(Object.keys(P.porMes).map(k => k.slice(0, 4)))].sort().reverse().slice(0, 4);
        const linhaAno = y => { const vs = MES.map((_, i) => P.porMes[`${y}-${String(i + 1).padStart(2, '0')}`] || 0), t = vs.reduce((a, b) => a + b, 0), n = vs.filter(v => v > 0).length;
            return `<tr><td class="num"><b>${y}</b></td>${vs.map(v => `<td class="r num small ${v ? '' : 'muted'}">${v ? num(v, 2) : '–'}</td>`).join('')}<td class="r num small">${num(n ? t / (y === ctx.hoje().slice(0, 4) ? +ctx.hoje().slice(5, 7) : 12) : 0, 2)}</td><td class="r num"><b class="pv">${brl(t)}</b></td></tr>`; };
        return `<div class="grid g2" style="margin-top:14px">
            <div class="panel"><h2>Renda passiva <span class="src">ÚLTIMOS 12 MESES</span></h2>
                <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:baseline"><div><div class="muted small">Média mensal</div><div class="num pv gold" style="font-size:22px;font-weight:700">${brl(P.media12)}</div></div>
                <div><div class="muted small">Total em 12 meses</div><div class="num pv" style="font-size:16px;font-weight:600">${brl(P.tot12)}</div></div></div>
                ${metaR ? `<div class="rb-bar" style="margin-top:10px;height:10px"><i style="width:${pctMeta.toFixed(1)}%"></i></div><div class="small" style="display:flex;justify-content:space-between;margin-top:4px"><span>${num(pctMeta, 1)}% da meta</span><span class="pv">meta ${brl(metaR)}/mês · faltam ${brl(Math.max(0, metaR - P.media12))}</span></div>`
                    : ctx.bloco && ctx.bloco() === 'US' ? `<p class="small muted" style="margin:10px 0 0">A meta de renda passiva vale para o bloco Brasil.</p>` : `<p class="small muted" style="margin:10px 0 0">Defina uma meta de renda mensal em <a href="#/metas">Metas</a> para acompanhar quanto falta.</p>`}
            </div>
            <div class="panel"><h2>De onde vem a renda <span class="src">12 MESES</span></h2>
                ${top.map(([k, v]) => `<div style="display:grid;grid-template-columns:5.5rem 1fr 4rem;gap:8px;align-items:center;margin:6px 0"><span class="mono small"><b>${esc(k)}</b></span><span class="rb-bar"><i style="width:${(v / P.tot12 * 100).toFixed(1)}%"></i></span><span class="r num small">${num(v / P.tot12 * 100, 1)}%</span></div>`).join('')}
                ${resto ? `<div class="small muted">Outros ${dist.length - 8} ativo(s): ${num(resto / P.tot12 * 100, 1)}%</div>` : ''}
            </div></div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Proventos por ano e mês <span class="src">${ctx.bloco && ctx.bloco() === 'US' ? 'US$' : 'R$'}</span></h2>
                <table class="tb-ano"><thead><tr><th>Ano</th>${MES.map(m => `<th class="r">${m}</th>`).join('')}<th class="r">Média</th><th class="r">Total</th></tr></thead><tbody>${anos.map(linhaAno).join('')}</tbody></table></div>`;
    }

    /* ---------- destaques das posições (entra em Investimentos) ---------- */
    function destaquesHTML(ctx) {
        const r = ctx.resumoPat(), L = r.linhas.filter(l => l.cst > 0 && l.pr != null).map(l => ({ c: l.a.codigo, v: l.val / l.cst - 1, val: l.val }));
        if (L.length < 2) return '';
        const ord = L.slice().sort((a, b) => b.v - a.v), lucro = L.filter(x => x.v > 0).length, m = ord[0], p = ord[ord.length - 1];
        return `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-bottom:14px">
            <div class="pc-k"><div class="muted small">Melhor posição</div><div class="num" style="font-size:16px;font-weight:700"><span class="mono">${ctx.esc(m.c)}</span> <span class="${cor(m.v)}">${pc(m.v)}</span></div></div>
            <div class="pc-k"><div class="muted small">Menor rentabilidade</div><div class="num" style="font-size:16px;font-weight:700"><span class="mono">${ctx.esc(p.c)}</span> <span class="${cor(p.v)}">${pc(p.v)}</span></div></div>
            <div class="pc-k"><div class="muted small">Posições no lucro</div><div class="num" style="font-size:16px;font-weight:700">${lucro} de ${L.length}</div><div class="rb-bar" style="margin-top:4px"><i style="width:${(lucro / L.length * 100).toFixed(0)}%;background:var(--pos)"></i></div><div class="small muted" style="margin-top:3px">${lucro} no lucro · ${L.length - lucro} no prejuízo</div></div>
            ${(() => { const op = oportunidades(ctx); return `<div class="pc-k"><div class="muted small">Abaixo do % ideal</div><div class="num" style="font-size:16px;font-weight:700">${op.length} ativo(s)</div><div class="small" style="margin-top:3px">${op.length ? op.slice(0, 4).map(l => `<a class="mono" href="#/ativo?id=${l.a.id}">${ctx.esc(l.a.codigo)}</a>`).join(' · ') : '<a href="#/ativos">Configurar % ideal</a>'}</div></div>`; })()}
        </div>`;
    }

    /* ---------- Rentabilidade ---------- */
    async function serie(ctx) {
        const B = ctx.bloco ? ctx.bloco() : null;
        if (ctx.cache.rtSerie && ctx.cache.rtSerie.b === B && Date.now() - ctx.cache.rtSerie.t < 10 * 6e4) return ctx.cache.rtSerie.v;
        const v = await ctx.serieCarteira(); ctx.cache.rtSerie = { b: B, t: Date.now(), v }; return v;
    }
    function acumula(lista, f) { let a = 1; lista.forEach(x => { a *= 1 + (f(x) || 0); }); return a - 1; }
    function graficoLinhas(series, meses) {
        const W = 720, H = 220, pad = 34, all = series.flatMap(s => s.v), mn = Math.min(0, ...all), mx = Math.max(0.01, ...all), n = meses.length;
        const X = i => pad + (W - pad - 8) * (n > 1 ? i / (n - 1) : 0), Y = v => 10 + (H - 30) * (1 - (v - mn) / (mx - mn || 1));
        const ticks = [mn, (mn + mx) / 2, mx];
        return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Rentabilidade acumulada da carteira, CDI e IPCA">
            ${ticks.map(t => `<line x1="${pad}" x2="${W - 8}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="var(--line)" stroke-dasharray="2 4"/><text x="${pad - 4}" y="${(Y(t) + 4).toFixed(1)}" fill="var(--muted)" font-size="13" text-anchor="end" font-family="JetBrains Mono, monospace">${(t * 100).toFixed(0)}%</text>`).join('')}
            <line x1="${pad}" x2="${W - 8}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line2)"/>
            ${series.map(s => `<polyline fill="none" stroke="${s.cor}" stroke-width="${s.w || 2}" ${s.tr ? 'stroke-dasharray="5 4"' : ''} points="${s.v.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"/>`).join('')}
            ${[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, a) => a.indexOf(v) === i).map(i => `<text x="${X(i).toFixed(1)}" y="${H - 4}" fill="var(--muted)" font-size="13" text-anchor="middle" font-family="JetBrains Mono, monospace">${meses[i].slice(5)}/${meses[i].slice(2, 4)}</text>`).join('')}
        </svg>
        <div class="small" style="display:flex;gap:14px;flex-wrap:wrap">${series.map(s => `<span><i style="display:inline-block;width:14px;height:3px;background:${s.cor};vertical-align:middle;margin-right:4px"></i>${s.nome} <b class="num ${cor(s.v[s.v.length - 1])}">${pc(s.v[s.v.length - 1])}</b></span>`).join('')}</div>`;
    }
    MODS.push({
        id: 'rentabilidade',
        async html(ctx) {
            if (!ctx.DB.movs.length) return cab('Rentabilidade') + '<div class="empty">Aparece quando houver movimentações lançadas.</div>';
            let S; try { S = await serie(ctx); } catch (e) { return cab('Rentabilidade') + `<div class="alert">Não foi possível montar o histórico: ${ctx.esc(e.message || e)}</div>`; }
            const { sm, H } = S; if (!sm || !sm.length) return cab('Rentabilidade') + '<div class="empty">Ainda sem histórico suficiente.</div>';
            const cdi = k => H.cdi[k], ipca = k => H.ipca[k], ult12 = sm.slice(-12), ultimo = sm[sm.length - 1];
            const tot = acumula(sm, x => x.r), c12 = acumula(ult12, x => x.r), cdiTot = acumula(sm, x => cdi(x.mes)), cdi12 = acumula(ult12, x => cdi(x.mes)), cdiM = cdi(ultimo.mes);
            const ipca12 = acumula(ult12, x => ipca(x.mes));
            const doCdi = (r, c) => c > 0 && r != null ? `${(r / c * 100).toFixed(0)}% do CDI` : 'CDI ainda não divulgado';
            const kpi = (rot, r, c, sub) => `<div class="pc-k"><div class="muted small">${rot}</div><div class="num ${cor(r)}" style="font-size:22px;font-weight:700;margin:2px 0">${pc(r)}</div><div class="small">${sub}</div><div class="small muted">CDI ${pc(c)} · ${doCdi(r, c)}</div></div>`;
            // ano × mês
            const anos = [...new Set(sm.map(x => x.mes.slice(0, 4)))].sort().reverse(), porMes = Object.fromEntries(sm.map(x => [x.mes, x]));
            let acumAte = {}; { let a = 1; sm.forEach(x => { a *= 1 + x.r; acumAte[x.mes.slice(0, 4)] = a - 1; }); }
            const celula = k => { const x = porMes[k]; if (!x) return '<td class="r muted small">–</td>';
                const c = cdi(k), bate = c != null && x.r >= c;
                return `<td class="r num small ${cor(x.r)}" title="CDI ${pc(c)}${x.estimado ? ' · parte dos preços estimada' : ''}" style="${bate ? 'background:rgba(0,180,162,.08)' : ''}">${pc(x.r)}${x.estimado ? '*' : ''}</td>`; };
            const linhas = anos.map(y => { const ms = sm.filter(x => x.mes.slice(0, 4) === y), ra = acumula(ms, x => x.r), ca = acumula(ms, x => cdi(x.mes));
                return `<tr><td class="num"><b>${y}</b></td>${MES.map((_, i) => celula(`${y}-${String(i + 1).padStart(2, '0')}`)).join('')}<td class="r num ${cor(ra)}"><b>${pc(ra)}</b><div class="muted small">CDI ${pc(ca)}</div></td><td class="r num ${cor(acumAte[y])}">${pc(acumAte[y])}</td></tr>`; }).join('');
            const jan = sm.slice(-60), base = jan.length;
            let a = 1, b = 1, c = 1; const sC = [], sD = [], sI = []; jan.forEach(x => { a *= 1 + x.r; b *= 1 + (cdi(x.mes) || 0); c *= 1 + (ipca(x.mes) || 0); sC.push(a - 1); sD.push(b - 1); sI.push(c - 1); });
            return `${cab('Rentabilidade', 'Retorno da carteira separado dos aportes (método de Dietz modificado), comparado ao CDI e à inflação.')}
                <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">
                    ${kpi('Desde o início', tot, cdiTot, `desde ${sm[0].mes.slice(5)}/${sm[0].mes.slice(0, 4)}`)}
                    ${kpi('Últimos 12 meses', c12, cdi12, `inflação ${pc(ipca12)} · ganho real ${pc((1 + c12) / (1 + ipca12) - 1)}`)}
                    ${kpi('Mês atual', ultimo.r, cdiM, `${MES[+ultimo.mes.slice(5) - 1]}/${ultimo.mes.slice(0, 4)} até hoje`)}
                </div>
                <div class="panel" style="margin-top:14px"><h2>Carteira × CDI × inflação <span class="src">${base} MES(ES) · ACUMULADO</span></h2>
                    ${graficoLinhas([{ nome: 'Carteira', v: sC, cor: 'var(--pro-chart-equity, var(--gold))', w: 2.5 }, { nome: 'CDI', v: sD, cor: 'var(--pro-chart-benchmark, #00B4A2)' }, { nome: 'IPCA', v: sI, cor: 'var(--pro-chart-inflation, var(--muted))', tr: true }], jan.map(x => x.mes))}</div>
                <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Rentabilidade por mês <span class="src">ANO × MÊS</span></h2>
                    <table class="tb-ano"><thead><tr><th>Ano</th>${MES.map(m => `<th class="r">${m}</th>`).join('')}<th class="r">No ano</th><th class="r">Acumulado</th></tr></thead><tbody>${linhas}</tbody></table>
                    <p class="small muted" style="margin:8px 0 0">Fundo verde: mês acima do CDI. Passe o dedo ou o mouse para ver o CDI do mês. * = parte dos preços do mês estimada pelo valor investido (ativos sem cotação pública).</p></div>`;
        }
    });

    /* ---------- Análise da carteira ---------- */
    function diagnostico(ctx, S) {
        const r = ctx.resumoPat(), tot = r.mercado || 0, L = r.linhas, P = proventos(ctx);
        if (!tot || !L.length) return null;
        const pClasse = Object.fromEntries(Object.entries(r.porClasse).map(([k, v]) => [k, v / tot])), classes = Object.keys(r.porClasse).filter(k => r.porClasse[k] > 0);
        const pesos = L.map(l => ({ c: l.a.codigo, p: l.val / tot, classe: l.a.classe, v: l.cst > 0 ? l.val / l.cst - 1 : null })).sort((a, b) => b.p - a.p);
        const rv = pesos.filter(x => RV.includes(x.classe)), ext = Object.entries(pClasse).filter(([k]) => EXT.includes(k)).reduce((x, [, v]) => x + v, 0);
        const fmt = v => `${(v * 100).toFixed(1).replace('.', ',')}%`, I = [];
        const add = (pilar, ok, item, diag, peso = 1) => I.push({ pilar, ok, item, diag, peso });
        // Diversificação
        add('Diversificação', classes.length >= 4, 'Ter pelo menos 4 tipos de investimento', `Você tem ${classes.length} tipo(s): ${classes.map(k => (CL[k] || k)).join(', ')}`);
        add('Diversificação', pesos[0].p <= 0.15, 'Nenhum ativo com mais de 15% da carteira', `O maior é ${pesos[0].c}, com ${fmt(pesos[0].p)}`);
        const top5 = pesos.slice(0, 5).reduce((x, y) => x + y.p, 0);
        add('Diversificação', top5 <= 0.6, 'Os 5 maiores ativos somam até 60%', `Somam ${fmt(top5)}`);
        const maiorCl = Object.entries(pClasse).sort((a, b) => b[1] - a[1])[0];
        add('Diversificação', maiorCl[1] <= 0.5, 'Nenhum tipo de investimento com mais de 50%', `${CL[maiorCl[0]] || maiorCl[0]} tem ${fmt(maiorCl[1])}`);
        if (!(ctx.bloco && ctx.bloco())) add('Diversificação', ext >= 0.1 && ext <= 0.4, 'Entre 10% e 40% no exterior (proteção cambial)', `No exterior: ${fmt(ext)}`);
        if (rv.length) add('Diversificação', rv.length >= 8, 'Pelo menos 8 ativos de renda variável', `Você tem ${rv.length}`);
        // Renda passiva
        add('Renda passiva', P.tot12 > 0, 'Receber proventos nos últimos 12 meses', P.tot12 > 0 ? `Recebeu ${ctx.brl(P.tot12)}` : 'Nenhum provento lançado nos últimos 12 meses');
        const y12 = P.tot12 / tot; add('Renda passiva', y12 >= 0.04, 'Renda dos últimos 12 meses de pelo menos 4% do patrimônio', `Yield de ${fmt(y12)}`);
        const m6 = P.meses12.slice(6).reduce((x, k) => x + (P.porMes[k] || 0), 0), a6 = P.meses12.slice(0, 6).reduce((x, k) => x + (P.porMes[k] || 0), 0);
        if (P.tot12 > 0) add('Renda passiva', m6 >= a6, 'Renda dos últimos 6 meses igual ou maior que a dos 6 anteriores', `${ctx.brl(m6)} contra ${ctx.brl(a6)}`);
        const pagadores = ['acao', 'fii', 'acao_us', 'reit'], cand = L.filter(l => pagadores.includes(l.a.classe));
        if (cand.length) { const pag = cand.filter(l => P.porAtivo12[l.a.codigo] > 0).length; add('Renda passiva', pag / cand.length >= 0.5, 'Pelo menos metade das ações e FIIs pagou proventos em 12 meses', `${pag} de ${cand.length} pagaram`); }
        const metaR = ctx.bloco && ctx.bloco() === 'US' ? 0 : Number(ctx.PREFS.metaRenda || 0); if (metaR) add('Renda passiva', P.media12 >= metaR * 0.5, 'Média mensal de proventos em pelo menos 50% da meta de renda', `${ctx.brl(P.media12)} de ${ctx.brl(metaR)}`);
        // Rentabilidade
        if (S && S.sm && S.sm.length >= 3) {
            const sm = S.sm, u = sm.slice(-12), c12 = acumula(u, x => x.r), d12 = acumula(u, x => S.H.cdi[x.mes]), i12 = acumula(u, x => S.H.ipca[x.mes]), tt = acumula(sm, x => x.r), dt = acumula(sm, x => S.H.cdi[x.mes]);
            add('Rentabilidade', c12 >= d12, 'Render mais que o CDI nos últimos 12 meses', `Carteira ${pc(c12)} · CDI ${pc(d12)}`, 2);
            add('Rentabilidade', c12 >= i12, 'Render mais que a inflação nos últimos 12 meses', `Carteira ${pc(c12)} · IPCA ${pc(i12)}`);
            add('Rentabilidade', tt >= dt, 'Render mais que o CDI desde o início', `Carteira ${pc(tt)} · CDI ${pc(dt)}`);
        }
        const comV = pesos.filter(x => x.v != null), noLucro = comV.filter(x => x.v > 0).length;
        if (comV.length) add('Rentabilidade', noLucro / comV.length >= 0.6, 'Pelo menos 60% das posições no lucro', `${noLucro} de ${comV.length} no lucro`);
        const fundo = comV.filter(x => x.v < -0.3);
        add('Rentabilidade', !fundo.length, 'Nenhuma posição com prejuízo maior que 30%', fundo.length ? fundo.map(x => `${x.c} ${pc(x.v, 0)}`).join(', ') : 'Nenhuma');
        // Proteção
        const rfP = Object.entries(pClasse).filter(([k]) => RF.includes(k)).reduce((x, [, v]) => x + v, 0), liq = L.filter(l => ['caixa', 'poupanca'].includes(l.a.classe) || /selic|liquidez|di[aá]ria|limite/i.test(`${l.a.codigo} ${l.a.nome || ''}`)).reduce((x, l) => x + l.val, 0) / tot;
        add('Proteção', liq >= 0.05, 'Reserva com liquidez diária de pelo menos 5% (Tesouro Selic, CDB de liquidez diária, caixa)', `Identificado: ${fmt(liq)}${liq ? '' : ' (pelo nome dos ativos)'}`);
        add('Proteção', rfP >= 0.15, 'Pelo menos 15% em renda fixa', `Renda fixa: ${fmt(rfP)}`);
        const rvP = Object.entries(pClasse).filter(([k]) => RV.includes(k)).reduce((x, [, v]) => x + v, 0);
        const perfil = rvP < 0.2 ? ['Conservador', 'A maior parte está em renda fixa: oscila pouco e cresce mais devagar.'] : rvP < 0.5 ? ['Moderado', 'Equilíbrio entre renda fixa e variável.'] : ['Agressivo', 'A maior parte está em renda variável: busca retornos maiores e aceita oscilar bastante.'];
        const pil = {}; I.forEach(x => { const p = pil[x.pilar] = pil[x.pilar] || { ok: 0, tot: 0, n: 0, pend: 0 }; p.tot += x.peso; p.ok += x.ok ? x.peso : 0; p.n++; if (!x.ok) p.pend++; });
        Object.values(pil).forEach(p => { p.nota = Math.round(p.ok / p.tot * 100); });
        const geral = Math.round(Object.values(pil).reduce((x, p) => x + p.nota, 0) / Object.keys(pil).length);
        return { I, pil, geral, perfil, rvP, rfP, pesos, comV };
    }
    const CL = { acao: 'Ações', fii: 'FIIs', etf: 'ETFs', bdr: 'BDRs', tesouro: 'Tesouro', cdb: 'CDB', lci_lca: 'LCI/LCA', cri_cra: 'CRI/CRA', lc: 'LC', debenture: 'Debêntures', poupanca: 'Poupança', fundo_rf: 'Fundo RF', previdencia: 'Previdência', acao_us: 'Ações EUA', etf_us: 'ETFs EUA', reit: 'REITs', cripto: 'Cripto', caixa: 'Caixa', outro: 'Outros' };
    const anel = (v, tam = 84) => { const r = tam / 2 - 7, c = 2 * Math.PI * r, k = v >= 75 ? 'var(--pos)' : v >= 50 ? 'var(--gold)' : 'var(--neg)';
        return `<svg width="${tam}" height="${tam}" style="width:${tam}px;height:${tam}px;max-width:none;flex:0 0 auto;display:block;margin:0 auto" viewBox="0 0 ${tam} ${tam}" role="img" aria-label="Nota ${v} de 100"><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${k}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * v / 100).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/><text x="50%" y="54%" text-anchor="middle" font-size="${tam / 3.6}" font-weight="700" style="fill:var(--text,#e6edf3)" font-family="JetBrains Mono, monospace">${v}</text></svg>`; };
    MODS.push({
        id: 'analise',
        async html(ctx) {
            let S = null; try { S = await serie(ctx); } catch (_) { }
            const D = diagnostico(ctx, S); if (!D) return cab('Análise da carteira') + '<div class="empty">Aparece quando houver posições abertas.</div>';
            const { esc } = ctx, filtro = ctx.cache.anFiltro || '', ordem = ['Diversificação', 'Renda passiva', 'Rentabilidade', 'Proteção'];
            const melhores = D.comV.slice().sort((a, b) => b.v - a.v);
            return `${cab('Análise da carteira', 'Diagnóstico automático com regras simples de boa prática. Educacional: não é recomendação de compra ou venda.')}
                <div class="panel" style="display:flex;gap:18px;flex-wrap:wrap;align-items:center">
                    <div style="display:flex;align-items:center;gap:12px">${anel(D.geral, 96)}<div><div class="muted small">Saúde da carteira</div><div style="font-size:18px;font-weight:700">${D.geral >= 75 ? 'Bem estruturada' : D.geral >= 50 ? 'Pede alguns ajustes' : 'Pede atenção'}</div><div class="small muted">${D.I.filter(x => !x.ok).length} ponto(s) pendente(s) de ${D.I.length}</div></div></div>
                    <div style="display:flex;gap:14px;flex-wrap:wrap;margin-left:auto">${ordem.filter(k => D.pil[k]).map(k => `<button type="button" class="an-pil ${filtro === k ? 'on' : ''}" data-an="${esc(k)}">${anel(D.pil[k].nota, 60)}<div class="small" style="margin-top:2px">${esc(k)}</div><div class="small muted">${D.pil[k].pend} pendente(s)</div></button>`).join('')}</div>
                </div>
                <div class="grid g2" style="margin-top:14px">
                    <div class="panel"><h2>Perfil de risco <span class="src">PELA SUA ALOCAÇÃO</span></h2>
                        <div style="font-size:18px;font-weight:700">${D.perfil[0]}</div><p class="small muted" style="margin:4px 0 10px">${D.perfil[1]}</p>
                        <div style="display:flex;height:14px;border-radius:7px;overflow:hidden;background:var(--line)"><div style="width:${(D.rfP * 100).toFixed(1)}%;background:var(--teal, #00B4A2)"></div><div style="width:${(D.rvP * 100).toFixed(1)}%;background:var(--gold)"></div></div>
                        <div class="small" style="display:flex;justify-content:space-between;margin-top:4px"><span>Renda fixa ${(D.rfP * 100).toFixed(0)}%</span><span>Renda variável ${(D.rvP * 100).toFixed(0)}%</span></div>
                        <div class="small muted" style="margin-top:6px">Conservador abaixo de 20% em renda variável · Moderado de 20% a 50% · Agressivo acima de 50%. Previdência e outros ficam fora da conta.</div></div>
                    <div class="panel"><h2>Destaques <span class="src">DESDE A COMPRA</span></h2>
                        <div class="grid g2" style="gap:10px"><div><div class="small muted" style="margin-bottom:4px">Melhores</div>${melhores.slice(0, 5).map(x => `<div class="small" style="display:flex;justify-content:space-between"><span class="mono">${esc(x.c)}</span><b class="num ${cor(x.v)}">${pc(x.v)}</b></div>`).join('')}</div>
                        <div><div class="small muted" style="margin-bottom:4px">Piores</div>${melhores.slice(-5).reverse().map(x => `<div class="small" style="display:flex;justify-content:space-between"><span class="mono">${esc(x.c)}</span><b class="num ${cor(x.v)}">${pc(x.v)}</b></div>`).join('')}</div></div></div>
                </div>
                <div class="panel" style="margin-top:14px"><h2>Diagnóstico ${filtro ? `· ${esc(filtro)} <button type="button" class="btn btn-ghost" data-an="" style="min-height:28px;padding:0 8px;font-size:12px">ver todos</button>` : ''}</h2>
                    <div class="an-lista">${D.I.filter(x => !filtro || x.pilar === filtro).sort((a, b) => a.ok - b.ok).map(x => `<div class="an-item"><div><span class="small muted">${esc(x.pilar)}</span><div style="font-weight:600">${esc(x.item)}</div><div class="small">${esc(x.diag)}</div></div><span class="pill" style="${x.ok ? 'background:rgba(0,180,162,.15);color:var(--pos)' : 'background:rgba(212,179,106,.18);color:var(--gold)'}">${x.ok ? 'OK' : 'Pendente'}</span></div>`).join('')}</div>
                    <p class="small muted" style="margin:8px 0 0">Indicadores de qualidade (P/VP, dívida, lucro das empresas) não entram porque dependem de dados pagos ou sem fonte aberta confiável. As regras são referências gerais; a sua estratégia pode ter motivos para fugir delas.</p></div>`;
        },
        ligar(ctx) { document.querySelectorAll('[data-an]').forEach(b => b.onclick = () => { ctx.cache.anFiltro = b.dataset.an; ctx.render(); }); }
    });

    /* ---------- Metas ---------- */
    const TIPOS_META = { patrimonio: 'Patrimônio total', ativo: 'Investido em um ativo', renda: 'Renda mensal de proventos' };
    function estadoMeta(ctx, m, r, P, S) {
        if (m.tipo === 'renda') return { atual: P.media12, alvo: m.alvo, sub: 'média mensal dos últimos 12 meses' };
        if (m.tipo === 'ativo') { const l = r.linhas.find(x => x.a.id === m.ativo_id); return { atual: l ? l.cst : 0, alvo: m.alvo, sub: l ? `aplicado em ${l.a.codigo} · vale hoje ${ctx.brl(l.val)}` : 'sem posição aberta' }; }
        return { atual: r.mercado || 0, alvo: m.alvo, sub: 'patrimônio de hoje' };
    }
    function conclusao(ctx, m, e, S) {
        const falta = e.alvo - e.atual; if (falta <= 0) return 'concluída ✓';
        if (m.tipo === 'renda') return '';
        const ap = Number(m.aporte || 0); let taxa = 0;
        if (m.tipo === 'patrimonio' && S && S.sm && S.sm.length >= 6) { const u = S.sm.slice(-12); taxa = Math.max(0, Math.min(0.015, acumula(u, x => S.H.cdi[x.mes]) / 12)); }   // rende o CDI médio do último ano
        if (!ap && !taxa) return 'informe o aporte mensal para estimar';
        let v = e.atual, k = 0; while (v < e.alvo && k < 600) { v = v * (1 + taxa) + ap; k++; }
        if (k >= 600) return 'mais de 50 anos no ritmo atual';
        const d = new Date(); d.setMonth(d.getMonth() + k); return `previsão: ${d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}${taxa ? ' (com o CDI médio do último ano)' : ''}`;
    }
    MODS.push({
        id: 'metas',
        async html(ctx) {
            const { esc, brl } = ctx; let S = null; try { S = await serie(ctx); } catch (_) { }
            const B = (ctx.bloco && ctx.bloco()) || 'BR', mp = B === 'US' ? ctx.PREFS.metaUS : ctx.PREFS.meta;
            const r = ctx.resumoPat(), P = proventos(ctx), M = (Array.isArray(ctx.PREFS.metas) ? ctx.PREFS.metas : []).filter(m => (m.bloco || 'BR') === B);
            const lista = [...(mp && mp.valor ? [{ id: '_pat', tipo: 'patrimonio', alvo: Number(mp.valor), fixa: true }] : []), ...M, ...(B === 'BR' && ctx.PREFS.metaRenda ? [{ id: '_renda', tipo: 'renda', alvo: Number(ctx.PREFS.metaRenda), fixa: true }] : [])];
            const ativos = r.linhas.map(l => l.a).sort((a, b) => a.codigo.localeCompare(b.codigo));
            const card = m => { const e = estadoMeta(ctx, m, r, P, S), p = e.alvo ? Math.max(0, Math.min(100, e.atual / e.alvo * 100)) : 0, nome = m.tipo === 'ativo' ? `Investido em ${(ctx.ativoPor(m.ativo_id) || {}).codigo || '?'}` : TIPOS_META[m.tipo];
                return `<div class="panel"><div style="display:flex;justify-content:space-between;gap:8px;align-items:start"><div><div class="muted small">${esc(nome)}</div><div class="num" style="font-size:20px;font-weight:700">${p.toFixed(1).replace('.', ',')}%</div></div>
                    ${m.fixa ? `<a class="small" href="${m.id === '_pat' ? '#/patrimonio' : '#/metas'}" ${m.id === '_renda' ? 'data-mt-del="_renda"' : ''}>${m.id === '_pat' ? 'editar em Patrimônio' : 'remover'}</a>` : `<button type="button" class="btn btn-ghost" data-mt-del="${esc(m.id)}" style="min-height:28px;padding:0 8px;font-size:12px" aria-label="Remover meta">remover</button>`}</div>
                    <div class="rb-bar" style="height:10px;margin:8px 0 6px"><i style="width:${p.toFixed(1)}%;${p >= 100 ? 'background:var(--pos)' : ''}"></i></div>
                    <div class="small" style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap"><span class="pv">${brl(e.atual)} <span class="muted">${esc(e.sub)}</span></span><span class="pv">objetivo ${brl(e.alvo)}</span></div>
                    <div class="small" style="margin-top:6px">${e.alvo > e.atual ? `Faltam <b class="pv">${brl(e.alvo - e.atual)}</b>` : '<b class="pos">Meta atingida ✓</b>'}${m.aporte ? ` · aporte de ${brl(m.aporte)}/mês` : ''}</div>
                    <div class="small muted">${esc(conclusao(ctx, m, e, S))}</div></div>`; };
            const moeB = B === 'US' ? 'US$' : 'R$';
            return `${cab('Metas', `Metas do bloco ${ctx.blocoNome ? ctx.blocoNome[B] : B} (${moeB}). Cada bloco tem as suas; Brasil e EUA não somam.`)}
                ${lista.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px">${lista.map(card).join('')}</div>` : (window.LXVazio ? window.LXVazio('metas', 'Qual é o seu próximo objetivo?', 'Reserva de emergência, aposentadoria, uma viagem: crie a primeira meta abaixo e o PRO acompanha quanto falta e o ritmo de aportes.', '', '') : '<div class="empty">Nenhuma meta ainda. Crie a primeira abaixo.</div>')}
                <div class="panel" style="margin-top:14px"><h2>Nova meta</h2>
                    <div class="fgrid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
                        <label>Tipo<select id="mt-tipo">${Object.entries(TIPOS_META).filter(([k]) => B === 'BR' || k !== 'renda').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
                        <label id="mt-at-l" hidden>Ativo<select id="mt-at">${ativos.map(a => `<option value="${a.id}">${esc(a.codigo)}</option>`).join('')}</select></label>
                        <label>Objetivo (${moeB})<input id="mt-alvo" type="number" min="1" step="any" inputmode="decimal" placeholder="ex.: 100000"></label>
                        <label id="mt-ap-l">Aporte mensal (${moeB})<input id="mt-ap" type="number" min="0" step="any" inputmode="decimal" placeholder="opcional"></label>
                    </div><p style="margin:10px 0 0"><button type="button" class="btn btn-gold" id="mt-criar">Criar meta</button> <span id="mt-msg" class="small"></span></p>
                    <p class="small muted" style="margin:8px 0 0">A meta de patrimônio com data fica em Patrimônio. A previsão de patrimônio considera o aporte mensal e o CDI médio do último ano; a de um ativo considera só o aporte.</p></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, t = $('mt-tipo'); if (!t) return;
            const ajusta = () => { $('mt-at-l').hidden = t.value !== 'ativo'; $('mt-ap-l').hidden = t.value === 'renda'; }; t.onchange = ajusta; ajusta();
            $('mt-criar').onclick = () => {
                const alvo = Number($('mt-alvo').value); if (!(alvo > 0)) { $('mt-msg').innerHTML = '<span class="neg">Informe o objetivo.</span>'; return; }
                if (t.value === 'renda') { ctx.PREFS.metaRenda = alvo; }
                else { const M = (Array.isArray(ctx.PREFS.metas) ? ctx.PREFS.metas : []).slice(0, 19); M.push({ id: Math.random().toString(36).slice(2, 9), bloco: (ctx.bloco && ctx.bloco()) || 'BR', tipo: t.value, alvo, aporte: Number($('mt-ap').value) || 0, ativo_id: t.value === 'ativo' ? $('mt-at').value : null }); ctx.PREFS.metas = M; }
                ctx.salvarPrefs(true); ctx.render();
            };
            document.querySelectorAll('[data-mt-del]').forEach(b => b.onclick = e => { e.preventDefault(); const id = b.dataset.mtDel;
                if (id === '_renda') delete ctx.PREFS.metaRenda; else ctx.PREFS.metas = (ctx.PREFS.metas || []).filter(m => m.id !== id);
                ctx.salvarPrefs(true); ctx.render(); });
        }
    });


    /* ---------- Resumo no formato de plataforma: 4 cartões, evolução + alocação, ativos agrupados por classe ---------- */
    const GRUPOS = [['br', 'Ações e ETFs Brasil', ['acao', 'etf', 'bdr'], '#37A2DA'], ['us', 'Exterior', ['acao_us', 'etf_us', 'reit'], '#32C5E9'], ['fii', 'FIIs', ['fii'], '#67E0E3'],
        ['cripto', 'Cripto', ['cripto'], '#9FE6B8'], ['rf', 'Renda fixa', ['tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf'], '#FFDB5C'], ['prev', 'Previdência', ['previdencia'], '#FF9F7F'],
        ['outro', 'Caixa e outros', ['caixa', 'outro'], '#E7BCF3']];
    const grupoDe = classe => GRUPOS.find(g => g[2].includes(classe)) || GRUPOS[GRUPOS.length - 1];
    function donut(esc, fatias, tam = 168) {
        const tot = fatias.reduce((x, f) => x + f.v, 0) || 1, r = tam / 2 - 14, c = 2 * Math.PI * r; let ac = 0;
        return `<svg width="${tam}" height="${tam}" style="width:${tam}px;height:${tam}px;max-width:none;flex:0 0 auto" viewBox="0 0 ${tam} ${tam}" role="img" aria-label="Alocação por classe">
            ${fatias.map(f => { const l = c * f.v / tot, o = `<circle cx="${tam / 2}" cy="${tam / 2}" r="${r}" fill="none" stroke="${f.cor}" stroke-width="24" stroke-dasharray="${Math.max(0, l - 1.5).toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-ac).toFixed(2)}" transform="rotate(-90 ${tam / 2} ${tam / 2})"><title>${esc(f.nome)}: ${(f.v / tot * 100).toFixed(1)}%</title></circle>`; ac += l; return o; }).join('')}
        </svg>`;
    }
    function resumoTopoHTML(ctx) {
        const r = ctx.resumoPat(), P = proventos(ctx), { brl, esc } = ctx, tot = r.mercado || 0;
        const ganho = tot - r.custo, lucro = ganho + r.realizado + r.proventos;
        const card = (ico, rot, val, linhas) => `<div class="rs-card"><div class="rs-h">${ico}<span>${rot}</span></div><div class="rs-v pv">${val}</div>${linhas}</div>`;
        const ln = (a, b) => `<div class="rs-l"><span class="muted small">${a}</span><span class="pv small">${b}</span></div>`;
        const I = d => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
        const porG = GRUPOS.map(g => ({ k: g[0], nome: g[1], cor: g[3], v: g[2].reduce((x, c) => x + (r.porClasse[c] || 0), 0) })).filter(g => g.v > 0).sort((a, b) => b.v - a.v);
        return `<div class="rs-cards">
            ${card(I('<path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/>'), ctx.bloco && ctx.bloco() ? `Patrimônio · ${ctx.blocoNome[ctx.bloco()]}` : 'Patrimônio total', `${brl(tot)} <span class="small ${cor(r.custo ? ganho / r.custo : 0)}">${pc(r.custo ? ganho / r.custo : 0)}</span>`, ln('Valor investido', brl(r.custo)))}
            ${card(I('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'), 'Lucro total', `<span class="${cor(lucro)}">${brl(lucro)}</span>`, `<div class="rs-2">${ln('Ganho de capital', brl(ganho + r.realizado))}${ln('Proventos recebidos', brl(r.proventos))}</div>`)}
            ${card(I('<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6"/>'), 'Proventos (12 meses)', brl(P.tot12), ln('Média mensal', brl(P.media12)))}
            <div class="rs-card" id="rs-rent"><div class="rs-h">${I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>')}<span>Rentabilidade</span></div><div class="rs-2"><div><div class="muted small">Últimos 12 meses</div><div class="rs-v" id="rs-r12">…</div></div><div><div class="muted small">Desde o início</div><div class="rs-v" id="rs-rt">…</div></div></div><div class="small muted" id="rs-rcdi"></div></div>
        </div>
        <div class="rs-row">
            <div class="panel"><div class="rs-ph"><h2>Evolução do patrimônio</h2><span class="src">12 MESES</span></div><div id="rs-evo"><div class="lx-skel" style="height:200px"></div></div></div>
            <div class="panel"><div class="rs-ph"><h2>Ativos na carteira</h2><span class="src">POR CLASSE</span></div>
                <div class="rs-don">${donut(esc, porG)}<div class="rs-leg">${porG.map(g => `<div><i style="background:${g.cor}"></i><span>${esc(g.nome)}</span><b class="num">${(g.v / tot * 100).toFixed(1).replace('.', ',')}%</b></div>`).join('')}</div></div></div>
        </div>`;
    }
    async function montarResumoEvo(ctx, opt = {}) {
        const bid = opt.box || 'rs-evo', box = ctx.$(bid); if (!box) return;
        let S; try { S = await serie(ctx); } catch (_) { box.innerHTML = '<p class="small muted">Histórico indisponível agora.</p>'; return; }
        if (!ctx.$(bid)) return;
        const n = opt.n == null ? 12 : opt.n, sm = n ? (S.sm || []).slice(-n) : (S.sm || []).slice(); if (!sm.length) { box.innerHTML = '<p class="small muted">Aparece com o histórico de movimentações.</p>'; return; }
        const all = S.sm, u = all.slice(-12), r12 = acumula(u, x => x.r), rt = acumula(all, x => x.r), c12 = acumula(u, x => S.H.cdi[x.mes]);
        const set = (id, v) => { const e = ctx.$(id); if (e) { e.textContent = pc(v); e.className = 'rs-v ' + cor(v); } };
        if (bid === 'rs-evo') set('rs-r12', r12), set('rs-rt', rt); const rc = bid === 'rs-evo' && ctx.$('rs-rcdi'); if (rc && c12 > 0) rc.textContent = `${(r12 / c12 * 100).toFixed(0)}% do CDI em 12 meses (CDI ${pc(c12)})`;
        // Largura real da caixa (no celular o desenho não encolhe mais, e as letras ficam legíveis); barra com largura máxima, para
        // um histórico de dois ou três meses não virar dois blocos enormes.
        const W = Math.max(300, Math.min(1200, box.clientWidth || 640)), H = W > 800 ? 260 : 210, pad = 54, bw = Math.min(110, (W - pad - 6) / sm.length), x00 = pad + ((W - pad - 6) - bw * sm.length) / 2, mx = Math.max(1, ...sm.map(x => Math.max(x.patrimonio, x.aportesAcum)));
        const perdeu = sm.some(x => x.patrimonio < x.aportesAcum - 0.005), rotMes = x => `${MS[+x.mes.slice(5) - 1]}/${x.mes.slice(2, 4)}`;
        const leitura = x => `<b>${rotMes(x)}</b> · patrimônio <span class="num pv">${ctx.brl(x.patrimonio)}</span> · aplicado <span class="num pv">${ctx.brl(x.aportesAcum)}</span> · ${x.patrimonio >= x.aportesAcum ? 'ganho' : 'perda'} <span class="num pv ${cor(x.patrimonio - x.aportesAcum)}">${ctx.brl(Math.abs(x.patrimonio - x.aportesAcum))}</span>`;
        const Y = v => 8 + (H - 30) * (1 - v / mx), fmtK = v => v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : Math.round(v);
        const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
        box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto" role="img" aria-label="Valor aplicado e ganho de capital por mês">
            ${[0, .5, 1].map(f => `<line x1="${pad}" x2="${W - 6}" y1="${Y(mx * f).toFixed(1)}" y2="${Y(mx * f).toFixed(1)}" stroke="var(--line)"/><text x="${pad - 6}" y="${(Y(mx * f) + 4).toFixed(1)}" font-size="12" text-anchor="end" style="fill:var(--faint)">${ctx.bloco && ctx.bloco() === 'US' ? 'US$' : 'R$'} ${fmtK(mx * f)}</text>`).join('')}
            ${sm.map((x, i) => { const ap = Math.max(0, Math.min(x.aportesAcum, x.patrimonio)), g = x.patrimonio - ap, x0 = x00 + i * bw + bw * .18, w = bw * .64, falta = x.aportesAcum - x.patrimonio;
                return `<g data-evo-i="${i}" style="cursor:pointer"><rect x="${(x00 + i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H - 22}" style="fill:transparent"/><title>${MS[+x.mes.slice(5) - 1]}/${x.mes.slice(2, 4)} · aplicado ${ctx.brl(x.aportesAcum)} · ganho ${ctx.brl(x.patrimonio - x.aportesAcum)}</title>
                <rect x="${x0.toFixed(1)}" y="${Y(ap).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(0) - Y(ap)).toFixed(1)}" rx="2" style="fill:var(--evo1,var(--gold))"/>
                ${g > 0 ? `<rect x="${x0.toFixed(1)}" y="${Y(ap + g).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(ap) - Y(ap + g)).toFixed(1)}" rx="2" style="fill:var(--evo2,var(--gold2));opacity:var(--evo2o,.45)"/>` : ''}
                ${falta > 0.005 ? `<rect x="${(x0 + .75).toFixed(1)}" y="${Y(x.aportesAcum).toFixed(1)}" width="${(w - 1.5).toFixed(1)}" height="${Math.max(1, Y(x.patrimonio) - Y(x.aportesAcum)).toFixed(1)}" rx="2" style="fill:rgba(255,107,129,.14);stroke:#E5566F;stroke-width:1.5;stroke-dasharray:4 3"/>` : ''}
                ${i % Math.ceil(sm.length / 13) === 0 ? `<text x="${(x0 + w / 2).toFixed(1)}" y="${H - 6}" font-size="12" text-anchor="middle" style="fill:var(--faint)">${MS[+x.mes.slice(5) - 1]}${sm.length > 13 ? '/' + x.mes.slice(2, 4) : ''}</text>` : ''}</g>`; }).join('')}
        </svg><div class="small" style="display:flex;flex-wrap:wrap;gap:6px 16px;margin-top:4px"><span><i class="rs-sw" style="background:var(--evo1,var(--gold))"></i>${perdeu ? 'Patrimônio' : 'Valor aplicado'}</span><span><i class="rs-sw" style="background:var(--evo2,var(--gold2));opacity:var(--evo2o,.45)"></i>Ganho de capital</span>${perdeu ? '<span><i class="rs-sw" style="background:rgba(255,107,129,.14);outline:1.5px dashed #E5566F;outline-offset:-1.5px"></i>Abaixo do valor aplicado</span>' : ''}</div>
        <p class="small evo-leit" style="margin:6px 0 0;min-height:18px">${leitura(sm[sm.length - 1])}</p>`;
        // leitura do mês: toque ou passe o mouse numa barra (começa mostrando o mês mais recente)
        const lt = box.querySelector('.evo-leit'), mostra = ev => { const g = ev.target.closest && ev.target.closest('[data-evo-i]'); if (g && lt) lt.innerHTML = leitura(sm[+g.dataset.evoI]); };
        box.querySelector('svg').addEventListener('pointerover', mostra); box.querySelector('svg').addEventListener('click', mostra);
    }
    /* ativos agrupados por classe, com cabeçalho do grupo (ativos, valor, rentabilidade, % na carteira / % ideal) */
    /* comprar? = abaixo do % ideal e com nota ≥ 5 (quando há nota) */
    function compra(ctx, l, tot) {
        const id = Number((ctx.PREFS.alvoAtivo || {})[l.a.id]) || 0, nota = (ctx.PREFS.nota || {})[l.a.id];
        if (!id) return null; if (nota != null && nota !== '' && Number(nota) < 5) return false;
        return l.val < tot * id / 100 * 0.995;
    }
    function oportunidades(ctx) { const r = ctx.resumoPat(), tot = r.mercado || 1; return r.linhas.filter(l => compra(ctx, l, tot) === true); }
    function gruposHTML(ctx, linhas, completo) {
        const r = ctx.resumoPat(), tot = r.mercado || 1, alvo = ctx.PREFS.alvo || {}, { brl, esc, num } = ctx, NOTA = ctx.PREFS.nota || {};
        const aberto = ctx.cache.gruposAbertos || {}, vd = l => ctx.varDia ? ctx.varDia(l.a) : null;
        return GRUPOS.map(g => {
            const L = linhas.filter(l => g[2].includes(l.a.classe)); if (!L.length) return '';
            const v = L.reduce((x, l) => x + l.val, 0), c = L.reduce((x, l) => x + l.cst, 0), rent = c ? v / c - 1 : 0, ideal = Number(alvo[g[0]]) || 0, fechado = aberto[g[0]] === false;
            const comV = L.filter(l => vd(l) != null), pv = comV.reduce((x, l) => x + l.val, 0), vdG = pv ? comV.reduce((x, l) => x + vd(l) * l.val, 0) / pv : null;
            return `<div class="panel gr-cls" style="margin-top:12px;padding:0;overflow:hidden">
                <button type="button" class="gr-h" data-gr="${g[0]}" aria-expanded="${!fechado}"><span class="gr-t"><i style="background:${g[3]}"></i>${esc(g[1])}</span>
                    <span class="gr-m"><span><small>Ativos</small>${L.length}</span><span><small>Valor total</small><b class="pv">${brl(v)}</b></span>${vdG != null ? `<span><small>Variação hoje</small><b class="${cor(vdG / 100)}">${pc(vdG / 100)}</b></span>` : ''}<span><small>Rentabilidade</small><b class="${cor(rent)}">${pc(rent)}</b></span><span><small>% na carteira</small>${(v / tot * 100).toFixed(0)}%${ideal ? ` / ${ideal}%` : ''}</span></span><span class="gr-x">${fechado ? '▸' : '▾'}</span></button>
                ${fechado ? '' : `${completo ? '' : `<ul class="gr-cards">${L.slice().sort((a, b) => b.val - a.val).map(l => { const rr = l.cst ? l.val / l.cst - 1 : null, temP = l.pr != null || l.inf != null, d = vd(l), cp = compra(ctx, l, tot);
                    return `<li><a href="#/ativo?id=${l.a.id}"><span class="gc-e"><b class="mono">${esc(l.a.codigo)}</b><small class="muted">${num(l.p.qtd, l.p.qtd % 1 ? 4 : 0)} · ${(l.val / tot * 100).toFixed(1).replace('.', ',')}%${d != null ? ` · <span class="${cor(d / 100)}">hoje ${pc(d / 100)}</span>` : ''}</small></span>
                    <span class="gc-d"><b class="num pv">${brl(l.val)}</b>${temP && rr != null ? `<span class="chip-r ${cor(rr)}">${pc(rr)}</span>` : `<small class="muted">${l.inf != null ? 'valor informado' : 'sem cotação'}</small>`}${cp ? '<span class="cp sim">Comprar</span>' : ''}</span></a></li>`; }).join('')}</ul>`}
                <div class="gr-tab${completo ? ' sempre' : ''}" style="overflow-x:auto"><table class="gr-tb"><thead><tr><th>Ativo</th><th class="r">Quant.</th><th class="r">Preço médio</th><th class="r">Preço atual</th><th class="r" title="Variação do preço hoje">Variação</th><th class="r">Rentabilidade</th><th class="r">Saldo</th>${completo ? '<th class="r" title="Sua nota para o ativo, de 0 a 10">Nota</th>' : ''}<th class="r">% carteira</th>${completo ? '<th class="r">% no grupo</th><th class="r" title="Quanto você quer deste ativo, em % da carteira toda">% ideal</th><th class="r">Ajuste</th>' : ''}<th class="r" title="Sim quando está abaixo do % ideal que você definiu (e a nota, se houver, é 5 ou mais). Não é recomendação.">Abaixo do alvo?</th></tr></thead><tbody>
                ${L.sort((a, b) => b.val - a.val).map(l => { const rr = l.cst ? l.val / l.cst - 1 : null, temP = l.pr != null || l.inf != null, d = vd(l), cp = compra(ctx, l, tot), nt = NOTA[l.a.id];
                    return `<tr><td><a href="#/ativo?id=${l.a.id}" class="mono" style="font-weight:700">${esc(l.a.codigo)}</a>${l.a.nome && completo ? `<div class="small muted" style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(l.a.nome)}</div>` : ''}</td>
                    <td class="r num pv">${num(l.p.qtd, l.p.qtd % 1 ? 4 : 0)}</td><td class="r num pv">${brl(l.p.pm * (l.cst && l.p.custo ? l.cst / l.p.custo : 1))}</td><td class="r num">${l.pr != null ? brl(l.pr) : `<span class="muted small">${l.inf != null ? 'valor informado' : 'sem cotação'}</span><div><a class="small" href="#/movimentacoes?novo=avaliacao&cod=${encodeURIComponent(l.a.codigo)}">Atualizar valor</a></div>`}</td>
                    <td class="r num">${d != null ? `<span class="chip-r ${cor(d / 100)}">${pc(d / 100)}</span>` : '<span class="muted">—</span>'}</td>
                    <td class="r num">${temP && rr != null ? `<span class="chip-r ${cor(rr)}">${pc(rr)}</span>` : '—'}</td><td class="r num pv">${brl(l.val)}</td>
                    ${completo ? `<td class="r"><select class="nt-in" data-nota="${l.a.id}" aria-label="Nota de ${esc(l.a.codigo)}"><option value="">—</option>${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(n => `<option ${String(nt) === String(n) ? 'selected' : ''}>${n}</option>`).join('')}</select></td>` : ''}
                    <td class="r num">${(l.val / tot * 100).toFixed(2).replace('.', ',')}%</td>${completo ? (() => { const id = Number((ctx.PREFS.alvoAtivo || {})[l.a.id]) || 0, dif = id ? tot * id / 100 - l.val : 0;
                        return `<td class="r num">${(l.val / v * 100).toFixed(1).replace('.', ',')}%</td><td class="r"><input class="al-in" data-al="${l.a.id}" type="number" min="0" max="100" step="0.5" inputmode="decimal" value="${id || ''}" placeholder="—" aria-label="% ideal de ${esc(l.a.codigo)}"></td>
                        <td class="r num small">${id ? (Math.abs(dif) < tot * 0.002 ? '<span class="muted">no alvo</span>' : dif > 0 ? `<span class="gold">faltam ${brl(dif)}</span>` : `<span class="neg">acima ${brl(-dif)}</span>`) : '<span class="muted">—</span>'}</td>`; })() : ''}
                    <td class="r">${cp == null ? '<span class="muted small" title="Defina o % ideal em Posições → Tabela completa">—</span>' : `<span class="cp ${cp ? 'sim' : 'nao'}">${cp ? 'Sim' : 'Não'}</span>`}</td></tr>`; }).join('')}
                </tbody></table></div>`}
            </div>`;
        }).join('');
    }
    function ligarGrupos(ctx) {
        document.querySelectorAll('[data-nota]').forEach(sel => sel.addEventListener('change', () => { const N = Object.assign({}, ctx.PREFS.nota || {});
            if (sel.value === '') delete N[sel.dataset.nota]; else N[sel.dataset.nota] = Number(sel.value); ctx.PREFS.nota = N; ctx.salvarPrefs(true); ctx.render(); }));
        document.querySelectorAll('[data-al]').forEach(inp => inp.addEventListener('change', () => { const A = Object.assign({}, ctx.PREFS.alvoAtivo || {}), v = Number(inp.value);
            if (v > 0) A[inp.dataset.al] = Math.min(100, v); else delete A[inp.dataset.al]; ctx.PREFS.alvoAtivo = A; ctx.salvarPrefs(true); ctx.render(); }));
        document.querySelectorAll('[data-gr]').forEach(b => b.onclick = () => { const A = Object.assign({}, ctx.cache.gruposAbertos || {}); A[b.dataset.gr] = A[b.dataset.gr] === false; ctx.cache.gruposAbertos = A; ctx.render(); });
    }

    /* ---------- Ficha do ativo: posição, gráfico com preço médio e compras/vendas, lançamentos e proventos ---------- */
    MODS.push({
        id: 'ativo',
        async html(ctx) {
            const { esc, brl, num, DB } = ctx, q = new URLSearchParams(location.hash.split('?')[1] || '');
            const r = ctx.resumoPat(), id = q.get('id') || (q.get('cod') ? (DB.ativos.find(a => a.codigo.toUpperCase() === q.get('cod').toUpperCase()) || {}).id : null);
            const a = id && ctx.ativoPor(id);
            const lista = r.linhas.map(l => l.a).sort((x, y) => x.codigo.localeCompare(y.codigo));
            const escolher = `<label class="small muted">Ativo <select id="fa-sel" style="width:auto;display:inline-block;margin-left:6px">${a ? '' : '<option value="">escolha…</option>'}${lista.map(x => `<option value="${x.id}" ${a && x.id === a.id ? 'selected' : ''}>${esc(x.codigo)}</option>`).join('')}</select></label>`;
            if (!a) return cab('Ficha do ativo', 'Escolha um ativo para ver a posição, o gráfico, os lançamentos e os proventos.') + `<div class="panel">${escolher}</div>`;
            const l = r.linhas.find(x => x.a.id === a.id), p = l ? l.p : (DB.pos.get(a.id) || null), tot = r.mercado || 1, usd = a.moeda === 'USD' ? (ctx.usdbrl() || 0) : 1;
            const movs = DB.movs.filter(m => m.ativo_id === a.id).sort((x, y) => y.data.localeCompare(x.data));
            const provs = movs.filter(m => PROV.includes(m.tipo)), lim = new Date(Date.now() - 365 * 864e5).toLocaleDateString('sv-SE', ctx.BRT);
            const prov12 = provs.filter(m => m.data > lim).reduce((x, m) => x + Number(m.valor || 0) * usd, 0), provT = provs.reduce((x, m) => x + Number(m.valor || 0) * usd, 0);
            const c = DB.cot[a.id], res = l ? l.val - l.cst : 0, rr = l && l.cst ? l.val / l.cst - 1 : null;
            const card = (rot, v, sub) => `<div class="rs-card"><div class="rs-h"><span>${rot}</span></div><div class="rs-v pv">${v}</div>${sub ? `<div class="small muted">${sub}</div>` : ''}</div>`;
            const porAno = {}; provs.forEach(m => { const y = m.data.slice(0, 4); porAno[y] = (porAno[y] || 0) + Number(m.valor || 0) * usd; });
            return `<div class="fa-h"><div><div class="muted small">${esc(ctx.classes[a.classe] || a.classe)}${a.moeda === 'USD' ? ' · em dólar' : ''}</div><h1 style="margin:2px 0 0"><span class="mono">${esc(a.codigo)}</span>${a.nome ? `<span class="muted" style="font-weight:400;font-size:.6em;margin-left:10px">${esc(a.nome)}</span>` : ''}</h1></div>
                <div style="text-align:right">${c && c.preco ? `<div class="num" style="font-size:24px;font-weight:700">${a.moeda === 'USD' ? 'US$ ' + num(c.preco / (usd || 1), 2) : brl(c.preco)}</div><div class="small ${cor(c.var != null ? c.var / 100 : null)}">${c.var != null ? pc(c.var / 100) + ' hoje' : ''} <span class="muted">${esc(c.fonte || '')}</span></div>` : '<div class="muted small">sem cotação pública</div>'}<div style="margin-top:6px">${escolher}</div></div></div>
                <div class="rs-cards">
                    ${card('Posição', l ? `${num(p.qtd, p.qtd % 1 ? 4 : 0)} ${a.classe === 'fii' ? 'cotas' : 'un.'}` : 'zerada', l ? `${(l.val / tot * 100).toFixed(2).replace('.', ',')}% da carteira` : '')}
                    ${card('Preço médio', p && p.qtd > 0 ? brl(p.pm * (l && p.custo ? l.cst / p.custo : usd)) : '—', l ? `custo ${brl(l.cst)}` : '')}
                    ${card('Valor hoje', l ? brl(l.val) : '—', l ? `<span class="${cor(rr)}">${brl(res)} (${pc(rr)})</span>` : '')}
                    ${card('Proventos', brl(provT), `${brl(prov12)} em 12 meses${l && l.cst && prov12 ? ` · yield on cost ${pc(prov12 / l.cst)}` : ''}`)}
                </div>
                <div class="rs-row"><div class="panel"><div class="rs-ph"><h2>Preço × seu preço médio</h2><span class="src">MENSAL · COMPRAS E VENDAS</span></div><div id="fa-graf"><div class="lx-skel" style="height:200px"></div></div></div>
                    <div class="panel"><div class="rs-ph"><h2>Proventos por ano</h2><span class="src">R$</span></div>${Object.keys(porAno).length ? (() => { const ys = Object.keys(porAno).sort(), mx = Math.max(...Object.values(porAno)); return ys.map(y => `<div style="display:grid;grid-template-columns:3rem 1fr 6.5rem;gap:8px;align-items:center;margin:7px 0"><span class="num small">${y}</span><span class="rb-bar"><i style="width:${(porAno[y] / mx * 100).toFixed(1)}%"></i></span><span class="r num small pv">${brl(porAno[y])}</span></div>`).join(''); })() : '<p class="small muted">Nenhum provento lançado para este ativo.</p>'}</div></div>
                <div class="panel" style="margin-top:12px;overflow-x:auto"><div class="rs-ph"><h2>Lançamentos <span class="muted" style="font-weight:400">(${movs.length})</span></h2><a class="small" href="#/movimentacoes?ativo=${a.id}">editar em Lançamentos →</a></div>
                    <table><thead><tr><th>Data</th><th>Tipo</th><th class="r">Quant.</th><th class="r">Preço</th><th class="r">Valor</th></tr></thead><tbody>
                    ${movs.slice(0, 60).map(m => { const v = m.valor != null ? Number(m.valor) : Number(m.quantidade || 0) * Number(m.preco || 0); return `<tr><td class="num">${ctx.dBR(m.data)}</td><td>${esc(ctx.tipos[m.tipo] || m.tipo)}</td><td class="r num pv">${m.quantidade != null ? num(Number(m.quantidade), Number(m.quantidade) % 1 ? 4 : 0) : '—'}</td><td class="r num pv">${m.preco != null ? num(Number(m.preco), 2) : '—'}</td><td class="r num pv">${v ? (a.moeda === 'USD' ? 'US$ ' + num(v, 2) : brl(v)) : '—'}</td></tr>`; }).join('')}
                    </tbody></table>${movs.length > 60 ? `<p class="small muted">Mostrando os 60 mais recentes.</p>` : ''}</div>`;
        },
        async ligar(ctx) {
            const sel = ctx.$('fa-sel'); if (sel) sel.onchange = () => { if (sel.value) location.hash = '#/ativo?id=' + sel.value; };
            const box = ctx.$('fa-graf'); if (!box) return;
            const id = new URLSearchParams(location.hash.split('?')[1] || '').get('id'), a = id && ctx.ativoPor(id), sym = a && ctx.simbolo(a.id);
            let H = null; try { H = await ctx.historico(); } catch (_) { }
            if (!ctx.$('fa-graf')) return;
            const px = sym && H && H.px[sym]; if (!px || Object.keys(px).length < 2) { box.innerHTML = '<p class="small muted">Sem histórico de preço público para este ativo (renda fixa, previdência ou código sem cotação).</p>'; return; }
            const meses = Object.keys(px).sort().slice(-36), vs = meses.map(k => px[k]), usd = a.moeda === 'USD';
            const movs = ctx.DB.movs.filter(m => m.ativo_id === a.id && ['compra', 'venda', 'saldo_inicial'].includes(m.tipo));
            const pos = ctx.DB.pos.get(a.id), pm = pos && pos.qtd > 0 ? pos.pm : null;
            const W = 640, Hh = 210, pad = 74, all = vs.concat(pm ? [pm] : []), mn = Math.min(...all) * .97, mx = Math.max(...all) * 1.03, n = meses.length;
            const X = i => pad + (W - pad - 8) * (n > 1 ? i / (n - 1) : 0), Y = v => 8 + (Hh - 30) * (1 - (v - mn) / (mx - mn || 1));
            const marc = movs.map(m => { const i = meses.indexOf(m.data.slice(0, 7)); if (i < 0) return ''; const pr = Number(m.preco || px[meses[i]]); const venda = m.tipo === 'venda';
                return `<circle cx="${X(i).toFixed(1)}" cy="${Y(pr).toFixed(1)}" r="5" style="fill:${venda ? 'var(--neg)' : 'var(--pos)'};stroke:#fff;stroke-width:1.5"><title>${venda ? 'Venda' : 'Compra'} ${ctx.dBR(m.data)} · ${ctx.num(Number(m.quantidade || 0), 0)} a ${ctx.num(pr, 2)}</title></circle>`; }).join('');
            const fmt = v => (usd ? 'US$ ' : 'R$ ') + ctx.num(v, v >= 100 ? 0 : 2);
            box.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto" role="img" aria-label="Preço mensal de ${ctx.esc(a.codigo)}">
                ${[mn, (mn + mx) / 2, mx].map(t => `<line x1="${pad}" x2="${W - 8}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" style="stroke:var(--line)"/><text x="${pad - 6}" y="${(Y(t) + 4).toFixed(1)}" font-size="12" text-anchor="end" style="fill:var(--faint)">${fmt(t)}</text>`).join('')}
                <polyline points="${vs.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" style="fill:none;stroke:var(--gold);stroke-width:2.2"/>
                ${pm ? `<line x1="${pad}" x2="${W - 8}" y1="${Y(pm).toFixed(1)}" y2="${Y(pm).toFixed(1)}" style="stroke:var(--laranja,#F39200);stroke-width:1.5;stroke-dasharray:6 4"/><text x="${W - 10}" y="${(Y(pm) - 6).toFixed(1)}" font-size="12" text-anchor="end" style="fill:var(--laranja,#F39200)">seu preço médio ${fmt(pm)}</text>` : ''}
                ${marc}
                ${[0, Math.floor((n - 1) / 2), n - 1].filter((v, i, z) => z.indexOf(v) === i).map(i => `<text x="${X(i).toFixed(1)}" y="${Hh - 6}" font-size="12" text-anchor="${i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'}" style="fill:var(--faint)">${meses[i].slice(5)}/${meses[i].slice(2, 4)}</text>`).join('')}
            </svg><div class="small" style="display:flex;gap:14px;flex-wrap:wrap;margin-top:4px"><span><i class="rs-sw" style="background:var(--gold)"></i>Preço no fim do mês</span>${pm ? '<span><i class="rs-sw" style="background:var(--laranja,#F39200)"></i>Seu preço médio</span>' : ''}<span><i class="rs-sw" style="background:var(--pos);border-radius:50%"></i>Compra</span><span><i class="rs-sw" style="background:var(--neg);border-radius:50%"></i>Venda</span></div>`;
        }
    });



    /* ---------- setor (ações, cadastro da CVM) e segmento (FIIs, informe da CVM), dos arquivos públicos do site ---------- */
    async function carregarSetores(ctx) {
        if (ctx.cache.setores) return ctx.cache.setores;
        if (ctx.cache.setoresP) return ctx.cache.setoresP;
        const pub = n => fetch('../data/fundamentos/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
        ctx.cache.setoresP = Promise.all([pub('resumo'), pub('fiis')]).then(([E, F]) => {
            const acao = {}, fii = {};
            ((E && E.empresas) || []).forEach(e => { const st = (e.setor || '').replace(/^Emp\. Adm\. Part\. - /i, '').trim(); if (!st) return; (e.tks || [e.tk]).forEach(t => { acao[t] = st; acao[t.slice(0, 4)] = acao[t.slice(0, 4)] || st; }); });
            ((F && F.fiis) || []).forEach(f => { if (f.segmento) fii[f.tk] = f.segmento; });
            return (ctx.cache.setores = { acao, fii, ok: !!(E || F) });
        });
        return ctx.cache.setoresP;
    }
    function setorDe(ctx, a) {
        const S = ctx.cache.setores || { acao: {}, fii: {} }, c = (a.codigo || '').toUpperCase().trim();
        if (a.classe === 'acao' || a.classe === 'bdr') return S.acao[c] || S.acao[c.slice(0, 4)] || 'Sem setor no cadastro';
        if (a.classe === 'etf') return 'ETFs (vários setores)';
        if (a.classe === 'fii') return S.fii[c] || 'Sem segmento no informe';
        return null;
    }
    function porSetor(ctx, classes) {
        const r = ctx.resumoPat(), m = {};
        r.linhas.filter(l => classes.includes(l.a.classe)).forEach(l => { const k = setorDe(ctx, l.a); if (!k) return; (m[k] = m[k] || { nome: k, v: 0, L: [] }).v += l.val; m[k].L.push(l.a.codigo); });
        return Object.values(m).sort((a, b) => b.v - a.v);
    }
    function alertaSetorHTML(ctx) {
        const lim = Number(ctx.PREFS.limiteSetor) || 0; if (!lim || !ctx.cache.setores) return '';
        const tot = ctx.resumoPat().mercado || 1, acima = porSetor(ctx, ['acao', 'bdr', 'fii']).filter(x => !/^Sem |^ETFs|^Multicategoria$|^Outros$/.test(x.nome) && x.v / tot * 100 > lim);
        if (!acima.length) return '';
        return `<div class="alert" style="margin-bottom:14px"><b>Concentração acima do seu limite de ${String(lim).replace('.', ',')}%:</b> ${acima.map(x => `${ctx.esc(x.nome)} ${(x.v / tot * 100).toFixed(1).replace('.', ',')}% (${ctx.esc(x.L.slice(0, 4).join(', '))})`).join(' · ')}. <a href="#/consolidacao">Ver no Patrimônio</a></div>`;
    }
    /* ---------- Patrimônio: evolução por período + consolidação (tipo, ativos, exterior) com posição ideal ---------- */
    function barras(ctx, itens, tot, comIdeal) {
        comIdeal = comIdeal && itens.some(i => i.ideal);
        const mx = Math.max(...itens.map(i => Math.max(i.v / tot * 100, comIdeal && i.ideal ? i.ideal : 0)), 1);
        return `<div class="cs-bars">${itens.map(i => { const p = i.v / tot * 100, dif = i.ideal ? i.ideal - p : null;
            return `<div class="cs-b"><span class="cs-n" ${i.tip ? `title="${ctx.esc(i.tip)}"` : ''}>${i.href ? `<a href="${i.href}" class="mono">${ctx.esc(i.nome)}</a>` : ctx.esc(i.nome)}${i.tip ? `<div class="small muted" style="font-weight:400;overflow:hidden;text-overflow:ellipsis">${ctx.esc(i.tip)}</div>` : ''}</span><span class="cs-v num pv">${ctx.brl(i.v)}</span><span class="cs-p num">${p.toFixed(2).replace('.', ',')}%</span>
                <span class="cs-t"><i style="width:${(p / mx * 100).toFixed(1)}%;background:${i.cor}"></i>${comIdeal && i.ideal ? `<em style="left:${(i.ideal / mx * 100).toFixed(1)}%" title="ideal ${i.ideal}%"></em>` : ''}</span>
                ${comIdeal ? `<span class="cs-i small">${i.ideal ? `ideal ${String(i.ideal).replace('.', ',')}% · <b class="${Math.abs(dif) < 0.5 ? 'muted' : dif > 0 ? 'gold' : 'neg'}">${Math.abs(dif) < 0.5 ? 'no alvo' : dif > 0 ? 'comprar ' + ctx.brl(tot * dif / 100) : 'acima ' + ctx.brl(-tot * dif / 100)}</b>` : '<span class="muted">sem ideal</span>'}</span>` : ''}</div>`; }).join('')}</div>`;
    }
    const PAL = ['#37A2DA', '#32C5E9', '#67E0E3', '#9FE6B8', '#FFDB5C', '#FF9F7F', '#FB7293', '#E062AE', '#E690D1', '#E7BCF3', '#9D96F5', '#8378EA', '#96BFFF'];
    MODS.push({
        id: 'consolidacao',
        html(ctx) {
            if (!ctx.DB.movs.length) return cab('Patrimônio') + '<div class="empty">Aparece quando houver movimentações lançadas.</div>';
            if (ctx.bloco && ctx.bloco() && ctx.cache.csVis === 'ext') ctx.cache.csVis = 'tipo';
            const r = ctx.resumoPat(), tot = r.mercado || 1, vis = ctx.cache.csVis || 'tipo', ide = !!ctx.cache.csIdeal, per = ctx.cache.csPer == null ? 12 : ctx.cache.csPer;
            const alvo = ctx.PREFS.alvo || {}, AA = ctx.PREFS.alvoAtivo || {};
            const porG = GRUPOS.map(g => ({ g, nome: g[1], cor: g[3], ideal: Number(alvo[g[0]]) || 0, L: r.linhas.filter(l => g[2].includes(l.a.classe)) })).map(x => Object.assign(x, { v: x.L.reduce((a, l) => a + l.val, 0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
            let itens;
            if (vis === 'tipo') itens = porG;
            else if (vis === 'ativos') itens = r.linhas.map((l, i) => ({ nome: l.a.codigo, v: l.val, cor: grupoDe(l.a.classe)[3], ideal: Number(AA[l.a.id]) || 0, href: `#/ativo?id=${l.a.id}` }));
            else if (vis === 'setor' || vis === 'segmento') { const lim = Number(ctx.PREFS.limiteSetor) || 0;
                itens = porSetor(ctx, vis === 'setor' ? ['acao', 'bdr', 'etf'] : ['fii']).map((x, k) => ({ nome: x.nome + (lim && !/^Sem |^ETFs|^Multicategoria$|^Outros$/.test(x.nome) && x.v / tot * 100 > lim ? '  ⚠' : ''), v: x.v, cor: PAL[k % PAL.length], tip: x.L.join(', ') })); }
            else { const ex = r.linhas.filter(l => EXT.includes(l.a.classe) || l.a.moeda === 'USD').reduce((a, l) => a + l.val, 0); itens = [{ nome: 'Brasil', v: tot - ex, cor: '#37A2DA' }, { nome: 'Exterior (dólar)', v: ex, cor: '#FFDB5C' }].filter(x => x.v > 0); }
            const seg = (k, v, t, at) => `<button type="button" data-${k}="${v}" class="${at ? 'on' : ''}">${t}</button>`;
            const top = itens.slice(0, 12);
            return `${cab('Patrimônio', 'Como o dinheiro está distribuído hoje e como cresceu. Ative a posição ideal para ver quanto falta em cada parte.')}
            <div class="panel"><div class="rs-ph"><h2>Evolução do patrimônio</h2><div class="seg">${seg('cs-per', 12, '12 meses', per === 12)}${seg('cs-per', 24, '24 meses', per === 24)}${seg('cs-per', 0, 'Tudo', per === 0)}</div></div><div id="cs-evo"><div class="lx-skel" style="height:200px"></div></div></div>
            <h2 style="margin:20px 0 10px">Consolidação do patrimônio</h2>
            <div class="panel"><div class="rs-ph" style="flex-wrap:wrap;gap:10px"><div class="seg cs-seg">${seg('cs-vis', 'tipo', 'Tipo de ativos', vis === 'tipo')}${seg('cs-vis', 'ativos', 'Ativos', vis === 'ativos')}${ctx.bloco && ctx.bloco() ? '' : seg('cs-vis', 'ext', 'Exposição ao exterior', vis === 'ext')}${seg('cs-vis', 'setor', 'Ações por setor', vis === 'setor')}${seg('cs-vis', 'segmento', 'FIIs por segmento', vis === 'segmento')}</div>
                ${vis === 'setor' || vis === 'segmento' ? `<label class="cs-tg small">Avisar quando um setor passar de <input id="cs-lim" type="number" min="0" max="100" step="1" inputmode="numeric" value="${ctx.PREFS.limiteSetor || ''}" placeholder="—" style="width:64px;min-height:30px"> % da carteira</label>` : `<label class="cs-tg small"><input type="checkbox" id="cs-ideal" ${ide ? 'checked' : ''}> Exibir posição ideal</label>`}</div>
                ${(vis === 'setor' || vis === 'segmento') && !ctx.cache.setores ? '<p class="small muted">Carregando o cadastro da CVM…</p>' : ''}
                ${(vis === 'setor' || vis === 'segmento') && ctx.cache.setores && !itens.length ? `<p class="small muted">Nenhum${vis === 'setor' ? 'a ação' : ' FII'} na carteira.</p>` : ''}
                <div class="cs-wrap">${donut(ctx.esc, top.map((i, k) => ({ nome: i.nome, v: i.v, cor: vis === 'ativos' ? PAL[k % PAL.length] : i.cor })), 190)}${vis === 'setor' || vis === 'segmento' ? barras(ctx, itens, tot, false) : barras(ctx, vis === 'ativos' ? itens.map((i, k) => Object.assign({}, i, { cor: k < 12 ? PAL[k % PAL.length] : '#CBD5E1' })) : itens, tot, ide && vis !== 'ext')}</div>
                ${vis === 'setor' || vis === 'segmento' ? `<p class="small muted" style="margin:10px 0 0">% sobre a carteira toda. Fonte: ${vis === 'setor' ? 'cadastro de companhias abertas da CVM (setor de atividade)' : 'informe mensal de FIIs da CVM (segmento de atuação declarado pelo fundo; muitos se declaram "Multicategoria")'}.</p>` : ''}
                ${ide && !['ext', 'setor', 'segmento'].includes(vis) && !(vis === 'tipo' ? Object.keys(alvo).length : Object.keys(AA).length) ? `<p class="small muted" style="margin:8px 0 0">Nenhuma posição ideal definida ainda. ${vis === 'tipo' ? 'Defina o % por classe em <a href="#/analise">Análise</a>.' : 'Defina o % de cada ativo em <a href="#/ativos">Posições → Tabela completa</a>.'}</p>` : ''}</div>
            ${porG.filter(x => x.L.length > 1).map(x => { const tg = x.v; return `<div class="panel" style="margin-top:12px"><div class="rs-ph"><h2><i class="cs-dot" style="background:${x.cor}"></i>${ctx.esc(x.nome)}</h2><span class="src">${x.L.length} ATIVOS · ${ctx.brl(tg)}</span></div>
                ${barras(ctx, x.L.map((l, k) => ({ nome: l.a.codigo, v: l.val, cor: PAL[k % PAL.length], ideal: AA[l.a.id] ? +(Number(AA[l.a.id]) / (tg / tot)).toFixed(1) : 0, href: `#/ativo?id=${l.a.id}` })), tg, ide)}</div>`; }).join('')}`;
        },
        ligar(ctx) {
            document.querySelectorAll('[data-cs-vis]').forEach(b => b.onclick = () => { ctx.cache.csVis = b.dataset.csVis; ctx.render(); });
            document.querySelectorAll('[data-cs-per]').forEach(b => b.onclick = () => { ctx.cache.csPer = +b.dataset.csPer; ctx.render(); });
            const t = ctx.$('cs-ideal'); if (t) t.onchange = () => { ctx.cache.csIdeal = t.checked; ctx.render(); };
            const on = document.querySelector('.cs-seg .on'); if (on && on.parentElement.scrollWidth > on.parentElement.clientWidth) on.parentElement.scrollLeft = on.offsetLeft - 12;
            const li = ctx.$('cs-lim'); if (li) li.onchange = () => { const v = Number(li.value); if (v > 0) ctx.PREFS.limiteSetor = Math.min(100, v); else delete ctx.PREFS.limiteSetor; ctx.salvarPrefs(true); ctx.render(); };
            if (!ctx.cache.setores && ['setor', 'segmento'].includes(ctx.cache.csVis)) carregarSetores(ctx).then(() => { if (location.hash.startsWith('#/consolidacao')) ctx.render(); });
            montarResumoEvo(ctx, { box: 'cs-evo', n: ctx.cache.csPer == null ? 12 : ctx.cache.csPer });
        }
    });
    /* ---------- Assistente de recomeço: 1) carteiras  2) importar  3) conferir o que faltou ---------- */
    const INST = ['Ágora', 'Santander', 'C6', 'WeBull', 'XP', 'Itaú', 'BTG', 'Nubank', 'Inter', 'Avenue'];
    function conferencia(ctx) {
        const r = ctx.resumoPat(), { DB } = ctx, P = [];
        const semPreco = r.linhas.filter(l => l.pr == null && l.inf == null).map(l => l.a);
        const rfSemSaldo = semPreco.filter(a => ['tesouro', 'cdb', 'lci_lca', 'cri_cra', 'lc', 'debenture', 'poupanca', 'fundo_rf', 'previdencia', 'caixa'].includes(a.classe));
        const outrosSem = semPreco.filter(a => !rfSemSaldo.includes(a));
        if (rfSemSaldo.length) P.push({ t: `${rfSemSaldo.length} renda(s) fixa(s)/previdência sem saldo atual`, d: 'Use "Atualizar valor" com o saldo do app do banco para o patrimônio ficar certo.', itens: rfSemSaldo, acao: a => `#/movimentacoes?novo=avaliacao&cod=${encodeURIComponent(a.codigo)}`, rot: 'Atualizar valor' });
        if (outrosSem.length) P.push({ t: `${outrosSem.length} ativo(s) sem cotação`, d: 'Confira o código e a classe (ex.: um ETF dos EUA cadastrado como ação da B3).', itens: outrosSem, acao: a => `#/ativo?id=${a.id}`, rot: 'Abrir ficha' });
        if (r.velhos.length) P.push({ t: 'Saldos informados há mais de 45 dias', d: r.velhos.join(', '), itens: [] });
        const vazias = DB.carteiras.filter(c => !DB.movs.some(m => m.carteira_id === c.id));
        if (vazias.length) P.push({ t: `${vazias.length} carteira(s) sem lançamentos`, d: vazias.map(c => c.nome).join(', ') + ': importe o extrato ou lance o saldo inicial.', itens: [] });
        const semProv = r.linhas.filter(l => ['fii'].includes(l.a.classe) && !DB.movs.some(m => m.ativo_id === l.a.id && m.tipo === 'rendimento')).map(l => l.a);
        if (semProv.length) P.push({ t: `${semProv.length} FII(s) sem rendimentos lançados`, d: 'Importe o extrato de Movimentação da B3 para trazer os rendimentos ou ligue o lançamento automático em Proventos.', itens: [] });
        return P;
    }
    function assistenteHTML(ctx) {
        const { DB, esc } = ctx, temCart = DB.carteiras.length > 0, temMov = DB.movs.length > 0, P = temMov ? conferencia(ctx) : [];
        if (temMov && !P.length) return '';
        if (temMov && ctx.PREFS.assistenteOk === DB.movs.length) return '';
        const passo = !temCart ? 1 : !temMov ? 2 : 3, st = n => n < passo ? 'ok' : n === passo ? 'on' : '';
        const cab = `<div class="as-passos">${[['1', 'Carteiras'], ['2', 'Importar e lançar'], ['3', 'Conferir']].map(([n, t]) => `<div class="as-p ${st(+n)}"><b>${st(+n) === 'ok' ? '✓' : n}</b><span>${t}</span></div>`).join('<i></i>')}</div>`;
        let corpo = !temMov && window.LXVazio ? window.LXVazio('carteira', 'Vamos montar sua carteira', 'Três passos: crie uma carteira por corretora, traga os lançamentos (extrato da B3, PDF ou à mão) e confira.', '', '') : '';
        if (passo <= 2) corpo += `<div class="as-bloco"><h3>1. Suas carteiras ${temCart ? `<span class="pill">${DB.carteiras.length} criada(s)</span>` : ''}</h3>
            ${temCart ? `<div class="as-chips">${DB.carteiras.map(c => `<span class="pill">${esc(c.nome)}${c.instituicao && c.instituicao !== c.nome ? ' · ' + esc(c.instituicao) : ''}</span>`).join('')}</div>` : '<p class="small muted">Uma carteira para cada corretora ou banco. Toque para criar:</p>'}
            <div class="as-chips">${INST.filter(n => !DB.carteiras.some(c => (c.instituicao || c.nome) === n)).map(n => `<button type="button" class="btn btn-ghost as-inst" data-inst="${esc(n)}">+ ${esc(n)}</button>`).join('')}
                <span class="as-outra"><input id="as-nova" type="text" maxlength="60" placeholder="outra instituição"><button type="button" class="btn btn-ghost" id="as-criar">Criar</button></span></div><div id="as-msg" class="small"></div></div>`;
        if (passo >= 2 && !temMov) corpo += `<div class="as-bloco"><h3>2. Traga os investimentos</h3>
            <div class="as-opcoes"><a class="as-op" href="#/movimentacoes"><b>Extrato da B3</b><span>Área do Investidor → Extratos → Negociação e Movimentação (.xlsx). Traz ações, FIIs, ETFs e proventos de uma vez.</span></a>
            <a class="as-op" href="#/movimentacoes"><b>PDF da corretora</b><span>Nota de corretagem ou extrato em PDF (C6, Ágora…), lido no seu aparelho.</span></a>
            <a class="as-op" href="#/movimentacoes"><b>Lançar à mão</b><span>Renda fixa, previdência e ações dos EUA: saldo inicial ou compras, depois "Atualizar valor" com o saldo do app.</span></a></div></div>`;
        if (passo === 3) corpo += `<div class="as-bloco"><h3>3. Conferência: o que ainda falta</h3>${P.map(x => `<div class="as-item"><div><b>${esc(x.t)}</b><div class="small muted">${esc(x.d)}</div>
            ${x.itens.length ? `<div class="as-chips" style="margin-top:6px">${x.itens.slice(0, 12).map(a => `<a class="pill" href="${x.acao(a)}" title="${esc(x.rot)}">${esc(a.codigo)} →</a>`).join('')}</div>` : ''}</div></div>`).join('')}
            <p style="margin:10px 0 0"><button type="button" class="btn btn-ghost" id="as-ok">Está tudo certo, esconder</button></p></div>`;
        if (passo === 3) { const n = P.reduce((a, x) => a + (x.itens.length || 1), 0);
            return `<details class="panel as as-mini" style="margin-bottom:14px"><summary><b>Quase lá: ${n} pendência${n > 1 ? 's' : ''} na carteira</b> <span class="muted small">· ${esc(P.map(x => x.t.replace(/^\d+\s*/, '')).slice(0, 2).join(' · '))} ▸</span></summary>${corpo}</details>`; }
        return `<div class="panel as" style="margin-bottom:14px"><div class="rs-ph"><h2>Monte sua carteira em 3 passos</h2><span class="src">ASSISTENTE</span></div>${cab}${corpo}</div>`;
    }
    function ligarAssistente(ctx) {
        if (Number(ctx.PREFS.limiteSetor) > 0 && !ctx.cache.setores) carregarSetores(ctx).then(() => { if (location.hash === '' || location.hash.startsWith('#/patrimonio')) ctx.render(); });
        const msg = t => { const e = ctx.$('as-msg'); if (e) e.innerHTML = t; };
        const criar = async inst => {
            inst = (inst || '').trim().slice(0, 60); if (!inst) return;
            msg('<span class="muted">Criando…</span>');
            if (ctx.DB.carteiras.some(c => c.nome.toLowerCase() === inst.toLowerCase())) { msg(`<span class="muted">A carteira ${ctx.esc(inst)} já existe.</span>`); return; }
            const { data, error } = await ctx.sb.from('pro_carteiras').insert({ nome: inst, instituicao: inst }).select().single();
            if (error) { msg(`<span class="neg">${/duplicate|23505/i.test(error.message + error.code) ? 'Essa carteira já existe. Atualize a página.' : ctx.esc(error.message)}</span>`); return; }
            ctx.DB.carteiras.push(data); ctx.render();
        };
        document.querySelectorAll('.as-inst').forEach(b => b.onclick = () => criar(b.dataset.inst));
        const c = ctx.$('as-criar'); if (c) c.onclick = () => criar(ctx.$('as-nova').value);
        const n = ctx.$('as-nova'); if (n) n.onkeydown = e => { if (e.key === 'Enter') criar(n.value); };
        const ok = ctx.$('as-ok'); if (ok) ok.onclick = () => { ctx.PREFS.assistenteOk = ctx.DB.movs.length; ctx.salvarPrefs(true); ctx.render(); };
    }
    window.LXPRO_CARTEIRA = { proventosHTML, destaquesHTML, resumoTopoHTML, montarResumoEvo, gruposHTML, ligarGrupos, assistenteHTML, ligarAssistente, alertaSetorHTML };
})();

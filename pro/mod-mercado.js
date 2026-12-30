/* Lectnex PRO · Market Intelligence: Correlações, Fluxo e tendências, Mapa de calor, Regimes, Análise macro, Cenários e Pre-Market.
   Fontes: Yahoo Finance pela função privada "cotacoes" (fechamento diário de 1 ano e cotação com atraso), Banco Central (SGS e Focus),
   arquivos públicos do site (B3, CVM, Tesouro, calendário). Estudos históricos mostram amostra e período. Nada é sinal de compra ou venda. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const SER = [['^BVSP', 'Ibovespa'], ['EWZ', 'EWZ'], ['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['DX-Y.NYB', 'DXY'], ['BRL=X', 'Dólar'], ['^VIX', 'VIX'], ['^TNX', 'Juro 10a EUA'], ['BZ=F', 'Brent'], ['GC=F', 'Ouro'], ['BTC-USD', 'Bitcoin']];
    const NOME = Object.fromEntries(SER);
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    async function diario(ctx) {
        const c = ctx.cache.hd; if (c && Date.now() - c.lido < 30 * 6e4) return c.h;
        const { data, error } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: SER.map(s => s[0]), historico: true, diario: true } });
        if (error) throw new Error('cotações históricas indisponíveis agora');
        ctx.cache.hd = { lido: Date.now(), h: (data && data.historico) || {} }; return ctx.cache.hd.h;
    }
    async function cotas(ctx, sims) {
        const k = sims.join(','), c = (ctx.cache.cq = ctx.cache.cq || {})[k]; if (c && Date.now() - c.lido < 100e3) return c.q;   // a tela Mercado se atualiza de 2 em 2 min no pregão
        const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: sims } }).catch(() => ({}));
        ctx.cache.cq[k] = { lido: Date.now(), q: (data && data.cotacoes) || {} }; return ctx.cache.cq[k].q;
    }
    const cab = (g, t) => `<div class="page-h"><h1>${g}<span class="dot">·</span><em>${t}</em></h1></div>`;
    const kpi = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    const datas = s => Object.keys(s || {}).sort();
    const ret = (sym, a, b) => sym === '^TNX' ? b - a : Math.log(b / a);
    function corr(x, y) { const n = x.length; if (n < 5) return null; const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { const dx = x[i] - mx, dy = y[i] - my; sxy += dx * dy; sx += dx * dx; sy += dy * dy; } return sx && sy ? sxy / Math.sqrt(sx * sy) : null; }
    function pares(H, a, b) { const A = H[a] || {}, B = H[b] || {}, d = datas(A).filter(k => k in B), ra = [], rb = [], dd = []; for (let i = 1; i < d.length; i++) { ra.push(ret(a, A[d[i - 1]], A[d[i]])); rb.push(ret(b, B[d[i - 1]], B[d[i]])); dd.push(d[i]); } return { ra, rb, d: dd }; }
    const corCor = v => v == null ? 'transparent' : v >= 0 ? `rgba(36,95,197,${(Math.abs(v) * .65).toFixed(2)})` : `rgba(166,90,10,${(Math.abs(v) * .65).toFixed(2)})`; // divergente azul × âmbar
    const svgTxt = (x, y, t, anc) => `<text x="${x}" y="${y}" fill="var(--muted)" stroke="none" font-size="11" ${anc ? `text-anchor="${anc}"` : ''} font-family="JetBrains Mono, monospace">${t}</text>`;
    function linhas(series, cores, opts = {}) {
        const W = 720, G = opts.h || 180, n = Math.max(...series.map(s => s.length)); if (n < 2) return '';
        const vals = series.flat().filter(v => v != null), lo = opts.lo ?? Math.min(...vals), hi = opts.hi ?? Math.max(...vals), X = k => k / (n - 1) * W, Y = v => G - (v - lo) / ((hi - lo) || 1) * G;
        return `<svg viewBox="-50 -8 ${W + 60} ${G + 28}" style="width:100%;height:auto" role="img" aria-label="${opts.rot || 'gráfico'}">
            ${opts.zero != null ? `<line x1="0" x2="${W}" y1="${Y(opts.zero).toFixed(1)}" y2="${Y(opts.zero).toFixed(1)}" stroke="var(--line2)" stroke-dasharray="3 3"/>` : ''}
            ${series.map((s, j) => `<polyline points="${s.map((v, k) => v == null ? '' : `${X(k + n - s.length).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="${cores[j]}" stroke-width="${j === 0 ? 2 : 1.5}"/>`).join('')}
            ${svgTxt(-6, (Y(hi) + 4).toFixed(1), opts.fmt ? opts.fmt(hi) : hi.toFixed(2), 'end')}${svgTxt(-6, (Y(lo) + 4).toFixed(1), opts.fmt ? opts.fmt(lo) : lo.toFixed(2), 'end')}
            ${opts.x0 ? svgTxt(0, G + 20, opts.x0) : ''}${opts.x1 ? svgTxt(W, G + 20, opts.x1, 'end') : ''}</svg>`;
    }
    const leg = (cor, t) => `<span class="small" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><span style="width:14px;height:3px;background:${cor};display:inline-block"></span>${t}</span>`;
    const dBRc = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(2, 4) : '';

    /* ---------- Correlações ---------- */
    MODS.push({
        id: 'correlacoes',
        async html(ctx) {
            const H = await diario(ctx), J = ctx.cache.corJ || 60, ref = ctx.cache.corRef || '^GSPC';
            const S = SER.filter(s => datas(H[s[0]]).length > 30);
            const M = S.map(([a]) => S.map(([b]) => { if (a === b) return 1; const p = pares(H, a, b); return corr(p.ra.slice(-J), p.rb.slice(-J)); }));
            const p = pares(H, '^BVSP', ref), rol = w => p.ra.map((_, i) => i + 1 >= w ? corr(p.ra.slice(i + 1 - w, i + 1), p.rb.slice(i + 1 - w, i + 1)) : null);
            const r20 = rol(20), r60 = rol(60), r120 = rol(120), ini = r120.findIndex(v => v != null) >= 0 ? Math.max(0, r60.findIndex(v => v != null)) : 0;
            return `${cab('Market Intelligence', 'Correlações')}
            <div class="panel" style="overflow-x:auto;margin-bottom:14px"><h2>Matriz de correlação <div class="seg">${[20, 60, 120].map(j => `<button type="button" data-cj="${j}" class="${J === j ? 'on' : ''}">${j} pregões</button>`).join('')}</div></h2>
            <table style="font-size:12px"><thead><tr><th></th>${S.map(s => `<th class="r" style="white-space:nowrap">${s[1]}</th>`).join('')}</tr></thead><tbody>
            ${S.map((s, i) => `<tr><td style="white-space:nowrap"><b>${s[1]}</b></td>${M[i].map((v, j) => `<td class="r num" style="background:${i === j ? 'transparent' : corCor(v)}">${i === j ? '—' : v == null ? '' : ctx.num(v, 2)}</td>`).join('')}</tr>`).join('')}</tbody></table>
            <div class="corr-leg" aria-label="Legenda da escala de correlação"><span>−1 · Inversa</span><i class="corr-barra" aria-hidden="true"></i><span>0 · Sem correlação linear</span><span>+1 · Direta</span></div>
            <p class="small muted" style="margin:10px 0 0">Correlação dos retornos diários (log) nos últimos ${J} dias em que as duas séries negociaram; juro de 10 anos dos EUA entra pela variação da taxa. Azul: andam juntos; âmbar: em sentidos opostos. Ásia fica de fora porque fecha antes do Brasil abrir (cruzar fechamentos de horários diferentes engana). Dólar e bitcoin negociam quase 24 h: o fechamento deles não é no mesmo minuto do Ibovespa.</p></div>
            <div class="panel"><h2>Correlação móvel: Ibovespa × <select id="cor-ref" style="margin-left:6px;background:var(--surface);color:var(--text);border:1px solid var(--line2);border-radius:6px;padding:4px">${S.filter(s => s[0] !== '^BVSP').map(s => `<option value="${s[0]}" ${s[0] === ref ? 'selected' : ''}>${s[1]}</option>`).join('')}</select></h2>
            <div style="margin-bottom:6px">${leg('var(--gold)', '20 pregões')}${leg('#5AA9E6', '60 pregões')}${leg('#B48CF0', '120 pregões')}</div>
            ${linhas([r20.slice(ini), r60.slice(ini), r120.slice(ini)], ['var(--gold)', '#5AA9E6', '#B48CF0'], { lo: -1, hi: 1, zero: 0, x0: dBRc(p.d[ini]), x1: dBRc(p.d[p.d.length - 1]), rot: 'Correlação móvel' })}
            <p class="small muted" style="margin:8px 0 0">Hoje: 20 pregões ${ctx.num(r20[r20.length - 1], 2)} · 60 pregões ${ctx.num(r60[r60.length - 1], 2)} · 120 pregões ${ctx.num(r120[r120.length - 1], 2)}. Correlação muda com o tempo e não indica causa. Fonte: Yahoo Finance, 1 ano de fechamentos.</p></div>`;
        },
        ligar(ctx) {
            document.querySelectorAll('[data-cj]').forEach(b => b.onclick = () => { ctx.cache.corJ = +b.dataset.cj; ctx.render(); });
            const s = ctx.$('cor-ref'); if (s) s.onchange = () => { ctx.cache.corRef = s.value; ctx.render(); };
        }
    });

    /* ---------- Fluxo e tendências ---------- */
    MODS.push({
        id: 'fluxo',
        async html(ctx) {
            const [H, cap, idx, ins, amp] = await Promise.all([diario(ctx), pub('captacao-acoes'), pub('indices-mensais'), pub('insiders'), pub('amplitude')]);
            const varP = (sym, dias) => { const d = datas(H[sym]); if (d.length < dias + 1) return null; return (H[sym][d[d.length - 1]] / H[sym][d[d.length - 1 - dias]] - 1) * 100; };
            const ifix = (meses) => { const S = (idx && idx.indices && idx.indices.IFIX) || {}, k = datas(S); return k.length > meses ? (S[k[k.length - 1]] / S[k[k.length - 1 - meses]] - 1) * 100 : null; };
            const lin = [['^BVSP', 'Ibovespa'], ['EWZ', 'EWZ (Brasil em NY, US$)'], ['^GSPC', 'S&P 500'], ['^IXIC', 'Nasdaq'], ['BRL=X', 'Dólar'], ['BZ=F', 'Brent'], ['GC=F', 'Ouro'], ['BTC-USD', 'Bitcoin']]
                .map(([s, n]) => ({ n, v: [varP(s, 21), varP(s, 63), varP(s, 126), varP(s, 240)], tend: (() => { const d = datas(H[s]); if (d.length < 200) return null; const v = d.map(k => H[s][k]), mm = w => v.slice(-w).reduce((a, b) => a + b, 0) / w, p = v[v.length - 1]; return p > mm(50) && mm(50) > mm(200) ? 'alta' : p < mm(50) && mm(50) < mm(200) ? 'baixa' : 'lateral'; })() }));
            lin.splice(1, 0, { n: 'IFIX (mensal)', v: [ifix(1), ifix(3), ifix(6), ifix(12)], tend: null });
            const ser = (cap && cap.series) || [], ult = ser.slice(-60), soma = (a, k) => a.reduce((x, y) => x + y[k], 0);
            const W = 720, G = 140, mx = Math.max(1, ...ult.map(x => Math.abs(x.net))), bw = W / Math.max(1, ult.length);
            const barras = ult.length ? `<svg viewBox="-6 -4 ${W + 12} ${G + 26}" style="width:100%;height:auto" role="img" aria-label="Captação líquida dos fundos de ações"><line x1="0" x2="${W}" y1="${G / 2}" y2="${G / 2}" stroke="var(--line2)"/>
                ${ult.map((x, i) => { const h = Math.abs(x.net) / mx * (G / 2 - 4); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(x.net >= 0 ? G / 2 - h : G / 2).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="${x.net >= 0 ? 'var(--pos)' : 'var(--neg)'}"><title>${dBRc(x.date)}: ${ctx.brl(x.net / 1e6, 0)} mi</title></rect>`; }).join('')}
                ${svgTxt(0, G + 18, dBRc(ult[0].date))}${svgTxt(W, G + 18, dBRc(ult[ult.length - 1].date), 'end')}</svg>` : '<p class="muted small">Sem dados de captação.</p>';
            const c20 = soma(ser.slice(-20), 'net'), cIns = ((ins && ins.compras) || []).slice(0, 6), vIns = ((ins && ins.vendas) || []).slice(0, 6);
            return `${cab('Market Intelligence', 'Fluxo e tendências')}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:14px">
                ${kpi('Amplitude do Ibovespa', amp ? `<span class="pos">${amp.sobem}</span> × <span class="neg">${amp.caem}</span>` : '—', amp ? `ações que subiram × caíram em ${ctx.dBR(amp.pregao)}` : '')}
                ${kpi('Fundos de ações: 20 dias úteis', `<span class="${ctx.cls(c20)}">${ctx.brl(c20 / 1e9, 2)} bi</span>`, 'captação líquida (aplicações − resgates)')}
                ${kpi('Insiders no mês', ins ? `${ins.empresas_mes}` : '—', ins ? `empresas com movimentação em ${ins.mes.split('-').reverse().join('/')} (CVM)` : '')}
            </div>
            <div class="panel" style="overflow-x:auto;margin-bottom:14px"><h2>Força relativa e tendência</h2><table><thead><tr><th></th><th class="r">1 mês</th><th class="r">3 meses</th><th class="r">6 meses</th><th class="r">12 meses</th><th>Tendência</th></tr></thead><tbody>
                ${lin.map(l => `<tr><td>${l.n}</td>${l.v.map(v => `<td class="r num ${ctx.cls(v)}">${ctx.pct(v)}</td>`).join('')}<td>${l.tend ? `<span class="${l.tend === 'alta' ? 'pos' : l.tend === 'baixa' ? 'neg' : 'muted'}">${l.tend}</span>` : '—'}</td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Meses em pregões (21, 63, 126, 240). Tendência: alta quando o preço está acima da média de 50 dias e ela acima da de 200; baixa no inverso; lateral no resto.</p></div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Captação dos fundos de ações <span class="src">CVM · 60 DIAS ÚTEIS</span></h2>${barras}<p class="small muted" style="margin:8px 0 0">Aplicações menos resgates nos fundos de ações (Informe Diário da CVM). Patrimônio total: ${ser.length ? ctx.brl(ser[ser.length - 1].aum / 1e9, 0) + ' bi' : '—'}.</p></div>
            <div class="panel" style="overflow-x:auto"><h2>Insiders: maiores saldos <span class="src">CVM · ${ins ? ins.mes.split('-').reverse().join('/') : ''}</span></h2>
                <table><thead><tr><th>Compraram mais</th><th class="r">Líquido</th></tr></thead><tbody>${cIns.map(x => `<tr><td>${ctx.esc(x.ticker || x.empresa)}</td><td class="r num pos">${ctx.brl(x.liquido / 1e6, 1)} mi</td></tr>`).join('')}</tbody></table>
                <table style="margin-top:8px"><thead><tr><th>Venderam mais</th><th class="r">Líquido</th></tr></thead><tbody>${vIns.map(x => `<tr><td>${ctx.esc(x.ticker || x.empresa)}</td><td class="r num neg">${ctx.brl(x.liquido / 1e6, 1)} mi</td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Controladores, administradores e pessoas ligadas, pelo formulário da Resolução CVM 44 (sai com cerca de um mês de atraso). O fluxo diário do investidor estrangeiro na B3 é dado licenciado e não entra aqui.</p></div>
            </div>`;
        }
    });

    /* ---------- Mapa de calor ---------- */
    MODS.push({
        id: 'mapa',
        async html(ctx) {
            const [c, amp] = await Promise.all([pub('cotacoes'), pub('amplitude')]);
            const M = (c && c.mapa) || []; if (!M.length) return cab('Market Intelligence', 'Mapa de calor') + '<div class="empty">Mapa indisponível agora.</div>';
            const set = {}; M.forEach(x => (set[x.setor || 'Outros'] = set[x.setor || 'Outros'] || []).push(x));
            const total = M.reduce((a, x) => a + (x.mcap || 0), 0) || 1, ks = Object.keys(set).sort((a, b) => set[b].reduce((s, x) => s + x.mcap, 0) - set[a].reduce((s, x) => s + x.mcap, 0));
            const cor = v => { const a = Math.min(1, Math.abs(v) / 3); return v >= 0 ? `rgba(77,198,154,${(.15 + a * .7).toFixed(2)})` : `rgba(239,115,115,${(.15 + a * .7).toFixed(2)})`; };
            const sobe = M.filter(x => x.var_pct > 0).length, mediaPond = M.reduce((a, x) => a + x.var_pct * (x.mcap || 0), 0) / total;
            return `${cab('Market Intelligence', 'Mapa de calor')}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:14px">
                ${kpi('Maiores da bolsa', `<span class="pos">${sobe}</span> × <span class="neg">${M.length - sobe}</span>`, `das ${M.length} maiores empresas subiram × caíram`)}
                ${kpi('Variação ponderada', `<span class="${ctx.cls(mediaPond)}">${ctx.pct(mediaPond)}</span>`, 'média pelo valor de mercado')}
                ${kpi('Amplitude do Ibovespa', amp ? `<span class="pos">${amp.sobem}</span> × <span class="neg">${amp.caem}</span>` : '—', amp ? `carteira inteira em ${ctx.dBR(amp.pregao)}` : '')}
            </div>
            <div class="panel"><h2>Por setor <span class="src">${ctx.esc(String(c.mapa_em || c.atualizado_em || '').replace('T', ' ').slice(0, 16))}</span></h2>
            <div style="display:flex;flex-direction:column;gap:10px">${ks.map(k => { const L = set[k].sort((a, b) => b.mcap - a.mcap), vs = L.reduce((a, x) => a + x.mcap, 0), vm = L.reduce((a, x) => a + x.var_pct * x.mcap, 0) / (vs || 1);
                return `<div><div class="small" style="display:flex;justify-content:space-between;margin-bottom:4px"><b>${ctx.esc(k)}</b><span class="num ${ctx.cls(vm)}">${ctx.pct(vm)} · ${ctx.num(vs / total * 100, 1)}% do mapa</span></div>
                <div style="display:flex;flex-wrap:wrap;gap:3px">${L.map(x => `<div title="${ctx.esc(x.ticker)} ${ctx.pct(x.var_pct)} · R$ ${ctx.num(x.preco, 2)}" style="flex:${Math.max(1, Math.sqrt(x.mcap / total) * 30).toFixed(2)} 1 ${Math.max(64, Math.sqrt(x.mcap / total) * 420).toFixed(0)}px;min-height:${Math.max(44, Math.sqrt(x.mcap / total) * 190).toFixed(0)}px;background:${cor(x.var_pct)};border-radius:4px;padding:6px 8px;display:flex;flex-direction:column;justify-content:center"><span class="mono" style="font-weight:700">${ctx.esc(x.ticker)}</span><span class="num small">${ctx.pct(x.var_pct)}</span></div>`).join('')}</div></div>`; }).join('')}</div>
            <p class="small muted" style="margin:10px 0 0">Tamanho pelo valor de mercado, cor pela variação do dia (verde sobe, vermelho cai; mais forte = maior variação, até ±3%). ${M.length} maiores empresas; fonte Yahoo Finance. A amplitude usa a carteira completa do Ibovespa (B3) com barras diárias.</p></div>`;
        }
    });

    /* ---------- Regimes de mercado ---------- */
    function regimeEm(v, vix, dxy, brl, i) {
        if (i < 200) return null;
        const mm = (a, w, j) => { let s = 0; for (let k = j - w + 1; k <= j; k++) s += a[k]; return s / w; };
        const p = v[i], m50 = mm(v, 50, i), m200 = mm(v, 200, i), r = []; for (let k = i - 19; k <= i; k++) r.push(Math.log(v[k] / v[k - 1]));
        const mr = r.reduce((a, b) => a + b, 0) / 20, vol = Math.sqrt(r.reduce((a, b) => a + (b - mr) ** 2, 0) / 19) * Math.sqrt(252) * 100;
        const tend = p > m50 && m50 > m200 ? 'alta' : p < m50 && m50 < m200 ? 'baixa' : 'lateral';
        let risco = 0; const sinais = [];
        if (vix != null) { if (vix.nivel > 25) risco--; else if (vix.nivel < 16) risco++; if (vix.d20 > 20) risco--; else if (vix.d20 < -15) risco++; }
        if (dxy != null) { if (dxy > 2) risco--; else if (dxy < -2) risco++; }
        if (brl != null) { if (brl > 3) risco--; else if (brl < -3) risco++; }
        return { p, m50, m200, vol, tend, risco, sinais };
    }
    // modelo de regime (o mesmo na aba Regimes e no Market Intelligence)
    function modeloRegime(H) {
        const d = datas(H['^BVSP']); if (d.length < 210) return null;
        const v = d.map(k => H['^BVSP'][k]), at = (sym, k) => { const S = H[sym] || {}, ds = datas(S).filter(x => x <= k); return ds.length ? { v: S[ds[ds.length - 1]], ds } : null; };
        const ch20 = (sym, k) => { const S = H[sym] || {}, ds = datas(S).filter(x => x <= k); return ds.length > 21 ? (S[ds[ds.length - 1]] / S[ds[ds.length - 21]] - 1) * 100 : null; };
        const vols = []; for (let i = 21; i < v.length; i++) { const r = []; for (let k = i - 19; k <= i; k++) r.push(Math.log(v[k] / v[k - 1])); const m = r.reduce((a, b) => a + b, 0) / 20; vols.push(Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / 19) * Math.sqrt(252) * 100); }
        const pctVol = x => vols.filter(y => y <= x).length / vols.length * 100;
        const rotulo = R => { if (!R) return null; const pv = pctVol(R.vol); if (pv >= 85) return 'Volatilidade alta'; if (R.risco <= -2) return R.tend === 'alta' ? 'Inconclusivo' : 'Risk-off'; if (R.risco >= 2) return R.tend === 'baixa' ? 'Inconclusivo' : 'Risk-on'; return R.tend === 'alta' ? 'Tendência de alta' : R.tend === 'baixa' ? 'Tendência de baixa' : 'Lateral'; };
        const calc = i => { const k = d[i], vx = at('^VIX', k), R = regimeEm(v, vx ? { nivel: vx.v, d20: ch20('^VIX', k) } : null, ch20('DX-Y.NYB', k), ch20('BRL=X', k), i); return R && Object.assign(R, { k }); };
        return { d, v, at, ch20, pctVol, rotulo, calc };
    }
    MODS.push({
        id: 'regimes',
        async html(ctx) {
            const H = await diario(ctx), M = modeloRegime(H); if (!M) return cab('Market Intelligence', 'Regimes de mercado') + '<div class="empty">Histórico curto demais (precisa de 210 pregões do Ibovespa).</div>';
            const { d, v, at, ch20, pctVol, rotulo, calc } = M;
            const hoje = calc(v.length - 1), rot = rotulo(hoje), hist = []; for (let i = 200; i < v.length; i++) { const R = calc(i); hist.push({ k: d[i], r: rotulo(R) }); }
            const COR = { 'Volatilidade alta': '#E8A04C', 'Risk-off': '#EF7373', 'Risk-on': '#5AA9E6', 'Tendência de alta': '#4DC69A', 'Tendência de baixa': '#B85C5C', 'Lateral': '#5B616D', 'Inconclusivo': '#B48CF0' };
            const vx = at('^VIX', d[d.length - 1]), comp = [
                ['Ibovespa × médias', `${ctx.num(hoje.p, 0)} · MM50 ${ctx.num(hoje.m50, 0)} · MM200 ${ctx.num(hoje.m200, 0)}`, `tendência ${hoje.tend}`],
                ['Volatilidade de 20 pregões', `${ctx.num(hoje.vol, 1)}% a.a.`, `percentil ${ctx.num(pctVol(hoje.vol), 0)} do último ano${pctVol(hoje.vol) >= 85 ? ' (alta)' : ''}`],
                ['VIX', vx ? `${ctx.num(vx.v, 1)} (20 pregões ${ctx.pct(ch20('^VIX', d[d.length - 1]))})` : '—', vx ? (vx.v > 25 ? 'medo alto (risk-off)' : vx.v < 16 ? 'calmo (risk-on)' : 'neutro') : ''],
                ['DXY 20 pregões', ctx.pct(ch20('DX-Y.NYB', d[d.length - 1])), 'dólar global forte pesa em emergentes'],
                ['Dólar × real 20 pregões', ctx.pct(ch20('BRL=X', d[d.length - 1])), 'real fraco costuma acompanhar risk-off local']];
            return `${cab('Market Intelligence', 'Regimes de mercado')}
            <div class="panel" style="margin-bottom:14px;display:flex;align-items:center;gap:18px;flex-wrap:wrap"><div><div class="small muted">Regime agora (modelo experimental) · ${ctx.dBR(d[d.length - 1])}</div><div style="font-size:28px;font-weight:700;color:${COR[rot]}">${rot}</div></div>
                <div class="small muted" style="flex:1;min-width:240px">Placar de risco ${hoje.risco > 0 ? '+' : ''}${hoje.risco} (de −4 a +4) e tendência ${hoje.tend}. Quando risco e tendência apontam para lados opostos, o modelo diz <b>inconclusivo</b> em vez de forçar uma leitura.</div></div>
            <div class="panel" style="margin-bottom:14px;overflow-x:auto"><h2>Componentes</h2><table><tbody>${comp.map(c => `<tr><td>${c[0]}</td><td class="num">${c[1]}</td><td class="small muted">${c[2]}</td></tr>`).join('')}</tbody></table></div>
            <div class="panel"><h2>Últimos ${hist.length} pregões</h2><div style="display:flex;height:26px;border-radius:4px;overflow:hidden">${hist.map(h => `<span title="${dBRc(h.k)}: ${h.r}" style="flex:1;background:${COR[h.r]}"></span>`).join('')}</div>
                <div style="display:flex;justify-content:space-between" class="small muted mono"><span>${dBRc(hist[0].k)}</span><span>${dBRc(hist[hist.length - 1].k)}</span></div>
                <div style="margin-top:8px">${Object.keys(COR).map(k => leg(COR[k], k)).join('')}</div>
                <p class="small muted" style="margin:8px 0 0">Regras: volatilidade de 20 pregões no percentil 85 do ano ou acima → volatilidade alta. Placar de risco: VIX acima de 25 (−1) ou abaixo de 16 (+1); VIX subindo mais de 20% em 20 pregões (−1) ou caindo mais de 15% (+1); DXY ±2% (−/+1); dólar × real ±3% (−/+1). Placar ≤ −2 → risk-off, ≥ +2 → risk-on (inconclusivo se a tendência do Ibovespa disser o contrário). No resto vale a tendência pelas médias de 50 e 200. Modelo didático, sem teste fora da amostra; não é sinal de operação.</p></div>`;
        }
    });

    /* ---------- Análise macro ---------- */
    const sgs = n => fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/1?formato=json`).then(r => r.ok ? r.json() : []).then(l => l[0] || null).catch(() => null);
    async function focus() {
        const ano = new Date().getFullYear(), q = (ind, ref) => fetch(`https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$top=1&$format=json&$orderby=Data%20desc&$select=Indicador,Data,DataReferencia,Mediana&$filter=Indicador%20eq%20'${encodeURIComponent(ind)}'%20and%20DataReferencia%20eq%20'${ref}'`).then(r => r.ok ? r.json() : null).then(j => j && j.value && j.value[0]).catch(() => null);
        const inds = ['IPCA', 'Selic', 'PIB Total', 'Câmbio'];
        const L = await Promise.all(inds.flatMap(i => [q(i, ano), q(i, ano + 1)]));
        return { ano, linhas: inds.map((i, k) => ({ i, a: L[k * 2], b: L[k * 2 + 1] })) };
    }
    // dias de decisão do Copom: 2026 (Comunicado 43.383) e 2027 (Comunicado 45.452, de 23/06/2026), mais o que data/copom-calendario.json trouxer.
    // Quando o Banco Central divulgar o ano seguinte, basta atualizar o arquivo: a tela não fica mais sem a próxima reunião.
    const COPOM = ['2026-01-28', '2026-03-18', '2026-04-29', '2026-06-17', '2026-08-05', '2026-09-16', '2026-11-04', '2026-12-09',
        '2027-01-27', '2027-03-17', '2027-04-28', '2027-06-16', '2027-08-04', '2027-09-22', '2027-10-27', '2027-12-08'];
    const copomDatas = cal => [...new Set(COPOM.concat(((cal && cal.reunioes) || []).map(r => r && r.decisao).filter(d => /^\d{4}-\d{2}-\d{2}$/.test(String(d)))))].sort();
    // o que data/copom.json diz: 'previa' (reunião por vir), 'resultado' (a última já decidida) ou 'velho' (já houve reunião depois dela)
    const copomFase = (cop, datas, hoje) => !cop ? null : cop.data > hoje || (cop.data === hoje && !cop.resultado) ? 'previa' : cop.resultado && !datas.some(d => d > cop.data && d < hoje) ? 'resultado' : 'velho';
    MODS.push({
        id: 'macro',
        async html(ctx) {
            const [selicB, ipcaB, cdiB, ptax, F, cop, cur, cal, bcb] = await Promise.all([sgs(432), sgs(13522), sgs(4389), sgs(1), focus(), pub('copom'), pub('curva'), pub('copom-calendario'), pub('bcb')]);
            // o Banco Central às vezes não responde a uma das séries: aí vale o número que o robô do site guardou no dia (data/bcb.json), com a data dele
            const ouSite = (x, k) => x || (bcb && bcb[k] && isFinite(bcb[k].valor) ? bcb[k] : null), selic = ouSite(selicB, 'selic'), ipca = ouSite(ipcaB, 'ipca12m'), cdi = ouSite(cdiB, 'cdi');
            const hoje = ctx.hoje(), reunioes = copomDatas(cal), prox = reunioes.find(d => d >= hoje), anoC = (prox || hoje).slice(0, 4), fase = copomFase(cop, reunioes, hoje), res = cop && cop.resultado, ipcaF = F.linhas[0].b || F.linhas[0].a;
            const real = selic && ipcaF ? ((1 + Number(selic.valor) / 100) / (1 + ipcaF.Mediana / 100) - 1) * 100 : null;
            const H = cur && cur.historico ? cur.historico : {}, ks = Object.keys(H).sort(), u = ks[ks.length - 1], a30 = ks.filter(k => k <= new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).pop() || ks[0];
            const pre = k => (H[k] && H[k].pre || []).filter(x => x.anos > 0.3);
            let curva = '';
            if (u) { const A = pre(u), B = pre(a30), W = 720, G = 170, xs = A.map(x => x.anos), ys = [...A, ...B].map(x => x.taxa), x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(...ys) - .1, hi = Math.max(...ys) + .1, X = v => (v - x0) / ((x1 - x0) || 1) * W, Y = v => G - (v - lo) / (hi - lo) * G;
                const pl = (L, c, w) => `<polyline points="${L.map(x => `${X(x.anos).toFixed(1)},${Y(x.taxa).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}"/>${L.map(x => `<circle cx="${X(x.anos).toFixed(1)}" cy="${Y(x.taxa).toFixed(1)}" r="3" fill="${c}" stroke="none"><title>${ctx.esc(x.titulo)}: ${ctx.num(x.taxa, 2)}%</title></circle>`).join('')}`;
                curva = `<div style="margin-bottom:6px">${leg('var(--gold)', 'Hoje ' + ctx.dBR(u))}${leg('#9299A6', 'Há ~30 dias ' + ctx.dBR(a30))}</div><svg viewBox="-50 -8 ${W + 60} ${G + 28}" style="width:100%;height:auto" role="img" aria-label="Curva de juros prefixada">${pl(B, '#9299A6', 1.5)}${pl(A, 'var(--gold)', 2)}
                    ${svgTxt(-6, (Y(hi) + 4).toFixed(1), ctx.num(hi, 1) + '%', 'end')}${svgTxt(-6, (Y(lo) + 4).toFixed(1), ctx.num(lo, 1) + '%', 'end')}${svgTxt(0, G + 20, ctx.num(x0, 1) + ' ano')}${svgTxt(W, G + 20, ctx.num(x1, 1) + ' anos', 'end')}</svg>`; }
            const v = x => x ? Number(x.valor) : null;
            return `${cab('Market Intelligence', 'Análise macro')}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:14px">
                ${kpi('Selic meta', selic ? ctx.num(v(selic), 2) + '%' : '—', selic ? `em ${ctx.esc(selic.data.split('/').reverse().join('-') > hoje ? ctx.dBR(hoje) : selic.data)}` : 'BCB indisponível')}
                ${kpi('IPCA 12 meses', ipca ? ctx.num(v(ipca), 2) + '%' : '—', ipca ? 'até ' + ipca.data.slice(3) : '')}
                ${kpi('CDI (ao ano)', cdi ? ctx.num(v(cdi), 2) + '%' : '—', cdi ? cdi.data : '')}
                ${kpi('Juro real ex-ante', real != null ? ctx.num(real, 2) + '%' : '—', 'Selic ÷ IPCA esperado (Focus)')}
                ${kpi('Dólar PTAX', ptax ? 'R$ ' + ctx.num(v(ptax), 4) : '—', ptax ? ptax.data : '')}
                ${kpi('Próximo Copom', prox ? ctx.dBR(prox) : '—', prox ? `em ${Math.round((new Date(prox + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5)} dia(s)` : '')}
            </div>
            <div class="grid g2" style="align-items:start">
            <div class="panel" style="overflow-x:auto"><h2>Boletim Focus <span class="src">MEDIANAS</span></h2><table><thead><tr><th></th><th class="r">${F.ano}</th><th class="r">${F.ano + 1}</th></tr></thead><tbody>
                ${F.linhas.map(l => `<tr><td>${l.i === 'PIB Total' ? 'PIB' : l.i === 'Câmbio' ? 'Câmbio (R$/US$)' : l.i + (l.i === 'Selic' ? ' (fim do ano)' : '')}</td><td class="r num">${l.a ? ctx.num(l.a.Mediana, 2) : '—'}</td><td class="r num">${l.b ? ctx.num(l.b.Mediana, 2) : '—'}</td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Banco Central, Expectativas de Mercado${F.linhas[0].a ? ' · pesquisa de ' + ctx.dBR(F.linhas[0].a.Data) : ''}.</p></div>
            <div class="panel"><h2>Copom</h2>${cop ? `<p><b>${ctx.esc(cop.reuniao)} reunião (${ctx.dBR(cop.data)}):</b> Selic em ${ctx.num(cop.selic_atual, 2)}%.</p>${fase === 'velho' ? `<p class="small gold">O resultado da reunião de ${ctx.dBR(reunioes.filter(d => d < hoje).pop())} ainda não entrou aqui.</p>` : fase === 'resultado' ? `<p class="small">${ctx.esc(res.titulo || '')}.</p><div class="small muted">${ctx.esc(res.trecho || '')}</div>` : `<p class="small">${ctx.esc(cop.expectativa && cop.expectativa.resumo || '')}</p>`}${fase === 'previa' && cop.expectativa && cop.expectativa.probabilidade_manutencao != null ? `<p class="small muted">Probabilidade de manutenção: ${ctx.num(cop.expectativa.probabilidade_manutencao, 1)}% (${ctx.esc(cop.expectativa.probabilidade_fonte || '')}).</p>` : ''}` : '<p class="muted">Sem dados.</p>'}
                <p class="small muted">Reuniões de ${anoC}: ${reunioes.filter(d => d.startsWith(anoC)).map(d => d < hoje ? `<s>${dBRc(d)}</s>` : `<b>${dBRc(d)}</b>`).join(' · ')}.</p></div>
            </div>
            <div class="panel" style="margin-top:14px"><h2>Curva de juros prefixada <span class="src">TESOURO DIRETO</span></h2>${curva || '<p class="muted small">Sem dados da curva.</p>'}<p class="small muted" style="margin:8px 0 0">Taxas dos títulos prefixados do Tesouro por prazo, como aproximação da curva DI (as taxas DI em tempo real da B3 são dados licenciados).</p></div>`;
        }
    });

    /* ---------- Cenários econômicos ---------- */
    MODS.push({
        id: 'cenarios',
        async html(ctx) {
            const [rea, cop, calC] = await Promise.all([pub('reacoes'), pub('copom'), pub('copom-calendario')]);
            const hojeC = ctx.hoje(), RC = copomDatas(calC), proxC = RC.find(d => d >= hojeC), previa = copomFase(cop, RC, hojeC) === 'previa';
            const R = (rea && rea.registros) || [], g = {};
            R.forEach(x => { if (!x.surpresa) return; const k = x.tipo + '|' + x.surpresa; (g[k] = g[k] || { tipo: x.tipo, nome: x.evento.split(' — ')[0].split(' (')[0], s: x.surpresa, L: [] }).L.push(x); });
            const med = a => { const b = a.filter(v => v != null).sort((x, y) => x - y); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };
            const G = Object.values(g).filter(x => x.L.length >= 2).sort((a, b) => a.nome.localeCompare(b.nome) || a.s.localeCompare(b.s));
            const SUR = { acima: 'acima do esperado', abaixo: 'abaixo do esperado', 'em linha': 'em linha' };
            return `${cab('Market Intelligence', 'Cenários econômicos')}
            ${!previa ? `<div class="panel" style="margin-bottom:14px"><h2>Próximo Copom</h2><div class="small muted">${proxC ? `A próxima decisão sai em ${ctx.dBR(proxC)}, a partir das 18h30 de Brasília. ` : ''}Os caminhos até WIN, WDO e DI aparecem aqui quando a prévia da reunião entrar no site.</div></div>` : cop && cop.cenarios ? `<div class="panel" style="margin-bottom:14px;overflow-x:auto"><h2>Próximo Copom: caminhos até WIN, WDO e DI <span class="lx-demo src">REAÇÃO TÍPICA</span></h2><table><thead><tr><th>Cenário</th><th>DI</th><th>WDO</th><th>WIN</th></tr></thead><tbody>
                ${cop.cenarios.map(c => `<tr><td style="min-width:140px"><b>${ctx.esc(c.titulo)}</b><div class="small muted">${ctx.esc(c.rotulo || '')}</div></td><td class="small">${ctx.esc(c.di)}</td><td class="small">${ctx.esc(c.wdo)}</td><td class="small">${ctx.esc(c.win)}</td></tr>`).join('')}</tbody></table></div>` : ''}
            <div class="panel" style="overflow-x:auto"><h2>Choques de dados: o que aconteceu nas últimas vezes <span class="src">${R.length} DIVULGAÇÕES</span></h2>
            <table><thead><tr><th>Dado</th><th>Resultado</th><th class="r">Vezes</th><th class="r">WIN (mediana)</th><th class="r">WDO (mediana)</th><th class="r">DI 2 anos (mediana)</th><th>Período</th></tr></thead><tbody>
                ${G.map(x => { const ds = x.L.map(y => y.data).sort(); return `<tr><td>${ctx.esc(x.nome)}</td><td class="small">${SUR[x.s] || ctx.esc(x.s)}</td><td class="r num">${x.L.length}</td><td class="r num ${ctx.cls(med(x.L.map(y => y.win)))}">${ctx.pct(med(x.L.map(y => y.win)))}</td><td class="r num ${ctx.cls(med(x.L.map(y => y.wdo)))}">${ctx.pct(med(x.L.map(y => y.wdo)))}</td><td class="r num ${ctx.cls(med(x.L.map(y => y.di_bps)))}">${med(x.L.map(y => y.di_bps)) != null ? ctx.num(med(x.L.map(y => y.di_bps)), 1) + ' bps' : '—'}</td><td class="small muted" style="white-space:nowrap">${dBRc(ds[0])}–${dBRc(ds[ds.length - 1])}</td></tr>`; }).join('')}</tbody></table>
            <p class="small muted" style="margin:8px 0 0">${ctx.esc((rea && rea.metodo) || '')} DI: ${ctx.esc((rea && rea.metodo_di) || 'variação da taxa de 2 anos do dia do dado ao pregão seguinte')}. Só aparecem combinações com pelo menos 2 casos. Amostras pequenas: a próxima reação pode ser bem diferente da mediana.</p></div>`;
        }
    });

    /* ---------- Pre-Market Intelligence ---------- */
    const PM = [['EUA (futuros)', [['ES=F', 'S&P 500 fut.'], ['NQ=F', 'Nasdaq fut.'], ['YM=F', 'Dow fut.'], ['^VIX', 'VIX']]],
        ['Brasil lá fora', [['EWZ', 'EWZ'], ['BRL=X', 'Dólar × real']]],
        ['Ásia (já fechou)', [['^N225', 'Nikkei'], ['^HSI', 'Hang Seng'], ['000001.SS', 'Xangai']]],
        ['Europa', [['^STOXX50E', 'Euro Stoxx 50'], ['^GDAXI', 'DAX'], ['^FTSE', 'FTSE 100']]],
        ['Commodities', [['BZ=F', 'Brent'], ['CL=F', 'WTI'], ['GC=F', 'Ouro'], ['HG=F', 'Cobre']]],
        ['Moedas, juros e cripto', [['DX-Y.NYB', 'DXY'], ['^TNX', 'Juro 10a EUA'], ['BTC-USD', 'Bitcoin']]]];
    MODS.push({
        id: 'premarket',
        async html(ctx) {
            const sims = PM.flatMap(g => g[1].map(x => x[0])), [q, H, cal] = await Promise.all([cotas(ctx, sims), diario(ctx).catch(() => ({})), pub('calendario')]);
            const hoje = ctx.hoje(), ev = ((cal && cal.eventos) || []).filter(e => e.data === hoje || e.data === new Date(Date.now() + 864e5).toLocaleDateString('sv-SE', ctx.BRT)).sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
            const ib = H['^BVSP'] || {}, di = datas(ib), ibU = di.length ? ib[di[di.length - 1]] : null, ibA = di.length > 1 ? ib[di[di.length - 2]] : null;
            // estudo: quando o S&P cai/sobe forte num dia, como o Ibovespa fecha no pregão seguinte
            const sp = H['^GSPC'] || {}, ds = datas(sp), est = { cai: [], sobe: [] };
            for (let i = 1; i < ds.length; i++) { const r = (sp[ds[i]] / sp[ds[i - 1]] - 1) * 100; if (Math.abs(r) < 1) continue; const j = di.findIndex(k => k > ds[i]); if (j <= 0) continue; est[r < 0 ? 'cai' : 'sobe'].push((ib[di[j]] / ib[di[j - 1]] - 1) * 100); }
            const resumo = a => { if (!a.length) return '—'; const b = a.slice().sort((x, y) => x - y), md = b[Math.floor((b.length - 1) / 2)], m = a.reduce((x, y) => x + y, 0) / a.length; return `mediana <b class="${ctx.cls(md)}">${ctx.pct(md)}</b> · média ${ctx.pct(m)} · de ${ctx.pct(b[0])} a ${ctx.pct(b[b.length - 1])}`; };
            const quando = Object.values(q).map(x => x.quando).filter(Boolean).sort().pop();
            return `${cab('Mercado', 'Pré-mercado')}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:14px">
                ${kpi('Ibovespa (último fechamento)', ibU ? ctx.num(ibU, 0) : '—', ibU && ibA ? `<span class="${ctx.cls(ibU - ibA)}">${ctx.pct((ibU / ibA - 1) * 100)}</span> em ${ctx.dBR(di[di.length - 1])}` : '')}
                ${kpi('Cotações', quando ? new Date(quando).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, ctx.BRT)) : '—', 'horário de Brasília, atraso de ~15 min')}
                ${kpi('Agenda', ev.length + ' evento(s)', 'hoje e amanhã')}
            </div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;margin-bottom:14px">${PM.map(([g, L]) => `<div class="panel"><h2>${g}</h2><div class="q-grid">${L.map(([s, n]) => { const c = q[s] || {}, v = c.var, a = Math.min(1, Math.abs(v || 0) / 2.5), bg = v == null ? 'var(--surface)' : v >= 0 ? `rgba(47,191,138,${(.12 + a * .5).toFixed(2)})` : `rgba(240,82,91,${(.12 + a * .5).toFixed(2)})`; return `<div class="q-tile" style="background:${bg}"><span class="n">${n}</span><span class="v">${c.preco != null ? ctx.num(c.preco, s === 'BRL=X' ? 4 : 2) : '—'}</span><span class="p">${ctx.pct(v)}</span></div>`; }).join('')}</div></div>`).join('')}</div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Agenda <span class="src">HOJE E AMANHÃ</span></h2>${ev.length ? ev.map(e => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="small mono muted">${dBRc(e.data)} ${ctx.esc(e.hora || '')} · ${ctx.esc(e.pais)} · ${'●'.repeat(e.importancia || 1)}</div><b>${ctx.esc(e.evento)}</b>${e.consenso ? `<div class="small">Consenso: ${ctx.esc(e.consenso)}${e.anterior ? ' · anterior: ' + ctx.esc(e.anterior) : ''}</div>` : ''}${e.nota ? `<div class="small muted">${ctx.esc(e.nota)}</div>` : ''}</div>`).join('') : '<p class="muted small">Nada relevante na agenda.</p>'}</div>
            <div class="panel"><h2>Estudo: S&P forte, Ibovespa no pregão seguinte <span class="src">1 ANO</span></h2>
                <p><b>S&P caiu 1% ou mais</b> (${est.cai.length} vezes): ${resumo(est.cai)}</p>
                <p><b>S&P subiu 1% ou mais</b> (${est.sobe.length} vezes): ${resumo(est.sobe)}</p>
                <p class="small muted" style="margin:8px 0 0">Variação do Ibovespa do fechamento ao fechamento no primeiro pregão brasileiro depois do dia do S&P. Período: ${ds.length ? dBRc(ds[0]) + ' a ' + dBRc(ds[ds.length - 1]) : '—'}. Amostra pequena e um ano só: descreve o passado, não prevê o próximo pregão.</p></div>
            </div>`;
        }
    });
    window.LXPRO_MERCADO = { copomDatas, copomFase, diario, cotas, modeloRegime, SER, NOME, corr, pares, datas };
})();

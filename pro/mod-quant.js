/* Lectnex PRO · Backtest e Quant Lab com fechamentos diários reais (Yahoo, até 10 anos) pela função privada "cotacoes".
   Sem look-ahead: o sinal é calculado com o fechamento do dia t e a posição só vale a partir do retorno do dia t+1.
   Custos: % por troca de posição (entrada ou saída). WIN intradiário não entra: não há fonte gratuita de barras de minuto. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const EST = {
        medias: { nome: 'Cruzamento de médias', p: [['a', 'Média rápida', 20, 2, 100], ['b', 'Média lenta', 100, 10, 300]], desc: p => `comprado quando a média de ${p.a} dias está acima da de ${p.b}` },
        rompimento: { nome: 'Rompimento (canal de Donchian)', p: [['a', 'Entrada: máxima de N dias', 55, 5, 250], ['b', 'Saída: mínima de N dias', 20, 3, 150]], desc: p => `compra quando fecha acima da máxima de ${p.a} dias; sai quando fecha abaixo da mínima de ${p.b}` },
        ifr: { nome: 'IFR (RSI) de reversão', p: [['a', 'Período do IFR', 14, 2, 50], ['b', 'Compra abaixo de', 30, 5, 50]], desc: p => `compra quando o IFR(${p.a}) fica abaixo de ${p.b}; sai quando passa de ${100 - p.b}` },
        tendencia: { nome: 'Filtro de tendência', p: [['a', 'Média (dias)', 200, 20, 300], ['b', 'Folga (%)', 0, 0, 10]], desc: p => `comprado quando o preço está ${p.b}% acima da média de ${p.a} dias` }
    };
    const mm = (v, n, i) => { if (i < n - 1) return null; let s = 0; for (let k = i - n + 1; k <= i; k++) s += v[k]; return s / n; };
    function sinais(v, est, p, vendido) {
        const n = v.length, pos = new Array(n).fill(0);
        if (est === 'medias') for (let i = 0; i < n; i++) { const f = mm(v, p.a, i), s = mm(v, p.b, i); pos[i] = f == null || s == null ? 0 : f > s ? 1 : vendido ? -1 : 0; }
        else if (est === 'rompimento') { let st = 0; for (let i = 0; i < n; i++) { if (i >= p.a) { const mx = Math.max(...v.slice(i - p.a, i)); if (v[i] > mx) st = 1; } if (i >= p.b && st === 1) { const mn = Math.min(...v.slice(i - p.b, i)); if (v[i] < mn) st = vendido ? -1 : 0; } if (vendido && st === -1 && i >= p.a && v[i] > Math.max(...v.slice(i - p.a, i))) st = 1; pos[i] = st; } }
        else if (est === 'ifr') { let g = 0, l = 0, st = 0; for (let i = 1; i < n; i++) { const d = v[i] - v[i - 1]; if (i <= p.a) { g += Math.max(0, d) / p.a; l += Math.max(0, -d) / p.a; } else { g = (g * (p.a - 1) + Math.max(0, d)) / p.a; l = (l * (p.a - 1) + Math.max(0, -d)) / p.a; }
            if (i >= p.a) { const rsi = l === 0 ? 100 : 100 - 100 / (1 + g / l); if (rsi < p.b) st = 1; else if (rsi > 100 - p.b) st = vendido ? -1 : 0; } pos[i] = st; } }
        else if (est === 'tendencia') for (let i = 0; i < n; i++) { const m = mm(v, p.a, i); pos[i] = m == null ? 0 : v[i] > m * (1 + p.b / 100) ? 1 : vendido ? -1 : 0; }
        return pos;
    }
    function rodar(v, d, est, p, custo, vendido, ini, fim) {
        const pos = sinais(v, est, p, vendido), a = ini || 1, b = fim || v.length; let eq = 1, bh = 1, pico = 1, dd = 0, trocas = 0, exp = 0; const curva = [{ d: d[a - 1], eq: 1, bh: 1 }], rets = [], ops = []; let op = null;
        for (let i = a; i < b; i++) {
            const r = v[i] / v[i - 1] - 1, pz = pos[i - 1], pa = i >= 2 ? pos[i - 2] : 0;
            let ri = pz * r; if (pz !== pa) { const t = Math.abs(pz - pa); ri -= t * custo; trocas += t; if (op && pa !== 0) { ops.push(op); op = null; } if (pz !== 0) op = { ini: d[i - 1], lado: pz, r: 1 }; }
            if (op) op.r *= 1 + ri; eq *= 1 + ri; bh *= 1 + r; pico = Math.max(pico, eq); dd = Math.min(dd, eq / pico - 1); if (pz !== 0) exp++; rets.push(ri); curva.push({ d: d[i], eq, bh });
        }
        if (op) ops.push(op);
        const anos = (b - a) / 252, m = rets.reduce((x, y) => x + y, 0) / (rets.length || 1), sd = Math.sqrt(rets.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, rets.length - 1));
        const g = ops.filter(o => o.r > 1), l = ops.filter(o => o.r < 1), gG = g.reduce((x, o) => x + o.r - 1, 0), gL = -l.reduce((x, o) => x + o.r - 1, 0);
        return { curva, rets, eq, bh, cagr: Math.pow(eq, 1 / Math.max(anos, 1e-9)) - 1, cagrBH: Math.pow(bh, 1 / Math.max(anos, 1e-9)) - 1, dd, sharpe: sd ? m / sd * Math.sqrt(252) : null, trocas, ops: ops.length, exp: exp / Math.max(1, b - a),
            payoff: g.length && l.length ? (gG / g.length) / (gL / l.length) : null, pf: gL ? gG / gL : null, anos };
    }
    async function serie(ctx, sim, anos) {
        const k = sim + '|' + anos, c = ctx.cache.bt = ctx.cache.bt || {}; if (c[k]) return c[k];
        const { data, error } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: [sim], historico: true, diario: true, anos } });
        if (error) throw new Error('histórico indisponível agora'); const S = (data && data.historico && data.historico[sim]) || {}, d = Object.keys(S).sort();
        return (c[k] = { d, v: d.map(x => S[x]) });
    }
    const simbolo = t => { t = t.trim().toUpperCase(); return /^[A-Z]{4}\d{1,2}$/.test(t) ? t + '.SA' : t; };
    const cab = t => `<div class="page-h"><h1>Trader PRO<span class="dot">·</span><em>${t}</em></h1></div>`;
    const kpi = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    function grafico(ctx, curva, extra) {
        const W = 720, G = 200, L = curva, vals = L.flatMap(c => [c.eq, c.bh, ...(extra ? [c.x] : [])]).filter(v => v != null), lo = Math.min(...vals), hi = Math.max(...vals);
        const X = k => k / (L.length - 1) * W, Y = v => G - (Math.log(v) - Math.log(lo)) / ((Math.log(hi) - Math.log(lo)) || 1) * G, pl = (k, c, w) => `<polyline points="${L.map((p, i) => p[k] == null ? '' : `${X(i).toFixed(1)},${Y(p[k]).toFixed(1)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
        const t = (x, y, s, a) => `<text x="${x}" y="${y}" fill="var(--muted)" stroke="none" font-size="11" ${a ? `text-anchor="${a}"` : ''} font-family="JetBrains Mono, monospace">${s}</text>`;
        return `<svg viewBox="-50 -8 ${W + 60} ${G + 28}" style="width:100%;height:auto" role="img" aria-label="Curva do backtest">${pl('bh', '#9299A6', 1.5)}${extra ? pl('x', '#5AA9E6', 1.5) : ''}${pl('eq', 'var(--gold)', 2)}
            ${t(-6, (Y(hi) + 4).toFixed(1), '×' + ctx.num(hi, 2), 'end')}${t(-6, (Y(lo) + 4).toFixed(1), '×' + ctx.num(lo, 2), 'end')}${t(0, G + 20, L[0].d.split('-').reverse().join('/'))}${t(W, G + 20, L[L.length - 1].d.split('-').reverse().join('/'), 'end')}</svg>`;
    }
    const leg = (cor, t) => `<span class="small" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><span style="width:14px;height:3px;background:${cor};display:inline-block"></span>${t}</span>`;
    function form(ctx, C, id) {
        return `<form id="${id}" class="panel" autocomplete="off" style="margin-bottom:14px"><h2>Configuração <span class="lx-demo src">SIMULAÇÃO · DADOS HISTÓRICOS DE MERCADO</span></h2>
            <div class="fgrid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr))">
                <label>Ativo<input name="ativo" value="${ctx.esc(C.ativo)}" maxlength="15" style="text-transform:uppercase" placeholder="^BVSP, PETR4, BOVA11, ^GSPC"></label>
                <label>Anos de histórico<select name="anos">${[2, 3, 5, 10].map(a => `<option ${a === C.anos ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
                <label>Estratégia<select name="est">${Object.entries(EST).map(([k, e]) => `<option value="${k}" ${k === C.est ? 'selected' : ''}>${e.nome}</option>`).join('')}</select></label>
                ${EST[C.est].p.map(([k, n, , mi, ma]) => `<label>${n}<input name="${k}" type="number" min="${mi}" max="${ma}" step="1" value="${C[k] ?? EST[C.est].p.find(x => x[0] === k)[2]}"></label>`).join('')}
                <label>Custo por troca (%)<input name="custo" type="number" step="0.01" min="0" value="${C.custo}"></label>
                <label style="flex-direction:row;align-items:center;gap:8px"><input name="vendido" type="checkbox" ${C.vendido ? 'checked' : ''} style="width:auto"> Ficar vendido no sinal contrário</label>
            </div><button class="btn btn-gold" type="submit" style="margin-top:10px">Rodar</button></form>`;
    }
    function lerForm(f, C) { const g = n => f.elements[n]; const est = g('est').value, o = { ativo: g('ativo').value.trim().toUpperCase() || '^BVSP', anos: +g('anos').value, est, custo: Math.max(0, +g('custo').value || 0), vendido: g('vendido').checked };
        EST[est].p.forEach(([k, , def, mi, ma]) => { const el = g(k); o[k] = el && est === C.est ? Math.max(mi, Math.min(ma, Math.round(+el.value || def))) : def; }); return o; }
    const padrao = { ativo: '^BVSP', anos: 5, est: 'medias', a: 20, b: 100, custo: 0.05, vendido: false };

    /* ---------- Backtest ---------- */
    MODS.push({
        id: 'backtest',
        async html(ctx) {
            const C = Object.assign({}, padrao, ctx.PREFS.backtest || {}), sim = simbolo(C.ativo);
            let S; try { S = await serie(ctx, sim, C.anos); } catch (e) { return cab('Backtest') + form(ctx, C, 'bt-form') + `<div class="alert">${ctx.esc(e.message)}</div>`; }
            if (S.v.length < 260) return cab('Backtest') + form(ctx, C, 'bt-form') + `<div class="empty">Sem histórico suficiente para ${ctx.esc(sim)} (${S.v.length} pregões).</div>`;
            const p = { a: C.a, b: C.b }, R = rodar(S.v, S.d, C.est, p, C.custo / 100, C.vendido);
            return `${cab('Backtest')}${form(ctx, C, 'bt-form')}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));margin-bottom:14px">
                ${kpi('Retorno anual (CAGR)', `<span class="${ctx.cls(R.cagr)}">${ctx.pct(R.cagr * 100)}</span>`, `comprar e segurar: ${ctx.pct(R.cagrBH * 100)}`)}
                ${kpi('Resultado total', '×' + ctx.num(R.eq, 2), `comprar e segurar ×${ctx.num(R.bh, 2)}`)}
                ${kpi('Drawdown máximo', `<span class="neg">${ctx.pct(R.dd * 100)}</span>`, 'maior queda do pico')}
                ${kpi('Sharpe (sem taxa livre)', R.sharpe != null ? ctx.num(R.sharpe, 2) : '—', 'retorno ÷ volatilidade, anualizado')}
                ${kpi('Operações', R.ops, `${ctx.num(R.exp * 100, 0)}% do tempo posicionado`)}
                ${kpi('Payoff · profit factor', `${R.payoff != null ? ctx.num(R.payoff, 2) : '—'} · ${R.pf != null ? ctx.num(R.pf, 2) : '—'}`, 'por operação, depois dos custos')}
            </div>
            <div class="panel"><h2>${ctx.esc(sim)} · ${EST[C.est].nome} <span class="src">${S.v.length} PREGÕES</span></h2><div style="margin-bottom:6px">${leg('var(--gold)', 'Estratégia')}${leg('#9299A6', 'Comprar e segurar')}</div>${grafico(ctx, R.curva)}
                <p class="small muted" style="margin:8px 0 0">Regra: ${EST[C.est].desc(p)}${C.vendido ? ', vendido no sinal contrário' : ''}. Escala logarítmica. Fechamentos diários do Yahoo (preço sem proventos: em ações que pagam muito dividendo, o "comprar e segurar" fica subestimado). Custo de ${ctx.num(C.custo, 2)}% a cada troca de posição. Sinal no fechamento, posição a partir do dia seguinte (sem olhar o futuro). Para o WIN, use o Ibovespa (^BVSP) como aproximação diária: o backtest intradiário precisaria de barras de minuto licenciadas. Resultado passado não garante futuro; teste a robustez no <a href="#/quantlab">Quant Lab</a>.</p></div>`;
        },
        ligar(ctx) { const f = ctx.$('bt-form'); if (!f) return; f.elements.est.onchange = () => { ctx.PREFS.backtest = Object.assign(lerForm(f, {}), { est: f.elements.est.value }); ctx.render(); }; f.onsubmit = e => { e.preventDefault(); ctx.PREFS.backtest = lerForm(f, Object.assign({}, padrao, ctx.PREFS.backtest || {})); ctx.salvarPrefs(); ctx.render(); }; }
    });

    /* ---------- Quant Lab ---------- */
    function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    MODS.push({
        id: 'quantlab',
        async html(ctx) {
            const C = Object.assign({}, padrao, ctx.PREFS.backtest || {}), sim = simbolo(C.ativo), E = EST[C.est];
            let S; try { S = await serie(ctx, sim, C.anos); } catch (e) { return cab('Quant Lab') + form(ctx, C, 'ql-form') + `<div class="alert">${ctx.esc(e.message)}</div>`; }
            const n = S.v.length; if (n < 500) return cab('Quant Lab') + form(ctx, C, 'ql-form') + `<div class="empty">O Quant Lab precisa de pelo menos 2 anos de pregões (${n} disponíveis).</div>`;
            const [pa, pb] = E.p, ga = [...new Set([0.5, 0.75, 1, 1.5, 2].map(f => Math.max(pa[3], Math.min(pa[4], Math.round(C.a * f)))))], gb = [...new Set([0.5, 0.75, 1, 1.5, 2].map(f => Math.max(pb[3], Math.min(pb[4], Math.round(C.b * f)))))];
            const corte = Math.floor(n * 0.7), cus = C.custo / 100;
            const grade = (ini, fim) => ga.map(a => gb.map(b => (C.est === 'medias' && a >= b) ? null : rodar(S.v, S.d, C.est, { a, b }, cus, C.vendido, ini, fim)));
            const GI = grade(1, corte), GO = grade(corte, n);
            const melhor = (() => { let m = null; GI.forEach((l, i) => l.forEach((r, j) => { if (r && r.sharpe != null && (!m || r.sharpe > m.s)) m = { s: r.sharpe, i, j }; })); return m; })();
            const cor = v => v == null ? 'transparent' : v >= 0 ? `rgba(77,198,154,${Math.min(.8, Math.abs(v) / 1.5).toFixed(2)})` : `rgba(239,115,115,${Math.min(.8, Math.abs(v) / 1.5).toFixed(2)})`;
            const mapa = (G, tit) => `<div><div class="small muted" style="margin-bottom:4px">${tit}</div><table style="font-size:12px"><thead><tr><th>${pa[1]} \\ ${pb[1]}</th>${gb.map(b => `<th class="r">${b}</th>`).join('')}</tr></thead><tbody>${ga.map((a, i) => `<tr><td class="num"><b>${a}</b></td>${gb.map((b, j) => { const r = G[i][j]; return `<td class="r num" style="background:${cor(r && r.sharpe)};${melhor && melhor.i === i && melhor.j === j ? 'outline:1px solid var(--gold)' : ''}">${r && r.sharpe != null ? ctx.num(r.sharpe, 2) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
            // walk-forward: otimiza em 2 anos, aplica nos 6 meses seguintes, encadeia só os períodos fora da amostra
            const tr = 504, te = 126, wf = []; let eqW = 1, eqB = 1; const curvaW = [];
            for (let s = tr + 1; s + 1 < n; s += te) {
                let best = null; ga.forEach(a => gb.forEach(b => { if (C.est === 'medias' && a >= b) return; const r = rodar(S.v, S.d, C.est, { a, b }, cus, C.vendido, s - tr, s); if (r.sharpe != null && (!best || r.sharpe > best.s)) best = { s: r.sharpe, a, b }; }));
                if (!best) continue; const fim = Math.min(n, s + te), r = rodar(S.v, S.d, C.est, { a: best.a, b: best.b }, cus, C.vendido, s, fim);
                r.rets.forEach((x, k) => { eqW *= 1 + x; eqB *= S.v[s + k] / S.v[s + k - 1]; curvaW.push({ d: S.d[s + k], eq: eqW, bh: eqB }); }); wf.push({ ini: S.d[s], fim: S.d[fim - 1], a: best.a, b: best.b, r: r.eq - 1 });
            }
            // bootstrap em blocos de 20 pregões dos retornos diários da estratégia com os parâmetros atuais
            const base = rodar(S.v, S.d, C.est, { a: C.a, b: C.b }, cus, C.vendido), R = base.rets, rnd = rng(7), B = [];
            for (let k = 0; k < 600; k++) { let eq = 1, pico = 1, dd = 0; for (let i = 0; i < R.length; i += 20) { const o = Math.floor(rnd() * (R.length - 20)); for (let j = 0; j < 20 && i + j < R.length; j++) { eq *= 1 + R[o + j]; pico = Math.max(pico, eq); dd = Math.min(dd, eq / pico - 1); } } B.push({ c: Math.pow(eq, 1 / base.anos) - 1, dd }); }
            const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(p * (b.length - 1))]; }, cs = B.map(b => b.c), ds = B.map(b => b.dd);
            const pNeg = cs.filter(c => c < 0).length / cs.length;
            return `${cab('Quant Lab')}${form(ctx, C, 'ql-form')}
            <div class="panel" style="margin-bottom:14px;overflow-x:auto"><h2>Sensibilidade dos parâmetros: Sharpe <span class="src">DENTRO × FORA DA AMOSTRA</span></h2>
                <div class="grid g2">${mapa(GI, `Dentro da amostra (70%: ${S.d[0].split('-').reverse().join('/')} a ${S.d[corte - 1].split('-').reverse().join('/')})`)}${mapa(GO, `Fora da amostra (30%: ${S.d[corte].split('-').reverse().join('/')} a ${S.d[n - 1].split('-').reverse().join('/')})`)}</div>
                <p class="small muted" style="margin:8px 0 0">Moldura: a melhor combinação dentro da amostra. Se ela piora muito fora da amostra, ou se só uma casinha isolada é boa (e as vizinhas são ruins), o resultado provavelmente é ajuste ao passado, não vantagem real. Bom sinal: uma região inteira verde nos dois mapas.</p></div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Walk-forward <span class="src">${wf.length} JANELAS</span></h2>${curvaW.length > 2 ? `<div style="margin-bottom:6px">${leg('var(--gold)', 'Fora da amostra encadeado')}${leg('#9299A6', 'Comprar e segurar')}</div>${grafico(ctx, curvaW)}` : '<p class="muted small">Histórico curto para walk-forward (precisa de mais de 2,5 anos).</p>'}
                ${wf.length ? `<p>Resultado só fora da amostra: <b class="num ${ctx.cls(eqW - 1)}">${ctx.pct((eqW - 1) * 100)}</b> contra <span class="num">${ctx.pct((eqB - 1) * 100)}</span> de comprar e segurar no mesmo período.</p>` : ''}
                <p class="small muted" style="margin:8px 0 0">A cada 6 meses escolhe os parâmetros com o melhor Sharpe nos 2 anos anteriores e aplica nos 6 meses seguintes, sem olhar o futuro. É o teste mais honesto: simula alguém reotimizando ao longo do tempo.</p></div>
            <div class="panel"><h2>Bootstrap <span class="src">600 CENÁRIOS · BLOCOS DE 20 PREGÕES</span></h2>
                <p>Retorno anual: <b class="num">${ctx.pct(q(cs, .05) * 100)}</b> a <b class="num">${ctx.pct(q(cs, .95) * 100)}</b> em 90% dos cenários (mediana ${ctx.pct(q(cs, .5) * 100)}).</p>
                <p>Drawdown máximo: mediana <b class="num neg">${ctx.pct(q(ds, .5) * 100)}</b>; em 5% dos cenários passa de <b class="num neg">${ctx.pct(q(ds, .05) * 100)}</b>.</p>
                <p>Cenários com retorno negativo: <b class="num">${ctx.num(pNeg * 100, 1)}%</b>.</p>
                <p class="small muted" style="margin:8px 0 0">Reamostra os retornos diários da estratégia (parâmetros atuais) em blocos de 20 pregões, preservando parte da dependência entre dias. Mostra quanto o resultado poderia ter variado só pela ordem e pela sorte dos períodos.</p></div>
            </div>`;
        },
        ligar(ctx) { const f = ctx.$('ql-form'); if (!f) return; f.elements.est.onchange = () => { ctx.PREFS.backtest = Object.assign(lerForm(f, {}), { est: f.elements.est.value }); ctx.render(); }; f.onsubmit = e => { e.preventDefault(); ctx.PREFS.backtest = lerForm(f, Object.assign({}, padrao, ctx.PREFS.backtest || {})); ctx.salvarPrefs(); ctx.render(); }; }
    });
})();

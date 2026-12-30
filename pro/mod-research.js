/* Lectnex PRO · Research: Análise fundamentalista, FIIs, ETFs, Screener, Rankings, Comparador, Valuation e Resultados.
   Fonte: demonstrações abertas da CVM (DFP e ITR), informes de FII da CVM, rendimentos da B3 e cotações do Yahoo, processados pelo robô
   "Fundamentos (CVM)" em data/fundamentos/. Metodologia à vista em cada aba. Nada aqui é recomendação de investimento. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    async function resumo(ctx) { if (!ctx.cache.fres) ctx.cache.fres = await pub('fundamentos/resumo'); return ctx.cache.fres; }
    async function detalhe(ctx, tk) { const c = ctx.cache.fdet = ctx.cache.fdet || {}; if (!(tk in c)) c[tk] = await pub('fundamentos/' + tk); return c[tk]; }
    const cab = t => `<div class="page-h"><h1>Research<span class="dot">·</span><em>${t}</em></h1></div>`;
    const semDados = () => '<div class="empty">Os dados de fundamentos ainda não foram gerados. O robô "Fundamentos (CVM)" roda todo dia útil; volte em alguns minutos.</div>';
    const kpi = (lbl, v, sub) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    const bi = (ctx, v) => v == null ? '—' : Math.abs(v) >= 1e9 ? 'R$ ' + ctx.num(v / 1e9, 2) + ' bi' : 'R$ ' + ctx.num(v / 1e6, 1) + ' mi';
    const x = (ctx, v, d = 2) => v == null ? '—' : ctx.num(v, d) + 'x';
    const pc = (ctx, v, d = 1) => v == null ? '—' : ctx.num(v * 100, d) + '%';
    // métricas: chave, rótulo, formato, sentido (1 = maior é melhor, −1 = menor é melhor)
    const MET = [['pl', 'P/L', 'x', -1], ['pvp', 'P/VP', 'x', -1], ['evebit', 'EV/EBIT', 'x', -1], ['evebitda', 'EV/EBITDA', 'x', -1], ['dy', 'Dividend yield', '%', 1], ['roe', 'ROE', '%', 1], ['roic', 'ROIC', '%', 1],
        ['ml', 'Margem líquida', '%', 1], ['mebit', 'Margem EBIT', '%', 1], ['dlebitda', 'Dív. líq./EBITDA', 'x', -1], ['dlpl', 'Dív. líq./PL', 'x', -1], ['cagr', 'Cresc. receita 3a', '%', 1], ['payout', 'Payout', '%', 0], ['liq', 'Liquidez diária', 'r$', 1], ['mcap', 'Valor de mercado', 'r$', 0]];
    const MK = Object.fromEntries(MET.map(m => [m[0], m]));
    const fmt = (ctx, k, v) => { const f = (MK[k] || [])[2]; return f === 'x' ? x(ctx, v) : f === '%' ? pc(ctx, v) : f === 'r$' ? bi(ctx, v) : v == null ? '—' : ctx.num(v, 2); };
    const mediana = a => { const b = a.filter(v => v != null && isFinite(v)).sort((p, q) => p - q); return b.length ? b[Math.floor((b.length - 1) / 2)] : null; };
    const minhas = ctx => new Set(ctx.DB.ativos.filter(a => (ctx.DB.pos.get(a.id) || {}).qtd > 0).map(a => a.codigo.toUpperCase()));
    const campoTk = (ctx, id, val, lista) => `<input id="${id}" value="${ctx.esc(val || '')}" list="${id}-l" maxlength="8" style="text-transform:uppercase;width:120px" placeholder="PETR4"><datalist id="${id}-l">${lista.map(e => `<option value="${ctx.esc(e.tk)}">${ctx.esc(e.nome)}</option>`).join('')}</datalist>`;
    function barras(ctx, serie, campos, cores, rot) {
        const W = 720, G = 160, L = serie.filter(s => campos.some(c => s[c] != null)); if (!L.length) return '<p class="muted small">Sem dados.</p>';
        const vals = L.flatMap(s => campos.map(c => s[c] || 0)), hi = Math.max(0, ...vals), lo = Math.min(0, ...vals), Y = v => G - (v - lo) / ((hi - lo) || 1) * G, gw = W / L.length, bw = gw * 0.8 / campos.length;
        return `<svg viewBox="-60 -6 ${W + 66} ${G + 26}" style="width:100%;height:auto" role="img" aria-label="${rot}"><line x1="0" x2="${W}" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}" stroke="var(--line2)"/>
            ${L.map((s, i) => campos.map((c, j) => { const v = s[c] || 0, y0 = Y(Math.max(0, v)), h = Math.abs(Y(v) - Y(0)); return `<rect x="${(i * gw + gw * .1 + j * bw).toFixed(1)}" y="${y0.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="${v < 0 ? 'var(--neg)' : cores[j]}"><title>${s.rot}: ${bi(ctx, s[c])}</title></rect>`; }).join('') + `<text x="${(i * gw + gw / 2).toFixed(1)}" y="${G + 18}" fill="var(--muted)" stroke="none" font-size="11" text-anchor="middle" font-family="JetBrains Mono, monospace">${s.rot}</text>`).join('')}
            <text x="-6" y="${(Y(hi) + 4).toFixed(1)}" fill="var(--muted)" stroke="none" font-size="11" text-anchor="end" font-family="JetBrains Mono, monospace">${hi >= 1e9 ? ctx.num(hi / 1e9, 1) + ' bi' : ctx.num(hi / 1e6, 0) + ' mi'}</text></svg>`;
    }
    const leg = (cor, t) => `<span class="small" style="display:inline-flex;align-items:center;gap:6px;margin-right:14px"><span style="width:12px;height:12px;background:${cor};display:inline-block;border-radius:2px"></span>${t}</span>`;
    const metodo = R => R && R.metodo ? `<details class="small muted" style="margin-top:10px"><summary>Metodologia</summary><p style="white-space:pre-line">${R.metodo.replace(/</g, '&lt;')}</p></details>` : '';

    /* ---------- Análise fundamentalista ---------- */
    MODS.push({
        id: 'fundamentos',
        async html(ctx) {
            const R = await resumo(ctx); if (!R) return cab('Análise fundamentalista') + semDados();
            const E = R.empresas, mi = minhas(ctx), padrao = E.find(e => mi.has(e.tk) || e.tks.some(t => mi.has(t))) || E[0];
            const daRota = new URLSearchParams(location.hash.split('?')[1] || '').get('tk'); if (daRota) ctx.cache.fTk = daRota.toUpperCase().slice(0, 8);
            const tk = (ctx.cache.fTk || padrao.tk).toUpperCase(), e = E.find(z => z.tk === tk || z.tks.includes(tk));
            if (!e) return `${cab('Análise fundamentalista')}<div class="panel">Ativo: ${campoTk(ctx, 'fu-tk', tk, E)} <button class="btn btn-gold" id="fu-ir">Abrir</button></div><div class="empty">${ctx.esc(tk)} não está na base (só companhias abertas com ação negociada e demonstrações na CVM).</div>`;
            const D = await detalhe(ctx, e.tk) || { anual: [], trimestral: [] };
            const setor = E.filter(z => z.setor === e.setor), med = k => mediana(setor.map(z => z[k]));
            const A = D.anual.map(a => Object.assign({ rot: String(a.ano) }, a)), T = D.trimestral.map(t => Object.assign({ rot: t.fim.slice(5, 7) === '03' ? '1T' + t.fim.slice(2, 4) : t.fim.slice(5, 7) === '06' ? '2T' + t.fim.slice(2, 4) : t.fim.slice(5, 7) === '09' ? '3T' + t.fim.slice(2, 4) : '4T' + t.fim.slice(2, 4) }, t));
            const lin = (k, lbl) => `<tr><td>${lbl}</td><td class="r num"><b>${fmt(ctx, k, e[k])}</b></td><td class="r num muted">${fmt(ctx, k, med(k))}</td></tr>`;
            return `${cab('Análise fundamentalista')}
            <div class="panel" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">${campoTk(ctx, 'fu-tk', e.tk, E)} <button class="btn btn-gold" id="fu-ir" type="button">Abrir</button>
                <div><b style="font-size:18px">${ctx.esc(e.nome)}</b> <span class="mono muted">${ctx.esc(e.tks.join(' · '))}</span><div class="small muted">${ctx.esc(e.setor)} · demonstrações até ${ctx.dBR(e.ref)}${e.fin ? ' · <b>empresa financeira</b>: EV, EBITDA e dívida não se aplicam' : ''}</div></div></div>
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-bottom:14px">
                ${kpi('Cotação', 'R$ ' + ctx.num(e.preco, 2), ctx.esc(e.tk))}${kpi('Valor de mercado', bi(ctx, e.mcap), '')}${kpi('P/L', x(ctx, e.pl), 'setor ' + x(ctx, med('pl')))}${kpi('P/VP', x(ctx, e.pvp), 'setor ' + x(ctx, med('pvp')))}
                ${kpi('ROE', pc(ctx, e.roe), 'setor ' + pc(ctx, med('roe')))}${kpi('Dividend yield', pc(ctx, e.dy), '12 meses, pago')}${kpi('Margem líquida', pc(ctx, e.ml), '12 meses')}${kpi('Dív. líq./EBITDA', x(ctx, e.dlebitda), e.fin ? 'não se aplica' : 'setor ' + x(ctx, med('dlebitda')))}
            </div>
            <div class="grid g2" style="align-items:start;margin-bottom:14px">
                <div class="panel"><h2>Anual</h2><div style="margin-bottom:6px">${leg('#3A5F8F', 'Receita')}${leg('var(--gold)', 'Lucro')}</div>${barras(ctx, A, ['receita', 'lucro'], ['#3A5F8F', 'var(--gold)'], 'Receita e lucro anuais')}</div>
                <div class="panel"><h2>Trimestral</h2><div style="margin-bottom:6px">${leg('#3A5F8F', 'Receita')}${leg('var(--gold)', 'Lucro')}</div>${barras(ctx, T, ['receita', 'lucro'], ['#3A5F8F', 'var(--gold)'], 'Receita e lucro trimestrais')}</div>
            </div>
            <div class="grid g2" style="align-items:start">
                <div class="panel" style="overflow-x:auto"><h2>Indicadores × mediana do setor <span class="src">${setor.length} EMPRESAS</span></h2><table><thead><tr><th></th><th class="r">${ctx.esc(e.tk)}</th><th class="r">Setor</th></tr></thead><tbody>
                    ${MET.filter(m => !['liq', 'mcap'].includes(m[0])).map(m => lin(m[0], m[1])).join('')}<tr><td>LPA · VPA · DPA</td><td class="r num" colspan="2">${ctx.num(e.lpa, 2)} · ${ctx.num(e.vpa, 2)} · ${ctx.num(e.dpa, 2)}</td></tr></tbody></table></div>
                <div class="panel" style="overflow-x:auto"><h2>Demonstrações anuais</h2><table><thead><tr><th></th>${A.map(a => `<th class="r">${a.rot}</th>`).join('')}<th class="r">12 meses</th></tr></thead><tbody>
                    ${[['receita', 'Receita líquida'], ['ebit', 'EBIT'], ['lucro', 'Lucro líquido'], ['da', 'Depreciação e amortização'], ['divs', 'Dividendos e JCP pagos'], ['ativo', 'Ativo total'], ['pl', 'Patrimônio líquido'], ['divida', 'Dívida bruta'], ['caixa', 'Caixa e aplicações']].map(([k, n]) => `<tr><td>${n}</td>${A.map(a => `<td class="r num ${k === 'lucro' ? ctx.cls(a[k]) : ''}">${a[k] == null ? '—' : ctx.num(a[k] / 1e6, 0)}</td>`).join('')}<td class="r num">${D.ttm && D.ttm[k] != null ? ctx.num(D.ttm[k] / 1e6, 0) : D.balanco && D.balanco[k] != null ? ctx.num(D.balanco[k] / 1e6, 0) : '—'}</td></tr>`).join('')}</tbody></table>
                    <p class="small muted" style="margin:8px 0 0">Em R$ milhões. Demonstrações consolidadas da CVM (DFP e ITR).</p></div>
            </div>${metodo(R)}`;
        },
        ligar(ctx) { const b = ctx.$('fu-ir'); if (b) { const go = () => { ctx.cache.fTk = ctx.$('fu-tk').value.trim().toUpperCase(); if (location.hash.includes('?')) history.replaceState(null, '', '#/fundamentos'); ctx.render(); }; b.onclick = go; ctx.$('fu-tk').onkeydown = e => { if (e.key === 'Enter') go(); }; } }
    });

    /* ---------- Screener (com LECTNEX SCORE) ---------- */
    const FATORES = [['valor', 'Valor (P/L, EV/EBIT, P/VP baixos)', [['pl', -1], ['evebit', -1], ['pvp', -1]]], ['qualidade', 'Qualidade (ROE, ROIC, margem)', [['roe', 1], ['roic', 1], ['ml', 1]]],
        ['dividendos', 'Dividendos (DY)', [['dy', 1]]], ['crescimento', 'Crescimento (receita 3a)', [['cagr', 1]]], ['solidez', 'Solidez (dívida baixa)', [['dlebitda', -1]]]];
    function score(E, pesos) {
        const pct = {}; const ps = (k, s) => { const L = E.map(e => e[k]).filter(v => v != null && isFinite(v)).sort((a, b) => a - b); return v => { if (v == null || !isFinite(v)) return null; let i = 0; while (i < L.length && L[i] <= v) i++; const p = i / L.length; return s > 0 ? p : 1 - p; }; };
        FATORES.forEach(([id, , ms]) => ms.forEach(([k, s]) => { pct[k] = ps(k, s); }));
        const tot = Object.values(pesos).reduce((a, b) => a + b, 0) || 1;
        return E.map(e => { let s = 0, w = 0; FATORES.forEach(([id, , ms]) => { const vs = ms.map(([k]) => pct[k](k === 'pl' && e.pl == null ? null : e[k])).filter(v => v != null); if (vs.length && pesos[id]) { s += pesos[id] * vs.reduce((a, b) => a + b, 0) / vs.length; w += pesos[id]; } }); return Object.assign({}, e, { score: w ? Math.round(s / w * 100) : null, cobertura: w / tot }); });
    }
    const FILTROS = [['pl', 'P/L'], ['pvp', 'P/VP'], ['evebit', 'EV/EBIT'], ['dy', 'DY (%)'], ['roe', 'ROE (%)'], ['ml', 'Margem líq. (%)'], ['dlebitda', 'Dív.líq./EBITDA'], ['cagr', 'Cresc. receita 3a (%)'], ['liq', 'Liquidez (R$ mi/dia)']];
    const escala = k => ['dy', 'roe', 'ml', 'cagr'].includes(k) ? 100 : k === 'liq' ? 1e-6 : 1;
    MODS.push({
        id: 'screener',
        async html(ctx) {
            const R = await resumo(ctx); if (!R) return cab('Screener') + semDados();
            const S = Object.assign({ f: { liq: { min: 1 } }, pesos: { valor: 3, qualidade: 3, dividendos: 2, crescimento: 1, solidez: 1 }, setor: '', semFin: false, ord: 'score' }, ctx.PREFS.screener || {});
            const setores = [...new Set(R.empresas.map(e => e.setor))].sort();
            let L = score(R.empresas, S.pesos).filter(e => (!S.setor || e.setor === S.setor) && (!S.semFin || !e.fin));
            Object.entries(S.f).forEach(([k, r]) => { if (r.min != null && r.min !== '') L = L.filter(e => e[k] != null && e[k] * escala(k) >= r.min); if (r.max != null && r.max !== '') L = L.filter(e => e[k] != null && e[k] * escala(k) <= r.max); });
            const o = S.ord, sentido = o === 'score' ? -1 : (MK[o] ? -MK[o][3] || -1 : -1); L.sort((a, b) => ((a[o] ?? (sentido < 0 ? -Infinity : Infinity)) - (b[o] ?? (sentido < 0 ? -Infinity : Infinity))) * (sentido < 0 ? -1 : 1));
            ctx.cache.scrL = L; const mi = minhas(ctx), cols = ['score', 'pl', 'pvp', 'evebit', 'dy', 'roe', 'ml', 'dlebitda', 'cagr', 'liq'];
            return `${cab('Screener')}
            <form id="sc-form" class="panel" autocomplete="off" style="margin-bottom:14px"><h2>Filtros <span class="src">SALVOS NA SUA CONTA</span></h2>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px">${FILTROS.map(([k, n]) => `<div><div class="small muted">${n}</div><div style="display:flex;gap:4px"><input data-fmin="${k}" type="number" step="any" placeholder="mín" value="${(S.f[k] || {}).min ?? ''}" style="width:50%"><input data-fmax="${k}" type="number" step="any" placeholder="máx" value="${(S.f[k] || {}).max ?? ''}" style="width:50%"></div></div>`).join('')}
                    <div><div class="small muted">Setor</div><select id="sc-setor" style="width:100%"><option value="">Todos</option>${setores.map(s => `<option ${s === S.setor ? 'selected' : ''}>${ctx.esc(s)}</option>`).join('')}</select></div>
                    <label style="display:flex;gap:6px;align-items:center;margin-top:18px"><input type="checkbox" id="sc-fin" ${S.semFin ? 'checked' : ''} style="width:auto"> Sem financeiras</label></div>
                <h2 style="margin-top:14px">LECTNEX SCORE · pesos</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">${FATORES.map(([id, n]) => `<label class="small">${n}<input data-peso="${id}" type="range" min="0" max="5" step="1" value="${S.pesos[id] ?? 0}" style="width:100%"><span class="mono">${S.pesos[id] ?? 0}</span></label>`).join('')}</div>
                <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-gold" type="submit">Aplicar e salvar</button><button class="btn btn-ghost" type="button" id="sc-limpar">Limpar filtros</button><button class="btn btn-ghost" type="button" id="sc-csv">Exportar CSV</button></div></form>
            <div class="panel" style="overflow-x:auto"><h2>${L.length} empresa(s)</h2><table><thead><tr><th>Ativo</th><th>Setor</th>${cols.map(c => `<th class="r"><button type="button" data-ord="${c}" style="font:inherit;color:${o === c ? 'var(--gold)' : 'inherit'}">${c === 'score' ? 'Score' : MK[c][1]}</button></th>`).join('')}</tr></thead><tbody>
                ${L.slice(0, 150).map(e => `<tr><td><a href="#/fundamentos" data-fu="${ctx.esc(e.tk)}" class="mono" style="font-weight:700;text-decoration:none">${ctx.esc(e.tk)}</a>${mi.has(e.tk) ? ' <span class="small gold">●</span>' : ''}<div class="small muted">${ctx.esc(e.nome)}</div></td><td class="small">${ctx.esc(e.setor)}</td>
                    ${cols.map(c => c === 'score' ? `<td class="r num"><b>${e.score ?? '—'}</b></td>` : `<td class="r num">${fmt(ctx, c, e[c])}</td>`).join('')}</tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">LECTNEX SCORE (0 a 100): para cada fator, a posição percentual da empresa entre todas as da base em cada indicador (menor é melhor em P/L, EV/EBIT, P/VP e dívida; maior é melhor no resto), média dos indicadores do fator e média ponderada pelos pesos acima. Indicador ausente não conta. P/L negativo fica de fora. ● = você tem na carteira. Mostra até 150 linhas; o CSV leva todas. Dados de ${ctx.dBR(String(R.atualizado_em).slice(0, 10))}.</p></div>${metodo(R)}`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('sc-form'); if (!f) return;
            const ler = () => { const fl = {}; f.querySelectorAll('[data-fmin],[data-fmax]').forEach(i => { const k = i.dataset.fmin || i.dataset.fmax; fl[k] = fl[k] || {}; if (i.value !== '') fl[k][i.dataset.fmin ? 'min' : 'max'] = Number(i.value); });
                const pesos = {}; f.querySelectorAll('[data-peso]').forEach(i => { pesos[i.dataset.peso] = Number(i.value); }); return Object.assign({}, ctx.PREFS.screener || {}, { f: fl, pesos, setor: $('sc-setor').value, semFin: $('sc-fin').checked }); };
            f.querySelectorAll('[data-peso]').forEach(i => i.oninput = () => { i.nextElementSibling.textContent = i.value; });
            f.onsubmit = e => { e.preventDefault(); ctx.PREFS.screener = ler(); ctx.salvarPrefs(); ctx.render(); };
            $('sc-limpar').onclick = () => { ctx.PREFS.screener = Object.assign({}, ctx.PREFS.screener || {}, { f: {}, setor: '', semFin: false }); ctx.salvarPrefs(); ctx.render(); };
            document.querySelectorAll('[data-ord]').forEach(b => b.onclick = () => { ctx.PREFS.screener = Object.assign(ler(), { ord: b.dataset.ord }); ctx.salvarPrefs(); ctx.render(); });
            document.querySelectorAll('[data-fu]').forEach(a => a.onclick = () => { ctx.cache.fTk = a.dataset.fu; });
            $('sc-csv').onclick = () => { const L = ctx.cache.scrL || [], ks = ['tk', 'nome', 'setor', 'score', ...MET.map(m => m[0]), 'preco', 'lpa', 'vpa', 'dpa'];
                const t = '﻿' + [ks.join(';'), ...L.map(e => ks.map(k => e[k] == null ? '' : String(e[k]).replace('.', ',').replace(/;/g, ' ')).join(';'))].join('\n');
                const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = `lectnex-screener-${ctx.hoje()}.csv`; document.body.appendChild(a); a.click(); a.remove(); };
        }
    });

    /* ---------- Rankings (normalizados por setor) ---------- */
    MODS.push({
        id: 'rankings',
        async html(ctx) {
            const R = await resumo(ctx); if (!R) return cab('Rankings') + semDados();
            const crit = ctx.cache.rkC || ['roe', 'pl', 'dy'], liqMin = ctx.cache.rkL ?? 1;
            const E = R.empresas.filter(e => (e.liq || 0) >= liqMin * 1e6), porSetor = {}; E.forEach(e => (porSetor[e.setor] = porSetor[e.setor] || []).push(e));
            const rel = (e, k) => { const L = porSetor[e.setor].map(z => z[k]).filter(v => v != null && isFinite(v)).sort((a, b) => a - b); if (L.length < 3 || e[k] == null) return null; let i = 0; while (i < L.length && L[i] <= e[k]) i++; const p = i / L.length; return MK[k][3] < 0 ? 1 - p : p; };
            const L = E.map(e => { const ps = crit.map(k => rel(e, k)).filter(v => v != null); return Object.assign({}, e, { nota: ps.length === crit.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length * 100) : null }); }).filter(e => e.nota != null).sort((a, b) => b.nota - a.nota);
            const ops = MET.filter(m => m[3] !== 0);
            return `${cab('Rankings')}
            <div class="panel" style="margin-bottom:14px"><h2>Critérios <span class="src">NORMALIZADOS DENTRO DO SETOR</span></h2><div style="display:flex;flex-wrap:wrap;gap:6px 14px">${ops.map(m => `<label class="small" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-rk="${m[0]}" ${crit.includes(m[0]) ? 'checked' : ''} style="width:auto"> ${m[1]}</label>`).join('')}</div>
                <label class="small" style="display:inline-flex;gap:6px;align-items:center;margin-top:10px">Liquidez mínima (R$ mi/dia) <input id="rk-liq" type="number" step="0.5" min="0" value="${liqMin}" style="width:80px"></label></div>
            <div class="panel" style="overflow-x:auto"><h2>Top ${Math.min(40, L.length)} <span class="src">${L.length} EMPRESAS AVALIADAS</span></h2><table><thead><tr><th>#</th><th>Ativo</th><th>Setor</th><th class="r">Nota</th>${crit.map(k => `<th class="r">${MK[k][1]}</th>`).join('')}</tr></thead><tbody>
                ${L.slice(0, 40).map((e, i) => `<tr><td class="num">${i + 1}</td><td><a href="#/fundamentos" data-fu="${ctx.esc(e.tk)}" class="mono" style="font-weight:700;text-decoration:none">${ctx.esc(e.tk)}</a><div class="small muted">${ctx.esc(e.nome)}</div></td><td class="small">${ctx.esc(e.setor)}</td><td class="r num"><b>${e.nota}</b></td>${crit.map(k => `<td class="r num">${fmt(ctx, k, e[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Nota = média, nos critérios escolhidos, da posição percentual da empresa entre as do mesmo setor (100 = melhor do setor). Assim um banco é comparado com bancos e uma elétrica com elétricas. Setores com menos de 3 empresas ficam de fora do critério. Não é recomendação.</p></div>`;
        },
        ligar(ctx) {
            document.querySelectorAll('[data-rk]').forEach(c => c.onchange = () => { const s = [...document.querySelectorAll('[data-rk]:checked')].map(i => i.dataset.rk); ctx.cache.rkC = s.length ? s : ['roe']; ctx.render(); });
            const l = ctx.$('rk-liq'); if (l) l.onchange = () => { ctx.cache.rkL = Number(l.value) || 0; ctx.render(); };
            document.querySelectorAll('[data-fu]').forEach(a => a.onclick = () => { ctx.cache.fTk = a.dataset.fu; });
        }
    });

    /* ---------- Comparador ---------- */
    MODS.push({
        id: 'comparador',
        async html(ctx) {
            const R = await resumo(ctx); if (!R) return cab('Comparador') + semDados();
            const E = R.empresas, sel = (ctx.cache.cmp || E.slice(0, 3).map(e => e.tk)).map(t => E.find(e => e.tk === t || e.tks.includes(t))).filter(Boolean);
            const setores = [...new Set(sel.map(e => e.setor))], medS = (s, k) => mediana(E.filter(e => e.setor === s).map(e => e[k]));
            return `${cab('Comparador')}
            <div class="panel" style="margin-bottom:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">${[0, 1, 2, 3].map(i => campoTk(ctx, 'cp-' + i, (sel[i] || {}).tk || '', E)).join('')}<button class="btn btn-gold" id="cp-ir" type="button">Comparar</button></div>
            <div class="panel" style="overflow-x:auto"><table><thead><tr><th></th>${sel.map(e => `<th class="r"><span class="mono">${ctx.esc(e.tk)}</span><div class="small muted" style="font-weight:400">${ctx.esc(e.nome)}</div></th>`).join('')}${setores.map(s => `<th class="r small muted" style="font-weight:400">Mediana<br>${ctx.esc(s.slice(0, 28))}</th>`).join('')}</tr></thead><tbody>
                <tr><td>Cotação</td>${sel.map(e => `<td class="r num">R$ ${ctx.num(e.preco, 2)}</td>`).join('')}${setores.map(() => '<td></td>').join('')}</tr>
                ${MET.map(([k, n, , s]) => { const vs = sel.map(e => e[k]).filter(v => v != null), best = s === 0 || !vs.length ? null : s > 0 ? Math.max(...vs) : Math.min(...vs.filter(v => v > 0));
                    return `<tr><td>${n}</td>${sel.map(e => `<td class="r num" style="${best != null && e[k] === best && sel.length > 1 ? 'color:var(--gold);font-weight:700' : ''}">${fmt(ctx, k, e[k])}</td>`).join('')}${setores.map(st => `<td class="r num muted">${fmt(ctx, k, medS(st, k))}</td>`).join('')}</tr>`; }).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Em dourado, o melhor valor da linha entre as empresas comparadas (menor é melhor em múltiplos e dívida). Colunas cinza: mediana do setor de cada empresa.</p></div>`;
        },
        ligar(ctx) { const b = ctx.$('cp-ir'); if (b) b.onclick = () => { ctx.cache.cmp = [0, 1, 2, 3].map(i => ctx.$('cp-' + i).value.trim().toUpperCase()).filter(Boolean); ctx.render(); }; }
    });

    /* ---------- Valuation ---------- */
    function dcf(base, g1, gp, k, anos) { let v = 0, f = base; for (let i = 1; i <= anos; i++) { f *= 1 + g1; v += f / Math.pow(1 + k, i); } return k > gp ? v + f * (1 + gp) / (k - gp) / Math.pow(1 + k, anos) : null; }
    MODS.push({
        id: 'valuation',
        async html(ctx) {
            const R = await resumo(ctx); if (!R) return cab('Valuation') + semDados();
            const E = R.empresas, tk = (ctx.cache.vTk || ctx.cache.fTk || E[0].tk).toUpperCase(), e = E.find(z => z.tk === tk || z.tks.includes(tk)) || E[0];
            const P = Object.assign({ k: 14, g1: 5, gp: 3.5, anos: 5, bazin: 6, gGordon: 4, kGordon: 14 }, ctx.cache.vP || {});
            const lpa = e.lpa, vpa = e.vpa, dpa = e.dpa, preco = e.preco;
            const graham = lpa > 0 && vpa > 0 ? Math.sqrt(22.5 * lpa * vpa) : null, bazin = dpa > 0 ? dpa / (P.bazin / 100) : null;
            const gordon = dpa > 0 && P.kGordon > P.gGordon ? dpa * (1 + P.gGordon / 100) / ((P.kGordon - P.gGordon) / 100) : null;
            const dcfV = lpa > 0 ? dcf(lpa, P.g1 / 100, P.gp / 100, P.k / 100, P.anos) : null;
            let gImpl = null; if (lpa > 0 && preco) { let lo = -0.5, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2, v = dcf(lpa, m, P.gp / 100, P.k / 100, P.anos); if (v == null || v > preco) hi = m; else lo = m; } gImpl = (lo + hi) / 2; if (gImpl > 0.99 || gImpl < -0.49) gImpl = null; }
            const ks = [P.k - 2, P.k - 1, P.k, P.k + 1, P.k + 2], gs = [P.g1 - 4, P.g1 - 2, P.g1, P.g1 + 2, P.g1 + 4];
            const linha = (n, v, f) => `<tr><td><b>${n}</b><div class="small muted">${f}</div></td><td class="r num">${v != null ? 'R$ ' + ctx.num(v, 2) : '—'}</td><td class="r num ${v != null ? ctx.cls(v - preco) : ''}">${v != null ? ctx.pct((v / preco - 1) * 100) : '—'}</td></tr>`;
            const inp = (id, n, v) => `<label class="small">${n}<input data-vp="${id}" type="number" step="0.1" value="${v}"></label>`;
            return `${cab('Valuation')}
            <div class="panel" style="margin-bottom:14px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">${campoTk(ctx, 'va-tk', e.tk, E)} <button class="btn btn-gold" id="va-ir" type="button">Abrir</button>
                <div><b>${ctx.esc(e.nome)}</b> · cotação <b class="num">R$ ${ctx.num(preco, 2)}</b><div class="small muted">LPA ${ctx.num(lpa, 2)} · VPA ${ctx.num(vpa, 2)} · DPA (12 meses, pago) ${ctx.num(dpa, 2)} · lucro e dividendos dos últimos 12 meses</div></div></div>
            <div class="grid g2" style="align-items:start">
            <div class="panel" style="overflow-x:auto"><h2>Preço justo por método <span class="lx-demo src">SIMULAÇÃO</span></h2><table><thead><tr><th>Método</th><th class="r">Valor</th><th class="r">× cotação</th></tr></thead><tbody>
                ${linha('Graham', graham, '√(22,5 × LPA × VPA)')}${linha('Bazin', bazin, `DPA ÷ ${ctx.num(P.bazin, 1)}%`)}${linha('Gordon', gordon, `DPA × (1+g) ÷ (k − g), k ${ctx.num(P.kGordon, 1)}%, g ${ctx.num(P.gGordon, 1)}%`)}
                ${linha('DCF (lucro por ação)', dcfV, `${P.anos} anos crescendo ${ctx.num(P.g1, 1)}% e perpetuidade ${ctx.num(P.gp, 1)}%, desconto ${ctx.num(P.k, 1)}%`)}</tbody></table>
                <p style="margin:10px 0 0"><b>DCF reverso:</b> ${gImpl != null ? `a cotação de hoje embute crescimento do lucro de <b class="num">${ctx.num(gImpl * 100, 1)}% ao ano</b> por ${P.anos} anos (com desconto de ${ctx.num(P.k, 1)}% e perpetuidade de ${ctx.num(P.gp, 1)}%).` : 'não se aplica (lucro negativo ou fora da faixa).'}</p>
                <p class="small muted" style="margin:8px 0 0">${e.fin ? 'Empresa financeira: Graham e DCF pelo lucro são aproximações; bancos costumam ser avaliados por P/VP × ROE. ' : ''}O DCF usa o lucro por ação como aproximação do fluxo de caixa livre do acionista. Métodos simples, sensíveis às premissas: servem para entender o que o preço supõe, não para dizer se compra.</p></div>
            <div class="panel"><h2>Premissas</h2><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">${inp('k', 'Desconto k (% a.a.)', P.k)}${inp('g1', 'Crescimento g (% a.a.)', P.g1)}${inp('gp', 'Perpetuidade (% a.a.)', P.gp)}${inp('anos', 'Anos de crescimento', P.anos)}${inp('bazin', 'Yield mínimo Bazin (%)', P.bazin)}${inp('kGordon', 'k de Gordon (%)', P.kGordon)}${inp('gGordon', 'g de Gordon (%)', P.gGordon)}</div>
                <button class="btn btn-gold" id="va-calc" type="button" style="margin-top:10px">Recalcular</button></div>
            </div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Sensibilidade do DCF <span class="src">DESCONTO × CRESCIMENTO</span></h2><table><thead><tr><th>k \\ g</th>${gs.map(g => `<th class="r">${ctx.num(g, 1)}%</th>`).join('')}</tr></thead><tbody>
                ${ks.map(k => `<tr><td class="num">${ctx.num(k, 1)}%</td>${gs.map(g => { const v = lpa > 0 ? dcf(lpa, g / 100, P.gp / 100, k / 100, P.anos) : null; return `<td class="r num ${v != null ? ctx.cls(v - preco) : ''}" style="${k === P.k && g === P.g1 ? 'outline:1px solid var(--gold)' : ''}">${v != null ? ctx.num(v, 2) : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Verde: valor acima da cotação; vermelho: abaixo. Moldura: premissas atuais.</p></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, b = $('va-ir'); if (!b) return;
            b.onclick = () => { ctx.cache.vTk = $('va-tk').value.trim().toUpperCase(); ctx.render(); };
            $('va-calc').onclick = () => { const P = {}; document.querySelectorAll('[data-vp]').forEach(i => { P[i.dataset.vp] = Number(i.value); }); P.anos = Math.max(1, Math.min(20, Math.round(P.anos))); ctx.cache.vP = P; ctx.render(); };
        }
    });

    /* ---------- Resultados corporativos ---------- */
    MODS.push({
        id: 'resultados',
        async html(ctx) {
            const R = await pub('fundamentos/resultados'); if (!R) return cab('Resultados corporativos') + semDados();
            const mi = minhas(ctx), so = ctx.cache.resMinhas && mi.size, L = R.resultados.filter(r => !so || mi.has(r.tk));
            const tri = f => ({ '03': '1T', '06': '2T', '09': '3T', '12': '4T' }[f.slice(5, 7)] || '') + f.slice(2, 4);
            return `${cab('Resultados corporativos')}
            <div style="display:flex;margin:-6px 0 14px"><div class="seg" style="margin-left:0"><button type="button" data-rs="0" class="${so ? '' : 'on'}">Todas</button><button type="button" data-rs="1" class="${so ? 'on' : ''}" ${mi.size ? '' : 'disabled'}>Só as minhas</button></div></div>
            <div class="panel" style="overflow-x:auto"><h2>Últimos resultados entregues à CVM <span class="src">${L.length}</span></h2><table><thead><tr><th>Entregue</th><th>Ativo</th><th>Trimestre</th><th class="r">Receita</th><th class="r">× ano anterior</th><th class="r">Lucro</th><th class="r">× ano anterior</th></tr></thead><tbody>
                ${L.slice(0, 120).map(r => `<tr><td class="num">${r.receb ? ctx.dBR(r.receb.slice(0, 10)) : '—'}</td><td><a href="#/fundamentos" data-fu="${ctx.esc(r.tk)}" class="mono" style="font-weight:700;text-decoration:none">${ctx.esc(r.tk)}</a>${mi.has(r.tk) ? ' <span class="small gold">●</span>' : ''}<div class="small muted">${ctx.esc(r.nome)}</div></td><td class="mono">${tri(r.fim)}</td>
                    <td class="r num">${bi(ctx, r.receita)}</td><td class="r num ${ctx.cls(r.rec_var)}">${r.rec_var != null ? ctx.pct(r.rec_var * 100) : '—'}</td><td class="r num ${ctx.cls(r.lucro)}">${bi(ctx, r.lucro)}</td><td class="r num ${ctx.cls(r.luc_var)}">${r.luc_var != null ? ctx.pct(r.luc_var * 100) : '—'}</td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Valores do trimestre (não acumulados), comparados com o mesmo trimestre do ano anterior. Variação de lucro sobre base negativa usa o valor absoluto da base. Fonte: ITR/DFP na CVM, entregues até ${ctx.dBR(String(R.atualizado_em).slice(0, 10))}. O calendário futuro de divulgações não é publicado em formato aberto.</p></div>`;
        },
        ligar(ctx) { document.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { ctx.cache.resMinhas = b.dataset.rs === '1'; ctx.render(); }); document.querySelectorAll('[data-fu]').forEach(a => a.onclick = () => { ctx.cache.fTk = a.dataset.fu; }); }
    });

    /* ---------- Análise de FIIs ---------- */
    MODS.push({
        id: 'fiis',
        async html(ctx) {
            const R = await pub('fundamentos/fiis'); if (!R) return cab('Análise de FIIs') + semDados();
            const mi = minhas(ctx), seg = ctx.cache.fiiSeg || '', ord = ctx.cache.fiiOrd || 'dy12', segs = [...new Set(R.fiis.map(f => f.segmento).filter(Boolean))].sort();
            const sentido = { pvp: 1, vacancia: 1, taxa_adm_mes: 1 }[ord] ? 1 : -1;
            const L = R.fiis.filter(f => !seg || f.segmento === seg).sort((a, b) => ((a[ord] ?? (sentido > 0 ? Infinity : -Infinity)) - (b[ord] ?? (sentido > 0 ? Infinity : -Infinity))) * sentido);
            const temVac = R.fiis.some(f => f.vacancia != null), th = (k, n) => `<th class="r"><button type="button" data-fo="${k}" style="font:inherit;color:${ord === k ? 'var(--gold)' : 'inherit'}">${n}</button></th>`;
            return `${cab('Análise de FIIs')}
            <div class="panel" style="margin-bottom:14px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">Segmento <select id="fii-seg"><option value="">Todos</option>${segs.map(s => `<option ${s === seg ? 'selected' : ''}>${ctx.esc(s)}</option>`).join('')}</select><span class="small muted">${L.length} fundos do IFIX</span></div>
            <div class="panel" style="overflow-x:auto"><table><thead><tr><th>FII</th><th>Segmento</th>${th('preco', 'Cotação')}${th('pvp', 'P/VP')}${th('dy12', 'DY 12m')}${th('rend12', 'Rend. 12m/cota')}${temVac ? th('vacancia', 'Vacância') : ''}${th('liq', 'Liquidez/dia')}${th('cotistas', 'Cotistas')}${th('pl', 'Patrimônio')}${th('taxa_adm_mes', 'Despesa adm. mês')}</tr></thead><tbody>
                ${L.map(f => `<tr><td><span class="mono" style="font-weight:700">${ctx.esc(f.tk)}</span>${mi.has(f.tk) ? ' <span class="small gold">●</span>' : ''}<div class="small muted">${ctx.esc(f.nome)}</div></td><td class="small">${ctx.esc(f.segmento || '—')}${f.mandato ? `<div class="muted">${ctx.esc(f.mandato)}</div>` : ''}</td>
                    <td class="r num">${f.preco != null ? ctx.num(f.preco, 2) : '—'}</td><td class="r num">${f.pvp != null ? ctx.num(f.pvp, 2) : '—'}</td><td class="r num">${f.dy12 != null ? ctx.num(f.dy12 * 100, 1) + '%' : '—'}</td><td class="r num">${f.rend12 != null ? ctx.num(f.rend12, 2) : '—'}</td>
                    ${temVac ? `<td class="r num">${f.vacancia != null ? ctx.num(f.vacancia, 1) + '%' : '—'}</td>` : ''}<td class="r num">${f.liq != null ? bi(ctx, f.liq) : '—'}</td><td class="r num">${f.cotistas != null ? ctx.num(f.cotistas, 0) : '—'}</td><td class="r num">${bi(ctx, f.pl)}</td><td class="r num">${f.taxa_adm_mes != null ? ctx.num(f.taxa_adm_mes * (f.taxa_adm_mes < 1 ? 100 : 1), 2) + '%' : '—'}</td></tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">P/VP = cotação ÷ valor patrimonial da cota (informe mensal da CVM). DY 12m = rendimentos anunciados nos últimos 12 meses (B3) ÷ cotação.${temVac ? ' Vacância física ponderada pela área (informe trimestral; só fundos de imóveis).' : ''} Liquidez = volume financeiro médio de 21 pregões. Despesa adm. = taxa de administração do mês sobre o patrimônio, como informada à CVM. ● = você tem. Atualizado em ${ctx.dBR(String(R.atualizado_em).slice(0, 10))}.</p></div>`;
        },
        ligar(ctx) { const s = ctx.$('fii-seg'); if (s) s.onchange = () => { ctx.cache.fiiSeg = s.value; ctx.render(); }; document.querySelectorAll('[data-fo]').forEach(b => b.onclick = () => { ctx.cache.fiiOrd = b.dataset.fo; ctx.render(); }); }
    });

    /* ---------- Análise de ETFs ---------- */
    const ETFS = [['BOVA11', 'Ibovespa', '^BVSP', 1], ['BOVV11', 'Ibovespa', '^BVSP', 1], ['IVVB11', 'S&P 500 em reais', '^GSPC', 'fx'], ['SPXI11', 'S&P 500 em reais', '^GSPC', 'fx'],
        ['NASD11', 'Nasdaq-100 em reais', '^NDX', 'fx'], ['GOLD11', 'Ouro em reais', 'GC=F', 'fx'], ['SMAL11', 'Small Caps (SMLL)', null], ['DIVO11', 'Dividendos (IDIV)', null], ['XFIX11', 'IFIX', null], ['HASH11', 'Cripto (Nasdaq Crypto Index)', null], ['IMAB11', 'IMA-B (Tesouro IPCA)', null], ['FIXA11', 'Pré (Tesouro prefixado)', null]];
    MODS.push({
        id: 'etfs',
        async html(ctx) {
            const sims = [...new Set([...ETFS.map(e => e[0] + '.SA'), '^BVSP', '^GSPC', '^NDX', 'GC=F', 'BRL=X'])];
            let H = ctx.cache.etfH; if (!H || Date.now() - H.lido > 30 * 6e4) { const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: sims, historico: true, diario: true } }).catch(() => ({})); H = ctx.cache.etfH = { lido: Date.now(), h: (data && data.historico) || {} }; }
            const h = H.h, fx = h['BRL=X'] || {};
            const linhas = ETFS.map(([tk, nome, idx, conv]) => {
                const S = h[tk + '.SA'] || {}, ds = Object.keys(S).sort(); if (ds.length < 30) return { tk, nome, sem: true };
                const r1 = (S[ds[ds.length - 1]] / S[ds[0]] - 1);
                if (!idx || !h[idx]) return { tk, nome, r1, preco: S[ds[ds.length - 1]], ini: ds[0] };
                const I = h[idx], val = d => { if (conv !== 'fx') return I[d]; const f = fx[d] || fx[Object.keys(fx).filter(k => k <= d).pop()]; return I[d] != null && f ? I[d] * f : null; };
                const comuns = ds.filter(d => val(d) != null), re = [], ri = [];
                for (let i = 1; i < comuns.length; i++) { re.push(S[comuns[i]] / S[comuns[i - 1]] - 1); ri.push(val(comuns[i]) / val(comuns[i - 1]) - 1); }
                const dif = re.map((v, i) => v - ri[i]), m = dif.reduce((a, b) => a + b, 0) / (dif.length || 1), te = Math.sqrt(dif.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, dif.length - 1)) * Math.sqrt(252);
                const ri1 = val(comuns[comuns.length - 1]) / val(comuns[0]) - 1, re1 = S[comuns[comuns.length - 1]] / S[comuns[0]] - 1;
                return { tk, nome, r1, preco: S[ds[ds.length - 1]], ini: comuns[0], td: re1 - ri1, te, ri1 };
            });
            return `${cab('Análise de ETFs')}
            <div class="panel" style="overflow-x:auto"><table><thead><tr><th>ETF</th><th>Índice</th><th class="r">Cotação</th><th class="r">Retorno 1 ano</th><th class="r">Índice 1 ano</th><th class="r">Tracking difference</th><th class="r">Tracking error</th></tr></thead><tbody>
                ${linhas.map(l => `<tr><td class="mono" style="font-weight:700">${l.tk}</td><td>${l.nome}</td>${l.sem ? '<td colspan="5" class="small muted">sem histórico</td>' : `<td class="r num">${ctx.num(l.preco, 2)}</td><td class="r num ${ctx.cls(l.r1)}">${ctx.pct(l.r1 * 100)}</td><td class="r num">${l.ri1 != null ? ctx.pct(l.ri1 * 100) : '—'}</td><td class="r num ${l.td != null ? ctx.cls(l.td) : ''}">${l.td != null ? ctx.pct(l.td * 100) : '—'}</td><td class="r num">${l.te != null ? ctx.num(l.te * 100, 2) + '%' : '—'}</td>`}</tr>`).join('')}</tbody></table>
                <p class="small muted" style="margin:8px 0 0">Último ano de fechamentos diários (Yahoo). Tracking difference = retorno do ETF − retorno do índice no período (inclui a taxa de administração e os custos). Tracking error = desvio-padrão anualizado da diferença diária. Índices em dólar convertidos pelo câmbio do dia; como o ETF fecha às 17h e o índice americano às 18h de Brasília, o tracking error diário fica inflado (compare o tracking difference). Índices sem série aberta (SMLL, IDIV, IFIX diário, IMA-B, cripto) ficam só com o retorno do ETF. Taxa de administração e composição: consulte o regulamento e a lâmina do gestor (não há fonte aberta padronizada).</p></div>`;
        }
    });
})();

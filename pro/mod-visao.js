/* Lectnex PRO · Visão do mercado (tela "market"): cotações em linhas, Ritmo do dia e De onde vem o dólar (pedido do dono em 02/01/2027).
   Um número só por ativo: Ibovespa e dólar são os da faixa do topo (ctx.precosB3) e o resto é a leitura que a faixa usa (mod-mexe.js). Cada preço
   parado leva a hora dele, e os quadros se refazem quando a faixa muda (avisos "lx-faixa" e "lx-fora").
   Ritmo do dia: distância entre o maior e o menor preço até agora, contra a mediana dos últimos pregões na mesma hora (data/ritmo.json, coletor/ritmo.py).
   De onde vem o dólar: variação do dólar contra o real menos a média dele contra peso mexicano, rand e dólar australiano, na mesma hora.
   Fonte: Yahoo Finance (bolsa com ~15 min de atraso). Descreve o que já aconteceu; nada aqui é sinal de compra ou venda. */
(function (raiz) {
    'use strict';
    const LINHAS = [['Brasil', [['ibov', 'Ibovespa', 'WIN', '^BVSP'], ['dolar', 'Dólar', 'WDO', 'BRL=X'], ['EWZ', 'EWZ', 'Brasil em NY']]],
        ['Lá fora', [['ES=F', 'S&P 500', 'futuro'], ['NQ=F', 'Nasdaq', 'futuro'], ['^VIX', 'VIX', 'medo em NY'], ['DX-Y.NYB', 'Dólar global', 'DXY'], ['^TNX', 'Juro EUA', '10 anos']]],
        ['Commodities e cripto', [['BZ=F', 'Petróleo', 'Brent'], ['GC=F', 'Ouro', ''], ['BTC-USD', 'Bitcoin', '']]]];
    const PARES = [['MXN=X', 'Peso mexicano', 1], ['ZAR=X', 'Rand sul-africano', 1], ['AUD=X', 'Dólar australiano', 1], ['EUR=X', 'Euro', 0], ['JPY=X', 'Iene', 0]];
    const min = h => +h.slice(0, 2) * 60 + +h.slice(3, 5), r2 = v => Math.round(v * 100) / 100;

    /* ---------- contas (sem tela, testadas em tests/pro/visao.test.cjs) ---------- */
    /* Distância entre o maior e o menor preço até cada barra de 5 min do resumo R; barra sem preço repete a anterior */
    function andou(R, pontos) {
        const n = R.p50.length, out = []; let hi = null, lo = null, ult = -1;
        const P = (pontos || []).map(([h, v]) => [Math.floor((min(h) - R.inicio) / 5), v]).filter(([i, v]) => i >= 0 && v > 0);
        P.forEach(([i, v]) => { i = Math.min(i, n - 1); for (let j = ult + 1; j < i; j++) out[j] = hi == null ? null : hi - lo; hi = hi == null ? v : Math.max(hi, v); lo = lo == null ? v : Math.min(lo, v); out[i] = hi - lo; ult = i; });
        return out;
    }
    /* R em centésimos de % do fechamento anterior; casa = 1 no Ibovespa e 1000 no dólar (pontos do WDO) */
    function ritmo(R, pontos, anterior, casa) {
        if (!R || !(anterior > 0)) return null;
        const h = andou(R, pontos), k = h.length - 1; if (k < 1) return null;
        const f = anterior / 1e4 * casa, hoje = h.map(v => v == null ? null : v * casa), cm = R.p50[k] * f, q = cm ? hoje[k] / cm : null;
        return { k, n: R.p50.length, hoje, p25: R.p25.map(v => v * f), p50: R.p50.map(v => v * f), p75: R.p75.map(v => v * f), agora: hoje[k], comum: cm, feito: R.feito[k], fim: R.p50[R.p50.length - 1] * f, acabou: k >= R.p50.length - 2,
            lado: q == null ? 'perto' : q >= 1.15 ? 'mais' : q <= .85 ? 'menos' : 'perto' };
    }
    /* real = variação do dólar contra o real; L = variações contra as moedas parecidas. Arredonda antes de subtrair, para a soma fechar na tela */
    function deOnde(real, L) {
        L = L.filter(v => v != null && isFinite(v)); if (real == null || !isFinite(real) || L.length < 2) return null;
        const t = r2(real), mundo = r2(L.reduce((a, b) => a + b, 0) / L.length), so = r2(t - mundo), a = Math.abs;
        const frase = a(t) < .15 ? 'Dólar quase parado' : so * t < 0 ? 'O mundo puxa, o Brasil segura' : mundo * t < 0 && a(mundo) >= .1 ? 'O Brasil puxa, o mundo segura' : a(mundo) < a(t) / 4 ? 'Quase só o Brasil' : a(so) < a(t) / 4 ? 'Quase só o mundo' : a(so) >= a(mundo) ? 'Mais Brasil que mundo' : 'Mais mundo que Brasil';
        return { t, mundo, so, frase };
    }
    /* Variação da moeda na hora do dólar (mesmo dia, até 30 min antes); null se a leitura for de outro dia */
    function naHora(x, dia, hora) {
        if (!x || !(x.prev > 0) || !x.pts) return null; const T = Date.parse(`${dia}T${hora}:00-03:00`); let u = null;
        for (const [t, v] of x.pts) if (v > 0 && t <= T + 2.5e5) u = [t, v]; else if (t > T + 2.5e5) break;
        return u && T - u[0] <= 18e5 ? (u[1] / x.prev - 1) * 100 : null;
    }
    const noDia = (H, dia) => { const d = Object.keys(H || {}).sort(), i = d.indexOf(dia); return i > 0 ? (H[dia] / H[d[i - 1]] - 1) * 100 : null; };
    const V = { LINHAS, PARES, andou, ritmo, deOnde, naHora, noDia };
    if (typeof module !== 'undefined' && module.exports) { module.exports = V; return; }

    /* ---------- leitura ---------- */
    const S = { ctx: null, I: {}, fx: {}, fxH: null, R: null, rEm: 0 }, X = () => raiz.LXPRO_MEXE, el = id => document.getElementById(id);
    const BR = { timeZone: 'America/Sao_Paulo' }, hh = h => h.slice(0, 5).replace(':', 'h').replace(/^0/, ''), hm = ms => hh(new Date(ms).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BR))), dm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const b3 = nome => (S.ctx.precosB3() || []).find(x => x.nome === nome) || null;
    async function carregar(ctx, I, intra) {
        S.ctx = ctx; S.I = I;
        const fx = intra(PARES.map(p => p[0])).then(d => { if (Object.keys(d).length) S.fx = d; });
        if (!S.R || Date.now() - S.rEm > 36e5) await fetch('../data/ritmo.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => { if (j) { S.R = j; S.rEm = Date.now(); } }).catch(() => { });
        await fx;
        // dólar de outro dia (fim de semana, feriado, antes da abertura): as outras moedas pelo fechamento daquele mesmo dia
        const D = b3('Dólar'); if (!D || PARES.filter(p => p[2] && naHora(S.fx[p[0]], D.data, D.hora) != null).length >= 2) return;
        if (S.fxH && S.fxH.dia === D.data) return;
        try { const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: PARES.map(p => p[0]), historico: true, diario: true } }); if (data && data.historico) S.fxH = { dia: D.data, h: data.historico }; } catch (_) { /* fica sem a comparação, e o quadro diz */ }
    }

    /* ---------- desenho ---------- */
    const mini = (L, v) => { if (!L || L.length < 3) return ''; const a = Math.min(...L), d = Math.max(...L) - a || 1; return `<svg class="vm-mini" viewBox="0 0 62 18" aria-hidden="true"><polyline class="${v < 0 ? 'neg' : 'pos'}" points="${L.map((x, i) => `${(1 + i / (L.length - 1) * 60).toFixed(1)},${(16 - (x - a) / d * 14).toFixed(1)}`).join(' ')}"/></svg>`; };
    function linha([s, nome, sub, sym]) {
        const ctx = S.ctx, c = s === 'ibov' || s === 'dolar'; let p = '—', vt = '—', v = null, q = '', serie = [], bruto = null;
        if (c) {
            const x = b3(nome), d = ctx.PUB.dia, y = d && d[s];
            if (x) { p = x.preco; v = x.v; vt = ctx.pct(v); q = [x.de, x.prov ? 'provisório' : x.quando].filter(Boolean).join(' '); bruto = x.bruto; serie = (y && y.pontos || []).map(z => z[1]); }
        } else {
            const x = X() && X().cota(s);
            if (x) { p = ctx.num(x.preco, X().casas[s]) + (s === '^TNX' ? '%' : ''); v = x.var; vt = X().variou(ctx, s); q = X().parado(x.quando); bruto = x.preco; serie = ((S.I[s] || {}).pts || []).map(z => z[1]); if (serie.length) serie = serie.concat(bruto); }
        }
        const lo = Math.min(...serie), hi = Math.max(...serie), pos = serie.length > 2 && hi > lo ? (bruto - lo) / (hi - lo) * 100 : null;
        const casas = s === 'ibov' ? 0 : s === 'dolar' ? 4 : X() ? X().casas[s] : 2;
        return `<div class="vm-l" data-s="${ctx.esc(sym || s)}"><span class="n"><b>${ctx.esc(nome)}</b><small>${ctx.esc([sub, q].filter(Boolean).join(' · '))}</small></span><span class="p num">${p}</span><span class="v num ${v == null ? 'muted' : ctx.cls(v)}">${vt}</span>
            <span class="f"${pos == null ? '' : ` title="Mínima ${ctx.num(lo, casas)} · máxima ${ctx.num(hi, casas)}"`}>${pos == null ? '' : `<i style="left:${Math.max(0, Math.min(100, pos)).toFixed(0)}%"></i>`}</span><span class="g">${mini(serie.length > 40 ? serie.filter((_, i) => i % Math.ceil(serie.length / 40) === 0 || i === serie.length - 1) : serie, v || 0)}</span></div>`;
    }
    const cotacoes = () => `<div class="vm-l cab"><span>Ativo</span><span>Último</span><span>Dia</span><span class="f2">Mín/máx</span><span class="g">No dia</span></div>` + LINHAS.map(([g, L]) => `<h3 class="vm-g">${g}</h3>${L.map(linha).join('')}`).join('');
    function horas() {
        const i = b3('Ibovespa'), q = Math.max(0, ...LINHAS.flatMap(g => g[1]).map(x => (X() && X().cota(x[0]) || {}).quando || 0)), hoje = S.ctx.hoje(), de = q ? new Date(q).toLocaleDateString('sv-SE', BR) : '';
        return [i && `bolsa ${i.de ? dm(i.data) : hh(i.hora)}`, q && `fora ${de === hoje ? '' : dm(de) + ' '}${hm(q)}`].filter(Boolean).join(' · ');
    }
    function grafico(G, inicio, rot) {
        const W = 360, H = 104, T = 8, B = 16, n = G.n, mx = Math.max(G.p75[n - 1], ...G.hoje.filter(v => v != null)) * 1.05, x = i => 4 + i / (n - 1) * (W - 8), y = v => T + (1 - v / mx) * (H - T - B);
        const pt = a => a.map((v, i) => v == null ? '' : `${x(i).toFixed(1)},${y(v).toFixed(1)}`).filter(Boolean), marcas = []; for (let m = Math.ceil(inicio / 60) * 60, f = inicio + (n - 1) * 5; m <= f; m += 120) marcas.push(m);
        return `<svg class="vm-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${rot}"><polygon class="meio" points="${pt(G.p75).concat(pt(G.p25).reverse()).join(' ')}"/><polyline class="comum" points="${pt(G.p50).join(' ')}"/><line class="agora" x1="${x(G.k).toFixed(1)}" x2="${x(G.k).toFixed(1)}" y1="${T}" y2="${H - B}"/><polyline class="hoje" points="${pt(G.hoje).join(' ')}"/><circle cx="${x(G.k).toFixed(1)}" cy="${y(G.agora).toFixed(1)}" r="4"/>
            ${marcas.map(m => { const i = (m - inicio) / 5; return `<text x="${x(i).toFixed(1)}" y="${H - 3}" text-anchor="${i < 4 ? 'start' : i > n - 5 ? 'end' : 'middle'}">${m / 60}h</text>`; }).join('')}</svg>`;
    }
    function ritmos() {
        const ctx = S.ctx, d = ctx.PUB.dia, sess = d && raiz.LXPregao.sessao(d.data);
        if (!S.R || !d) return '<p class="vm-p">A comparação com os outros pregões não carregou agora.</p>';
        if (sess && sess.especial) return `<p class="vm-p">${ctx.esc(sess.especial)} tem horário diferente: sem comparação hoje.</p>`;
        const hoje = d.data === ctx.hoje(), um = (nome, k, casa, dec) => {
            const y = d[k], R = S.R[k], G = y && ritmo(R, y.pontos, y.anterior, casa); if (!G) return `<div class="vm-r"><b>${nome}</b></div><p class="vm-p">Ainda sem preço suficiente ${hoje ? 'hoje' : 'nesse dia'}.</p>`;
            const hora = hh(y.pontos[y.pontos.length - 1][0]), N = v => ctx.num(v, dec), vb = hoje && !G.acabou ? 'Andou' : 'O dia andou', perto = G.lado === 'perto';
            const t = G.acabou ? `${vb} ${perto ? 'perto de' : G.lado + ' que'} um dia comum (<b>${N(G.fim)}</b>).` : `${vb} ${perto ? 'perto de' : G.lado + ' que'} um dia comum às ${hora} (<b>${N(G.comum)}</b>). A esta hora já costuma ter feito <b>${G.feito}%</b> do que anda no dia.`;
            return `<div class="vm-r"><b>${nome}</b><span><strong class="num">${N(G.agora)}</strong> pontos até ${hora}${hoje ? '' : ' de ' + dm(d.data)}</span></div>${grafico(G, R.inicio, `${nome}: ${t.replace(/<[^>]+>/g, '')}`)}<p class="vm-p" data-rit="${k}">${t}</p>`;
        };
        return um('Ibovespa', 'ibov', 1, 0) + um('Dólar', 'dolar', 1000, 1) + '<p class="vm-leg"><span><i class="h"></i>hoje</span><span><i class="c"></i>dia comum</span><span><i class="m"></i>metade dos dias</span></p>'.replace('hoje', hoje ? 'hoje' : dm(d.data));
    }
    function dolar() {
        const ctx = S.ctx, D = b3('Dólar'); if (!D) return '<p class="vm-p">Sem o preço do dólar agora.</p>';
        const vivo = PARES.map(p => naHora(S.fx[p[0]], D.data, D.hora)), usaDia = vivo.slice(0, 3).filter(v => v != null).length < 2, L = usaDia ? PARES.map(p => S.fxH && S.fxH.dia === D.data ? noDia(S.fxH.h[p[0]], D.data) : null) : vivo;
        const O = deOnde(D.v, L.slice(0, 3)), sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${ctx.num(Math.abs(v), 2)}%`, mx = Math.max(.01, Math.abs(D.v), ...L.map(v => Math.abs(v || 0)));
        const barra = (nome, v, c) => `<div class="vm-b"><span>${nome}</span><span class="t">${v == null ? '' : `<i class="${c} ${v < 0 ? 'e' : 'd'}" style="width:${(Math.abs(v) / mx * 50).toFixed(1)}%"></i>`}</span><b class="num">${v == null ? '—' : sg(v)}</b></div>`;
        const quando = `${D.de ? 'fechamento de ' + D.de : usaDia ? 'hoje' : 'às ' + hh(D.hora)}`;
        const topo = O ? `<p class="vm-big">${O.frase}</p><div class="vm-d" aria-hidden="true"><i class="br" style="flex:${Math.round(Math.abs(O.so) * 100) + 1}"></i><i class="mu" style="flex:${Math.round(Math.abs(O.mundo) * 100) + 1}"></i></div>
            <p class="vm-p">O dólar ${O.t > 0 ? 'sobe' : O.t < 0 ? 'cai' : 'está parado:'} <b>${ctx.num(Math.abs(O.t), 2)}%</b> contra o real. Só daqui: <b class="br">${sg(O.so)}</b>. De fora: <b class="mu">${sg(O.mundo)}</b>.</p>` : '<p class="vm-p">As outras moedas não responderam agora: sem a comparação.</p>';
        return `<p class="vm-h">${quando}${D.prov ? ' · provisório' : ''}</p>${topo}<h3 class="vm-g sub">Dólar contra cada moeda</h3>${barra('Real', D.v, 'br')}<h3 class="vm-g">Parecidas com o real</h3>${PARES.slice(0, 3).map((p, i) => barra(p[1], L[i], 'mu')).join('')}<h3 class="vm-g">Moedas fortes</h3>${PARES.slice(3).map((p, i) => barra(p[1], L[i + 3], 'mu')).join('')}`;
    }
    const PARTES = { 'vm-cot': cotacoes, 'vm-rit': ritmos, 'vm-dol': dolar };
    function pintar() {
        if (!S.ctx) return; Object.entries(PARTES).forEach(([id, f]) => { const e = el(id); if (!e) return; const h = f(); if (e._h !== h) { e.innerHTML = h; e._h = h; } });
        const t = el('vm-hora'); if (t) t.textContent = horas();
    }
    ['lx-faixa', 'lx-fora'].forEach(ev => document.addEventListener(ev, pintar));

    const seg = ver => `<div class="seg vm-ver" role="group" aria-label="Como mostrar as cotações">${[['linhas', 'Linhas'], ['cartoes', 'Cartões']].map(([k, t]) => `<button type="button" data-vmver="${k}" class="${ver === k ? 'on' : ''}" aria-pressed="${ver === k}">${t}</button>`).join('')}</div>`;
    const como = t => `<details class="como d-como"><summary>Como é calculado</summary><p class="small muted">${t}</p></details>`;
    Object.assign(V, {
        carregar, pintar, ver: ctx => ctx.PREFS.cotaVer === 'cartoes' ? 'cartoes' : 'linhas',
        html(ctx, cartoes) {
            const ver = V.ver(ctx), topo = `<div class="vm-t"><h2>Cotações</h2><span class="vm-h" id="vm-hora"></span>${seg(ver)}</div>`;
            return `${ver === 'linhas' ? `<section class="panel o-cot">${topo}<div id="vm-cot"></div></section>` : `<div class="vm-so o-cot">${topo}</div>${cartoes}`}
                <section class="panel o-rit"><div class="vm-t"><h2>Ritmo do dia</h2></div><div id="vm-rit"></div>
                    ${como(`Andar é a distância entre o maior e o menor preço do dia até agora, em pontos, pelas barras de 5 minutos. O dia comum é a mediana na mesma hora: ${S.R && S.R.ibov ? `${S.R.ibov.n} pregões no Ibovespa` : ''}${S.R && S.R.dolar ? ` e ${S.R.dolar.n} no dólar, até ${dm(S.R.dolar.ate)}` : ''}. A faixa azul tem a metade do meio dos dias. O Ibovespa é a referência do WIN e começa às 10h; o WIN abre às 9h. Bolsa com ~15 min de atraso. Mostra o que já aconteceu, não quanto falta andar.`)}</section>
                <section class="panel o-dol"><div class="vm-t"><h2>De onde vem o dólar</h2></div><div id="vm-dol"></div>
                    ${como('De fora é a média da variação do dólar contra peso mexicano, rand e dólar australiano, na mesma hora do preço do real. Só daqui é o que sobra. O real conta do fechamento das 17h; as outras moedas, do fim do dia em Nova York. É uma conta simples, não uma causa. Medido com as taxas do banco central dos EUA em 250 dias até 24/12/2026: em 48 dos 110 dias em que o dólar andou 0,5% ou mais, foi quase só do real.')}</section>`;
        },
        ligar(ctx) {
            S.ctx = ctx; pintar();
            document.querySelectorAll('[data-vmver]').forEach(b => b.onclick = () => { if (V.ver(ctx) === b.dataset.vmver) return; ctx.PREFS.cotaVer = b.dataset.vmver; ctx.salvarPrefs(true); ctx.render(); });
        }
    });
    raiz.LXPRO_VISAO = V;
})(typeof window !== 'undefined' ? window : globalThis);

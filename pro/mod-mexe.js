/* Lectnex PRO · O que está mexendo agora (Central, ao lado das notícias), pedido do dono em 30/12/2026: algo mais útil que o gráfico da manchete.
   Em cima, o que está acontecendo lá fora agora; embaixo, as ações que mais puxam o Ibovespa, em pontos.
   Fontes: função privada "cotacoes" (Yahoo Finance: 10 a 15 min de atraso de dia; à noite, medido em 30/12/2026, os futuros ficam mais de 45 min parados), 1 ano de fechamentos do mesmo lugar e o peso de cada ação na carteira da B3.
   A barra compara o movimento com o dia comum daquele ativo. Não há seta de "a favor" ou "contra" o WIN: medido em 30/12/2026, com 6 meses de
   fechamentos, a relação diária de cada um com o Ibovespa e com o dólar foi fraca (fora o EWZ, que é o próprio Brasil). Nada aqui é sinal. */
(function (raiz) {
    'use strict';
    // símbolo da cotação, nome, detalhe, série diária que mede o dia comum (o futuro usa o índice à vista), casas
    const FORA = [['ES=F', 'S&P 500', 'futuro', '^GSPC', 0], ['NQ=F', 'Nasdaq', 'futuro', '^IXIC', 0], ['EWZ', 'EWZ', 'Brasil em NY', 'EWZ', 2], ['DX-Y.NYB', 'Dólar global', 'DXY', 'DX-Y.NYB', 2],
        ['^TNX', 'Juro EUA', '10 anos', '^TNX', 2], ['BZ=F', 'Petróleo', 'Brent', 'BZ=F', 2], ['^VIX', 'VIX', 'medo em NY', '^VIX', 1]];
    const JANELA = 60;
    // variação de um ativo: no juro, a diferença da taxa; nos outros, em log
    const passo = (serie, a, b) => serie === '^TNX' ? b - a : Math.log(b / a);
    const mov = (s, q) => !q || q.var == null || !isFinite(q.var) ? null : passo(s, q.preco / (1 + q.var / 100), q.preco);
    /* O dia comum do ativo: desvio padrão das variações dos últimos 60 pregões */
    function comum(H, serie) {
        const m = (H && H[serie]) || {}, d = Object.keys(m).sort().slice(-JANELA - 1), r = d.slice(1).map((k, i) => passo(serie, m[d[i]], m[k])); if (r.length < 40) return null;
        const u = r.reduce((x, y) => x + y, 0) / r.length; return Math.sqrt(r.reduce((x, y) => x + (y - u) ** 2, 0) / r.length) || null;
    }
    /* Pontos do Ibovespa por ação: peso × variação do dia × fechamento anterior (a conta do Mapa da bolsa) */
    function puxadores(A, ant) {
        const L = Object.values(A).filter(x => x.pt && x.d1 != null && isFinite(x.d1)); if (L.length < 40 || !ant) return null;
        const P = L.map(x => ({ t: x.t, nome: x.nome, d1: x.d1, v: x.pt / 100 * x.d1 / 100 * ant })).sort((a, b) => b.v - a.v);
        return { sobe: P.filter(p => p.v > 0).slice(0, 4), cai: P.filter(p => p.v < 0).slice(-4).reverse(), nSobe: L.filter(x => x.d1 >= .05).length, nCai: L.filter(x => x.d1 <= -.05).length, n: L.length };
    }
    const MX = { FORA, mov, comum, puxadores };
    if (typeof module !== 'undefined' && module.exports) { module.exports = MX; return; }

    const S = { q: {}, H: null, B: null, ibov: null, lido: 0, falhou: false, indo: null }, BR = { timeZone: 'America/Sao_Paulo' };
    const PG = () => raiz.LXPregao, dm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`, isoDe = ms => new Date(ms).toLocaleDateString('sv-SE', BR), hh = ms => new Date(ms).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BR)).replace(':', 'h');
    async function buscar(ctx) {
        const M = raiz.LXPRO_MERCADO, MP = raiz.LXPRO_MAPA;
        await Promise.all([
            (async () => { const q = await M.cotas(ctx, FORA.map(x => x[0])).catch(() => ({})), n = Object.entries(q || {}).filter(([, v]) => v && v.preco > 0); n.forEach(([k, v]) => { S.q[k] = v; }); S.falhou = !n.length; })(),
            M.diario(ctx).then(h => { if (Object.keys(h).length) S.H = h; }).catch(() => { }),
            (async () => {
                const B = await MP.base(ctx).catch(() => null); if (!B) return; S.B = B;
                // no pregão, o preço de agora; fora dele, o arquivo do último pregão já é o fechamento
                const E = PG().agora(), s = PG().sessao(E.iso), vale = s && E.min >= s.abre + 15 && (B.pregao < E.iso || E.min <= s.fecha + 30);
                if (vale && (!B.pediu || Date.now() - B.pediu > 5 * 6e4)) { B.pediu = Date.now(); await MP.vivo(ctx, B, Object.values(B.A).filter(x => x.pt).map(x => x.t)); }
                // o índice do mesmo dia: o do pregão (o número da faixa do topo) ou, sem ele, o do arquivo de cotações
                const dia = B.vivo ? isoDe(B.vivo) : B.pregao, D = [ctx.PUB.dia, ctx.PUB.arq].find(x => x && x.data === dia && x.ibov && x.ibov.anterior && (x.ibov.pontos || []).length);
                S.ibov = D ? { p: D.ibov.pontos[D.ibov.pontos.length - 1][1], ant: D.ibov.anterior } : MP.ibovDe(ctx, B) || S.ibov;
            })()
        ]);
        S.lido = Date.now();
    }
    const ler = ctx => S.indo || (S.indo = (Date.now() - S.lido < 55e3 ? Promise.resolve() : buscar(ctx).catch(() => { S.falhou = true; S.lido = Date.now(); })).finally(() => { S.indo = null; }));

    const sinal = (v, z) => v > z ? '+' : v < -z ? '−' : '';
    function linhaFora(ctx, [s, nome, sub, serie, casas], ult) {
        const q = S.q[s], m = mov(s, q), dia = comum(S.H, serie), w = dia && m != null ? Math.min(1, Math.abs(m) / (1.5 * dia)) * 50 : 0;
        const vt = m == null ? '—' : s === '^TNX' ? `${sinal(m, .0049)}${ctx.num(Math.abs(m), 2)} p.p.` : `${sinal(q.var, .0049)}${ctx.num(Math.abs(q.var), 2)}%`, parou = q && q.quando && ult - q.quando > 18e5;
        return `<li class="mx-l"><span class="mx-n"><b>${ctx.esc(nome)}</b><small>${ctx.esc(sub)}${parou ? ` · ${isoDe(q.quando) === isoDe(ult) ? '' : dm(isoDe(q.quando)) + ' '}${hh(q.quando)}` : ''}</small></span><span class="mx-p num">${q ? ctx.num(q.preco, casas) + (s === '^TNX' ? '%' : '') : '—'}</span>
            <span class="mx-b" aria-hidden="true">${w ? `<i class="${m >= 0 ? 'pos' : 'neg'}" style="width:${Math.max(2, w).toFixed(1)}%"></i>` : ''}</span><b class="mx-v num ${m == null ? 'muted' : ctx.cls(m)}">${vt}</b></li>`;
    }
    function fora(ctx) {
        const tem = FORA.some(x => S.q[x[0]]), ult = Math.max(0, ...FORA.map(x => (S.q[x[0]] || {}).quando || 0)), hoje = isoDe(Date.now());
        const velho = Math.round((Date.now() - ult) / 6e4), quando = !ult ? '' : `${isoDe(ult) === hoje ? '' : dm(isoDe(ult)) + ' '}${hh(ult)}${velho > 20 && velho < 600 ? ` · há ${velho < 60 ? velho + ' min' : Math.floor(velho / 60) + 'h' + String(velho % 60).padStart(2, '0')}` : ''}`;
        return `<section class="mx-c"><div class="mx-h"><h3>Lá fora</h3><span class="small muted num">${quando}${S.falhou && tem ? ' · sem resposta agora' : ''}</span></div>
            ${tem || !S.lido ? `<ol class="mx-f">${tem ? FORA.map(x => linhaFora(ctx, x, ult)).join('') : FORA.map(() => '<li class="mx-l"><span class="mx-esq"></span></li>').join('')}</ol>` : '<p class="small muted">As cotações lá de fora não responderam. Nova tentativa em 1 minuto.</p>'}</section>`;
    }
    function dentro(ctx) {
        const B = S.B, P = B && S.ibov ? puxadores(B.A, S.ibov.ant) : null; if (!P) return S.lido ? '' : '<section class="mx-c"><div class="mx-h"><h3>Quem puxa o Ibovespa</h3></div><div class="mx-esq" style="height:120px"></div></section>';
        const dia = B.vivo ? isoDe(B.vivo) : B.pregao, hoje = PG().agora().iso, E = PG().estado(), agora = dia === hoje && E.aberto, tot = S.ibov.p - S.ibov.ant, mx = Math.max(...[...P.sobe, ...P.cai].map(p => Math.abs(p.v)), 1);
        const pt = v => `${Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : ''}${ctx.num(Math.abs(v), 0)}`, pag = raiz.LXPRO_MAPA.pagina;
        const col = (L, c, nome) => `<div class="mx-pc"><span class="ct-lbl">${nome}</span>${L.length ? L.map(p => `<a class="mx-pl" href="${pag(p.t)}" title="${ctx.esc(p.nome)}"><b class="mono">${ctx.esc(p.t)}</b><span class="mx-pb" aria-hidden="true"><i class="${c}" style="width:${Math.max(3, Math.abs(p.v) / mx * 100).toFixed(0)}%"></i></span><small class="num">${p.d1 > 0 ? '+' : '−'}${ctx.num(Math.abs(p.d1), 1)}%</small><b class="num ${c}">${pt(p.v)}</b></a>`).join('') : '<p class="small muted">Nenhuma.</p>'}</div>`;
        return `<section class="mx-c"><div class="mx-h"><h3>Quem ${agora ? 'puxa' : 'puxou'} o Ibovespa</h3><span class="small muted num">${dia === hoje ? (agora && B.vivo ? hh(B.vivo) : 'hoje') : dm(dia)} · <b class="${ctx.cls(tot)}">${pt(tot)} pontos</b></span></div>
            <div class="mx-pg">${col(P.sobe, 'pos', 'Para cima')}${col(P.cai, 'neg', 'Para baixo')}</div>
            <div class="mx-am"><span class="pos num">${P.nSobe} sobem</span><span class="mx-at" aria-hidden="true"><i class="pos" style="flex:${P.nSobe || .01}"></i><i style="flex:${Math.max(0, P.n - P.nSobe - P.nCai) || .01}"></i><i class="neg" style="flex:${P.nCai || .01}"></i></span><span class="neg num">${P.nCai} caem</span></div></section>`;
    }
    raiz.LXPRO_MEXE = {
        ler,
        html: ctx => `<div class="mx-t"><h2>O que está mexendo agora</h2></div><div class="mx-g">${fora(ctx)}${dentro(ctx)}</div>
            <p class="small muted mx-nota">Atraso de 10 a 15 min de dia. À noite a fonte atualiza bem mais devagar.<span class="mx-nb"> Barra cheia: dia bem fora do comum.</span></p>`
    };
})(typeof window !== 'undefined' ? window : globalThis);

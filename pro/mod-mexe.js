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
    /* Só para a Visão do mercado (mod-visao.js): ouro e bitcoin. Entram na mesma leitura quando a tela pede, para haver um número só de cada ativo no PRO */
    const EXTRA = [['GC=F', 'Ouro', '', 'GC=F', 0], ['BTC-USD', 'Bitcoin', '', 'BTC-USD', 0]], LIDOS = FORA.concat(EXTRA);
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
    /* Há quanto tempo o preço está parado, para número velho não passar por atual: até 20 min é o atraso normal da fonte e não leva aviso */
    const BR = { timeZone: 'America/Sao_Paulo' }, isoDe = ms => new Date(ms).toLocaleDateString('sv-SE', BR), hh = ms => new Date(ms).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BR)).replace(':', 'h'), dm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    const data = (ms, agora) => `${isoDe(ms) === isoDe(agora || Date.now()) ? '' : dm(isoDe(ms)) + ' '}${hh(ms)}`;
    const ha = (ms, agora) => { const m = Math.round(((agora || Date.now()) - ms) / 6e4); return m > 20 && m < 600 ? `há ${m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0')}` : ''; };
    const parado = (ms, agora) => !ms ? 'sem hora' : ha(ms, agora) || ((agora || Date.now()) - ms >= 36e6 ? data(ms, agora) : '');
    /* De quanto em quanto tempo vale perguntar de novo (ms): 2 min nas horas de mercado, 10 à noite, 30 no fim de semana, até a volta dos futuros (domingo, 20h) */
    function ritmo(d) {
        const s = new Date(d || Date.now()).toLocaleString('sv-SE', BR), w = new Date(s.slice(0, 10) + 'T12:00:00Z').getUTCDay(), h = +s.slice(11, 13);
        return 6e4 * (w === 6 || (w === 0 && h < 20) ? 30 : w > 0 && h >= 7 && h < 19 ? 2 : 10);
    }
    const MX = { FORA, mov, comum, puxadores, parado, ritmo };
    if (typeof module !== 'undefined' && module.exports) { module.exports = MX; return; }

    const S = { q: {}, H: null, B: null, ibov: null, lido: 0, falhou: false, indo: null, foraEm: 0, foraIndo: null, extra: false };
    const PG = () => raiz.LXPregao;
    /* Uma leitura só das cotações de fora para o PRO inteiro (31/12/2026): o quadro da Central e a faixa do topo mostram estes números. Quem recebe
       preço mais novo (Painel do Brasil, Pré-mercado) entrega aqui; a cada mudança sai o aviso "lx-fora" e os dois se refazem juntos. */
    const avisar = () => document.dispatchEvent(new CustomEvent('lx-fora'));
    function guardar(q) {
        let n = 0; LIDOS.forEach(([s]) => { const v = (q || {})[s], a = S.q[s]; if (!v || !(v.preco > 0) || (a && (v.quando || 0) < (a.quando || 0))) return; if (!a || a.preco !== v.preco || a.var !== v.var || a.quando !== v.quando) n++; S.q[s] = { preco: v.preco, var: v.var, quando: v.quando }; });
        return n;
    }
    const receber = q => { if (guardar(q)) avisar(); };
    const querExtra = () => { if (!S.extra) { S.extra = true; if (EXTRA.some(([k]) => !S.q[k])) S.foraEm = 0; } };   // a Visão do mercado abriu: daqui em diante o mesmo pedido traz também ouro e bitcoin
    function lerFora(ctx, validade) {
        if (S.foraIndo) return S.foraIndo; if (Date.now() - S.foraEm < (S.falhou ? 55e3 : validade)) return Promise.resolve();
        return (S.foraIndo = (async () => {
            let q = null; try { const { data: d } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: (S.extra ? LIDOS : FORA).map(x => x[0]) } }); q = d && d.cotacoes; } catch (_) { /* fica o último preço, com a hora dele */ }
            const antes = S.falhou; S.falhou = !FORA.some(([s]) => q && q[s] && q[s].preco > 0); S.foraEm = Date.now(); S.foraIndo = null;
            if (guardar(q) || antes !== S.falhou) avisar();
        })());
    }
    async function buscar(ctx) {
        const M = raiz.LXPRO_MERCADO, MP = raiz.LXPRO_MAPA;
        await Promise.all([
            lerFora(ctx, 100e3),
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
    // variação como texto: juro em pontos percentuais, o resto em %
    const variou = (ctx, s) => { const q = S.q[s], m = mov(s, q); return m == null ? '—' : s === '^TNX' ? `${sinal(m, .0049)}${ctx.num(Math.abs(m), 2)} p.p.` : `${sinal(q.var, .0049)}${ctx.num(Math.abs(q.var), 2)}%`; };
    function linhaFora(ctx, [s, nome, sub, serie, casas], ult) {
        const q = S.q[s], m = mov(s, q), dia = comum(S.H, serie), w = dia && m != null ? Math.min(1, Math.abs(m) / (1.5 * dia)) * 50 : 0;
        const vt = variou(ctx, s), parou = q && q.quando && ult - q.quando > 18e5;
        return `<li class="mx-l"><span class="mx-n"><b>${ctx.esc(nome)}</b><small>${ctx.esc(sub)}${parou ? ` · ${isoDe(q.quando) === isoDe(ult) ? '' : dm(isoDe(q.quando)) + ' '}${hh(q.quando)}` : ''}</small></span><span class="mx-p num">${q ? ctx.num(q.preco, casas) + (s === '^TNX' ? '%' : '') : '—'}</span>
            <span class="mx-b" aria-hidden="true">${w ? `<i class="${m >= 0 ? 'pos' : 'neg'}" style="width:${Math.max(2, w).toFixed(1)}%"></i>` : ''}</span><b class="mx-v num ${m == null ? 'muted' : ctx.cls(m)}">${vt}</b></li>`;
    }
    function fora(ctx) {
        const tem = FORA.some(x => S.q[x[0]]), ult = Math.max(0, ...FORA.map(x => (S.q[x[0]] || {}).quando || 0));
        const quando = !ult ? '' : data(ult) + (ha(ult) ? ' · ' + ha(ult) : '');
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
        ler, lerFora, querExtra, receber, parado, ritmo, cota: s => S.q[s] || null, falhou: () => S.falhou, variou, casas: Object.fromEntries(LIDOS.map(x => [x[0], x[4]])),
        html: ctx => `<div class="mx-t"><h2>O que está mexendo agora</h2></div><div class="mx-g">${fora(ctx)}${dentro(ctx)}</div>
            <p class="small muted mx-nota">Atraso de 10 a 15 min de dia. À noite a fonte atualiza bem mais devagar.<span class="mx-nb"> Barra cheia: dia bem fora do comum.</span></p>`
    };
})(typeof window !== 'undefined' ? window : globalThis);

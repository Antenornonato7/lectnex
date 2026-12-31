/* Lectnex PRO · Mapa da bolsa e Movimentos do dia (telas "mapa" e "fluxo").
   Dados: data/medidas.json (coletor/medidas.py: Yahoo Finance, peso do Ibovespa da B3 e proventos da B3), valor de mercado e setor de
   data/fundamentos/resumo.json (CVM), balanços entregues e dados públicos já usados no PRO. Durante o pregão, a variação do dia vem da
   função privada "cotacoes" quando ela tem preço mais novo que o arquivo. Tudo descreve o que já aconteceu: nada é sinal de compra ou venda. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const pub = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const cab = t => `<div class="page-h"><h1>Mercado<span class="dot">·</span><em>${t}</em></h1></div>`;

    /* ---------- nomes e setores ---------- */
    const SETOR = [[/Banco|Intermedia/, 'Bancos e bolsa'], [/Segurad/, 'Seguros'], [/Energia/, 'Energia'], [/Saneamento/, 'Saneamento'], [/Petr[óo]leo/, 'Petróleo e gás'], [/Extra[çc][ãa]o|Siderurg/, 'Mineração e siderurgia'],
        [/Com[ée]rcio|T[êe]xtil/, 'Varejo'], [/Const/, 'Construção e shoppings'], [/M[ée]dic|Farmac/, 'Saúde'], [/Papel|Embalag/, 'Papel e celulose'], [/Telecom/, 'Telecom'], [/Educa/, 'Educação'], [/Aliment|Bebida|Agricult/, 'Alimentos e bebidas'],
        [/Transporte/, 'Transporte'], [/M[áa]q/, 'Indústria'], [/Inform[áa]tica/, 'Tecnologia']];
    // companhias sem demonstração na base da CVM que o robô lê, ou com nome antigo no cadastro
    const FIXO = { B3SA3: ['B3', 'Bancos e bolsa'], BPAC11: ['BTG Pactual', 'Bancos e bolsa'], CEAB3: ['C&A', 'Varejo'], CMIN3: ['CSN Mineração', 'Mineração e siderurgia'], CSNA3: ['CSN', 'Mineração e siderurgia'], MBRF3: ['MBRF', 'Alimentos e bebidas'],
        ASAI3: ['Assaí'], AZZA3: ['Azzas'], BBSE3: ['BB Seguridade'], CXSE3: ['Caixa Seguridade'], COGN3: ['Cogna'], CSAN3: ['Cosan'], CPFE3: ['CPFL Energia'], CURY3: ['Cury'], CYRE3: ['Cyrela'], DIRR3: ['Direcional'], EGIE3: ['Engie Brasil'], FLRY3: ['Fleury', 'Saúde'],
        ISAE4: ['ISA Energia'], RENT3: ['Localiza', 'Transporte'], RENT4: ['Localiza', 'Transporte'], MOTV3: ['Motiva'], MRVE3: ['MRV'], NATU3: ['Natura', 'Varejo'], PSSA3: ['Porto Seguro'], PRIO3: ['PRIO'], RADL3: ['RD Saúde'], RDOR3: ["Rede D'Or"], RAIL3: ['Rumo', 'Transporte'], SANB11: ['Santander Brasil'],
        SMFT3: ['Smart Fit', 'Outros'], SUZB3: ['Suzano'], TAEE11: ['Taesa'], TEND3: ['Tenda'], UGPA3: ['Ultrapar', 'Petróleo e gás'], VAMO3: ['Vamos'], VBBR3: ['Vibra', 'Petróleo e gás'], VIVA3: ['Vivara'], WEGE3: ['WEG', 'Indústria'], YDUQ3: ['Yduqs'], HYPE3: ['Hypera'], EMBJ3: ['Embraer', 'Indústria'],
        TOTS3: ['Totvs', 'Tecnologia'], BBAS3: ['Banco do Brasil'], HAPV3: ['Hapvida'], MGLU3: ['Magazine Luiza'], ABEV3: ['Ambev'], TIMS3: ['TIM'], CSMG3: ['Copasa'], POMO4: ['Marcopolo', 'Indústria'] };
    const limpo = n => String(n || '').replace(/\s*[-–]\s*em recupera.*$/i, '').replace(/\s+S\.?\s?\/?\s?A\.?(?=\s|$)/gi, ' ').replace(/\b(Participaç[õo]es|Companhia|Cia\.?|Empreendimentos?( Imobili[áa]rios)?|Ind[úu]stria E Com[ée]rcio|Industria E Comercio)\b/gi, ' ').replace(/\s+(E|De|Do|Da)\s*$/i, '').replace(/\s+/g, ' ').trim();
    const nomeDe = (t, e) => (FIXO[t] && FIXO[t][0]) || limpo(e && e.nome) || t;
    const setorDe = (t, e) => { if (FIXO[t] && FIXO[t][1]) return FIXO[t][1]; const s = String((e && e.setor) || '').replace(/^Emp\. Adm\. Part\. - /, ''), a = SETOR.find(([re]) => re.test(s)); return a ? a[1] : 'Outros'; };

    /* ---------- dados ---------- */
    async function base(ctx) {
        const c = ctx.cache.medidas; if (c && Date.now() - c.lido < 5 * 6e4) return c.v;
        const [M, F] = await Promise.all([pub('medidas'), pub('fundamentos/resumo')]);
        if (!M || !M.acoes) return null;
        const por = {}; ((F && F.empresas) || []).forEach(e => (e.tks || []).forEach(t => { por[t] = e; }));
        const mcot = (ctx.PUB.cot && ctx.PUB.cot.mcap) || {}, A = {};
        Object.entries(M.acoes).forEach(([t, m]) => { const e = por[t]; A[t] = Object.assign({ t, nome: nomeDe(t, e), setor: setorDe(t, e), emp: e ? e.tk : FIXO[t] ? FIXO[t][0] : t, mc: (e && e.mcap) || mcot[t] || null, liq: e && e.liq }, m); });
        // sem valor de mercado: estimado pelo peso no índice, na proporção das outras (só para o tamanho do quadrado)
        const rz = Object.values(A).filter(x => x.mc && x.pt).map(x => x.mc / x.pt).sort((a, b) => a - b), k = rz.length ? rz[rz.length >> 1] : 0;
        Object.values(A).forEach(x => { if (!x.mc) { x.mc = x.pt && k ? x.pt * k : 1e9; x.mcEst = true; } });
        const v = { A, em: M.atualizado_em, pregao: M.pregao, F, por };
        ctx.cache.medidas = { lido: Date.now(), v }; return v;
    }
    // preço mais novo que o do arquivo (função privada, atraso de ~15 min). Sem resposta, vale o arquivo
    async function vivo(ctx, B, tks) {
        const lim = Date.parse(B.em), sims = tks.map(t => t + '.SA'); let novo = 0;
        for (let i = 0; i < sims.length; i += 40) {
            try {
                const { data } = await ctx.sb.functions.invoke('cotacoes', { body: { simbolos: sims.slice(i, i + 40) } });
                Object.entries((data && data.cotacoes) || {}).forEach(([s, q]) => {
                    const x = B.A[s.replace('.SA', '')]; if (!x || !q || !q.preco || !(q.quando > lim)) return;
                    const dia = new Date(q.quando).toLocaleDateString('sv-SE', ctx.BRT), v = dia === B.pregao && x.ant ? (q.preco / x.ant - 1) * 100 : q.var;
                    if (v == null || !isFinite(v)) return;
                    x.p = q.preco; x.d1 = v; x.quando = q.quando; novo = Math.max(novo, q.quando);
                });
            } catch (_) { /* fica com o arquivo */ }
        }
        if (novo) B.vivo = novo; return novo;
    }
    const minhaLista = ctx => (ctx.favoritos.lista() || []).map(x => String(x.cod).toUpperCase());
    const carteira = ctx => ctx.DB.ativos.filter(a => (ctx.DB.pos.get(a.id) || {}).qtd > 0).map(a => String(a.codigo).toUpperCase().trim());

    /* ---------- desenho ---------- */
    const sg = (ctx, v, d = 2) => v == null || !isFinite(v) ? '—' : (v > 0 && +v.toFixed(d) ? '+' : v < 0 && +v.toFixed(d) ? '−' : '') + ctx.num(Math.abs(v), d) + '%';
    const cl = v => v == null || Math.abs(v) < .005 ? 'muted' : v > 0 ? 'pos' : 'neg';
    // escala do mapa: neutro perto de zero, verde e vermelho cheios no limite do período. Texto branco com contraste em toda a escala
    const cor = (v, lim) => { if (v == null) return '#2A3442'; const a = Math.min(1, Math.abs(v) / lim), m = (x, y) => Math.round(x + (y - x) * a); return v >= 0 ? `rgb(${m(42, 12)},${m(52, 122)},${m(66, 66)})` : `rgb(${m(42, 190)},${m(52, 38)},${m(66, 58)})`; };
    const linha = (v, rot) => { if (!v || v.length < 3) return '<i></i>'; const a = Math.min(...v), b = Math.max(...v), up = v[v.length - 1] >= v[0]; return `<svg class="fx-sp" viewBox="0 0 64 22" role="img" aria-label="${rot || 'últimos 3 meses'}"><path d="M${v.map((y, i) => (i / (v.length - 1) * 64).toFixed(1) + ' ' + (20 - (y - a) / ((b - a) || 1) * 18).toFixed(1)).join('L')}" stroke="var(${up ? '--pos' : '--neg'})"/></svg>`; };
    // treemap em quadrados (Bruls e outros): itens {peso} preenchem w×h
    function treemap(L, x, y, w, h) {
        const S = a => a.reduce((p, q) => p + q, 0), T = S(L.map(i => i.peso)) || 1, out = []; let f = []; const r = L.map(it => ({ it, a: it.peso / T * w * h }));
        const pior = (F, l) => { const s = S(F.map(q => q.a)), a = F.map(q => q.a); return Math.max(l * l * Math.max(...a) / (s * s), s * s / (l * l * Math.min(...a))); };
        const assenta = () => { const s = S(f.map(q => q.a)); if (w >= h) { const lw = s / h; let yy = y; f.forEach(q => { out.push(Object.assign({}, q.it, { x, y: yy, w: lw, h: q.a / lw })); yy += q.a / lw; }); x += lw; w -= lw; } else { const lh = s / w; let xx = x; f.forEach(q => { out.push(Object.assign({}, q.it, { x: xx, y, w: q.a / lh, h: lh })); xx += q.a / lh; }); y += lh; h -= lh; } f = []; };
        while (r.length) { const l = Math.min(w, h); if (!f.length || pior(f.concat(r[0]), l) <= pior(f, l)) f.push(r.shift()); else assenta(); }
        if (f.length) assenta(); return out;
    }
    const h2 = (t, s) => `<div class="fx-h"><h2>${t}</h2>${s ? `<small>${s}</small>` : ''}</div>`;
    const seg = (nome, L, on, rot) => `<div class="seg" role="group" aria-label="${rot}">${L.map(([k, t]) => `<button type="button" data-${nome}="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${t}</button>`).join('')}</div>`;
    const dm = d => d.slice(8) + '/' + d.slice(5, 7);
    const pagina = t => '#/fundamentos?tk=' + encodeURIComponent(t);
    // hora do preço em Brasília; fora do dia do pregão (madrugada, fim de semana), diz de que pregão é
    const quandoTxt = (ctx, B) => { const d = new Date(B.vivo || Date.parse(B.em)), f = o => d.toLocaleString('pt-BR', Object.assign(o, ctx.BRT)); return !B.vivo && String(B.em).slice(0, 10) !== B.pregao ? `fechamento de ${dm(B.pregao)}` : `${f({ day: '2-digit', month: '2-digit' })} às ${f({ hour: '2-digit', minute: '2-digit' })} de Brasília, atraso de ~15 min`; };

    /* ---------- Mapa da bolsa ---------- */
    const PER = [['d1', 'Dia', 3], ['s1', 'Semana', 6], ['m1', 'Mês', 12], ['m3', '3 meses', 20], ['a1', 'Ano', 40]];
    const GRU = [['ibov', 'Ibovespa'], ['todas', 'Todas'], ['lista', 'Minha lista'], ['cart', 'Carteira']];
    const TAM = [['mc', 'Valor<span class="fx-dk"> da empresa</span>'], ['pt', 'Peso<span class="fx-dk"> no índice</span>'], ['ig', 'Igual']];
    const est = ctx => ctx.cache.mapa = ctx.cache.mapa || { per: 'd1', gru: 'ibov', tam: 'mc', ver: 'mapa' };
    function escolhidas(ctx, B, E) {
        const A = B.A, quer = E.gru === 'lista' ? minhaLista(ctx) : E.gru === 'cart' ? carteira(ctx) : null;
        let L = quer ? [...new Set(quer)].map(t => A[t]).filter(Boolean) : Object.values(A).filter(x => E.gru === 'todas' || x.pt);
        const fora = quer ? new Set(quer).size - L.length : 0, todas = L.slice();
        // pelo valor da empresa, cada empresa entra uma vez (PETR3 e PETR4 são uma Petrobras só): fica o código mais negociado
        if (!quer && E.tam !== 'pt') { const m = new Map(); L.forEach(x => { const a = m.get(x.emp); if (!a || (x.vol || 0) * x.p > (a.vol || 0) * a.p || (!a.vol && x.t === x.emp)) m.set(x.emp, x); }); L = [...m.values()]; }
        const peso = x => E.tam === 'ig' ? 1 : E.tam === 'pt' ? x.pt || .02 : Math.max(x.mc, 1e8);
        return { L: L.map(x => Object.assign({ peso: peso(x) }, x)), todas, fora };
    }
    const setores = (L, k) => { const g = {}; L.forEach(x => (g[x.setor] = g[x.setor] || []).push(x)); return Object.entries(g).map(([n, l]) => { const c = l.filter(x => x[k] != null), p = c.reduce((a, x) => a + x.mc, 0); return { n, l: l.sort((a, b) => b.peso - a.peso), peso: l.reduce((a, x) => a + x.peso, 0), v: p ? c.reduce((a, x) => a + x[k] * x.mc, 0) / p : null }; }).sort((a, b) => (a.n === 'Outros') - (b.n === 'Outros') || b.peso - a.peso); };
    function desenharMapa(ctx, B) {
        const E = est(ctx), $ = ctx.$, el = $('fx-map'); if (!el) return; const [, nomeP, lim] = PER.find(p => p[0] === E.per), k = E.per, { L, todas, fora } = escolhidas(ctx, B, E);
        $('fx-map-t').innerHTML = `${B.ibov && k === 'd1' && E.gru !== 'cart' ? `Ibovespa <b class="num ${cl(B.ibov.v)}">${sg(ctx, B.ibov.v)}</b> · ` : ''}${L.length} ${E.tam === 'pt' || E.gru === 'lista' || E.gru === 'cart' ? 'ações' : 'empresas'}`;
        $('fx-leg').innerHTML = `<span>−${lim}%</span>${[-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1].map(v => `<i style="background:${cor(v * lim, lim)}"></i>`).join('')}<span>+${lim}%</span>`;
        $('fx-nota').textContent = [fora ? `${fora} ${E.gru === 'cart' ? 'ativo(s) da carteira não aparecem' : 'código(s) da sua lista não aparecem'}: o mapa é só de ações da B3 com negócio todo dia.` : '', k === 'd1' ? '' : 'O período já considera os proventos pagos.'].join(' ').trim();
        if (!L.length) { el.innerHTML = `<div class="empty">${E.gru === 'lista' ? 'Sua lista ainda não tem ações da B3. Adicione em Watchlists.' : 'Nenhuma ação da B3 na carteira.'}</div>`; el.style.height = 'auto'; }
        else if (E.ver === 'lista') {
            el.style.height = 'auto';
            el.innerHTML = `<div class="fx-lst">${todas.slice().sort((a, b) => (b[k] ?? -1e9) - (a[k] ?? -1e9)).map(x => `<a class="fx-l" href="${pagina(x.t)}"><b>${ctx.esc(x.t)}</b><small>${ctx.esc(x.nome)}</small>${linha(x.sp)}<span class="num ${cl(x[k])}">${sg(ctx, x[k])}</span></a>`).join('')}</div>`;
        } else {
            el.style.height = ''; const W = el.clientWidth, H = el.clientHeight, S = setores(L, k);
            el.innerHTML = treemap(S, 0, 0, W, H).map(s => `<div class="fx-s" style="left:${s.x.toFixed(1)}px;top:${s.y.toFixed(1)}px;width:${s.w.toFixed(1)}px;height:${s.h.toFixed(1)}px"><b>${s.w > 54 && s.h > 40 ? s.n : ''}${s.h > 40 && s.w > 40 + s.n.length * 7.5 + 44 ? `<i class="${cl(s.v)}">${sg(ctx, s.v, 1)}</i>` : ''}</b>${treemap(s.l, 1, s.h > 40 ? 19 : 1, Math.max(2, s.w - 2), Math.max(2, s.h - (s.h > 40 ? 20 : 2))).map(x => { const f = Math.min(24, Math.max(9.5, Math.min(x.w / 5, x.h / 3.2))), v = x.w > 38 && x.h > 25; return `<a class="fx-c" href="${pagina(x.t)}" title="${ctx.esc(x.t)} · ${ctx.esc(x.nome)}&#10;${nomeP}: ${sg(ctx, x[k])} · R$ ${ctx.num(x.p, 2)}" aria-label="${ctx.esc(x.nome)}, ${ctx.esc(x.t)}, ${sg(ctx, x[k])}" style="left:${(x.x + 1).toFixed(1)}px;top:${(x.y + 1).toFixed(1)}px;width:${Math.max(0, x.w - 2).toFixed(1)}px;height:${Math.max(0, x.h - 2).toFixed(1)}px;background:${cor(x[k], lim)}">${v ? `<b style="font-size:${f.toFixed(1)}px">${ctx.esc(x.t)}</b><span style="font-size:${Math.max(9.5, f * .68).toFixed(1)}px">${sg(ctx, x[k], x.w < 48 ? 1 : 2)}</span>` : ''}</a>`; }).join('')}</div>`).join('');
        }
        // quem puxou: peso na carteira da B3 × variação do dia × pontos do fechamento anterior
        const P = Object.values(B.A).filter(x => x.pt && x.d1 != null).map(x => ({ t: x.t, nome: x.nome, v: B.ibov ? x.pt / 100 * x.d1 / 100 * B.ibov.ant : x.pt * x.d1 / 100 })).sort((a, b) => b.v - a.v), top = [...P.slice(0, 5), ...P.slice(-5)], mx = Math.max(...top.map(p => Math.abs(p.v)), 1e-9), soma = P.reduce((a, p) => a + p.v, 0), pt = v => (v > 0 && Math.round(v) ? '+' : v < 0 && Math.round(v) ? '−' : '') + ctx.num(Math.abs(v), B.ibov ? 0 : 2);
        $('fx-pux').innerHTML = P.length < 40 ? '<p class="small muted">Sem os pesos do índice agora.</p>' : top.map((p, i) => `${i === 5 ? '<div class="fx-div"></div>' : ''}<a class="fx-pux" href="${pagina(p.t)}" title="${ctx.esc(p.nome)}"><b class="mono">${ctx.esc(p.t)}</b><span class="bx"><i style="${p.v >= 0 ? 'left:50%' : 'right:50%'};width:${Math.max(1, Math.abs(p.v) / mx * 50).toFixed(1)}%;background:var(${p.v >= 0 ? '--pos' : '--neg'})"></i></span><b class="num ${cl(p.v)}">${pt(p.v)}</b></a>`).join('') + `<p class="small muted fx-n">Peso na carteira da B3 vezes a variação do dia. As ${P.length} somam ${pt(soma)}${B.ibov ? ' pontos; o índice andou ' + pt(B.ibov.p - B.ibov.ant) + '.' : ' ponto percentual.'}</p>`;
        const b = (e, f, x, g) => { const a = todas.filter(f).length, d = todas.filter(g).length; return `<div class="fx-f"><div><span class="pos">${e} <b class="num">${a}</b></span><span class="neg"><b class="num">${d}</b> ${x}</span></div><div class="t" aria-hidden="true"><i style="flex:${a || .01};background:var(--pos)"></i><i style="flex:${d || .01};background:var(--neg)"></i></div></div>`; };
        $('fx-for-n').textContent = `${todas.length} ações`;
        $('fx-for').innerHTML = b('Sobem no dia', x => x.d1 >= .05, 'caem', x => x.d1 <= -.05) + b('Acima da média de 50', x => x.mm50 > 0, 'abaixo', x => x.mm50 != null && x.mm50 <= 0) + b('Acima da média de 200', x => x.mm200 > 0, 'abaixo', x => x.mm200 != null && x.mm200 <= 0) + b('Perto da máxima', x => x.p >= x.mx * .95, 'da mínima', x => x.p <= x.mn * 1.05) + '<p class="small muted fx-n">Médias em pregões. Perto: até 5% da máxima ou da mínima do ano.</p>';
        const cel = window.innerWidth <= 860, qs = cel ? [PER.find(p => p[0] === k)] : PER.slice(0, 4);
        $('fx-set').innerHTML = qs.map(([kk, n]) => { const S = setores(L, kk).filter(s => s.n !== 'Outros' && s.v != null).sort((a, b) => b.v - a.v), m = Math.max(...S.map(s => Math.abs(s.v)), 1e-9); return `<div>${h2('Setores: ' + n.toLowerCase())}${S.map(s => `<div class="fx-set"><span title="${s.n}">${s.n}</span><span class="bx"><i style="width:${Math.max(1.5, Math.abs(s.v) / m * 100).toFixed(1)}%;background:var(${s.v >= 0 ? '--pos' : '--neg'})"></i></span><b class="num ${cl(s.v)}">${sg(ctx, s.v, 1)}</b></div>`).join('')}</div>`; }).join('');
        $('fx-em').textContent = `Yahoo Finance, ${quandoTxt(ctx, B)}`;
    }
    // com as ações já no preço de agora, o índice vem do pregão ao vivo (o mesmo número da faixa do topo); senão, do arquivo de cotações
    const ibovDe = (ctx, B) => { const D = ctx.PUB.dia, l = D && D.vivo && D.ibov && D.ibov.pontos; if (B && B.vivo && l && l.length && D.ibov.anterior) { const p = l[l.length - 1][1]; return { p, v: (p / D.ibov.anterior - 1) * 100, ant: D.ibov.anterior }; }
        const i = ((ctx.PUB.cot && ctx.PUB.cot.itens) || []).find(x => x.ticker === 'IBOV'); return i && i.preco && i.var_pct != null ? { p: i.preco, v: i.var_pct, ant: i.preco / (1 + i.var_pct / 100) } : null; };
    MODS.push({
        id: 'mapa',
        async html(ctx) {
            const B = await base(ctx); if (!B) return cab('Mapa da bolsa') + '<div class="empty">O mapa está sem dados agora. O robô das medidas roda de hora em hora no pregão.</div>';
            const E = est(ctx);
            return `${cab('Mapa da bolsa')}<div class="fx" id="fx-mapa"><div class="fx-bar">${seg('per', PER, E.per, 'Período')}${seg('gru', GRU, E.gru, 'Ações')}${seg('tam', TAM, E.tam, 'Tamanho do quadrado')}${seg('ver', [['mapa', 'Mapa'], ['lista', 'Lista']], E.ver, 'Ver como')}</div>
                <div class="fx-2"><section class="panel">${h2('Mapa da bolsa', '<span id="fx-map-t"></span>')}<div class="fx-map" id="fx-map"></div><div class="fx-leg"><span class="fx-esc" id="fx-leg"></span><span id="fx-em"></span></div><p class="small muted fx-n" id="fx-nota"></p></section>
                <div class="fx"><section class="panel">${h2('Quem puxou o Ibovespa', B.ibov || ibovDe(ctx) ? 'pontos no dia' : 'no dia')}<div id="fx-pux"></div></section><section class="panel">${h2('Força do pregão', '<span id="fx-for-n"></span>')}<div id="fx-for"></div></section></div></div>
                <section class="panel"><div class="fx-4" id="fx-set"></div></section></div>`;
        },
        ligar(ctx) {
            const raiz = ctx.$('fx-mapa'), B = ctx.cache.medidas && ctx.cache.medidas.v; if (!raiz || !B) return; B.ibov = ibovDe(ctx, B);
            const E = est(ctx), des = () => { if (raiz.isConnected) desenharMapa(ctx, B); }; des();
            raiz.addEventListener('click', e => { const b = e.target.closest('.fx-bar button'); if (!b) return; const k = Object.keys(b.dataset)[0]; E[k] = b.dataset[k]; b.parentElement.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); des(); });
            let larg = raiz.clientWidth, t = 0; if (window.ResizeObserver) new ResizeObserver(() => { if (!raiz.clientWidth || raiz.clientWidth === larg) return; larg = raiz.clientWidth; clearTimeout(t); t = setTimeout(des, 120); }).observe(raiz);
            if (!B.pediu || Date.now() - B.pediu > 5 * 6e4) { B.pediu = Date.now(); vivo(ctx, B, Object.values(B.A).filter(x => x.pt).map(x => x.t)).then(n => { if (n) { B.ibov = ibovDe(ctx, B); des(); } }); }
        }
    });

    /* ---------- Movimentos do dia ---------- */
    const GMOV = [['tudo', 'Tudo'], ['altas', 'Altas e baixas'], ['volume', 'Volume'], ['extremos', 'Máximas e mínimas'], ['proventos', 'Dividendos'], ['balancos', 'Balanços'], ['dinheiro', 'Dinheiro e diretores']];
    const LIQ = 5e6, mi = (ctx, v) => 'R$ ' + (Math.abs(v) >= 1e9 ? ctx.num(v / 1e9, 1) + ' bi' : ctx.num(v / 1e6, 1) + ' mi');
    function cartoes(ctx, B, RS) {
        const E = ctx.cache.mov, hoje = ctx.hoje(), minha = new Set([...minhaLista(ctx), ...carteira(ctx)]), so = t => !E.so || minha.has(t);
        const L = Object.values(B.A).filter(x => E.so ? minha.has(x.t) : x.pt || (x.liq || 0) >= LIQ), tk = x => `<b>${ctx.esc(x.t)}</b>`;
        const li = (x, d, v, c) => `<a class="fx-l" href="${pagina(x.t)}">${tk(x)}<small>${d}</small>${linha(x.sp)}<span class="num ${c || ''}">${v}</span></a>`;
        const nm = x => ctx.esc(x.nome), top = (f, o) => L.filter(f).sort(o), out = [];
        const card = (id, g, t, s, linhas, vazio) => out.push({ id, g, t, s, linhas, vazio });
        card('altas', 'altas', 'Maiores altas', 'no dia', top(x => x.d1 >= .05, (a, b) => b.d1 - a.d1).map(x => li(x, nm(x), sg(ctx, x.d1), 'pos')), 'Nenhuma alta por enquanto.');
        card('baixas', 'altas', 'Maiores baixas', 'no dia', top(x => x.d1 <= -.05, (a, b) => a.d1 - b.d1).map(x => li(x, nm(x), sg(ctx, x.d1), 'neg')), 'Nenhuma queda por enquanto.');
        card('volume', 'volume', 'Volume fora do normal', 'contra a média de 20 dias', top(x => x.vr >= 1.4, (a, b) => b.vr - a.vr).map(x => li(x, `<span class="${cl(x.d1)}">${sg(ctx, x.d1)}</span> no dia`, ctx.num(x.vr, 1) + 'x')), 'Nenhuma ação com volume 40% acima da média até agora.');
        card('max', 'extremos', 'Perto da máxima do ano', 'distância', top(x => x.p >= x.mx * .95, (a, b) => b.p / b.mx - a.p / a.mx).map(x => li(x, nm(x), sg(ctx, (x.p / x.mx - 1) * 100, 1))), 'Nenhuma a menos de 5% da máxima do ano.');
        card('min', 'extremos', 'Perto da mínima do ano', 'distância', top(x => x.p <= x.mn * 1.05, (a, b) => a.p / a.mn - b.p / b.mn).map(x => li(x, nm(x), sg(ctx, (x.p / x.mn - 1) * 100, 1))), 'Nenhuma a menos de 5% da mínima do ano.');
        const alto = top(x => x.ifr >= 70, (a, b) => b.ifr - a.ifr), baixo = top(x => x.ifr != null && x.ifr <= 30, (a, b) => a.ifr - b.ifr), mist = []; for (let i = 0; i < Math.max(alto.length, baixo.length); i++) { if (baixo[i]) mist.push(baixo[i]); if (alto[i]) mist.push(alto[i]); }
        card('ifr', 'extremos', 'Esticadas', 'IFR de 14 dias', mist.map(x => li(x, x.ifr <= 30 ? 'caiu rápido' : 'subiu rápido', String(x.ifr))), 'Nenhuma com IFR acima de 70 ou abaixo de 30.');
        const PV = (ctx.PUB.acap && ctx.PUB.acap.acoes) || {}, jun = new Map(), junC = new Map();
        Object.entries(PV).forEach(([t, l]) => { if (!B.A[t] || !so(t) || !(E.so || B.A[t].pt)) return; l.forEach(p => { const q = (m, d) => { const k = t + d, a = m.get(k) || { t, d, v: 0, jcp: 0, n: 0 }; a.v += p.valor || 0; a.n++; a.jcp += p.tipo === 'jcp' ? 1 : 0; m.set(k, a); }; if (p.pag && p.pag >= hoje) q(jun, p.pag); if (p.com && p.com >= hoje) q(junC, p.com); }); });
        const lp = m => [...m.values()].sort((a, b) => a.d.localeCompare(b.d) || a.t.localeCompare(b.t)).map(p => `<a class="fx-l" href="${pagina(p.t)}"><b>${ctx.esc(p.t)}</b><small>${p.d === hoje ? 'hoje' : dm(p.d) + (p.d.slice(0, 4) !== hoje.slice(0, 4) ? '/' + p.d.slice(2, 4) : '')}${p.jcp === p.n ? ' · JCP' : p.jcp ? ' · dividendo e JCP' : ''}</small><i></i><span class="num">R$ ${ctx.num(p.v, p.v < 1 ? 3 : 2)}</span></a>`);
        card('pag', 'proventos', 'Dividendos a pagar', 'por ação, antes do imposto', lp(jun), 'Nenhum pagamento marcado.');
        card('com', 'proventos', 'Ainda dá direito', 'última data para ter a ação', lp(junC), 'Nenhuma data-com anunciada daqui para a frente.');
        card('bal', 'balancos', 'Balanços entregues', 'lucro contra 1 ano antes', ((RS && RS.resultados) || []).filter(r => B.A[r.tk] && so(r.tk) && (E.so || B.A[r.tk].pt || (B.A[r.tk].liq || 0) >= LIQ)).slice(0, 60).map(r => { const v = r.luc_var, grande = v != null && Math.abs(v) >= 9.995; return `<a class="fx-l" href="${pagina(r.tk)}"><b>${ctx.esc(r.tk)}</b><small>${dm(r.receb)} · ${r.lucro < 0 ? 'prejuízo' : 'lucro'} ${mi(ctx, Math.abs(r.lucro))}</small><i></i><span class="num ${r.lucro < 0 ? 'neg' : cl(v)}">${r.lucro < 0 || v == null ? '' : grande ? '+ de 10x' : sg(ctx, v * 100, 0)}</span></a>`; }), 'Nenhum balanço entregue.');
        return { out, n: L.length };
    }
    function desenharMov(ctx, B, RS) {
        const E = ctx.cache.mov, { out, n } = cartoes(ctx, B, RS), el = ctx.$('fx-cards'); if (!el) return;
        const V = out.filter(c => E.g === 'tudo' || c.g === E.g), so = E.g !== 'tudo', N = 5;
        el.innerHTML = V.map(c => { const q = E.ab[c.id] || so ? 20 : N, mais = c.linhas.length > N && !so; return `<section class="panel" data-c="${c.id}">${h2(c.t, c.s)}${c.linhas.length ? c.linhas.slice(0, q).join('') : `<p class="small muted">${c.vazio}</p>`}${mais ? `<button type="button" class="fx-mais" data-mais="${c.id}" aria-expanded="${!!E.ab[c.id]}">${E.ab[c.id] ? 'Mostrar menos' : 'Ver mais ' + (Math.min(20, c.linhas.length) - N)}</button>` : ''}</section>`; }).join('');
        el.hidden = !V.length;
        ctx.$('fx-mov-em').textContent = `${n} ${E.so ? 'ações da sua lista e carteira' : 'ações: Ibovespa e as que giram R$ 5 mi ou mais por dia'} · Yahoo Finance, ${quandoTxt(ctx, B)}`;
        ctx.$('fx-din').hidden = !(E.g === 'tudo' || E.g === 'dinheiro');
    }
    MODS.push({
        id: 'fluxo',
        async html(ctx) {
            const [B, RS] = await Promise.all([base(ctx), ctx.cache.resu || pub('fundamentos/resultados')]); ctx.cache.resu = RS;
            const E = ctx.cache.mov = ctx.cache.mov || { g: 'tudo', so: false, ab: {} };
            if (!B) return cab('Movimentos do dia') + '<div class="empty">Sem as medidas do dia agora. O robô roda de hora em hora no pregão.</div><div id="fx-din"></div>';
            return `${cab('Movimentos do dia')}<div class="fx" id="fx-mov"><div class="fx-chips" role="group" aria-label="O que mostrar">${GMOV.map(([k, t]) => `<button type="button" class="fx-chip ${E.g === k ? 'on' : ''}" data-g="${k}" aria-pressed="${E.g === k}">${t}</button>`).join('')}<button type="button" class="fx-chip ${E.so ? 'on' : ''}" data-so aria-pressed="${E.so}">★ Só as minhas</button></div>
                <p class="small muted fx-em" id="fx-mov-em"></p><div class="fx-3" id="fx-cards"></div>
                <div id="fx-din"><div class="sk sk-alto"></div></div>
                <p class="small muted">A linha de cada ação mostra os últimos 3 meses. Esta tela conta o que mexeu e o que saiu; não diz se é hora de comprar ou vender.</p></div>`;
        },
        ligar(ctx) {
            const M = window.LXPRO_MERCADO, din = ctx.$('fx-din');
            if (din && M && M.dinheiro) M.dinheiro(ctx).then(h => { if (din.isConnected) din.innerHTML = h; }).catch(e => { din.innerHTML = `<div class="panel"><p class="small muted">Captação dos fundos e força relativa não carregaram: ${ctx.esc(e.message || e)}.</p></div>`; });
            const raiz = ctx.$('fx-mov'), B = ctx.cache.medidas && ctx.cache.medidas.v, E = ctx.cache.mov; if (!raiz || !B) return;
            const des = () => { if (raiz.isConnected) desenharMov(ctx, B, ctx.cache.resu); }; des();
            raiz.addEventListener('click', e => {
                const m = e.target.closest('[data-mais]'); if (m) { E.ab[m.dataset.mais] = !E.ab[m.dataset.mais]; return des(); }
                const b = e.target.closest('.fx-chip'); if (!b) return; if ('so' in b.dataset) E.so = !E.so; else E.g = b.dataset.g;
                raiz.querySelectorAll('.fx-chip').forEach(x => { const on = 'so' in x.dataset ? E.so : x.dataset.g === E.g; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); des();
            });
            if (!B.pediuT || Date.now() - B.pediuT > 5 * 6e4) { B.pediuT = B.pediu = Date.now(); vivo(ctx, B, Object.keys(B.A)).then(n => { if (n) des(); }); }
        }
    });
    window.LXPRO_MAPA = { base, vivo, ibovDe, nomeDe, setorDe, limpo, treemap, linha, cor, sg, cl, h2, seg, pagina, quandoTxt, minhaLista, carteira, mi, dm };
})();

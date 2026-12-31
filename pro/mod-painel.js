/* Lectnex PRO · Painel do Brasil: o mercado brasileiro numa tela só.
   Lista de ações com gráfico de 3 meses em cada linha, gráfico grande da ação escolhida (mesmo fora da carteira) e juros, inflação, dólar e Focus ao lado.
   Fontes: Yahoo Finance pela função privada "cotacoes" (cotação com atraso e fechamento diário de 1 ano), arquivos do site gravados pelos robôs do
   Banco Central (data/bcb.json, ptax.json, focus.json, copom-calendario.json) e, só para os gráficos pequenos do Banco Central, a série oficial (SGS).
   Todo número leva fonte e data. Fonte que não responde é citada na tela, com a hora; o último número recebido continua, com a data dele.
   Nada aqui usa a brapi e nada é sinal de compra ou venda. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const PG = window.LXPregao, MAX = 40, POR_VEZ = 40, TTL_Q = 6e4, TTL_H = 30 * 6e4;
    const RESERVA = ['PETR4', 'VALE3', 'ITUB4', 'BBDC4', 'BBAS3', 'WEGE3', 'ABEV3', 'B3SA3'];   // só se o mapa do site não vier
    const FAIXA = [['^BVSP', 'Ibovespa', 0, ''], ['BRL=X', 'Dólar', 4, 'R$ '], ['EWZ', 'EWZ<i> (Brasil em NY)</i>', 2, 'US$ '], ['BZ=F', '<i>Petróleo </i>Brent', 2, 'US$ '], ['GC=F', 'Ouro', 0, 'US$ '], ['BTC-USD', 'Bitcoin', 0, 'US$ ']];
    const PER = [['1m', '1M', 1], ['3m', '3M', 3], ['6m', '6M', 6], ['1a', '1A', 12]], PER_NOME = { '1m': '1 mês', '3m': '3 meses', '6m': '6 meses', '1a': '1 ano' };
    // S: o que já chegou (só na memória da página; nada é guardado no aparelho)
    const S = { q: {}, h: {}, bc: null, sgs: {}, falha: {}, ok: {}, sel: null, extra: null, relogio: null, obs: null, dono: null };

    /* ---------- datas e textos ---------- */
    const BR = { timeZone: 'America/Sao_Paulo' };
    const isoDe = ms => new Date(ms).toLocaleDateString('sv-SE', BR), hhmm = ms => new Date(ms).toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BR));
    const dm = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '', dma = iso => iso ? `${dm(iso)}/${iso.slice(2, 4)}` : '';
    const quando = ms => !ms ? 'sem horário' : isoDe(ms) === isoDe(Date.now()) ? hhmm(ms) : `${dm(isoDe(ms))} ${hhmm(ms)}`;
    const deBC = s => { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; };   // dd/mm/aaaa
    const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'], mesAno = iso => iso ? `${MES[+iso.slice(5, 7) - 1]}/${iso.slice(2, 4)}` : '';
    const diasEntre = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
    const ehB3 = c => /^[A-Z]{4}\d{1,2}B?$/.test(c), simb = c => ehB3(c) ? c + '.SA' : c, codValido = c => /^[A-Z0-9.\-]{1,12}$/.test(c);
    const seta = v => v == null || !isFinite(v) ? '' : v > 0 ? '▲ ' : v < 0 ? '▼ ' : '';
    const varTxt = (ctx, v) => v == null || !isFinite(v) ? '<small class="muted">sem variação</small>' : `<small class="num ${ctx.cls(v)}">${seta(v)}${ctx.num(Math.abs(v), 2)}%</small>`;
    function mini(vals, w = 84, h = 28) {
        const v = (vals || []).filter(x => x != null && isFinite(x)); if (v.length < 2) return '';
        const lo = Math.min(...v), hi = Math.max(...v), p = v.map((y, i) => `${(i / (v.length - 1) * w).toFixed(1)} ${(hi === lo ? h / 2 : h - 2 - (y - lo) / (hi - lo) * (h - 4)).toFixed(1)}`).join('L');
        return `<svg class="pb-mini" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="M${p}L${w} ${h}L0 ${h}Z"/><path class="l" d="M${p}" vector-effect="non-scaling-stroke"/></svg>`;
    }

    /* ---------- listas ---------- */
    const mapa = ctx => ((ctx.PUB.cot && ctx.PUB.cot.mapa) || []).filter(x => x && codValido(String(x.ticker || '')));
    function listas(ctx) {
        const M = mapa(ctx), setor = Object.fromEntries(M.map(x => [x.ticker, x.setor])), item = c => ({ cod: c, s: simb(c), sub: setor[c] || '' });
        const maiores = M.length ? M.slice().sort((a, b) => (b.mcap || 0) - (a.mcap || 0)).slice(0, 10).map(x => item(x.ticker)) : RESERVA.map(item);
        const minha = ctx.favoritos.lista().map(x => item(x.cod));
        const cart = ctx.DB.ativos.filter(a => (ctx.DB.pos.get(a.id) || {}).qtd > 0 && ctx.simbolo(a.id)).map(a => ({ cod: a.codigo.toUpperCase(), s: ctx.simbolo(a.id), sub: setor[a.codigo.toUpperCase()] || ctx.classes[a.classe] || '' })).filter((x, i, L) => L.findIndex(y => y.s === x.s) === i);
        return { maiores, minha, carteira: cart };
    }
    const LISTAS = [['maiores', 'Maiores da bolsa'], ['minha', 'Minha lista'], ['carteira', 'Carteira']];
    const pref = ctx => (ctx.PREFS.painelBR && typeof ctx.PREFS.painelBR === 'object' ? ctx.PREFS.painelBR : {});
    function gravar(ctx, o) { ctx.PREFS.painelBR = Object.assign({}, pref(ctx), o); ctx.salvarPrefs(); }
    function listaAtual(ctx) { const L = listas(ctx), p = pref(ctx).lista; const id = L[p] ? p : L.minha.length ? 'minha' : 'maiores'; return { id: id === 'carteira' && !L.carteira.length ? 'maiores' : id, L }; }
    const itens = ctx => { const a = listaAtual(ctx); return a.L[a.id].slice(0, MAX); };
    const perAtual = ctx => PER_NOME[pref(ctx).per] ? pref(ctx).per : '6m';
    const achar = (ctx, s) => itens(ctx).find(x => x.s === s) || (S.extra && S.extra.s === s ? S.extra : null) || Object.values(listas(ctx)).flat().find(x => x.s === s) || null;

    /* ---------- busca dos dados ---------- */
    async function pedir(ctx, sims, corpo) {
        const partes = []; for (let i = 0; i < sims.length; i += POR_VEZ) partes.push(sims.slice(i, i + POR_VEZ));
        const R = await Promise.all(partes.map(async p => { const { data, error } = await ctx.sb.functions.invoke('cotacoes', { body: Object.assign({ simbolos: p }, corpo) }); if (error || !data) throw error || new Error('sem resposta'); return data; }));
        return R;
    }
    async function lerCotacoes(ctx, sims, forcar) {
        const falta = [...new Set(sims)].filter(s => forcar || !S.q[s] || Date.now() - S.q[s].lido > TTL_Q); if (!falta.length) return;
        try {
            const R = await pedir(ctx, falta, {}); let n = 0;
            R.forEach(d => Object.entries(d.cotacoes || {}).forEach(([s, q]) => { if (q && isFinite(q.preco)) { S.q[s] = Object.assign({}, q, { lido: Date.now() }); n++; } }));
            if (!n) throw new Error('vazio');
            S.falha.yahoo = null; S.ok.yahoo = Date.now(); if (window.LXPRO_MEXE) window.LXPRO_MEXE.receber(S.q);   // preço mais novo vale também para a faixa do topo
        } catch (_) { S.falha.yahoo = Date.now(); }
    }
    async function lerHistorico(ctx, sims) {
        const falta = [...new Set(sims)].filter(s => !S.h[s] || Date.now() - S.h[s].lido > TTL_H); if (!falta.length) return;
        try {
            const R = await pedir(ctx, falta, { historico: true, diario: true }); let n = 0;
            R.forEach(d => Object.entries(d.historico || {}).forEach(([s, m]) => { const k = Object.keys(m || {}).sort(); if (k.length > 1) { S.h[s] = { d: k, v: k.map(x => m[x]), lido: Date.now() }; n++; } }));
            if (!n && falta.length > 1) throw new Error('vazio');
            falta.forEach(s => { if (!S.h[s]) S.h[s] = { d: [], v: [], lido: Date.now() }; });
            S.falha.hist = null;
        } catch (_) { S.falha.hist = Date.now(); }
    }
    const arq = n => fetch('../data/' + n + '.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).catch(() => null);
    async function lerBC() {
        const [bcb, ptax, focus, cal] = await Promise.all(['bcb', 'ptax', 'focus', 'copom-calendario'].map(arq)), a = S.bc || {};
        S.falha.bc = [['Selic, CDI e IPCA', bcb, a.bcb], ['dólar PTAX', ptax, a.ptax], ['Boletim Focus', focus, a.focus]].filter(x => !x[1]); S.falha.bcTem = S.falha.bc.every(x => x[2]); S.falha.bc = S.falha.bc.map(x => x[0]); S.falha.bcEm = Date.now();
        S.bc = { bcb: bcb || a.bcb, ptax: ptax || a.ptax, focus: focus || a.focus, cal: cal || a.cal };
    }
    // séries oficiais de 12 meses, só para os gráficos pequenos: sem elas os números continuam
    async function lerSeries() {
        const br = iso => iso.split('-').reverse().join('/'), hoje = isoDe(Date.now()), de = `${+hoje.slice(0, 4) - 1}${hoje.slice(4)}`.replace('-02-29', '-02-28');
        const L = await Promise.all([432, 13522, 1].map(n => S.sgs[n] && Date.now() - S.sgs[n].lido < 6 * 36e5 ? S.sgs[n] : fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados?formato=json&dataInicial=${br(de)}&dataFinal=${br(hoje)}`)
            .then(r => r.ok ? r.json() : null).then(j => { const v = (Array.isArray(j) ? j : []).map(x => Number(x.valor)).filter(isFinite); return v.length > 1 ? (S.sgs[n] = { v, lido: Date.now() }) : null; }).catch(() => null)));
        S.falha.sgs = L.some(x => !x) ? Date.now() : null;
    }

    /* ---------- pedaços da tela ---------- */
    // Ibovespa e dólar: os mesmos números da fita do topo (arquivo do dia do site), para a tela não mostrar dois dólares diferentes
    function doDia(ctx, k) {
        const d = ctx.PUB.dia, x = d && d[k], p = x && x.pontos; if (!p || !p.length || !x.anterior) return null;
        const u = p[p.length - 1], prov = k === 'dolar' && ctx.dolarProv(d);
        return { preco: u[1], var: (u[1] / x.anterior - 1) * 100, txt: `${d.data === isoDe(Date.now()) ? '' : dm(d.data) + ' '}${prov ? 'provisório' : /^\d\d:\d\d$/.test(u[0]) ? u[0] : 'fechamento'}` };
    }
    function faixaHTML(ctx) {
        return FAIXA.map(([s, nome, dec, pre]) => {
            const dia = s === '^BVSP' ? doDia(ctx, 'ibov') : s === 'BRL=X' ? doDia(ctx, 'dolar') : null, f = window.LXPRO_MEXE && window.LXPRO_MEXE.cota(s), q = dia || (f && (!S.q[s] || (f.quando || 0) > (S.q[s].quando || 0)) ? f : S.q[s]);   // o mais novo entre esta tela e a faixa do topo
            const orig = !q ? (S.falha.yahoo ? 'Yahoo sem resposta' : 'carregando') : `${dia ? dia.txt : quando(q.quando)} · Yahoo`;
            return `<div class="pb-t"><span class="ct-lbl">${nome}</span><b class="num">${q ? pre + ctx.num(q.preco, dec) : '—'}</b><span class="pb-tv">${q ? varTxt(ctx, q.var) : '<small class="muted">sem cotação</small>'}<em>${ctx.esc(orig)}</em></span></div>`;
        }).join('');
    }
    // cotação da linha: a função privada; se ela falhar, a do mapa do site (com a data dela)
    function cotacao(ctx, it) {
        const q = S.q[it.s]; if (q) return { preco: q.preco, var: q.var, ms: q.quando, moeda: q.moeda || (it.s.endsWith('.SA') ? 'BRL' : 'USD'), nome: q.nome };
        const m = mapa(ctx).find(x => x.ticker === it.cod), em = m && Date.parse(ctx.PUB.cot.mapa_em || ctx.PUB.cot.atualizado_em || '');
        return m && isFinite(m.preco) ? { preco: m.preco, var: m.var_pct, ms: em || null, moeda: 'BRL', reserva: true } : null;
    }
    const cifra = m => m === 'USD' ? 'US$ ' : m === 'BRL' || !m ? 'R$ ' : m + ' ';
    function linhasHTML(ctx) {
        const L = itens(ctx), ult = Math.max(0, ...L.map(x => (cotacao(ctx, x) || {}).ms || 0)), diaU = ult ? isoDe(ult) : null;
        return L.map((it, i) => {
            const c = cotacao(ctx, it), h = S.h[it.s], v = h && h.v.slice(-63), velho = c && c.ms && diaU && isoDe(c.ms) < diaU, on = it.s === S.sel, tem = v && v.length > 1;
            const rot = `${it.cod}${it.sub ? ', ' + it.sub : ''}: ${c ? `${cifra(c.moeda)}${ctx.num(c.preco, 2)}, ${ctx.pct(c.var)} no dia` : 'sem cotação'}`;
            return `<div role="option" class="pb-l" id="pb-l${i}" data-s="${ctx.esc(it.s)}" aria-selected="${on}" tabindex="${on || (i === 0 && !L.some(x => x.s === S.sel)) ? 0 : -1}" aria-label="${ctx.esc(rot)}">
                <span class="pb-c"><b class="mono">${ctx.esc(it.cod)}</b><small>${ctx.esc(it.sub)}</small></span>
                <span class="pb-g">${tem ? mini(v) : `<small class="muted">${h || S.falha.hist ? 'sem gráfico' : '…'}</small>`}</span>
                <span class="pb-p"><b class="num">${c ? ctx.num(c.preco, 2) : '—'}</b>${c ? varTxt(ctx, c.var) : ''}${velho ? `<small class="pb-velho">de ${dm(isoDe(c.ms))}</small>` : ''}</span></div>`;
        }).join('');
    }
    function origemLista(ctx) {
        const L = itens(ctx).map(x => cotacao(ctx, x)).filter(c => c && c.ms), u = L.length ? Math.max(...L.map(c => c.ms)) : null, a = listaAtual(ctx), tot = a.L[a.id].length;
        const usd = itens(ctx).some(x => (cotacao(ctx, x) || {}).moeda === 'USD');
        return `${a.id === 'maiores' ? 'As 10 maiores da bolsa por valor de mercado. ' : ''}${u ? `Yahoo Finance, ${quando(u)}, atraso de ~15 min.` : 'Sem cotação agora.'} Gráfico: 3 meses.${usd ? ' Ativos dos EUA em US$.' : ''}${tot > MAX ? ` Mostrando ${MAX} de ${tot}.` : ''}`;
    }
    const corte = (per, ult) => { const n = PER.find(p => p[0] === per)[2], d = new Date(ult + 'T12:00:00Z'), dia = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - n); d.setUTCDate(Math.min(dia, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate())); return d.toISOString().slice(0, 10); };
    // fechamentos do período; o último ponto é a cotação mais nova quando ela é do mesmo dia ou posterior
    function serie(ctx, it) {
        const h = S.h[it.s]; if (!h || h.d.length < 2) return null;
        const d = h.d.slice(), v = h.v.slice(), q = S.q[it.s], dq = q && q.quando ? isoDe(q.quando) : null; let viva = false;
        if (dq && dq === d[d.length - 1]) { v[v.length - 1] = q.preco; viva = true; } else if (dq && dq > d[d.length - 1]) { d.push(dq); v.push(q.preco); viva = true; }
        const c = corte(perAtual(ctx), d[d.length - 1]), i = Math.max(0, d.findIndex(x => x >= c));
        return { d: d.slice(i), v: v.slice(i), viva };
    }
    function pintarGrafico(ctx) {
        const box = ctx.$('pb-graf'), cab = ctx.$('pb-gh'); if (!box || !cab) return;
        const it = achar(ctx, S.sel); if (!it) { cab.innerHTML = '<h2>Gráfico</h2>'; box.innerHTML = '<div class="empty">Escolha uma ação na lista.</div>'; ctx.$('pb-gn').textContent = ''; ctx.$('pb-gk').innerHTML = ''; return; }
        const c = cotacao(ctx, it), se = serie(ctx, it), per = perAtual(ctx), naLista = ctx.favoritos.lista().some(x => x.cod === it.cod), n = itens(ctx).length;
        cab.innerHTML = `<div class="pb-gt"><h2 class="mono">${ctx.esc(it.cod)}</h2><span>${ctx.esc((c && c.nome) || it.sub || '')}</span></div>
            <div class="pb-gp"><b class="num">${c ? cifra(c.moeda) + ctx.num(c.preco, 2) : '—'}</b>${c ? varTxt(ctx, c.var) : ''}<em>${c ? `${quando(c.ms)} · Yahoo` : 'sem cotação'}</em></div>
            <div class="pb-gb"><button type="button" class="icon-btn" data-pb-ir="-1" aria-label="Ação anterior" ${n < 2 ? 'disabled' : ''}>${'<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'}</button><button type="button" class="icon-btn" data-pb-ir="1" aria-label="Próxima ação" ${n < 2 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
            <button type="button" class="icon-btn ${naLista ? 'on' : ''}" data-pb-fav aria-label="${naLista ? 'Já está na sua lista: abrir Watchlists' : 'Pôr na minha lista'}" title="${naLista ? 'Na sua lista (abrir Watchlists)' : 'Pôr na minha lista'}"><svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg></button></div>`;
        if (!se) {
            const carregando = !S.h[it.s] && !S.falha.hist;
            box.innerHTML = carregando ? '<div class="lx-skel" style="height:100%"></div>' : `<div class="empty">${S.falha.hist && !S.h[it.s] ? `Sem gráfico: o Yahoo Finance não respondeu às ${hhmm(S.falha.hist)}.` : `O Yahoo Finance não tem histórico de ${ctx.esc(it.cod)}.`}</div>`;
            ctx.$('pb-gn').textContent = ''; ctx.$('pb-gk').innerHTML = ''; return;
        }
        const v = se.v, pre = cifra(c && c.moeda), fmt = x => ctx.num(x, x >= 1000 ? 0 : 2), va = (v[v.length - 1] / v[0] - 1) * 100, mx = Math.max(...v), mn = Math.min(...v), cor = getComputedStyle(document.documentElement).getPropertyValue('--pro-primary').trim() || '#22C7B3';
        const k = (r, x, s) => `<div><span class="ct-lbl">${r}</span><b class="num">${x}</b><em>${s}</em></div>`;
        ctx.$('pb-gk').innerHTML = k('Em ' + PER_NOME[per], `<span class="${ctx.cls(va)}">${ctx.pct(va)}</span>`, 'desde ' + dma(se.d[0])) + k('Máxima', fmt(mx), 'em ' + dma(se.d[v.indexOf(mx)])) + k('Mínima', fmt(mn), 'em ' + dma(se.d[v.indexOf(mn)]));
        ctx.$('pb-gn').textContent = `Yahoo Finance: fechamentos diários até ${dma(se.d[se.d.length - 1])}, sem ajuste de proventos.${se.viva ? ' O último ponto é a cotação, com atraso de ~15 min.' : ''} Máxima e mínima pelos fechamentos.`;
        // por último: a altura do gráfico é a que sobra depois dos números de baixo
        box.dataset.w = box.clientWidth + 'x' + box.clientHeight;
        window.LXPRO_GRAFICO(box, { series: [{ nome: it.cod, cor, v }], x: se.d.map(dma), fmt, fmtTip: x => pre + ctx.num(x, 2), areaPrimeira: true, folgaX: 1, h: Math.max(120, box.clientHeight || 260), nt: box.clientHeight < 180 ? 3 : 5,
            rot: ctx.esc(`${it.cod}, ${PER_NOME[per]}: de ${pre}${fmt(v[0])} em ${dma(se.d[0])} a ${pre}${fmt(v[v.length - 1])} em ${dma(se.d[se.d.length - 1])}`) });
    }
    const COPOM_FIXO = () => (window.LXPRO_MERCADO && window.LXPRO_MERCADO.copomDatas) || (() => []);
    function brasilHTML(ctx) {
        const { esc, num } = ctx, B = S.bc; if (!B) return '<div class="lx-skel" style="height:320px"></div>';
        const hoje = isoDe(Date.now()), b = B.bcb || {}, x = k => b[k] && isFinite(b[k].valor) ? { v: b[k].valor, d: deBC(b[k].data) } : null, selic = x('selic'), cdi = x('cdi'), i12 = x('ipca12m'), im = x('ipcaMes');
        const lin = (nome, val, data, g, extra) => `<div class="pb-b${g ? '' : ' sg'}"><span class="pb-bn">${nome}</span>${g ? `<span class="pb-g">${mini(g.v)}</span>` : ''}<span class="pb-p"><b class="num">${val}</b>${extra || ''}<em>${data}</em></span></div>`;
        const p = B.ptax && B.ptax.ultimo, F = B.focus && B.focus.indicadores || {}, reun = Object.values(B.focus && B.focus.reunioes || {});
        const velho = (d, lim) => d && diasEntre(d, hoje) - (PG ? PG.diasSemPregao(d, hoje) : 0) > lim ? ' pb-velho' : '', dt = (d, t, lim) => d ? `<span class="${velho(d, lim)}">${t}</span>` : 'sem dado';
        const prox = COPOM_FIXO()(B.cal).find(d => d >= hoje), esp = prox && reun.find(r => r.decisao === prox), falta = prox ? diasEntre(hoje, prox) : null;
        const anos = Object.keys(F.Selic && F.Selic.byYear || F.IPCA && F.IPCA.byYear || {}).filter(a => a >= hoje.slice(0, 4)).sort().slice(0, 2), col = (F.IPCA || F.Selic || {}).date;
        const foc = [['Selic, fim do ano', 'Selic', 2, '%'], ['IPCA', 'IPCA', 2, '%'], ['Dólar, fim do ano', 'Câmbio', 2, ''], ['PIB', 'PIB Total', 2, '%']];
        return `<div class="pb-bg"><h3>Juros <span>Banco Central (SGS)</span></h3>
                ${lin('Selic', selic ? num(selic.v, 2) + '%' : '—', dt(selic && selic.d, `em ${dma(selic && selic.d)}`, 5), S.sgs[432])}
                ${lin('CDI ao ano', cdi ? num(cdi.v, 2) + '%' : '—', dt(cdi && cdi.d, `em ${dma(cdi && cdi.d)}`, 5))}
                ${lin('Próximo Copom', prox ? dma(prox) : '—', prox ? `${falta === 0 ? 'hoje, 18h30' : falta === 1 ? 'amanhã, 18h30' : `em ${falta} dias`}${esp ? `</em><em>Focus espera ${num(esp.mediana, 2)}%` : ''}` : 'calendário não carregou')}</div>
            <div class="pb-bg"><h3>Inflação <span>IBGE, pelo Banco Central</span></h3>
                ${lin('IPCA 12 meses', i12 ? num(i12.v, 2) + '%' : '—', dt(i12 && i12.d, `até ${mesAno(i12 && i12.d)}`, 75), S.sgs[13522])}
                ${lin('IPCA do mês', im ? num(im.v, 2) + '%' : '—', dt(im && im.d, mesAno(im && im.d), 75))}</div>
            <div class="pb-bg"><h3>Dólar oficial <span>Banco Central (PTAX)</span></h3>
                ${lin('PTAX, venda', p ? 'R$ ' + num(p.venda, 4) : '—', dt(p && p.data, p ? `${dma(p.data)}, ${esc(p.hora || '')}${p.tipo && !/^fechamento/i.test(p.tipo) ? ' · ' + esc(String(p.tipo).toLowerCase()) : ''}` : '', 1), S.sgs[1], p && B.ptax.variacao_pct != null ? varTxt(ctx, B.ptax.variacao_pct) : '')}</div>
            <div class="pb-bg"><h3>O que o mercado espera <span>Boletim Focus</span></h3>
                ${anos.length ? `<table class="pb-f"><thead><tr><th>Mediana</th>${anos.map(a => `<th class="r">${esc(a)}</th>`).join('')}</tr></thead><tbody>${foc.map(([n, k, d, u]) => `<tr><td>${n}</td>${anos.map(a => { const y = F[k] && F[k].byYear && F[k].byYear[a]; return `<td class="r num">${y == null ? '—' : (k === 'Câmbio' ? 'R$ ' : '') + num(y, d) + u}</td>`; }).join('')}</tr>`).join('')}</tbody></table>
                <p class="pb-nota">Expectativas de <span class="${velho(col, 8)}">${dma(col)}</span>, pelo Banco Central.</p>` : '<p class="pb-nota">Sem dado do Focus agora.</p>'}</div>
            <p class="pb-nota">Gráficos pequenos: 12 meses.${S.falha.sgs ? ` Parte deles não veio: a série do Banco Central não respondeu às ${hhmm(S.falha.sgs)}. Os números acima são do arquivo do site.` : ''}</p>`;
    }
    function avisosHTML(ctx) {
        const A = [], ult = Math.max(0, ...Object.values(S.q).map(q => q.quando || 0));
        if (S.falha.yahoo) A.push(`<b>Sem resposta: Yahoo Finance às ${hhmm(S.falha.yahoo)}.</b> ${ult ? `Os preços abaixo são os últimos recebidos (${quando(ult)}).` : 'Onde há preço, ele é do arquivo do site, com a data ao lado.'}`);
        if (S.falha.hist && !S.falha.yahoo) A.push(`<b>Sem resposta: histórico do Yahoo Finance às ${hhmm(S.falha.hist)}.</b> Os gráficos podem faltar.`);
        if (S.falha.bc && S.falha.bc.length) A.push(`<b>Sem resposta: ${S.falha.bc.join(', ')} às ${hhmm(S.falha.bcEm)}.</b> ${S.falha.bcTem ? 'O que aparece é o último dado recebido, com a data ao lado.' : 'O número volta quando a fonte responder.'}`);
        return A.map(t => `<p>${t}</p>`).join('');
    }

    /* ---------- montagem e eventos ---------- */
    function pintar(ctx) {
        const $ = ctx.$; if (!$('pb')) return;
        const foco = document.activeElement && document.activeElement.classList.contains('pb-l');
        $('pb-faixa').innerHTML = faixaHTML(ctx);
        const vazia = listaAtual(ctx).id === 'minha' && !itens(ctx).length;
        $('pb-lista').innerHTML = vazia ? '' : linhasHTML(ctx); $('pb-lista').hidden = vazia; $('pb-vazia').hidden = !vazia;
        $('pb-origem').textContent = vazia ? '' : origemLista(ctx); $('pb-brasil').innerHTML = brasilHTML(ctx);
        const av = avisosHTML(ctx), el = $('pb-aviso'); if (el.innerHTML !== av) el.innerHTML = av; el.hidden = !av;
        if (foco) { const l = document.querySelector('.pb-l[aria-selected="true"]'); if (l) l.focus({ preventScroll: true }); }
        pintarGrafico(ctx);
    }
    async function carregar(ctx, forcar) {
        const b = ctx.$('pb-at'); if (b) b.disabled = true;
        const sims = [...itens(ctx).map(x => x.s), ...(S.sel ? [S.sel] : [])];
        const passo = p => p.then(() => pintar(ctx));
        await Promise.all([passo(lerCotacoes(ctx, [...FAIXA.map(f => f[0]), ...sims], forcar)), passo(lerHistorico(ctx, sims)), passo(lerBC()), passo(lerSeries())]);
        if (ctx.$('pb-at')) { ctx.$('pb-at').disabled = false; ctx.$('pb-hora').textContent = `Conferido às ${hhmm(Date.now())}`; }
    }
    let ctxFora = null; document.addEventListener('lx-fora', () => { const e = document.getElementById('pb-faixa'); if (e && ctxFora) e.innerHTML = faixaHTML(ctxFora); });
    function escolher(ctx, s, focar) {
        S.sel = s; if (!itens(ctx).some(x => x.s === s) && !(S.extra && S.extra.s === s)) S.extra = null;
        document.querySelectorAll('#pb-lista .pb-l').forEach(l => { const on = l.dataset.s === s; l.setAttribute('aria-selected', on); l.tabIndex = on ? 0 : -1; if (on && focar) { l.focus({ preventScroll: true }); l.scrollIntoView({ block: 'nearest' }); } });
        pintarGrafico(ctx);
        if (!S.h[s] || !S.q[s]) Promise.all([lerCotacoes(ctx, [s]), lerHistorico(ctx, [s])]).then(() => pintar(ctx));
    }
    function andar(ctx, n, focar) { const L = itens(ctx); if (!L.length) return; const i = L.findIndex(x => x.s === S.sel); escolher(ctx, L[i < 0 ? 0 : (i + n + L.length) % L.length].s, focar); }
    async function abrirCodigo(ctx, bruto) {
        const cod = String(bruto || '').trim().toUpperCase().replace(/\.SA$/, ''), msg = ctx.$('pb-msg'); msg.textContent = '';
        if (!codValido(cod)) { msg.textContent = 'Digite só o código, como PETR4 ou AAPL.'; return; }
        const s = simb(cod); S.extra = achar(ctx, s) || { cod, s, sub: '' }; msg.textContent = `Buscando ${cod}…`;
        const q0 = S.falha.yahoo; await Promise.all([lerCotacoes(ctx, [s]), lerHistorico(ctx, [s])]); if (!ctx.$('pb')) return;
        if (!S.q[s] && !(S.h[s] && S.h[s].d.length)) {
            // código que não existe não é fonte fora do ar: confere com o Ibovespa antes de acusar a fonte
            if (S.falha.yahoo && !q0) { S.falha.yahoo = null; await lerCotacoes(ctx, ['^BVSP'], true); }
            delete S.h[s]; S.extra = null; pintar(ctx); msg.textContent = S.falha.yahoo ? 'O Yahoo Finance não respondeu. Tente de novo daqui a pouco.' : `Não encontrei ${cod} no Yahoo Finance.`; return;
        }
        msg.textContent = ''; ctx.$('pb-cod').value = ''; S.sel = s; pintar(ctx);
    }
    MODS.push({
        id: 'painel-br',
        async html(ctx) {
            const q = new URLSearchParams(location.hash.split('?')[1] || '');
            if (S.dono !== ctx.usuario()) { S.dono = ctx.usuario(); S.sel = null; S.extra = null; }
            if (LISTAS.some(l => l[0] === q.get('lista')) && pref(ctx).lista !== q.get('lista')) gravar(ctx, { lista: q.get('lista') });
            const a = listaAtual(ctx), L = itens(ctx), per = perAtual(ctx); if (!S.sel || !achar(ctx, S.sel)) S.sel = L.length ? L[0].s : null;
            return `<div class="page-h"><h1>Mercado<span class="dot">·</span><em>Painel do Brasil</em></h1></div>
            <div class="pb" id="pb">
                <div class="pb-top"><p class="muted small">Bolsa, juros, inflação e dólar numa tela só. Para acompanhar, não é recomendação.</p><span class="small muted" id="pb-hora"></span><button type="button" class="btn btn-ghost" id="pb-at">Atualizar</button></div>
                <div class="pb-aviso" id="pb-aviso" role="status" hidden></div>
                <section class="pb-faixa" id="pb-faixa" aria-label="Índices, dólar e commodities">${faixaHTML(ctx)}</section>
                <div class="pb-grade"><div class="pb-dupla">
                    <section class="panel pb-esq" aria-label="Ações">
                        <div class="seg pb-seg" role="group" aria-label="Qual lista">${LISTAS.filter(l => l[0] !== 'carteira' || a.L.carteira.length).map(([k, t]) => `<button type="button" data-pb-lista="${k}" class="${a.id === k ? 'on' : ''}" aria-pressed="${a.id === k}">${t}</button>`).join('')}</div>
                        <form id="pb-form" class="pb-form" autocomplete="off"><label class="sr-only" for="pb-cod">Abrir outra ação pelo código</label><input id="pb-cod" type="search" maxlength="12" placeholder="Abrir outra: PETR4, AAPL…" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="btn btn-ghost" type="submit">Abrir</button></form>
                        <p class="pb-msg small" id="pb-msg" role="status"></p>
                        <div class="pb-lista" id="pb-lista" role="listbox" aria-label="Ações: use as setas para trocar o gráfico"></div>
                        <div class="empty" id="pb-vazia" hidden>Sua lista está vazia. Abra uma ação pelo código e toque na estrela, ou adicione em <a href="#/favoritos">Watchlists</a>.</div>
                        <p class="pb-nota" id="pb-origem"></p></section>
                    <section class="panel pb-meio" aria-label="Gráfico da ação escolhida"><div class="pb-gh" id="pb-gh"></div>
                        <div class="seg pb-per" role="group" aria-label="Período do gráfico">${PER.map(([k, t]) => `<button type="button" data-pb-per="${k}" class="${k === per ? 'on' : ''}" aria-pressed="${k === per}" aria-label="${PER_NOME[k]}">${t}</button>`).join('')}</div>
                        <div class="pb-graf" id="pb-graf"></div><div class="pb-gk" id="pb-gk"></div><p class="pb-nota" id="pb-gn"></p></section></div>
                    <section class="panel pb-dir" aria-label="Painel do Brasil"><h2>Brasil</h2><div id="pb-brasil">${brasilHTML(ctx)}</div></section></div></div>`;
        },
        ligar(ctx) {
            const raiz = ctx.$('pb'); if (!raiz) return;
            const topo = document.querySelector('.topbar'); if (topo) raiz.style.setProperty('--pb-topo', topo.offsetHeight + 'px');
            ctxFora = ctx; pintar(ctx); carregar(ctx, false);
            raiz.addEventListener('click', e => {
                const t = e.target, l = t.closest('.pb-l'), li = t.closest('[data-pb-lista]'), pe = t.closest('[data-pb-per]'), ir = t.closest('[data-pb-ir]');
                if (l) return escolher(ctx, l.dataset.s, false);
                if (ir) { andar(ctx, +ir.dataset.pbIr, false); const b = raiz.querySelector(`[data-pb-ir="${ir.dataset.pbIr}"]`); if (b) b.focus({ preventScroll: true }); return; }
                const marcar = (attr, b) => raiz.querySelectorAll(`[${attr}]`).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
                if (li) { gravar(ctx, { lista: li.dataset.pbLista }); marcar('data-pb-lista', li); const L = itens(ctx); if (L.length) { S.sel = L[0].s; S.extra = null; } pintar(ctx); carregar(ctx, false); return; }
                if (pe) { gravar(ctx, { per: pe.dataset.pbPer }); marcar('data-pb-per', pe); pintarGrafico(ctx); return; }
                if (t.closest('[data-pb-fav]')) { const it = achar(ctx, S.sel); if (!it) return; if (ctx.favoritos.lista().some(x => x.cod === it.cod)) { location.hash = '#/favoritos'; return; }
                    const erro = ctx.favoritos.add(it.cod, ''); ctx.$('pb-msg').textContent = erro || `${it.cod} entrou na sua lista.`; pintar(ctx); const b = raiz.querySelector('[data-pb-fav]'); if (b) b.focus({ preventScroll: true }); return; }
                if (t.closest('#pb-at')) carregar(ctx, true);
            });
            ctx.$('pb-lista').addEventListener('keydown', e => {
                const n = { ArrowDown: 1, ArrowUp: -1 }[e.key], L = itens(ctx); if (e.altKey || e.ctrlKey || e.metaKey) return;
                if (n) { e.preventDefault(); andar(ctx, n, true); } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); if (L.length) escolher(ctx, L[e.key === 'Home' ? 0 : L.length - 1].s, true); }
                else if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.s) { e.preventDefault(); escolher(ctx, e.target.dataset.s, true); }
            });
            ctx.$('pb-form').onsubmit = e => { e.preventDefault(); abrirCodigo(ctx, ctx.$('pb-cod').value); };
            if (S.obs) S.obs.disconnect();
            if (window.ResizeObserver) { S.obs = new ResizeObserver(() => { const g = ctx.$('pb-graf'); if (g && g.clientWidth && g.dataset.w && g.dataset.w !== g.clientWidth + 'x' + g.clientHeight) pintarGrafico(ctx); if (topo && ctx.$('pb')) ctx.$('pb').style.setProperty('--pb-topo', topo.offsetHeight + 'px'); }); S.obs.observe(ctx.$('pb-graf')); }
            // no pregão, a tela se atualiza sozinha de 2 em 2 min (só visível); fora dele, pelo botão
            clearInterval(S.relogio); S.relogio = setInterval(() => { if (ctx.$('pb') && !document.hidden && PG && PG.estado().aberto) carregar(ctx, true); }, 2 * 6e4);
        }
    });
})();

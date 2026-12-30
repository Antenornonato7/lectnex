/* BOLSA (acoes.html), 30/12/2026: barras de força, mapa de calor, sinais do dia e filtro de ações. A ficha da ação, os fundos donos, os
   diretores, as opções e o fluxo ficam no próprio acoes.html.
   Dados: data/bolsa-ibov.json (carteira do Ibovespa, de hora em hora, coletor/amplitude.py), data/bolsa-todas.json (todas as ações com
   balanço e o quadro do filtro, no fim do dia, coletor/bolsa_dia.py), data/cotacoes.json (preço mais fresco de ~40 ações, chega pelo
   evento bo:cotacoes), data/amplitude.json e data/insiders.json. Tocar numa ação chama window.lxAcao. */
(function () {
    const $ = id => document.getElementById(id), esc = LX.esc, cel = matchMedia('(max-width: 767px)');
    const LIQ = 1e6;   // corte do filtro e do mapa por setor: média de R$ negociados por dia
    const pct = (v, d = 2) => v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${LX.num(Math.abs(v), d)}%`, cor = v => v > 0 ? 'bo-pos' : v < 0 ? 'bo-neg' : 'bo-neu';
    const reais = v => v >= 1e9 ? `R$ ${LX.num(v / 1e9, 1)} bi` : v >= 1e6 ? `R$ ${LX.num(v / 1e6, 1)} mi` : `R$ ${LX.num(v / 1e3, 0)} mil`;
    const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const dm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`, liq = a => (a.vm || 0) * a.p, some = v => v != null && isFinite(v);
    let ib = null, td = null, amp = null, cot = null, ins = null, A = {}, firma = {}, per = 'd', setor = '';

    /* ================= JUNTAR AS FONTES: vale o preço mais novo de cada ação ================= */
    const diaDe = t => { const d = new Date(t); return isNaN(d) ? '' : new Date(d - 108e5).toISOString().slice(0, 10); };
    function junta() {
        A = {}; firma = {};
        const poe = (L, extra) => Object.entries(L || {}).forEach(([tk, a]) => { const v = A[tk]; if (!v || a.h >= v.h) A[tk] = Object.assign({}, v, a, extra); });
        poe(td && td.acoes); poe(ib && ib.acoes, { ibov: true });
        if (cot) {
            const usa = (x, quando) => {
                const a = A[x.ticker], dia = diaDe(quando); if (!a || x.preco == null || !dia || dia < a.h) return;
                const k = x.preco / a.p; if (!(k > .5 && k < 2)) return;   // desdobramento ou erro: fica a série diária
                ['s', 'm'].forEach(c => { if (a[c] != null) a[c] = +(((1 + a[c] / 100) * k - 1) * 100).toFixed(2); });
                a.p = x.preco; if (x.var_pct != null) a.d = x.var_pct; if (x.vol != null && (dia > a.h || !a.v || x.vol > a.v)) a.v = x.vol;
                a.x = Math.max(a.x, x.preco); a.n = Math.min(a.n, x.preco); a.h = dia;
            };
            (cot.mapa || []).forEach(x => usa(x, cot.mapa_em)); (cot.outras || []).forEach(x => usa(x, x.hora || cot.outras_em)); (cot.itens || []).forEach(x => usa(x, x.hora || cot.atualizado_em));
        }
        ((td && td.empresas) || []).forEach(e => e.tks.forEach(t => { firma[t] = e; if (A[t]) { A[t].nome = e.n; A[t].mc = e.mc; } }));
        Object.entries((cot && cot.mcap) || {}).forEach(([t, v]) => { if (A[t] && !A[t].mc) A[t].mc = v; });
        // sem valor de mercado nos balanços: estima pelo peso no Ibovespa, na proporção das outras
        const R = Object.values(A).filter(a => a.pt && a.mc).map(a => a.mc / a.pt).sort((a, b) => a - b), k = R[R.length >> 1];
        Object.values(A).forEach(a => { if (!a.mc && a.pt && k) { a.mc = a.pt * k; a.est = true; } });
    }
    const nome = t => (A[t] && A[t].nome) || (window.lxNome && window.lxNome(t)) || '';
    const ibov = () => Object.entries(A).filter(x => x[1].ibov);
    // quando: "hoje, 14h20" com o pregão andando; senão, de qual fechamento é
    function quando() {
        const h = ib && ib.pregao ? ibov().reduce((m, x) => x[1].h > m ? x[1].h : m, ib.pregao) : td && td.pregao; if (!h) return '';
        const hoje = LX.iso(LX.todayBRT()), aberto = LX.estadoMercado().minAgora < LX.sessions.b3.close + 30;
        if (h === hoje && aberto) { const t = [ib && ib.atualizado_em, cot && cot.atualizado_em].filter(Boolean).sort().pop(); return `Hoje, ${t.slice(11, 13)}h${t.slice(14, 16)}, com atraso de até 1 hora`; }
        return `Fechamento de ${LX.weekday(LX.parseISO(h))} ${dm(h)}`;
    }
    const andando = () => /^Hoje/.test(quando());

    /* ================= BARRAS DE FORÇA ================= */
    function forca() {
        const L = ibov(); if (!amp || !L.length) return;
        const barra = (rot, a, ta, b, tb, meio, sub) => { const T = a + b + (meio || 0) || 1; return `<div><p>${rot}</p><div class="bn-barra" aria-hidden="true"><i class="s" style="width:${(100 * a / T).toFixed(1)}%"></i>${meio ? `<i class="e" style="width:${(100 * meio / T).toFixed(1)}%"></i>` : ''}<i class="c"></i></div><p class="bn-leg"><span><strong>${LX.num(a, 0)}${sub}</strong> ${ta}</span><span><strong>${LX.num(b, 0)}${sub}</strong> ${tb}</span></p></div>`; };
        const C = L.filter(x => x[1].v), cheio = C.length >= .9 * L.length, din = f => C.reduce((s, x) => s + (f(x[1]) ? x[1].p * x[1].v : 0), 0), up = din(a => a.d > 0), T = din(() => true), pu = T ? Math.round(100 * up / T) : 0;
        const i = cot && (cot.itens || []).find(x => x.ticker === 'IBOV');
        $('bn-forca').innerHTML = barra('Ações do Ibovespa no dia', amp.sobem, 'sobem', amp.caem, 'caem', amp.estaveis, '')
            + barra('Preço contra a média de 200 pregões', amp.acima_mm200, 'acima', amp.com_mm200 - amp.acima_mm200, 'abaixo', 0, '')
            + (T && C.length >= .5 * L.length ? barra(cheio ? `Dinheiro negociado: ${reais(T)}` : 'Dinheiro negociado', pu, 'nas que subiram', 100 - pu, 'nas outras', 0, '%') : '');
        $('bn-ibov').innerHTML = i ? `Ibovespa <strong>${LX.num(i.preco, 0)}</strong> <b class="${cor(i.var_pct)}">${pct(i.var_pct)}</b><span>${quando()}</span>` : quando();
    }

    /* ================= MAPA DE CALOR ================= */
    const PER = { d: ['no dia', 4], s: ['em 5 pregões', 8], m: ['em um mês', 16] };
    const box = $('mp-box'), dica = $('mp-tip');
    // divergente: vinho, cinza-azulado no zero, verde. O texto branco lê bem em toda a escala.
    function tinta(p, max) { if (p == null) return '#475569'; const t = Math.max(-1, Math.min(1, p / max)), a = Math.pow(Math.abs(t), .75), z = [51, 65, 85], f = t >= 0 ? [14, 124, 80] : [178, 38, 62]; return `rgb(${z.map((v, i) => Math.round(v + (f[i] - v) * a)).join(',')})`; }
    // treemap "squarified" (Bruls et al.): itens com v dentro do retângulo r
    function encaixa(itens, r) {
        const out = [], tot = itens.reduce((a, b) => a + b.v, 0); if (!tot || r.w <= 0 || r.h <= 0) return out;
        const k = r.w * r.h / tot, L = itens.map(i => Object.assign({}, i, { ar: i.v * k })).sort((a, b) => b.ar - a.ar); let { x, y, w, h } = r, fila = [];
        const pior = (f, l) => { const s = f.reduce((a, b) => a + b.ar, 0); return Math.max(l * l * f[0].ar / (s * s), s * s / (l * l * f[f.length - 1].ar)); };
        const poe = f => { const s = f.reduce((a, b) => a + b.ar, 0); if (w >= h) { const c = s / h; let cy = y; f.forEach(i => { out.push(Object.assign(i, { x, y: cy, w: c, h: i.ar / c })); cy += i.ar / c; }); x += c; w -= c; } else { const c = s / w; let cx = x; f.forEach(i => { out.push(Object.assign(i, { x: cx, y, w: i.ar / c, h: c })); cx += i.ar / c; }); y += c; h -= c; } };
        while (L.length) { const l = Math.min(w, h); if (!fila.length || pior(fila.concat(L[0]), l) <= pior(fila, l)) fila.push(L.shift()); else { poe(fila); fila = []; } }
        if (fila.length) poe(fila); return out;
    }
    // uma ação por empresa (a mais negociada). Sem setor: as do Ibovespa. Com setor: todas dele que negociam bem.
    function doMapa(setor) {
        const M = {}; Object.entries(A).forEach(([t, a]) => {
            if (!a.mc || !a.st || (setor ? a.st !== setor || !(a.ibov || liq(a) >= LIQ) : !a.ibov)) return;
            const e = firma[t], k = e ? e.tks[0] : t, v = M[k]; if (!v || liq(a) > liq(v.a)) M[k] = { t, a, st: a.st, v: a.mc };
        });
        return Object.values(M).sort((a, b) => b.v - a.v);
    }
    const mediaDe = (L, c) => { const l = L.filter(x => x.a[c] != null), s = l.reduce((a, x) => a + x.v, 0); return s ? l.reduce((a, x) => a + x.a[c] * x.v, 0) / s : null; };
    function mapa() {
        const TODAS = doMapa(setor); let L = TODAS; const W = box.clientWidth, H = box.clientHeight, G = 2, max = PER[per][1]; if (!L.length || !W) return;
        const todas = L.length, poucas = !setor && cel.matches; if (poucas) L = L.slice(0, 45);
        const S = {}; L.forEach(x => { (S[x.st] = S[x.st] || []).push(x); });
        const setores = encaixa(Object.entries(S).map(([k, l]) => ({ k, l, v: l.reduce((a, b) => a + b.v, 0) })), { x: 0, y: 0, w: W, h: H });
        box.innerHTML = setores.map(s => {
            const top = !setor && s.h > 40 && s.w > 34 ? 24 : 0, m = top ? mediaDe(TODAS.filter(x => x.st === s.k), per) : null;
            return (top ? `<button type="button" class="bn-set" data-set="${esc(s.k)}" title="${esc(s.k)}: ver o setor inteiro" style="left:${s.x}px;top:${s.y}px;width:${s.w - G}px"><span>${esc(s.k)}</span>${s.w > 150 && m != null ? `<b class="${cor(m)}">${pct(m, 1)}</b>` : ''}</button>` : '')
                + encaixa(s.l, { x: s.x, y: s.y + top, w: s.w, h: s.h - top }).map(t => {
                    const p = t.a[per], w = t.w - G, h = t.h - G, f = Math.min(30, (w - 6) / (t.t.length * .72), h * .36), le = f >= 8.5 && h >= 15, var2 = le && h >= f * 2.35 && w >= 38;
                    return `<button type="button" data-mp="${t.t}" tabindex="-1" aria-label="${t.t} ${pct(p)}" style="left:${t.x.toFixed(1)}px;top:${t.y.toFixed(1)}px;width:${Math.max(1, w).toFixed(1)}px;height:${Math.max(1, h).toFixed(1)}px;background:${tinta(p, max)};font-size:${f.toFixed(1)}px">${le ? `<strong>${t.t}</strong> ` : ''}${var2 ? `<span style="font-size:${Math.max(9.5, f * .62).toFixed(1)}px">${pct(p)}</span>` : ''}</button>`;
                }).join('');
        }).join('');
        const um = box.querySelector('[data-mp]'); if (um) um.tabIndex = 0;   // um ponto de tabulação; as setas andam pelas ações
        const u = mediaDe(TODAS, per);
        $('bn-m-s').textContent = setor ? `${setor}: ${todas} ações, média de ${pct(u)} ${PER[per][0]}` : `Tamanho: valor da empresa. Cor: variação ${PER[per][0]}.`;
        $('bn-m-nota').textContent = setor ? `Setor inteiro: as ações que negociam mais de R$ 1 milhão por dia, dentro e fora do Ibovespa. Uma por empresa.` : poucas ? `As 45 maiores das ${todas} empresas do Ibovespa. Escolha um setor para ver as outras.` : `As ${todas} empresas do Ibovespa, uma ação de cada. Toque no nome de um setor para abrir o setor inteiro.`;
        $('bn-esc').innerHTML = [-1, -.66, -.33, 0, .33, .66, 1].map((k, i) => `<i style="background:${tinta(k * max, max)}">${i === 0 ? '−' + max + '%' : i === 3 ? '0' : i === 6 ? '+' + max + '%' : ''}</i>`).join('');
    }
    function trocaSetor(s) { setor = s; $('bn-setor').value = s; $('bn-volta').hidden = !s; mapa(); }
    const some2 = () => dica.classList.add('hidden');
    box.addEventListener('click', ev => {
        const s = ev.target.closest('[data-set]'), a = ev.target.closest('[data-mp]'); some2();
        if (s) { trocaSetor(s.dataset.set); $('bn-volta').focus({ preventScroll: true }); } else if (a) window.lxAcao(a.dataset.mp);
    });
    box.addEventListener('keydown', ev => {
        const a = ev.target.closest('[data-mp]'), d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key]; if (!a || !d) return;
        const L = [...box.querySelectorAll('[data-mp]')], n = L[(L.indexOf(a) + d + L.length) % L.length]; ev.preventDefault(); a.tabIndex = -1; n.tabIndex = 0; n.focus({ preventScroll: true });
    });
    box.addEventListener('pointermove', ev => {
        const b = ev.pointerType === 'mouse' && ev.target.closest('[data-mp]'), a = b && A[b.dataset.mp]; if (!a) return some2();
        dica.innerHTML = `<strong>${b.dataset.mp}</strong> ${esc(nome(b.dataset.mp))}<div>R$ ${LX.num(a.p)}</div><dl><dt>Dia</dt><dd>${pct(a.d)}</dd><dt>5 pregões</dt><dd>${pct(a.s)}</dd><dt>Um mês</dt><dd>${pct(a.m)}</dd></dl><div>${a.est ? 'Valor estimado pelo peso no índice: ' : 'Valor da empresa: '}${reais(a.mc)}</div>${a.pt ? `<div>Peso no Ibovespa: ${LX.num(a.pt, 1)}%</div>` : ''}`;
        dica.classList.remove('hidden'); dica.style.left = Math.min(ev.clientX + 14, innerWidth - dica.offsetWidth - 8) + 'px'; dica.style.top = Math.min(ev.clientY + 14, innerHeight - dica.offsetHeight - 8) + 'px';
    });
    box.addEventListener('pointerleave', some2);
    $('bn-per').addEventListener('click', ev => { const b = ev.target.closest('[data-p]'); if (!b) return; per = b.dataset.p; $('bn-per').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); mapa(); });
    $('bn-setor').addEventListener('change', ev => trocaSetor(ev.target.value));
    $('bn-volta').addEventListener('click', () => { trocaSetor(''); $('bn-setor').focus({ preventScroll: true }); });
    if ('ResizeObserver' in window) { let t, w = 0; new ResizeObserver(() => { if (box.clientWidth === w) return; w = box.clientWidth; clearTimeout(t); t = setTimeout(mapa, 100); }).observe(box); }

    /* ================= SINAIS DO DIA ================= */
    function sinais() {
        const L = ibov().map(([t, a]) => Object.assign({ t }, a)); if (!L.length) return; const N = 4, on = andando();
        const quadro = (ic, tom, h, sub, linhas, vazio) => `<div class="bn-q"><h3><i class="ph-bold ${ic} ${tom}" aria-hidden="true"></i>${h}</h3><p>${sub}</p>${linhas.length ? `<ul>${linhas.map(l => `<li><button type="button" data-ac="${l[0]}" title="${esc(nome(l[0]))}"><strong>${l[0]}</strong><b class="${l[2] || ''}">${l[1]}</b></button></li>`).join('')}</ul>` : `<p class="bn-nada">${vazio}</p>`}</div>`;
        const alta = L.filter(a => a.d > 0).sort((a, b) => b.d - a.d).slice(0, N), baixa = L.filter(a => a.d < 0).sort((a, b) => a.d - b.d).slice(0, N);
        const vol = L.filter(a => a.vm && a.v && a.v / a.vm >= 1.3).sort((a, b) => b.v / b.vm - a.v / a.vm).slice(0, N);
        const ext = L.map(a => { const x = (1 - a.p / a.x) * 100, n = (a.p / a.n - 1) * 100; return x < n ? { t: a.t, k: x, r: 'máxima', c: 'bo-pos' } : { t: a.t, k: n, r: 'mínima', c: 'bo-neg' }; }).filter(a => a.k < 5).sort((a, b) => a.k - b.k).slice(0, N);
        const porEmp = ins ? Object.entries(ins.empresas).map(([id, e]) => [id, (e.meses.find(m => m.mes === ins.mes) || {}).adm || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, N) : [];
        $('bn-sinais').innerHTML = quadro('ph-trend-up', 'bo-pos', 'Maiores altas', 'variação no dia', alta.map(a => [a.t, pct(a.d), 'bo-pos']), 'Nenhuma ação sobe agora.')
            + quadro('ph-trend-down', 'bo-neg', 'Maiores baixas', 'variação no dia', baixa.map(a => [a.t, pct(a.d), 'bo-neg']), 'Nenhuma ação cai agora.')
            + quadro('ph-lightning', 'bn-am', 'Volume incomum', on ? 'até agora, contra a média de um dia inteiro' : 'vezes a média de 20 pregões', vol.map(a => [a.t, LX.num(a.v / a.vm, 1) + '×']), on ? 'Nenhuma ação passou da média do dia ainda.' : 'Nenhuma ação passou de 1,3 vez a média.')
            + quadro('ph-flag', 'bn-az', 'Extremos do ano', 'distância da máxima ou da mínima', ext.map(a => [a.t, a.k < .05 ? `na ${a.r}` : `${LX.num(a.k, 1)}% da ${a.r}`, a.c]), 'Nenhuma ação a menos de 5% da máxima ou da mínima.')
            + (ins ? quadro('ph-users-three', 'bn-rx', 'Diretores comprando', `saldo de ${MESES[+ins.mes.slice(5) - 1]} na CVM`, porEmp.map(a => [a[0], reais(a[1])]), 'Nenhuma compra declarada no mês.') : '');
        $('bn-s-nota').textContent = 'Altas, baixas, volume e extremos olham as ações do Ibovespa. Diretores inclui o conselho de todas as empresas que declararam à CVM, sem o controlador.';
    }
    $('bn-sinais').addEventListener('click', ev => { const b = ev.target.closest('[data-ac]'); if (b) window.lxAcao(b.dataset.ac); });

    /* ================= FILTRO DE AÇÕES ================= */
    const dy = e => { const a = A[e.tk]; return a && a.div != null && a.p ? a.div / a.p * 100 : null; };
    const CRIT = [['lucro', e => e.cr != null && e.cr > 10, 'com lucro crescendo'], ['divida', e => e.al != null && e.al < 2, 'com dívida baixa'], ['div', e => dy(e) > 4, 'com bom dividendo']];
    const ORD = { mc: e => e.mc || 0, cr: e => e.cr == null ? -1e9 : e.cr, al: e => e.al == null ? -1e9 : -e.al, dy: e => dy(e) == null ? -1 : dy(e) };
    let tudo = false;
    function riscos(l) { const W = 88, H = 30, v = l.map(x => x || 0), mx = Math.max(...v, 0), mn = Math.min(...v, 0), T = mx - mn || 1, b = W / l.length, y = x => (mx - x) / T * (H - 2) + 1; return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${v.map((x, i) => `<rect x="${(i * b + 1).toFixed(1)}" width="${(b - 2.5).toFixed(1)}" y="${Math.min(y(x), y(0)).toFixed(1)}" height="${Math.max(1.5, Math.abs(y(x) - y(0))).toFixed(1)}" rx="1.5" class="${x < 0 ? 'neg' : ''}" opacity="${(.45 + .55 * i / (l.length - 1 || 1)).toFixed(2)}"/>`).join('')}</svg>`; }
    const divida = e => e.fin ? '—' : e.al == null ? 'sem geração' : e.al <= 0 ? 'sobra caixa' : LX.num(e.al, 1) + '×';
    const cresce = e => e.cr == null ? (e.lu > 0 ? 'saiu do prejuízo' : 'prejuízo') : e.cr >= 900 ? 'mais de 10×' : pct(e.cr, 0);
    function filtro() {
        if (!td || !td.empresas) return;
        const base = td.empresas.filter(e => A[e.tk] && liq(A[e.tk]) >= LIQ), st = $('bn-f-setor').value, passos = [[base.length, 'empresas com balanço e bem negociadas']];
        let L = base; if (st) { L = L.filter(e => e.s === st); passos.push([L.length, `em ${st}`]); }
        CRIT.forEach(([id, f, txt]) => { if ($('bn-c-' + id).checked) { L = L.filter(f); passos.push([L.length, txt]); } });
        const k = ORD[$('bn-ord').value]; L = L.slice().sort((a, b) => k(b) - k(a));
        $('bn-funil').innerHTML = passos.map(([n, t], i) => `<li><i style="width:${Math.max(3, 100 * n / base.length).toFixed(1)}%;opacity:${(.5 + .5 * (i + 1) / passos.length).toFixed(2)}"></i><span><strong>${n}</strong> ${esc(t)}</span></li>`).join('');
        const N = 8, V = tudo ? L : L.slice(0, N), ano = base.length ? base[0].ano : '';
        $('bn-n').textContent = L.length === 1 ? '1 empresa passou' : `${L.length} empresas passaram`;
        $('bn-col-cr').textContent = `Lucro x ${ano}`; $('bn-c-lucro-s').textContent = `mais de 10% acima de ${ano}`;
        $('bn-lista').innerHTML = V.map(e => { const a = A[e.tk], o = e.tks.filter(t => t !== e.tk && A[t]), y = dy(e);
            return `<li><button type="button" data-ac="${e.tk}"><span class="n"><strong>${e.tk}</strong><span>${esc(e.n)}${o.length ? ` · também ${o.join(', ')}` : ''}</span></span><span class="g">${riscos(e.l)}</span><span class="v"><em>Lucro</em><b class="${e.cr == null ? 'bo-neu' : cor(e.cr)}">${cresce(e)}</b></span><span class="v"><em>Dívida</em><b>${divida(e)}</b></span><span class="v"><em>Dividendo</em><b>${y == null ? '—' : LX.num(y, 1) + '%'}</b></span><span class="p"><b>R$ ${LX.num(a.p)}</b></span></button></li>`; }).join('');
        $('bn-vazio').hidden = !!L.length; $('bn-mais').hidden = L.length <= N; $('bn-mais').textContent = tudo ? 'Mostrar menos' : `Mostrar as ${L.length} empresas`;
    }
    ['bn-c-lucro', 'bn-c-divida', 'bn-c-div', 'bn-f-setor', 'bn-ord'].forEach(id => $(id).addEventListener('change', () => { tudo = false; filtro(); }));
    $('bn-mais').addEventListener('click', () => { tudo = !tudo; filtro(); if (!tudo) $('filtro').scrollIntoView({ block: 'start' }); });
    $('bn-lista').addEventListener('click', ev => { const b = ev.target.closest('[data-ac]'); if (b) window.lxAcao(b.dataset.ac); });

    function setores() {
        const poe = (id, L) => { const s = $(id), v = s.value, h = '<option value="">Todos os setores</option>' + [...new Set(L)].filter(Boolean).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(x => `<option>${esc(x)}</option>`).join(''); if (s.dataset.h !== h) { s.dataset.h = h; s.innerHTML = h; s.value = v; } };
        poe('bn-setor', Object.values(A).filter(a => a.mc && (a.ibov || liq(a) >= LIQ)).map(a => a.st)); poe('bn-f-setor', ((td && td.empresas) || []).filter(e => A[e.tk] && liq(A[e.tk]) >= LIQ).map(e => e.s));
    }
    function pinta() {
        junta(); setores(); forca(); mapa(); sinais(); filtro();
        const falta = !Object.keys(A).length; if (falta) box.innerHTML = '<p class="ag-txt bo-m-sem">Os preços não carregaram agora. Tente de novo em alguns minutos.</p>';
        document.dispatchEvent(new CustomEvent('bo:base'));
    }
    const ler = novo => Promise.all([['bolsa-ibov', d => { ib = d; }], ['bolsa-todas', d => { td = d; }], ['amplitude', d => { amp = d; }], ['insiders', d => { ins = d && d.mes ? d : null; }]].filter((x, i) => !novo || i !== 3).map(([n, f]) => LX.dados(n, novo).then(d => { if (d) f(d); }))).then(pinta);
    let pronto = false; document.addEventListener('bo:cotacoes', ev => { cot = ev.detail || cot; if (pronto) pinta(); });
    /* Para a ficha da ação: preço e setor de qualquer ação com balanço, média do setor e abrir o setor no mapa */
    LX.bolsa = {
        acao: t => A[t] || null, nome,
        media: s => mediaDe(doMapa('').filter(x => x.st === s), 'd') ?? mediaDe(doMapa(s), 'd'),   // a mesma conta do mapa
        abreSetor: s => { trocaSetor([...$('bn-setor').options].some(o => o.value === s) ? s : ''); $('mapa').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
        pronto: ler(false).then(() => { pronto = true; pinta(); })
    };
    setInterval(() => { if (LX.sessionStatus('b3').state === 'open') ler(true); }, 5 * 6e4);
})();

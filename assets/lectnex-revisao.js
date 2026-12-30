/* Lectnex — Revisão do Pregão (revisao-payroll.html, revisao-cpi.html, revisao-ipca.html e revisao-fed.html), 30/12/2026.
   As últimas divulgações do dado (data-tipo no <main>) partindo de zero na hora do dado, a tabela e o dólar do dia com as manchetes.
   Dados: data/revisao-<tipo>.json (scripts/revisao_dado.py, com a conta de coletor/reacao.py), data/proximos-dados.json e data/calendario.json.
   Descreve o que o mercado fez: nada aqui afirma que o dado foi a causa. */
(function () {
    'use strict';
    const $ = id => document.getElementById(id), esc = LX.esc, TIPO = $('rv').dataset.tipo || 'payroll';
    // como o dado é chamado no texto
    const N = { payroll: { o: 'o payroll', nome: 'payroll', muitos: 'payrolls' }, 'cpi-eua': { o: 'o CPI', nome: 'CPI', muitos: 'divulgações do CPI' }, ipca: { o: 'o IPCA', nome: 'IPCA', muitos: 'divulgações do IPCA' }, fomc: { o: 'o Fed', nome: 'Fed', muitos: 'decisões do Fed' } }[TIPO];
    // os três grupos (as três cores): [na legenda, na frase com o nome do dado, na frase depois de "com ele", na nota da tabela]
    const G = TIPO === 'fomc' ? { acima: ['Subiu os juros', 'subindo os juros', 'subindo', 'subiu os juros'], abaixo: ['Cortou os juros', 'cortando os juros', 'cortando', 'cortou'], linha: ['Manteve os juros', 'mantendo os juros', 'mantendo', 'manteve'] }
        : { acima: ['Veio acima do esperado', 'acima do esperado', 'acima', 'veio acima do esperado'], abaixo: ['Veio abaixo do esperado', 'abaixo do esperado', 'abaixo', 'abaixo'], linha: ['Veio perto do esperado', 'perto do esperado', 'perto', 'perto do esperado'] };
    const ATIVO = { dolar: { nome: 'Dólar', frase: 'o dólar', k30: 'dolar30' }, ibov: { nome: 'Ibovespa', frase: 'o Ibovespa', k30: 'ibov30' } };
    const S = { V: [], ativo: 'dolar', dia: '', prox: null };
    const min = hm => { const [h, m] = String(hm).split(/[h:]/).map(Number); return h * 60 + (m || 0); };
    const hh = m => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`, dm = s => `${+s.slice(8, 10)}/${+s.slice(5, 7)}`;
    const cel = () => matchMedia('(max-width: 767px)').matches;
    const cls = v => v.grupo || (v.surpresa === 'acima' ? 'acima' : v.surpresa === 'abaixo' ? 'abaixo' : 'linha'), cor = v => v > 0 ? 'nt-pos' : v < 0 ? 'nt-neg' : 'nt-neu';
    const pc = v => v == null ? '<span class="nt-neu">—</span>' : `<span class="${cor(v)}">${LX.pct(v, 2, true)}</span>`;
    const caminho = P => P.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    const passoDe = (r, max) => [.05, .1, .2, .25, .5, 1, 2, 5].find(p => r / p <= max) || 10;
    const eixo = v => Math.abs(v) < 1e-9 ? '0%' : (v > 0 ? '+' : '−') + String(+Math.abs(v).toFixed(2)).replace('.', ',') + '%';

    /* ---- frase do resumo: só o que aconteceu, com a contagem à vista. Menos de PARADO (%) não é alta nem queda. */
    const PARADO = 0.05;
    function grupo(L, k) {
        const n = L.length, c = [['subiu', v => v[k] >= PARADO], ['caiu', v => v[k] <= -PARADO], ['ficou quase parado', v => Math.abs(v[k]) < PARADO]].map(([t, f]) => [t, L.filter(f).length]).filter(x => x[1]);
        if (c.length === 1) return `${c[0][0]} ${n === 1 ? 'na única vez' : `nas ${n} vezes`}`;
        const t = c.map(([t, q]) => `${t} em ${q}`); return `${t.slice(0, -1).join(', ')} e ${t[t.length - 1]}`;
    }
    function frase() {
        const A = ATIVO[S.ativo], L = S.V.filter(v => v[A.k30] != null);
        // um trecho por grupo (acima, abaixo, perto do esperado); o primeiro leva o sujeito e o nome do dado
        const p = ['acima', 'abaixo', 'linha'].map(c => [L.filter(v => cls(v) === c), G[c]]).filter(x => x[0].length)
            .map(([g, t], i) => i ? `com ele ${t[2]}, ${grupo(g, A.k30)}` : `${A.frase} ${grupo(g, A.k30)} com ${N.o} ${t[1]}`);
        const mx = L.reduce((a, v) => Math.abs(v[A.k30]) > Math.abs(a[A.k30]) ? v : a, L[0]);
        $('rv-frase').textContent = L.length ? `Em 30 minutos, ${p.join('; ')}. O maior movimento foi de ${LX.pct(mx[A.k30], 2, true)}, em ${dm(mx.data)}.` : '';
        const d = S.prox && new Date(S.prox - 108e5);
        $('rv-prox').innerHTML = `${d ? `Próximo ${N.nome}: <b>${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d.getUTCDay()]}, ${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}, às ${hh(d.getUTCHours() * 60 + d.getUTCMinutes())}</b> de Brasília. ` : ''}São só ${L.length} vezes: é histórico, não previsão.`;
    }

    /* ---- gráfico: todas as vezes partindo de zero */
    // etiquetas no fim das linhas: afasta as que se encostam, sem sair do gráfico
    function separa(L, dist, max) { L.sort((a, b) => a.y - b.y); for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + dist); if (L.length && L[L.length - 1].y > max) { L[L.length - 1].y = max; for (let i = L.length - 2; i >= 0; i--) L[i].y = Math.min(L[i].y, L[i + 1].y - dist); } return L; }
    function grafico() {
        const el = $('rv-graf'), A = ATIVO[S.ativo], W = el.clientWidth, H = cel() ? 320 : 400, L = 50, R = 46, T = 26, B = 28; if (!W) return;
        const V = S.V.filter(v => v[S.ativo].length > 1), X = m => L + (m + 30) / 150 * (W - L - R);
        const todos = V.flatMap(v => v[S.ativo].map(p => p[1])).concat(0), p = passoDe(Math.max(...todos) - Math.min(...todos), 6), lo = Math.floor(Math.min(...todos) / p + 1e-9) * p, hi = Math.ceil(Math.max(...todos) / p - 1e-9) * p, Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
        let o = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${A.nome} em ${V.length} ${N.muitos}, de 30 minutos antes a 2 horas depois do dado. Os números estão na tabela abaixo.">`;
        o += `<rect class="rv-faixa" x="${X(0)}" y="${T}" width="${X(30) - X(0)}" height="${H - T - B}"/><text class="forte" x="${X(0) + (W < 420 ? 0 : 2)}" y="${T - 9}">primeiros 30 min</text>`;
        for (let v = lo; v <= hi + 1e-9; v += p) o += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="nt-g${Math.abs(v) < 1e-9 ? ' nt-zero' : ''}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${eixo(v)}</text>`;
        o += `<line class="rv-hora" x1="${X(0)}" x2="${X(0)}" y1="${T}" y2="${H - B}"/>`;
        [[-30, W < 420 ? '−30' : '−30 min'], [0, 'dado'], [30, '30 min'], [60, '1 h'], [90, '1h30'], [120, '2 h']].forEach(([m, t]) => { o += `<text x="${X(m)}" y="${H - B + 18}" text-anchor="middle"${m ? '' : ' class="forte"'}>${t}</text>`; });
        const pts = v => v[S.ativo].map(q => [X(q[0]), Y(q[1])]);
        V.forEach(v => { const P = pts(v), abre = v[S.ativo][0][0] > 0; o += `<g class="${cls(v)}">${abre ? `<path class="rv-ln fechada" d="${caminho([[X(0), Y(0)], P[0]])}"/><circle class="rv-pt" cx="${P[0][0]}" cy="${P[0][1]}" r="3.5"/>` : ''}<path class="rv-ln${V.find(x => cls(x) === cls(v)) === v ? ' nova' : ''}" d="${caminho(P)}"/><circle class="rv-pt" cx="${P[P.length - 1][0]}" cy="${P[P.length - 1][1]}" r="4"/></g>`; });
        // etiqueta da data no fim de cada linha; a que acaba antes das 2 h (dado das 16h) fica ao lado do próprio fim
        const curta = v => v[S.ativo][v[S.ativo].length - 1][0] < 110;
        separa(V.filter(v => !curta(v)).map(v => { const P = pts(v); return { y: P[P.length - 1][1] + 4, t: dm(v.data) }; }), 15, H - B).forEach(q => { o += `<text class="forte" x="${W - R + 9}" y="${q.y}">${q.t}</text>`; });
        V.filter(curta).forEach(v => { const P = pts(v), f = P[P.length - 1]; o += `<text class="forte" x="${f[0] + 9}" y="${f[1] + 4}">${dm(v.data)}</text>`; });
        el.innerHTML = o + '</svg><i class="rv-mira" hidden></i><div class="rv-dica" hidden></div>';
        const mira = el.querySelector('.rv-mira'), dica = el.querySelector('.rv-dica'), sai = () => { mira.hidden = dica.hidden = true; }; mira.style.top = T + 'px'; mira.style.height = H - T - B + 'px';
        el.onpointermove = el.onpointerdown = ev => {
            const x = ev.clientX - el.getBoundingClientRect().left; if (x < L - 8 || x > W - R + 8) return sai();
            const m = Math.max(-30, Math.min(120, Math.round(((x - L) / (W - L - R) * 150 - 30) / 5) * 5));
            const li = V.map(v => [v, v[S.ativo].find(q => q[0] === m)]).filter(q => q[1]).sort((a, b) => b[1][1] - a[1][1]);
            if (!li.length) return sai();
            dica.innerHTML = `<b>${m === 0 ? 'Na hora do dado' : `${Math.abs(m)} min ${m < 0 ? 'antes' : 'depois'}`}</b>${li.map(([v, q]) => `<span><i class="${cls(v)}"></i>${dm(v.data)} ${LX.pct(q[1], 2, true)}</span>`).join('')}`;
            mira.hidden = dica.hidden = false; mira.style.left = X(m) + 'px'; dica.style.top = T + 6 + 'px'; dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(m) + (X(m) > W / 2 ? -dica.offsetWidth - 10 : 10))) + 'px';
        };
        el.onpointerleave = sai;
        const tem = s => V.some(v => cls(v) === s);
        $('rv-leg').innerHTML = ['acima', 'abaixo', 'linha'].filter(tem).map(c => [c, G[c][0]]).map(([c, t]) => `<span><i class="${c}"></i>${t}</span>`).join('');
        const sem = S.V.filter(v => v.dolar_sem_linha).map(v => dm(v.data)).sort((a, b) => a.split('/')[1] - b.split('/')[1]);
        const cedo = V.filter(v => v[S.ativo][v[S.ativo].length - 1][0] < 110).map(v => dm(v.data)).sort((a, b) => a.split('/')[1] - b.split('/')[1]);
        const fech = V.filter(v => v[S.ativo][0][0] > 0).map(v => dm(v.data)).sort((a, b) => a.split('/')[1] - b.split('/')[1]);
        $('rv-nota').textContent = 'Zero é o último preço antes do dado. A linha mais grossa é a vez mais recente de cada cor.' + (fech.length ? ` Em ${fech.join(' e ')}, ${N.o} saiu antes de a Bolsa abrir: a linha parte do fechamento anterior e fica tracejada até a abertura.` : '')
            + (cedo.length ? ` Em ${cedo.join(' e ')} ${N.o} saiu às 16h: a linha vai até o fechamento do dia.` : '')
            + (S.ativo === 'dolar' && sem.length ? ` Em ${sem.join(' e ')} o site ainda não guardava o dólar de antes das 9h: não há linha, e os 30 minutos da tabela são os medidos no dia.` : '');
    }

    // "−0,1% (núcleo +0,2%)": o detalhe entre parênteses vai para uma segunda linha, menor
    const numero = s => { const m = /^(.*?)\s*\((.+)\)$/.exec(s || ''); return m ? `${esc(m[1])}<small>${esc(m[2])}</small>` : esc(s || '—'); };
    function tabela() {
        const abre = S.V.some(v => v.ibov_abertura);
        $('rv-linhas').innerHTML = S.V.map(v => `<tr><th scope="row">${dm(v.data)}</th><td><span class="s"><i class="${cls(v)}" aria-hidden="true">${{ acima: '▲', abaixo: '▼', linha: '●' }[cls(v)]}</i><span>${numero(v.saiu)}</span></span></td><td><span class="s"><span>${numero(v.esperado)}</span></span></td><td class="v">${pc(v.dolar5)}</td><td class="v">${pc(v.dolar30)}</td><td class="v">${pc(v.ibov30)}${v.ibov_abertura ? '<sup>*</sup>' : ''}</td></tr>`).join('');
        $('rv-t-nota').textContent = `▲ ${G.acima[3]}, ▼ ${G.abaixo[3]}${S.V.some(v => cls(v) === 'linha') ? `, ● ${G.linha[3]}` : ''}. "Quase parado" é menos de 0,05%. ${abre ? '* A Bolsa estava fechada na hora do dado: vale a abertura contra o último preço do pregão anterior. ' : ''}A tabela começa em setembro de 2026, quando o site passou a guardar os preços de 5 em 5 minutos.`;
    }

    /* ---- o dia por dentro */
    function niveis(xs, larg) { const fim = []; return xs.map(x => { let n = 0; while (fim[n] != null && x - fim[n] < larg) n++; fim[n] = x; return n; }); }
    const doDia = () => S.V.find(v => v.data === S.dia);
    const noGrafico = v => { const P = v.dia.pontos, a = min(P[0][0]) - 5, b = min(P[P.length - 1][0]); return v.manchetes.filter(x => LX.noticiaNaHome(x) && min(x.hora) >= a && min(x.hora) <= b); };
    function dia() {
        const v = doDia(), el = $('rv-d-graf'), W = el.clientWidth; if (!v || !W) return;
        const P = v.dia.pontos.map(p => [min(p[0]), p[1]]), M = noGrafico(v), x0 = P[0][0], x1 = P[P.length - 1][0], t0 = min(v.hora), L = 46, R = 12, X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
        const em = t => { const i = P.findIndex(p => p[0] >= t); if (i <= 0) return P[i < 0 ? P.length - 1 : 0][1]; const [a, b] = [P[i - 1], P[i]]; return a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]); };
        const xs = M.map(m => X(Math.max(x0, min(m.hora)))), nv = niveis(xs, 26), topo = 26 + 28 * (M.length ? Math.max(...nv) + 1 : 0), pe = 26, H = (cel() ? 250 : 340) + topo;
        const vs = P.map(p => p[1]), a = Math.min(...vs), b = Math.max(...vs), passo = [.005, .01, .02, .05, .1].find(q => (b - a) / q <= 6) || .2, lo = Math.floor(a / passo) * passo, hi = Math.ceil(b / passo) * passo, Y = q => topo + (hi - q) / (hi - lo) * (H - topo - pe), casas = passo < .01 ? 3 : 2;
        const ult = P[P.length - 1][1], vd = v.dia.anterior ? (ult / v.dia.anterior - 1) * 100 : null;
        $('rv-d-nome').innerHTML = `<b>Dólar em ${dm(v.data)}</b> <span>R$ ${LX.num(ult, 4)}</span> ${pc(vd)}`;
        let o = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Dólar à vista em ${dm(v.data)}, das 9h às 17h, com ${M.length} manchetes marcadas">`;
        for (let q = lo; q <= hi + 1e-9; q += passo) o += `<line x1="${L}" x2="${W - R}" y1="${Y(q)}" y2="${Y(q)}" class="nt-g"/><text x="${L - 7}" y="${Y(q) + 4}" text-anchor="end">${LX.num(q, casas)}</text>`;
        for (let t = Math.ceil(x0 / 60) * 60; t <= x1; t += W < 520 ? 120 : 60) o += `<text x="${Math.min(W - R - 8, X(t))}" y="${H - 6}" text-anchor="middle">${t / 60}h</text>`;
        const fx = Math.min(X(t0 + 30), W - R); o += `<rect class="rv-faixa" x="${X(t0)}" y="${topo}" width="${fx - X(t0)}" height="${H - topo - pe}"/>`;
        M.forEach((m, i) => { o += `<line class="nt-haste" data-k="${i}" x1="${xs[i]}" x2="${xs[i]}" y1="${24 + nv[i] * 28}" y2="${Y(em(min(m.hora)))}"/>`; });
        o += `<line class="rv-hora" x1="${X(t0)}" x2="${X(t0)}" y1="${topo - 16}" y2="${H - pe}"/><text class="forte" x="${X(t0) + 6}" y="${topo - 6}">${N.nome}, ${hh(t0)}</text>`;
        o += `<path class="nt-linha" d="${caminho(P.map(p => [X(p[0]), Y(p[1])]))}"/>${M.map((m, i) => `<circle class="nt-ponto" data-k="${i}" cx="${xs[i]}" cy="${Y(em(min(m.hora)))}" r="4.5"/>`).join('')}<circle class="nt-ult" cx="${X(x1)}" cy="${Y(ult)}" r="4.5"/></svg>`;
        el.innerHTML = o + M.map((m, i) => `<button type="button" class="nt-pino" data-k="${i}" style="left:${xs[i] - 12}px;top:${nv[i] * 28}px" aria-label="${i + 1}. ${esc(`${hh(min(m.hora))}, ${m.fonte}: ${m.titulo}`)}">${i + 1}</button>`).join('') + '<div class="nt-dica" hidden></div>';
        const dica = el.querySelector('.nt-dica');
        el.onpointermove = ev => {
            if (ev.target.closest('.nt-pino')) { dica.hidden = true; return; }
            const t = x0 + (ev.clientX - el.getBoundingClientRect().left - L) / (W - L - R) * (x1 - x0); if (t < x0 || t > x1) { dica.hidden = true; return; }
            const q = P.reduce((m, p) => Math.abs(p[0] - t) < Math.abs(m[0] - t) ? p : m, P[0]);
            dica.innerHTML = `<b>${hh(q[0])}</b> R$ ${LX.num(q[1], 4)}`; dica.hidden = false; dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(q[0]) - dica.offsetWidth / 2)) + 'px'; dica.style.top = Y(q[1]) - 40 + 'px';
        };
        el.onpointerleave = () => { dica.hidden = true; };
    }
    function manchetes() {
        const v = doDia(), M = noGrafico(v);
        $('rv-manch').innerHTML = M.length ? `<h3>Manchetes sobre ${N.o}</h3><ol class="nt-itens">${M.map((m, i) => `<li data-k="${i}"><span class="nt-n" aria-hidden="true">${i + 1}</span><a href="${esc(m.url)}" target="_blank" rel="noopener nofollow"><strong>${esc(m.titulo)}</strong><span>${hh(min(m.hora))} · ${esc(m.fonte)} <i class="ph ph-arrow-square-out" aria-hidden="true"></i></span></a></li>`).join('')}</ol><a class="nt-lk" href="hoje.html?dia=${v.data}">Todas as manchetes de ${dm(v.data)}</a>`
            : `<h3>Manchetes sobre ${N.o}</h3><p class="nt-vazio">${v.tem_manchetes ? `Nenhuma manchete sobre ${N.o} foi guardada neste dia.` : 'O site começou a guardar as manchetes em 4/11/2026. Deste dia só temos os preços.'}</p>`;
        $('rv-dias').innerHTML = S.V.map(x => `<button type="button" class="nt-chip" data-dia="${x.data}" aria-pressed="${x.data === S.dia}">${dm(x.data)}</button>`).join('');
    }
    const acende = k => document.querySelectorAll('#dia [data-k]').forEach(e => e.classList.toggle('on', k != null && e.dataset.k === k));

    function ligar() {
        $('rv-ativo').addEventListener('click', ev => { const b = ev.target.closest('[data-ativo]'); if (!b) return; S.ativo = b.dataset.ativo; $('rv-ativo').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); frase(); grafico(); LX.track('revisao_ativo', { ativo: S.ativo }); });
        $('rv-dias').addEventListener('click', ev => { const b = ev.target.closest('[data-dia]'); if (!b) return; S.dia = b.dataset.dia; manchetes(); dia(); $('rv-dias').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); LX.track('revisao_dia', { dia: S.dia }); });
        const alvo = ev => { const e = ev.target.closest('[data-k]'); acende(e ? e.dataset.k : null); };
        ['pointerover', 'focusin'].forEach(n => $('dia').addEventListener(n, alvo)); $('dia').addEventListener('pointerleave', () => acende(null));
        $('rv-d-graf').addEventListener('click', ev => { const b = ev.target.closest('.nt-pino'), a = b && $('rv-manch').querySelector(`li[data-k="${b.dataset.k}"] a`); if (a) { a.focus({ preventScroll: true }); a.scrollIntoView({ block: 'nearest' }); acende(b.dataset.k); } });
        let larg = 0; new ResizeObserver(() => { const w = $('rv-graf').clientWidth; if (w && w !== larg) { larg = w; grafico(); dia(); } }).observe($('rv-graf'));
    }

    Promise.all([LX.dados('revisao-' + TIPO), LX.dados('proximos-dados'), LX.dados('calendario')]).then(([r, d, c]) => {
        S.V = (r && r.vezes) || [];
        if (!S.V.length) { $('rv-graf').innerHTML = '<p class="nt-vazio">Os preços guardados não chegaram agora. Tente de novo em instantes.</p>'; document.querySelectorAll('.rv-bloco:not(.nt-aviso)').forEach(e => { e.hidden = true; }); $('rv').removeAttribute('data-espera'); return; }
        const futuras = ((d && d.datas && d.datas[TIPO]) || []).map(x => Date.parse(x)).concat(((c && c.eventos) || []).filter(e => e.tipo === TIPO && /^\d{1,2}h/.test(e.hora || '')).map(LX.eventoQuando));
        S.prox = futuras.filter(t => t > Date.now()).sort((a, b) => a - b)[0] || null;
        const q = new URLSearchParams(location.search).get('dia'); S.dia = S.V.some(v => v.data === q) ? q : S.V[0].data;
        frase(); tabela(); manchetes(); ligar(); $('rv').removeAttribute('data-espera');
    });
})();

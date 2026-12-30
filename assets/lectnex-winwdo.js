/* WIN & WDO (futuros.html), 30/12/2026: Mundo agora, Dias parecidos e Quando sai o dado.
   Dados: mundo.json (branch ao-vivo, reserva em data/) e data/mundo-ano.json, de coletor/mundo.py · data/pregoes.json, de coletor/pregoes.py ·
   noticias-agora.json (série do Ibovespa de hoje) · data/reacoes.json · data/proximos-dados.json e data/calendario.json. */
(function () {
    const $ = id => document.getElementById(id), esc = LX.esc, AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/';
    const pc = (v, d = 2) => LX.pct(v, d, true), cor = v => v > 0 ? 'up' : v < 0 ? 'dn' : 'ze', pad = n => String(n).padStart(2, '0');
    const brt = t => new Date(t * 1000 - 108e5), iso = t => brt(t).toISOString().slice(0, 10), minDia = t => { const d = brt(t); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
    const hh = m => `${Math.floor(m / 60) % 24}h${m % 60 ? pad(m % 60) : ''}`, dm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`, dsem = s => `${LX.weekday(LX.parseISO(s))} ${dm(s)}`;
    const meioDia = s => Date.parse(s + 'T12:00:00-03:00') / 1000;
    const agoraS = () => Date.now() / 1000, cel = matchMedia('(max-width: 767px)');
    const baixar = nome => fetch(`${AOVIVO}${nome}.json?t=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const aoVivo = nome => baixar(nome).then(v => v || LX.dados(nome, true));
    const caminho = P => P.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    const marca = (box, attr, v) => box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === v)));
    // linhas de grade "redondas" entre a e b
    function grade(a, b, max) { const r = b - a, p = [.1, .25, .5, 1, 2, 5, 10, 20, 25, 50].find(x => r / x <= max) || 100, g = []; for (let v = Math.ceil(a / p) * p; v <= b + 1e-9; v += p) g.push(+v.toFixed(4)); return g; }
    const eixoY = v => (v > 0 ? '+' : v < 0 ? '−' : '') + String(+Math.abs(v).toFixed(2)).replace('.', ',') + '%';
    // etiquetas no fim das linhas: empurra para baixo as que se encostam e puxa tudo para cima se passar do fim
    function separa(L, dist, max) { L.sort((a, b) => a.y - b.y); for (let i = 1; i < L.length; i++) L[i].y = Math.max(L[i].y, L[i - 1].y + dist); const s = L.length ? L[L.length - 1].y - max : 0; if (s > 0) { L[L.length - 1].y = max; for (let i = L.length - 2; i >= 0; i--) L[i].y = Math.min(L[i].y, L[i + 1].y - dist); } return L; }
    // mira que segue o mouse ou o dedo: em(x) devolve { x, html } do ponto mais próximo
    function mira(box, y0, y1, em) {
        const l = document.createElement('i'), t = document.createElement('div'); l.className = 'ww-mira'; t.className = 'ww-dica'; l.hidden = t.hidden = true; l.style.top = y0 + 'px'; l.style.height = (y1 - y0) + 'px'; box.append(l, t);
        const sai = () => { l.hidden = t.hidden = true; };
        box.onpointermove = box.onpointerdown = ev => { const r = box.getBoundingClientRect(), q = em(ev.clientX - r.left); if (!q) return sai(); l.hidden = t.hidden = false; l.style.left = q.x + 'px'; t.innerHTML = q.html; t.style.left = Math.max(0, Math.min(r.width - t.offsetWidth, q.x + (q.x > r.width / 2 ? -t.offsetWidth - 10 : 10))) + 'px'; t.style.top = y0 + 4 + 'px'; };
        box.onpointerleave = sai;
    }
    const perto = (L, x) => L.reduce((a, p) => Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a, L[0]);

    /* ============================================================ MUNDO AGORA */
    const BOLSAS = [['toquio', 'Tóquio', 'Nikkei 225'], ['xangai', 'Xangai', 'SSE Composto'], ['euronext', 'Euronext', 'Euronext 100'], ['ibov', 'Ibovespa', 'B3'], ['nyse', 'Nova York', 'NYSE Composto'], ['nasdaq', 'Nasdaq', 'Nasdaq Composto']];
    const NOME = Object.fromEntries(BOLSAS.map(b => [b[0], b[1]])), PER = { hoje: 'em um mês', '5d': 'em 5 dias', '1m': 'em um mês', '1a': 'em um ano' };
    let MU = null, ANO = null, per = 'hoje', par = 'nasdaq';
    // A linha do tempo vai das 20h às 20h de Brasília: Tóquio abre às 21h e Nova York fecha às 18h, então cada sessão cabe inteira.
    const eixo = m => (m + 240) % 1440;
    function estado(s) {
        const t = agoraS(), ult = s.abre + s.pontos[s.pontos.length - 1][0] * 60, fim = hh(minDia(s.fecha));
        if (t >= s.abre && t < s.fecha) return { on: true, txt: t - ult > 45 * 60 && !almoco(s, t) ? `última leitura às ${hh(minDia(ult))}` : `aberta até ${fim}` };
        if (s.fecha - ult > 45 * 60) return { txt: `parcial, lida às ${hh(minDia(ult))}` };
        return { txt: t - s.fecha < 20 * 3600 ? `fechou ${fim}` : `fechou ${dsem(iso(s.fecha))}` };
    }
    const almoco = (s, t) => (s === MU.toquio || s === MU.xangai) && (t - s.abre) / 60 > 100 && (t - s.abre) / 60 < 235;
    const varDe = s => (s.preco / s.anterior - 1) * 100;
    // trechos sem barras (almoço em Tóquio e Xangai; a última hora do Ibovespa, que o Yahoo não entrega) saem tracejados
    function trechos(P, salto) { const cheio = [], falta = []; let at = [P[0]]; for (let i = 1; i < P.length; i++) { if (P[i][2] - P[i - 1][2] > salto) { cheio.push(at); falta.push([P[i - 1], P[i]]); at = []; } at.push(P[i]); } cheio.push(at); return { cheio, falta }; }
    // fechamentos do período + a sessão de hoje; devolve [segundos ou data, % desde o início do período]
    function periodo(id, p) {
        const a = ANO && ANO[id], s = MU && MU[id]; if (!a || !a.dias || a.dias.length < 6) return null;
        let L = a.dias.map(d => [meioDia(d[0]), d[1], d[0]]);
        if (s && s.dia > L[L.length - 1][2]) L.push([meioDia(s.dia), s.preco, s.dia]);
        if (p === '5d') L = L.slice(-6);
        else if (p !== '1a') { const c = L[L.length - 1][0] - 31 * 86400; let i = L.findIndex(d => d[0] >= c); L = L.slice(Math.max(0, i)); }
        const b = L[0][1]; return L.map(d => [d[0], (d[1] / b - 1) * 100, d[2]]);
    }
    // 5 dias em barras de 1 hora. O eixo anda por pregão, não por relógio: feriado e madrugada não viram um traço reto no meio.
    // Devolve [posição de 0 a 5, %, data]; base: o fechamento anterior ao primeiro dos 5 pregões de cada bolsa.
    function cinco(id) {
        const a = ANO && ANO[id], s = MU && MU[id]; if (!a || !a.horas || !a.horas.length || !a.dias) return null;
        let L = a.horas.slice(); if (s) { const c = s.abre - 60; L = L.filter(h => h[0] < c).concat(s.pontos.filter((p, i) => i % 6 === 0 || i === s.pontos.length - 1).map(p => [s.abre + p[0] * 60, p[1]])); }
        const dia = t => iso(t + 3 * 3600), dias = [...new Set(L.map(h => dia(h[0])))].slice(-5); L = L.filter(h => dia(h[0]) >= dias[0]);   // +3 h: Tóquio e Xangai começam na noite de Brasília
        const antes = a.dias.filter(d => d[0] < dias[0]).pop(), b = antes ? antes[1] : a.horas_anterior || L[0][1], dura = s ? s.fecha - s.abre : 6.5 * 3600, ini = {}; L.forEach(h => { const d = dia(h[0]); if (!(d in ini)) ini[d] = h[0]; });
        return L.map(h => { const d = dia(h[0]); return [dias.indexOf(d) + 5 - dias.length + Math.min(.98, (h[0] - ini[d]) / dura), (h[1] / b - 1) * 100, d]; });
    }
    const serieDe = (id, p) => p === '5d' ? cinco(id) : periodo(id, p);

    function mundo() {
        const box = $('ww-m-g'), hoje = per === 'hoje';
        if (!MU) { box.innerHTML = BOLSAS.map(b => `<div class="ww-b"><span class="ww-b-n"><strong>${b[1]}</strong><span>${b[2]}</span></span></div>`).join(''); return; }
        box.innerHTML = `<div class="ww-horas" aria-hidden="true"><span></span></div>` + BOLSAS.map(([id, n, ix]) => `<button type="button" class="ww-b${id === 'ibov' ? ' ib' : ''}" data-b="${id}"${id === 'ibov' ? ' disabled' : ` aria-pressed="${id === par}"`}><span class="ww-b-n"><strong>${n}</strong><span>${ix}</span></span><span class="ww-b-g"></span><span class="ww-b-v"></span></button>`).join('');
        const W = box.querySelector('.ww-b-g').clientWidth || 300, H = cel.matches ? 50 : 66, X = m => m / 1440 * W, agoraM = eixo(minDia(agoraS()));
        const S = {}; BOLSAS.forEach(([id]) => { const s = MU[id]; S[id] = hoje ? s && s.pontos.map(p => [p[0], (p[1] / s.anterior - 1) * 100]) : serieDe(id, per); });
        const todos = Object.values(S).filter(Boolean).flatMap(L => L.map(p => p[1])).concat(0), mn = Math.min(...todos), mx = Math.max(...todos), f = (mx - mn) || 1, Y = v => 7 + (mx - v) / f * (H - 14);
        const ts = hoje ? [] : per === '5d' ? [0, 5] : Object.values(S).filter(Boolean).flatMap(L => [L[0][0], L[L.length - 1][0]]), t0 = Math.min(...ts), t1 = Math.max(...ts);
        BOLSAS.forEach(([id, n, ix]) => {
            const b = box.querySelector(`[data-b="${id}"]`), s = MU[id], L = S[id], g = b.querySelector('.ww-b-g'), v = b.querySelector('.ww-b-v');
            if (!s || !L) { v.innerHTML = '<span>sem dado agora</span>'; g.innerHTML = `<svg width="${W}" height="${H}"></svg>`; return; }
            const e = estado(s), vv = hoje ? varDe(s) : L[L.length - 1][1], c = cor(vv);
            let svg = '';
            if (hoje) {
                const a = X(eixo(minDia(s.abre))), z = a + (s.fecha - s.abre) / 86400 * W, P = L.map(p => [a + p[0] / 1440 * W, Y(p[1]), p[0]]), u = P[P.length - 1], tr = trechos(P, 16);
                svg = `<rect x="${a.toFixed(1)}" y="1" width="${(z - a).toFixed(1)}" height="${H - 2}" rx="8" class="ww-cx${e.on ? ' on' : ''}"/><line x1="${a + 4}" x2="${z - 4}" y1="${Y(0)}" y2="${Y(0)}" class="ww-zero"/>
                    <path d="${caminho(P)}L${u[0].toFixed(1)} ${Y(0)}L${P[0][0].toFixed(1)} ${Y(0)}Z" class="ww-ar ${c}"/>${tr.falta.map(q => `<path d="${caminho(q)}" class="ww-ln falta ${c}"/>`).join('')}${tr.cheio.map(q => `<path d="${caminho(q)}" class="ww-ln ${c}"/>`).join('')}
                    <line x1="${X(agoraM)}" x2="${X(agoraM)}" y1="0" y2="${H}" class="ww-ag"/>${e.on ? `<circle cx="${u[0]}" cy="${u[1]}" r="6" class="ww-pt halo ${c}"/><circle cx="${u[0]}" cy="${u[1]}" r="3.2" class="ww-pt ${c}"/>` : ''}`;
            } else {
                const P = L.map(p => [3 + (p[0] - t0) / ((t1 - t0) || 1) * (W - 8), Y(p[1])]), u = P[P.length - 1];
                svg = `<line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" class="ww-zero"/><path d="${caminho(P)}" class="ww-ln ${c}"/><circle cx="${u[0]}" cy="${u[1]}" r="3.2" class="ww-pt ${c}"/>`;
            }
            g.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${svg}</svg>`;
            b.querySelector('.ww-b-n > span').textContent = cel.matches ? (hoje ? e.txt : ix) : `${ix} · ${LX.num(s.preco, 0)}`;
            v.innerHTML = `<b class="${c}">${pc(vv)}</b><span>${hoje ? e.txt : PER[per]}</span>`;
        });
        const hs = box.querySelector('.ww-horas span');
        if (hoje) hs.innerHTML = [0, 4, 8, 12, 16, 20].map(k => { const x = X(k * 60), pin = X(agoraM); return Math.abs(x - pin) < 46 ? '' : `<i style="left:${x}px"${k ? '' : ' class="i"'}>${(20 + k) % 24}h</i>`; }).join('') + `<b style="left:${Math.max(32, Math.min(W - 32, X(agoraM)))}px">agora ${hh(minDia(agoraS()))}</b>`;
        else if (per === '5d') hs.innerHTML = `<i class="i" style="left:3px">há 5 pregões</i><i class="f" style="left:${W - 5}px">último pregão</i>`;
        else hs.innerHTML = [t0, (t0 + t1) / 2, t1].map((t, i) => `<i style="left:${3 + (t - t0) / ((t1 - t0) || 1) * (W - 8)}px" class="${['i', '', 'f'][i]}">${per === '1a' ? iso(t).slice(5, 7) + '/' + iso(t).slice(2, 4) : dm(iso(t))}</i>`).join('');
        const on = BOLSAS.filter(([id]) => MU[id] && estado(MU[id]).on).length;
        $('ww-abertas').innerHTML = `<i class="${on ? 'on' : ''}" aria-hidden="true"></i><strong>${on === 0 ? 'Todas fechadas' : on === 1 ? '1 aberta' : on + ' abertas'}</strong><span>${LX.weekday(LX.todayBRT())} ${LX.brShort(LX.todayBRT())}, ${hh(minDia(agoraS()))} em Brasília</span>`;
        box.querySelectorAll('button[data-b]').forEach(b => b.onclick = () => { par = b.dataset.b; box.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.b === par))); comparar(); LX.track('mundo_comparar', { bolsa: par }); });
        comparar();
    }
    function comparar() {
        const box = $('ww-comp-g'), p = per === 'hoje' ? '1m' : per, A = serieDe(par, p), B = serieDe('ibov', p);
        $('ww-comp-t').textContent = `${NOME[par]} e Ibovespa ${PER[p]}`;
        box.onpointermove = box.onpointerdown = box.onpointerleave = null;
        if (!A || !B) { box.innerHTML = '<p class="ww-vazio">O histórico das bolsas não chegou agora.</p>'; return; }
        const W = box.clientWidth || 320, H = cel.matches ? 170 : 210, L = 48, R = cel.matches ? 82 : 96, vs = A.concat(B).map(q => q[1]), a = Math.min(0, ...vs), b = Math.max(0, ...vs), m = (b - a) * .06 || 1, lo = a - m, hi = b + m;
        const cd = p === '5d', t0 = cd ? 0 : Math.min(A[0][0], B[0][0]), t1 = cd ? 5 : Math.max(A[A.length - 1][0], B[B.length - 1][0]), X = t => L + (t - t0) / (t1 - t0) * (W - L - R), Y = v => 8 + (hi - v) / (hi - lo) * (H - 34);
        const PA = A.map(q => [X(q[0]), Y(q[1])]), PB = B.map(q => [X(q[0]), Y(q[1])]), g = grade(lo, hi, cel.matches ? 5 : 7), nt = cel.matches ? 3 : 5;
        const fim = separa([{ y: PA[PA.length - 1][1], n: NOME[par], v: A[A.length - 1][1], c: 'o' }, { y: PB[PB.length - 1][1], n: 'Ibovespa', v: B[B.length - 1][1], c: 'i' }], 36, H - 44);
        const rot = t => p === '1a' ? iso(t).slice(5, 7) + '/' + iso(t).slice(2, 4) : dm(iso(t));
        box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(NOME[par])} ${pc(A[A.length - 1][1], 1)} e Ibovespa ${pc(B[B.length - 1][1], 1)} ${PER[p]}">${g.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="ww-gr${v ? '' : ' z'}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" class="ww-tx">${eixoY(v)}</text>`).join('')}
            ${cd ? `<text x="${L}" y="${H - 6}" class="ww-tx">há 5 pregões</text><text x="${W - R}" y="${H - 6}" text-anchor="end" class="ww-tx">último pregão</text>` : Array.from({ length: nt }, (_, i) => { const t = t0 + (t1 - t0) * i / (nt - 1); return `<text x="${X(t)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === nt - 1 ? 'end' : 'middle'}" class="ww-tx">${rot(t)}</text>`; }).join('')}
            <path d="${caminho(PA)}" class="ww-ln outra"/><path d="${caminho(PB)}" class="ww-ln ibv"/>${[[PA, 'outra'], [PB, 'ibv']].map(([P, c]) => `<circle cx="${P[P.length - 1][0]}" cy="${P[P.length - 1][1]}" r="4" class="ww-pt ${c}"/>`).join('')}
            ${fim.map(q => `<text x="${W - R + 10}" y="${q.y - 2}" class="ww-tx">${esc(q.n)}</text><text x="${W - R + 10}" y="${q.y + 15}" class="ww-tv">${pc(q.v, 1)}</text>`).join('')}</svg>`;
        const JA = A.map(q => ({ x: X(q[0]), q })), JB = B.map(q => ({ x: X(q[0]), q }));
        mira(box, 8, H - 26, x => { if (x < L - 6 || x > W - R + 6) return null; const i = perto(JB, x), o = perto(JA, i.x), q = cd && o.q[2] !== i.q[2]; return { x: i.x, html: `<b>${q ? 'Cada uma no seu pregão' : dm(i.q[2])}</b><span class="o">${esc(NOME[par])} ${q ? dm(o.q[2]) + ' ' : ''}${pc(o.q[1], 1)}</span><span class="i">Ibovespa ${q ? dm(i.q[2]) + ' ' : ''}${pc(i.q[1], 1)}</span>` }; });
    }
    $('ww-m-per').onclick = e => { const b = e.target.closest('button'); if (!b) return; per = b.dataset.p; marca($('ww-m-per'), 'p', per); mundo(); LX.track('mundo_periodo', { periodo: per }); };
    function lerMundo(d) {
        if (!d || !d.bolsas) return; const M = {};
        BOLSAS.forEach(([id]) => { const s = d.bolsas[id]; if (s && Array.isArray(s.pontos) && s.pontos.length && s.anterior && s.preco) M[id] = s; });
        if (!Object.keys(M).length) return; MU = M;
        const t = new Date(d.atualizado_em); $('ww-m-f').textContent = `Yahoo Finance, barras de 5 minutos, lidas às ${LX.hBRT(t).replace(' BRT', '')}${iso(t / 1000) === iso(agoraS()) ? '' : ' de ' + dm(iso(t / 1000))}. Pode haver atraso de até 20 minutos. Tracejado: trecho sem negociação ou sem cotação na fonte.`;
        mundo();
    }

    /* ============================================================ DIAS PARECIDOS */
    let PR = null, HOJE = null, corte = null, escolheu = false;
    const BAR = i => 600 + 5 * i, N = 84;
    // série do dia no formato do arquivo: centésimos de % sobre o fechamento anterior, 10h00 a 16h55
    function doDia(m) {
        const x = m && m.ibov; if (!x || !x.anterior || !Array.isArray(x.pontos) || !x.pontos.length) return null;
        const p = Array(N).fill(null); let ult = null;
        x.pontos.forEach(([h, v]) => { const i = (+h.slice(0, 2) * 60 + +h.slice(3) - 600) / 5, r = Math.round((v / x.anterior - 1) * 1e4); if (i >= 0 && i < N && Number.isInteger(i)) p[i] = r; ult = r; });
        const n = p.reduce((a, v, i) => v == null ? a : i, -1), acabou = n >= N - 1 && x.pontos[x.pontos.length - 1][0] >= '17:00';
        return { d: m.data, p, f: acabou ? ult : null, n };
    }
    // Parecido = menor distância média (quadrática) entre as duas linhas, das 10h até a hora do corte, em % sobre o fechamento anterior.
    function parecidos(ref, n) {
        return PR.filter(x => x.d < ref.d).map(x => { let s = 0, k = 0; for (let i = 0; i <= n; i++) if (ref.p[i] != null && x.p[i] != null) { s += (ref.p[i] - x.p[i]) ** 2; k++; } return { x, e: k > n * .9 ? Math.sqrt(s / k) : Infinity }; })
            .filter(q => q.e < Infinity).sort((a, b) => a.e - b.e).slice(0, 5).map(({ x }) => { let i = n; while (i > 0 && x.p[i] == null) i--; return { x, m: x.p[i] / 100, f: x.f / 100, sobe: x.f > x.p[i] }; }).sort((a, b) => b.f - a.f);
    }
    function dias() {
        const box = $('ww-d-g'); if (!PR) return;
        const hojeISO = LX.iso(LX.todayBRT()), vivo = HOJE && HOJE.d === hojeISO && HOJE.n >= 12 ? HOJE : null;   // 12 barras = 1 hora de pregão
        const ult = PR[PR.length - 1], ref = vivo || (HOJE && HOJE.f != null && HOJE.d > ult.d ? HOJE : Object.assign({ n: N - 1 }, ult)), aberto = !!vivo && vivo.f == null && vivo.n < N - 1;
        const ops = [11, 12, 13, 14, 15].map(h => [String((h * 60 - 600) / 5), h + 'h']).filter(o => +o[0] <= ref.n);
        if (aberto) ops.push(['agora', 'Agora']);
        if (!escolheu || !ops.some(o => o[0] === corte)) corte = aberto ? 'agora' : ref.n >= 36 ? '36' : ops[ops.length - 1][0];
        $('ww-d-corte').innerHTML = `<span>Comparar até</span>${ops.map(o => `<button type="button" data-c="${o[0]}" aria-pressed="${o[0] === corte}">${o[1]}</button>`).join('')}`;
        const n = corte === 'agora' ? ref.n : +corte, hc = hh(BAR(n)), S = parecidos(ref, n), sob = S.filter(s => s.sobe).length, cai = S.length - sob, quem = ref.d === hojeISO ? 'hoje' : dsem(ref.d);
        if (S.length < 5) { box.innerHTML = '<p class="ww-vazio">Ainda não há pregões suficientes para comparar.</p>'; return; }
        const cand = PR.filter(x => x.d < ref.d).length;
        $('ww-d-s').textContent = `O Ibovespa de ${quem}, das 10h às ${hc}, comparado com ${cand} pregões guardados no site`;
        const frase = sob === 5 ? `Os 5 dias mais parecidos subiram mais depois das ${hc}.` : sob === 0 ? `Os 5 dias mais parecidos perderam força depois das ${hc}.` : `Dos 5 dias mais parecidos, ${sob} ${sob === 1 ? 'subiu' : 'subiram'} mais e ${cai} ${cai === 1 ? 'perdeu' : 'perderam'} força depois das ${hc}.`;
        box.innerHTML = `<p class="ww-frase">${frase}</p><div class="ww-d-graf"></div><div class="ww-d-tab"><div class="ww-leg" aria-hidden="true"><span><i class="ibv"></i>${ref.d === hojeISO ? 'Hoje' : dm(ref.d)}</span><span><i class="up"></i>Subiu mais depois</span><span><i class="dn"></i>Perdeu força</span></div>
            <table><thead><tr><th scope="col">Pregão e assunto do dia</th><th scope="col">${hc}</th><th scope="col">Fim</th></tr></thead><tbody>${S.map(s => { const a = s.x.a ? esc(s.x.a) : 'Sem Leitura do Dia guardada'; return `<tr><td><strong>${dsem(s.x.d)}</strong>${s.x.l ? `<a href="leitura/${s.x.d}.html" title="${a}">${a}</a>` : `<span>${a}</span>`}</td><td>${pc(s.m)}</td><td><b>${pc(s.f)}</b> <i class="ph-bold ${s.sobe ? 'ph-trend-up up' : 'ph-trend-down dn'}" role="img" aria-label="${s.sobe ? 'subiu mais' : 'perdeu força'}"></i></td></tr>`; }).join('')}</tbody></table></div>`;
        const g = box.querySelector('.ww-d-graf'), W = g.clientWidth || 340, H = cel.matches ? 300 : 420, L = 46, R = cel.matches ? 96 : 112;
        const mostraRef = ref.f != null && n < N - 1, vs = S.flatMap(s => s.x.p.concat(s.x.f)).concat(ref.p.slice(0, mostraRef ? N : n + 1), mostraRef ? ref.f : 0).filter(v => v != null).map(v => v / 100);
        const a = Math.min(...vs), b = Math.max(...vs), m = (b - a) * .05 || .1, lo = a - m, hi = b + m, X = i => L + i / N * (W - L - R), Y = v => 8 + (hi - v / 100) / (hi - lo) * (H - 36);
        const pts = (p, i0, i1, f) => { const o = []; for (let i = i0; i <= i1; i++) if (p[i] != null) o.push([X(i), Y(p[i])]); if (f != null) o.push([X(N), Y(f)]); return o; };
        const PH = pts(ref.p, 0, n), u = PH[PH.length - 1], fim = S.map(s => ({ y: Y(s.x.f) + 4, d: dm(s.x.d), v: s.f })); if (mostraRef) fim.push({ y: Y(ref.f) + 4, d: dm(ref.d), v: ref.f / 100, c: 'ref' }); separa(fim, cel.matches ? 16 : 18, H - 30);
        const horas = [[0, '10h'], [24, '12h'], [48, '14h'], [72, '16h']].filter(o => Math.abs(X(o[0]) - X(n)) > 34);
        g.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(frase)}"><rect x="${X(0)}" y="8" width="${X(n) - X(0)}" height="${H - 36}" class="ww-ate"/>${grade(lo, hi, 6).map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v * 100)}" y2="${Y(v * 100)}" class="ww-gr${v ? '' : ' z'}"/><text x="${L - 7}" y="${Y(v * 100) + 4}" text-anchor="end" class="ww-tx">${eixoY(v)}</text>`).join('')}
            ${S.map(s => { const P0 = pts(s.x.p, 0, n), P1 = pts(s.x.p, n, N - 1, s.x.f), c = s.sobe ? 'up' : 'dn'; return `<path d="${caminho(P0)}" class="ww-ln antes"/><path d="${caminho(P1)}" class="ww-ln dep ${c}"/><circle cx="${X(N)}" cy="${Y(s.x.f)}" r="3.4" class="ww-pt ${c}"/>`; }).join('')}
            ${mostraRef ? `<path d="${caminho(pts(ref.p, n, N - 1, ref.f))}" class="ww-ln ibv resto"/><circle cx="${X(N)}" cy="${Y(ref.f)}" r="3.4" class="ww-pt ibv"/>` : ''}
            <line x1="${X(n)}" x2="${X(n)}" y1="8" y2="${H - 26}" class="ww-ag"/><path d="${caminho(PH)}" class="ww-ln ibv forte"/><circle cx="${u[0]}" cy="${u[1]}" r="8" class="ww-pt halo ibv"/><circle cx="${u[0]}" cy="${u[1]}" r="4.4" class="ww-pt ibv"/>
            ${horas.map(o => `<text x="${X(o[0])}" y="${H - 7}" text-anchor="${o[0] ? 'middle' : 'start'}" class="ww-tx">${o[1]}</text>`).join('')}<text x="${X(n)}" y="${H - 7}" text-anchor="middle" class="ww-tx ag">${hc}</text>${n > 76 ? '' : `<text x="${X(N)}" y="${H - 7}" text-anchor="middle" class="ww-tx">fim</text>`}
            ${fim.map(q => `<text x="${W - R + 10}" y="${q.y}" class="ww-tx${q.c ? ' ref' : ''}">${q.d} <tspan class="ww-tv">${pc(q.v)}</tspan></text>`).join('')}</svg>`;
        mira(g, 8, H - 28, x => { if (x < L - 6 || x > W - R + 6) return null; const i = Math.max(0, Math.min(N, Math.round((x - L) / (W - L - R) * N))), val = (p, f) => i === N ? f : p[i], li = (d, v, c) => v == null ? '' : `<span class="${c}">${d} ${pc(v / 100)}</span>`; return { x: X(i), html: `<b>${i === N ? 'Fechamento' : hh(BAR(i))}</b>${i <= n || mostraRef ? li(ref.d === hojeISO ? 'Hoje' : dm(ref.d), val(ref.p, ref.f), 'i') : ''}${S.map(s => li(dm(s.x.d), val(s.x.p, s.x.f), i <= n ? 'c' : s.sobe ? 'up' : 'dn')).join('')}` }; });
    }
    $('ww-d-corte').onclick = e => { const b = e.target.closest('button'); if (!b) return; corte = b.dataset.c; escolheu = true; dias(); const f = $('ww-d-corte').querySelector('[aria-pressed="true"]'); f && f.focus({ preventScroll: true }); LX.track('parecidos_corte', { ate: b.textContent }); };

    /* ============================================================ QUANDO SAI O DADO */
    const REV = { payroll: ['revisao-payroll.html', 'Ver os últimos payrolls minuto a minuto'], 'cpi-eua': ['revisao-cpi.html', 'Ver as últimas divulgações do CPI minuto a minuto'], ipca: ['revisao-ipca.html', 'Ver as últimas divulgações do IPCA minuto a minuto'], fomc: ['revisao-fed.html', 'Ver as últimas decisões do Fed minuto a minuto'] };   // dado com página de revisão
    const TIPOS = [['payroll', 'Emprego dos EUA', 'Emprego dos EUA (payroll)', 'O payroll'], ['cpi-eua', 'Inflação dos EUA', 'Inflação dos EUA (CPI)', 'A inflação dos EUA'], ['fomc', 'Juros nos EUA', 'Decisão de juros nos EUA (Fed)', 'A decisão do Fed'], ['copom', 'Copom', 'Decisão da Selic (Copom)', 'A decisão do Copom'], ['ipca', 'IPCA', 'Inflação do Brasil (IPCA)', 'O IPCA']];
    let VIVO = null, ultimoP = null, RE = null, DT = null, CAL = null, tipo = TIPOS.map(t => t[0]).find(t => t === new URLSearchParams(location.search).get('dado')) || null, qual = 'win';
    const media = (t, k) => { const v = RE[t].map(r => r[k]).filter(x => x != null).map(Math.abs); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
    function proximo(t) {
        const ag = Date.now(), a = ((DT && DT.datas && DT.datas[t]) || []).map(x => new Date(x).getTime());
        const c = ((CAL && CAL.eventos) || []).filter(e => e.tipo === t && /^\d{1,2}h/.test(e.hora || '')).map(LX.eventoQuando);
        return a.concat(c).filter(x => x > ag).sort((x, y) => x - y)[0] || null;
    }
    function conta() {
        const el = $('ww-q-conta'); if (!el) return; const p = proximo(tipo); if (!p) return;
        const m = Math.max(0, Math.floor((p - Date.now()) / 6e4)), q = [[Math.floor(m / 1440), 'dia'], [Math.floor(m / 60) % 24, 'hora'], [m % 60, 'minuto']];
        el.innerHTML = q.map(([v, n]) => `<span><b>${v}</b>${n}${v === 1 ? '' : 's'}</span>`).join('');
    }
    // o dado escolhido saiu hoje: o que o mercado fez nos 30 min seguintes (chega ~45 min depois do dado)
    function reagiu() {
        const el = $('ww-q-hoje'), r = VIVO && VIVO.data === LX.iso(LX.todayBRT()) && (VIVO.dados || []).find(x => x.tipo === tipo); if (!el) return;
        el.hidden = !r; el.innerHTML = r ? `Saiu hoje às ${esc(r.hora)}. ${LX.reacaoHTML(r)}` : '';
    }
    function chipsDado() {
        $('ww-q-tipos').innerHTML = TIPOS.map(t => [t, proximo(t[0])]).sort((a, b) => (a[1] || Infinity) - (b[1] || Infinity)).map(([t, p]) => { return `<button type="button" data-t="${t[0]}" aria-pressed="${t[0] === tipo}">${t[1]}${p ? ` <span>${dm(iso(p / 1000))}</span>` : ''}</button>`; }).join('');
    }
    function dado() {
        if (!RE) return; const box = $('ww-q-g');
        if (!tipo) tipo = TIPOS.map(t => [t[0], proximo(t[0]) || Infinity]).sort((a, b) => a[1] - b[1])[0][0];
        chipsDado();
        ultimoP = proximo(tipo); const T = TIPOS.find(t => t[0] === tipo), p = ultimoP, d = p && LX.parseISO(iso(p / 1000)), md = media(tipo, qual), onde = qual === 'win' ? 'Ibovespa' : 'dólar', L = RE[tipo].filter(r => r[qual] != null).slice(-25);
        const ib = MU && MU.ibov && MU.ibov.preco, us = (LX.data.fx.USDBRL && LX.data.fx.USDBRL.bid) || (LX.data.ptax && LX.data.ptax.sell);
        const eq = qual === 'win' ? ib && `Com o Ibovespa em ${LX.num(ib, 0)}, isso dá cerca de ${LX.num(Math.round(ib * md / 100 / 10) * 10, 0)} pontos.` : us && `Com o dólar a R$ ${LX.num(us, 2)}, isso dá cerca de ${LX.num(us * md, 1)} centavos.`;
        const ord = TIPOS.map(t => [t, media(t[0], 'win'), media(t[0], 'wdo')]).sort((a, b) => b[1] - a[1]), mx = Math.max(...ord.flatMap(o => [o[1], o[2]]));
        const dia = d && ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][d.getDay()];
        box.innerHTML = `<div class="ww-q-prox"><p class="ww-rot">Próxima divulgação</p><h3>${T[2]}</h3>${p ? `<p class="ww-q-data">${dia}, ${LX.brShort(d)}, às ${hh(minDia(p / 1000))} de Brasília</p><div class="ww-conta" id="ww-q-conta"></div>` : '<p class="ww-q-data">Data ainda não confirmada no calendário oficial.</p>'}
                <p class="ww-frase">${T[3]} mexeu em média ${LX.pct(md)} no ${onde}, para cima ou para baixo.</p>${eq ? `<p class="ww-eq">${eq}</p>` : ''}<p class="ww-eq" id="ww-q-hoje" hidden></p>${REV[tipo] ? `<a class="ww-q-rev" href="${REV[tipo][0]}">${REV[tipo][1]}</a>` : ''}</div>
            <div class="ww-q-hist"><div class="ww-q-ht"><h3>${qual === 'win' ? 'Ibovespa' : 'Dólar'} nas últimas ${L.length} divulgações</h3><div class="ww-chips" role="group" aria-label="Medir em"><button type="button" data-q="win" aria-pressed="${qual === 'win'}">Ibovespa</button><button type="button" data-q="wdo" aria-pressed="${qual === 'wdo'}">Dólar</button></div></div><div class="ww-q-barras"></div></div>
            <div class="ww-q-peso"><h3>Qual dado mexe mais</h3><div class="ww-leg"><span><i class="ibv q"></i>Ibovespa</span><span><i class="dol q"></i>Dólar</span></div>${ord.map(o => `<button type="button" data-t="${o[0][0]}" aria-pressed="${o[0][0] === tipo}"><span>${o[0][1]}</span><span class="ww-pb"><i class="ibv" style="--w:${(o[1] / mx).toFixed(3)}"></i><b>${LX.pct(o[1])}</b></span><span class="ww-pb"><i class="dol" style="--w:${(o[2] / mx).toFixed(3)}"></i><b>${LX.pct(o[2])}</b></span></button>`).join('')}</div>`;
        conta(); reagiu();
        const g = box.querySelector('.ww-q-barras'), W = g.clientWidth || 340, H = cel.matches ? 220 : 300, E = 46, vs = L.map(r => r[qual]), a = Math.min(0, ...vs), b = Math.max(0, ...vs), m = (b - a) * .1 || .1, lo = a - m, hi = b + m, Y = v => 6 + (hi - v) / (hi - lo) * (H - 32), bw = (W - E) / L.length, X = i => E + i * bw;
        const im = vs.reduce((q, v, i) => Math.abs(v) > Math.abs(vs[q]) ? i : q, 0), baixo = vs[im] < 0, passo = Math.ceil(L.length / (cel.matches ? 4 : 5)), my = r => r.data.slice(5, 7) + '/' + r.data.slice(2, 4), tw = 104;
        g.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${T[1]}: maior movimento ${pc(vs[im])} em ${dm(L[im].data)}/${L[im].data.slice(0, 4)}">${grade(lo, hi, 6).map(v => `<line x1="${E}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="ww-gr${v ? '' : ' z'}"/><text x="${E - 7}" y="${Y(v) + 4}" text-anchor="end" class="ww-tx">${eixoY(v)}</text>`).join('')}
            ${L.map((r, i) => `<rect x="${(X(i) + bw * .17).toFixed(1)}" y="${(r[qual] > 0 ? Y(r[qual]) : Y(0)).toFixed(1)}" width="${(bw * .66).toFixed(1)}" height="${Math.max(2, Math.abs(Y(r[qual]) - Y(0))).toFixed(1)}" rx="2.5" class="ww-br ${cor(r[qual])}"/>${i % passo === 0 && i < L.length - passo * .6 || i === L.length - 1 ? `<text x="${i === L.length - 1 ? W : X(i) + bw / 2}" y="${H - 5}" text-anchor="${i === L.length - 1 ? 'end' : 'middle'}" class="ww-tx">${my(r)}</text>` : ''}`).join('')}
            <text x="${Math.max(E + tw / 2, Math.min(W - tw / 2, X(im) + bw / 2))}" y="${baixo ? Math.min(H - 20, Y(vs[im]) + 14) : Math.max(11, Y(vs[im]) - 5)}" text-anchor="middle" class="ww-tv">maior: ${pc(vs[im])}</text></svg>`;
        mira(g, 6, H - 26, x => { if (x < E) return null; const i = Math.min(L.length - 1, Math.floor((x - E) / bw)), r = L[i]; return { x: X(i) + bw / 2, html: `<b>${dm(r.data)}/${r.data.slice(0, 4)}</b>${r.win == null ? '' : `<span class="i">Ibovespa ${pc(r.win)}</span>`}${r.wdo == null ? '' : `<span class="d">Dólar ${pc(r.wdo)}</span>`}` }; });
        box.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { qual = b.dataset.q; dado(); box.querySelector(`[data-q="${qual}"]`).focus({ preventScroll: true }); LX.track('dado_medida', { em: qual }); });
        box.querySelectorAll('.ww-q-peso [data-t]').forEach(b => b.onclick = () => { escolher(b.dataset.t); box.querySelector(`.ww-q-peso [data-t="${tipo}"]`).focus({ preventScroll: true }); });
    }
    function escolher(t) { tipo = t; dado(); LX.track('dado_escolhido', { tipo: t }); }
    $('ww-q-tipos').onclick = e => { const b = e.target.closest('button'); if (!b) return; const x = $('ww-q-tipos').scrollLeft; escolher(b.dataset.t); $('ww-q-tipos').scrollLeft = x; $('ww-q-tipos').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); };

    /* ============================================================ LIGAR TUDO */
    const tenta = f => { try { f(); } catch (e) { console.error(e); } };
    const tudo = () => { tenta(mundo); tenta(dias); tenta(dado); };
    mundo();
    const lerHoje = d => { if (d && d.mercado) { VIVO = d.mercado; tenta(reagiu); } const x = doDia(d && d.mercado); if (x) HOJE = x; tenta(dias); };
    const vivos = () => Promise.all([aoVivo('mundo').then(d => tenta(() => lerMundo(d))), aoVivo('noticias-agora').then(lerHoje)]);
    LX.dados('mundo-ano').then(d => { ANO = d && d.bolsas; tenta(mundo); });
    LX.dados('pregoes').then(d => { PR = d && Array.isArray(d.dias) && d.dias.length > 20 ? d.dias : null; if (!PR) $('ww-d-g').innerHTML = '<p class="ww-vazio">Os pregões guardados não chegaram agora. Tente de novo em instantes.</p>'; tenta(dias); });
    Promise.all([LX.dados('reacoes'), LX.dados('proximos-dados'), LX.dados('calendario')]).then(([r, d, c]) => {
        DT = d; CAL = c; const R = (r && r.registros) || [], M = {}; TIPOS.forEach(t => M[t[0]] = R.filter(x => x.tipo === t[0] && (x.win != null || x.wdo != null)).sort((a, b) => a.data < b.data ? -1 : 1));
        if (TIPOS.some(t => M[t[0]].length < 5)) { $('ww-q-g').innerHTML = '<p class="ww-vazio">O histórico dos dados não chegou agora. Tente de novo em instantes.</p>'; return; }
        RE = M; tenta(dado);
    });
    vivos().then(() => tenta(dado));
    LX.manterFresco(vivos, 2 * 6e4);
    setInterval(() => { if (document.hidden) return; const p = proximo(tipo); if (p !== ultimoP) tenta(dado); else conta(); }, 15000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) conta(); });
    let larg = innerWidth, tm; window.addEventListener('resize', () => { if (innerWidth === larg) return; larg = innerWidth; clearTimeout(tm); tm = setTimeout(tudo, 150); });
})();

/* Lectnex PRO · Central (Meu Dia) e Meus Indicadores (visual "Terminal", pedido do dono em 20/12/2026).
   Central: a tela de entrada, com o pregão e o seu dia, os compromissos de hoje, o treino do Lectnex Fit e os atalhos
   das três áreas (Patrimônio, Day Trade, Fit). O treino vem do próprio aparelho (o Fit guarda tudo no localStorage
   deste mesmo endereço); nada do Fit é alterado aqui.
   Meus Indicadores: aba do Day Trade com o indicador em uso, as versões, os ajustes salvos e as anotações de setup
   (guardados nas preferências do PRO, no banco) e os últimos alertas que chegaram do TradingView. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const FIT_KEY = 'lectnexfit.v1';
    const ic = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    const IC = {
        wealth: ic('<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-4"/>'),
        desk: ic('<path d="M9 5v4M9 15v4M15 3v5M15 14v3"/><rect x="7" y="9" width="4" height="6" rx="1"/><rect x="13" y="8" width="4" height="6" rx="1"/>'),
        fit: ic('<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>'),
        business: ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>'),
        chev: ic('<path d="m9 6 6 6-6 6"/>'),
        clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')
    };
    const BRT = { timeZone: 'America/Sao_Paulo' }, PG = window.LXPregao;
    const hojeBRT = () => new Date().toLocaleDateString('sv-SE', BRT);
    const agoraMinBRT = () => { const h = new Date(new Date().toLocaleString('en-US', BRT)); return h.getHours() * 60 + h.getMinutes(); };
    const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const dur = m => m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m} min`;

    /* ---------- pequenos gráficos ---------- */
    function linha(pts, w, h, cor, base) {
        if (!pts || pts.length < 2) return '';
        let mn = Math.min(...pts), mx = Math.max(...pts); if (base != null) { mn = Math.min(mn, base); mx = Math.max(mx, base); }
        const rg = (mx - mn) || 1, X = i => (i * w / (pts.length - 1)).toFixed(1), Y = v => (h - 2 - (v - mn) / rg * (h - 4)).toFixed(1);
        const d = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i)},${Y(v)}`).join(' '), id = 'g' + Math.random().toString(36).slice(2, 8);
        return `<svg class="ct-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${cor}" stop-opacity=".24"/><stop offset="1" stop-color="${cor}" stop-opacity="0"/></linearGradient></defs>`
            + (base != null ? `<line x1="0" x2="${w}" y1="${Y(base)}" y2="${Y(base)}" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/>` : '')
            + `<path d="${d} L${w},${h} L0,${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`;
    }
    const COR = () => { const s = getComputedStyle(document.documentElement); return { pos: s.getPropertyValue('--pos').trim() || '#2BD67B', neg: s.getPropertyValue('--neg').trim() || '#FF5468', acc: s.getPropertyValue('--gold').trim() || '#22C7B3' }; };

    /* ---------- Lectnex Fit (só leitura do que o app guarda neste aparelho) ---------- */
    function fitEstado() { try { const s = JSON.parse(localStorage.getItem(FIT_KEY) || 'null'); return s && typeof s === 'object' ? s : null; } catch (_) { return null; } }
    let NOMES = null;
    async function nomesFit() {
        if (NOMES) return NOMES;
        NOMES = {};
        try {
            const r = await fetch('fit/fit.js', { cache: 'force-cache' }); if (!r.ok) return NOMES;
            const t = await r.text(), re = /\['([a-z0-9-]+)','([^']+)','[^']+','[A-Z]',/g; let m;   // linhas da biblioteca: [id, nome, grupo, equipamento, ...]
            while ((m = re.exec(t))) if (!NOMES[m[1]]) NOMES[m[1]] = m[2];
        } catch (_) { }
        return NOMES;
    }
    const nomeEx = (S, id) => { const c = (S.custom || []).find(x => x.id === id); return c ? c.n : NOMES && NOMES[id] ? NOMES[id] : id.replace(/-/g, ' ').replace(/^./, x => x.toUpperCase()); };
    const segunda = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
    function resumoFit() {
        const S = fitEstado(); if (!S) return null;
        const ses = (S.sessions || []).slice().sort((a, b) => b.date - a.date), d0 = new Date(); d0.setHours(0, 0, 0, 0);
        const hoje = ses.find(s => s.date >= d0.getTime()), seg = segunda();
        const semana = [0, 0, 0, 0, 0, 0, 0]; ses.filter(s => s.date >= seg).forEach(s => { semana[(new Date(s.date).getDay() + 6) % 7] = 1; });
        const mes = ses.filter(s => { const d = new Date(s.date), n = new Date(); return d.getMonth() === n.getMonth() && d.getFullYear() === n.getFullYear(); }).length;
        const P = S.plan, dia = P && P.days && P.days.length ? P.days[(P.next || 0) % P.days.length] : null;
        const series = dia ? dia.ex.reduce((a, x) => a + (x.s || 0), 0) : 0;
        const minutos = dia ? Math.round(dia.ex.reduce((a, x) => a + (x.s || 0) * (35 + (x.rest || 60)), 0) / 60 + dia.ex.length * 1.5) : 0;
        const porSemana = S.prof && (S.prof.days || S.prof.dias) || (P && P.days ? P.days.length : null);
        return { S, hoje, dia, series, minutos, semana, nSemana: semana.reduce((a, b) => a + b, 0), porSemana, mes, emCurso: !!S.cur };
    }

    /* ---------- Day Trade ---------- */
    async function resumoTrade(ctx) {
        const T = window.LXPRO_TRADER; if (!T) return null;
        const L = await T.trades(ctx), R = T.risco(ctx), hj = hojeBRT(), mes = hj.slice(0, 7);
        const D = L.filter(t => t.data === hj), M = L.filter(t => t.data.startsWith(mes));
        const md = T.metricas(D), mm = T.metricas(M);
        const disc = M.length ? M.filter(t => t.regras_ok !== false).length / M.length * 100 : null;
        let s = 0; const curvaMes = M.map(t => s += (t.liq || 0));
        return { D, M, R, md, mm, disc, curvaMes, g: D.filter(t => t.liq > 0).length, p: D.filter(t => t.liq < 0).length };
    }

    /* ---------- Resumo do Trading Desk: resultado da semana em cada conta, sem somar uma conta com a outra ---------- */
    let tdSemana = 0;   // 0 = esta semana, 1 = semana passada (só na tela, não vai para as preferências)
    const diaMais = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const segundaDe = iso => diaMais(iso, -((new Date(iso + 'T12:00:00Z').getUTCDay() + 6) % 7));
    const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
    function resumoContas(ctx, L, ini) {
        const T = window.LXPRO_TRADER, fim = diaMais(ini, 6), W = L.filter(t => t.data >= ini && t.data <= fim);
        const nomeDe = t => T.contaDe ? T.contaDe(ctx, t) : (t.conta || 'Sem conta');
        const G = new Map();
        (T.contas ? T.contas(ctx) : []).forEach(c => G.set(c.nome, { nome: c.nome, ir: c.ir !== false, L: [] }));
        W.forEach(t => { const n = nomeDe(t); if (!G.has(n)) G.set(n, { nome: n, ir: t.ir !== false, L: [] }); G.get(n).L.push(t); });
        return [...G.values()].filter(g => g.L.length).map(g => {
            const ord = g.L.slice().sort((a, b) => (a.data + (a.hora_entrada || '')).localeCompare(b.data + (b.hora_entrada || '')));
            let s = 0; const curva = [0].concat(ord.map(t => s += (t.liq || 0)));
            return Object.assign(g, { m: T.metricas(ord), curva, dias: new Set(ord.map(t => t.data)).size });
        });
    }
    function blocoDesk(ctx, L) {
        const { esc, num, cls, brl } = ctx, cor = COR(), hj = hojeBRT(), ini = diaMais(segundaDe(hj), -7 * tdSemana), fim = tdSemana ? diaMais(ini, 4) : hj;
        const C = L ? resumoContas(ctx, L, ini) : null;
        const sinal = v => (v > 0 ? '+' : '') + brl(v);
        const linhaConta = g => `<button type="button" class="td-c" data-td-conta="${esc(g.nome)}" title="Abrir o Diário só com ${esc(g.nome)}">
                <div class="td-n"><b>${esc(g.nome)}</b><span class="ct-tag ${g.ir ? 'acc' : ''}">${g.ir ? 'IR' : 'SEM IR'}</span></div>
                <div class="td-g">${linha(g.curva, 120, 34, g.m.liq < 0 ? cor.neg : cor.pos, 0)}</div>
                <div class="td-k td-o"><span class="ct-lbl">Operações</span><b class="num">${g.m.n}</b><small class="muted">${g.dias} ${g.dias > 1 ? 'pregões' : 'pregão'}</small></div>
                <div class="td-k td-a"><span class="ct-lbl">Acerto</span><b class="num">${g.m.pGanho == null ? '—' : num(g.m.pGanho * 100, 0) + '%'}</b><small class="muted">${g.m.n ? `${g.L.filter(t => t.liq > 0).length}G ${g.L.filter(t => t.liq < 0).length}P` : ''}</small></div>
                <div class="td-k td-r"><span class="ct-lbl">Resultado líquido</span><b class="num pv ${cls(g.m.liq)}">${sinal(g.m.liq)}</b><small class="muted">custos ${brl(g.m.custos)}</small></div></button>`;
        return `<section class="panel td-sem"><div class="ct-ph"><div><h2>Resumo do Trading Desk</h2><p class="small muted td-sub">${dm(ini)} a ${dm(fim)} · cada conta separada, sem somar</p></div>
            <div class="seg td-tg" role="group" aria-label="Semana"><button type="button" data-td-sem="0" class="${tdSemana ? '' : 'on'}">Esta semana</button><button type="button" data-td-sem="1" class="${tdSemana ? 'on' : ''}">Semana passada</button></div></div>
            ${C == null ? '<p class="small muted">Não foi possível ler o diário agora.</p>' : C.length ? `<div class="td-l">${C.map(linhaConta).join('')}</div><p class="small muted td-nota">Toque numa conta para abrir o Diário só com ela.</p>` : `<div class="empty">Nenhuma operação ${tdSemana ? 'na semana passada' : 'nesta semana ainda'}.</div>`}
        </section>`;
    }

    /* ---------- pregão e agenda ---------- */
    function pregao() {
        const E = PG.estado(), nota = E.motivo ? `${E.motivo}: a B3 não abre hoje. Volta ${E.volta.frase}.` : E.sessao && E.sessao.especial ? `${E.sessao.especial}: hoje a B3 abre às ${E.abre}.` : '';
        const S = E.sessao, txt = E.aberto ? `${E.soWdo ? 'só WDO' : 'aberto'} · fecha em ${dur(E.faltaFechar)}` : E.fase === 'antes' ? `fechado · abre em ${dur(E.faltaAbrir)}` : E.motivo ? 'sem pregão hoje' : `fechado · abre ${E.volta.txt}`;
        // a grade do dia: o selo segue o WIN e o WDO; as ações abrem uma hora depois
        const grade = S ? [['WIN', S.abreFut, S.fechaWin], ['WDO', S.abreFut, S.fechaWdo], ['Ações', S.abre, S.fecha]].map(([n, a, f]) => `<span><b>${n}</b> ${PG.hora(a)} às ${PG.hora(f)}</span>`).join('') : '';
        return { aberto: E.aberto, txt, nota, grade };
    }
    function compromissos(ctx, fit) {
        const hj = hojeBRT(), agora = agoraMinBRT(), E = PG.estado(), S = E.sessao;
        const L = [];
        const ev = ((ctx.PUB.cal && ctx.PUB.cal.eventos) || []).filter(e => e.data === hj);
        ev.forEach(e => { const m = /^(\d{1,2})h(\d{2})?/.exec(e.hora || ''); const t = m ? +m[1] * 60 + +(m[2] || 0) : null; L.push({ t, n: `${e.pais ? e.pais + ' · ' : ''}${e.evento}`, d: e.consenso ? `consenso ${e.consenso}` : (e.nota || '').slice(0, 70), tag: e.importancia >= 3 ? 'ALTO' : e.importancia === 2 ? 'MÉD' : null, cor: e.importancia >= 3 ? 'neg' : 'warn' }); });
        if (S) {
            // o dia segue o WIN e o WDO; as ações entram à parte, porque abrem depois (menos na Quarta-feira de Cinzas, quando tudo abre junto)
            if (S.abreFut === S.abre) L.push({ t: S.abre, n: 'Abertura do pregão', d: `WIN, WDO e ações${S.especial ? ` · ${S.especial}, abre mais tarde` : ''}`, tag: null });
            else { L.push({ t: S.abreFut, n: 'Abertura do WIN e do WDO', d: 'B3 · mini índice e mini dólar', tag: null }); L.push({ t: S.abre, n: 'Abertura das ações', d: 'B3 · mercado à vista', tag: null }); }
            const vw = PG.vencimentoWin(hj); if (vw) L.push({ t: vw.fecha, n: `${vw.cod} vence hoje`, d: `Negocia só até as ${PG.hora(vw.fecha)}`, tag: null });
            L.push({ t: S.fechaWin, n: 'Fechamento do WIN', d: `WDO fecha às ${PG.hora(S.fechaWdo)} · ações, às ${PG.hora(S.fecha)}`, tag: null });
        }
        // feriado: a agenda do site costuma trazer "B3 fechada"; se não trouxer, o calendário do PRO avisa
        else if (E.motivo && !ev.some(e => /B3.*fechad|sem pregão/i.test(e.evento || ''))) L.push({ t: null, n: `${E.motivo} · B3 fechada`, d: `Sem pregão hoje. Volta ${E.volta.frase}.`, tag: null });
        if (fit && fit.dia && !fit.hoje) L.push({ t: null, n: `Treino ${fit.dia.l} · ${fit.dia.name}`, d: `Lectnex Fit · cerca de ${fit.minutos} min`, tag: 'FIT', cor: 'acc', fit: true });
        L.sort((a, b) => (a.t == null ? 9999 : a.t) - (b.t == null ? 9999 : b.t));
        let prox = L.find(x => x.t != null && x.t > agora);
        return L.map(x => Object.assign(x, { feito: x.t != null && x.t <= agora, prox: x === prox, falta: x === prox ? x.t - agora : null }));
    }

    /* ---------- Acessos recentes (pedido do dono em 22/12/2026) ----------
       Lê o registro de acessos do banco (pro_acessos). A regra do banco (RLS) decide o que cada pessoa vê:
       o dono vê os acessos de todos (dele, da convidada e tentativas negadas); a convidada vê só os dela. */
    function aparelho(ua) {
        ua = ua || '';
        const so = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : '';
        const nav = /Edg\//.test(ua) ? 'Edge' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /FxiOS|Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : '';
        return [so, nav].filter(Boolean).join(' · ');
    }
    function haQuanto(iso) {
        const m = Math.round((Date.now() - new Date(iso).getTime()) / 6e4);
        if (m < 2) return 'agora';
        if (m < 60) return `há ${m} min`;
        if (m < 60 * 24) return `há ${Math.round(m / 60)} h`;
        const d = Math.round(m / 1440); return d === 1 ? 'ontem' : `há ${d} dias`;
    }
    function quandoTxt(iso) {   // hoje 14:05 · ontem 22:18 · 19/12 08:30 (horário de Brasília)
        const d = new Date(iso), dia = d.toLocaleDateString('sv-SE', BRT), h = d.toLocaleTimeString('pt-BR', Object.assign({ hour: '2-digit', minute: '2-digit' }, BRT));
        const ontem = new Date(Date.now() - 864e5).toLocaleDateString('sv-SE', BRT);
        return (dia === hojeBRT() ? 'hoje' : dia === ontem ? 'ontem' : dia.slice(8, 10) + '/' + dia.slice(5, 7)) + ' ' + h;
    }
    async function acessosRecentes(ctx) {
        try {
            const { data, error } = await ctx.sb.from('pro_acessos').select('user_id,email,autorizado,evento,navegador,quando').order('quando', { ascending: false }).limit(200);
            if (error) return { erro: true };
            return { L: data || [] };
        } catch (_) { return { erro: true }; }
    }
    function resumoAcessos(A, eu) {
        const L = A.L || [], pessoas = new Map();
        L.filter(r => r.autorizado && r.user_id).forEach(r => { if (!pessoas.has(r.user_id)) pessoas.set(r.user_id, { uid: r.user_id, email: r.email || '', ultimo: r.quando, ua: r.navegador }); });
        const lista = [...pessoas.values()].sort((a, b) => (a.uid === eu ? -1 : b.uid === eu ? 1 : 0));
        const entradas = L.filter(r => r.evento === 'login' || !r.autorizado).slice(0, 6);
        const negadas = L.filter(r => !r.autorizado && Date.now() - new Date(r.quando).getTime() < 7 * 864e5).length;
        return { lista, entradas, negadas };
    }
    function blocoAcessos(ctx, A) {
        const { esc } = ctx, eu = ctx.usuario ? ctx.usuario() : null;
        const cab = `<div class="ct-ph"><h2>Acessos recentes</h2><a class="small" href="#/seguranca">Segurança →</a></div>`;
        if (!A || A.erro) return `<section class="panel ct-ac">${cab}<p class="small muted">Não foi possível ler o registro de acessos agora.</p></section>`;
        const R = resumoAcessos(A, eu), quem = r => r.user_id && r.user_id === eu ? 'Você' : esc(r.email || 'conta sem e-mail');
        const pessoas = R.lista.map(p => `<div class="ct-ac-p"><span class="ct-ac-av ${p.uid === eu ? 'eu' : ''}">${p.uid === eu ? 'EU' : esc((p.email || '?')[0].toUpperCase())}</span><div><b>${p.uid === eu ? 'Você' : esc(p.email)}</b><small>último acesso ${haQuanto(p.ultimo)}${aparelho(p.ua) ? ' · ' + esc(aparelho(p.ua)) : ''}</small></div></div>`).join('');
        const linhas = R.entradas.map(r => `<li class="${r.autorizado ? '' : 'neg'}"><i></i><span class="ct-h num">${quandoTxt(r.quando)}</span><div><b>${quem(r)}</b><small>${r.autorizado ? 'entrou' : 'tentativa negada'}${aparelho(r.navegador) ? ' · ' + esc(aparelho(r.navegador)) : ''}</small></div>${r.autorizado ? '' : '<em class="ct-tag neg">NEGADO</em>'}</li>`).join('');
        return `<section class="panel ct-ac">${cab}
            ${pessoas ? `<div class="ct-ac-ps">${pessoas}</div>` : ''}
            ${R.negadas ? `<p class="small neg">${R.negadas} tentativa${R.negadas > 1 ? 's' : ''} negada${R.negadas > 1 ? 's' : ''} nos últimos 7 dias.</p>` : ''}
            ${linhas ? `<span class="ct-lbl">Últimas entradas</span><ol class="ct-tl ct-ac-tl">${linhas}</ol>` : '<p class="small muted">Nenhuma entrada registrada ainda.</p>'}
        </section>`;
    }

    /* ---------- Central ---------- */
    MODS.push({
        id: 'central',
        async html(ctx) {
            const { esc, num, pct, cls, brl } = ctx, cor = COR();
            const [tr, _n, ac] = await Promise.all([resumoTrade(ctx).catch(() => null), nomesFit(), acessosRecentes(ctx)]);
            let todos = null; try { if (window.LXPRO_TRADER) todos = await window.LXPRO_TRADER.trades(ctx); } catch (_) { }
            const fit = resumoFit(), pg = pregao(), hora = new Date().getHours();
            const nome = ctx.nome ? ctx.nome() : '';
            const saud = (hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite') + (nome ? ', ' + esc(nome) : '');
            const dataTxt = new Date().toLocaleDateString('pt-BR', Object.assign({ weekday: 'long', day: 'numeric', month: 'long' }, BRT));
            // pregão: Ibovespa e dólar do dia (dados públicos do site, com atraso)
            const d = ctx.PUB.dia, ib = d && d.ibov && d.ibov.pontos || [], dl = d && d.dolar && d.dolar.pontos || [];
            const ibU = ib.length ? ib[ib.length - 1][1] : null, ibV = ibU != null && d.ibov.anterior ? (ibU / d.ibov.anterior - 1) * 100 : null;
            const dlU = dl.length ? dl[dl.length - 1][1] : null, dlV = dlU != null && d.dolar.anterior ? (dlU / d.dolar.anterior - 1) * 100 : null;
            const ehHoje = d && d.data === hojeBRT();
            const sin = ctx.PUB.sin || {}, lei = x => x && x.leitura ? `<b class="ct-lei ${x.leitura === 'alta' || x.leitura === 'compra' ? 'pos' : x.leitura === 'baixa' || x.leitura === 'venda' ? 'neg' : ''}">${esc(x.leitura)}</b>` : '<b>—</b>';
            const blocoPregao = `<section class="panel ct-pregao"><div class="ct-ph"><h2>Pregão</h2><span class="ct-st ${pg.aberto ? 'on' : ''}"><i></i>${esc(pg.txt)}</span></div>${pg.nota ? `<p class="small ct-fer">${esc(pg.nota)}</p>` : ''}${pg.grade ? `<p class="small muted ct-hor">${pg.grade}</p>` : ''}
                <div class="ct-q2"><div><span class="ct-lbl">Ibovespa${ehHoje ? '' : ` · ${d && d.data ? d.data.split('-').reverse().slice(0, 2).join('/') : ''}`}</span><b class="ct-big num">${ibU == null ? '—' : num(ibU, 0)}</b><span class="num ${cls(ibV)}">${pct(ibV)}</span></div>
                <div><span class="ct-lbl">Dólar</span><b class="ct-mid num">${dlU == null ? '—' : num(dlU, 4)}</b><span class="num ${cls(dlV)}">${pct(dlV)}</span></div></div>
                <div class="ct-graf">${linha(ib.map(p => p[1]), 600, 150, ibV != null && ibV < 0 ? cor.neg : cor.pos, d && d.ibov && d.ibov.anterior)}</div>
                <p class="ct-pre small">Leitura pré-mercado: WIN ${lei(sin.win)} · WDO ${lei(sin.wdo)}</p>
                <div class="ct-div"></div>
                ${tr ? `<div class="ct-ph"><span class="ct-lbl">Seu dia</span><span class="small muted num">${tr.D.length ? `${tr.D.length} op${tr.D.length > 1 ? 's' : ''} · ${tr.g}G ${tr.p}P` : 'sem operações hoje'}</span></div>
                <b class="ct-big num pv ${cls(tr.md.liq)}">${tr.D.length ? (tr.md.liq > 0 ? '+' : '') + brl(tr.md.liq) : brl(0)}</b>
                ${tr.R && tr.R.dia ? (() => { const usado = Math.max(0, -Math.min(0, tr.md.liq)), f = Math.min(1, usado / tr.R.dia); return `<div class="ct-lim"><span>Trava de perda do dia <b class="pv">${brl(tr.R.dia, 0)}</b></span><span class="num">${f ? (f * 100).toFixed(0) + '% usado' : 'livre'}</span></div><div class="ct-barra"><i style="width:${(f * 100).toFixed(0)}%;background:${f > .7 ? 'var(--neg)' : f > .4 ? 'var(--warn)' : 'var(--pos)'}"></i></div>`; })() : '<p class="small muted">Defina a trava de perda do dia em Gestão de risco.</p>'}` : '<p class="small muted">Não foi possível ler o diário agora.</p>'}
                <div class="ct-acoes"><a class="btn btn-gold" href="#/diario">+ Lançar operação</a><a class="btn btn-ghost" href="#/risco">Checklist</a></div></section>`;
            // compromissos
            const C = compromissos(ctx, fit);
            const blocoAgenda = `<section class="panel ct-agenda"><div class="ct-ph"><h2>Compromissos de hoje</h2><a class="small" href="#/macro">agenda completa</a></div>
                ${C.length ? `<ol class="ct-tl">${C.map(x => `<li class="${x.feito ? 'feito' : ''} ${x.prox ? 'prox' : ''}"><i></i><span class="ct-h num">${x.t == null ? '—' : hm(x.t)}</span><div><b>${esc(x.n)}</b><small>${x.prox && x.falta != null ? `em ${dur(x.falta)}${x.d ? ' · ' + esc(x.d) : ''}` : esc(x.d || '')}</small></div>${x.feito ? '<em class="ct-ok">feito</em>' : x.tag ? `<em class="ct-tag ${x.cor || ''}">${x.tag}</em>` : ''}</li>`).join('')}</ol>` : '<div class="empty">Nada marcado para hoje.</div>'}
                <p class="small muted ct-nota">Agenda econômica do site e o seu treino. Compromissos pessoais ainda não entram aqui.</p></section>`;
            // treino
            let blocoFit;
            if (!fit || !fit.dia) blocoFit = `<section class="panel ct-fit"><div class="ct-ph"><h2>Treino de hoje</h2><span class="small muted">Lectnex Fit</span></div>${window.LXVazio ? window.LXVazio('treino', 'Seu treino começa aqui', 'Responda o questionário do Lectnex Fit e o treino de cada dia aparece neste cartão.', 'fit/', 'Montar minha rotina') : '<div class="empty">Sua rotina ainda não foi montada neste aparelho.</div>'}</section>`;
            else {
                const D = fit.dia, feito = fit.hoje;
                blocoFit = `<section class="panel ct-fit"><div class="ct-ph"><h2>Treino de hoje</h2><span class="small muted">Lectnex Fit</span></div>
                    ${feito ? `<span class="ct-lbl ct-acc">Feito hoje</span><b class="ct-treino">${esc(feito.name || 'Treino')}</b><p class="small muted">${feito.ex ? feito.ex.length + ' exercícios' : ''}${feito.end ? ' · ' + Math.max(1, Math.round((feito.end - feito.date) / 6e4)) + ' min' : ''}. Próximo: treino ${esc(D.l)} · ${esc(D.name)}.</p>`
                    : `<span class="ct-lbl ct-acc">Treino ${esc(D.l)}</span><b class="ct-treino">${esc(String(D.name || '').toUpperCase())}</b><p class="small muted">${D.ex.length} exercícios · ${fit.series} séries · cerca de ${fit.minutos} min</p>
                    <ul class="ct-ex">${D.ex.slice(0, 7).map(x => `<li><span>${esc(nomeEx(fit.S, x.e))}</span><span class="num muted">${x.s}×${esc(String(x.r))}</span></li>`).join('')}${D.ex.length > 7 ? `<li class="muted">+ ${D.ex.length - 7} exercícios</li>` : ''}</ul>`}
                    <span class="ct-lbl">Esta semana · ${fit.nSemana}${fit.porSemana ? ' de ' + fit.porSemana : ''}</span>
                    <div class="ct-sem">${['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => `<i class="${fit.semana[i] ? 'on' : ''} ${i === (new Date().getDay() + 6) % 7 ? 'hoje' : ''}">${x}</i>`).join('')}</div>
                    <div class="ct-acoes"><a class="btn btn-gold w100" href="fit/">${fit.emCurso ? 'Continuar treino' : feito ? 'Abrir o Fit' : 'Começar treino'}</a></div></section>`;
            }
            // áreas
            // Brasil (R$) e EUA (US$) aparecem lado a lado, nunca somados
            let pat = null, patUS = null; try { pat = ctx.resumoPat('BR'); patUS = ctx.temUS && ctx.temUS() ? ctx.resumoPat('US') : null; } catch (_) { }
            let hojePat = 0, basePat = 0; if (pat) pat.linhas.forEach(l => { const v = ctx.varDia(l.a); if (v != null && l.pr) { hojePat += l.val * v / 100 / (1 + v / 100); basePat += l.val; } });
            const vPat = basePat ? hojePat / (basePat - hojePat) * 100 : null;
            const area = (href, ico, nome, sub, valor, linha2, grafico) => `<a class="ct-area" href="${href}"><div class="ct-area-h"><span class="ct-ico">${ico}</span><div><b>${nome}</b><small>${sub}</small></div>${IC.chev}</div><div class="ct-area-v"><div>${valor}${linha2}</div>${grafico || ''}</div></a>`;
            // Lectnex Business (teste): lucro lançado no mês, lido do aparelho
            let biz = null; try { const o = JSON.parse(localStorage.getItem('lectnexbusiness.v1') || 'null'); if (o && o.prof && Array.isArray(o.lanc)) { const d = new Date(), ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); biz = { lucro: 0, n: 0 }; for (const x of o.lanc) if (String(x.d).slice(0, 7) === ym) { biz.n++; biz.lucro += x.t === 'g' ? +x.v || 0 : -(+x.v || 0); } } } catch (_) { }
            const areas = `<h3 class="ct-sec">Suas áreas</h3><div class="ct-areas">`
                + area('#/patrimonio', IC.wealth, 'Patrimônio', 'Carteira · contas · evolução · proventos', `<b class="ct-mid num pv">${pat && pat.mercado ? brl(pat.mercado) : '—'}</b>${patUS && patUS.mercado ? `<b class="ct-mid num pv ct-us">US$ ${num(patUS.mercado, 2)}</b>` : ''}`, `<span class="num small ${cls(vPat)}">${patUS && patUS.mercado ? 'Brasil e EUA separados · ' : ''}${vPat == null ? 'sem variação do dia' : 'Brasil ' + pct(vPat) + ' hoje'}</span>`, '')
                + area('#/desk', IC.desk, 'Day Trade', 'Cockpit · diário · desempenho · Meus Indicadores', `<b class="ct-mid num pv ${tr ? cls(tr.mm.liq) : ''}">${tr && tr.M.length ? (tr.mm.liq > 0 ? '+' : '') + brl(tr.mm.liq) : '—'}</b>`, `<span class="num small muted">${tr && tr.M.length ? `no mês · ${tr.M.length} operações${tr.disc != null ? ' · disciplina ' + num(tr.disc, 0) + '%' : ''}` : 'sem operações no mês'}</span>`, tr && tr.curvaMes.length > 1 ? `<div class="ct-area-g">${linha(tr.curvaMes, 160, 44, tr.mm.liq < 0 ? cor.neg : cor.pos, 0)}</div>` : '')
                + area('fit/', IC.fit, 'Fit', 'Treino do dia · rotina · progresso', `<b class="ct-mid num">${fit ? fit.mes + ' treino' + (fit.mes === 1 ? '' : 's') : '—'}</b>`, `<span class="small muted">${fit ? 'neste mês' : 'abra o Fit para começar'}</span>`, '')
                + area('business/', IC.business, 'Business', 'Em teste · ganhos e gastos · limite do CNPJ Técnico', `<b class="ct-mid num pv">${biz ? brl(biz.lucro) : '—'}</b>`, `<span class="small muted">${biz ? 'lucro lançado no mês · ' + biz.n + ' lançamento' + (biz.n === 1 ? '' : 's') : 'abra o Business para começar'}</span>`, '').replace('class="ct-area"', 'class="ct-area" style="grid-column:1/-1"')
                + `</div>`;
            return `<div class="ct"><div class="ct-top"><div><h1 class="ct-ola">${saud}</h1><p class="muted">Meu Dia · ${esc(dataTxt)}</p></div></div>
                <div class="ct-g3">${blocoPregao}${blocoAgenda}${blocoFit}</div>${window.LXPRO_TRADER ? blocoDesk(ctx, todos) : ''}${areas}${blocoAcessos(ctx, ac)}</div>`;
        },
        ligar(ctx) {
            document.querySelectorAll('[data-td-sem]').forEach(b => b.onclick = () => { tdSemana = +b.dataset.tdSem; ctx.render(); });
            document.querySelectorAll('[data-td-conta]').forEach(b => b.onclick = () => { ctx.PREFS.contaFiltro = b.dataset.tdConta; ctx.salvarPrefs(); location.hash = '#/diario'; });
        }
    });

    /* ---------- Meus Indicadores (aba do Day Trade) ---------- */
    const PADRAO = () => ({
        atual: { nome: 'LECTNEX PRO 3.6', partes: ['SMC', 'Âncora', 'Barra Elefante'], grafico: 'WIN · gráfico de 9 min' },
        versoes: [{ v: '3.6', t: 'SMC, Âncora e Barra Elefante num script só', st: 'atual' }, { v: '3.0', t: 'Âncora + SMC combinados', st: 'aposentada' }, { v: '—', t: 'Âncora PRO, SMC PRO e Barra Elefante em scripts separados', st: 'aposentados' }],
        ajustes: [], setups: []
    });
    const TIPO = { entrada_smc: 'Entrada SMC', entrada_ancora_4h: 'Âncora 4H', ancora_rompimento: 'Rompimento da Âncora', dia_encerrado: 'Dia encerrado', elefante: 'Barra Elefante', elefante_volume: 'Elefante + volume', teste: 'Teste' };
    const PARTES = ['SMC', 'Âncora', 'Barra Elefante', 'Alertas', 'Geral'];
    MODS.push({
        id: 'indicadores',
        async html(ctx) {
            const { esc } = ctx, P = ctx.PREFS.indic || PADRAO();
            let sinais = null; try { const r = await ctx.sb.from('pro_sinais').select('tipo,recebido_em,ticker,timeframe,direcao,preco').order('recebido_em', { ascending: false }).limit(6); if (!r.error) sinais = r.data || []; } catch (_) { }
            const q = s => s ? new Date(s).toLocaleString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }, BRT)) : '—';
            const cor = p => ({ 'SMC': 'acc', 'Âncora': 'warn', 'Barra Elefante': 'roxo', 'Alertas': '', 'Geral': '' }[p] || '');
            return `<div class="in"><div class="in-g2">
                <section class="panel in-atual"><span class="ct-lbl">Em uso no TradingView</span><span class="ct-tag pos in-ativo">ATIVO</span>
                    <b class="in-nome">${esc(P.atual.nome)}</b><p class="muted">${esc(P.atual.grafico)}</p>
                    <div class="in-partes">${P.atual.partes.map(p => `<span class="ct-tag ${cor(p)}">${esc(p.toUpperCase())}</span>`).join('')}</div>
                    <div class="ct-div"></div><div class="ct-ph"><span class="small muted">Alertas do indicador chegam pelo webhook privado.</span><a class="small" href="#/sinais">Alertas e webhook →</a></div></section>
                <section class="panel"><div class="ct-ph"><h2>Versões</h2><span class="small muted">a mais nova em cima</span></div>
                    <ol class="ct-tl in-vs">${P.versoes.map((x, i) => `<li class="${i ? 'feito' : 'prox'}"><i></i><span class="ct-h num">${esc(x.v)}</span><div><b>${esc(x.t)}</b>${x.d ? `<small>${esc(x.d)}</small>` : ''}</div><em class="ct-ok ${i ? '' : 'acc'}">${esc(x.st || '')}</em></li>`).join('')}</ol>
                    <details class="in-form"><summary>+ Registrar nova versão</summary><div class="in-f"><input id="in-v" placeholder="Versão (ex.: 3.7)"><input id="in-vt" placeholder="O que mudou"><button class="btn btn-gold" id="in-vadd" type="button">Salvar versão</button></div></details></section></div>
                <div class="in-g2"><section class="panel"><div class="ct-ph"><h2>Ajustes salvos</h2><span class="small muted">${esc(P.atual.nome)}</span></div>
                    ${P.ajustes.length ? `<table class="in-tab"><tbody>${P.ajustes.map((a, i) => `<tr><td><span class="in-cor ${cor(a.parte)}"></span>${esc(a.parte)}</td><td>${esc(a.nome)}</td><td class="r num">${esc(a.valor)}</td><td class="r"><button class="in-x" data-aj-del="${i}" aria-label="Apagar ajuste">✕</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Anote aqui os ajustes que você usa no indicador (ex.: SMC · zonas mostradas · últimas 3).</div>'}
                    <div class="in-f"><select id="in-ap">${PARTES.map(p => `<option>${p}</option>`).join('')}</select><input id="in-an" placeholder="Ajuste"><input id="in-av" placeholder="Valor"><button class="btn btn-ghost" id="in-aadd" type="button">Adicionar</button></div></section>
                <section class="panel"><div class="ct-ph"><h2>Setups e anotações</h2><span class="small muted">${P.setups.length} setup${P.setups.length === 1 ? '' : 's'}</span></div>
                    ${P.setups.length ? P.setups.map((s, i) => `<article class="in-setup"><div class="ct-ph"><b>${esc(s.nome)}</b><span class="small muted num">${esc(s.data || '')} <button class="in-x" data-st-del="${i}" aria-label="Apagar setup">✕</button></span></div>${s.partes ? `<span class="ct-tag acc">${esc(s.partes.toUpperCase())}</span>` : ''}<p>${esc(s.nota)}</p></article>`).join('') : '<div class="empty">Nenhuma anotação ainda. Registre como você usa cada setup.</div>'}
                    <details class="in-form"><summary>+ Nova anotação de setup</summary><div class="in-f in-f2"><input id="in-sn" placeholder="Nome do setup (ex.: Pullback na Âncora)"><input id="in-sp" placeholder="Partes usadas (ex.: Âncora + Elefante)"><textarea id="in-st" rows="3" placeholder="Anotação: quando entrar, quando evitar, o que observar"></textarea><button class="btn btn-gold" id="in-sadd" type="button">Salvar anotação</button></div></details></section></div>
                <section class="panel"><div class="ct-ph"><h2>Últimos alertas do TradingView</h2><a class="small" href="#/sinais">ver todos</a></div>
                    ${sinais == null ? '<p class="small muted">Não foi possível ler os alertas agora.</p>' : sinais.length ? `<table class="in-tab"><tbody>${sinais.map(s => `<tr><td class="num muted">${q(s.recebido_em)}</td><td>${esc(TIPO[s.tipo] || s.tipo || '—')}</td><td>${esc([s.ticker, /^\d+$/.test(s.timeframe || '') ? s.timeframe + ' min' : s.timeframe].filter(Boolean).join(' · '))}${s.direcao && s.direcao !== 'neutro' ? ` <span class="${s.direcao === 'compra' ? 'pos' : 'neg'}">${esc(s.direcao)}</span>` : ''}</td><td class="r num">${s.preco != null ? ctx.num(s.preco, 0) : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum alerta recebido ainda. Configure o webhook em Alertas e webhook.</div>'}</section></div>`;
        },
        ligar(ctx) {
            const $ = id => document.getElementById(id), P = () => { if (!ctx.PREFS.indic) ctx.PREFS.indic = PADRAO(); return ctx.PREFS.indic; };
            const salvar = () => { ctx.salvarPrefs(); ctx.render(); };
            const hoje = () => new Date().toLocaleDateString('pt-BR', Object.assign({ day: '2-digit', month: '2-digit', year: 'numeric' }, BRT));
            if ($('in-vadd')) $('in-vadd').onclick = () => { const v = $('in-v').value.trim(), t = $('in-vt').value.trim(); if (!v) return; const p = P(); p.versoes.forEach(x => { if (x.st === 'atual') x.st = 'aposentada'; }); p.versoes.unshift({ v, t: t || 'nova versão', d: hoje(), st: 'atual' }); p.atual.nome = p.atual.nome.replace(/[\d.]+\s*$/, '').trim() + ' ' + v; salvar(); };
            if ($('in-aadd')) $('in-aadd').onclick = () => { const n = $('in-an').value.trim(), v = $('in-av').value.trim(); if (!n) return; P().ajustes.push({ parte: $('in-ap').value, nome: n, valor: v }); salvar(); };
            if ($('in-sadd')) $('in-sadd').onclick = () => { const n = $('in-sn').value.trim(), t = $('in-st').value.trim(); if (!n || !t) return; P().setups.unshift({ nome: n, partes: $('in-sp').value.trim(), nota: t, data: hoje() }); salvar(); };
            document.querySelectorAll('[data-aj-del]').forEach(b => b.onclick = () => { P().ajustes.splice(+b.dataset.ajDel, 1); salvar(); });
            document.querySelectorAll('[data-st-del]').forEach(b => b.onclick = () => { if (!confirm('Apagar esta anotação?')) return; P().setups.splice(+b.dataset.stDel, 1); salvar(); });
        }
    });
})();

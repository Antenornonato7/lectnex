/* Lectnex — cobertura editorial da home (direção editorial v3 "A notícia que move o mercado", 17/12/2026).
   Monta: Plantão · manchete principal · 2 secundárias · Pregão Hoje (linha do tempo com filtros) · Nota do Antenor ·
   próximo evento · blocos por tema · Assista. Regras:
   - nada inventado: bloco sem dado real fica escondido ("Reação indisponível", "Não disponível");
   - a reação é "movimento observado depois da notícia", nunca causa; Ibovespa à vista não é WIN, dólar comercial não é WDO;
   - só título, fonte, horário e link da matéria original (nada de texto ou foto de terceiros);
   - a Nota do Antenor vem só de data/notas.json (escrita ou aprovada por ele). */
(function () {
    const $ = id => document.getElementById(id);
    if (!$('ed') || !window.LX) return;
    const esc = LX.esc, TZ = 'America/Sao_Paulo';
    const AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json';
    const hojeISO = () => LX.iso(LX.todayBRT());
    const pct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + LX.num(Math.abs(v), 2) + '%';
    const corV = v => v > 0 ? 'lx-ed-pos' : v < 0 ? 'lx-ed-neg' : '';
    const hmDe = iso => { try { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).replace(':', 'h'); } catch (_) { return ''; } };
    const diaDe = iso => { try { return new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ }); } catch (_) { return ''; } };
    const ST = { noticias: null, notas: null, destaque: null, cal: null, videos: null, filtro: 'todos', vistos: null };

    /* ---------- classificação temática ---------- */
    const GLOBAL = /\b(EUA|Estados Unidos|Fed|Powell|Trump|China|Europa|BCE|Japão|BoJ|BoE|Wall Street|Nasdaq|S&P|Dow|Treasur|petróleo|brent|ouro|OPEP|Rússia|Ucrânia|Oriente Médio)\b/i;
    const INGLES = /\b(the|of|and|to|in|as|for|with)\b/i;
    const FONTES_EN = /^(CNBC|Reuters|Bloomberg|Financial Times|FT|WSJ|Wall Street Journal|MarketWatch|AP|Associated Press)$/i;
    const emIngles = n => FONTES_EN.test((n.fonte || '').trim()) || (INGLES.test(n.titulo || '') && !/[ãõçéáíóúâêô]/i.test(n.titulo || ''));
    // selo de idioma: a matéria original é em inglês (o título fica como na fonte, sem tradução automática)
    const seloEN = n => n.en ? '<span class="lx-ed-idioma" title="Matéria original em inglês">EN</span> ' : '';
    const T_JUROS = /\b(DIs?|juros|Selic|Copom|curva|infla[cç][aã]o|IPCA|IGP|Focus|Gal[ií]polo|Banco Central|fiscal|Or[cç]amento|LDO|arcabou[cç]o|d[ií]vida p[uú]blica|Tesouro)\b/i;
    const T_DOLAR = /\b(d[oó]lar|c[aâ]mbio|real|PTAX|moeda)\b/i;
    const T_BOLSA = /\b(Ibovespa|bolsa|B3|a[cç][oõ]es)\b/i;
    function tema(n) {
        const a = n.ativos || [];
        if (n.tickers && n.tickers.length) return { k: 'empresas', rot: 'Empresas' };
        if (/\bIbovespa\b/i.test(n.titulo) && !emIngles(n)) return { k: 'bolsa', rot: 'Bolsa brasileira' };
        if (GLOBAL.test(n.titulo) || emIngles(n)) return { k: 'global', rot: 'Mercados globais' };
        // v3.1: o assunto do título decide antes da lista de ativos (notícia de DI marcada também com WDO é de juros)
        if (T_JUROS.test(n.titulo)) return { k: 'juros', rot: 'Juros & Macro' };
        if (T_DOLAR.test(n.titulo)) return { k: 'dolar', rot: 'Dólar & Câmbio' };
        if (T_BOLSA.test(n.titulo)) return { k: 'bolsa', rot: 'Bolsa brasileira' };
        if (a.includes('DI') && !a.includes('WIN')) return { k: 'juros', rot: 'Juros & Macro' };
        if (a.includes('WDO')) return { k: 'dolar', rot: 'Dólar & Câmbio' };
        if (a.includes('WIN')) return { k: 'bolsa', rot: 'Bolsa brasileira' };
        return { k: 'juros', rot: 'Juros & Macro' };
    }
    // reação medida pelo robô de notícias (30 min após a publicação, barras de 5 min do Yahoo)
    // série preferencial pela categoria (v3.1): Dólar & Câmbio → USD/BRL, Bolsa → Ibovespa; nas demais, o ativo ligado à notícia
    function reacao(n) {
        const a = n.ativos || [], k = tema(n).k, prefDolar = k === 'dolar' || (k !== 'bolsa' && a.includes('WDO') && !a.includes('WIN'));
        const ib = typeof n.ibov30 === 'number' ? n.ibov30 : null, us = typeof n.dolar30 === 'number' ? n.dolar30 : null;
        if (prefDolar && us != null) return { ativo: 'USD/BRL', nome: 'Dólar comercial', v: us, serie: 'dolar' };
        if (ib != null) return { ativo: 'IBOV', nome: 'Ibovespa', v: ib, serie: 'ibov' };
        if (us != null) return { ativo: 'USD/BRL', nome: 'Dólar comercial', v: us, serie: 'dolar' };
        return null;
    }
    const norm = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3);
    function dedup(lista) {
        const out = [];
        for (const n of lista) {
            const a = new Set(norm(n.titulo)); if (!a.size) continue;
            const rep = out.some(o => { const b = o._p; let c = 0; a.forEach(w => { if (b.has(w)) c++; }); return c / Math.min(a.size, b.size) >= 0.6; });
            if (!rep) { n._p = a; out.push(n); }
        }
        return out;
    }

    /* ---------- dados ---------- */
    // junta as três listas do robô: marcadores do pregão (com reação medida), as mais recentes e as do dia
    function noticias() {
        const d = ST.noticias; if (!d) return { lista: [], data: null };
        const m = d.mercado || {}, data = m.data || null, porT = new Map();
        const add = (n, quando) => { if (!n || !n.titulo || !n.url) return; const k = n.titulo.trim(); const v = porT.get(k) || {}; porT.set(k, Object.assign({}, n, v, { quando: v.quando || quando })); };
        (m.marcadores || []).forEach(x => add(x, data && x.hora ? `${data}T${x.hora}:00-03:00` : null));
        (d.noticias || []).forEach(x => add(x, x.publicado));
        (d.hoje || []).forEach(x => add(x, x.publicado));
        const lista = [...porT.values()].filter(n => n.quando).map(n => Object.assign(n, { t: new Date(n.quando).getTime(), tema: tema(n), reac: reacao(n), en: emIngles(n) }))
            .sort((a, b) => b.t - a.t);
        return { lista: dedup(lista), data };
    }
    // relevância para quem opera WIN, WDO e DI: impacto, mercados ligados, atualidade e (só como desempate) o movimento observado
    // assuntos que mexem no pregão de WIN, WDO e DI pesam mais; matérias de comportamento ou de marca pesam menos
    const MACRO = /\b(Ibovespa|bolsa|d[oó]lar|c[aâ]mbio|juros|DI|Copom|Selic|infla[cç][aã]o|IPCA|IGP|PIB|Focus|Galípolo|Banco Central|BC|Fed|Powell|payroll|Treasur|fiscal|arcabouço|LDO|Or[cç]amento|Haddad|Durigan|d[ií]vida|tarifa|petr[oó]leo)\b/i;
    const LEVE = /(divers[ai]|ranking|promo[cç]|Datafolha|lista d|curiosidade|celebridade|novela|futebol|carreira|LinkedIn)/i;
    // pesos da curadoria v3.1: 30% relevância para WIN/WDO/DI · 25% importância · 20% atualidade · 15% fonte (português primeiro)
    // · 10% diversidade (aplicada na escolha das secundárias). Matéria leve perde ponto; o movimento observado só desempata.
    const FONTES_PT = /^(Valor|InfoMoney|Estadão|Folha|Agência Brasil|CNN Brasil|Money Times|Exame|O Globo|G1|Broadcast)$/i;
    function nota(n, agora) {
        const h = Math.max(0, (agora - n.t) / 36e5);
        const liga = Math.min(2, (n.ativos || []).filter(a => /WIN|WDO|DI/.test(a)).length);
        const rel = Math.min(1, liga * 0.3 + (MACRO.test(n.titulo) ? 0.4 : 0));
        const mov = n.reac ? Math.min(1, Math.abs(n.reac.v) / 0.4) : 0;
        const imp = Math.min(1, (n.impacto === 'alto' ? 0.85 : n.impacto === 'medio' ? 0.55 : 0.25) + mov * 0.15);
        const atual = Math.exp(-h / 8);
        const fonte = n.en ? 0.2 : FONTES_PT.test((n.fonte || '').trim()) ? 1 : 0.7;
        const ajuste = (LEVE.test(n.titulo) ? -0.5 : 0) - (n.tema.k === 'empresas' && !MACRO.test(n.titulo) ? 0.1 : 0);
        return 0.30 * rel + 0.25 * imp + 0.20 * atual + 0.15 * fonte + ajuste;
    }

    /* ---------- gráfico da manchete: série de 5 min do ativo medido, com a marca da publicação ---------- */
    function grafico(n) {
        const r = n.reac, d = ST.noticias && ST.noticias.mercado; if (!r || !d) return '';
        const s = d[r.serie]; if (!s || !Array.isArray(s.pontos) || diaDe(n.quando) !== d.data) return '';
        const t2m = x => { const [h, m] = x.split(':').map(Number); return h * 60 + m; };
        const tp = t2m(hmDe(n.quando).replace('h', ':')), pts = s.pontos.filter(p => p && isFinite(p[1])).map(p => [t2m(p[0]), p[1]])
            .filter(p => p[0] >= tp - 45 && p[0] <= tp + 75);
        if (pts.length < 6 || !pts.some(p => p[0] <= tp) || !pts.some(p => p[0] >= tp + 30)) return '';
        // desenha na largura real do bloco (1 unidade = 1 px): textos de 11–12 px de verdade; altura 190 (165 no celular)
        const larg = ($('ed-lead') && $('ed-lead').clientWidth) || 560, cel = window.innerWidth < 768;
        const W = Math.max(280, Math.round(larg - 24)), H = cel ? 165 : 190, L = 4, R = 4, T = 20, B = 24, x0 = pts[0][0], x1 = pts[pts.length - 1][0];
        const vs = pts.map(p => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.12 || hi * 0.0005;
        const X = m => L + (m - x0) / Math.max(1, x1 - x0) * (W - L - R), Y = v => T + (hi + pad - v) / (hi - lo + 2 * pad) * (H - T - B);
        const linha = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
        const hm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}h${String(m % 60).padStart(2, '0')}`;
        // ponto da série no momento da publicação (último ponto até a publicação)
        const pp = pts.filter(p => p[0] <= tp).pop(), xp = X(tp), perto = (xp - L < 48) || (W - R - xp < 48);
        const anc = xp > W - 90 ? 'end' : 'start', dx = anc === 'end' ? -6 : 6;
        return `<figure class="lx-ed-graf"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(r.nome)} de ${hm(x0)} a ${hm(x1)}, com a marca da publicação às ${hm(tp)}">
            <rect x="${xp.toFixed(1)}" y="${T}" width="${(X(tp + 30) - xp).toFixed(1)}" height="${H - T - B}" class="lx-ed-graf-janela"/>
            <line x1="${xp.toFixed(1)}" x2="${xp.toFixed(1)}" y1="${T - 4}" y2="${H - B}" class="lx-ed-graf-marca"/>
            <path d="${linha}" class="lx-ed-graf-linha" fill="none"/>
            ${pp ? `<circle cx="${X(pp[0]).toFixed(1)}" cy="${Y(pp[1]).toFixed(1)}" r="4" class="lx-ed-graf-pt"/>` : ''}
            <text x="${(xp + dx).toFixed(1)}" y="${T - 8}" text-anchor="${anc}" class="lx-ed-graf-txt">notícia</text>
            <text x="${L}" y="${H - 6}" class="lx-ed-graf-eixo">${hm(x0)}</text>
            ${perto ? '' : `<text x="${xp.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="lx-ed-graf-eixo lx-ed-graf-eixo-pub">${hm(tp)}</text>`}
            <text x="${W - R}" y="${H - 6}" text-anchor="end" class="lx-ed-graf-eixo">${hm(x1)}</text></svg>
            <figcaption>${esc(r.nome)} · barras de 5 min (Yahoo Finance, atraso de ~15 min) · faixa = 30 min após a publicação</figcaption></figure>`;
    }

    const fonteLink = n => `<a href="${esc(n.url)}" target="_blank" rel="noopener nofollow" class="lx-ed-fonte">${esc(n.fonte || 'Fonte')}<span class="sr-only"> (abre a matéria original)</span> ↗</a>`;
    function reacaoTxt(n, longo) {
        const r = n.reac, idade = (Date.now() - n.t) / 6e4;
        if (r) return `<span class="lx-ed-reac"><span class="lx-ed-reac-at">${r.ativo}</span> <strong class="${corV(r.v)}">${pct(r.v)}</strong> <span>${longo ? 'nos 30 min após a publicação' : 'em 30 min'}</span></span>`;
        if (!longo) return '';
        if (idade < 35 && idade >= 0 && LX.sessionStatus && LX.sessionStatus('b3').state === 'open') return '<span class="lx-ed-reac lx-ed-reac-off">Reação em acompanhamento</span>';
        const hm = n.quando ? +hmDe(n.quando).replace('h', '') : null, foraPregao = hm != null && (hm < 1000 || hm > 1755) || !LX.isBusinessDay(new Date(n.t));
        return `<span class="lx-ed-reac lx-ed-reac-off">${foraPregao ? 'Publicada fora do pregão: sem reação medida' : 'Reação indisponível'}</span>`;
    }

    /* ---------- manchete principal + secundárias ---------- */
    function capa() {
        const { lista } = noticias(), agora = Date.now();
        if (!lista.length) { $('ed-lead').innerHTML = '<p class="lx-ed-carregando">A cobertura volta com as primeiras notícias da manhã.</p>'; $('ed-sec').innerHTML = ''; return []; }
        const recentes = lista.filter(n => agora - n.t < 30 * 36e5);
        const base = recentes.length >= 3 ? recentes : lista;
        let lead = null;
        const fx = ST.destaque && ST.destaque.fixada;
        if (fx && fx.titulo && fx.url && (!fx.ate || new Date(fx.ate).getTime() > agora)) lead = Object.assign({ fixada: true, t: fx.quando ? new Date(fx.quando).getTime() : agora, quando: fx.quando, ativos: fx.ativos || [] }, fx, { tema: tema(fx), reac: null });
        const ord = base.slice().sort((a, b) => nota(b, agora) - nota(a, agora));
        if (!lead) lead = ord.find(n => !n.en) || ord[0];
        // secundárias: até 3, cada uma de uma categoria diferente da manchete e entre si (+10% de diversidade);
        // a terceira só entra se for forte (nota ≥ 60% da manchete), para não encher a capa
        const g = grafico(lead), temGraf = !!g;
        const sec = [], usados = new Set([lead.tema.k]);
        const resto = ord.filter(n => n !== lead && n.titulo !== lead.titulo && !LEVE.test(n.titulo));
        while (sec.length < 3) {
            const cand = resto.filter(n => !sec.includes(n)).map(n => ({ n, v: nota(n, agora) + (usados.has(n.tema.k) ? 0 : 0.10) - (n.en ? 0.05 : 0) }))
                .filter(c => !usados.has(c.n.tema.k)).sort((a, b) => b.v - a.v)[0];
            if (!cand) break;
            // terceira secundária só quando há espaço (manchete com gráfico) e conteúdo forte
            if (sec.length === 2 && (!temGraf || cand.v < nota(lead, agora) * 0.6)) break;
            sec.push(cand.n); usados.add(cand.n.tema.k);
        }
        if (sec.length < 2) resto.filter(n => !sec.includes(n)).slice(0, 2 - sec.length).forEach(n => sec.push(n));
        $('ed-lead').innerHTML = `<span class="lx-ed-cat">${lead.fixada ? 'Destaque do editor · ' : 'Destaque · '}${esc(lead.tema.rot)}</span>
            <h2 class="lx-ed-manchete">${seloEN(lead)}<a href="${esc(lead.url)}" target="_blank" rel="noopener nofollow">${esc(lead.titulo)}</a></h2>
            <p class="lx-ed-meta"><time datetime="${esc(lead.quando || '')}">${hmDe(lead.quando)}${diaDe(lead.quando) !== hojeISO() ? ' de ' + LX.brShort(new Date(lead.quando)) : ''}</time> · ${fonteLink(lead)}${(lead.ativos || []).length ? ' · ' + lead.ativos.map(a => `<span class="lx-ed-tag">${esc(a)}</span>`).join(' ') : ''}</p>
            <div class="lx-ed-reacbox">${reacaoTxt(lead, true)}${lead.reac ? '<p>Movimento observado depois da notícia; pode refletir outros acontecimentos do mercado.</p>' : ''}</div>${g || '<div id="ed-fech" hidden></div>'}`;
        $('ed-sec').className = 'lx-ed-sec lx-ed-sec-' + sec.length;
        $('ed-sec').innerHTML = sec.map(n => `<article class="lx-ed-secn"><span class="lx-ed-cat">${esc(n.tema.rot)}</span>
            <h3 class="lx-ed-titulo">${seloEN(n)}<a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a></h3>
            <p class="lx-ed-meta">${hmDe(n.quando)} · ${fonteLink(n)}</p>${reacaoTxt(n, false) ? `<p class="lx-ed-meta">${reacaoTxt(n, false)}</p>` : ''}</article>`).join('')
            + '<a href="hoje.html" class="lx-ed-mais">Mais notícias →</a>';
        ST.capa = new Set([lead, ...sec].map(n => n.titulo));
        return [lead, ...sec];
    }

    /* ---------- Fechamento do dia: fora do pregão, no lugar do gráfico da notícia ----------
       Mesmos números e série do Painel do pregão e da faixa do topo (LX.mesaAtivo), para tudo bater. */
    function spark(d, W, H) {
        const pts = (d.pontos || []).filter(p => p && isFinite(p[1])); if (pts.length < 6) return '';
        const vs = pts.map(p => p[1]).concat(d.anterior ? [d.anterior] : []), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.1 || hi * 0.0005;
        const X = i => 2 + i / (pts.length - 1) * (W - 4), Y = v => 4 + (hi + pad - v) / (hi - lo + 2 * pad) * (H - 8);
        const cor = d.var > 0 ? 'lx-ed-pos' : d.var < 0 ? 'lx-ed-neg' : '';
        const base = d.anterior ? `<line x1="0" x2="${W}" y1="${Y(d.anterior).toFixed(1)}" y2="${Y(d.anterior).toFixed(1)}" class="lx-ed-fech-base" vector-effect="non-scaling-stroke"/>` : '';
        return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" preserveAspectRatio="none" class="lx-ed-fech-svg">${base}<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')}" class="lx-ed-fech-linha ${cor}" fill="none" vector-effect="non-scaling-stroke"/></svg>`;
    }
    function fechamento(tent) {
        const el = $('ed-fech'); if (!el) return;
        const e = LX.estadoMercado(); if (e.fase === 'aberto') { el.hidden = true; return; }
        const ib = LX.mesaAtivo && LX.mesaAtivo('IBOV'), us = LX.mesaAtivo && LX.mesaAtivo('USDBRL');
        const ok = x => x && x.preco != null && Array.isArray(x.pontos) && x.pontos.length >= 6;
        if (!ok(ib) && !ok(us)) { if ((tent || 0) < 10) setTimeout(() => fechamento((tent || 0) + 1), 1000); return; }
        const dia = (ok(ib) ? ib : us).data, dd = dia ? LX.parseISO(dia) : null;
        const larg = Math.max(120, Math.round(((el.parentElement && el.parentElement.clientWidth) || 480) / 2 - 40));
        const item = (nome, d, txt) => ok(d) ? `<div class="lx-ed-fech-it"><span class="lx-ed-fech-nome">${nome}</span>
            <strong class="lx-ed-fech-val">${txt}</strong> <span class="lx-ed-fech-var ${corV(d.var)}">${d.var != null ? pct(d.var) : ''}</span>
            ${spark(d, larg, 56)}</div>` : '';
        el.innerHTML = `<h3 class="lx-ed-h3">Fechamento${dd ? ` de ${LX.weekday(dd)} ${LX.brShort(dd)}` : ''}</h3>
            <div class="lx-ed-fech-grade">${item('Ibovespa', ib, ok(ib) ? LX.num(ib.preco, 0) + ' pts' : '')}${item('Dólar comercial', us, ok(us) ? 'R$ ' + LX.num(us.preco, 4) : '')}</div>
            <p class="lx-ed-meta">Variação e linha tracejada: fechamento anterior · barras de 5 min (Yahoo Finance) · <a href="#mesa" class="lx-ed-fonte">Painel do pregão</a></p>`;
        el.hidden = false;
    }

    /* ---------- Pregão Hoje ---------- */
    function linha() {
        const { lista, data } = noticias(), f = ST.filtro, capaT = ST.capa || new Set();
        const doDia = lista.filter(n => diaDe(n.quando) === (data || hojeISO()) || Date.now() - n.t < 18 * 36e5);
        const elegiveis = doDia.filter(n => !LEVE.test(n.titulo) && (f === 'todos' || (n.ativos || []).includes(f)));
        const semCapa = elegiveis.filter(n => !capaT.has(n.titulo));
        const ver = (semCapa.length >= 4 ? semCapa : elegiveis).slice(0, 6);
        const pregaoDia = data && data !== hojeISO() ? `Pregão de ${LX.weekday(LX.parseISO(data))} ${LX.brShort(LX.parseISO(data))} · ` : '';
        $('ph-sub').textContent = `${pregaoDia}notícias que costumam mexer em WIN, WDO e DI · horário de Brasília`;
        $('ph-lista').innerHTML = ver.length ? ver.map(n => `<li><time datetime="${esc(n.quando)}">${hmDe(n.quando).replace('h', ':')}</time><div>
            <a href="${esc(n.url)}" target="_blank" rel="noopener nofollow" class="lx-ed-tl-tit">${seloEN(n)}${esc(n.titulo)}</a>
            <p class="lx-ed-meta">${esc(n.fonte || '')}${(n.ativos || []).length ? ' · ' + n.ativos.map(a => `<span class="lx-ed-tag">${esc(a)}</span>`).join(' ') : ''}${n.reac ? ' · ' + reacaoTxt(n, false) : ''}</p></div></li>`).join('')
            : `<li class="lx-ed-vazio">Nenhuma notícia ${f === 'todos' ? '' : 'ligada a ' + f + ' '}nas últimas horas.</li>`;
        // avisa quando chegam notícias novas, sem empurrar o que a pessoa está lendo
        const ids = doDia.map(n => n.titulo);
        if (ST.vistos === null) ST.vistos = new Set(ids);
        return ids.filter(t => !ST.vistos.has(t)).length;
    }
    document.querySelectorAll('#pregao-hoje [data-f]').forEach(b => b.addEventListener('click', () => {
        ST.filtro = b.dataset.f; document.querySelectorAll('#pregao-hoje [data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); linha();
    }));
    $('ph-novas').addEventListener('click', () => { ST.vistos = null; $('ph-novas').hidden = true; capa(); fechamento(); linha(); });

    /* ---------- Nota do Antenor (só texto dele) ---------- */
    function notaAntenor() {
        const n = ST.notas && (ST.notas.notas || [])[0], el = $('ed-nota');
        if (!n || !n.texto) { el.hidden = true; return; }
        const dia = LX.parseISO(n.data);
        el.innerHTML = `<div class="lx-ed-nota-av" aria-hidden="true">${n.foto ? `<img src="${esc(n.foto)}" alt="" width="56" height="56">` : 'AN'}</div><div>
            <h2 id="ed-nota-t" class="lx-ed-nota-tit">Nota do Antenor</h2>
            <p class="lx-ed-meta">Antenor Nonato · fundador do Lectnex · <span class="lx-ed-op">Opinião</span></p>
            <blockquote class="lx-ed-nota-txt">${esc(n.texto)}</blockquote>
            <p class="lx-ed-meta"><time datetime="${esc(n.data)}">${LX.weekday(dia)} ${LX.brShort(dia)}${n.hora ? ', ' + esc(n.hora) : ''}</time>${n.data !== hojeISO() ? ' · nota mais recente' : ''}</p></div>`;
        el.hidden = false;
    }

    /* ---------- próximo evento ---------- */
    const quando = e => { const m = /^(\d{1,2})h(\d{2})?/.exec(e.hora || ''); return m ? new Date(`${e.data}T${String(m[1]).padStart(2, '0')}:${m[2] || '00'}:00-03:00`).getTime() : null; };
    // estado da B3 (mesma regra da faixa do Painel do pregão), no alto do bloco "Próximo evento"
    function b3() {
        const e = LX.estadoMercado(), dm = d => `${LX.weekday(d)} ${LX.brShort(d)}`;
        const T = { aberto: ['Aberta', `futuros até ${e.fechaFut}`], pre: e.cedo ? ['Fechada', `abre hoje às ${e.abreFut}`] : ['Pré-abertura', `abre às ${e.abreFut}`], pos: ['Encerrada', `reabre ${dm(e.reabre)}, ${e.abreFut}`], sem: ['Fechada hoje', `${e.motivo ? e.motivo + ' · ' : ''}reabre ${dm(e.reabre)}, ${e.abreFut}`] }[e.fase] || ['—', ''];
        return `<p id="ed-b3" class="lx-ed-b3 lx-ed-b3-${e.cedo ? 'cedo' : e.fase}"><span class="lx-ed-b3-pt" aria-hidden="true"></span>B3 <strong>${T[0]}</strong> · ${esc(T[1])}</p>`;
    }
    function proximo() {
        const evs = ((ST.cal && ST.cal.eventos) || []).map(e => ({ e, t: quando(e) })).filter(x => x.t && x.t > Date.now() && (x.e.importancia || 1) >= 2 && !((x.e.importancia || 1) >= 3 && x.t - Date.now() <= 90 * 6e4)).sort((a, b) => a.t - b.t);  // o que já está no Plantão não se repete aqui
        const x = evs[0], el = $('ed-prox');
        if (!x) { el.innerHTML = b3() + '<h2 id="ed-prox-t" class="lx-ed-h3">Próximo evento</h2><p class="lx-ed-meta">Nenhum dado relevante na agenda dos próximos dias.</p>'; return; }
        const d = new Date(x.t), dia = x.e.data === hojeISO() ? 'hoje' : `${LX.weekday(LX.parseISO(x.e.data))} ${LX.brShort(LX.parseISO(x.e.data))}`;
        el.innerHTML = b3() + `<h2 id="ed-prox-t" class="lx-ed-h3">Próximo evento</h2>
            <p class="lx-ed-prox-ev">${LX.calFlag && LX.calFlag[x.e.pais] || ''} ${esc(x.e.evento)}</p>
            <p class="lx-ed-meta">${dia}, ${esc(x.e.hora)} (Brasília) · consenso: ${x.e.consenso ? esc(x.e.consenso) : 'não disponível'}${x.e.anterior ? ' · anterior: ' + esc(x.e.anterior) : ''}</p>
            <a href="semana/" class="lx-ed-mais">Ver agenda da semana →</a>`;
        void d;
    }

    /* ---------- Plantão: dado forte de hoje (antes, aguardando, publicado) ---------- */
    function plantao() {
        const el = $('ed-plantao'), agora = Date.now();
        const c = ((ST.cal && ST.cal.eventos) || []).map(e => ({ e, t: quando(e) }))
            .filter(x => x.t && (x.e.importancia || 1) >= 3 && x.t - 90 * 6e4 <= agora && agora <= x.t + 3 * 36e5)
            .sort((a, b) => Math.abs(a.t - agora) - Math.abs(b.t - agora))[0];
        if (!c) { el.hidden = true; el.innerHTML = ''; return; }
        const { e, t } = c, saiu = e.resultado != null && e.resultado !== '';
        const estado = saiu ? 'Publicado' : agora < t ? 'Programado' : 'Aguardando o dado';
        const s = Math.max(0, Math.floor((t - agora) / 1000)), cont = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
        const v = (rot, x) => `<div><span class="lx-ed-pl-rot">${rot}</span><strong${x === 'Não disponível' ? ' class="lx-ed-pl-nd"' : ''}>${x}</strong></div>`;
        el.innerHTML = `<div class="lx-ed-pl-cab"><span class="lx-ed-pl-selo">Plantão Lectnex</span><span class="lx-ed-pl-est">${estado}</span></div>
            <div class="lx-ed-pl-corpo"><h2 class="lx-ed-pl-tit">${LX.calFlag && LX.calFlag[e.pais] || ''} ${esc(e.evento)}</h2>
            <div class="lx-ed-pl-vals">${saiu ? v('Resultado', esc(e.resultado)) : agora < t ? v('Tempo para a divulgação', `<span data-pl-cont data-pl-alvo="${t}">${cont}</span>`) : v('Horário programado', esc(e.hora) + ' · aguardando a fonte oficial')}
            ${v('Consenso', e.consenso ? esc(e.consenso) : 'Não disponível')}${v('Anterior', e.anterior ? esc(e.anterior) : 'Não disponível')}</div></div>
            <p class="lx-ed-meta">Horário oficial: ${esc(e.hora)}, Brasília${e.nota ? ' · ' + esc(e.nota) : ''}</p>`;
        el.hidden = false;
    }

    /* ---------- blocos por tema ---------- */
    function temas(usadas) {
        const { lista } = noticias(), fora = new Set(usadas.map(n => n.titulo)), agora = Date.now();
        const T = [['juros', 'Juros & Macro'], ['dolar', 'Dólar & Câmbio'], ['bolsa', 'Bolsa brasileira'], ['global', 'Mercados globais'], ['empresas', 'Empresas']];
        $('ed-temas').innerHTML = T.map(([k, rot]) => {
            const ns = lista.filter(n => n.tema.k === k && !LEVE.test(n.titulo) && !fora.has(n.titulo) && agora - n.t < 36 * 36e5)
                .sort((a, b) => (a.en - b.en) || nota(b, agora) - nota(a, agora)).slice(0, 3);
            if (!ns.length) return '';
            ns.forEach(n => fora.add(n.titulo));
            return `<section class="lx-ed-tema" aria-label="${rot}"><h2 class="lx-ed-h2">${rot}</h2><div class="lx-ed-tema-grade">${ns.map(n => `<article>
                <h3 class="lx-ed-titulo lx-ed-titulo-p">${seloEN(n)}<a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a></h3>
                <p class="lx-ed-meta">${hmDe(n.quando)}${diaDe(n.quando) !== hojeISO() ? ' de ' + LX.brShort(new Date(n.quando)) : ''} · ${fonteLink(n)}</p></article>`).join('')}</div></section>`;
        }).join('');
    }

    /* ---------- Assista ---------- */
    function assista() {
        const eps = ((ST.videos && ST.videos.episodios) || []).slice(0, 3), el = $('ed-assista');
        if (!eps.length) { el.hidden = true; return; }
        const dur = s => s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';
        el.innerHTML = `<div class="lx-ed-tl-head"><h2 id="ed-assista-t" class="lx-ed-h2">Assista · Lex e Tio Beto</h2><a href="https://www.instagram.com/lectnex.oficial/" target="_blank" rel="noopener" class="lx-ed-mais">Todos os episódios →</a></div>
            <p class="lx-ed-meta">Série de educação financeira do Lectnex, um episódio por vez.</p>
            <div class="lx-ed-videos">${eps.map(v => `<figure class="lx-ed-video"><div class="lx-ed-video-tela"><video preload="none" playsinline ${v.capa ? `poster="${esc(v.capa)}"` : ''} src="${esc(v.video)}" aria-label="${esc(v.titulo)}"></video>
                <button type="button" class="lx-ed-play" aria-label="Assistir: ${esc(v.titulo)}"><i class="ph-fill ph-play"></i></button></div>
                <figcaption><strong>${esc(v.titulo)}</strong><span class="lx-ed-meta">${LX.weekday(LX.parseISO(v.data))} ${LX.brShort(LX.parseISO(v.data))}${v.duracao_s ? ' · ' + dur(v.duracao_s) : ''}</span></figcaption></figure>`).join('')}</div>`;
        el.querySelectorAll('.lx-ed-play').forEach(b => b.addEventListener('click', () => {
            const v = b.previousElementSibling; b.remove(); v.controls = true; v.play().catch(() => { });
        }));
        el.hidden = false;
    }

    /* ---------- carregar e atualizar ---------- */
    const pegar = u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject()).catch(() => null);
    const pegarNoticias = () => { const t = Math.floor(Date.now() / 6e4); return pegar(AOVIVO + '?t=' + t).then(n => n || pegar('data/noticias-agora.json?t=' + t)); };
    function tudo() { let usadas = []; try { usadas = capa(); } catch (err) { console.error(err); } try { fechamento(); } catch (err) { console.error(err); } try { linha(); } catch (err) { console.error(err); } notaAntenor(); proximo(); plantao(); temas(usadas); assista(); }
    Promise.all([pegarNoticias().then(n => ST.noticias = n), pegar('data/notas.json').then(n => ST.notas = n), pegar('data/destaque.json').then(n => ST.destaque = n),
                 LX.dados('calendario').then(c => ST.cal = c), pegar('data/videos.json').then(v => ST.videos = v)]).finally(tudo);
    setInterval(() => pegarNoticias().then(n => { if (!n) return; ST.noticias = n; const novas = linha(); const b = $('ph-novas'); if (novas > 0) { b.textContent = `${novas} nova${novas > 1 ? 's' : ''} atualizaç${novas > 1 ? 'ões' : 'ão'} · mostrar`; b.hidden = false; } }), 2 * 6e4);
    // contagem regressiva: só o número muda a cada segundo; o bloco todo é refeito a cada 30 s (entra, muda de estado ou sai)
    setInterval(() => { const c = document.querySelector('[data-pl-cont]'); if (!c) return; const s = Math.max(0, Math.floor((+c.dataset.plAlvo - Date.now()) / 1000)); c.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; if (!s) plantao(); }, 1000);
    setInterval(() => { plantao(); proximo(); }, 30000);
    setInterval(() => LX.dados('calendario', true).then(c => { if (c) { ST.cal = c; proximo(); plantao(); } }), 5 * 6e4);
})();

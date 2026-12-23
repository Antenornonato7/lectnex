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
    // Manchete fixa: a Leitura do Dia que vem pronta no HTML (análise do Lectnex). A notícia automática nunca a substitui;
    // só um destaque fixado à mão (data/destaque.json) passa na frente.
    const LEITURA = (() => { const el = $('ed-lead'); return el && /href="leitura\//.test(el.innerHTML) ? el.innerHTML : null; })();
    const AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json';
    const hojeISO = () => LX.iso(LX.todayBRT());
    const pct = v => (v > 0 ? '+' : v < 0 ? '−' : '') + LX.num(Math.abs(v), 2) + '%';
    const corV = v => v > 0 ? 'lx-ed-pos' : v < 0 ? 'lx-ed-neg' : '';
    const hmDe = iso => { try { return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).replace(':', 'h'); } catch (_) { return ''; } };
    const diaDe = iso => { try { return new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ }); } catch (_) { return ''; } };
    const ST = { noticias: null, notas: null, frases: [], destaque: null, cal: null, videos: null, abertura: null, lidas: null, filtro: 'todos', vistos: null };
    // Notas escritas no PRO (tabela pública site_notas: o site só enxerga o que está publicado). Chave "publishable", feita para o navegador.
    const SB = { url: 'https://eydeezhmozolbjlwbrvv.supabase.co', key: 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56' };
    const botaoPush = txt => `<button type="button" data-lx-push class="hidden lx-ed-push"><i class="ph-bold ph-bell-ringing" aria-hidden="true"></i>${txt}</button>`;
    const ligarPush = () => { try { LX.pushButtons && LX.pushButtons(); } catch (_) { } };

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
        const lista = [...porT.values()].filter(n => n.quando && (!LX.noticiaNaHome || LX.noticiaNaHome(n))).map(n => Object.assign(n, { t: new Date(n.quando).getTime(), tema: tema(n), reac: reacao(n), en: emIngles(n) }))
            .sort((a, b) => b.t - a.t);
        return { lista: dedup(lista), data };
    }
    // relevância para quem opera WIN, WDO e DI: impacto, mercados ligados, atualidade e (só como desempate) o movimento observado
    // assuntos que mexem no pregão de WIN, WDO e DI pesam mais; matérias de comportamento ou de marca pesam menos
    const MACRO = /\b(Ibovespa|bolsa|d[oó]lar|c[aâ]mbio|juros|DI|Copom|Selic|infla[cç][aã]o|IPCA|IGP|PIB|Focus|Galípolo|Banco Central|BC|Fed|Powell|payroll|Treasur|fiscal|arcabouço|LDO|Or[cç]amento|Haddad|Durigan|d[ií]vida|tarifa|petr[oó]leo)\b/i;
    const LEVE = /(divers[ai]|ranking|promo[cç]|Datafolha|lista d|curiosidade|celebridade|novela|futebol|carreira|LinkedIn|recomenda|o que comprar|onde investir|carteira recomendada|a[cç][oõ]es para (comprar|investir)|melhores a[cç][oõ]es)/i;  // matéria de "o que comprar" não vira manchete (o Lectnex não recomenda compra ou venda)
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
        if (!lista.length) { $('ed-lead').innerHTML = LEITURA ? LEITURA + '<div id="ed-fech" hidden></div>' : '<p class="lx-ed-carregando">A cobertura volta com as primeiras notícias da manhã.</p>'; $('ed-sec').innerHTML = ''; return []; }
        const recentes = lista.filter(n => agora - n.t < 30 * 36e5);
        const base = recentes.length >= 3 ? recentes : lista;
        let lead = null;
        const fx = ST.destaque && ST.destaque.fixada;
        if (fx && fx.titulo && fx.url && (!fx.ate || new Date(fx.ate).getTime() > agora)) lead = Object.assign({ fixada: true, t: fx.quando ? new Date(fx.quando).getTime() : agora, quando: fx.quando, ativos: fx.ativos || [] }, fx, { tema: tema(fx), reac: null });
        const ord = base.slice().sort((a, b) => nota(b, agora) - nota(a, agora));
        const usarLeitura = !lead && !!LEITURA;
        if (!lead && !usarLeitura) lead = ord.find(n => !n.en) || ord[0];
        // secundárias: até 3, cada uma de uma categoria diferente da manchete e entre si (+10% de diversidade);
        // a terceira só entra se for forte (nota ≥ 60% da manchete), para não encher a capa
        const g = usarLeitura ? '' : grafico(lead), temGraf = !!g;
        const sec = [], usados = new Set(usarLeitura ? [] : [lead.tema.k]);
        const resto = ord.filter(n => (usarLeitura || (n !== lead && n.titulo !== lead.titulo)) && !LEVE.test(n.titulo));
        while (sec.length < 3) {
            const cand = resto.filter(n => !sec.includes(n)).map(n => ({ n, v: nota(n, agora) + (usados.has(n.tema.k) ? 0 : 0.10) - (n.en ? 0.05 : 0) }))
                .filter(c => !usados.has(c.n.tema.k)).sort((a, b) => b.v - a.v)[0];
            if (!cand) break;
            // terceira secundária só quando há espaço (manchete com gráfico) e conteúdo forte
            if (sec.length === 2 && (!temGraf || cand.v < nota(lead, agora) * 0.6)) break;
            sec.push(cand.n); usados.add(cand.n.tema.k);
        }
        if (sec.length < 2) resto.filter(n => !sec.includes(n)).slice(0, 2 - sec.length).forEach(n => sec.push(n));
        if (usarLeitura) $('ed-lead').innerHTML = LEITURA + '<div id="ed-fech" hidden></div>';
        else $('ed-lead').innerHTML = `<span class="lx-ed-cat">${lead.fixada ? 'Destaque do editor · ' : 'Destaque · '}${esc(lead.tema.rot)}</span>
            <h2 class="lx-ed-manchete">${seloEN(lead)}<a href="${esc(lead.url)}" target="_blank" rel="noopener nofollow">${esc(lead.titulo)}</a></h2>
            <p class="lx-ed-meta"><time datetime="${esc(lead.quando || '')}">${hmDe(lead.quando)}${diaDe(lead.quando) !== hojeISO() ? ' de ' + LX.brShort(new Date(lead.quando)) : ''}</time> · ${fonteLink(lead)}${(lead.ativos || []).length ? ' · ' + lead.ativos.map(a => `<span class="lx-ed-tag">${esc(a)}</span>`).join(' ') : ''}</p>
            <div class="lx-ed-reacbox">${reacaoTxt(lead, true)}${lead.reac ? '<p>Movimento observado depois da notícia; pode refletir outros acontecimentos do mercado.</p>' : ''}</div>${g || '<div id="ed-fech" hidden></div>'}`;
        $('ed-sec').className = 'lx-ed-sec lx-ed-sec-' + sec.length;
        $('ed-sec').innerHTML = sec.map(n => `<article class="lx-ed-secn"><span class="lx-ed-cat">${esc(n.tema.rot)}</span>
            <h3 class="lx-ed-titulo">${seloEN(n)}<a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a></h3>
            <p class="lx-ed-meta">${hmDe(n.quando)} · ${fonteLink(n)}</p>${reacaoTxt(n, false) ? `<p class="lx-ed-meta">${reacaoTxt(n, false)}</p>` : ''}</article>`).join('')
            + '<a href="hoje.html" class="lx-ed-mais">Mais notícias →</a>';
        ST.capa = new Set((usarLeitura ? sec : [lead, ...sec]).map(n => n.titulo));
        return usarLeitura ? sec : [lead, ...sec];
    }

    /* ---------- Fechamento do dia: fora do pregão, no lugar do gráfico da notícia ----------
       Mesmos números e série do Painel do pregão e da faixa do topo (LX.mesaAtivo), para tudo bater. */
    function spark(d, W, H, sessao) { // sessao (min): com o pregão aberto, o eixo vai da 1ª barra até o fim do pregão, e a linha cresce ao longo do dia
        const pts = (d.pontos || []).filter(p => p && isFinite(p[1])); if (pts.length < 6) return '';
        const vs = pts.map(p => p[1]).concat(d.anterior ? [d.anterior] : []), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo) * 0.1 || hi * 0.0005;
        const min = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : NaN; }, t0 = min(pts[0][0]);
        const X = sessao && isFinite(t0) && pts.every(p => isFinite(min(p[0]))) ? (i => 2 + Math.min(1, (min(pts[i][0]) - t0) / sessao) * (W - 4)) : (i => 2 + i / (pts.length - 1) * (W - 4)), Y = v => 4 + (hi + pad - v) / (hi - lo + 2 * pad) * (H - 8);
        const cor = d.var > 0 ? 'lx-ed-pos' : d.var < 0 ? 'lx-ed-neg' : '';
        const base = d.anterior ? `<line x1="0" x2="${W}" y1="${Y(d.anterior).toFixed(1)}" y2="${Y(d.anterior).toFixed(1)}" class="lx-ed-fech-base" vector-effect="non-scaling-stroke"/>` : '';
        return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" preserveAspectRatio="none" class="lx-ed-fech-svg">${base}<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('')}" class="lx-ed-fech-linha ${cor}" fill="none" vector-effect="non-scaling-stroke"/></svg>`;
    }
    // pares que a pessoa pode escolher no bloco "Agora" / "Fechamento" (lembrado no navegador)
    // WIN e WDO não têm série gratuita de 5 min: o Ibovespa é a referência do WIN e o dólar à vista, a do WDO
    const PARES = [
        { id: 'ibov-dolar', rot: 'Ibovespa e dólar', a: ['IBOV', 'USDBRL'] },
        { id: 'petr4-vale3', rot: 'PETR4 e VALE3', a: ['PETR4', 'VALE3'] },
        { id: 'itub4-bbdc4', rot: 'ITUB4 e BBDC4', a: ['ITUB4', 'BBDC4'] },
        { id: 'petr4-prio3', rot: 'PETR4 e PRIO3', a: ['PETR4', 'PRIO3'] }
    ];
    const ATV = {
        IBOV: { nome: 'Ibovespa', txt: d => LX.num(d.preco, 0) + ' pts', sessao: 480 },
        USDBRL: { nome: 'Dólar comercial', txt: d => 'R$ ' + LX.num(d.preco, 4), sessao: 540 }
    };
    const infoAtv = id => ATV[id] || { nome: id, txt: d => 'R$ ' + LX.num(d.preco, 2), sessao: 475, acao: true };
    const PAR_KEY = 'lx-agora-par';
    const parSalvo = () => { try { const v = localStorage.getItem(PAR_KEY); return PARES.find(p => p.id === v) || PARES[0]; } catch (e) { return PARES[0]; } };
    // celular: depois do toque que leva ao gráfico grande, um botão "↑ voltar ao Agora" traz de volta ao bloco da manchete
    let VOLTAR = null;
    function voltarAgora(id) {
        const el = $('ed-fech'); if (!el) return;
        if (!VOLTAR) {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'lx-voltar-agora'; b.hidden = true;
            b.innerHTML = '<span aria-hidden="true">↑</span> voltar ao Agora';
            b.addEventListener('click', () => {
                const calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, alvo = $('ed-fech');
                b.hidden = true;
                if (alvo) { alvo.scrollIntoView({ behavior: calmo ? 'auto' : 'smooth', block: 'center' }); const it = alvo.querySelector(`[data-abrir="${b.dataset.id}"]`) || alvo.querySelector('[data-abrir]'); it && it.focus({ preventScroll: true }); }
                LX.track && LX.track('agora_voltar', {});
            });
            document.body.appendChild(b);
            // some quando o bloco "Agora" volta a aparecer na tela (depois de ter saído dela)
            let saiu = false;
            if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) saiu = true; else if (saiu && !b.hidden) b.hidden = true; })).observe(el);
            VOLTAR = { b, zera: () => { saiu = false; } };
        }
        VOLTAR.zera(); VOLTAR.b.dataset.id = id; VOLTAR.b.hidden = false;
    }
    function fechamento(tent) {
        const el = $('ed-fech'); if (!el) return;
        // durante o pregão vira "Agora": o mesmo bloco com a série de hoje, para a manchete não deixar espaço vazio
        const aberto = LX.estadoMercado().fase === 'aberto', hoje = LX.iso(LX.todayBRT());
        const ok = x => x && x.preco != null && Array.isArray(x.pontos) && x.pontos.length >= 6 && (!aberto || x.data === hoje);
        const pega = id => LX.mesaAtivo && LX.mesaAtivo(id);
        const escolhido = parSalvo();
        let par = escolhido, ds = par.a.map(pega);
        // par escolhido sem dados agora (ex.: ações antes das 10h): mostra Ibovespa e dólar e avisa
        const caiu = !ds.some(ok) && par !== PARES[0];
        if (caiu) { par = PARES[0]; ds = par.a.map(pega); }
        if (!ds.some(ok)) { el.hidden = true; if ((tent || 0) < 10) setTimeout(() => fechamento((tent || 0) + 1), aberto ? 3e4 : 1000); return; }
        const dia = ds.find(ok).data, dd = dia ? LX.parseISO(dia) : null;
        const hora = ds.filter(ok).map(d => d.pontos[d.pontos.length - 1][0]).sort().pop();
        const larg = Math.max(120, Math.round(((el.parentElement && el.parentElement.clientWidth) || 480) / 2 - 40));
        const item = (id, d) => { if (!ok(d)) return ''; const i = infoAtv(id);
            return `<button type="button" class="lx-ed-fech-it lx-ed-abrir" data-abrir="${id}" aria-label="${i.nome}: abrir o gráfico grande no Painel do pregão"><span class="lx-ed-fech-nome">${i.nome}${d.prov ? ' ' + LX.seloProvisorio() : ''}</span>
            <strong class="lx-ed-fech-val">${i.txt(d)}</strong> <span class="lx-ed-fech-var ${corV(d.var)}">${d.var != null ? pct(d.var) : ''}</span>
            ${spark(d, larg, 56, aberto ? i.sessao : 0)}<span class="lx-ed-fech-ver" aria-hidden="true">ver gráfico grande ↓</span></button>`; };
        const temAcao = par.a.some(id => infoAtv(id).acao), us = par.a.includes('USDBRL') ? ds[par.a.indexOf('USDBRL')] : null;
        const botoes = PARES.map(p => `<button type="button" class="lx-ed-par" data-par="${p.id}" aria-pressed="${p === escolhido}">${p.rot}</button>`).join('');
        el.innerHTML = `<h3 class="lx-ed-h3">${aberto ? `Agora · pregão de hoje${hora ? ' até ' + hora.replace(':', 'h') : ''}` : `Fechamento${dd ? ` de ${LX.weekday(dd)} ${LX.brShort(dd)}` : ''}`}</h3>
            <div class="lx-ed-pares" role="group" aria-label="Escolher o que aparece aqui">${botoes}</div>
            <div class="lx-ed-fech-grade">${par.a.map((id, k) => item(id, ds[k])).join('')}</div>
            <p class="lx-ed-meta">${caiu ? `${escolhido.rot} ainda sem barras hoje; por enquanto, Ibovespa e dólar · ` : ''}Variação e linha tracejada: fechamento anterior · barras de 5 min (Yahoo Finance${aberto ? (temAcao ? ', ações com atraso de ~30 min; atualiza sozinho' : ', atraso de ~15 min; atualiza sozinho') : ''})${us && us.prov ? ' · dólar provisório: o fechamento oficial chega com a Leitura do Dia' : ''}${par === PARES[0] ? ' · referência do WIN e do WDO' : ''} · <a href="#mesa" class="lx-ed-fonte">Painel do pregão</a></p>`;
        if (!el.dataset.pares) {
            el.dataset.pares = '1';
            el.addEventListener('click', ev => {
                const a = ev.target.closest('[data-abrir]');
                if (a) { if (LX.mesaAbrir && LX.mesaAbrir(a.dataset.abrir)) { LX.track && LX.track('agora_abrir', { id: a.dataset.abrir }); voltarAgora(a.dataset.abrir); } return; }
                const b = ev.target.closest('[data-par]'); if (!b) return;
                try { localStorage.setItem(PAR_KEY, b.dataset.par); } catch (e) { }
                LX.track && LX.track('agora_par', { id: b.dataset.par });
                fechamento();
            });
        }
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
        const todas = (ST.notas && ST.notas.notas) || [], n = todas[0], el = $('ed-nota');
        if (!n || !n.texto) { el.hidden = true; return; }
        const dia = LX.parseISO(n.data);
        el.innerHTML = `<div class="lx-ed-nota-av" aria-hidden="true">${n.foto ? `<img src="${esc(n.foto)}" alt="" width="56" height="56">` : 'AN'}</div><div>
            <h2 id="ed-nota-t" class="lx-ed-nota-tit">Nota do Antenor</h2>
            <p class="lx-ed-meta">Antenor Nonato · fundador do Lectnex · <span class="lx-ed-op">Opinião</span></p>
            <blockquote class="lx-ed-nota-txt">${esc(n.texto)}</blockquote>
            <p class="lx-ed-meta"><time datetime="${esc(n.data)}">${LX.weekday(dia)} ${LX.brShort(dia)}${n.hora ? ', ' + esc(n.hora) : ''}</time>${n.data !== hojeISO() ? ' · nota mais recente' : ''}</p>
            ${todas.length > 1 ? `<details class="lx-ed-nota-hist"><summary>Notas anteriores (${Math.min(todas.length - 1, 5)})</summary>${todas.slice(1, 6).map(x => { const d = LX.parseISO(x.data); return `<p><span class="lx-ed-meta">${LX.weekday(d)} ${LX.brShort(d)}</span> ${esc(x.texto)}</p>`; }).join('')}</details>` : ''}</div>`;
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
    // celular: a linha da B3 sobe para o topo (#ed-estado), acima do Plantão e da manchete; no computador fica no alto do "Próximo evento"
    const CEL = matchMedia('(max-width: 767px)');
    function estadoNoTopo() {
        const el = $('ed-estado'); if (!el) return false;
        if (!CEL.matches) { el.hidden = true; el.innerHTML = ''; return false; }
        const ab = $('ed-abertura'), temAb = ab && !ab.hidden;
        el.innerHTML = b3().replace('</p>', temAb ? ' <a href="#ed-abertura" class="lx-ed-b3-ab" aria-label="Ir para a Abertura em 1 minuto">Abertura ↓</a></p>' : '</p>');
        el.hidden = false; return true;
    }
    function proximo() {
        const evs = ((ST.cal && ST.cal.eventos) || []).map(e => ({ e, t: quando(e) })).filter(x => x.t && x.t > Date.now() && (x.e.importancia || 1) >= 2 && !((x.e.importancia || 1) >= 3 && x.t - Date.now() <= 90 * 6e4)).sort((a, b) => a.t - b.t);  // o que já está no Plantão não se repete aqui
        const x = evs[0], el = $('ed-prox'), topo = estadoNoTopo() ? '' : b3();
        if (!x) { el.innerHTML = topo + '<h2 id="ed-prox-t" class="lx-ed-h3">Próximo evento</h2><p class="lx-ed-meta">Nenhum dado relevante na agenda dos próximos dias.</p>'; return; }
        const d = new Date(x.t), dia = x.e.data === hojeISO() ? 'hoje' : `${LX.weekday(LX.parseISO(x.e.data))} ${LX.brShort(LX.parseISO(x.e.data))}`;
        el.innerHTML = topo + `<h2 id="ed-prox-t" class="lx-ed-h3">Próximo evento</h2>
            <p class="lx-ed-prox-ev">${LX.calFlag && LX.calFlag[x.e.pais] || ''} ${esc(x.e.evento)}</p>
            <p class="lx-ed-meta">${dia}, ${esc(x.e.hora)} (Brasília) · consenso: ${x.e.consenso ? esc(x.e.consenso) : 'não disponível'}${x.e.anterior ? ' · anterior: ' + esc(x.e.anterior) : ''}</p>
            <a href="semana/" class="lx-ed-mais">Ver agenda da semana →</a>${(x.e.importancia || 1) >= 3 ? botaoPush('Avisar 5 min antes') : ''}`;
        void d; ligarPush();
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
        // no celular os rótulos e valores longos têm versão curta (.lx-ed-cel), para o Plantão não empurrar a manchete para fora da primeira tela
        const dois = (pc, cel) => `<span class="lx-ed-pc">${pc}</span><span class="lx-ed-cel">${cel}</span>`;
        const v = (rot, x, curto) => `<div><span class="lx-ed-pl-rot">${curto ? dois(rot, curto) : rot}</span><strong${x === 'Não disponível' ? ' class="lx-ed-pl-nd"' : ''}>${x === 'Não disponível' ? dois(x, '—') : x}</strong></div>`;
        el.innerHTML = `<div class="lx-ed-pl-cab"><span class="lx-ed-pl-selo">Plantão Lectnex</span><span class="lx-ed-pl-est">${estado}</span></div>
            <div class="lx-ed-pl-corpo"><h2 class="lx-ed-pl-tit">${LX.calFlag && LX.calFlag[e.pais] || ''} ${esc(e.evento)}</h2>
            <div class="lx-ed-pl-vals">${saiu ? v('Resultado', esc(e.resultado)) : agora < t ? v('Tempo para a divulgação', `<span data-pl-cont data-pl-alvo="${t}">${cont}</span>`, 'Faltam') : v('Horário programado', esc(e.hora) + '<span class="lx-ed-pc"> · aguardando a fonte oficial</span>', 'Horário')}
            ${v('Consenso', e.consenso ? esc(e.consenso) : 'Não disponível')}${v('Anterior', e.anterior ? esc(e.anterior) : 'Não disponível')}</div></div>
            <p class="lx-ed-meta lx-ed-pl-meta">Horário oficial: ${esc(e.hora)}, Brasília${e.nota ? ' · ' + esc(e.nota) : ''}</p>${saiu ? '' : botaoPush('Avisar no celular 5 min antes dos próximos dados')}`;
        el.hidden = false; ligarPush();
    }

    /* ---------- Abertura em 1 minuto: dias de pregão, das 7h30 às 10h30 (o robô atualiza o exterior às 8h40) ---------- */
    function abertura() {
        const el = $('ed-abertura'); if (!el) return;
        const forcar = /[?&]abertura=1\b/.test(location.search), e = LX.estadoMercado(), hoje = hojeISO(), min = e.minAgora;
        if (!forcar && !(LX.isBusinessDay(LX.todayBRT()) && min >= 450 && min < 630)) { el.hidden = true; el.innerHTML = ''; return; }
        const A = ST.abertura && ST.abertura.data === hoje ? ST.abertura : (forcar ? ST.abertura : null);
        const ex = (A && A.exterior || []).filter(x => x && x.var != null);
        const evs = ((ST.cal && ST.cal.eventos) || []).filter(x => x.data === hoje && (x.importancia || 1) >= 2)
            .map(x => ({ x, t: quando(x) || 0 })).sort((a, b) => a.t - b.t).slice(0, 4);
        const w = LX.upcomingWIN(1)[0], dd = LX.upcomingWDO(2), d = dd[0].du <= 1 ? dd[1] : dd[0];
        const rol = [];
        if (dd[0].du <= 5) rol.push(`${dd[0].du <= 1 ? 'hoje é o último pregão do ' + dd[0].code : `faltam ${dd[0].du} pregões para o vencimento do ${dd[0].code}`}`);
        if (w.du <= 5) rol.push(`faltam ${w.du} pregões para o vencimento do ${w.code}`);
        const frase = (ST.frases || []).find(f => f.data === hoje);
        const dia = LX.todayBRT(), hora = A && A.gerado_em ? hmDe(A.gerado_em) : null;
        el.innerHTML = `<div class="lx-ed-ab-cab"><h2 id="ed-ab-t" class="lx-ed-ab-selo">Abertura em 1 minuto</h2><span class="lx-ed-meta">${LX.weekday(dia)} ${LX.brShort(dia)}${hora ? ` · exterior às ${hora}` : ''} · ${e.fase === 'aberto' ? 'B3 aberta' : `B3 abre às ${e.abreFut}`}</span></div>
            <div class="lx-ed-ab-grade">
            ${ex.length ? `<div><h3 class="lx-ed-h3">De madrugada</h3><ul class="lx-ed-ab-lista lx-ed-ab-ext">${ex.map(x => `<li><span>${esc(x.nome)}</span> <strong class="${corV(x.var)}">${pct(x.var)}</strong></li>`).join('')}</ul></div>` : ''}
            <div><h3 class="lx-ed-h3">Dados de hoje</h3>${evs.length ? `<ul class="lx-ed-ab-lista">${evs.map(({ x }) => `<li class="lx-ed-ab-ev"><span class="lx-ed-ab-h">${esc(x.hora || '')}</span><span>${LX.calFlag && LX.calFlag[x.pais] || ''} ${esc(x.evento)}${(x.importancia || 1) >= 3 ? ' <span class="lx-ed-tag">forte</span>' : ''}${x.consenso ? `<span class="lx-ed-meta lx-ed-ab-cons">consenso ${esc(x.consenso)}</span>` : ''}</span></li>`).join('')}</ul>` : '<p class="lx-ed-meta">Nenhum dado relevante na agenda de hoje.</p>'}</div>
            <div><h3 class="lx-ed-h3">Contratos</h3><p class="lx-ed-ab-ct"><strong>${w.code}</strong> · <strong>${d.code}</strong></p>${rol.length ? `<p class="lx-ed-meta">${esc(rol.join(' · '))}</p>` : '<p class="lx-ed-meta">Sem vencimento nos próximos dias.</p>'}</div>
            </div>
            ${frase ? `<p class="lx-ed-ab-frase"><strong>Antenor:</strong> “${esc(frase.texto)}”</p>` : ''}
            <div class="lx-ed-ab-pe"><span class="lx-ed-meta">Educacional, sem recomendação de compra ou venda.${ex.length ? ' Exterior: Yahoo Finance, atraso de ~15 min.' : ''}</span>${evs.some(({ x }) => (x.importancia || 1) >= 3) ? botaoPush('Avisar 5 min antes dos dados fortes') : ''}</div>`;
        el.hidden = false; ligarPush();
    }

    /* ---------- Mais lidas da semana (Google Analytics, gerado por coletor/mais_lidas.py) ---------- */
    function maisLidas() {
        const el = $('ed-lidas'), L = (ST.lidas && ST.lidas.itens) || []; if (!el) return;
        if (L.length < 3) { el.hidden = true; return; }
        el.innerHTML = `<div class="lx-ed-tl-head"><h2 id="ed-lidas-t" class="lx-ed-h2">Mais lidas da semana</h2></div>
            <ol class="lx-ed-lidas-lista">${L.slice(0, 5).map((x, i) => `<li><span class="lx-ed-lidas-n" aria-hidden="true">${i + 1}</span><div>
                <a href="${esc(x.url)}" class="lx-ed-titulo lx-ed-titulo-p">${esc(x.titulo)}</a>${x.secao ? `<p class="lx-ed-meta">${esc(x.secao)}</p>` : ''}</div></li>`).join('')}</ol>`;
        el.hidden = false;
    }

    /* ---------- blocos por tema ---------- */
    // Até 3 notícias por tema: primeiro as das últimas 36 h; se faltar (fim de semana, madrugada), completa com as de até 72 h.
    // Tema com menos de 3 divide a linha com o próximo tema também incompleto, para a grade de 3 colunas nunca ficar com buraco.
    function temas(usadas) {
        const { lista } = noticias(), fora = new Set(usadas.map(n => n.titulo)), agora = Date.now();
        const T = [['juros', 'Juros & Macro'], ['dolar', 'Dólar & Câmbio'], ['bolsa', 'Bolsa brasileira'], ['global', 'Mercados globais'], ['empresas', 'Empresas']];
        const blocos = T.map(([k, rot]) => {
            const base = lista.filter(n => n.tema.k === k && !LEVE.test(n.titulo) && !fora.has(n.titulo));
            const ord = (a, b) => (a.en - b.en) || nota(b, agora) - nota(a, agora);
            let ns = base.filter(n => agora - n.t < 36 * 36e5).sort(ord).slice(0, 3);
            if (ns.length < 3) ns = ns.concat(base.filter(n => agora - n.t >= 36 * 36e5 && agora - n.t < 72 * 36e5).sort((a, b) => b.t - a.t).slice(0, 3 - ns.length));
            ns.forEach(n => fora.add(n.titulo));
            return { rot, ns };
        }).filter(b => b.ns.length);
        // linhas de até 3 colunas: tema cheio ocupa a linha; tema incompleto entra na primeira linha incompleta que tiver espaço
        const linhas = [], cols = l => l.reduce((t, b) => t + b.ns.length, 0);
        blocos.forEach(b => {
            const vaga = b.ns.length < 3 && linhas.find(l => cols(l) < 3 && cols(l) + b.ns.length <= 3);
            if (vaga) vaga.push(b); else linhas.push([b]);
        });
        const artigo = n => `<article>
                <h3 class="lx-ed-titulo lx-ed-titulo-p">${seloEN(n)}<a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a></h3>
                <p class="lx-ed-meta">${hmDe(n.quando)}${diaDe(n.quando) !== hojeISO() ? ' de ' + LX.brShort(new Date(n.quando)) : ''} · ${fonteLink(n)}</p></article>`;
        $('ed-temas').innerHTML = linhas.map(l => {
            // linha que ainda sobra espaço (só um tema com 1 ou 2 notícias): o tema ocupa a largura toda, notícias em colunas largas
            const esticar = cols(l) < 3 && l.length === 1;
            return `<div class="lx-ed-tema-linha${esticar ? ' lx-ed-tema-linha-1' : ''}">${l.map(b => `<section class="lx-ed-tema" aria-label="${b.rot}" style="--n:${esticar ? 3 : b.ns.length}"><h2 class="lx-ed-h2">${b.rot}</h2><div class="lx-ed-tema-grade" style="--c:${b.ns.length}">${b.ns.map(artigo).join('')}</div></section>`).join('')}</div>`;
        }).join('');
    }

    /* ---------- Assista ---------- */
    function assista() {
        const eps = ((ST.videos && ST.videos.episodios) || []).slice(0, 8), el = $('ed-assista');  // 5 no computador (4/3 em telas menores), todos no carrossel do celular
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
    function tudo() { try { abertura(); } catch (err) { console.error(err); } try { maisLidas(); } catch (err) { console.error(err); } let usadas = []; try { usadas = capa(); } catch (err) { console.error(err); } try { fechamento(); } catch (err) { console.error(err); } try { linha(); } catch (err) { console.error(err); } notaAntenor(); proximo(); plantao(); temas(usadas); assista(); }
    // notas: primeiro as do PRO (Supabase); sem rede ou sem nota publicada, a de data/notas.json
    const pegarNotas = () => fetch(`${SB.url}/rest/v1/site_notas?select=tipo,data,hora,texto&publicada=is.true&order=data.desc,criado_em.desc&limit=20`, { headers: { apikey: SB.key }, cache: 'no-store' })
        .then(r => r.ok ? r.json() : null).catch(() => null).then(rows => {
            const L = Array.isArray(rows) ? rows : [];
            ST.frases = L.filter(x => x.tipo === 'abertura');
            const notas = L.filter(x => x.tipo === 'nota');
            return notas.length ? { notas } : pegar('data/notas.json');
        }).then(n => ST.notas = n);
    Promise.all([pegarNoticias().then(n => ST.noticias = n), pegarNotas(), pegar('data/destaque.json').then(n => ST.destaque = n),
                 pegar('data/abertura.json').then(a => ST.abertura = a), pegar('data/mais-lidas.json').then(l => ST.lidas = l),
                 LX.dados('calendario').then(c => ST.cal = c), pegar('data/videos.json').then(v => ST.videos = v)]).finally(tudo);
    setInterval(() => pegarNoticias().then(n => { if (!n) return; ST.noticias = n; const novas = linha(); try { fechamento(); } catch (err) { console.error(err); } const b = $('ph-novas'); if (novas > 0) { b.textContent = `${novas} nova${novas > 1 ? 's' : ''} atualizaç${novas > 1 ? 'ões' : 'ão'} · mostrar`; b.hidden = false; } }), 2 * 6e4);
    // contagem regressiva: só o número muda a cada segundo; o bloco todo é refeito a cada 30 s (entra, muda de estado ou sai)
    setInterval(() => { const c = document.querySelector('[data-pl-cont]'); if (!c) return; const s = Math.max(0, Math.floor((+c.dataset.plAlvo - Date.now()) / 1000)); c.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; if (!s) plantao(); }, 1000);
    setInterval(() => { plantao(); abertura(); proximo(); }, 30000);
    CEL.addEventListener('change', () => { try { proximo(); } catch (err) { console.error(err); } });
    setInterval(() => pegarNotas().then(() => { notaAntenor(); abertura(); }), 5 * 6e4);
    setInterval(() => LX.dados('calendario', true).then(c => { if (c) { ST.cal = c; proximo(); plantao(); } }), 5 * 6e4);
})();

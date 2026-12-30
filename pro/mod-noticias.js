/* Lectnex PRO · Notícias do pregão (Central), pedido do dono em 30/12/2026: no lugar do Resumo do Trading Desk, as notícias para quem está operando.
   A ideia veio do FinancialJuice (manchete curta, assunto, destaque no que é urgente, gráfico com a hora marcada); nada do conteúdo ou do desenho deles.
   Dados: o noticiário que o site já junta (coletor/noticias.py, a cada 2,5 min, das 6h à meia-noite), lido direto do branch ao-vivo; reserva em data/.
   Só título, fonte, hora e link. Os números que saíram no dia vêm do calendário do site. A manchete marca a hora: não é dita causa de nada. */
(function (raiz) {
    'use strict';
    const AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json', RESERVA = '../data/noticias-agora.json';
    const LEVE = /(bandeira tarif[aá]ria|conta de luz|Mega[- ]?Sena|Mega da Virada|loteria|sorteio|bol[aã]o|Descubra como|renda (semanal|extra|passiva)|ganhar dinheiro|o que bombou|divers[ai]|ranking|promo[cç]|celebridade|novela|futebol|carreira|LinkedIn|o que comprar|onde investir|carteira recomendada|a[cç][oõ]es para (comprar|investir)|melhores a[cç][oõ]es|filme|bilheteria|melhor investir|o que fazer com|veja quais|coisas para saber)/i;   // a lista da home (LX.NOTICIA_LEVE) e os textos de investidor de longo prazo
    const FONTE_EN = /^(CNBC|Reuters|Bloomberg|Financial Times|FT|WSJ|Wall Street Journal|MarketWatch|AP|Associated Press|Barron's|Yahoo Finance)$/i;
    const BR = 'America/Sao_Paulo', PAIS = { BR: 'Brasil', US: 'EUA', CN: 'China', EU: 'Europa', GB: 'Reino Unido', JP: 'Japão' };
    const limpo = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    // inglês: veículo que publica em inglês ou palavra inglesa num título sem nenhuma palavra portuguesa ("as" sozinho não conta: é português também)
    const emIngles = n => { const t = String(n.titulo || ''); if (/[ãõçáéíóúâêô]/i.test(t) || /\b(de|do|da|dos|das|que|em|com|para|por|no|na|nos|nas|ao|e|o|os|um|uma)\b/i.test(t)) return false; return FONTE_EN.test(String(n.fonte || '').trim()) || /\b(the|of|and|to|in|for|with|is|are)\b/i.test(t); };
    const min = hm => +hm.slice(0, 2) * 60 + +hm.slice(3, 5);
    const local = iso => { const s = new Date(iso).toLocaleString('sv-SE', { timeZone: BR }); return { dia: s.slice(0, 10), hora: s.slice(11, 16) }; };
    const palavras = t => new Set(limpo(t).match(/[a-z0-9]{4,}/g) || []);
    function parecida(a, b) { const A = palavras(a), B = palavras(b); if (!A.size || !B.size) return false; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.min(A.size, B.size) >= 0.6; }   // a regra do coletor

    /* A lista do dia, da mais nova para a mais velha. d = noticiário (ou {mercado} do dia arquivado); cal = eventos do calendário.
       A mesma notícia em vários veículos vira uma linha só, com a hora de quem deu primeiro. Matéria em inglês só entra quando é de alto impacto. */
    function lista(d, cal, dia) {
        const m = d && d.mercado && d.mercado.data === dia ? d.mercado : null, por = new Map();
        const poe = (n, hora) => {
            if (!n || !n.titulo || !/^https?:\/\//.test(n.url || '') || LEVE.test(n.titulo)) return;
            const en = emIngles(n); if (en && n.impacto !== 'alto') return;
            const a = por.get(n.url) || { k: n.url, titulo: n.titulo, fonte: n.fonte || '', url: n.url, hora, alto: n.impacto === 'alto', ativos: n.ativos || [], tickers: n.tickers || [], en, ib: null, us: null, outras: [] };
            if (n.ibov30 != null) a.ib = n.ibov30; if (n.dolar30 != null) a.us = n.dolar30;
            por.set(n.url, a);
        };
        ((m && m.marcadores) || []).forEach(n => poe(n, n.hora));
        [...((d && d.hoje) || []), ...((d && d.noticias) || [])].forEach(n => { if (!n || !n.publicado) return; const l = local(n.publicado); if (l.dia === dia) poe(n, l.hora); });
        const L = [];
        [...por.values()].sort((a, b) => a.hora.localeCompare(b.hora)).forEach(n => {
            const g = L.find(x => min(n.hora) - min(x.hora) <= 90 && x.en === n.en && parecida(x.titulo, n.titulo));
            if (!g) { L.push(n); return; }
            if (n.fonte && n.fonte !== g.fonte && !g.outras.includes(n.fonte)) g.outras.push(n.fonte);
            g.alto = g.alto || n.alto; n.ativos.forEach(a => { if (!g.ativos.includes(a)) g.ativos = g.ativos.concat(a); });
        });
        // números que saíram: resultado, esperado e anterior, como numa mesa. O do robô (resultados) vale enquanto o calendário não tem
        const R = d && d.resultados && d.resultados.data === dia ? d.resultados.itens || [] : [], X = (m && m.dados) || [];
        (cal || []).filter(e => e.data === dia && e.importancia >= 2).forEach(e => {
            const h = /^(\d{1,2})h(\d{2})?$/.exec(e.hora || ''), r = e.resultado || (R.find(x => x.tipo === e.tipo) || {}).resultado; if (!h || !r) return;
            const x = X.find(y => y.tipo === e.tipo) || {}, at = Object.keys(e.impacto || {}).map(a => a.toUpperCase()).filter(a => ['WIN', 'WDO', 'DI'].includes(a));
            L.push({ k: 'dado:' + e.tipo, dado: true, titulo: `${e.pais ? (PAIS[e.pais] || e.pais) + ' · ' : ''}${e.evento}`, res: String(r), esp: e.consenso, ant: e.anterior, fonte: 'Agenda do dia', url: '', hora: h[1].padStart(2, '0') + ':' + (h[2] || '00'), alto: e.importancia >= 3, ativos: at, tickers: [], ib: x.win != null ? x.win : null, us: x.wdo != null ? x.wdo : null, outras: [] });
        });
        return L.sort((a, b) => b.hora.localeCompare(a.hora) || (b.dado ? 1 : 0) - (a.dado ? 1 : 0));
    }
    const FILTROS = [['tudo', 'Todas', () => true], ['alto', 'Alto impacto', n => n.alto], ['win', 'WIN', n => n.ativos.includes('WIN')], ['wdo', 'WDO', n => n.ativos.includes('WDO')], ['di', 'Juros', n => n.ativos.includes('DI')]];
    /* Preços do dia: dólar à vista vai até as 17h; no Ibovespa, a barra das 17h da fonte é o fechamento e vai para a hora dele (17h55 no inverno dos EUA) */
    function series(m, fecha) {
        const f = k => (m && m[k] && m[k].pontos) || [], hm = t => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
        let ib = f('ibov'); const u = ib[ib.length - 1]; if (u && u[0] === '17:00' && fecha && fecha > 1050) ib = ib.slice(0, -1).concat([[hm(fecha), u[1]]]);
        return { ibov: { p: ib, a: m && m.ibov && m.ibov.anterior }, dolar: { p: f('dolar').filter(x => x[0] <= '17:00'), a: m && m.dolar && m.dolar.anterior } };
    }
    // trecho do gráfico em volta da manchete: 1 hora antes e 2 depois; null quando ela saiu fora do horário daquele mercado
    function janela(p, hora) {
        const t = min(hora); if (p.length < 3 || t < min(p[0][0]) || t > min(p[p.length - 1][0])) return null;
        const w = p.filter(x => min(x[0]) >= t - 60 && min(x[0]) <= t + 120); if (w.length < 3) return null;
        let i = 0; w.forEach((x, j) => { if (min(x[0]) <= t) i = j; });
        return { w, i, t };
    }
    const NT = { lista, parecida, series, janela, emIngles, FILTROS };
    if (typeof module !== 'undefined' && module.exports) { module.exports = NT; return; }

    /* ---------------------------------------------------------------- TELA */
    const svg = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
    const IC = { som: svg('<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'), mudo: svg('<path d="M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4"/>'), abrir: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>') };
    const S = { d: null, lido: 0, falhou: false, filtro: 'tudo', sel: null, todas: false, voz: false, vistas: null, novas: new Map(), relogio: 0, ctx: null, lendo: null };
    const PG = () => raiz.LXPregao, $ = id => document.getElementById(id), hh = h => h.replace(':', 'h');
    const puxar = (u, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); return fetch(`${u}?t=${Math.floor(Date.now() / 6e4)}`, { cache: 'no-store', signal: c.signal }).then(r => r.ok ? r.json() : null).catch(() => null).finally(() => clearTimeout(t)); };
    function ler() {
        return S.lendo || (S.lendo = (async () => {
            let d = await puxar(AOVIVO, 9000); if (!d || !Array.isArray(d.noticias)) d = await puxar(RESERVA, 12000);
            S.falhou = !d; if (d && (!S.d || String(d.atualizado_em) >= String(S.d.atualizado_em))) S.d = d;
            S.lido = Date.now(); S.lendo = null;
        })());
    }
    /* o que mostrar agora: o dia de hoje ou, enquanto não há notícia de hoje, o último pregão guardado */
    function dados() {
        const P = (S.ctx && S.ctx.PUB) || {}, hoje = PG().agora().iso, cal = (P.cal && P.cal.eventos) || [];
        let L = S.d ? lista(S.d, cal, hoje) : [], dia = hoje, m = S.d && S.d.mercado && S.d.mercado.data === hoje ? S.d.mercado : null;
        if (!L.length && S.d) {
            const ult = [S.d.mercado, P.arq].filter(x => x && x.data && x.data < hoje).sort((a, b) => b.data.localeCompare(a.data))[0];
            if (ult) { dia = ult.data; m = ult; L = lista({ mercado: ult, hoje: S.d.hoje, noticias: S.d.noticias }, cal, dia); }
        }
        const s = PG().sessao(dia); return { L, dia, hoje, se: series(m, s && s.fecha) };
    }
    const idade = n => Math.round((Date.now() - new Date(`${PG().agora().iso}T${n.hora}:00-03:00`).getTime()) / 6e4);
    const urgente = (n, D) => D.dia === D.hoje && n.alto && idade(n) <= 15;
    const haTempo = (n, D) => { if (D.dia !== D.hoje) return ''; const i = idade(n); return i < 1 ? 'agora' : i < 60 ? `há ${i} min` : ''; };
    const v30 = (v, r) => { const { num, cls } = S.ctx; return `<span class="nc-v">${r} <b class="num ${cls(v)}">${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), 2)}%</b></span>`; };
    const reacao = n => n.ib == null && n.us == null ? '' : `<span class="nc-r">${n.ib == null ? '' : v30(n.ib, 'Ibov')}${n.us == null ? '' : v30(n.us, 'Dólar')}<em>em 30 min</em></span>`;
    function grafico(nome, s, hora, v, casas) {
        const { num, cls } = S.ctx, J = janela(s.p, hora), t = min(hora);
        const cab = x => `<div class="nc-gh"><b>${nome}</b>${x}</div>`;
        if (!J) return `<div class="nc-g">${cab('')}<p class="nc-gv">${s.p.length < 3 ? 'Ainda sem cotação deste dia.' : t < min(s.p[0][0]) ? `Saiu antes do primeiro preço do dia (${hh(s.p[0][0])}).` : 'Saiu depois do último preço do dia.'}</p></div>`;
        const W = 300, H = 104, a = J.w.map(x => x[1]), mn = Math.min(...a), mx = Math.max(...a), rg = (mx - mn) || 1, t0 = min(J.w[0][0]), t1 = min(J.w[J.w.length - 1][0]);
        const X = q => (q - t0) / (t1 - t0) * W, Y = q => 10 + (mx - q) / rg * (H - 20), pt = J.w.map((x, i) => `${i ? 'L' : 'M'}${X(min(x[0])).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(' ');
        const x = X(Math.max(t0, Math.min(t, t1))), y = Y(a[J.i]);
        return `<div class="nc-g">${cab(v == null ? `<span class="muted">${D30(hora)}</span>` : `<span class="num ${cls(v)}">${v > 0 ? '+' : v < 0 ? '−' : ''}${num(Math.abs(v), 2)}% <small>em 30 min</small></span>`)}
            <div class="nc-gc"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${nome} em volta das ${hh(hora)}"><path class="nc-area" d="${pt} L${W},${H} L0,${H} Z"/><path class="nc-lin" d="${pt}"/><line class="nc-mk" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="0" y2="${H}"/></svg><i class="nc-alvo" style="left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%"></i>
            <span class="nc-mx num">${num(mx, casas)}</span><span class="nc-mn num">${num(mn, casas)}</span></div>
            <div class="nc-gx num"><span>${hh(J.w[0][0])}</span><b>${hh(hora)}</b><span>${hh(J.w[J.w.length - 1][0])}</span></div></div>`;
    }
    const D30 = hora => { const i = idade({ hora }); return i >= 0 && i < 45 ? 'esperando os 30 min' : 'sem medida de 30 min'; };
    function detalhe(n, D) {
        const { esc } = S.ctx;
        return `<div class="nc-dh"><span class="ct-lbl">${hh(n.hora)} · ${esc(n.fonte)}${n.outras.length ? ' · também ' + esc(n.outras.join(', ')) : ''}</span><b>${esc(n.titulo)}</b></div>
            ${n.dado ? `<div class="nc-num"><span>Saiu<b>${esc(n.res)}</b></span>${n.esp ? `<span>Esperado<b>${esc(n.esp)}</b></span>` : ''}${n.ant ? `<span>Anterior<b>${esc(n.ant)}</b></span>` : ''}</div>` : ''}
            <div class="nc-gs">${grafico('Ibovespa', D.se.ibov, n.hora, n.ib, 0)}${grafico('Dólar', D.se.dolar, n.hora, n.us, 3)}</div>
            <div class="nc-ac">${n.url ? `<a class="btn btn-ghost" href="${esc(n.url)}" target="_blank" rel="noopener">${IC.abrir}Abrir a matéria</a>` : ''}${raiz.LXPRO_CHAT_MANCHETE ? `<button type="button" class="btn btn-ghost" data-nc-ia="${esc(n.k)}">Explicar com o Lectnex AI</button>` : ''}</div>
            <p class="small muted nc-nota">O círculo marca a hora em que a notícia saiu. Não quer dizer que ela foi a causa.</p>`;
    }
    function linha(n, D, sel) {
        const { esc } = S.ctx, urg = urgente(n, D), nova = (S.novas.get(n.k) || 0) > Date.now() - 5 * 6e4, t = haTempo(n, D);
        const at = n.ativos.map(a => `<em class="ct-tag">${a === 'DI' ? 'JUROS' : a}</em>`).join('') + n.tickers.slice(0, 2).map(a => `<em class="ct-tag acc">${esc(a)}</em>`).join('');
        return `<li class="nc-i ${n.alto ? 'alto' : ''} ${urg ? 'urg' : ''} ${sel ? 'sel' : ''}"><button type="button" class="nc-b" data-nc="${esc(n.k)}" aria-expanded="${S.sel === n.k}">
                <span class="nc-h num">${n.hora}</span><i class="nc-p" title="${n.alto ? 'Alto impacto' : 'Médio impacto'}"></i>
                <span class="nc-c"><span class="nc-t">${urg ? '<em class="nc-urg">AGORA</em>' : nova ? '<em class="nc-urg nc-nova">NOVA</em>' : ''}${n.dado ? `${esc(n.titulo)}: <b>${esc(n.res)}</b>` : esc(n.titulo)}</span>
                <span class="nc-m"><span class="nc-f">${n.dado ? esc([n.esp && 'esperado ' + n.esp, n.ant && 'anterior ' + n.ant].filter(Boolean).join(' · ') || n.fonte) : esc([n.fonte, n.outras.length ? `+${n.outras.length} ${n.outras.length > 1 ? 'fontes' : 'fonte'}` : ''].filter(Boolean).join(' '))}${t ? ' · ' + t : ''}</span>${n.dado ? '<em class="ct-tag warn">SAIU</em>' : ''}${n.en ? '<em class="ct-tag">EM INGLÊS</em>' : ''}${at}${reacao(n)}</span></span></button>
            ${S.sel === n.k ? `<div class="nc-det nc-dentro">${detalhe(n, D)}</div>` : ''}</li>`;
    }
    function estado(D) {
        if (!S.d) return S.falhou ? '<span class="ct-st neg">sem conexão com o noticiário</span>' : '<span class="ct-st">carregando</span>';
        const u = local(S.d.atualizado_em), velho = (Date.now() - new Date(S.d.atualizado_em)) / 6e4, E = PG().estado(), q = `${u.dia === D.hoje ? '' : u.dia.slice(8, 10) + '/' + u.dia.slice(5, 7) + ' '}${hh(u.hora)}`;
        if (E.aberto && E.min >= 600 && velho > 20) return `<span class="ct-st nc-atr"><i></i>atrasado · última leitura ${q}</span>`;
        return `<span class="ct-st ${velho <= 12 ? 'on' : ''}"><i></i>${velho <= 12 ? 'atualizado' : 'última mudança'} ${q}</span>`;
    }
    function miolo() {
        const D = dados(), f = FILTROS.find(x => x[0] === S.filtro) || FILTROS[0], L = D.L.filter(f[2]);
        const padrao = L.find(n => n.alto && (n.ib != null || n.us != null)) || L.find(n => n.ib != null || n.us != null) || L[0], sel = L.find(n => n.k === S.sel) || padrao;
        const dia = D.dia === D.hoje ? '' : `Do último pregão, ${D.dia.slice(8, 10)}/${D.dia.slice(5, 7)}. As de hoje entram assim que saírem.`;
        const voz = 'speechSynthesis' in raiz;
        return `<div class="ct-ph nc-top"><div class="nc-tt"><h2>Notícias do pregão</h2>${estado(D)}</div>
                <div class="nc-ct"><div class="seg" role="group" aria-label="Mostrar">${FILTROS.map(x => `<button type="button" data-nc-f="${x[0]}" class="${x[0] === f[0] ? 'on' : ''}" aria-pressed="${x[0] === f[0]}">${x[1]}</button>`).join('')}</div>
                ${voz ? `<button type="button" class="nc-voz ${S.voz ? 'on' : ''}" data-nc-voz aria-pressed="${S.voz}" title="Lê em voz alta as notícias novas de alto impacto, com o PRO aberto">${S.voz ? IC.som : IC.mudo}<span>${S.voz ? 'Voz ligada' : 'Ouvir'}</span></button>` : ''}</div></div>
            ${dia && L.length ? `<p class="small muted nc-dia">${dia}</p>` : ''}
            ${!S.d ? (S.falhou ? '<div class="empty">Não foi possível ler as notícias agora. Nova tentativa em 1 minuto.</div>' : '<div class="nc-esq"><div class="sk"></div><div class="sk"></div><div class="sk"></div></div>')
                : !L.length ? `<div class="empty">${D.L.length ? 'Nenhuma notícia neste filtro hoje.' : 'Nenhuma notícia de mercado ainda. A coleta vai das 6h à meia-noite, no horário de Brasília.'}</div>`
                : `<div class="nc-g2"><ol class="nc-l ${S.todas ? 'todas' : ''}">${L.map(n => linha(n, D, n === sel)).join('')}</ol><aside class="nc-det nc-lado" aria-live="off">${detalhe(sel, D)}</aside></div>
                ${L.length > 6 ? `<button type="button" class="btn btn-ghost nc-mais" data-nc-mais>${S.todas ? 'Mostrar menos' : `Ver todas (${L.length})`}</button>` : ''}`}`;
    }
    function pintar() {
        const c = $('nc'); if (!c || !S.ctx) return;
        const l = c.querySelector('.nc-l'), y = l ? l.scrollTop : 0, fo = c.contains(document.activeElement) ? document.activeElement : null;
        const at = fo && ['data-nc', 'data-nc-f', 'data-nc-voz', 'data-nc-mais'].find(a => fo.hasAttribute(a)), va = at && fo.getAttribute(at);
        c.innerHTML = miolo(); const n = c.querySelector('.nc-l'); if (n) n.scrollTop = y;
        if (at) { const e = [...c.querySelectorAll(`[${at}]`)].find(x => x.getAttribute(at) === va); if (e) e.focus({ preventScroll: true }); }
    }
    function falar(t, en) { try { const u = new SpeechSynthesisUtterance(t); u.lang = en ? 'en-US' : 'pt-BR'; u.rate = 1.05; const v = speechSynthesis.getVoices().find(x => x.lang.replace('_', '-') === u.lang); if (v) u.voice = v; speechSynthesis.speak(u); } catch (_) { } }
    // compara com a leitura anterior: marca as novas e, com a voz ligada, lê as de alto impacto (no máximo 2 por vez)
    function novidades() {
        if (!S.d) return; const D = dados(); if (D.dia !== D.hoje) { S.vistas = S.vistas || new Set(); return; }
        const N = S.vistas ? D.L.filter(n => !S.vistas.has(n.k)) : []; if (!S.vistas) S.vistas = new Set();
        D.L.forEach(n => S.vistas.add(n.k)); N.forEach(n => S.novas.set(n.k, Date.now()));
        if (S.voz) N.filter(n => n.alto && idade(n) <= 60).slice(0, 2).reverse().forEach(n => falar(n.dado ? `Saiu o dado. ${n.titulo.replace(/^[^·]+ · /, '')}: ${n.res}.` : `${n.fonte}. ${n.titulo}`, n.en));
    }
    async function rodada() { await ler(); novidades(); pintar(); }
    // de minuto em minuto, com a Central na tela; com a voz ligada continua nas outras telas do PRO
    const bater = () => { if (S.voz || ($('nc') && !document.hidden)) rodada(); };
    raiz.LXPRO_NOTICIAS = {
        html(ctx) { S.ctx = ctx; return `<section class="panel nc" id="nc">${miolo()}</section>`; },
        ligar(ctx) {
            S.ctx = ctx; const c = $('nc'); if (!c) return;
            c.onclick = e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.dataset.nc) { S.sel = S.sel === b.dataset.nc ? null : b.dataset.nc; pintar(); }
                else if (b.dataset.ncF) { S.filtro = b.dataset.ncF; S.sel = null; pintar(); }
                else if ('ncMais' in b.dataset) { S.todas = !S.todas; pintar(); if (!S.todas) c.scrollIntoView({ block: 'nearest' }); }
                else if ('ncVoz' in b.dataset) { S.voz = !S.voz; try { speechSynthesis.cancel(); } catch (_) { } if (S.voz) falar('Voz ligada. Vou ler as notícias novas de alto impacto.'); pintar(); }
                else if (b.dataset.ncIa) { const n = dados().L.find(x => x.k === b.dataset.ncIa); if (n && raiz.LXPRO_CHAT_MANCHETE) raiz.LXPRO_CHAT_MANCHETE({ titulo: n.dado ? `${n.titulo}: ${n.res}` : n.titulo, fonte: n.dado ? '' : n.fonte }); }
            };
            if (!S.relogio) { S.relogio = setInterval(bater, 6e4); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.lido > 45e3) bater(); }); }
            if (Date.now() - S.lido > 45e3) rodada();
        }
    };
})(typeof window !== 'undefined' ? window : globalThis);

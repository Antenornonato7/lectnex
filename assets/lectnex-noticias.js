/* Lectnex — aba Notícias (hoje.html), 30/12/2026.
   O dia por assunto (agrupado pelo título e pelo código da empresa), o gráfico com a hora de cada manchete, a lista completa e do que se fala.
   Dados: data/dias/AAAA-MM-DD.json e o noticiário ao vivo (preço e manchetes), data/pauta.json (assuntos por pregão, gerado por scripts/manchetes.py),
   data/cotacoes.json (ação no dia), data/acoes-dia.json (gráfico de 5 min das ações que o site acompanha) e data/busca.json (nome das empresas).
   A manchete marca a hora: nada aqui afirma que ela foi a causa do movimento. */
(function (raiz) {
    'use strict';
    /* ---------------------------------------------------------------- AGRUPAR (sem navegador: tests/noticias.cjs usa) */
    const limpo = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'");
    // vale o assunto que aparece primeiro no título: "Ouro cai com dólar e Treasuries" é Ouro. Ibovespa e Dólar só quando não há outro:
    // "Dólar sobe após ataque a Cuba" é Geopolítica, que diz mais sobre o dia.
    const ASSUNTOS = [
        ['ibov', 'Ibovespa', /\bibovespa\b|\bibov\b/], ['dolar', 'Dólar', /\bdolar\b|\bcambio\b|\bptax\b/], ['ouro', 'Ouro', /\bouro\b/],
        ['petroleo', 'Petróleo', /petroleo|\bbrent\b|\bopep\b|\bormuz\b/], ['minerio', 'Minério de ferro', /\bminerio\b|siderurg/],
        ['juros', 'Juros futuros', /\btaxas? d[oa]s? (dis?|tesouro)\b|\bdis\b|juros futuros|tesouro direto|\bprefixado|ipca\+/],
        ['copom', 'Banco Central e Selic', /\bcopom\b|\bselic\b|galipolo|banco central|\bbc\b/],
        ['fed', 'Fed e juros dos EUA', /\bfed\b|\bfomc\b|federal reserve|treasur/],
        ['inflacao', 'Inflação', /inflacao|\bipca\b|\bipca-15\b|\bigp-?m\b|\bcpi\b|\bpce\b/],
        ['emprego', 'Emprego', /payroll|desemprego|\bcaged\b|\bjolts\b|\bpnad\b|mercado de trabalho/],
        ['fiscal', 'Contas públicas', /\bfiscal\b|\bfiscais\b|arcabouco|\borcamento\b|superavit|\bdeficit\b|divida publica|contas publicas|\btesouro\b/],
        ['geopolitica', 'Geopolítica e tarifas', /\btarifa|\btrump\b|\bguerra|\bsancoes\b|\bcuba\b|\bisrael\b|\bira\b|\bucrania\b|\brussia\b|\bvenezuela\b|cessar-fogo/], ['china', 'China', /\bchina\b|\bchines|\bpequim\b/],
        ['ny', 'Bolsas de Nova York', /wall street|\bnasdaq\b|s&p 500|\bbolsas de n(ova york|y)\b/], ['cripto', 'Criptomoedas', /bitcoin|\bcripto/]
    ];
    const GERAIS = ['ibov', 'dolar'];
    const min = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + m; };
    const nomeEmpresa = (tk, nomes) => ((nomes && nomes[tk]) || tk).replace(/ \(ex-[^)]*\)/, '').replace(/ (ON|PN[A-D]?|unit)$/i, '');
    function assuntoDe(x, nomes) {
        const t = limpo(x.titulo);
        const tk = (x.tickers || []).find(c => c !== 'B3SA3' || /^b3\b/.test(t)); // "na B3" quase sempre é o lugar, não a ação
        if (tk && !/^ibovespa\b/.test(t)) return { id: tk.slice(0, 4).toLowerCase(), nome: nomeEmpresa(tk, nomes), tk };
        let melhor = null, pos = Infinity;
        for (const [id, nome, re] of ASSUNTOS) { let i = t.search(re); if (i < 0) continue; if (GERAIS.includes(id)) i += 1e4; if (i < pos) { pos = i; melhor = { id, nome }; } }
        return melhor;
    }
    /* itens: [{ hora, titulo, fonte, url, impacto, tickers, ibov30, dolar30 }] → até `max` assuntos, na ordem da primeira manchete com o mercado aberto */
    function assuntosDoDia(itens, nomes, max) {
        const g = {};
        (itens || []).slice().sort((a, b) => min(a.hora) - min(b.hora)).forEach(x => {
            const a = assuntoDe(x, nomes); if (!a) return;
            const v = g[a.id] = g[a.id] || { id: a.id, nome: a.nome, tk: a.tk, itens: [] };
            v.itens.push(x);
        });
        const peso = v => (v.itens.length + v.itens.filter(x => x.impacto === 'alto').length * 0.6 + (v.tk ? 0.5 : 0)) * (GERAIS.includes(v.id) ? 0.4 : 1);
        const noPregao = x => x.ibov30 != null || x.dolar30 != null;
        return Object.values(g).map(v => Object.assign(v, { ref: (v.itens.find(noPregao) || v.itens[0]).hora, principal: v.itens.find(x => x.impacto === 'alto' && noPregao(x)) || v.itens.find(noPregao) || v.itens[0], ini: v.itens[0].hora, fim: v.itens[v.itens.length - 1].hora }))
            .sort((a, b) => peso(b) - peso(a) || min(a.ini) - min(b.ini)).slice(0, max || 5).sort((a, b) => min(a.ref) - min(b.ref));
    }
    // níveis dos números acima do gráfico: cada um sobe só o que precisa para não cobrir o vizinho
    function niveis(xs, larg) {
        const fim = []; return xs.map(x => { let n = 0; while (fim[n] != null && x - fim[n] < larg) n++; fim[n] = x; return n; });
    }
    const NT = { limpo, min, assuntoDe, assuntosDoDia, niveis, nomeEmpresa };
    if (typeof module !== 'undefined' && module.exports) { module.exports = NT; return; }

    /* ---------------------------------------------------------------- PÁGINA */
    const LX = raiz.LX, $ = id => document.getElementById(id), esc = LX.esc;
    const AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json';
    const hojeISO = LX.iso(LX.todayBRT()), agora = () => Math.floor(Date.now() / 6e4);
    const puxar = u => fetch(u + (u.includes('?') ? '&' : '?') + 't=' + agora(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const S = { dias: [], dia: '', aoVivo: null, m: null, itens: [], grupos: [], assunto: '', serie: 'ibov', ordem: 'mov', alto: false, todas: false, nomes: {}, cot: null, acoes: null, pauta: null };
    const cor = v => v > 0 ? 'nt-pos' : v < 0 ? 'nt-neg' : 'nt-neu';
    const pc = v => v == null ? '<span class="nt-neu">—</span>' : `<span class="${cor(v)}">${LX.pct(v, 2, true)}</span>`;
    const hh = h => String(h).replace(':', 'h'), pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
    const rotDia = d => d === hojeISO ? 'Hoje' : `${LX.weekday(LX.parseISO(d))} ${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const porExtenso = d => `${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][LX.parseISO(d).getDay()]}, ${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const horaDe = iso => { const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso)); return p.replace('24:', '00:'); };
    const diaDe = iso => LX.iso(new Date(new Date(iso).toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })));
    const varDe = s => s && (s.pontos || []).length ? (s.pontos[s.pontos.length - 1][1] / (s.anterior || s.pontos[0][1]) - 1) * 100 : null;

    /* manchetes do dia: as marcadas no pregão (com a reação de 30 min) e as de antes da abertura e de depois do fechamento.
       A mesma curadoria da home (sem matéria em inglês, publieditorial, loteria) e uma manchete por título. */
    function manchetes(m, dia) {
        const av = S.aoVivo || {}, extra = [...(av.hoje || []), ...(av.noticias || [])].filter(n => n && n.publicado && n.url && diaDe(n.publicado) === dia)
            .map(n => ({ hora: horaDe(n.publicado), titulo: n.titulo, fonte: n.fonte, url: n.url, impacto: n.impacto, tickers: n.tickers || [], ibov30: null, dolar30: null }));
        const vistos = new Set();
        return [...((m && m.marcadores) || []), ...extra].filter(x => x && x.titulo && LX.noticiaNaHome(x)).filter(x => { const k = limpo(x.titulo).replace(/[^a-z0-9]+/g, ' ').trim(); if (vistos.has(k)) return false; vistos.add(k); return true; });
    }
    function sessao(m) { // dólar à vista: só até o fechamento do câmbio (17h); Ibovespa: o fechamento na hora certa
        const troca = (k, f) => m && m[k] && Array.isArray(m[k].pontos) ? { [k]: Object.assign({}, m[k], { pontos: f(m[k].pontos) }) } : null;
        return m && Object.assign({}, m, troca('dolar', p => LX.dolarAteFechamento(p, m.dolar.oficial)), troca('ibov', p => LX.ibovComFim(p, m.data)));
    }
    const acaoNoDia = tk => { // só vale a cotação do mesmo dia que está na tela
        const c = S.cot; if (!c) return null;
        // `itens` (as ações do gráfico) é lido depois do leilão de fechamento e vale mais que o mapa, que para antes dele
        const i = (c.itens || []).find(a => a.ticker === tk && a.hora && new Date(new Date(a.hora) - 108e5).toISOString().slice(0, 10) === S.dia); if (i) return i;
        if (String(c.mapa_em || '').slice(0, 10) === S.dia) { const x = (c.mapa || []).find(a => a.ticker === tk); if (x) return x; }
        return String(c.outras_em || '').slice(0, 10) === S.dia ? (c.outras || []).find(a => a.ticker === tk) || null : null;
    };
    const serieAcao = tk => { const a = S.acoes && S.acoes.acoes && S.acoes.acoes[tk]; return a && a.data === S.dia && (a.pontos || []).length > 1 ? Object.assign({}, a, { pontos: LX.ibovComFim(a.pontos, a.data) }) : null; };
    function medida(g) { // o número à direita do assunto: [valor, rótulo]
        if (g.tk) { const a = acaoNoDia(g.tk); if (a && a.var_pct != null) return [a.var_pct, `${g.tk} no dia`]; }
        if (g.id === 'ibov' && varDe(S.m && S.m.ibov) != null) return [varDe(S.m.ibov), 'Ibovespa no dia'];
        if (g.id === 'dolar' && varDe(S.m && S.m.dolar) != null) return [varDe(S.m.dolar), 'Dólar no dia'];
        const i = g.itens.find(x => x.ibov30 != null), d = g.itens.find(x => x.dolar30 != null);
        return i ? [i.ibov30, `Ibovespa, 30 min após ${hh(i.hora)}`] : d ? [d.dolar30, `Dólar, 30 min após ${hh(d.hora)}`] : [null, ''];
    }
    const grupo = () => S.grupos.find(g => g.id === S.assunto) || null;

    /* ---- gráfico: desenhado na largura real da tela, para o texto ter sempre o mesmo tamanho */
    const NOMES = { ibov: 'Ibovespa', dolar: 'Dólar' };
    function dadosDaSerie() { const g = grupo(); return S.serie === 'acao' && g && g.tk ? serieAcao(g.tk) : S.m && S.m[S.serie]; }
    function grafico() {
        const el = $('nt-graf'), g = grupo(), s = dadosDaSerie(), nome = S.serie === 'acao' ? g.tk : NOMES[S.serie], fech = S.serie === 'acao' ? acaoNoDia(g.tk) : null;
        let pts = (s && s.pontos) || []; if (fech && pts.length && pts[pts.length - 1][0] >= '17:00') pts = pts.slice(0, -1).concat([[pts[pts.length - 1][0], fech.preco]]);   // o fechamento é o mesmo do número ao lado do nome
        const val = pts.length ? pts[pts.length - 1][1] : null, v = fech ? fech.var_pct : varDe(s);
        const prov = S.serie === 'dolar' && val != null && LX.dolarProvisorio(S.m);
        $('nt-nome').innerHTML = `<b>${nome}</b>${val == null ? '' : ` <span>${S.serie === 'ibov' ? LX.num(val, 0) : 'R$ ' + LX.num(fech ? fech.preco : val, S.serie === 'dolar' ? 4 : 2)}</span> ${pc(v)}`}${prov ? ' ' + LX.seloProvisorio() : ''}`;
        $('nt-series').innerHTML = [g && g.tk && serieAcao(g.tk) ? ['acao', g.tk] : null, ['ibov', 'Ibovespa'], ['dolar', 'Dólar']].filter(Boolean).map(([k, r]) => `<button type="button" class="nt-chip" data-serie="${k}" aria-pressed="${k === S.serie}">${r}</button>`).join('');
        el.classList.toggle('nt-sem', pts.length < 2);
        if (pts.length < 2) { el.innerHTML = `<p>${S.dia === hojeISO ? (S.serie === 'dolar' ? 'O gráfico do dólar começa às 9h.' : 'O gráfico do Ibovespa começa às 10h.') : 'Sem cotações neste dia.'}</p>`; $('nt-legenda').textContent = ''; return; }
        const W = el.clientWidth, base = s.anterior || pts[0][1], P = pts.map(p => [min(p[0]), (p[1] / base - 1) * 100]);
        const x0 = P[0][0], vivo = S.dia === hojeISO && S.serie !== 'acao', xF = P[P.length - 1][0], x1 = vivo ? Math.max(xF, S.serie === 'dolar' ? 1020 : 1075) : xF;
        const L = 50, R = 14, X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
        const marcas = (g ? g.itens.map((x, i) => ({ t: min(x.hora), n: i + 1, i, rot: `${hh(x.hora)}, ${x.fonte}: ${x.titulo}` })) : S.grupos.map((a, i) => ({ t: min(a.ref), n: i + 1, id: a.id, rot: `${a.nome}, manchete das ${hh(a.ref)}` })))
            .filter(k => k.t >= x0 - 5 && k.t <= xF + 5).map(k => Object.assign(k, { x: X(Math.max(x0, Math.min(k.t, xF))) }));
        const nv = niveis(marcas.map(k => k.x), 26), topo = 16 + 28 * (marcas.length ? Math.max(...nv) + 1 : 0), pe = 26, H = (W < 520 ? 210 : 400) + topo;
        const lo0 = Math.min(0, ...P.map(p => p[1])), hi0 = Math.max(0, ...P.map(p => p[1])), passo = [0.05, 0.1, 0.25, 0.5, 1, 2, 2.5, 5, 10].find(q => (hi0 - lo0) / q <= 4.2) || 20;
        const lo = Math.floor(lo0 / passo + 1e-9) * passo, hi = Math.max(Math.ceil(hi0 / passo - 1e-9) * passo, lo + passo), Y = q => topo + (hi - q) / (hi - lo) * (H - topo - pe);
        const em = t => { let q = P[0][1]; for (const p of P) if (p[0] <= t) q = p[1]; return q; };
        let o = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${nome} em ${porExtenso(S.dia)}: ${LX.pct(v, 2, true)} no dia">`;
        for (let q = lo; q <= hi + 1e-9; q += passo) { const z = Math.abs(q) < 1e-9; o += `<line x1="${L}" x2="${W - R}" y1="${Y(q)}" y2="${Y(q)}" class="nt-g${z ? ' nt-zero' : ''}"/><text x="${L - 8}" y="${Y(q) + 4}" text-anchor="end">${z ? '0%' : (q > 0 ? '+' : '−') + LX.num(Math.abs(q), passo < 0.1 || passo === 0.25 ? 2 : passo % 1 ? 1 : 0) + '%'}</text>`; }
        const cada = W < 520 ? 120 : 60; for (let t = Math.ceil(x0 / 60) * 60; t <= x1; t += cada) o += `<text x="${Math.max(L + 10, Math.min(W - R - 10, X(t)))}" y="${H - 6}" text-anchor="middle">${t / 60}h</text>`;
        const d = P.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('');
        o += `<path class="nt-area" d="${d}L${X(xF).toFixed(1)} ${Y(0).toFixed(1)}L${X(x0).toFixed(1)} ${Y(0).toFixed(1)}Z"/>`;
        marcas.forEach((k, i) => { o += `<line class="nt-haste" data-k="${i}" x1="${k.x}" x2="${k.x}" y1="${24 + nv[i] * 28}" y2="${Y(em(k.t))}"/>`; });
        const falta = S.serie !== 'dolar' && LX.trechoSemBarras(pts), corte = d.lastIndexOf('L');   // 16h55 a 17h55 sem barras na fonte: tracejado até o fechamento
        o += `<path class="nt-linha" d="${falta ? d.slice(0, corte) : d}"/>` + (falta ? `<path class="nt-linha nt-falta" d="M${d.slice(d.lastIndexOf('L', corte - 1) + 1)}"/>` : '') + marcas.map((k, i) => `<circle class="nt-ponto" data-k="${i}" cx="${k.x}" cy="${Y(em(k.t))}" r="4.5"/>`).join('') + `<circle class="nt-ult" cx="${X(xF)}" cy="${Y(P[P.length - 1][1])}" r="4.5"/></svg>`;
        el.innerHTML = o + marcas.map((k, i) => `<button type="button" class="nt-pino" data-k="${i}" ${g ? `data-item="${k.i}"` : `data-abre="${k.id}"`} style="left:${k.x - 12}px;top:${nv[i] * 28}px" aria-label="${k.n}. ${esc(k.rot)}">${k.n}</button>`).join('') + '<div class="nt-dica" hidden></div>';
        const fora = g ? g.itens.length - marcas.length : S.grupos.length - marcas.length;
        $('nt-legenda').textContent = (g ? 'Cada número marca a hora da manchete da lista.' : 'Cada número marca a hora da primeira manchete do assunto com o mercado aberto.') + (fora > 0 ? ` Fora do horário do gráfico: ${g ? pl(fora, 'manchete', 'manchetes') : pl(fora, 'assunto', 'assuntos')}.` : '');
        const dica = el.querySelector('.nt-dica');
        el.onpointermove = ev => {
            if (ev.pointerType === 'touch' || ev.target.closest('.nt-pino')) { dica.hidden = true; return; }
            const px = ev.clientX - el.getBoundingClientRect().left, t = x0 + (px - L) / (W - L - R) * (x1 - x0); if (t < x0 || t > xF) { dica.hidden = true; return; }
            const i = P.reduce((a, p, j) => Math.abs(p[0] - t) < Math.abs(P[a][0] - t) ? j : a, 0);
            dica.innerHTML = `<b>${hh(pts[i][0])}</b> ${pc(P[i][1])}`; dica.hidden = false;
            dica.style.left = Math.max(0, Math.min(W - dica.offsetWidth, X(P[i][0]) - dica.offsetWidth / 2)) + 'px'; dica.style.top = Math.max(0, Y(P[i][1]) - 40) + 'px';
        };
        el.onpointerleave = () => { dica.hidden = true; };
    }
    const acende = k => { $('nt-graf').querySelectorAll('[data-k]').forEach(e => e.classList.toggle('on', k != null && e.dataset.k === String(k))); };

    /* ---- painel da direita: os assuntos do dia ou um assunto aberto */
    const ini = (x, g) => { const i = $('nt-graf').querySelector(g ? `.nt-pino[data-abre="${g}"]` : `.nt-pino[data-item="${x}"]`); return i ? i.dataset.k : null; };
    function painel() {
        const g = grupo(), el = $('nt-painel');
        if (g) {
            const [v, r] = medida(g);
            el.innerHTML = `<a href="#assuntos" class="nt-volta"><i class="ph-bold ph-caret-left" aria-hidden="true"></i>Assuntos do dia</a><h2 class="nt-h2" id="nt-aberto" tabindex="-1">${esc(g.nome)}</h2>
                <p class="nt-sub">${pl(g.itens.length, 'manchete', 'manchetes')}${v == null ? '' : ` · ${esc(r)} <b>${pc(v)}</b>`}</p>
                <ol class="nt-itens">${g.itens.map((x, i) => `<li data-item="${i}"><span class="nt-n" aria-hidden="true">${i + 1}</span><a href="${esc(x.url)}" target="_blank" rel="noopener nofollow"><strong>${esc(x.titulo)}</strong><span>${hh(x.hora)} · ${esc(x.fonte)} <i class="ph ph-arrow-square-out" aria-hidden="true"></i></span></a></li>`).join('')}</ol>`;
            return;
        }
        el.innerHTML = `<h2 class="nt-h2" id="nt-aberto" tabindex="-1">Os assuntos do dia</h2>` + (S.grupos.length ? `<ol class="nt-assuntos">${S.grupos.map((a, i) => { const [v, r] = medida(a); return `<li><a href="#assunto-${a.id}" data-assunto="${a.id}"><span class="nt-n" aria-hidden="true">${i + 1}</span>
                <span class="nt-a-t"><strong>${esc(a.nome)}</strong><span class="nt-a-m">${esc(a.principal.titulo)}</span><span class="nt-a-q">${pl(a.itens.length, 'manchete', 'manchetes')} · ${hh(a.ini)}${a.fim !== a.ini ? ` a ${hh(a.fim)}` : ''}</span></span>
                ${v == null ? '' : `<span class="nt-a-v"><b>${pc(v)}</b><span>${esc(r)}</span></span>`}</a></li>`; }).join('')}</ol>` : '<p class="nt-sub nt-vazio">As manchetes do dia aparecem aqui assim que saírem.</p>');
    }

    /* ---- todas as manchetes */
    function lista() {
        const k = S.serie === 'dolar' ? 'dolar30' : 'ibov30', mede = x => x[k] == null ? -1 : Math.abs(x[k]), base = S.itens.filter(x => !S.alto || x.impacto === 'alto');
        const ord = base.slice().sort((a, b) => (S.ordem === 'mov' ? mede(b) - mede(a) : 0) || min(b.hora) - min(a.hora)), vis = S.todas ? ord : ord.slice(0, matchMedia('(max-width: 767px)').matches ? 5 : 7);
        $('nt-lista').innerHTML = vis.length ? vis.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener nofollow"><span class="nt-l-h">${hh(x.hora)}</span><span class="nt-l-t"><strong>${esc(x.titulo)}</strong><span><i class="nt-l-hm" aria-hidden="true">${hh(x.hora)} · </i>${esc(x.fonte)}${x.impacto === 'alto' ? ' <em>Alto impacto</em>' : ''}</span></span><span class="nt-l-v"><i>Ibov</i>${pc(x.ibov30)}</span><span class="nt-l-v"><i>Dólar</i>${pc(x.dolar30)}</span></a></li>`).join('') : `<li class="nt-vazio">${S.alto && S.itens.length ? 'Nenhuma manchete de alto impacto neste dia.' : 'Nenhuma manchete neste dia ainda.'}</li>`;
        const b = $('nt-mais'); b.hidden = ord.length <= vis.length && !S.todas || ord.length <= 5; b.textContent = S.todas ? 'Mostrar menos' : `Ver as ${ord.length} manchetes${S.alto ? ' de alto impacto' : ' do dia'}`; b.setAttribute('aria-expanded', S.todas);
        document.querySelectorAll('[data-ordem]').forEach(e => e.setAttribute('aria-pressed', e.dataset.ordem === S.ordem)); $('nt-alto').setAttribute('aria-pressed', S.alto);
        $('nt-arq-dia').hidden = !(S.dias.includes(S.dia) && S.dia !== hojeISO); $('nt-arq-dia').href = $('nt-arq-dia').hidden ? 'manchetes.html' : `manchetes/${S.dia}.html`;   // a página do dia só existe depois do fechamento
    }

    function pauta() {
        const p = S.pauta; if (!p || !(p.temas || []).length) { $('nt-pauta-c').hidden = true; return; }
        const mx = Math.max(...p.temas.flatMap(t => t.dias)), n = p.pregoes.length, met = Math.max(0, n - 5);
        $('nt-pauta').innerHTML = p.temas.map(t => `<li><a href="manchetes.html#${t.id}"><span class="nt-p-t"><strong>${esc(t.nome)}</strong>${t.ibov == null ? '' : `<span>Ibovespa andou ${LX.num(t.ibov, 2)}%</span>`}</span>
            <span class="nt-barras" aria-hidden="true">${t.dias.map((v, i) => `<i${i >= met ? ' class="on"' : ''} style="height:${Math.max(2, v / mx * 30).toFixed(1)}px"></i>`).join('')}</span><b>${t.cinco}<span class="sr-only"> manchetes nos 5 últimos pregões</span></b></a></li>`).join('');
        $('nt-arq-n').textContent = `${LX.num(p.total, 0)} manchetes desde ${+p.desde.slice(8, 10)}/${p.desde.slice(5, 7)}`;
    }

    function tudo() { grafico(); painel(); lista(); }
    function dias() {
        const chips = S.dias.filter(d => d === hojeISO || LX.isBusinessDay(LX.parseISO(d))).slice(0, 3); if (S.dia && !chips.includes(S.dia)) chips[2] = S.dia;
        $('nt-dias').innerHTML = chips.map(d => `<button type="button" class="nt-chip" data-dia="${d}" aria-pressed="${d === S.dia}">${rotDia(d)}</button>`).join('');
        $('nt-dia').value = S.dia;
    }
    function mostrar(m, dia) {
        S.m = sessao(m); S.dia = dia; S.itens = manchetes(m, dia); S.grupos = assuntosDoDia(S.itens, S.nomes, 5);
        if (S.assunto && !grupo()) S.assunto = '';
        if (S.serie === 'acao' && !(grupo() && serieAcao(grupo().tk))) S.serie = 'ibov';
        dias(); tudo();
    }
    const doDia = d => { const av = S.aoVivo && S.aoVivo.mercado; return av && av.data === d ? Promise.resolve(av) : d === hojeISO ? Promise.resolve({ data: d, marcadores: [] }) : fetch(`data/dias/${d}.json`, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null); };
    let pedido = 0;
    function abrirDia(d) { const n = ++pedido; return doDia(d).then(m => { if (n === pedido) mostrar(m || { data: d, marcadores: [] }, d); }); }
    function doEndereco(foco) {
        const id = (/^#assunto-([a-z0-9]+)$/.exec(location.hash) || [])[1] || '', g = S.grupos.find(x => x.id === id);
        S.assunto = g ? id : ''; S.serie = g && g.tk && serieAcao(g.tk) ? 'acao' : S.serie === 'acao' ? 'ibov' : S.serie; tudo();
        if (foco) { $('nt-aberto').focus({ preventScroll: true }); if ($('nt-dia-c').getBoundingClientRect().top < 0) $('nt-dia-c').scrollIntoView({ block: 'start' }); }
    }

    document.addEventListener('click', ev => {
        const b = ev.target.closest('[data-dia],[data-serie],[data-ordem],[data-abre],.nt-pino[data-item]'); if (!b) return;
        if (b.dataset.dia) { S.todas = false; if (location.hash) history.replaceState(null, '', location.pathname + location.search); S.assunto = ''; abrirDia(b.dataset.dia); }
        else if (b.dataset.serie) { S.serie = b.dataset.serie; grafico(); lista(); const f = $('nt-series').querySelector(`[data-serie="${S.serie}"]`); if (f) f.focus({ preventScroll: true }); }
        else if (b.dataset.ordem) { S.ordem = b.dataset.ordem; lista(); }
        else if (b.dataset.abre) location.hash = 'assunto-' + b.dataset.abre;
        else { const a = $('nt-painel').querySelector(`li[data-item="${b.dataset.item}"] a`); if (a) { a.focus(); a.scrollIntoView({ block: 'nearest' }); } }
    });
    ['pointerover', 'focusin'].forEach(e => $('nt-painel').addEventListener(e, ev => { const a = ev.target.closest('[data-assunto],li[data-item]'); acende(a ? a.dataset.assunto ? ini(null, a.dataset.assunto) : ini(a.dataset.item) : null); }));
    $('nt-painel').addEventListener('pointerleave', () => acende(null));
    $('nt-alto').addEventListener('click', () => { S.alto = !S.alto; lista(); }); $('nt-mais').addEventListener('click', () => { S.todas = !S.todas; lista(); });
    $('nt-dia').addEventListener('change', ev => { S.todas = false; S.assunto = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search); abrirDia(ev.target.value); });
    addEventListener('hashchange', () => doEndereco(true));
    let larg = 0; new ResizeObserver(() => { const w = $('nt-graf').clientWidth; if (w && w !== larg) { larg = w; if (S.dia) grafico(); } }).observe($('nt-graf'));

    Promise.all([puxar(AOVIVO).then(a => a || puxar('data/noticias-agora.json')), puxar('data/dias/indice.json'), puxar('data/busca.json'), LX.dados('cotacoes'), LX.dados('acoes-dia'), puxar('data/pauta.json')]).then(([av, ind, bus, cot, ac, pa]) => {
        S.aoVivo = av; S.cot = cot; S.acoes = ac; S.pauta = pa; ((bus && bus.acoes) || []).forEach(([c, n]) => { S.nomes[c] = n; });
        const util = LX.isBusinessDay(LX.todayBRT()), temHoje = !!(av && av.mercado && av.mercado.data === hojeISO), cedo = manchetes(null, hojeISO).length;
        S.dias = ((ind && ind.dias) || []).filter(d => d !== hojeISO).slice().reverse(); if (temHoje || cedo) S.dias.unshift(hojeISO);
        $('nt-dia').innerHTML = S.dias.map(d => `<option value="${d}">${rotDia(d)}</option>`).join('');
        const q = new URLSearchParams(location.search).get('dia'), d = q && S.dias.includes(q) ? q : S.dias.find(x => x !== hojeISO || util && (temHoje || cedo >= 3)) || S.dias[0];
        pauta(); if (d) abrirDia(d).then(() => { if (location.hash) doEndereco(false); $('nt').removeAttribute('data-espera'); }); else { mostrar({ marcadores: [] }, hojeISO); $('nt').removeAttribute('data-espera'); }
    });
    // hoje: preços e manchetes novos a cada minuto, sem tirar a pessoa do assunto que abriu
    LX.manterFresco(() => { if (S.dia !== hojeISO) return; Promise.all([puxar(AOVIVO), LX.dados('cotacoes', true), LX.dados('acoes-dia', true)]).then(([a, cot, ac]) => { S.cot = cot || S.cot; S.acoes = ac || S.acoes; if (!a) return; S.aoVivo = a; const f = document.activeElement, dentro = f && $('nt-painel').contains(f); if (!dentro) abrirDia(hojeISO); }); }, 60000);
})(typeof window !== 'undefined' ? window : globalThis);

/* Lectnex — home limpa (24/12/2026). Uma informação aparece uma vez só, nesta ordem:
   estado da B3 · Plantão (só perto de dado forte) · Leitura do Dia · quadro que muda com a hora · eventos · contratos ·
   notícias · termômetro · Lex e Tio Beto. O texto comprido fica atrás do "?".
   Regras que não mudam: nada inventado (sem dado, o bloco diz isso ou some); Ibovespa à vista não é WIN, dólar à vista não é WDO;
   de notícia só título, fonte, horário e link; Ibovespa e dólar vêm de um estado só (MKT), o mesmo do Modo Pregão. */
(function () {
    const $ = id => document.getElementById(id);
    if (!$('quadro') || !window.LX) return;
    const esc = LX.esc, TZ = 'America/Sao_Paulo', H3 = 3 * 36e5;
    const AOVIVO = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json';
    const hm = d => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
    const hh = d => hm(d).replace(/^0/, '').replace(':', 'h');                                   // 7h03
    const diaDe = d => d.toLocaleDateString('en-CA', { timeZone: TZ });                          // dia em Brasília, não o do navegador
    const dm = iso => iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '';
    const semDm = iso => iso ? `${LX.weekday(LX.parseISO(iso))} ${dm(iso)}` : '';
    const hojeISO = () => LX.iso(LX.todayBRT());
    const sinal = v => v > 0 ? '+' : v < 0 ? '−' : '';
    const pctTxt = v => v == null || !isFinite(v) ? '—' : `${sinal(v)}${LX.num(Math.abs(v), 2)}%`;
    const corV = v => v > 0 ? 'lx-ed-pos' : v < 0 ? 'lx-ed-neg' : '';
    const pais = p => ({ BR: 'Brasil', US: 'EUA', CN: 'China', EU: 'Europa', JP: 'Japão', UK: 'Reino Unido' }[p] || p || '');
    const ligarPush = () => { try { LX.pushButtons && LX.pushButtons(); } catch (_) { } };
    const tenta = (...fs) => fs.forEach(f => { try { f(); } catch (e) { console.error(e); } });

    // Personalizar (assets/lectnex-painel.js): preferências salvas só neste navegador
    window.lxPainel = () => { try { return Object.assign({ foco: 'ambos', acoes: [], ocultas: [] }, JSON.parse(localStorage.getItem('lectnex-painel-v1') || '{}')); } catch (_) { return { foco: 'ambos', acoes: [], ocultas: [] }; } };

    /* ---------- a mesma notícia em vários veículos vira uma linha só ----------
       Regra conservadora: junta quando citam a mesma empresa e o mesmo tipo de fato, ou quando os títulos são quase iguais. */
    (function () {
        const PARADAS = new Set('a o as os de da do das dos e em no na nos nas um uma uns umas por para com sem sobre ao aos à às que se sua seu suas seus mais menos após apos ate até entre como diz dizem the of to in on for and is are at by from with after its as sao são foi ser tem têm ter vai'.split(' '));
        const TIPOS = {
            resultado: /\b(lucro|lucros|prejuizo|prejuizos|balanco|balancos|resultado|resultados|receita|ebitda|earnings|profit|loss|lucrou|lucra)\b/,
            proventos: /\b(dividendo|dividendos|jcp|proventos|juros sobre capital)\b/,
            recompra: /\b(recompra|buyback)\b/,
            aquisicao: /\b(aquisicao|adquire|compra da|compra de|fusao|incorporacao|merger|acquisition)\b/,
            comando: /\b(ceo|presidente|diretor|renuncia|deixa o cargo|novo comando|nomeia)\b/,
            rating: /\b(rebaixa|eleva|recomendacao|preco-alvo|rating|upgrade|downgrade)\b/,
            oferta: /\b(follow-on|ipo|oferta de acoes|emissao)\b/,
            producao: /\b(producao|vendas|entregas|operacional)\b/
        };
        const tri = t => { const m = t.match(/\b([1-4])\s?t\s?(\d{2})?\b|\b([1-4])o?\s?tri(mestre)?\b|\b(primeiro|segundo|terceiro|quarto) trimestre\b|\bq([1-4])\b/); if (!m) return null; const ord = { primeiro: 1, segundo: 2, terceiro: 3, quarto: 4 }; return String(m[1] || m[3] || ord[m[5]] || m[6]); };
        const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/º|ª/g, 'o').replace(/[^a-z0-9%$\- ]/g, ' ').replace(/\s+/g, ' ').trim();
        let NOMES = {}; // nome da empresa (minúsculo) → ticker, a partir das cotações do site
        LX.dados('cotacoes').then(c => { (c && [...(c.itens || []), ...(c.mapa || [])] || []).forEach(x => { if (x.ticker && x.nome) { const n = norm(x.nome).split(' ')[0]; if (n.length > 2) NOMES[n] = x.ticker; } NOMES[norm(x.ticker || '').replace(/\d+$/, '')] = x.ticker; }); });
        const perfil = n => {
            if (n.__p) return n.__p;
            const t = norm(n.titulo), toks = t.split(' ').filter(w => w.length > 2 && !PARADAS.has(w));
            const ents = new Set(n.tickers || []); toks.forEach(w => { if (NOMES[w]) ents.add(NOMES[w]); }); if (/\bb3\b/.test(t)) ents.add('B3SA3');
            const tipos = new Set(Object.entries(TIPOS).filter(([, re]) => re.test(t)).map(([k]) => k));
            return (n.__p = { toks: new Set(toks), ents, tipos, tri: tri(t), quando: new Date(n.publicado || 0).getTime() });
        };
        const jac = (a, b) => { let i = 0; a.forEach(x => { if (b.has(x)) i++; }); return i / (a.size + b.size - i || 1); };
        function mesmoFato(x, y) {
            const a = perfil(x), b = perfil(y);
            if (x.fonte && x.fonte === y.fonte && x.titulo === y.titulo) return true;
            if (Math.abs(a.quando - b.quando) > 30 * 3600e3) return false;
            const ent = [...a.ents].some(e => b.ents.has(e)), tipo = [...a.tipos].filter(k => b.tipos.has(k));
            if (a.tri && b.tri && a.tri !== b.tri) return false;            // trimestres diferentes: fatos diferentes
            if (a.tipos.size && b.tipos.size && !tipo.length) return false;  // tipos de fato diferentes
            const j = jac(a.toks, b.toks);
            if (ent && tipo.includes('resultado') && (a.tri || b.tri || j >= 0.15)) return true;
            if (ent && tipo.length && j >= 0.3) return true;
            return j >= 0.6 && Math.abs(a.quando - b.quando) <= 12 * 3600e3;
        }
        // lista (já filtrada) → [{ principal, outras: [...] }], na ordem da mais recente cobertura
        LX.agruparNoticias = function (lista) {
            const grupos = [];
            (lista || []).filter(n => n && n.titulo).slice().sort((a, b) => new Date(b.publicado) - new Date(a.publicado)).forEach(n => {
                const g = grupos.find(g => g.itens.every(m => mesmoFato(m, n))); // precisa bater com todas do grupo
                if (g) g.itens.push(n); else grupos.push({ itens: [n] });
            });
            return grupos.map(g => {
                const ord = g.itens.slice().sort((a, b) => (b.impacto === 'alto') - (a.impacto === 'alto') || new Date(a.publicado) - new Date(b.publicado));
                return { principal: ord[0], outras: ord.slice(1).sort((a, b) => new Date(a.publicado) - new Date(b.publicado)), recente: Math.max(...g.itens.map(x => new Date(x.publicado).getTime())), alto: g.itens.some(x => x.impacto === 'alto') };
            });
        };
    })();

    /* ================= estado único dos dados ================= */
    const MKT = { sa: null, amp: null, serie: null, arq: null, cot: null, fx: null, cal: null, leitura: null, abertura: null, ptax: null, edicoes: null, videos: null, notas: null, destaque: null, antes: null, noticias: [] };
    let SEL = null; try { SEL = localStorage.getItem('lectnex-ativo'); } catch (_) { }
    let ESCOLHEU = !!SEL && SEL !== 'IBOV'; if (!SEL) SEL = 'IBOV';
    const comStatus = (d, mercado, atraso, intervalo) => Object.assign(d, { st: d.preco != null && !d.quando
        ? { estado: 'sem-hora', rotulo: 'Horário da cotação não informado pela fonte', curto: 'horário não informado', alerta: true }
        : LX.statusCotacao({ quando: d.quando, lido: d.lido, mercado, atraso, intervalo }) });
    // registro de um dia a partir de uma série de 5 min (a do dia, ao vivo, ou a última sessão arquivada em data/dias)
    // dólar: só até o fechamento do câmbio à vista (17h); depois disso o Yahoo segue com o mercado internacional (18/12: +0,21% falso)
    const pontosDe = (sr, tipo) => { const x = sr && sr[tipo]; if (!x || !Array.isArray(x.pontos)) return []; const p = x.pontos.filter(p => p && isFinite(p[1])); return tipo === 'dolar' ? LX.dolarAteFechamento(p, x.oficial) : LX.ibovComFim(p, sr.data); };
    function deSerie(sr, tipo) {
        const pts = pontosDe(sr, tipo); if (!pts.length) return null;
        const ult = pts[pts.length - 1], arqPts = pontosDe(MKT.arq, tipo);
        // "fechamento anterior" = o último valor da sessão arquivada anterior, para bater com o bloco "Fechamento de dd/mm"
        const usaArq = MKT.arq && MKT.arq.data < sr.data && arqPts.length;
        const ant = usaArq ? arqPts[arqPts.length - 1][1] : (+sr[tipo].anterior || null);
        const d = comStatus({ preco: ult[1], var: ant ? (ult[1] / ant - 1) * 100 : null, varAbs: ant ? ult[1] - ant : null, anterior: ant, pontos: pts,
            data: sr.data, hora: ult[0], quando: new Date(`${sr.data}T${ult[0]}:00-03:00`), lido: sr.atualizado_em, fonte: 'Yahoo Finance · barras de 5 min',
            base: usaArq ? `desde o fechamento de ${LX.brShort(LX.parseISO(MKT.arq.data))}` : 'desde o fechamento anterior' }, tipo === 'ibov' ? 'b3' : 'b3f', null, 20);
        // fechamento oficial do dólar à vista (o mesmo da imprensa, via Leitura do Dia): ponto das 17h gravado em data/dias
        const ofi = tipo === 'dolar' && sr[tipo].oficial && ult[0] === '17:00' ? sr[tipo].oficial : null;
        if (ofi) d.fonte = 'fechamento oficial do dólar à vista (' + LX.esc(String(ofi.fonte || 'imprensa')) + '); no dia, Yahoo Finance · barras de 5 min';
        // fechamento provisório (barra das 16h55) até o oficial chegar com a Leitura do Dia: selo em todos os blocos que usam este registro
        if (tipo === 'dolar' && !ofi && LX.dolarProvisorio(sr)) {
            const dmP = sr.data === hojeISO() ? '' : LX.brShort(LX.parseISO(sr.data)) + ' ';
            d.prov = true;
            d.fonte = 'Yahoo Finance · barra das 16h55 (provisório; o oficial vem com a Leitura do Dia)';
            d.st = { estado: 'provisorio', rotulo: `Fechamento provisório${dmP ? ' de ' + dmP.trim() : ''} · barra das ${ult[0].replace(':', 'h')} BRT · o oficial chega com a Leitura do Dia`, curto: `${dmP}${ult[0].replace(':', 'h')}`, secundario: d.st.secundario };
        }
        if (tipo === 'dolar' && sr.data === hojeISO() && !LX.isBusinessDay(LX.todayBRT())) d.st = Object.assign({}, d.st, { secundario: ['câmbio local fechado hoje: cotação do mercado internacional', d.st.secundario].filter(Boolean).join(' · ') });
        return d;
    }
    function ativoIndice(tipo) {
        const vivo = deSerie(MKT.serie, tipo); if (vivo) return vivo;
        const arq = deSerie(MKT.arq, tipo); if (arq) return arq;   // ex.: feriado sem barras do índice hoje → última sessão, com a data visível
        if (tipo === 'ibov') {
            const i = MKT.cot && (MKT.cot.itens || []).find(x => x.ticker === 'IBOV');
            if (i) return comStatus({ preco: i.preco, var: i.var_pct, data: i.hora ? diaDe(new Date(i.hora)) : null, hora: i.hora ? hm(new Date(i.hora)) : null, quando: i.hora || null, lido: MKT.cot.atualizado_em, fonte: 'Yahoo Finance', base: 'no dia' }, 'b3', 15, 25);
        }
        if (tipo === 'dolar' && MKT.fx) {
            const t = MKT.fx.time ? new Date(MKT.fx.time) : null;
            return comStatus({ preco: +MKT.fx.bid, var: +MKT.fx.pct, data: t ? diaDe(t) : null, hora: t ? hm(t) : null, quando: t, lido: null, fonte: 'AwesomeAPI', base: 'em 24 h (AwesomeAPI)' }, 'b3f', null, 5);
        }
        return null;
    }
    // Ações: a cotação mais recente entre a lista (itens) e o mapa
    function acoes() {
        const c = MKT.cot; if (!c) return [];
        const porT = {};
        (c.mapa || []).forEach(x => { porT[x.ticker] = Object.assign({ t: x.hora || c.mapa_em }, x); });
        (c.itens || []).forEach(x => { if (x.ticker !== 'IBOV') porT[x.ticker] = Object.assign({}, porT[x.ticker] || {}, x, { t: x.hora || c.atualizado_em }); });
        return Object.values(porT);
    }
    function catalogo() {
        const lista = [{ id: 'IBOV', nome: 'Ibovespa', sub: 'Índice à vista · B3', d: ativoIndice('ibov'), dec: 0, pre: '' },
                       { id: 'USDBRL', nome: 'Dólar comercial', sub: 'USD/BRL à vista (não é o contrato WDO)', d: ativoIndice('dolar'), dec: 4, pre: 'R$ ' }];
        const itens = new Set(((MKT.cot && MKT.cot.itens) || []).map(x => x.ticker));
        acoes().filter(a => itens.has(a.ticker)).forEach(a => {
            const d = comStatus({ preco: a.preco, var: a.var_pct, data: a.t ? diaDe(new Date(a.t)) : null, hora: a.t ? hm(new Date(a.t)) : null, quando: a.t || null, lido: MKT.cot.atualizado_em, fonte: 'Yahoo Finance', base: 'no dia' }, 'b3', 15, 25);
            // série de 5 min do mesmo pregão da cotação (data/acoes-dia.json, gravada pelo coletor de cotações)
            const s = MKT.sa && MKT.sa.acoes && MKT.sa.acoes[a.ticker];
            if (s && Array.isArray(s.pontos) && s.pontos.length >= 2 && s.data === d.data) Object.assign(d, { pontos: s.pontos, anterior: s.anterior || null, fonte: 'Yahoo Finance · barras de 5 min' });
            lista.push({ id: a.ticker, nome: a.ticker, sub: (a.nome || '') + (a.setor ? ' · ' + a.setor : ''), acao: a, dec: 2, pre: 'R$ ', d });
        });
        return lista;
    }
    // Ações: a cotação mais recente entre a lista (itens) e o mapa
    function acoes() {
        const c = MKT.cot; if (!c) return [];
        const porT = {};
        (c.mapa || []).forEach(x => { porT[x.ticker] = Object.assign({ t: x.hora || c.mapa_em }, x); });
        (c.itens || []).forEach(x => { if (x.ticker !== 'IBOV') porT[x.ticker] = Object.assign({}, porT[x.ticker] || {}, x, { t: x.hora || c.atualizado_em }); });
        return Object.values(porT);
    }
    function catalogo() {
        const lista = [{ id: 'IBOV', nome: 'Ibovespa', d: ativoIndice('ibov'), dec: 0, pre: '' }, { id: 'USDBRL', nome: 'Dólar', d: ativoIndice('dolar'), dec: 4, pre: 'R$ ' }];
        const itens = new Set(((MKT.cot && MKT.cot.itens) || []).map(x => x.ticker));
        acoes().filter(a => itens.has(a.ticker)).forEach(a => {
            const d = comStatus({ preco: a.preco, var: a.var_pct, data: a.t ? diaDe(new Date(a.t)) : null, hora: a.t ? hm(new Date(a.t)) : null, quando: a.t || null, lido: MKT.cot.atualizado_em, fonte: 'Yahoo Finance', base: 'no dia' }, 'b3', 15, 25);
            const s = MKT.sa && MKT.sa.acoes && MKT.sa.acoes[a.ticker];   // série de 5 min do mesmo pregão da cotação
            if (s && Array.isArray(s.pontos) && s.pontos.length >= 2 && s.data === d.data) Object.assign(d, { pontos: s.pontos, anterior: s.anterior || null, fonte: 'Yahoo Finance · barras de 5 min' });
            lista.push({ id: a.ticker, nome: a.ticker, acao: a, dec: 2, pre: 'R$ ', d });
        });
        return lista;
    }
    // o Modo Pregão lê daqui o mesmo valor e o mesmo status de cada ativo
    LX.mesaAtivo = id => { const a = catalogo().find(x => x.id === id); return a ? a.d : null; };

    /* ================= quadro que muda com a hora ================= */
    // antes da abertura: o exterior de hoje (robô das 8h40; antes dele, os números da Leitura do Dia, das 7h30)
    const NOMES_EXT = [[/s&p/i, 'S&P futuro'], [/nasdaq/i, 'Nasdaq futuro'], [/dxy|d[oó]lar global/i, 'Dólar global'], [/brent/i, 'Brent'], [/ewz/i, 'Brasil em NY'],
        [/stoxx|europa/i, 'Europa'], [/xangai|china/i, 'China'], [/nikkei|jap/i, 'Japão'], [/ouro/i, 'Ouro']];
    const nomeExt = n => { const i = NOMES_EXT.findIndex(([re]) => re.test(n)); return i < 0 ? [99, n.replace(/\s*\(.*?\)/g, '')] : [i, NOMES_EXT[i][1]]; };
    function exterior() {
        const hoje = hojeISO(), L = MKT.leitura && MKT.leitura.data === hoje ? MKT.leitura.exterior || [] : [], A = MKT.abertura && MKT.abertura.data === hoje ? MKT.abertura.exterior || [] : [];
        const daLeitura = L.map(x => {
            const [i, nome] = nomeExt(x.ativo || ''), m = /([+\-−])?\s*(\d+(?:,\d+)?)\s*%/.exec((x.variacao || '').replace(/\([^)]*\)/g, ''))   /* "+8 pb (5,10%)": o que está entre parênteses é o nível, não a variação */, par = /\(([^)]+)\)/.exec(x.variacao || '');
            return m && { i, nome, v: +m[2].replace(',', '.') * (/[-−]/.test(m[1] || '') ? -1 : 1), casas: (m[2].split(',')[1] || '').length, nivel: par ? par[1] : '' };
        }).filter(Boolean);
        let itens = daLeitura, quando = null;
        const hL = L.map(x => /(\d{1,2}h\d{2})/.exec(x.ativo || '')).find(Boolean); if (hL) quando = hL[1];
        if (A.filter(x => x && x.var != null).length >= 4) {
            itens = A.filter(x => x && x.var != null).map(x => { const [i, nome] = nomeExt(x.nome); return { i, nome, v: x.var, casas: 2, nivel: i === 2 ? LX.num(x.preco, 2) : i === 3 ? 'US$ ' + LX.num(x.preco, 2) : '' }; });
            // Brent: no Yahoo a variação mistura dois vencimentos do contrato; quando a Leitura do Dia traz a da imprensa, vale a dela
            const daHora = x => x && Object.assign(x, { nivel: hL ? hL[1] : x.nivel }), br = daHora(daLeitura.find(x => x.i === 3)); if (br) itens = itens.filter(x => x.i !== 3).concat(br);
            const ewz = daHora(daLeitura.find(x => x.i === 4)); if (ewz) itens.push(ewz);
            const t = A.map(x => x.quando).filter(Boolean).sort().pop(); if (t) quando = hh(new Date(t));
        }
        itens = itens.sort((a, b) => a.i - b.i).slice(0, 6); if (itens.length % 2) itens.pop();
        return itens.length >= 4 ? { itens, quando } : null;
    }
    function modo() {
        const e = LX.estadoMercado(), hoje = hojeISO(), ib = ativoIndice('ibov'), us = ativoIndice('dolar');
        const temHoje = [ib, us].some(d => d && d.data === hoje && d.pontos && d.pontos.length > 1), ext = exterior();
        if (e.fase === 'aberto' && temHoje) return { m: 'pregao', ib, us };
        if ((e.fase === 'pre' || e.fase === 'aberto') && ext) return { m: 'pre', ib, us, ext, esperando: e.fase === 'aberto' };
        return { m: 'fech', ib, us };
    }
    const TAG = { pre: 'PRÉ-MERCADO', pregao: 'PREGÃO', fech: 'FECHAMENTO' };
    function quadro() {
        const q = modo(), { ib, us } = q, hoje = hojeISO(), box = $('quadro');
        box.dataset.modo = q.m;
        $('qd-tag').textContent = TAG[q.m];
        $('qd-pre').hidden = q.m !== 'pre'; $('qd-dia').hidden = q.m === 'pre';
        const ref = [ib, us].filter(Boolean).map(d => d.data).filter(Boolean).sort().pop();
        if (q.m === 'pre') {
            $('qd-hora').textContent = `${semDm(hoje)}${q.ext.quando ? ' · ' + q.ext.quando : ''}`;
            $('qd-ext').innerHTML = q.ext.itens.map(x => `<li><span class="lx-hm-rot">${esc(x.nome)}${x.nivel ? ` <span class="lx-hm-niv">${esc(x.nivel)}</span>` : ''}</span><strong class="lx-hm-num ${corV(x.v)}">${sinal(x.v)}${LX.num(Math.abs(x.v), x.casas)}%</strong></li>`).join('');
            const linha = (nome, d, pre, dec) => d && d.preco != null ? `<span>${nome} <b class="lx-hm-mono">${pre}${LX.num(d.preco, dec)}</b> <b class="lx-hm-mono ${corV(d.var)}">${pctTxt(d.var)}</b>${d.prov ? ' ' + LX.seloProvisorio() : ''}</span>` : '';
            const ontem = LX.iso(LX.addDays(LX.todayBRT(), -1));
            $('qd-ontem').innerHTML = `<span class="lx-hm-rot">${ref === ontem ? 'Ontem fechou' : `Fechamento de ${semDm(ref)}`}${q.esperando ? ' · os de hoje entram já já' : ''}</span>` + linha('Ibovespa', ib, '', 0) + linha('Dólar', us, 'R$ ', 4);
            return;
        }
        const ult = [ib, us].filter(d => d && d.data === hoje).map(d => d.hora).filter(Boolean).sort().pop();
        $('qd-hora').textContent = q.m === 'pregao' ? `${dm(hoje)}${ult ? ' · ' + ult.replace(/^0/, '').replace(':', 'h') : ''} · atraso 15 min` : semDm(ref);
        // valor de outro dia (ex.: 9h30, o Ibovespa ainda não abriu) ou atrasado: a tela diz
        const nota = d => !d ? 'cotação indisponível' : d.data && ref && d.data !== (q.m === 'pregao' ? hoje : ref) ? `fechamento de ${dm(d.data)}` : d.st && d.st.alerta ? d.st.curto : '';
        const li = (nome, d, pre, dec) => `<li><span class="lx-hm-rot">${nome}</span><strong class="lx-hm-num">${d && d.preco != null ? pre + LX.num(d.preco, dec) : '—'}</strong><span class="lx-hm-var ${corV(d && d.var)}">${d ? pctTxt(d.var) : ''}</span>${d && d.prov ? ' ' + LX.seloProvisorio() : ''}${nota(d) ? `<span class="lx-hm-aviso">${esc(nota(d))}</span>` : ''}</li>`;
        $('fx-lista').innerHTML = li('Ibovespa', ib, '', 0) + li('Dólar', us, 'R$ ', 4);
        chips(); grafico();
    }

    /* ---------- botões de ativo e gráfico do dia ---------- */
    const RAPIDOS = [['IBOV', 'Ibov'], ['USDBRL', 'Dólar'], ['PETR4', 'PETR4'], ['VALE3', 'VALE3']];
    // sem escolha da pessoa e com o Ibovespa ainda fechado (9h às 10h15), o gráfico mostra o dólar, que já negocia
    function atual() {
        const cat = catalogo(); let id = cat.some(a => a.id === SEL) ? SEL : 'IBOV';
        if (!ESCOLHEU && $('quadro').dataset.modo === 'pregao') { const ib = cat[0].d, us = cat[1].d, h = hojeISO(); if (!(ib && ib.data === h) && us && us.data === h) id = 'USDBRL'; }
        return cat.find(a => a.id === id);
    }
    function chips() {
        const cat = catalogo(), a = atual(), outros = cat.filter(x => x.acao && !RAPIDOS.some(([id]) => id === x.id));
        $('ms-rapidos').querySelectorAll('[data-rapido]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rapido === a.id)));
        const s = $('ms-trocar'), foraDosRapidos = outros.some(x => x.id === a.id);
        s.parentElement.classList.toggle('on', foraDosRapidos);
        const h = `<option value="">+ ativos</option>` + outros.map(x => `<option value="${x.id}">${esc(x.id)}${x.d && x.d.var != null ? ' · ' + pctTxt(x.d.var) : ''}</option>`).join('');
        if (s.dataset.h !== h) { s.dataset.h = h; s.innerHTML = h; }
        s.value = foraDosRapidos ? a.id : '';
    }
    function selecionar(id) {
        if (!id) return;
        SEL = id; ESCOLHEU = true; try { localStorage.setItem('lectnex-ativo', id); } catch (_) { }
        NT_ABERTA = null; chips(); grafico();
        LX.track && LX.track('ativo_selecionado', { ativo: id });
    }
    $('ms-rapidos').addEventListener('click', ev => { const b = ev.target.closest('[data-rapido]'); if (b) selecionar(b.dataset.rapido); });
    $('ms-trocar').addEventListener('change', ev => selecionar(ev.target.value || 'IBOV'));
    // o cartão muda de altura quando a edição ao lado troca: o gráfico é redesenhado no tamanho novo (30/12: ficava por cima dos botões)
    if ('ResizeObserver' in window) new ResizeObserver(() => { const b = $('ms-chart'), g = b.querySelector(':scope > svg'); if (g && (Math.abs(g.clientHeight - b.clientHeight) > 1 || Math.abs(g.clientWidth - b.clientWidth) > 1)) requestAnimationFrame(grafico); }).observe($('ms-chart'));
    LX.mesaAbrir = id => { if (!catalogo().some(x => x.id === id)) return false; selecionar(id); $('quadro').scrollIntoView({ block: 'start' }); return true; };

    function grafico() {
        const a = atual(), box = $('ms-chart'), linhaTxt = $('ms-linha'); if (!a || $('qd-dia').hidden) return;
        const d = a.d;
        // sem barras de 5 min: gráfico diário de 3 meses (TradingView, com atraso) no mesmo espaço, nunca um quadro vazio
        if (!d || !d.pontos || d.pontos.length < 2) {
            const sym = a.id === 'IBOV' ? 'BMFBOVESPA:IBOV' : a.id === 'USDBRL' ? 'FX_IDC:USDBRL' : 'BMFBOVESPA:' + a.id;
            linhaTxt.innerHTML = `<b>${esc(a.nome)}</b> ${d && d.preco != null ? `<span class="lx-hm-mono">${a.pre}${LX.num(d.preco, a.dec)}</span> <span class="lx-hm-mono ${corV(d.var)}">${pctTxt(d.var)}</span> · ` : ''}últimos 3 meses`;
            box.onpointermove = box.onpointerdown = box.onpointerleave = null;
            if (box.dataset.tv === sym) return;   // já carregado: a atualização de cada minuto não recarrega o gráfico
            box.dataset.tv = sym;
            box.innerHTML = '<div class="tradingview-widget-container absolute inset-0"><div class="tradingview-widget-container__widget h-full"></div></div>';
            const sc = document.createElement('script');
            sc.src = 'https://s3.tradingview.com/external-embedding/embed-widget-mini-symbol-overview.js'; sc.async = true;
            sc.textContent = JSON.stringify({ symbol: sym, width: '100%', height: '100%', locale: 'br', dateRange: '3M', colorTheme: document.documentElement.classList.contains('dark') ? 'dark' : 'light', isTransparent: true, autosize: true, chartOnly: true, noTimeScale: false });
            box.firstElementChild.appendChild(sc);
            box.setAttribute('aria-label', `${a.nome}: gráfico diário dos últimos 3 meses`); return;
        }
        delete box.dataset.tv;
        const pts = d.pontos, vals = pts.map(p => p[1]), ant = d.anterior, mnV = Math.min(...vals), mxV = Math.max(...vals);
        linhaTxt.innerHTML = a.acao
            ? `<b>${esc(a.id)}</b> <span class="lx-hm-mono">R$ ${LX.num(d.preco, 2)}</span> <span class="lx-hm-mono ${corV(d.var)}">${pctTxt(d.var)}</span> · <a href="acoes/${a.id.toLowerCase()}.html">página da ação ›</a>`
            : `<b>${a.nome}</b> · mín. <span class="lx-hm-mono">${LX.num(mnV, a.dec)}</span> · máx. <span class="lx-hm-mono">${LX.num(mxV, a.dec)}</span>`;
        const W = box.clientWidth || 340, H = box.clientHeight || 150, L = 0, R = 0, T = 10, B = 20;
        const mn0 = Math.min(mnV, ant || Infinity), mx0 = Math.max(mxV, ant || -Infinity), pad = (mx0 - mn0) * 0.08 || mx0 * 0.001, mn = mn0 - pad, mx = mx0 + pad;
        const t2m = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
        const aberto = d.data === hojeISO() && LX.estadoMercado().fase === 'aberto', t0 = t2m(pts[0][0]), fim = t2m(pts[pts.length - 1][0]);
        const t1 = Math.max(fim, aberto ? (a.id === 'USDBRL' ? 17 * 60 : 18 * 60) : 0, t0 + 30);
        const X = s => L + (t2m(s) - t0) / (t1 - t0) * (W - L - R), Y = v => T + (mx - v) / (mx - mn) * (H - T - B);
        const ultV = vals[vals.length - 1], up = ant ? ultV >= ant : ultV >= vals[0], c = up ? 'pos' : 'neg', yb = ant ? Y(ant) : H - B;
        const linha = pts.map(p => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ');
        const falta = a.id === 'IBOV' && LX.trechoSemBarras(pts);   // 16h55 a 17h55 sem barras na fonte: tracejado até o fechamento
        const passo = t1 - t0 > 300 ? 120 : 60, ticks = []; for (let m = Math.ceil(t0 / 60) * 60; m <= t1; m += passo) ticks.push(m);
        const hTxt = m => `${Math.floor(m / 60)}h`;
        box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="block" aria-hidden="true">
            <polygon points="${X(pts[0][0])},${yb} ${linha} ${X(pts[pts.length - 1][0]).toFixed(1)},${yb}" class="lx-hm-area ${c}"/>
            ${ant ? `<line x1="0" x2="${W}" y1="${yb}" y2="${yb}" class="lx-hm-base"/>` : ''}
            <polyline points="${falta ? linha.slice(0, linha.lastIndexOf(' ')) : linha}" class="lx-hm-linha ${c}"/>${falta ? `<polyline points="${linha.split(' ').slice(-2).join(' ')}" class="lx-hm-linha ${c}" stroke-dasharray="3 4"/>` : ''}
            ${ticks.map(m => { const x = L + (m - t0) / (t1 - t0) * (W - L - R); return `<text x="${x.toFixed(1)}" y="${H - 4}" text-anchor="${x < 12 ? 'start' : x > W - 12 ? 'end' : 'middle'}" class="lx-hm-eixo">${hTxt(m)}</text>`; }).join('')}
            <g id="ms-cross" class="hidden"><line id="ms-cx" y1="${T}" y2="${H - B}" class="lx-hm-cruz"/><circle id="ms-cc" r="4" class="lx-hm-pt"/></g></svg>
            <div id="ms-tip" class="hidden lx-hm-tip"></div>`;
        box.setAttribute('aria-label', `${a.nome}: barras de 5 minutos de ${pts[0][0]} a ${pts[pts.length - 1][0]}, último ${LX.num(ultV, a.dec)}, ${pctTxt(d.var)} sobre o fechamento anterior`);
        pontosNoticia(a, d, box, X, Y, W, t2m);
        const mover = ev => {
            const r = box.getBoundingClientRect(), x = ev.clientX - r.left; let best = 0, bd = Infinity;
            pts.forEach((p, i) => { const dx = Math.abs(X(p[0]) - x); if (dx < bd) { bd = dx; best = i; } });
            const p = pts[best], cx = X(p[0]), cy = Y(p[1]), varp = ant ? (p[1] / ant - 1) * 100 : null, tip = $('ms-tip');
            $('ms-cross').classList.remove('hidden'); $('ms-cx').setAttribute('x1', cx); $('ms-cx').setAttribute('x2', cx); $('ms-cc').setAttribute('cx', cx); $('ms-cc').setAttribute('cy', cy);
            tip.innerHTML = `${p[0].replace(':', 'h')} · ${a.pre}${LX.num(p[1], a.dec)}${varp != null ? ` · ${pctTxt(varp)}` : ''}`; tip.classList.remove('hidden');
            tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, cx - tip.offsetWidth / 2)) + 'px';
        };
        box.onpointermove = mover; box.onpointerdown = mover;
        box.onpointerleave = () => { const x = $('ms-cross'), t = $('ms-tip'); x && x.classList.add('hidden'); t && t.classList.add('hidden'); };
    }

    /* ---------- notícias no gráfico grande: um ponto na hora de cada notícia sobre o ativo; um toque mostra a manchete ---------- */
    let NT_ABERTA = null; // url da notícia aberta: o gráfico é redesenhado a cada minuto e a manchete continua aberta
    function pontosNoticia(a, d, box, X, Y, W, t2m) {
        const pts = d.pontos, ini = t2m(pts[0][0]), semFim = a.id === 'IBOV' && LX.trechoSemBarras(pts), fim = t2m(pts[pts.length - (semFim ? 2 : 1)][0]) + 5;   // sem barras de 16h55 a 17h55 não há linha onde pôr o ponto
        const casa = n => a.acao ? (n.tickers || []).includes(a.id) : (n.ativos || []).includes(a.id === 'IBOV' ? 'WIN' : 'WDO');
        const nh = (MKT.noticias || []).filter(n => n && n.publicado && n.url && (!LX.noticiaNaHome || LX.noticiaNaHome(n)) && casa(n) && diaDe(new Date(n.publicado)) === d.data);
        const gs = (LX.agruparNoticias ? LX.agruparNoticias(nh) : nh.map(n => ({ principal: n, outras: [], alto: n.impacto === 'alto' })));
        const cand = gs.map(g => { const n = g.principal, h = hm(new Date(n.publicado)), m = t2m(h); return { n, h, m, alto: g.alto }; })
            .filter(c => c.m >= ini && c.m <= fim)
            .sort((p, q) => (q.alto - p.alto) || (q.m - p.m));
        const max = W < 480 ? 5 : 8, ok = [];
        cand.forEach(c => { if (ok.length >= max) return; const x = X(c.h); if (ok.some(o => Math.abs(o.x - x) < 16)) return;
            let best = pts[0]; pts.forEach(p => { if (Math.abs(t2m(p[0]) - c.m) < Math.abs(t2m(best[0]) - c.m)) best = p; });
            ok.push(Object.assign(c, { x, y: Y(best[1]) })); });
        if (!ok.length) return null;
        ok.sort((p, q) => p.m - q.m);
        const abrir = (c, btn) => {
            let pop = box.querySelector('.lx-nt-pop'); if (pop) pop.remove();
            box.querySelectorAll('.lx-nt-ponto[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
            if (!c) { NT_ABERTA = null; return; }
            NT_ABERTA = c.n.url; btn.setAttribute('aria-expanded', 'true');
            pop = document.createElement('div'); pop.className = 'lx-nt-pop'; pop.id = 'ms-nt-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Notícia no gráfico');
            pop.innerHTML = `<button type="button" class="lx-nt-fechar" aria-label="Fechar">×</button><span class="lx-nt-quando">${c.h.replace(':', 'h')} · ${esc(c.n.fonte || '')}${c.alto ? ' · <b>alto impacto</b>' : ''}</span><a href="${esc(c.n.url)}" target="_blank" rel="noopener nofollow" class="lx-nt-tit">${esc(c.n.titulo)} ↗</a>`;
            box.appendChild(pop);
            const bw = box.clientWidth, pw = pop.offsetWidth;
            pop.style.left = Math.max(4, Math.min(bw - pw - 4, c.x - pw / 2)) + 'px';
            pop.style.top = (c.y > box.clientHeight / 2 ? Math.max(4, c.y - pop.offsetHeight - 14) : c.y + 14) + 'px';
            pop.querySelector('.lx-nt-fechar').onclick = () => { abrir(null); btn.focus(); };
            LX.track && LX.track('grafico_noticia', { ativo: a.id });
        };
        ok.forEach(c => {
            const b = document.createElement('button'); b.type = 'button'; b.className = 'lx-nt-ponto' + (c.alto ? ' lx-nt-alto' : '');
            b.style.left = c.x + 'px'; b.style.top = c.y + 'px';
            b.setAttribute('aria-label', `Notícia das ${c.h.replace(':', 'h')}: ${c.n.titulo}`); b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'ms-nt-pop');
            b.addEventListener('pointerdown', ev => ev.stopPropagation());
            b.addEventListener('pointermove', ev => ev.stopPropagation());
            b.addEventListener('click', ev => { ev.stopPropagation(); NT_ABERTA === c.n.url && box.querySelector('.lx-nt-pop') ? abrir(null) : abrir(c, b); });
            box.appendChild(b);
            if (NT_ABERTA === c.n.url) abrir(c, b);
        });
        return { n: ok.length, alto: ok.some(c => c.alto) };
    }
    document.addEventListener('click', ev => { if (!NT_ABERTA || ev.target.closest('.lx-nt-pop, .lx-nt-ponto')) return; const p = document.querySelector('#ms-chart .lx-nt-pop'); p && p.remove(); document.querySelectorAll('#ms-chart .lx-nt-ponto[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false')); NT_ABERTA = null; });
    document.addEventListener('keydown', ev => { if (ev.key !== 'Escape' || !NT_ABERTA) return; const p = document.querySelector('#ms-chart .lx-nt-pop'); p && p.remove(); const b = document.querySelector('#ms-chart .lx-nt-ponto[aria-expanded="true"]'); b && (b.setAttribute('aria-expanded', 'false'), b.focus()); NT_ABERTA = null; });

    /* ================= estado da B3 e próximo dado (celular: a primeira linha da página) ================= */
    function estado() {
        const e = LX.estadoMercado(), volta = `volta ${LX.weekday(e.reabre)} ${LX.brShort(e.reabre)}, ${e.abreFut}`;
        const T = { aberto: ['B3 aberta', `futuros até ${e.fechaFut}`], pre: [`B3 abre às ${e.abreFut}`, ''], pos: ['B3 encerrada', volta], sem: ['B3 fechada hoje', volta] }[e.fase];
        const nx = $('ed-plantao').hidden && proximoDado(), perto = nx && nx.e.data === hojeISO();
        $('ed-b3').className = 'lx-hm-b3 lx-hm-b3-' + e.fase;
        $('ed-b3').innerHTML = `<span class="lx-hm-b3-pt" aria-hidden="true"></span><strong>${T[0]}</strong>${perto && e.fase === 'aberto' ? '' : T[1] ? `<span>· ${esc(T[1])}</span>` : ''}`;
        $('ed-prox').innerHTML = perto ? `<a href="#eventos" class="lx-ed-meta">${esc(nx.e.hora.replace(/^0/, ''))} ${esc(curto(nx.e.evento))} ›</a>` : '';
    }
    const temHora = e => /^\d{1,2}h/.test(e.hora || '');
    const feriado = e => /^feriado/.test(e.tipo || '');
    const evs = () => ((MKT.cal && MKT.cal.eventos) || []).filter(e => !feriado(e)).map(e => ({ e, t: LX.eventoQuando(e) }));
    // nome curto: sem o órgão e sem detalhes entre parênteses que não sejam o mês
    const curto = s => String(s || '').replace(/\s*\((?:IBGE|FGV|BCB|BC|Fed|ADP|ISM|BLS|BEA)\)/g, '').replace(/\s+—\s+/g, ', ');
    const proximoDado = () => evs().filter(x => temHora(x.e) && x.t > Date.now() && (x.e.importancia || 1) >= 2).sort((a, b) => a.t - b.t)[0] || null;

    /* ================= eventos ================= */
    const IMP = { 3: ['ALTO', 'alto'], 2: ['MÉDIO', 'medio'], 1: ['BAIXO', 'baixo'] };
    const selo = k => { const [t, c] = IMP[k] || IMP[1]; return `<span class="lx-hm-imp ${c}">${t}</span>`; };
    const ativosDe = e => ['win', 'wdo', 'di'].filter(k => e.impacto && e.impacto[k] && e.impacto[k] !== 'neutro').map(k => k.toUpperCase());
    const tags = l => l.length ? ` · <span class="lx-hm-at">${l.join(' ')}</span>` : '';
    function eventos() {
        const hoje = hojeISO(), e = LX.estadoMercado(), agora = Date.now(), doDia = evs().filter(x => x.e.data === hoje);
        const usaHoje = doDia.length && (e.fase === 'pre' || e.fase === 'aberto' || doDia.some(x => x.t > agora));
        let lista, total;
        if (usaHoje) { total = doDia.length; lista = doDia.slice().sort((a, b) => (b.e.importancia || 1) - (a.e.importancia || 1) || a.t - b.t).slice(0, 4).sort((a, b) => a.t - b.t); }
        else {
            const fut = evs().filter(x => x.e.data > hoje).sort((a, b) => a.t - b.t); total = 0;
            lista = fut.slice(0, 4);
        }
        $('ev-t').textContent = usaHoje ? 'Eventos de hoje' : 'Próximos eventos';
        $('ev-lista').classList.toggle('lx-hm-dias', !usaHoje);
        const resto = total - lista.length;
        $('ev-lista').innerHTML = lista.length ? lista.map(({ e }) => {
            const s = LX.statusEvento(e, agora), h = temHora(e) ? esc(e.hora.replace(/^0/, '')) : 'no dia';
            const saiu = s.estado === 'divulgado' ? `<span class="lx-hm-saiu">Saiu: <b>${esc(String(e.resultado))}</b></span>` : s.estado === 'aguardando' ? '<span class="lx-hm-saiu lx-hm-espera">aguardando o número</span>' : '';
            const reac = LX.reacaoHTML(LX.reacaoDe(MKT.medidas, e));   // o que Ibovespa e dólar fizeram nos 30 min seguintes, ~45 min depois do dado
            return `<li><span class="lx-hm-h">${usaHoje ? h : `${semDm(e.data)}<br>${h}`}</span><div><strong>${esc(curto(e.evento))}</strong><span class="lx-hm-sub">${pais(e.pais)}${tags(ativosDe(e))}</span>${saiu}${reac}</div>${selo(e.importancia || 1)}</li>`;
        }).join('') : `<li class="lx-hm-vazio">${MKT.cal ? 'Nada marcado na agenda dos próximos dias.' : 'Agenda indisponível agora.'}</li>`;
        $('ev-pe').innerHTML = resto > 0 ? `<a href="semana/">+${resto} de peso menor na agenda ›</a>` : '';
        antes(usaHoje);
    }
    // nos dias de dado forte: como WIN e WDO andaram nas últimas divulgações (data/antes.json, 7h20). Fechado por padrão.
    function antes(usaHoje) {
        const el = $('ev-antes'), a = MKT.antes, ok = usaHoje && a && a.data === hojeISO() && !a.vazio && (a.passadas || []).length >= 2; el.hidden = !ok; if (!ok) return;
        $('ev-antes-t').textContent = `Como o WIN e o WDO reagiram ao ${a.curto || a.evento}`;
        $('ev-antes-l').innerHTML = a.passadas.slice(0, 5).map(x => `<li><span class="lx-hm-h">${dm(x.data)}</span><span>WIN <b class="lx-hm-mono ${corV(x.win)}">${pctTxt(x.win)}</b></span><span>WDO <b class="lx-hm-mono ${corV(x.wdo)}">${pctTxt(x.wdo)}</b></span></li>`).join('');
    }

    /* ================= Plantão: só de 90 min antes a 1 h depois de um dado forte ================= */
    function plantao() {
        const el = $('ed-plantao'), agora = Date.now();
        const c = evs().filter(x => temHora(x.e) && (x.e.importancia || 1) >= 3 && x.t - 90 * 6e4 <= agora && agora <= x.t + (x.e.resultado ? 36e5 : H3))
            .sort((a, b) => Math.abs(a.t - agora) - Math.abs(b.t - agora))[0];
        if (!c) { el.hidden = true; el.innerHTML = ''; return; }
        const { e, t } = c, saiu = e.resultado != null && e.resultado !== '', s = Math.max(0, Math.floor((t - agora) / 1000));
        el.innerHTML = `<div class="lx-hm-pl-1"><span class="lx-hm-pl-selo">Plantão</span><h2>${esc(curto(e.evento))}</h2><span class="lx-hm-pl-n">${saiu ? 'saiu' : agora < t ? `<span data-pl-cont data-pl-alvo="${t}">${cont(s)}</span>` : 'saindo agora'}</span></div>
            <p>${saiu ? `<b>${esc(String(e.resultado))}</b>` : `${esc(e.hora.replace(/^0/, ''))}${e.consenso ? ` · esperado <b>${esc(e.consenso)}</b>` : ''}${e.anterior ? ` · anterior ${esc(e.anterior)}` : ''}`}</p>${LX.reacaoHTML(LX.reacaoDe(MKT.medidas, e))}`;
        el.hidden = false;
    }
    const cont = s => `${s >= 3600 ? Math.floor(s / 3600) + ':' : ''}${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

    /* ================= Leitura do Dia e as outras edições do dia =================
       Leitura do Dia (manhã, data/leitura.json), Meio do pregão (13h) e Fechamento (19h40), as duas em data/edicoes.json.
       O topo abre na mais nova; os botões voltam às anteriores do mesmo dia. Regras (tests/edicoes.cjs):
       - hora prometida ("sai às 13h") só aparece se as edições novas estão saindo (alguma nos últimos 6 dias);
       - edição que passou do prazo some dos botões; sem o Fechamento até as 20h, entra o de números, montado aqui sem IA;
       - dia sem pregão tem só a Leitura do Dia; de madrugada continua a última edição do dia anterior. */
    const ED_NOME = { manha: 'Leitura do Dia', meio: 'Meio do pregão', fech: 'Fechamento' }, ED_CAMPO = { meio: 'meio', fech: 'fechamento' };
    const ED_HORA = { meio: '13h', fech: '19h40' }, ED_PRAZO = { meio: 14 * 60, fech: 20 * 60 };
    let ED_SEL = null, PRONTO = false, COMPLETO = false;   // ED_SEL: edição que a pessoa abriu, { dia, id }; PRONTO: textos lidos; COMPLETO: cotações também
    const edValida = x => !!(x && x.titulo && (x.pontos || []).length);
    const edHora = x => x.gerado_em ? hh(new Date(x.gerado_em)) : '';
    // Fechamento sem texto de IA: só o que a página já tem do mesmo pregão
    function edNumeros(dia) {
        const ib = ativoIndice('ibov'), us = ativoIndice('dolar'); if (!ib || ib.data !== dia || ib.var == null) return null;
        const v = +ib.var.toFixed(2), a = MKT.amp && MKT.amp.pregao === dia && MKT.amp.total ? MKT.amp : null, c = MKT.cot;
        const mapa = c && c.mapa_em && diaDe(new Date(c.mapa_em)) === dia ? (c.mapa || []).filter(x => typeof x.var_pct === 'number').sort((x, y) => x.var_pct - y.var_pct) : [];
        const nums = [];
        if (us && us.data === dia && us.var != null) nums.push(['Dólar', `R$ ${LX.num(us.preco, 4)}`, us.var]);
        if (a) nums.push(['Ações do índice em alta', `${a.sobem} de ${a.total}`]);
        // maior alta e maior queda só com o preço do leilão de fechamento; com preço de antes dele, a linha fica de fora
        const final = x => LX.precoFinal(x.hora, dia);
        if (mapa.length >= 6 && mapa.filter(final).length >= mapa.length * 0.9) { const m = mapa[mapa.length - 1], n = mapa[0]; if (m.var_pct > 0 && final(m)) nums.push(['Quem mais subiu no mapa', m.ticker, m.var_pct]); if (n.var_pct < 0 && final(n)) nums.push(['Quem mais caiu no mapa', n.ticker, n.var_pct]); }
        return { titulo: `Ibovespa ${v > 0 ? `sobe ${LX.num(v, 2)}%` : v < 0 ? `cai ${LX.num(-v, 2)}%` : 'fica estável'} e fecha em ${LX.num(ib.preco, 0)} pontos`, nums };
    }
    LX.edicoesDoDia = function () {
        const l = MKT.leitura, E = MKT.edicoes || {}, hoje = hojeISO(), min = LX.estadoMercado().minAgora;
        const temL = !!(l && l.data && (l.titulo || (l.resumo || [])[0])), temE = !!(E.data && E.data <= hoje && (edValida(E.meio) || edValida(E.fechamento)));
        const dia = [temL && l.data, temE && E.data].filter(Boolean).sort().pop(); if (!dia) return null;
        const passou = dia < hoje, pregao = LX.isBusinessDay(LX.parseISO(dia)) && !(temL && l.data === dia && l.tipo === 'sem-pregao');
        const saindo = temE && LX.parseISO(hoje) - LX.parseISO(E.data) <= 6.5 * 864e5, lista = [];
        if (temL && l.data === dia) lista.push({ id: 'manha', hora: edHora(l), titulo: l.titulo || l.resumo[0], pontos: l.pontos || [], url: `leitura/${dia}.html`, botao: 'Ler análise completa' });
        if (pregao) for (const id of ['meio', 'fech']) {
            const x = E.data === dia ? E[ED_CAMPO[id]] : null, espera = !passou && min < ED_PRAZO[id];
            if (temE && edValida(x)) lista.push({ id, hora: edHora(x), titulo: x.titulo, pontos: x.pontos, url: `leitura/${dia}.html#${ED_CAMPO[id]}`, botao: 'Ler esta edição' });
            else if (espera) { if (saindo) lista.push({ id, espera: true }); }
            else if (id === 'fech') { if (!COMPLETO) return null; const n = edNumeros(dia); if (n) lista.push(Object.assign(n, { id, hora: 'só números', so: true, pontos: [], url: 'manchetes.html', botao: 'Ver as manchetes do dia' })); }
        }
        const prontas = lista.filter(x => !x.espera); if (!prontas.length) return null;
        const nova = prontas[prontas.length - 1], atual = ED_SEL && ED_SEL.dia === dia && prontas.find(x => x.id === ED_SEL.id) || nova, vem = lista.find(x => x.espera && lista.indexOf(x) > lista.indexOf(nova));
        const fechou = !passou && vem && vem.id === 'fech' && LX.estadoMercado().fase === 'pos';
        const prox = atual !== nova || fechou ? '' : vem ? `Próxima edição: ${ED_NOME[vem.id]}, perto das ${ED_HORA[vem.id]}` : !passou ? 'Próxima Leitura do Dia: amanhã, perto das 8h' : min < 8 * 60 + 30 ? 'Próxima Leitura do Dia: hoje, perto das 8h' : 'A Leitura de hoje ainda não saiu';
        return { dia, lista, nova, atual, prox, fechou };
    };
    const edChave = (d, x) => `${d.dia} ${x.id} ${x.hora} ${d.lista.map(y => y.id + (y.espera ? '-' : '+')).join('')} ${d.fechou ? 1 : 0}`;
    function leitura() {
        const el = $('ed-lead'), fx = MKT.destaque && MKT.destaque.fixada;
        if (fx && fx.titulo && fx.url && (!fx.ate || new Date(fx.ate).getTime() > Date.now())) {
            el.innerHTML = `<span class="lx-ed-cat">Destaque do editor</span><h2 class="lx-ed-manchete"><a href="${esc(fx.url)}">${esc(fx.titulo)}</a></h2><p class="lx-hm-pe"><a class="lx-hm-btn" href="leitura/">Ver a Leitura do Dia</a></p>`; return;
        }
        if (!$('ed-pontos')) return;
        const d = PRONTO && LX.edicoesDoDia();   // antes de tudo carregar, fica a edição que já veio escrita na página
        if (d || COMPLETO) el.classList.remove('lx-hm-espera-ed');
        if (d) {
            const x = d.atual, chave = edChave(d, x), segs = $('ed-segs');
            if (el.dataset.edicao !== chave) {
                el.dataset.edicao = chave; el.dataset.id = x.id;
                el.setAttribute('aria-label', ED_NOME[x.id]);
                segs.hidden = d.lista.length < 2;
                segs.innerHTML = d.lista.map(y => `<button type="button" data-ed="${y.id}"${y.espera ? ' disabled' : ` aria-pressed="${y === x}"`}><b>${ED_NOME[y.id]}</b><i>${y.espera ? 'sai às ' + ED_HORA[y.id] : esc(y.hora)}</i></button>`).join('');
                el.querySelector('.lx-ed-cat').innerHTML = `${ED_NOME[x.id]} · ${dm(d.dia)}${x.hora ? ` · <i>${esc(x.hora)}</i>` : ''}`;
                el.querySelector('.lx-ed-manchete').innerHTML = `<a href="${esc(x.url)}">${esc(x.titulo)}</a>`;
                $('ed-pontos').classList.toggle('lx-hm-so', !!x.so);
                $('ed-pontos').innerHTML = x.so ? x.nums.map(([a, b, v]) => `<li><strong>${esc(a)}</strong><b class="lx-hm-mono">${esc(b)}${v != null ? ` <span class="${corV(v)}">${pctTxt(v)}</span>` : ''}</b></li>`).join('')
                    : x.pontos.slice(0, 3).map(p => `<li><strong>${esc(p.titulo || '')}</strong> <span>${esc(p.texto || '')}</span></li>`).join('');
                const bt = $('ed-analise'); bt.href = x.url; bt.textContent = x.botao; bt.nextElementSibling.textContent = x.so ? 'Só números, sem texto de IA.' : 'Escrita com IA. Não é recomendação.';
            }
            const av = $('ed-aviso'), velha = x !== d.nova; av.hidden = !velha && !d.fechou; av.classList.toggle('volta', velha);
            const h = velha ? `<span>Você está lendo a edição ${x.hora ? 'das ' + esc(x.hora) : 'anterior'}.</span><button type="button" data-ed="${d.nova.id}">Ver ${d.nova.id === 'manha' ? 'a' : 'o'} ${ED_NOME[d.nova.id]} ›</button>` : d.fechou ? '<span>Pregão encerrado. O Fechamento sai perto das 19h40.</span>' : '';
            if (av.dataset.h !== h) { av.dataset.h = h; av.innerHTML = h; }
            $('ed-proxima').hidden = !d.prox; if (d.prox) $('ed-proxima').textContent = d.prox;
        }
        const n = ((MKT.notas && MKT.notas.notas) || []).find(x => x.data === hojeISO() && x.texto), nt = $('ed-nota');
        nt.hidden = !n; if (n) nt.innerHTML = `<b>Antenor:</b> “${esc(n.texto)}”`;
    }
    $('ed-lead').addEventListener('click', ev => {
        const b = ev.target.closest('[data-ed]'), d = b && LX.edicoesDoDia(); if (!d) return;
        ED_SEL = b.dataset.ed === d.nova.id ? null : { dia: d.dia, id: b.dataset.ed }; tenta(leitura);
        const s = document.querySelector(`#ed-segs [data-ed="${b.dataset.ed}"]`); if (s) s.focus({ preventScroll: true });
        LX.track && LX.track('edicao_aberta', { edicao: b.dataset.ed });
    });

    /* ================= contratos ================= */
    function contratos() {
        const lc = LX.liveContracts(), cel = (nome, c, ponto, rola) => `<li><span class="lx-hm-rot">${nome}</span><strong class="lx-hm-num">${c.code}</strong><span class="lx-hm-sub${rola ? ' lx-hm-rola' : ''}">${c.pregoes > 1 && !rola ? 'faltam ' : ''}${LX.pregoesTxt(c)}${rola && c.pregoes > 1 ? ' · rolagem' : ''}</span><span class="lx-hm-sub">${ponto} por ponto</span></li>`;
        $('ms-ct').innerHTML = cel('Mini índice', lc.WIN, 'R$ 0,20', lc.WIN.duLeft <= 5) + cel('Mini dólar', lc.WDO, 'R$ 10', lc.WDO.duLeft <= 3);
        const p = MKT.ptax && MKT.ptax.ultimo; if (!p) return;
        const ontem = LX.iso(LX.addDays(LX.todayBRT(), -1)), parcial = !/fechamento/i.test(p.tipo || '');
        $('ct-ptax').innerHTML = `<span class="lx-hm-sub">PTAX de ${p.data === hojeISO() ? 'hoje' : p.data === ontem ? 'ontem' : semDm(p.data)}${parcial ? ' (parcial)' : ''}</span><b class="lx-hm-mono">${LX.num(p.venda, 4)}</b>`;
    }

    /* ================= notícias ================= */
    // o que entra: peso do assunto para WIN, WDO e DI + impacto + quão recente é. Na tela, sempre da mais nova para a mais antiga.
    const MACRO = /\b(Ibovespa|bolsa|d[oó]lar|c[aâ]mbio|juros|DI|Copom|Selic|infla[cç][aã]o|IPCA|IGP|PIB|PCE|CPI|Focus|Gal[ií]polo|Banco Central|BC|Fed|Powell|payroll|Treasur|fiscal|arcabou[cç]o|LDO|Or[cç]amento|Fazenda|d[ií]vida p[uú]blica|tarifa[cç]o|petr[oó]leo|min[eé]rio|Wall Street|China)\b/i;
    const peso = (g, agora) => { const n = g.principal, liga = Math.min(2, (n.ativos || []).length); return (MACRO.test(n.titulo) ? .4 : 0) + liga * .1 + (g.alto ? .3 : .1) + .5 * Math.exp(-(agora - new Date(n.publicado)) / 36e5 / 6); };
    let FILTRO = 'todos', VISTAS = null;
    { const f = window.lxPainel().foco, b = (f === 'win' || f === 'wdo') && document.querySelector(`#noticias [data-f="${f.toUpperCase()}"]`); if (b) { FILTRO = b.dataset.f; document.querySelectorAll('#noticias [data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); } }
    const LARGO = matchMedia('(min-width: 1200px)');
    // no computador a lista acompanha a altura da coluna da direita, para não sobrar espaço vazio embaixo
    function quantas() {
        if (!LARGO.matches) return 5;
        const dir = document.querySelector('.lx-hm-dir').getBoundingClientRect().bottom, topo = $('ph-lista').getBoundingClientRect().top;
        return Math.max(5, Math.min(9, Math.round((dir - topo) / 62)));
    }
    function noticias(novas) {
        const agora = Date.now(), base = (MKT.noticias || []).filter(n => n.publicado && LX.noticiaNaHome(n) && agora - new Date(n.publicado) < 24 * 36e5 && new Date(n.publicado) - agora < 6e5);
        const gs = LX.agruparNoticias(base).filter(g => FILTRO === 'todos' || (g.principal.ativos || []).includes(FILTRO)).sort((a, b) => peso(b, agora) - peso(a, agora));
        // variedade: no máximo duas manchetes começando pelo mesmo assunto ("Dólar…", "Ibovespa…")
        const conta = {}, variadas = gs.filter(g => { const k = g.principal.titulo.split(/[\s:,]+/)[0].toLowerCase(); return (conta[k] = (conta[k] || 0) + 1) <= 2; });
        const lista = (FILTRO === 'todos' && variadas.length >= 5 ? variadas : gs).slice(0, quantas()).sort((a, b) => new Date(b.principal.publicado) - new Date(a.principal.publicado));
        // chegou notícia com a página aberta: avisa num botão, sem empurrar o que a pessoa está lendo
        if (novas && VISTAS) { const n = lista.filter(g => !VISTAS.has(g.principal.url)).length, b = $('ph-novas'); b.hidden = !n; if (n) b.textContent = `${n} ${n > 1 ? 'notícias novas' : 'notícia nova'} · mostrar`; return; }
        VISTAS = new Set(gs.map(g => g.principal.url)); $('ph-novas').hidden = true;
        const quando = iso => { const d = new Date(iso); return (diaDe(d) === hojeISO() ? '' : `${dm(diaDe(d))}<br>`) + hh(d); };
        $('ph-lista').innerHTML = lista.length ? lista.map(g => { const n = g.principal; return `<li><time class="lx-hm-h" datetime="${esc(n.publicado)}">${quando(n.publicado)}</time><div><a href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a><span class="lx-hm-sub">${esc(n.fonte || '')}${tags((n.ativos || []).slice().sort((a, b) => ['WIN', 'WDO', 'DI'].indexOf(a) - ['WIN', 'WDO', 'DI'].indexOf(b)))}</span></div>${selo(g.alto ? 3 : 2)}</li>`; }).join('')
            : `<li class="lx-hm-vazio">Nenhuma notícia ${FILTRO === 'todos' ? '' : 'ligada a ' + FILTRO + ' '}nas últimas horas.</li>`;
    }
    document.querySelectorAll('#noticias [data-f]').forEach(b => b.addEventListener('click', () => {
        FILTRO = b.dataset.f; document.querySelectorAll('#noticias [data-f]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); noticias();
    }));
    $('ph-novas').addEventListener('click', () => noticias());

    /* ================= termômetro da bolsa ================= */
    function termometro() {
        const a = MKT.amp; if (!a || !a.total) return;
        const T = a.total, ps = Math.round(100 * a.sobem / T), hoje = a.pregao === hojeISO(), aoVivo = hoje && LX.sessionStatus('b3').state === 'open';
        $('tm-quando').textContent = aoVivo ? `Hoje${a.atualizado_em ? ', ' + hh(new Date(a.atualizado_em)) : ''} · atraso 15 min` : `Fechamento de ${semDm(a.pregao)}`;
        $('tm-frase').textContent = `${ps < 40 ? 'Só ' : ''}${ps}% das ações do Ibovespa ${aoVivo ? 'sobem' : 'subiram'}`;
        $('tm-barra').innerHTML = `<i class="pos" style="width:${(100 * a.sobem / T).toFixed(1)}%"></i><i class="neu" style="width:${(100 * a.estaveis / T).toFixed(1)}%"></i><i class="neg"></i>`;
        $('tm-legenda').innerHTML = `<span class="lx-ed-pos">${a.sobem} sobem</span>${a.estaveis ? `<span>${a.estaveis} ${a.estaveis > 1 ? 'estáveis' : 'estável'}</span>` : ''}<span class="lx-ed-neg">${a.caem} caem</span>`;
        const mm = a.com_mm200 ? Math.round(100 * a.acima_mm200 / a.com_mm200) : null;
        $('tm-mais').textContent = `${mm != null ? `${mm}% estão acima da média de 200 dias. ` : ''}Em 52 semanas: ${(a.maximas || []).length} na máxima${(a.maximas || []).length ? ' (' + a.maximas.slice(0, 4).join(', ') + ')' : ''} e ${(a.minimas || []).length} na mínima${(a.minimas || []).length ? ' (' + a.minimas.slice(0, 4).join(', ') + ')' : ''}.`;
    }

    /* ================= Lex e Tio Beto: o episódio mais recente ================= */
    function assista() {
        const v = ((MKT.videos && MKT.videos.episodios) || [])[0], el = $('ed-assista'); if (!v) return;
        $('ep-capa').src = v.capa || 'assets/lex/lex-explicando.webp';
        $('ep-t').textContent = v.titulo.replace(/\s*[\p{Extended_Pictographic}\uFE0F]+/gu, '').trim();
        $('ep-d').textContent = `Episódio de ${dm(v.data)}${v.duracao_s ? ` · ${Math.floor(v.duracao_s / 60)}min${String(v.duracao_s % 60).padStart(2, '0')}` : ''}`;
        el.hidden = false;
        $('ep-abrir').onclick = () => {
            const dl = document.createElement('dialog'); dl.className = 'lx-hm-video'; dl.setAttribute('aria-label', v.titulo);
            // episódio do canal abre no player do YouTube (sem cookies até tocar); os antigos tocam do próprio site
            dl.innerHTML = '<button type="button" aria-label="Fechar vídeo">×</button>' + (v.youtube
                ? `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube)}?autoplay=1&playsinline=1&rel=0" title="${esc(v.titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe><a href="https://www.youtube.com/shorts/${encodeURIComponent(v.youtube)}" target="_blank" rel="noopener">Abrir no YouTube ›</a>`
                : `<video controls playsinline ${v.capa ? `poster="${esc(v.capa)}"` : ''} src="${esc(v.video)}"></video>`);
            document.body.appendChild(dl); dl.addEventListener('close', () => { dl.remove(); $('ep-abrir').focus(); });
            dl.addEventListener('click', ev => { if (ev.target === dl) dl.close(); }); dl.querySelector('button').onclick = () => dl.close();
            dl.showModal(); if (!v.youtube) dl.querySelector('video').play().catch(() => { }); LX.track && LX.track('episodio_home', { titulo: v.titulo });
        };
    }

    /* "?" abre uma explicação por cima, sem empurrar a página; toque fora ou Esc fecha */
    document.addEventListener('click', ev => document.querySelectorAll('.lx-hm-q[open]').forEach(d => { if (!d.contains(ev.target)) d.open = false; }));
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape') document.querySelectorAll('.lx-hm-q[open]').forEach(d => { d.open = false; d.querySelector('summary').focus(); }); });

    /* ================= carregar e atualizar ================= */
    const pegar = u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
    const deMinuto = u => pegar(`${u}?t=${Math.floor(Date.now() / 6e4)}`);
    const arquivado = sr => !!(sr && sr.data && MKT.arq && sr.data <= MKT.arq.data && MKT.arq.data <= hojeISO());
    function aplicarAoVivo(n) {
        if (!n) return;
        // a série ao vivo do mesmo dia já arquivado não substitui o arquivo (lá está o fechamento oficial do dólar)
        // dia sem pregão (24/12, feriado): o Yahoo segue com o câmbio internacional; o quadro mostra o último pregão, com a data dele
        if (n.mercado) MKT.medidas = n.mercado;   // reação aos dados do dia: vale também depois que o dia vai para o arquivo
        if (n.mercado && (n.mercado.ibov || n.mercado.dolar) && !arquivado(n.mercado) && LX.isBusinessDay(LX.parseISO(n.mercado.data || hojeISO()))) MKT.serie = n.mercado;
        MKT.noticias = [...(n.noticias || []), ...(n.hoje || [])].filter((x, i, l) => x && x.titulo && l.findIndex(y => y.titulo === x.titulo) === i);
    }
    const buscarAoVivo = () => deMinuto(AOVIVO).then(n => n || deMinuto('data/noticias-agora.json')).then(aplicarAoVivo);
    // última sessão arquivada: fechamento anterior e reserva quando falta a série do dia
    const buscarArquivo = () => pegar('data/dias/indice.json').then(ix => { const l = ix && (ix.dias || ix), u = l && l.slice ? l.slice(-1)[0] : null, dia = u && (u.data || u); return dia ? fetch(`data/dias/${dia}.json`).then(r => r.ok ? r.json() : null).catch(() => null) : null; })
        .then(d => { if (d && (d.ibov || d.dolar)) MKT.arq = d; });
    const buscarSeries = novo => LX.dados('acoes-dia', novo).then(x => { if (x) MKT.sa = x; });
    // Nota do Antenor: só o texto publicado por ele no PRO (tabela pública, chave feita para o navegador); reserva em data/notas.json
    const SB = { url: 'https://eydeezhmozolbjlwbrvv.supabase.co', key: 'sb_publishable_Rjxg3ol_PH_7riCEr4DgVQ_pe7fog56' };
    const buscarNotas = () => fetch(`${SB.url}/rest/v1/site_notas?select=tipo,data,hora,texto&publicada=is.true&order=data.desc,criado_em.desc&limit=20`, { headers: { apikey: SB.key }, cache: 'no-store' })
        .then(r => r.ok ? r.json() : null).catch(() => null).then(l => Array.isArray(l) && l.length ? { notas: l } : pegar('data/notas.json')).then(n => { MKT.notas = n; });
    const mercado = () => { tenta(quadro); document.dispatchEvent(new Event('lx:mesa')); };
    const agenda = () => tenta(plantao, estado, eventos);

    // agenda que já vem no HTML: primeira tela completa antes de buscar qualquer arquivo
    try { const a = JSON.parse($('agenda-pronta').textContent); if (a.eventos.length) MKT.cal = a; } catch (_) { }
    tenta(contratos); agenda();
    LX.dados('calendario').then(c => { if (c) MKT.cal = c; agenda(); });
    LX.dados('amplitude').then(x => { MKT.amp = x; tenta(termometro); });
    const buscarEdicoes = fresco => LX.dados('edicoes', fresco).then(x => { if (x) MKT.edicoes = x; });
    // às 13h e à noite, a edição escrita no HTML pode não ser a mais nova: o espaço fica guardado até ler as outras, sem trocar a manchete na cara da pessoa
    { const a = $('ed-analise'), m = a && /(\d{4}-\d\d-\d\d)\.html(?:#(\w+))?/.exec(a.getAttribute('href')), min = LX.estadoMercado().minAgora;
      const pede = !m || !LX.isBusinessDay(LX.parseISO(m[1])) ? '' : m[1] < hojeISO() || min >= 19 * 60 + 25 ? 'fechamento' : min >= 12 * 60 + 45 ? 'meio' : '';
      if (pede && m[2] !== pede && m[2] !== 'fechamento') { $('ed-lead').classList.add('lx-hm-espera-ed'); setTimeout(() => $('ed-lead').classList.remove('lx-hm-espera-ed'), 3000); } }
    const lerLeitura = LX.dados('leitura').then(l => { MKT.leitura = l; });
    Promise.all([buscarEdicoes(), lerLeitura]).then(() => { PRONTO = true; tenta(leitura); });
    pegar('data/ptax.json').then(p => { MKT.ptax = p; tenta(contratos); });
    pegar('data/videos.json').then(v => { MKT.videos = v; tenta(assista); });
    pegar('data/antes.json').then(a => { MKT.antes = a; if (MKT.cal) tenta(eventos); });
    Promise.all([buscarNotas(), pegar('data/destaque.json').then(d => { MKT.destaque = d; })]).then(() => tenta(leitura));
    // o quadro só troca de cara quando sabe o que mostrar: até lá fica o último fechamento que já vem no HTML
    Promise.all([Promise.all([buscarAoVivo(), buscarArquivo()]).then(() => { if (arquivado(MKT.serie)) MKT.serie = null; agenda(); }), buscarSeries(), LX.dados('cotacoes').then(c => { MKT.cot = c; }), lerLeitura, pegar('data/abertura.json').then(a => { MKT.abertura = a; })])
        .finally(() => { MKT.fx = LX.data && LX.data.fx && LX.data.fx.USDBRL || null; COMPLETO = true; mercado(); tenta(leitura, () => noticias()); });
    document.addEventListener('lx:fx', () => { MKT.fx = LX.data.fx.USDBRL || null; if (!MKT.serie && !MKT.arq) tenta(quadro); });
    setInterval(() => { const c = document.querySelector('[data-pl-cont]'); if (!c) return; const s = Math.max(0, Math.floor((+c.dataset.plAlvo - Date.now()) / 1000)); c.textContent = cont(s); if (!s) tenta(plantao); }, 1000);
    setInterval(agenda, 30000);
    LX.manterFresco(() => buscarAoVivo().then(() => { mercado(); agenda(); tenta(() => noticias(true)); }), 75000);
    LX.manterFresco(() => LX.dados('calendario', true).then(c => { if (c) { MKT.cal = c; agenda(); } }), 5 * 6e4);
    LX.manterFresco(() => Promise.all([LX.dados('cotacoes', true), buscarSeries(true), pegar('data/abertura.json')]).then(([c, , a]) => { if (c) MKT.cot = c; if (a) MKT.abertura = a; mercado(); }), 2 * 6e4);
    LX.manterFresco(() => Promise.all([LX.dados('amplitude', true), LX.dados('leitura', true), pegar('data/ptax.json'), buscarNotas()]).then(([x, l, p]) => { if (x) MKT.amp = x; if (l) MKT.leitura = l; if (p) MKT.ptax = p; tenta(termometro, leitura, contratos); }), 10 * 6e4);
    LX.manterFresco(() => buscarEdicoes(true).then(() => tenta(leitura)), 5 * 6e4);
    setInterval(() => tenta(leitura), 6e4);   // a hora passa: 14h, 18h25, 20h, 8h30
    let rz; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => tenta(grafico), 150); });
    document.addEventListener('lx:theme', () => { const b = $('ms-chart'); if (b.dataset.tv) { delete b.dataset.tv; tenta(grafico); } });
    ligarPush();
})();

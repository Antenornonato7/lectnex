/* Lectnex PRO · Trader PRO: Diário operacional, Estatísticas, Gerenciamento de risco e Monte Carlo.
   Dados no banco privado (tabela pro_trades, migração 0006). Resultado de cada operação:
   pontos = (saída − entrada) × (+1 compra, −1 venda); bruto = pontos × multiplicador × contratos; líquido = bruto − custos;
   R = líquido ÷ (|entrada − stop| × multiplicador × contratos), só quando há stop. Nada aqui é recomendação. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const ATIVOS = { WIN: 0.2, WDO: 10, IND: 1, DOL: 50 };
    const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

    /* ---------- dados ---------- */
    async function trades(ctx, forcar) {
        if (!forcar && ctx.cache.trades) return ctx.cache.trades;
        const { data, error, cortado } = await ctx.lerTudo((de, ate) => ctx.sb.from('pro_trades').select('*').order('data', { ascending: true }).order('hora_entrada', { ascending: true, nullsFirst: true }).order('id').range(de, ate));
        if (error) throw error;
        ctx.cache.tradesCortado = !!cortado;
        ctx.cache.trades = (data || []).map(calc);
        return ctx.cache.trades;
    }
    /* ---------- contas (corretora × mesa proprietária…): filtro do Diário e o que entra no IR ---------- */
    const CONTAS_PADRAO = [{ nome: 'Santander', ir: true }, { nome: 'Mesa Euroinvest', ir: false }];
    const contas = ctx => (Array.isArray(ctx.PREFS.contas) && ctx.PREFS.contas.length ? ctx.PREFS.contas : CONTAS_PADRAO);
    const contaPadrao = ctx => contas(ctx)[0].nome;
    const contaDe = (ctx, t) => t.conta || contaPadrao(ctx);
    const contaIR = (ctx, nome) => { const c = contas(ctx).find(x => x.nome === nome); return c ? c.ir !== false : true; };
    function visiveis(ctx, T) { const f = ctx.PREFS.contaFiltro; return f ? T.filter(t => contaDe(ctx, t) === f) : T; }
    // mesa proprietária não entra no IR; operação antiga sem conta gravada é da conta padrão (o IRRF de 1% é por corretora:
    // sem isso ela contava como "outra corretora" e o ganho de uma não abatia a perda da outra no mesmo dia)
    async function tradesIR(ctx) { return (await trades(ctx)).filter(t => t.ir !== false).map(t => t.conta ? t : Object.assign({}, t, { conta: contaDe(ctx, t) })); }
    function barraContas(ctx, T) {
        const usadas = new Set(T.map(t => contaDe(ctx, t))), lista = contas(ctx).filter(c => usadas.has(c.nome) || c.nome === ctx.PREFS.contaFiltro);
        const nomes = new Set(contas(ctx).map(c => c.nome));
        [...usadas].filter(n => !nomes.has(n)).sort().forEach(n => lista.push({ nome: n }));   // conta gravada na operação e que saiu da lista de contas: continua com botão próprio
        const corte = ctx.cache.tradesCortado ? `<div class="alert" style="margin:0 0 14px">Só as ${T.length} operações mais antigas foram lidas. Os números do diário e o IR de day trade podem estar incompletos.</div>` : '';
        if (lista.length < 2 && !ctx.PREFS.contaFiltro) return corte;
        const f = ctx.PREFS.contaFiltro || '';
        return corte + `<div class="seg" style="margin:-6px 0 14px;flex-wrap:wrap" role="group" aria-label="Conta">${[['', 'Todas as contas'], ...lista.map(c => [c.nome, c.nome + (c.ir === false ? ' · sem IR' : '')])].map(([k, t]) => `<button type="button" data-conta-f="${ctx.esc(k)}" class="${k === f ? 'on' : ''}">${ctx.esc(t)}</button>`).join('')}</div>`;
    }
    let contaLigado = false;
    function ligarContas(ctx) {
        if (contaLigado) return; contaLigado = true;
        document.addEventListener('click', e => { const b = e.target.closest('[data-conta-f]'); if (!b) return;
            ctx.PREFS.contaFiltro = b.dataset.contaF || ''; ctx.salvarPrefs(); ctx.render(); });
    }
    const opcoesConta = (ctx, sel) => contas(ctx).map(c => `<option value="${ctx.esc(c.nome)}" ${c.nome === sel ? 'selected' : ''}>${ctx.esc(c.nome)}${c.ir === false ? ' (sem IR)' : ''}</option>`).join('') + '<option value="__nova">Nova conta…</option>';
    function escolherConta(ctx, selEl) {   // "Nova conta…": pergunta o nome e se entra no IR, grava em PREFS.contas
        selEl.addEventListener('change', () => {
            if (selEl.value !== '__nova') return;
            const nome = (prompt('Nome da conta (ex.: XP, Mesa Atom):') || '').trim().slice(0, 40);
            if (!nome) { selEl.value = contaPadrao(ctx); return; }
            const ir = confirm(`"${nome}" é conta sua em corretora (entra no IR)?\nOK = sim · Cancelar = mesa proprietária / simulador (não entra no IR)`);
            ctx.PREFS.contas = contas(ctx).filter(c => c.nome !== nome).concat([{ nome, ir }]); ctx.salvarPrefs();
            selEl.innerHTML = opcoesConta(ctx, nome);
        });
    }
    /* ---------- relatório de operações da plataforma (Profit e afins: "operações intradia" em .csv) → Diário com horário real ----------
       Colunas: Ativo;Status;Abertura;Fechamento;Duração;Qtd Compra;Qtd Venda;Preço de Compra;Preço de Venda;Médio;P&L Intervalo;P&L Operação;P&L Total
       Também lê o "OperationReport" do Profit Pro: cabeçalho com Conta/Titular/Data inicial/Data final antes da tabela e colunas
       Ativo;Abertura;Fechamento;Tempo Operação;Qtd Compra;Qtd Venda;Lado;Preço Compra;Preço Venda;…;Res. Operação;…  (operações do
       dia corrente vêm só com a hora: a data é a "Data final" do cabeçalho).
       Cada linha é uma operação completa (entrou e zerou). Custos = bruto (venda − compra) − P&L líquido da plataforma. */
    const MULT_FUT = { WIN: 0.2, IND: 1, WDO: 10, DOL: 50, BIT: 0.1, WSP: 2.5, ISP: 50 };
    function lerCsvOperacoes(txt) {
        const todas = txt.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
        const norm = x => x.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        // cabeçalho da tabela: primeira linha com "Ativo" e "Abertura" (o OperationReport do Profit tem Conta/Titular/Datas antes)
        const ic = todas.findIndex(l => /(^|[;,])\s*ativo\s*([;,]|$)/i.test(norm(l)) && /abertura/.test(norm(l)));
        if (ic < 0) return null;
        const meta = {};
        todas.slice(0, ic).forEach(l => { const m = l.match(/^\s*([^:;]+):\s*([^;]*)/); if (m) meta[norm(m[1])] = m[2].trim(); });
        const dataFinal = (meta['data final'] || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
        const linhas = todas.slice(ic);
        if (linhas.length < 2) return null;
        const sep = (linhas[0].match(/;/g) || []).length >= (linhas[0].match(/,/g) || []).length ? ';' : ',';
        const cab = linhas[0].split(sep).map(norm), col = re => cab.findIndex(c => re.test(c));
        const iA = col(/^ativo$/), iAb = col(/^abertura/), iF = col(/^fechamento/), iQc = col(/^qtd\.? compra/), iQv = col(/^qtd\.? venda/), iLado = col(/^lado$/),
            iPc = col(/^preco (de |medio de )?compra/), iPv = col(/^preco (de |medio de )?venda/),
            iPl = [col(/^p&l intervalo/), col(/^p&l operacao/), col(/^res\.? operacao$/), col(/^res\.? intervalo$/), col(/^resultado$/)].find(i => i >= 0);
        if ([iA, iAb, iQc, iPc, iPv].some(i => i < 0)) return null;
        const n = v => { v = String(v || '').split('|')[0].trim().replace(/[R$\s]/g, ''); if (!v) return NaN; return Number(/,\d{1,2}$/.test(v) || /\.\d{3}/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, '')); };
        const quando = v => {   // "12/3/2026 2:26:27 PM" (mês/dia, inglês) ou "03/12/2026 14:26:27" (dia/mês); só "10:40:03" = dia da "Data final"
            let t = String(v || '').trim();
            if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(t) && dataFinal) t = `${dataFinal[1]}/${dataFinal[2]}/${dataFinal[3]} ${t}`;
            const m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?/i); if (!m) return null;
            let [, a, b, y, h, mi, se, ap] = m; h = +h;
            if (ap) { if (/pm/i.test(ap) && h < 12) h += 12; if (/am/i.test(ap) && h === 12) h = 0; }
            const [mes, dia] = ap ? [a, b] : [b, a];
            return { data: `${y}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`, hora: `${String(h).padStart(2, '0')}:${mi}:${se || '00'}` };
        };
        const out = [], avisos = [];
        linhas.slice(1).forEach((l, k) => {
            const c = l.split(sep), ativo = (c[iA] || '').trim().toUpperCase(), ab = quando(c[iAb]), fe = iF >= 0 ? quando(c[iF]) : null;
            const qc = n(c[iQc]), qv = iQv >= 0 ? n(c[iQv]) : qc, pc = n(c[iPc]), pv = n(c[iPv]);
            const mult = MULT_FUT[ativo.slice(0, 3)];
            if (!ativo || !ab || !(qc > 0) || !(pc > 0) || !(pv > 0)) { avisos.push(`linha ${k + 2}: não entendi`); return; }
            if (!mult) { avisos.push(`linha ${k + 2}: ${ativo} não é minicontrato/contrato de índice ou dólar`); return; }
            if (qc !== qv) { avisos.push(`linha ${k + 2}: ${ativo} com compra (${qc}) diferente da venda (${qv}); ficou de fora`); return; }
            const bruto = (pv - pc) * mult * qc, liq = iPl >= 0 ? n(c[iPl]) : NaN;
            // custos = bruto − líquido da plataforma; diferença menor que R$ 1 por contrato é arredondamento do preço médio do relatório, não custo
            let custos = isFinite(liq) ? Math.max(0, Math.round((bruto - liq) * 100) / 100) : 0; if (custos < qc) custos = 0;
            // Lado V = vendeu primeiro (entrada no preço de venda, saída no de compra); o resultado é o mesmo, o Diário fica fiel ao trade
            const vendido = iLado >= 0 && /^v/i.test((c[iLado] || '').trim());
            out.push({ data: ab.data, hora_entrada: ab.hora, hora_saida: fe ? fe.hora : null, ativo, multiplicador: mult, direcao: vendido ? 'venda' : 'compra', contratos: qc,
                entrada: vendido ? pv : pc, saida: vendido ? pc : pv, custos, liqPlataforma: isFinite(liq) ? liq : null });
        });
        return { trades: out.sort((x, y) => (x.data + x.hora_entrada).localeCompare(y.data + y.hora_entrada)), avisos, conta: meta.conta || '', titular: meta.titular || '' };
    }
    function calc(t) {
        const n = v => v == null ? null : Number(v);
        const e = n(t.entrada), s = n(t.saida), st = n(t.stop), mult = n(t.multiplicador), q = n(t.contratos), c = n(t.custos) || 0;
        const pts = (s - e) * (t.direcao === 'venda' ? -1 : 1), bruto = pts * mult * q, liq = bruto - c;
        const riscoRS = st != null && st !== e ? Math.abs(e - st) * mult * q : null;
        return Object.assign({}, t, { pts, bruto, liq, riscoRS, R: riscoRS ? liq / riscoRS : null });
    }
    const soma = a => a.reduce((x, y) => x + y, 0);
    function metricas(L) {
        const g = L.filter(t => t.liq > 0), p = L.filter(t => t.liq < 0);
        const gG = soma(g.map(t => t.liq)), gP = -soma(p.map(t => t.liq));
        let pico = 0, eq = 0, dd = 0, seq = 0, maxSeq = 0;
        L.forEach(t => { eq += t.liq; pico = Math.max(pico, eq); dd = Math.min(dd, eq - pico); if (t.liq < 0) { seq++; maxSeq = Math.max(maxSeq, seq); } else if (t.liq > 0) seq = 0; });
        const comR = L.filter(t => t.R != null);
        return {
            n: L.length, liq: soma(L.map(t => t.liq)), custos: soma(L.map(t => Number(t.custos) || 0)),
            payoff: g.length && p.length ? (gG / g.length) / (gP / p.length) : null, pf: gP > 0 ? gG / gP : null,
            exp: L.length ? soma(L.map(t => t.liq)) / L.length : null, expR: comR.length ? soma(comR.map(t => t.R)) / comR.length : null,
            somaR: soma(comR.map(t => t.R)), nR: comR.length, dd, maxSeq, pGanho: L.length ? g.length / L.length : null
        };
    }

    /* ---------- pedaços de tela ---------- */
    const kpi = (c, lbl, v, sub, k) => `<div class="panel kpi"><div><div class="lbl">${lbl}</div><div class="val ${k || ''}">${v}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div></div>`;
    const cab = (t) => `<div class="page-h"><h1>Trader PRO<span class="dot">·</span><em>${t}</em></h1></div>`;
    const vazio = () => window.LXVazio ? window.LXVazio('diario', 'Seu diário começa aqui', 'Lance a primeira operação (ou importe o relatório do Profit) e esta tela passa a mostrar resultado, disciplina e horários.', '#/diario', 'Registrar operação') : `<div class="empty">Nenhuma operação no diário ainda. Lance a primeira em <a href="#/diario">Diário operacional</a>.</div>`;
    // Diário no celular: o resultado líquido vem logo depois de ativo e direção, para aparecer sem rolar de lado. No computador a ordem não muda.
    const ordCel = c => (window.innerWidth <= 860 ? [0, 1, 2, 7, 6, 8, 3, 4, 5, 9, 10, 11] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).map(i => c[i]).join('');
    function curva(ctx, L, opts = {}) {
        if (L.length < 2) return '<p class="muted small">A curva aparece a partir de duas operações.</p>';
        let eq = 0, pico = 0; const pts = [{ eq: 0, dd: 0 }];
        L.forEach(t => { eq += t.liq; pico = Math.max(pico, eq); pts.push({ eq, dd: eq - pico }); });
        if (!window.LXPRO_GRAFICO_HTML) return '<p class="muted small">Gráfico indisponível.</p>';
        // mesmo desenhador do Trading Desk: eixo em reais, datas embaixo, queda desde o pico em vermelho e leitura no mouse ou no dedo
        const dm = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) : '', alt = opts.h || (window.innerWidth < 768 ? 220 : 280);
        const x = ['início'].concat(L.map(t => dm(t.data))), xTip = ['Início'].concat(L.map((t, k) => `Operação ${k + 1} · ${dm(t.data)}${t.hora_entrada ? ' ' + String(t.hora_entrada).slice(0, 5) : ''}`));
        const rs = v => (v < 0 ? '−' : '') + 'R$ ' + ctx.num(Math.abs(v), 2);
        return window.LXPRO_GRAFICO_HTML(() => ({ rot: 'Curva de capital', h: alt, esq: 62, x, xTip, nt: 5, zero: true, fmt: v => ctx.num(v, 0), fmtTip: rs, dd: pts.map(p => p.dd),
            series: [{ nome: 'Resultado acumulado', cor: (window.LXPRO_COR || {}).pos || '#31D17C', v: pts.map(p => p.eq), larg: 2.2 }] }), alt);
    }
    function tabelaGrupo(ctx, titulo, L, chave, ordem) {
        const g = {}; L.forEach(t => { const k = chave(t); if (k == null) return; (g[k] = g[k] || []).push(t); });
        const ks = Object.keys(g).sort(ordem || ((a, b) => soma(g[b].map(t => t.liq)) - soma(g[a].map(t => t.liq))));
        if (!ks.length) return '';
        const mx = Math.max(...ks.map(k => Math.abs(soma(g[k].map(t => t.liq)))), 1);
        return `<div class="panel" style="overflow-x:auto"><h2>${titulo}</h2><table><thead><tr><th></th><th class="r">Operações</th><th class="r">Resultado</th><th class="so-larga" style="min-width:120px"></th><th class="r">Expectativa</th><th class="r">Payoff</th><th class="r">R médio</th></tr></thead><tbody>
            ${ks.map(k => { const m = metricas(g[k]); const w = Math.abs(m.liq) / mx * 100; return `<tr><td>${ctx.esc(k)}</td><td class="r num">${m.n}</td><td class="r num pv ${ctx.cls(m.liq)}">${ctx.brl(m.liq)}</td>
                <td class="so-larga"><div style="height:6px;background:var(--line);border-radius:3px"><div style="height:6px;width:${w.toFixed(1)}%;border-radius:3px;background:${m.liq >= 0 ? 'var(--pos)' : 'var(--neg)'}"></div></div></td>
                <td class="r num pv ${ctx.cls(m.exp)}">${ctx.brl(m.exp)}</td><td class="r num">${m.payoff != null ? ctx.num(m.payoff, 2) : '—'}</td><td class="r num ${ctx.cls(m.expR)}">${m.expR != null ? ctx.num(m.expR, 2) + 'R' : '—'}</td></tr>`; }).join('')}</tbody></table></div>`;
    }
    /* Tempo de operação (entrada → saída) em faixas; o dígito inicial só ordena e é removido na tabela */
    function duracaoFaixa(t) {
        if (!t.hora_entrada || !t.hora_saida) return null;
        const mn = h => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0); };
        const d = mn(t.hora_saida) - mn(t.hora_entrada); if (d < 0) return null;
        return d < 5 ? '1 até 5 min' : d < 15 ? '2 5 a 15 min' : d < 60 ? '3 15 a 60 min' : '4 mais de 1 hora';
    }
    /* Mapa de calor: horário de entrada × dia da semana, com o melhor e o pior horário em destaque */
    function mapaHorario(ctx, L) {
        const C = {}, H = new Set(), porH = {};
        L.forEach(t => { if (!t.hora_entrada) return; const h = +t.hora_entrada.slice(0, 2), d = new Date(t.data + 'T12:00:00').getDay(); if (d < 1 || d > 5) return;
            H.add(h); const k = h + '-' + d; (C[k] = C[k] || []).push(t.liq); (porH[h] = porH[h] || []).push(t.liq); });
        const hs = [...H].sort((a, b) => a - b); if (hs.length < 2) return '';
        const mx = Math.max(...Object.values(C).map(v => Math.abs(soma(v))), 1);
        const media = h => soma(porH[h]) / porH[h].length, elegiveis = hs.filter(h => porH[h].length >= 3);
        const ord = (elegiveis.length >= 2 ? elegiveis : hs).slice().sort((a, b) => media(b) - media(a));
        const melhor = ord[0], pior = ord[ord.length - 1];
        const cel = (h, d) => { const v = C[h + '-' + d]; if (!v) return '<td class="hm-c" style="background:transparent"></td>';
            const s = soma(v), a = (0.15 + 0.75 * Math.abs(s) / mx).toFixed(2), cor = s >= 0 ? `rgba(0,180,162,${a})` : `rgba(229,72,77,${a})`;
            return `<td class="hm-c num" style="background:${cor}" title="${v.length} operações · ${ctx.esc(ctx.brl(s))}">${v.length}</td>`; };
        return `<div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Mapa de calor: horário × dia <span class="src">RESULTADO LÍQUIDO</span></h2>
            <p class="small" style="margin:0 0 10px">Melhor horário: <b>${melhor}h</b> (média <span class="pv ${ctx.cls(media(melhor))}">${ctx.brl(media(melhor))}</span> por operação) · pior: <b>${pior}h</b> (média <span class="pv ${ctx.cls(media(pior))}">${ctx.brl(media(pior))}</span>)${elegiveis.length >= 2 ? '' : ' · <span class="muted">poucos dados, considere com cautela</span>'}</p>
            <table class="hm"><thead><tr><th></th>${['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map(d => `<th class="c">${d}</th>`).join('')}</tr></thead><tbody>
            ${hs.map(h => `<tr><td class="num">${String(h).padStart(2, '0')}h</td>${[1, 2, 3, 4, 5].map(d => cel(h, d)).join('')}</tr>`).join('')}</tbody></table>
            <p class="small muted" style="margin:8px 0 0">Número = operações. Verde ganhou, vermelho perdeu; quanto mais forte a cor, maior o valor. Toque ou passe o mouse para ver o resultado.</p></div>`;
    }
    const semanaDe = d => { const x = new Date(d + 'T12:00:00'); const dia = (x.getDay() + 6) % 7; x.setDate(x.getDate() - dia); return x.toISOString().slice(0, 10); };
    const risco = ctx => Object.assign({ capital: null, pct: 1, dia: null, semana: null, maxOps: null, regras: '' }, ctx.PREFS.risco || {});

    /* ---------- painel da mesa proprietária: regras da avaliação × o que já foi feito (só contas sem IR, com o filtro nela) ---------- */
    function painelMesa(ctx, TT) {
        const conta = ctx.PREFS.contaFiltro; if (!conta || contaIR(ctx, conta)) return '';
        const R = Object.assign({ inicio: '', meta: null, perdaDia: null, perdaTotal: null, diasMin: null, contratosMax: null }, (ctx.PREFS.mesa || {})[conta] || {});
        const T = TT.filter(t => contaDe(ctx, t) === conta && (!R.inicio || t.data >= R.inicio)), hoje = ctx.hoje();
        const porDia = {}; T.forEach(t => { porDia[t.data] = (porDia[t.data] || 0) + t.liq; });
        const dias = Object.keys(porDia).sort(), total = soma(Object.values(porDia)), hojeV = porDia[hoje] || 0;
        const piorDia = dias.length ? Math.min(...dias.map(d => porDia[d])) : 0, maxCt = T.length ? Math.max(...T.map(t => +t.contratos)) : 0;
        let pico = 0, acum = 0, dd = 0; dias.forEach(d => { acum += porDia[d]; pico = Math.max(pico, acum); dd = Math.min(dd, acum - pico); });
        const barra = (v, lim, ruim) => { const p = lim ? Math.max(0, Math.min(100, v / lim * 100)) : 0, cor = ruim ? (p >= 80 ? 'var(--neg)' : p >= 50 ? 'var(--gold)' : 'var(--pos)') : 'var(--pos)';
            return `<div class="rb-bar" style="margin-top:4px"><i style="width:${p.toFixed(1)}%;background:${cor}"></i></div>`; };
        const item = (rot, txt, sub, b) => `<div class="pc-k"><div class="muted small">${rot}</div><div class="num" style="font-size:16px;font-weight:700">${txt}</div>${b || ''}<div class="small muted">${sub}</div></div>`;
        const alertas = [];
        if (R.perdaDia && hojeV < 0 && -hojeV >= 0.8 * R.perdaDia) alertas.push(`Hoje você perdeu ${ctx.brl(-hojeV)} de ${ctx.brl(R.perdaDia)} permitidos no dia${-hojeV >= R.perdaDia ? ': <b>limite atingido, pare por hoje</b>' : '. Cuidado.'}`);
        if (R.perdaTotal && total < 0 && -total >= 0.8 * R.perdaTotal) alertas.push(`Perda acumulada de ${ctx.brl(-total)} de ${ctx.brl(R.perdaTotal)} permitidos${-total >= R.perdaTotal ? ': <b>limite total atingido</b>' : '.'}`);
        if (R.contratosMax && maxCt > R.contratosMax) alertas.push(`Uma operação usou ${maxCt} contratos; o máximo da mesa é ${R.contratosMax}.`);
        const vazio = !R.meta && !R.perdaDia && !R.perdaTotal && !R.diasMin && !R.contratosMax;
        const campos = [['inicio', 'Início da avaliação', 'date', R.inicio], ['meta', 'Meta de lucro (R$)', 'number', R.meta], ['perdaDia', 'Perda máxima no dia (R$)', 'number', R.perdaDia],
            ['perdaTotal', 'Perda máxima total (R$)', 'number', R.perdaTotal], ['diasMin', 'Mínimo de dias operados', 'number', R.diasMin], ['contratosMax', 'Máximo de contratos', 'number', R.contratosMax]];
        return `<div class="panel" style="margin-bottom:14px" id="mesa-pn"><h2>Painel da mesa · ${ctx.esc(conta)} <span class="pill">REGRAS DA AVALIAÇÃO</span></h2>
            ${alertas.map(a => `<div class="alert" style="margin-bottom:8px">⚠️ ${a}</div>`).join('')}
            ${vazio ? '<p class="small muted" style="margin:0 0 8px">Preencha as regras da sua avaliação (estão no contrato ou no painel da mesa) para acompanhar quanto falta para cada uma.</p>' : `
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-bottom:10px">
                ${item('Lucro acumulado', `<span class="pv ${ctx.cls(total)}">${ctx.brl(total)}</span>`, R.meta ? (total >= R.meta ? '<b class="pos">meta batida ✓</b>' : `faltam ${ctx.brl(R.meta - total)} para a meta`) : 'sem meta definida', R.meta ? barra(Math.max(0, total), R.meta) : '')}
                ${item('Hoje', `<span class="pv ${ctx.cls(hojeV)}">${ctx.brl(hojeV)}</span>`, R.perdaDia ? `pode perder até ${ctx.brl(Math.max(0, R.perdaDia + Math.min(0, hojeV)))} hoje` : 'sem limite diário', R.perdaDia ? barra(Math.max(0, -hojeV), R.perdaDia, true) : '')}
                ${item('Perda total usada', `<span class="pv">${ctx.brl(Math.max(0, -total))}</span>`, R.perdaTotal ? `de ${ctx.brl(R.perdaTotal)} · pior dia ${ctx.brl(piorDia)} · maior queda ${ctx.brl(dd)}` : `pior dia ${ctx.brl(piorDia)} · maior queda ${ctx.brl(dd)}`, R.perdaTotal ? barra(Math.max(0, -total), R.perdaTotal, true) : '')}
                ${item('Dias operados', dias.length, R.diasMin ? (dias.length >= R.diasMin ? '<b class="pos">mínimo cumprido ✓</b>' : `faltam ${R.diasMin - dias.length} dia(s)`) : 'sem mínimo definido', R.diasMin ? barra(dias.length, R.diasMin) : '')}
                ${item('Maior posição', `${maxCt} contrato(s)`, R.contratosMax ? `máximo da mesa: ${R.contratosMax}` : 'sem máximo definido')}
            </div>`}
            <details ${vazio || ctx.cache.mesaAberto ? 'open' : ''} id="mesa-det"><summary class="small">Regras da avaliação</summary>
                <div class="form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px">
                ${campos.map(([k, rot, tp, v]) => `<label class="small">${rot}<input data-mesa="${k}" type="${tp}" ${tp === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} value="${v == null ? '' : ctx.esc(String(v))}"></label>`).join('')}
                </div><p class="small muted" style="margin:6px 0 0">Conta só as operações desta conta${R.inicio ? ` desde ${ctx.dBR(R.inicio)}` : ''}. Os valores são os do Diário (líquidos de custos); a mesa pode calcular um pouco diferente.</p></details></div>`;
    }
    function mesaHoje(ctx, conta, data, ignorarId) {   // regras da mesa e o resultado do dia até agora (sem a operação em edição)
        if (!conta || contaIR(ctx, conta)) return null;
        const R = ((ctx.PREFS.mesa || {})[conta]) || {}; if (!R.perdaDia && !R.contratosMax && !R.perdaTotal) return null;
        const T = (ctx.cache.trades || []).filter(t => contaDe(ctx, t) === conta && t.id !== ignorarId && (!R.inicio || t.data >= R.inicio));
        return { R, dia: soma(T.filter(t => t.data === data).map(t => t.liq)), total: soma(T.map(t => t.liq)) };
    }
    function ligarMesa(ctx) {
        const conta = ctx.PREFS.contaFiltro; if (!conta) return;
        document.querySelectorAll('[data-mesa]').forEach(inp => inp.addEventListener('change', () => {
            const M = Object.assign({}, ctx.PREFS.mesa || {}), R = Object.assign({}, M[conta] || {}), k = inp.dataset.mesa;
            R[k] = inp.type === 'number' ? (inp.value === '' ? null : Math.abs(Number(inp.value))) : (inp.value || '');
            M[conta] = R; ctx.PREFS.mesa = M; ctx.cache.mesaAberto = true; ctx.salvarPrefs(); ctx.render();
        }));
    }
    /* ---------- Diário operacional ---------- */
    MODS.push({
        id: 'diario',
        async html(ctx) {
            const TT = await trades(ctx), L = visiveis(ctx, TT), hoje = ctx.hoje(), mesAtual = hoje.slice(0, 7), variasContas = new Set(TT.map(t => contaDe(ctx, t))).size > 1;
            const meses = [...new Set(L.map(t => t.data.slice(0, 7)))].sort().reverse();
            const mes = ctx.cache.diarioMes && (meses.includes(ctx.cache.diarioMes) || ctx.cache.diarioMes === 'tudo') ? ctx.cache.diarioMes : (meses[0] || mesAtual);
            const F = mes === 'tudo' ? L : L.filter(t => t.data.slice(0, 7) === mes), m = metricas(F), dias = new Set(F.map(t => t.data)).size;
            const estr = [...new Set(L.map(t => t.estrategia).filter(Boolean))];
            const r = risco(ctx), hojeL = L.filter(t => t.data === hoje), resHoje = soma(hojeL.map(t => t.liq));
            const aviso = r.dia && resHoje <= -Math.abs(r.dia) ? `<div class="alert" style="margin-bottom:14px"><b>Limite de perda do dia atingido</b> (${ctx.brl(resHoje)} de ${ctx.brl(-Math.abs(r.dia))}). Sua regra diz para parar por hoje.</div>`
                : r.maxOps && hojeL.length >= r.maxOps ? `<div class="alert" style="margin-bottom:14px"><b>Máximo de ${r.maxOps} operações no dia atingido.</b></div>` : '';
            const nomeMes = k => k === 'tudo' ? 'Tudo' : new Date(k + '-15').toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' }).replace('. de ', '/').replace('.', '');
            const pend = window.LXPRO_LECTNEX ? await window.LXPRO_LECTNEX.pendentesHTML(ctx).catch(() => '') : '';
            return `${cab('Diário operacional')}${barraContas(ctx, TT)}${painelMesa(ctx, TT)}${aviso}${pend}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:14px">
                ${kpi(ctx, 'Resultado líquido', `<span class="pv ${ctx.cls(m.liq)}">${ctx.brl(m.liq)}</span>`, `${mes === 'tudo' ? 'todo o diário' : nomeMes(mes)} · custos ${ctx.brl(m.custos)}`)}
                ${kpi(ctx, 'Operações', m.n, `${dias} dia(s) operado(s)`)}
                ${kpi(ctx, 'Resultado em R', m.nR ? `<span class="${ctx.cls(m.somaR)}">${ctx.num(m.somaR, 1)}R</span>` : '—', m.nR ? `${m.nR} com stop informado` : 'informe o stop para medir em R')}
                ${kpi(ctx, 'Hoje', `<span class="pv ${ctx.cls(resHoje)}">${ctx.brl(resHoje)}</span>`, `${hojeL.length} operação(ões)${r.dia ? ` · limite ${ctx.brl(-Math.abs(r.dia))}` : ''}`)}
            </div>
            <div class="panel" style="margin:14px 0"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center">
                <div><h2 style="margin:0">Importar nota de corretagem</h2><p class="small muted" style="margin:4px 0 0">PDF da nota de day trade de futuros (WIN, WDO…) da sua corretora, uma ou várias, ou a pasta .zip com as notas do mês. Também aceita o relatório de operações da plataforma (Profit: "operações intradia" em .csv), que traz o horário de cada trade. Lida no seu aparelho; você confere antes de gravar. Custos da nota rateados por contrato.</p></div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><label class="small muted">Conta <select id="td-imp-conta" style="width:auto;display:inline-block">${opcoesConta(ctx, ctx.PREFS.contaImport || ctx.PREFS.contaFiltro || contaPadrao(ctx))}</select></label><label class="small muted" title="Notas de pregões anteriores ficam de fora">A partir de <input id="td-desde" type="date" value="${ctx.esc(ctx.PREFS.notasDesde || '2026-12-01')}" style="width:auto;display:inline-block"></label><button class="btn btn-ghost" id="td-gmail" type="button">Buscar no Gmail</button><label class="btn btn-gold" style="cursor:pointer">Escolher notas<input id="td-nota" type="file" accept=".pdf,.zip,.csv,application/pdf,application/zip,text/csv" multiple hidden></label></div></div><div id="td-nota-res"></div></div>
            <div class="grid g2" style="align-items:start">
            <form id="td-form" class="panel" autocomplete="off"><h2 id="td-tit">Nova operação</h2>
                <div class="fgrid">
                    <label>Data<input id="td-data" type="date" required value="${hoje}"></label>
                    <label>Ativo<select id="td-ativo">${Object.keys(ATIVOS).map(a => `<option>${a}</option>`).join('')}<option value="__outro">Outro…</option></select></label>
                    <label id="td-cod-l" hidden>Código<input id="td-cod" maxlength="20" style="text-transform:uppercase" placeholder="Ex.: PETR4"></label>
                    <label>R$ por ponto por contrato<input id="td-mult" type="number" step="any" min="0" value="0.2" inputmode="decimal"></label>
                    <label>Direção<select id="td-dir" hidden><option value="compra">Compra</option><option value="venda">Venda</option></select><span class="seg td-dir" style="margin:0;width:100%"><button type="button" data-dir="compra" class="on" style="flex:1">Compra</button><button type="button" data-dir="venda" style="flex:1">Venda</button></span></label>
                    <label>Contratos<input id="td-q" type="number" step="any" min="0" value="1" inputmode="decimal" required></label>
                    <label>Entrada<input id="td-e" type="number" step="any" inputmode="decimal" required></label>
                    <label>Saída<input id="td-s" type="number" step="any" inputmode="decimal" required></label>
                    <label>Stop<input id="td-st" type="number" step="any" inputmode="decimal" placeholder="opcional, para medir em R"></label>
                    <label>Alvo<input id="td-al" type="number" step="any" inputmode="decimal" placeholder="opcional"></label>
                    <label>Hora da entrada<input id="td-he" type="time"></label>
                    <label>Hora da saída<input id="td-hs" type="time"></label>
                    <label>Custos (R$)<input id="td-c" type="number" step="0.01" min="0" value="${ctx.PREFS.custoPadrao != null ? ctx.PREFS.custoPadrao : 0}" inputmode="decimal"></label>
                    <label>Conta<select id="td-conta">${opcoesConta(ctx, ctx.PREFS.contaFiltro || contaPadrao(ctx))}</select></label>
                    <label>Estratégia<input id="td-est" maxlength="60" list="td-ests" placeholder="Ex.: Âncora, rompimento, SMC…"><datalist id="td-ests">${estr.map(e => `<option value="${ctx.esc(e)}">`).join('')}</datalist></label>
                    <label class="full" style="flex-direction:row;align-items:center;gap:8px"><input id="td-ok" type="checkbox" checked style="width:auto"> Segui as minhas regras nesta operação</label>
                    <label class="full">Nota<input id="td-n" maxlength="2000" placeholder="O que viu, por que entrou, o que aprendeu"></label>
                </div>
                <p id="td-prev" class="small muted" style="margin:8px 0 0"></p>
                <div id="td-msg" style="margin-top:8px"></div>
                <button class="btn btn-gold" id="td-btn" type="submit" style="margin-top:8px">Gravar operação</button> <button class="btn btn-ghost" id="td-cancel" type="button" style="margin-top:8px" hidden>Cancelar edição</button>
            </form>
            <div class="panel"><h2>Curva do período</h2>${F.length ? curva(ctx, F, { h: 170 }) : '<p class="muted small">Sem operações no período.</p>'}
                <p class="small muted" style="margin:8px 0 0">Linha verde: resultado acumulado. Área vermelha: quanto está abaixo do pico (drawdown). Passe o mouse ou o dedo para ler cada operação. Mais números em <a href="#/estatisticas">Estatísticas</a>.</p></div>
            </div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Operações ${meses.length ? `<div class="seg" style="margin-left:auto">${meses.slice(0, 6).map(k => `<button type="button" data-td-mes="${k}" class="${mes === k ? 'on' : ''}">${nomeMes(k)}</button>`).join('')}<button type="button" data-td-mes="tudo" class="${mes === 'tudo' ? 'on' : ''}">Tudo</button></div>` : ''}</h2>
            ${F.length ? `<div class="td-cards">${F.slice().reverse().map(t => { const n0 = v => ctx.num(v, v % 1 ? 2 : 0);
                return `<article class="td-card"><header><span class="num">${ctx.dBR(t.data)}${t.hora_entrada ? ` · ${t.hora_entrada.slice(0, 5)}${t.hora_saida ? '–' + t.hora_saida.slice(0, 5) : ''}` : ''}</span>
                    <span class="td-card-a"><button class="icon-btn" data-td-ed="${t.id}" title="Editar" aria-label="Editar operação"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button><button class="icon-btn" data-td-del="${t.id}" title="Excluir" aria-label="Excluir operação"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></span></header>
                    <div class="td-card-p"><div><b class="mono">${ctx.esc(t.ativo)}</b><span>${t.direcao === 'compra' ? 'Compra' : 'Venda'} · ${n0(t.contratos)} contr.</span></div><strong class="num pv ${ctx.cls(t.liq)}">${ctx.brl(t.liq)}</strong></div>
                    <div class="td-card-n num"><span>${n0(t.entrada)} → ${n0(t.saida)}</span><span class="${ctx.cls(t.pts)}">${t.pts > 0 ? '+' : ''}${n0(t.pts)} pts</span>${t.R != null ? `<span class="${ctx.cls(t.R)}">${ctx.num(t.R, 2)}R</span>` : ''}</div>
                    ${variasContas || t.estrategia || t.regras_ok != null ? `<div class="td-card-e">${variasContas ? `<span class="pill">${ctx.esc(contaDe(ctx, t))}</span>` : ''}${t.estrategia ? `<span>${ctx.esc(t.estrategia)}</span>` : ''}${t.regras_ok === true ? '<span class="pos">seguiu as regras</span>' : t.regras_ok === false ? '<span class="neg">fora das regras</span>' : ''}</div>` : ''}
                    ${t.nota ? `<p class="td-card-o">${ctx.esc(t.nota)}</p>` : ''}</article>`; }).join('')}</div>
            <table class="td-tab"><thead><tr>${ordCel(['<th>Data</th>', '<th>Ativo</th>', '<th>Dir.</th>', '<th class="r">Contr.</th>', '<th class="r">Entrada</th>', '<th class="r">Saída</th>', '<th class="r">Pontos</th>', '<th class="r">Líquido</th>', '<th class="r">R</th>', '<th>Estratégia</th>', '<th>Regras</th>', '<th></th>'])}</tr></thead><tbody>
            ${F.slice().reverse().map(t => `<tr>${ordCel([`<td class="num">${ctx.dBR(t.data)}${t.hora_entrada ? `<div class="muted small">${t.hora_entrada.slice(0, 5)}${t.hora_saida ? '–' + t.hora_saida.slice(0, 5) : ''}</div>` : ''}</td>`,
                `<td class="mono">${ctx.esc(t.ativo)}</td>`,
                `<td>${t.direcao === 'compra' ? 'C' : 'V'}</td>`,
                `<td class="r num">${ctx.num(t.contratos, t.contratos % 1 ? 2 : 0)}</td>`,
                `<td class="r num">${ctx.num(t.entrada, t.entrada % 1 ? 2 : 0)}</td>`,
                `<td class="r num">${ctx.num(t.saida, t.saida % 1 ? 2 : 0)}</td>`,
                `<td class="r num ${ctx.cls(t.pts)}">${ctx.num(t.pts, t.pts % 1 ? 2 : 0)}</td>`,
                `<td class="r num pv ${ctx.cls(t.liq)}">${ctx.brl(t.liq)}</td>`,
                `<td class="r num ${ctx.cls(t.R)}">${t.R != null ? ctx.num(t.R, 2) + 'R' : '—'}</td>`,
                `<td class="small">${variasContas ? `<span class="pill" style="margin-right:4px">${ctx.esc(contaDe(ctx, t))}</span>` : ''}${ctx.esc(t.estrategia || '')}${t.nota ? `<div class="muted small" style="max-width:240px;white-space:normal">${ctx.esc(t.nota)}</div>` : ''}</td>`,
                `<td>${t.regras_ok === true ? '<span class="pos">sim</span>' : t.regras_ok === false ? '<span class="neg">não</span>' : '—'}</td>`,
                `<td class="r"><div style="display:flex;gap:4px;justify-content:flex-end"><button class="icon-btn" data-td-ed="${t.id}" title="Editar" aria-label="Editar"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button><button class="icon-btn" data-td-del="${t.id}" title="Excluir" aria-label="Excluir"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div></td>`])}</tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhuma operação neste período.</div>'}
            <p class="small muted" style="margin:10px 0 0">Líquido = pontos × R$ por ponto × contratos − custos. WIN: R$ 0,20 por ponto por contrato; WDO: R$ 10. R = líquido ÷ risco até o stop. Alterações ficam no histórico do banco.</p></div>`;
        },
        ligar(ctx) {
            const $ = ctx.$, f = $('td-form'); if (!f) return;
            const n = id => { const v = $(id).value; return v === '' ? null : Number(v); };
            const ativoVis = () => { const a = $('td-ativo').value; $('td-cod-l').hidden = a !== '__outro'; if (ATIVOS[a] && !f.dataset.edit) $('td-mult').value = ATIVOS[a]; prev(); };
            const prev = () => {
                const e = n('td-e'), s = n('td-s'), q = n('td-q'), m = n('td-mult'), st = n('td-st'), c = n('td-c') || 0;
                if (e == null || s == null || !q || !m) { $('td-prev').textContent = ''; return; }
                const t = calc({ entrada: e, saida: s, stop: st, multiplicador: m, contratos: q, custos: c, direcao: $('td-dir').value });
                const mh = mesaHoje(ctx, $('td-conta') && $('td-conta').value, $('td-data').value, f.dataset.edit);
                let mx = '';
                if (mh) { const dia = mh.dia + t.liq, tot = mh.total + t.liq, R = mh.R, ruim = (R.perdaDia && -dia >= R.perdaDia) || (R.perdaTotal && -tot >= R.perdaTotal) || (R.contratosMax && q > R.contratosMax);
                    mx = `<div class="${ruim ? 'neg' : 'muted'}" style="margin-top:4px">Mesa: o dia ficaria em <b>${ctx.brl(dia)}</b>${R.perdaDia ? ` (limite −${ctx.brl(R.perdaDia)})` : ''}${R.contratosMax ? ` · máximo ${R.contratosMax} contrato(s)` : ''}${ruim ? ' · <b>passa da regra da mesa</b>' : ''}</div>`; }
                $('td-prev').innerHTML = mx + `Prévia: <b class="num ${ctx.cls(t.pts)}">${ctx.num(t.pts, t.pts % 1 ? 2 : 0)} pts</b> · líquido <b class="num ${ctx.cls(t.liq)}">${ctx.brl(t.liq)}</b>${t.R != null ? ` · <b class="num ${ctx.cls(t.R)}">${ctx.num(t.R, 2)}R</b> (risco ${ctx.brl(t.riscoRS)})` : ''}`;
            };
            const dirVis = () => document.querySelectorAll('[data-dir]').forEach(b => { const on = b.dataset.dir === $('td-dir').value; b.classList.toggle('on', on); b.style.color = on ? (b.dataset.dir === 'compra' ? 'var(--pos)' : 'var(--neg)') : ''; });
            document.querySelectorAll('[data-dir]').forEach(b => b.onclick = () => { $('td-dir').value = b.dataset.dir; dirVis(); prev(); }); dirVis();
            $('td-ativo').onchange = ativoVis; ['td-e', 'td-s', 'td-q', 'td-mult', 'td-st', 'td-c', 'td-dir'].forEach(id => $(id).addEventListener('input', prev)); ativoVis();
            f.onsubmit = async e => {
                e.preventDefault();
                const msg = h => { $('td-msg').innerHTML = h; };
                const a = $('td-ativo').value, cod = a === '__outro' ? $('td-cod').value.trim().toUpperCase() : a;
                if (!cod) return msg('<div class="alert">Informe o código do ativo.</div>');
                const reg = { data: $('td-data').value, ativo: cod, multiplicador: n('td-mult'), direcao: $('td-dir').value, contratos: n('td-q'), entrada: n('td-e'), saida: n('td-s'), stop: n('td-st'), alvo: n('td-al'),
                    custos: n('td-c') || 0, hora_entrada: $('td-he').value || null, hora_saida: $('td-hs').value || null, estrategia: $('td-est').value.trim() || null, regras_ok: $('td-ok').checked, nota: $('td-n').value.trim() || null };
                const cta = $('td-conta').value; if (cta && cta !== '__nova') { reg.conta = cta; reg.ir = contaIR(ctx, cta); }
                if (!reg.multiplicador || !reg.contratos || reg.entrada == null || reg.saida == null) return msg('<div class="alert">Preencha contratos, entrada, saída e R$ por ponto.</div>');
                const ed = f.dataset.edit, mh = mesaHoje(ctx, reg.conta, reg.data, ed);
                if (mh) { const liq = calc(reg).liq, dia = mh.dia + liq, R = mh.R, quebra = [];
                    if (R.perdaDia && -dia >= R.perdaDia) quebra.push(`o dia fica em ${ctx.brl(dia)} (limite −${ctx.brl(R.perdaDia)})`);
                    if (R.perdaTotal && -(mh.total + liq) >= R.perdaTotal) quebra.push(`a perda total passa de ${ctx.brl(R.perdaTotal)}`);
                    if (R.contratosMax && reg.contratos > R.contratosMax) quebra.push(`${reg.contratos} contratos (máximo ${R.contratosMax})`);
                    if (quebra.length && !confirm(`Esta operação quebra a regra da mesa: ${quebra.join('; ')}.\nGravar mesmo assim?`)) return;
                }
                if (!ed && f.dataset.sinal) reg.sinal_id = f.dataset.sinal;   // Diário automático: liga a operação à entrada do LECTNEX
                const { error } = ed ? await ctx.sb.from('pro_trades').update(reg).eq('id', ed) : await ctx.sb.from('pro_trades').insert(reg);
                if (error) return msg(`<div class="alert">${ctx.esc(error.message)}</div>`);
                if (reg.custos) { ctx.PREFS.custoPadrao = reg.custos; ctx.salvarPrefs(); }
                await trades(ctx, true); ctx.cache.diarioMes = reg.data.slice(0, 7); await ctx.render();
                setTimeout(() => { const el = $('td-msg'); if (el) el.innerHTML = `<div class="note">${ed ? 'Operação alterada' : 'Operação gravada'}.</div>`; }, 50);
            };
            $('td-cancel').onclick = () => { delete ctx.cache.prefillSinal; ctx.render(); };
            escolherConta(ctx, $('td-conta')); ligarContas(ctx); ligarMesa(ctx);
            ['td-conta', 'td-data'].forEach(id => $(id) && $(id).addEventListener('change', prev));
            ligarNota(ctx);
            if (window.LXPRO_LECTNEX) window.LXPRO_LECTNEX.ligarPendentes(ctx);
            // veio de "Operei" numa entrada do LECTNEX: formulário já preenchido, só falta a saída real
            const pf = ctx.cache.prefillSinal; if (pf) {
                delete ctx.cache.prefillSinal;
                const put = (id, v) => { if (v != null && $(id)) $(id).value = v; };
                put('td-data', pf.data); put('td-ativo', 'WIN'); put('td-mult', 0.2); put('td-dir', pf.direcao); put('td-e', pf.entrada); put('td-st', pf.stop); put('td-al', pf.alvo); put('td-he', pf.hora); put('td-est', pf.estrategia); if (pf.contratos) put('td-q', pf.contratos);
                ativoVis(); dirVis(); prev(); f.dataset.sinal = pf.id; $('td-tit').textContent = 'Confirmar operação do LECTNEX'; $('td-cancel').hidden = false;
                $('td-msg').innerHTML = '<div class="note">Entrada, stop, alvo e estratégia vieram do LECTNEX 3.6. Ajuste a entrada real, preencha a <b>saída</b> e grave.</div>';
                setTimeout(() => { f.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('td-s').focus(); }, 200);
            }
            document.querySelectorAll('[data-td-mes]').forEach(b => b.onclick = () => { ctx.cache.diarioMes = b.dataset.tdMes; ctx.render(); });
            document.querySelectorAll('[data-td-ed]').forEach(b => b.onclick = () => {
                const t = ctx.cache.trades.find(x => x.id === b.dataset.tdEd); if (!t) return;
                const put = (id, v) => { $(id).value = v == null ? '' : v; };
                f.dataset.edit = t.id; if ($('td-conta')) $('td-conta').innerHTML = opcoesConta(ctx, contaDe(ctx, t));
                if (ATIVOS[t.ativo]) put('td-ativo', t.ativo); else { put('td-ativo', '__outro'); put('td-cod', t.ativo); }
                $('td-cod-l').hidden = !!ATIVOS[t.ativo];
                put('td-data', t.data); put('td-mult', t.multiplicador); put('td-dir', t.direcao); document.querySelectorAll('[data-dir]').forEach(b => { const on = b.dataset.dir === t.direcao; b.classList.toggle('on', on); b.style.color = on ? (t.direcao === 'compra' ? 'var(--pos)' : 'var(--neg)') : ''; }); put('td-q', t.contratos); put('td-e', t.entrada); put('td-s', t.saida); put('td-st', t.stop); put('td-al', t.alvo);
                put('td-c', t.custos); put('td-he', t.hora_entrada ? t.hora_entrada.slice(0, 5) : ''); put('td-hs', t.hora_saida ? t.hora_saida.slice(0, 5) : ''); put('td-est', t.estrategia); put('td-n', t.nota); $('td-ok').checked = t.regras_ok !== false;
                $('td-tit').textContent = `Editar operação · ${t.ativo} ${ctx.dBR(t.data)}`; $('td-btn').textContent = 'Salvar alteração'; $('td-cancel').hidden = false; prev();
                f.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
            document.querySelectorAll('[data-td-del]').forEach(b => b.onclick = () => {
                const box = b.parentElement;
                box.innerHTML = `<span class="small" style="white-space:nowrap">Excluir? <button class="btn btn-gold" style="min-height:30px;padding:0 10px" data-sim>Sim</button> <button class="btn btn-ghost" style="min-height:30px;padding:0 10px" data-nao>Não</button></span>`;
                box.querySelector('[data-nao]').onclick = () => ctx.render();
                box.querySelector('[data-sim]').onclick = async () => {
                    const { error } = await ctx.sb.from('pro_trades').delete().eq('id', b.dataset.tdDel);
                    if (error) return ctx.alertar(error.message);
                    await trades(ctx, true); ctx.render();
                };
            });
        }
    });

    /* ---------- Estatísticas ---------- */
    const PER = [['30d', '30 dias'], ['90d', '90 dias'], ['ano', 'Ano'], ['tudo', 'Tudo']];
    function filtraPer(ctx, L, per) {
        if (per === 'tudo') return L;
        const h = new Date(ctx.hoje() + 'T12:00:00');
        if (per === 'ano') return L.filter(t => t.data.slice(0, 4) === ctx.hoje().slice(0, 4));
        h.setDate(h.getDate() - (per === '30d' ? 30 : 90)); const corte = h.toISOString().slice(0, 10);
        return L.filter(t => t.data >= corte);
    }
    MODS.push({
        id: 'estatisticas',
        async html(ctx) {
            const TT = await trades(ctx), T = visiveis(ctx, TT); if (!T.length) return cab('Estatísticas') + barraContas(ctx, TT) + vazio();
            const per = ctx.cache.estPer || 'tudo', L = filtraPer(ctx, T, per), m = metricas(L);
            const regrasSim = L.filter(t => t.regras_ok === true), regrasNao = L.filter(t => t.regras_ok === false);
            const mS = metricas(regrasSim), mN = metricas(regrasNao);
            const porDia = {}; L.forEach(t => { porDia[t.data] = (porDia[t.data] || 0) + t.liq; }); const dias = Object.values(porDia);
            return `${cab('Estatísticas')}${barraContas(ctx, TT)}<div style="display:flex;margin:-6px 0 14px"><div class="seg" style="margin-left:0">${PER.map(([k, t]) => `<button type="button" data-est-per="${k}" class="${per === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
            ${L.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr));margin-bottom:14px">
                ${kpi(ctx, 'Resultado líquido', `<span class="pv ${ctx.cls(m.liq)}">${ctx.brl(m.liq)}</span>`, `${m.n} operações · custos ${ctx.brl(m.custos)}`)}
                ${kpi(ctx, 'Expectativa por operação', `<span class="pv ${ctx.cls(m.exp)}">${ctx.brl(m.exp)}</span>`, m.expR != null ? `${ctx.num(m.expR, 2)}R por operação` : 'informe o stop para ver em R')}
                ${kpi(ctx, 'Payoff', m.payoff != null ? ctx.num(m.payoff, 2) : '—', 'ganho médio ÷ perda média (razão)')}
                ${kpi(ctx, 'Profit factor', m.pf != null ? ctx.num(m.pf, 2) : '—', 'soma dos ganhos ÷ soma das perdas')}
                ${kpi(ctx, 'Drawdown máximo', `<span class="pv neg">${ctx.brl(m.dd)}</span>`, `maior sequência de perdas: ${m.maxSeq}`)}
                ${kpi(ctx, 'Dias operados', dias.length, dias.length ? `melhor <span class="pv pos">${ctx.brl(Math.max(...dias))}</span> · pior <span class="pv neg">${ctx.brl(Math.min(...dias))}</span>` : '')}
            </div>
            <div class="panel" style="margin-bottom:14px"><h2>Curva de capital <span class="src">${m.n} OPERAÇÕES</span></h2><div class="pv">${curva(ctx, L)}</div></div>
            ${regrasSim.length && regrasNao.length ? `<div class="panel" style="margin-bottom:14px"><h2>Seguindo as regras × fora delas</h2><div class="grid g2">
                <div><div class="muted small">Seguiu as regras (${mS.n})</div><div class="num pv ${ctx.cls(mS.liq)}" style="font-weight:700;font-size:20px">${ctx.brl(mS.liq)}</div><div class="small muted">expectativa ${ctx.brl(mS.exp)}${mS.expR != null ? ` · ${ctx.num(mS.expR, 2)}R` : ''}</div></div>
                <div><div class="muted small">Fora das regras (${mN.n})</div><div class="num pv ${ctx.cls(mN.liq)}" style="font-weight:700;font-size:20px">${ctx.brl(mN.liq)}</div><div class="small muted">expectativa ${ctx.brl(mN.exp)}${mN.expR != null ? ` · ${ctx.num(mN.expR, 2)}R` : ''}</div></div></div></div>` : ''}
            <div class="grid g2" style="align-items:start">
                ${tabelaGrupo(ctx, 'Por estratégia', L, t => t.estrategia || 'sem estratégia')}
                ${tabelaGrupo(ctx, 'Por horário de entrada', L, t => t.hora_entrada ? t.hora_entrada.slice(0, 2) + 'h' : null, (a, b) => a.localeCompare(b))}
                ${tabelaGrupo(ctx, 'Por dia da semana', L, t => { const d = new Date(t.data + 'T12:00:00').getDay(); return d + ' ' + SEM[d]; }, (a, b) => a.localeCompare(b)).replace(/<td>(\d) /g, '<td>')}
                ${tabelaGrupo(ctx, 'Por ativo e direção', L, t => `${t.ativo} · ${t.direcao}`)}
                ${tabelaGrupo(ctx, 'Por origem', L, t => t.sinal_id ? 'Entrada do LECTNEX' : 'Manual')}
                ${tabelaGrupo(ctx, 'Por tempo de operação', L, duracaoFaixa, (a, b) => a.localeCompare(b)).replace(/<td>\d /g, '<td>')}
            </div>
            ${mapaHorario(ctx, L)}
            <p class="small muted" style="margin:10px 0 0">Tudo líquido de custos. Expectativa = resultado médio por operação. Payoff e profit factor só aparecem quando há ganhos e perdas no período. Estatística do passado não garante o futuro.</p>`
            : '<div class="empty">Sem operações neste período.</div>'}`;
        },
        ligar(ctx) { ligarContas(ctx); document.querySelectorAll('[data-est-per]').forEach(b => b.onclick = () => { ctx.cache.estPer = b.dataset.estPer; ctx.render(); }); }
    });

    /* ---------- Gerenciamento de risco ---------- */
    MODS.push({
        id: 'risco',
        async html(ctx) {
            const TT = await trades(ctx), T = visiveis(ctx, TT), r = risco(ctx), hoje = ctx.hoje(), sem = semanaDe(hoje);
            const dHoje = T.filter(t => t.data === hoje), dSem = T.filter(t => t.data >= sem && t.data <= hoje);
            const rH = soma(dHoje.map(t => t.liq)), rS = soma(dSem.map(t => t.liq)), riscoOp = r.capital && r.pct ? r.capital * r.pct / 100 : null;
            const barra = (titulo, usado, lim, sub) => {
                if (!lim) return `<div class="panel"><div class="lbl small muted">${titulo}</div><div class="num pv" style="font-weight:700;font-size:20px">${ctx.brl(usado)}</div><div class="small muted">defina o limite abaixo</div></div>`;
                const perda = Math.max(0, -usado), p = Math.min(100, perda / Math.abs(lim) * 100), cor = p >= 100 ? 'var(--neg)' : p >= 70 ? '#E8A04C' : 'var(--pos)';
                return `<div class="panel"><div class="small muted">${titulo}</div><div class="num pv ${ctx.cls(usado)}" style="font-weight:700;font-size:20px">${ctx.brl(usado)}</div>
                    <div style="height:8px;background:var(--line);border-radius:4px;margin:8px 0 6px"><div style="height:8px;width:${p.toFixed(1)}%;background:${cor};border-radius:4px"></div></div>
                    <div class="small ${p >= 100 ? 'neg' : 'muted'}">${p >= 100 ? '<b>Limite atingido: pare.</b>' : `${ctx.num(p, 0)}% do limite de perda (${ctx.brl(-Math.abs(lim))})`}${sub ? ' · ' + sub : ''}</div></div>`;
            };
            const regras = String(r.regras || '').split('\n').map(x => x.trim()).filter(Boolean);
            // custo médio por contrato, por ativo, tirado do seu próprio diário (custos ÷ contratos)
            const custoCt = {}; Object.keys(ATIVOS).forEach(a => { const X = T.filter(t => String(t.ativo || '').toUpperCase().startsWith(a) && Number(t.contratos) > 0 && Number(t.custos) > 0); const c = soma(X.map(t => Number(t.custos))), q = soma(X.map(t => Number(t.contratos))); if (q) custoCt[a] = c / q; });
            const seg = T.filter(t => t.regras_ok != null), pctReg = seg.length ? seg.filter(t => t.regras_ok).length / seg.length * 100 : null;
            return `${cab('Gerenciamento de risco')}${barraContas(ctx, TT)}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-bottom:14px">
                ${barra('Resultado de hoje', rH, r.dia, `${dHoje.length}${r.maxOps ? '/' + r.maxOps : ''} operações`)}
                ${barra('Resultado da semana', rS, r.semana, `desde ${ctx.dBR(sem)}`)}
                <div class="panel"><div class="small muted">Risco por operação</div><div class="num pv" style="font-weight:700;font-size:20px">${riscoOp ? ctx.brl(riscoOp) : '—'}</div><div class="small muted">${riscoOp ? `${ctx.num(r.pct, 2)}% de ${ctx.brl(r.capital)}` : 'informe capital e % abaixo'}</div></div>
                <div class="panel"><div class="small muted">Disciplina (operações nas regras)</div><div class="num" style="font-weight:700;font-size:20px">${pctReg != null ? ctx.num(pctReg, 0) + '%' : '—'}</div><div class="small muted">${seg.length} operação(ões) marcadas no diário</div></div>
            </div>
            <div class="grid g2" style="align-items:start">
            <div class="panel"><h2>Calculadora de contratos</h2>
                <div class="fgrid"><label>Ativo<select id="rk-ativo">${Object.keys(ATIVOS).map(a => `<option>${a}</option>`).join('')}</select></label>
                <label>Stop (pontos)<input id="rk-stop" type="number" step="any" min="0" inputmode="decimal" placeholder="Ex.: 150"></label>
                <label>Risco em R$<input id="rk-rs" type="number" step="0.01" min="0" inputmode="decimal" value="${riscoOp ? riscoOp.toFixed(2) : ''}"></label>
                <label>Custo por contrato, ida e volta (R$)<input id="rk-custo" type="number" step="0.01" min="0" inputmode="decimal" data-hist='${JSON.stringify(custoCt)}' placeholder="Ex.: 0,50"></label></div>
                <div id="rk-out" style="margin-top:10px" class="muted small">Informe o stop em pontos.</div></div>
            <form id="rk-form" class="panel" autocomplete="off"><h2>Minhas regras de risco</h2>
                <div class="fgrid">
                    <label>Capital da conta (R$)<input id="rk-cap" type="number" step="0.01" min="0" value="${r.capital ?? ''}" inputmode="decimal"></label>
                    <label>Risco por operação (% do capital)<input id="rk-pct" type="number" step="0.01" min="0" max="100" value="${r.pct ?? ''}" inputmode="decimal"></label>
                    <label>Limite de perda no dia (R$)<input id="rk-dia" type="number" step="0.01" min="0" value="${r.dia ?? ''}" inputmode="decimal"></label>
                    <label>Limite de perda na semana (R$)<input id="rk-sem" type="number" step="0.01" min="0" value="${r.semana ?? ''}" inputmode="decimal"></label>
                    <label>Máximo de operações por dia<input id="rk-max" type="number" step="1" min="0" value="${r.maxOps ?? ''}" inputmode="numeric"></label>
                    <label class="full">Regras pessoais (uma por linha)<textarea id="rk-reg" rows="5" maxlength="3000" style="width:100%;background:var(--surface);border:1px solid var(--line2);border-radius:6px;color:var(--text);padding:8px;font:inherit" placeholder="Não operar nos 15 min antes do payroll&#10;Parar depois de 2 stops seguidos">${ctx.esc(r.regras || '')}</textarea></label>
                </div><div id="rk-msg" style="margin-top:8px"></div><button class="btn btn-gold" type="submit" style="margin-top:8px">Salvar regras</button></form>
            </div>
            ${regras.length ? `<div class="panel" style="margin-top:14px"><h2>Checklist antes de operar</h2>${regras.map((x, i) => `<label style="display:flex;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)"><input type="checkbox" data-ck="${i}" style="width:auto"> ${ctx.esc(x)}</label>`).join('')}<p class="small muted" style="margin:8px 0 0">O checklist zera a cada visita: é para conferir antes de cada pregão.</p></div>` : ''}
            <p class="small muted" style="margin:10px 0 0">Os limites usam o resultado líquido lançado no Diário. Os avisos aparecem aqui e no topo do Diário quando um limite é atingido.</p>`;
        },
        ligar(ctx) { ligarContas(ctx);
            const $ = ctx.$, n = id => { const v = $(id).value; return v === '' ? null : Number(v); };
            const calcK = () => {
                const st = n('rk-stop'), rs = n('rk-rs'), mult = ATIVOS[$('rk-ativo').value];
                if (!st || !rs) { $('rk-out').innerHTML = 'Informe o stop em pontos e o risco em R$.'; return; }
                const cu = n('rk-custo') || 0, porContrato = st * mult + cu, q = Math.floor(rs / porContrato);
                // quantos pontos o trade precisa andar: só para empatar os custos, e para o lucro LÍQUIDO (depois do IR de 20%) igualar o risco (1R)
                const dec = mult >= 10 ? 1 : 0, ptsBE = cu / mult, ptsR = q >= 1 ? ((q * porContrato) / 0.8 / q + cu) / mult : null;
                const pontos = cu || q >= 1 ? `<div class="rk-pts"><div><span class="muted small">Pontos só para empatar os custos</span><b class="num">${ctx.num(ptsBE, dec + 1)} pts</b></div>${ptsR ? `<div><span class="muted small">Pontos para o lucro líquido de IR igualar o risco (1R)</span><b class="num">${ctx.num(ptsR, dec)} pts</b></div>` : ''}</div>` : '';
                $('rk-out').innerHTML = q >= 1 ? `<div style="font-size:26px;font-weight:700" class="num gold">${q} contrato(s)</div><div class="small muted">Cada contrato arrisca ${ctx.brl(porContrato)} (${ctx.num(st, 0)} pts × R$ ${ctx.num(mult, 2)}${cu ? ` + ${ctx.brl(cu)} de custo` : ''}). Risco total: ${ctx.brl(q * porContrato)}.</div>${pontos}`
                    : `<div class="alert">Nem 1 contrato cabe: 1 contrato com esse stop arrisca ${ctx.brl(porContrato)}, acima de ${ctx.brl(rs)}.</div>`;
            };
            const custoHist = () => { let H = {}; try { H = JSON.parse($('rk-custo').dataset.hist || '{}'); } catch (_) { } const v = H[$('rk-ativo').value]; const ci = $('rk-custo');
                if (v && !ci.dataset.manual) ci.value = (Math.round(v * 100) / 100).toFixed(2);
                ci.title = v ? `Média do seu diário para ${$('rk-ativo').value}: ${ctx.brl(v)} por contrato` : 'Sem custos no diário para este ativo: informe o da sua corretora'; };
            $('rk-custo').addEventListener('input', () => { $('rk-custo').dataset.manual = '1'; calcK(); });
            ['rk-stop', 'rk-rs'].forEach(id => $(id).addEventListener('input', calcK)); $('rk-ativo').onchange = () => { custoHist(); calcK(); }; custoHist();
            $('rk-form').onsubmit = e => {
                e.preventDefault();
                ctx.PREFS.risco = { capital: n('rk-cap'), pct: n('rk-pct'), dia: n('rk-dia'), semana: n('rk-sem'), maxOps: n('rk-max'), regras: $('rk-reg').value.slice(0, 3000) };
                ctx.salvarPrefs(); ctx.render(); setTimeout(() => { const el = $('rk-msg'); if (el) el.innerHTML = '<div class="note">Regras salvas.</div>'; }, 50);
            };
        }
    });

    /* ---------- Monte Carlo ---------- */
    function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function simular(res, N, S, cap, seed) {
        const r = rng(seed || 42), finais = [], dds = [], curvas = Array.from({ length: N + 1 }, () => []);
        for (let s = 0; s < S; s++) {
            let eq = cap, pico = cap, dd = 0; curvas[0].push(eq);
            for (let k = 1; k <= N; k++) { eq += res[Math.floor(r() * res.length)]; pico = Math.max(pico, eq); dd = Math.max(dd, pico - eq); curvas[k].push(eq); }
            finais.push(eq); dds.push(dd);
        }
        const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.max(0, Math.floor(p * (b.length - 1))))]; };
        return { finais, dds, q, faixa: curvas.map(c => ({ p5: q(c, .05), p25: q(c, .25), p50: q(c, .5), p75: q(c, .75), p95: q(c, .95) })) };
    }
    MODS.push({
        id: 'montecarlo',
        async html(ctx) {
            const TT = await trades(ctx), T = visiveis(ctx, TT), r = risco(ctx), cfg = Object.assign({ n: 100, s: 2000, cap: r.capital || 10000, ddLim: 20 }, ctx.cache.mc || {});
            const res = T.map(t => t.liq);
            const form = `<form id="mc-form" class="panel" autocomplete="off" style="margin-bottom:14px"><h2>Parâmetros <span class="lx-demo src">SIMULAÇÃO</span></h2><div class="fgrid">
                <label>Próximas operações<input id="mc-n" type="number" min="10" max="1000" step="1" value="${cfg.n}"></label>
                <label>Simulações<input id="mc-s" type="number" min="200" max="10000" step="100" value="${cfg.s}"></label>
                <label>Capital inicial (R$)<input id="mc-cap" type="number" min="0" step="0.01" value="${cfg.cap}"></label>
                <label>Drawdown que eu não aceito (% do capital)<input id="mc-dd" type="number" min="1" max="100" step="1" value="${cfg.ddLim}"></label></div>
                <button class="btn btn-gold" type="submit" style="margin-top:10px">Simular</button></form>`;
            if (res.length < 10) return `${cab('Monte Carlo')}${barraContas(ctx, TT)}${form}<div class="empty">A simulação usa os resultados reais do seu diário, sorteados com reposição. Precisa de pelo menos 10 operações (você tem ${res.length}).</div>`;
            const S = simular(res, cfg.n, cfg.s, cfg.cap, 20261129), lim = cfg.cap * cfg.ddLim / 100;
            const pNeg = S.finais.filter(v => v < cfg.cap).length / S.finais.length, pDD = S.dds.filter(d => d >= lim).length / S.dds.length;
            const m = metricas(T), kelly = m.payoff && m.pGanho != null ? m.pGanho - (1 - m.pGanho) / m.payoff : null;
            const W = 720, G = 220, F = S.faixa, lo = Math.min(...F.map(x => x.p5)), hi = Math.max(...F.map(x => x.p95)), X = k => k / (F.length - 1) * W, Y = v => G - (v - lo) / ((hi - lo) || 1) * G;
            const area = (a, b, cor) => `<polygon points="${F.map((x, k) => `${X(k).toFixed(1)},${Y(x[a]).toFixed(1)}`).join(' ')} ${F.map((x, k) => `${X(k).toFixed(1)},${Y(x[b]).toFixed(1)}`).reverse().join(' ')}" fill="${cor}" stroke="none"/>`;
            const svg = `<svg viewBox="-70 -8 ${W + 80} ${G + 36}" style="width:100%;height:auto" role="img" aria-label="Leque de resultados simulados">
                ${area('p5', 'p95', 'rgba(212,179,106,.12)')}${area('p25', 'p75', 'rgba(212,179,106,.25)')}
                <line x1="0" x2="${W}" y1="${Y(cfg.cap).toFixed(1)}" y2="${Y(cfg.cap).toFixed(1)}" stroke="var(--line2)" stroke-dasharray="3 3"/>
                <polyline points="${F.map((x, k) => `${X(k).toFixed(1)},${Y(x.p50).toFixed(1)}`).join(' ')}" fill="none" stroke="var(--gold)" stroke-width="2"/>
                ${[hi, cfg.cap, lo].filter((v, i, arr) => i === 0 || Math.abs(Y(v) - Y(arr[i - 1])) > 16).map(v => `<text x="-8" y="${(Y(v) + 4).toFixed(1)}" fill="var(--muted)" stroke="none" font-size="11" text-anchor="end" font-family="JetBrains Mono, monospace">${ctx.num(v, 0)}</text>`).join('')}
                <text x="0" y="${G + 22}" fill="var(--muted)" stroke="none" font-size="11" font-family="JetBrains Mono, monospace">operação 0</text><text x="${W}" y="${G + 22}" fill="var(--muted)" stroke="none" font-size="11" text-anchor="end" font-family="JetBrains Mono, monospace">operação ${cfg.n}</text></svg>`;
            return `${cab('Monte Carlo')}${barraContas(ctx, TT)}${form}
            <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(180px,1fr));margin-bottom:14px">
                ${kpi(ctx, 'Capital no cenário do meio', `<span class="pv">${ctx.brl(S.q(S.finais, .5))}</span>`, `de ${ctx.brl(cfg.cap)} após ${cfg.n} operações`)}
                ${kpi(ctx, 'Faixa de 90% dos cenários', `<span class="pv">${ctx.brl(S.q(S.finais, .05))}</span>`, `até <span class="pv">${ctx.brl(S.q(S.finais, .95))}</span>`)}
                ${kpi(ctx, 'Terminar abaixo do capital', ctx.num(pNeg * 100, 1) + '%', 'dos cenários simulados')}
                ${kpi(ctx, `Drawdown ≥ ${cfg.ddLim}%`, `<span class="${pDD > .1 ? 'neg' : ''}">${ctx.num(pDD * 100, 1)}%</span>`, `dos cenários (≥ ${ctx.brl(lim)})`)}
                ${kpi(ctx, 'Drawdown típico · ruim', `<span class="pv">${ctx.brl(S.q(S.dds, .5))}</span>`, `em 5% dos cenários passa de <span class="pv">${ctx.brl(S.q(S.dds, .95))}</span>`)}
                ${kpi(ctx, 'Fração de Kelly', kelly != null ? (kelly > 0 ? ctx.num(kelly * 100, 1) + '%' : '<span class="neg">≤ 0</span>') : '—', kelly != null ? (kelly > 0 ? `meio Kelly: ${ctx.num(kelly * 50, 1)}% de risco por operação` : 'a vantagem estatística do diário não aparece') : 'precisa de ganhos e perdas')}
            </div>
            <div class="panel"><h2>Leque de ${cfg.s} cenários <span class="src">${res.length} OPERAÇÕES REAIS SORTEADAS</span></h2><div class="pv">${svg}</div>
                <p class="small muted" style="margin:8px 0 0">Linha: cenário do meio (mediana). Faixa escura: metade central dos cenários. Faixa clara: 90% dos cenários. Cada cenário sorteia, com reposição, resultados líquidos que você já teve, então supõe que o futuro se pareça com o seu diário (mesmo tamanho de posição, mesmas condições). Kelly = fração do capital que maximiza o crescimento no longo prazo, com a proporção de operações com ganho e o payoff do diário; na prática se usa meio Kelly ou menos. Não é previsão nem recomendação.</p></div>`;
        },
        ligar(ctx) { ligarContas(ctx);
            const f = ctx.$('mc-form'); if (!f) return;
            f.onsubmit = e => { e.preventDefault(); const n = id => Number(ctx.$(id).value); ctx.cache.mc = { n: Math.min(1000, Math.max(10, n('mc-n'))), s: Math.min(10000, Math.max(200, n('mc-s'))), cap: n('mc-cap'), ddLim: Math.min(100, Math.max(1, n('mc-dd'))) }; ctx.render(); };
        }
    });
    /* ---------- importação das notas de corretagem (pro/importar.js lê o PDF) ---------- */
    function ligarNota(ctx) {
        const $ = ctx.$, inp = $('td-nota'), box = $('td-nota-res'); if (!inp || !window.LXImport || !window.LXImport.lerNotaCorretagem) return;
        inp.onchange = () => { const sel = [...(inp.files || [])]; inp.value = ''; tentou = false; if (sel.length) processar(sel); };
        const bg = $('td-gmail'); if (bg) bg.onclick = () => buscarGmail(ctx, box, processar);
        const ic = $('td-imp-conta'); if (ic) { escolherConta(ctx, ic); ic.addEventListener('change', () => { if (ic.value !== '__nova') { ctx.PREFS.contaImport = ic.value; ctx.salvarPrefs(); } }); }
        const dd = $('td-desde'); if (dd) dd.onchange = () => { ctx.PREFS.notasDesde = dd.value || '2026-12-01'; ctx.salvarPrefs(); };
        async function processar(entrada) {
            let sel = [...entrada];
            box.innerHTML = '<p class="small muted">Lendo as notas…</p>';
            const protegidas = [], desde = ctx.PREFS.notasDesde || '2026-12-01', antes = [];
            const T = await trades(ctx), L = [], avisos = [], confs = [], notasLidas = [], fs = [], vistas = new Map();
            const csvs = sel.filter(f => /\.csv$/i.test(f.name)); sel = sel.filter(f => !/\.csv$/i.test(f.name));
            for (const f of csvs) {   // relatório de operações da plataforma: horário real, uma linha por operação
                try { const r = lerCsvOperacoes(await f.text());
                    if (!r) { avisos.push(`${f.name}: não reconheci o relatório (esperava colunas Ativo, Abertura, Qtd Compra, Preço Compra, Preço Venda)`); continue; }
                    r.avisos.forEach(a => avisos.push(`${f.name}: ${a}`));
                    const dentro = r.trades.filter(t => t.data >= desde), fora = r.trades.length - dentro.length;
                    if (fora) avisos.push(`${f.name}: ${fora} operação(ões) de antes de ${ctx.dBR(desde)} ficaram de fora`);
                    dentro.forEach(t => L.push(Object.assign(t, { arq: f.name, csv: true })));
                    // conta de simulador da mesa (Titular "EURO Simulador…") → escolhe a conta da mesa, que não entra no IR
                    if (/euro|simulador|mesa/i.test(r.titular || '') && ic) { const op = [...ic.options].find(o => /mesa|euro/i.test(o.value + ' ' + o.textContent));
                        if (op && ic.value !== op.value) { ic.value = op.value; ctx.PREFS.contaImport = op.value; ctx.salvarPrefs(); }
                        if (op) confs.push(`${ctx.esc(f.name)}: relatório da conta "${ctx.esc(r.titular)}" → lançado na conta <b>${ctx.esc(op.textContent.trim())}</b>`); }
                    const bru = dentro.reduce((x, t) => x + (t.saida - t.entrada) * (t.direcao === 'venda' ? -1 : 1) * t.multiplicador * t.contratos, 0), cus = dentro.reduce((x, t) => x + t.custos, 0);
                    confs.push(`${ctx.esc(f.name)}: ${dentro.length} operação(ões) com horário · bruto ${ctx.brl(bru)} · custos estimados pela plataforma ${ctx.brl(cus)}`);
                } catch (e) { avisos.push(`${f.name}: ${e.message || e}`); }
            }
            for (const f of sel) {   // .zip: abre no aparelho e lê cada PDF de dentro
                if (!/\.zip$/i.test(f.name) && f.type !== 'application/zip' && f.type !== 'application/x-zip-compressed') { fs.push(f); continue; }
                try { const pdfs = window.LXImport.abrirZip ? await window.LXImport.abrirZip(f) : [];
                    if (!pdfs.length) avisos.push(`${f.name}: nenhum PDF dentro do .zip`); else { confs.push(`${ctx.esc(f.name)}: ${pdfs.length} PDF(s) dentro do .zip`); fs.push(...pdfs); } }
                catch (e) { avisos.push(`${f.name}: ${e.message || e}`); }
            }
            for (const f of fs) {
                try { const notas = window.LXImport.lerNotasCorretagem ? await window.LXImport.lerNotasCorretagem(f) : [await window.LXImport.lerNotaCorretagem(f)].filter(Boolean);
                    if (!notas.length) { avisos.push(`${f.name}: não reconheci uma nota de futuros`); continue; }
                    for (const r of notas) {
                        const ass = r.data + '|' + (r.numero || '') + '|' + r.trades.map(t => [t.ativo, t.direcao, t.contratos, t.entrada, t.saida].join(':')).join(',');
                        if (vistas.has(ass)) { avisos.push(`${f.name}: mesma nota de ${ctx.dBR(r.data)} já está em ${vistas.get(ass)}; não conta duas vezes`); continue; }
                        vistas.set(ass, f.name);
                        if (r.data < desde) { antes.push(r.data); continue; }   // só importa a partir da data escolhida
                        notasLidas.push(r); r.trades.forEach(t => L.push(Object.assign(t, { arq: f.name }))); r.sobras.forEach(x => avisos.push(`${f.name}: ${x} sem par no mesmo dia (posição que ficou aberta; não entra)`));
                    confs.push(`${ctx.esc(f.name)} (pregão ${ctx.dBR(r.data)}): ${r.trades.length} operação(ões), resultado bruto ${ctx.brl(r.bruto)}${r.ajusteDT != null ? (Math.abs(Math.abs(r.ajusteDT) - Math.abs(r.bruto)) < 0.05 ? ` <b class="pos">= ajuste de day trade da nota ✓</b>` : ` <b class="neg">≠ ajuste de day trade da nota (${ctx.brl(r.ajusteDT)}): confira</b>`) : ''} · custos ${ctx.brl(r.totalCustos)}${r.irrf ? ` · IRRF ${ctx.brl(r.irrf)}` : ''}`); } }
                catch (e) { if (e && e.senha) protegidas.push(f); else avisos.push(`${f.name}: ${e.message || e}`); }
            }
            if (antes.length) avisos.push(`${antes.length} nota(s) de antes de ${ctx.dBR(desde)} ficaram de fora (pregões de ${ctx.dBR(antes.sort()[0])} a ${ctx.dBR(antes[antes.length - 1])}). Para incluir, mude a data em "A partir de".`);
            if (protegidas.length && !L.length && !notasLidas.length) { pedirSenha(protegidas, entrada); return; }
            if (protegidas.length) avisos.push(`${protegidas.length} nota(s) com senha ficaram de fora: escolha só elas de novo para digitar a senha`);
            // já lançada? mesmo dia, contrato, contratos, entrada e saída
            const igual = (a, b) => a.data === b.data && String(a.ativo).toUpperCase() === String(b.ativo).toUpperCase() && +a.contratos === +b.contratos && +a.entrada === +b.entrada && +a.saida === +b.saida;
            L.forEach(t => { t.rep = T.some(x => igual(x, t)); t.c = calc(t); });
            [...new Set(L.map(t => t.data))].forEach(d => { if (T.some(x => x.data === d && /^Resumo do dia pelo extrato/.test(x.nota || ''))) avisos.push(`O Diário já tem o resumo do extrato em ${ctx.dBR(d)}. Se estas operações são da mesma conta, apague o resumo depois de lançar para não contar duas vezes.`); });
            const esc = ctx.esc;
            // fechamento por mês: soma das notas e o IR do day trade com o mês já completo (Diário sem os dias das notas + operações das notas)
            const porMes = {}; notasLidas.forEach(r => { (porMes[r.data.slice(0, 7)] = porMes[r.data.slice(0, 7)] || []).push(r); });
            const NOMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
            const fech = Object.entries(porMes).sort().map(([mes, R]) => {
                const dias = new Set(R.map(r => r.data)), liq = R.reduce((x, r) => x + r.bruto - r.totalCustos, 0), irrfN = R.reduce((x, r) => x + (r.irrf || 0), 0);
                const TI = T.filter(t => t.ir !== false), irImp = contaIR(ctx, (ic && ic.value) || contaPadrao(ctx));
                const base = TI.filter(t => t.data.startsWith(mes) && !dias.has(t.data)).concat(L.filter(t => t.data.startsWith(mes)).map(t => t.c));
                const M = window.LXCalc && window.LXCalc.irDayTrade ? irImp && window.LXCalc.irDayTrade(TI.filter(t => t.data < mes + '-01').concat(base)).find(m => m.mes === mes) : null;
                const outros = T.filter(t => t.data.startsWith(mes) && !dias.has(t.data)).length;
                return `<div class="pc-k"><b>Fechamento de ${NOMES[+mes.slice(5) - 1]}/${mes.slice(0, 4)}</b><div class="small">${R.length} nota(s) · ${dias.size} pregão(ões)${outros ? ` · + ${outros} operação(ões) já no Diário em outros dias` : ''}</div>
                    <div class="small">Líquido das notas: <b class="pv ${ctx.cls(liq)}">${ctx.brl(liq)}</b> · IRRF nas notas: <span class="pv">${ctx.brl(irrfN)}</span></div>
                    ${M ? `<div class="small">IR do day trade do mês: <b class="pv ${M.darf ? 'gold' : ''}">${M.darf ? ctx.brl(M.darf) : 'nada a pagar'}</b>${M.darf ? ` · DARF 6015 vence ${ctx.dBR(M.vencimento)}` : M.acumuladoProximo ? ` (${ctx.brl(M.acumuladoProximo)} vai para o mês seguinte)` : (irImp ? '' : '<div class="small muted">Conta sem IR (mesa/simulador): não entra no DARF.</div>')}${M.prejuizo ? ` · prejuízo a compensar ${ctx.brl(M.prejuizo)}` : ''}</div>` : ''}</div>`;
            });
            box.innerHTML = (fech.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;margin-top:10px">${fech.join('')}</div>` : '') + (confs.length ? `<div class="small" style="margin-top:10px">${confs.join('<br>')}</div>` : '') + (avisos.length ? `<div class="note" style="margin-top:10px">${avisos.map(esc).join('<br>')}</div>` : '') + (L.length ? `
                <div style="overflow-x:auto;margin-top:10px"><table><thead><tr><th><input type="checkbox" id="tn-todos" checked></th><th>Data</th><th>Contrato</th><th class="r">Qtd.</th><th class="r">Compra</th><th class="r">Venda</th><th class="r">Custos</th><th class="r">Resultado líq.</th></tr></thead><tbody>
                ${L.map((t, i) => `<tr><td><input type="checkbox" data-tn="${i}" ${t.rep ? '' : 'checked'}></td><td class="num small">${ctx.dBR(t.data)}${t.hora_entrada ? `<div class="muted">${t.hora_entrada.slice(0, 5)}</div>` : ''}</td><td class="mono"><b>${esc(t.ativo)}</b>${t.rep ? '<div class="small gold">já lançada</div>' : ''}</td><td class="r num">${t.contratos}</td><td class="r num">${ctx.num(t.direcao === 'venda' ? t.saida : t.entrada, 2)}</td><td class="r num">${ctx.num(t.direcao === 'venda' ? t.entrada : t.saida, 2)}${t.direcao === 'venda' ? '<div class="small muted">vendeu antes</div>' : ''}</td><td class="r num pv">${ctx.brl(t.custos)}</td><td class="r num pv ${ctx.cls(t.c.liq)}">${ctx.brl(t.c.liq)}</td></tr>`).join('')}
                </tbody></table></div><p class="small muted" style="margin:6px 0 0">${L.every(t => t.csv) ? 'Do relatório da plataforma: cada linha é uma operação completa, com o horário real de entrada e saída. Os custos são os estimados pela plataforma; a nota da corretora traz os exatos. Diferenças de poucos reais em relação ao total da plataforma vêm do preço médio arredondado no relatório.' : `A nota não informa a ordem das execuções: compras e vendas do mesmo contrato são casadas na ordem e lançadas como compra → venda (o resultado em reais é o mesmo). Horário, stop e estratégia você completa depois, se quiser.`}</p>
                <div style="display:flex;gap:10px;align-items:center;margin-top:8px"><button class="btn btn-gold" id="tn-ok" type="button">Lançar no Diário</button><span id="tn-msg" class="small muted"></span></div>` : '');
            if (!L.length) return;
            $('tn-todos').onchange = e => box.querySelectorAll('[data-tn]').forEach(c => { c.checked = e.target.checked; });
            $('tn-ok').onclick = async () => {
                const sel = [...box.querySelectorAll('[data-tn]:checked')].map(c => L[+c.dataset.tn]); if (!sel.length) return;
                $('tn-ok').disabled = true;
                const cta = (ic && ic.value !== '__nova' ? ic.value : '') || contaPadrao(ctx);
                const regs = sel.map(t => ({ data: t.data, ativo: t.ativo, multiplicador: t.multiplicador, direcao: t.direcao, contratos: t.contratos, entrada: t.entrada, saida: t.saida, custos: t.custos, conta: cta, ir: contaIR(ctx, cta), hora_entrada: t.hora_entrada || null, hora_saida: t.hora_saida || null, nota: t.csv ? `importado do relatório da plataforma (${t.arq}); custos estimados pela plataforma` : `importado da nota de corretagem (${t.arq})` }));
                const { error } = await ctx.sb.from('pro_trades').insert(regs);
                if (error) { $('tn-msg').textContent = 'Erro: ' + error.message; $('tn-ok').disabled = false; return; }
                await trades(ctx, true); ctx.cache.diarioMes = regs[regs.length - 1].data.slice(0, 7); await ctx.render();
                setTimeout(() => { const el = $('td-msg'); if (el) el.innerHTML = `<div class="note">${regs.length} operação(ões) importada(s) da nota de corretagem.</div>`; }, 50);
            };
        }
        let tentou = false;
        function pedirSenha(protegidas, sel) {
            box.innerHTML = `<div class="note" style="margin-top:10px"><b>${protegidas.length} nota(s) protegida(s) por senha.</b>${tentou ? ' <span class="neg">A senha digitada não abriu a nota; confira.</span>' : ''}
                <div class="small muted" style="margin:4px 0 8px">Muitas corretoras usam os primeiros dígitos do CPF. A senha fica só nesta aba (some ao fechar) e não é gravada nem enviada.</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap"><input id="tn-senha" type="password" autocomplete="off" inputmode="numeric" placeholder="senha da nota" style="max-width:200px"><button class="btn btn-gold" id="tn-senha-ok" type="button">Abrir notas</button></div></div>`;
            const ir = () => { tentou = true; window.LXImport.definirSenhaPdf($('tn-senha').value); processar(sel); };
            $('tn-senha-ok').onclick = ir; $('tn-senha').onkeydown = e => { if (e.key === 'Enter') ir(); }; $('tn-senha').focus();
        }
    }
    /* ---------- notas direto do Gmail: login do Google na própria página (só leitura), tudo lido no aparelho ---------- */
    let gisCarregado = null, tokenGmail = null;
    function carregarGis() {
        if (window.google && window.google.accounts && window.google.accounts.oauth2) return Promise.resolve();
        return gisCarregado = gisCarregado || new Promise((ok, falha) => { const sc = document.createElement('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true; sc.onload = ok; sc.onerror = () => { gisCarregado = null; falha(new Error('não consegui carregar o login do Google')); }; document.head.appendChild(sc); });
    }
    function pedirTokenGmail(clientId) {
        if (tokenGmail && tokenGmail.expira > Date.now() + 60e3) return Promise.resolve(tokenGmail.v);
        return new Promise((ok, falha) => {
            const tc = window.google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: 'https://www.googleapis.com/auth/gmail.readonly',
                callback: r => { if (r && r.access_token) { tokenGmail = { v: r.access_token, expira: Date.now() + (Number(r.expires_in) || 3600) * 1000 }; ok(r.access_token); } else falha(new Error(r && r.error_description || 'login do Google cancelado')); },
                error_callback: e => falha(new Error(e && e.type === 'popup_closed' ? 'janela do Google fechada antes de terminar' : 'login do Google não concluído')) });
            tc.requestAccessToken({ prompt: '' });
        });
    }
    const b64url = t => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
    async function buscarGmail(ctx, box, processar) {
        const cid = (window.LX_PRO_CONFIG || {}).googleClientId;
        if (!cid) { box.innerHTML = `<div class="note" style="margin-top:10px"><b>Falta ligar o Gmail.</b> <span class="small">É uma configuração de uma vez no Google (cerca de 5 minutos). Me peça no chat "como ligo o Gmail das notas" que eu te guio passo a passo.</span></div>`; return; }
        const P = ctx.PREFS, filtro = P.gmailNotas || {}, dias = filtro.dias || 40;
        box.innerHTML = `<div class="panel" style="margin-top:10px;padding:10px"><div class="small" style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
            <label>Remetente da corretora (opcional)<input id="gm-de" type="text" value="${ctx.esc(filtro.de || '')}" placeholder="ex.: santander.com.br" style="display:block;min-width:200px"></label>
            <label>Últimos<select id="gm-dias" style="display:block">${[10, 40, 90].map(d => `<option value="${d}" ${d === dias ? 'selected' : ''}>${d} dias</option>`).join('')}</select></label>
            <button class="btn btn-gold" id="gm-ir" type="button">Buscar notas</button></div>
            <p class="small muted" style="margin:6px 0 0">O Google pede permissão só de leitura. O PRO procura e-mails com PDF de nota de corretagem e lê tudo neste aparelho: nada do seu e-mail vai para o servidor do Lectnex.</p></div>`;
        $id('gm-ir').onclick = async () => {
            const de = $id('gm-de').value.trim(), d = +$id('gm-dias').value;
            P.gmailNotas = { de, dias: d }; ctx.salvarPrefs(true);
            box.innerHTML = '<p class="small muted">Abrindo o login do Google…</p>';
            try {
                await carregarGis(); const tk = await pedirTokenGmail(cid);
                const api = (u) => fetch('https://gmail.googleapis.com/gmail/v1/users/me/' + u, { headers: { Authorization: 'Bearer ' + tk } }).then(async r => { if (!r.ok) throw new Error(`Gmail respondeu ${r.status}`); return r.json(); });
                const q = `has:attachment filename:pdf newer_than:${d}d ${de ? `from:${de}` : '(nota OR corretagem OR negociação OR "nota de negociacao")'}`;
                box.innerHTML = '<p class="small muted">Procurando notas no Gmail…</p>';
                const lista = (await api('messages?maxResults=60&q=' + encodeURIComponent(q))).messages || [];
                if (!lista.length) { box.innerHTML = `<div class="note" style="margin-top:10px">Nenhum e-mail com PDF de nota nos últimos ${d} dias${de ? ` de ${ctx.esc(de)}` : ''}. Tente sem o remetente ou com mais dias.</div>`; return; }
                const arqs = [];
                for (const m of lista) {
                    const msg = await api('messages/' + m.id + '?format=full');
                    const quando = new Date(Number(msg.internalDate)).toLocaleDateString('sv-SE');
                    const partes = []; (function anda(p) { if (!p) return; if (p.filename && /\.(pdf|zip)$/i.test(p.filename) && p.body && p.body.attachmentId) partes.push(p); (p.parts || []).forEach(anda); })(msg.payload);
                    for (const p of partes) {
                        box.innerHTML = `<p class="small muted">Baixando anexos… ${arqs.length + 1}</p>`;
                        const a = await api(`messages/${m.id}/attachments/${p.body.attachmentId}`);
                        arqs.push(new File([b64url(a.data)], `${quando} ${p.filename}`, { type: /zip$/i.test(p.filename) ? 'application/zip' : 'application/pdf' }));
                    }
                }
                if (!arqs.length) { box.innerHTML = '<div class="note" style="margin-top:10px">Os e-mails encontrados não têm PDF anexado.</div>'; return; }
                processar(arqs);
            } catch (e) { box.innerHTML = `<div class="alert" style="margin-top:10px">${ctx.esc(e.message || e)}</div>`; }
        };
        function $id(i) { return document.getElementById(i); }
    }
    window.LXPRO_TRADER = { trades, tradesIR, metricas, risco, calc, ATIVOS, contas, contaDe, contaIR, visiveis, barraContas, ligarContas };
})();

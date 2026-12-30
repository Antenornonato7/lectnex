/* Lectnex PRO · IR do mês (renda variável, operações comuns). O cálculo fica em calc.js (irMensal), a partir das suas movimentações.
   Educacional e de apoio: confira sempre com um contador ou com o programa da Receita antes de pagar. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const nomeMes = k => `${MES[+k.slice(5) - 1]}/${k.slice(0, 4)}`;

    /* DARF pronto: os campos do Sicalc (código, período de apuração, vencimento, valor) com botão de copiar, somando swing trade e day trade */
    const SICALC = 'https://sicalc.receita.fazenda.gov.br/sicalc/principal';
    // regra do limite de R$ 20 mil escolhida em Configurações (ou no próprio aviso): a tela diz qual vale
    const escolhaDT = ctx => { const e = ctx.PREFS.irDtLimite; return e === 'sim' || e === 'nao' ? `<p class="small muted" id="ir-escolha-dt" style="margin:12px 0 0">Limite de R$ 20.000: as vendas de day trade de ações <b>${e === 'sim' ? 'contam' : 'não contam'}</b> (sua escolha). Para mudar: <a href="#/config">Configurações</a>.</p>` : ''; };
    // venda maior que a posição: o Patrimônio não aplica a venda e avisa; aqui entra só a parte que tinha compra, e a tela tem de dizer isso
    function descobertas(ctx, L, nomeAt) {
        const D = L.flatMap(m => m.ops.filter(o => o.descoberto)); if (!D.length) return '';
        return `<div class="alert" id="ir-descoberto" style="margin-top:12px"><b>Venda maior que a posição:</b> ${D.slice(0, 6).map(o => `${nomeAt(o.ativo_id)} em ${ctx.dBR(o.data)}`).join(', ')}${D.length > 6 ? ` e mais ${D.length - 6}` : ''}. Falta lançar uma compra ou o saldo inicial. Enquanto isso, o resultado aqui considera só a parte que tinha compra e o valor inteiro da venda conta no limite de R$ 20.000; o Patrimônio não aplica essa venda. Corrija em <a href="#/movimentacoes">Movimentações</a>.</div>`;
    }
    // celular: cada linha das tabelas mensais vira um cartão (CSS .t-cartoes); o rótulo de cada valor vem do cabeçalho da coluna
    function rotular() {
        document.querySelectorAll('#main table.t-cartoes').forEach(t => { const H = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
            t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (H[i] && !td.dataset.l) td.dataset.l = H[i]; })); });
    }
    function darfPronto(ctx, T) {
        const box = ctx.$('ir-darf'); if (!box) return;
        const { DB, brl, dBR, esc } = ctx, hoje = ctx.hoje(), at = id => DB.ativos.find(a => a.id === id) || {};
        const meses = {}; window.LXCalc.apuracaoIR(DB.movs, DB.ativos, T, window.LXCalc.opcIR(ctx.PREFS)).darf.forEach(m => { if (m.darf > 0) meses[m.mes] = { sw: m.sw, dt: m.dt, ant: m.acumAnterior, venc: m.vencimento }; });
        const pago = ctx.PREFS.darfPago || {}, fechado = k => k < hoje.slice(0, 7) && !pago[k], abertos = Object.entries(meses).filter(([k, v]) => fechado(k) && v.venc >= hoje).sort((a, b) => a[0].localeCompare(b[0]));
        const vencidos = Object.entries(meses).filter(([k, v]) => fechado(k) && v.venc < hoje).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 3);
        if (!abertos.length && !vencidos.length) { box.innerHTML = ''; const kp0 = ctx.$('ir-k-prox'); if (kp0) { kp0.querySelector('.val').textContent = 'nada a pagar'; kp0.querySelector('.sub').textContent = 'nenhum DARF em aberto'; } return; }
        const fimMes = k => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
        const cp = (rot, v, mostra) => `<div class="dp-c"><div class="muted small">${rot}</div><div class="dp-v"><b class="num pv">${esc(mostra || v)}</b><button type="button" class="btn btn-ghost dp-cp" data-cp="${esc(v)}" aria-label="Copiar ${esc(rot)}">Copiar</button></div></div>`;
        const card = ([k, v], venc) => { const tot = Math.round((v.sw + v.dt + (v.ant || 0)) * 100) / 100, val = tot.toFixed(2).replace('.', ',');
            return `<div class="panel dp" style="${venc ? 'border-color:rgba(229,72,77,.5)' : 'border-color:rgba(212,179,106,.5)'}">
                <h2>DARF pronto · ${nomeMes(k)} ${venc ? '<span class="pill" style="background:rgba(229,72,77,.15);color:var(--neg)">VENCIDO</span>' : ''}</h2>
                <div class="dp-g">${cp('Código da receita', '6015')}${cp('Período de apuração', dBR(fimMes(k)))}${cp('Vencimento', dBR(v.venc))}${cp('Valor principal (R$)', val, brl(tot))}</div>
                ${(v.sw && v.dt) || v.ant ? `<p class="small muted" style="margin:8px 0 0">${[v.sw ? `swing trade ${brl(v.sw)}` : '', v.dt ? `day trade ${brl(v.dt)}` : '', v.ant ? `${brl(v.ant)} acumulado de meses abaixo de R$ 10` : ''].filter(Boolean).join(' + ')}: tudo no mesmo DARF 6015.</p>` : ''}
                <p style="margin:8px 0 0"><button type="button" class="btn btn-ghost dp-cp" data-pago="${k}">Já paguei este DARF</button></p>
                ${venc ? '<p class="small" style="margin:8px 0 0">Pago depois do vencimento: o Sicalc calcula multa (0,33% ao dia, até 20%) e juros Selic sozinho; use a data em que vai pagar.</p>' : ''}
            </div>`; };
        // o KPI do topo mostra o MESMO valor do DARF pronto (swing + day trade), nunca só uma parte
        const kp = ctx.$('ir-k-prox'), tot = v => Math.round((v.sw + v.dt + (v.ant || 0)) * 100) / 100;
        if (kp) { const a = abertos[0], vv = vencidos.length ? vencidos.reduce((s, [, v]) => s + tot(v), 0) : 0;
            kp.querySelector('.val').innerHTML = a ? brl(tot(a[1])) : (vencidos.length ? `<span class="neg">${brl(vv)}</span>` : 'nada a pagar');
            kp.querySelector('.sub').innerHTML = (a ? `${nomeMes(a[0])} · vence ${dBR(a[1].venc)} · ${[a[1].sw ? 'swing ' + brl(a[1].sw) : '', a[1].dt ? 'day trade ' + brl(a[1].dt) : ''].filter(Boolean).join(' + ')}` : (vencidos.length ? 'vencido · pague com multa e juros no Sicalc' : 'nenhum imposto em aberto'))
                + (a && vencidos.length ? `<div class="neg" style="margin-top:3px">+ ${vencidos.length} vencido(s): ${brl(vv)}</div>` : ''); }
        box.innerHTML = `${vencidos.map(e => card(e, true)).join('')}${abertos.map(e => card(e, false)).join('')}
            <p class="small" style="margin:8px 0 0"><a class="btn btn-ghost" href="${SICALC}" target="_blank" rel="noopener">Abrir o Sicalc da Receita ↗</a>
            <span class="muted">No Sicalc: Preenchimento rápido → código 6015 → período de apuração → valor. Confira os números antes de pagar.</span></p>`;
        box.querySelectorAll('[data-pago]').forEach(b => b.onclick = () => { ctx.PREFS.darfPago = Object.assign({}, ctx.PREFS.darfPago || {}, { [b.dataset.pago]: hoje }); ctx.salvarPrefs(); darfPronto(ctx, T); });
        box.querySelectorAll('.dp-cp[data-cp]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.cp); b.textContent = 'Copiado ✓'; } catch (_) { b.textContent = b.dataset.cp; } setTimeout(() => { b.textContent = 'Copiar'; }, 1600); });
    }
    MODS.push({
        id: 'ir',
        html(ctx) {
            const { DB, esc, brl, dBR, cls } = ctx;
            if (!window.LXCalc || !window.LXCalc.irMensal) return '<div class="alert">Cálculo indisponível.</div>';
            const at = id => DB.ativos.find(a => a.id === id) || {};
            const A = window.LXCalc.apuracaoIR(DB.movs, DB.ativos, [], window.LXCalc.opcIR(ctx.PREFS)), R = { meses: A.swing, dayTradeAtivos: A.dayTradeAtivos };
            const L = R.meses.slice().reverse(), hoje = ctx.hoje();
            const prox = R.meses.filter(m => m.darf > 0 && m.vencimento >= hoje).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
            const ult = R.meses[R.meses.length - 1];
            const k = (t, v, s, id) => `<div class="panel kpi"${id ? ` id="${id}"` : ''}><div><div class="lbl">${t}</div><div class="val pv">${v}</div><div class="sub">${s || ''}</div></div></div>`;
            const nomeAt = id => esc(at(id).codigo || '?');
            const cab = `<div class="page-h"><h1>Carteira<span class="dot">·</span><em>IR do mês</em></h1></div>`;
            const dt = '<div id="ir-dt" style="margin-top:14px"></div>';
            if (!L.length) return cab + '<div id="ir-darf" style="margin-bottom:14px"></div>' + `<div class="panel"><h2>Swing trade (ações, ETFs, BDRs e FIIs)</h2><p class="muted">Aparece quando houver vendas de ações, ETFs, BDRs ou FIIs nas suas movimentações (lance à mão ou importe o extrato de Negociação da B3).</p></div>` + escolhaDT(ctx) + dt;
            return cab + `
            <div class="grid kpis">${k('Próximo DARF · código 6015', prox ? brl(prox.darf) : 'nada a pagar', prox ? `${nomeMes(prox.mes)} · vence ${dBR(prox.vencimento)}` : 'nenhum imposto em aberto', 'ir-k-prox')}
                ${k('Prejuízo a compensar · ações/ETFs/BDRs', brl(ult.prejComum), 'abate lucros futuros')}${k('Prejuízo a compensar · FIIs', brl(ult.prejFii), 'só compensa com FIIs')}
                ${k('Vendas de ações no mês atual', brl((R.meses.find(m => m.mes === hoje.slice(0, 7)) || { vendasAcoes: 0 }).vendasAcoes), 'isento até R$ 20.000 em vendas')}</div>
            <div id="ir-darf" style="margin-top:14px"></div>
            ${R.dayTradeAtivos.length ? `<div class="note" style="margin-top:12px">Compra e venda do mesmo ativo, no mesmo dia e na mesma corretora (day trade, 20%): ${R.dayTradeAtivos.map(nomeAt).join(', ')}. Só a quantidade casada sai deste cálculo; o resultado entra no day trade abaixo e no DARF.</div>` : ''}
            ${L.filter(m => m.limiteDT).slice(0, 3).map(m => `<div class="note" style="margin-top:12px"><b>${nomeMes(m.mes)}: confira a isenção.</b> As vendas comuns de ações somaram ${brl(m.vendasAcoes)} (dentro do limite), mas com as vendas de day trade o total foi ${brl(m.vendasAcoes + m.vendasDtAcoes)}. A Receita não diz de forma expressa se a venda de day trade conta no limite de R$ 20.000. Este cálculo não conta; se contar, o lucro de ${brl(m.lucroAcoes)} deixa de ser isento e o imposto seria de cerca de <b>${brl(m.impSeContarDT)}</b>. Confirme com seu contador e marque a regra: <span class="seg" style="margin:6px 0 0" role="group" aria-label="Vendas de day trade no limite de R$ 20.000"><button type="button" data-irdt="nao">Não contam</button><button type="button" data-irdt="sim">Contam</button></span></div>`).join('')}
            ${escolhaDT(ctx)}${descobertas(ctx, L, nomeAt)}
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Mês a mês</h2><table class="t-cartoes"><thead><tr><th>Mês</th><th class="r">Vendas de ações</th><th class="r">Resultado ações</th><th class="r">ETFs/BDRs</th><th class="r">FIIs</th><th class="r">Compensado</th><th class="r">IRRF (0,005%)</th><th class="r">DARF</th><th>Vencimento</th></tr></thead><tbody>
            ${L.map(m => `<tr><td><b>${nomeMes(m.mes)}</b>${m.isento && m.lucroAcoes > 0 ? '<div class="small pos">lucro de ações isento</div>' : ''}${m.limiteDT || m.dtTirouIsencao ? `<div class="small gold">${m.dtTirouIsencao ? 'sem isenção: ' : ''}com o day trade, as vendas somam ${brl(m.vendasAcoes + m.vendasDtAcoes)}</div>` : ''}</td>
                <td class="r num pv">${brl(m.vendasAcoes)}${m.vendasAcoes > 20000 ? '<div class="small gold">acima de R$ 20 mil</div>' : ''}</td>
                <td class="r num pv ${cls(m.lucroAcoes)}">${brl(m.lucroAcoes)}</td><td class="r num pv ${cls(m.lucroEtf)}">${brl(m.lucroEtf)}</td><td class="r num pv ${cls(m.lucroFii)}">${brl(m.lucroFii)}</td>
                <td class="r num pv">${m.compensado ? brl(m.compensado) : '—'}</td><td class="r num pv">${brl(m.irrf)}</td>
                <td class="r num pv"><b>${m.darf ? brl(m.darf) : '—'}</b>${!m.darf && m.acumuladoProximo ? `<div class="small muted">${brl(m.acumuladoProximo)} sozinho fica abaixo de R$ 10: soma com o day trade no DARF único do mês (veja "DARF pronto")</div>` : ''}</td>
                <td class="num small">${m.darf ? dBR(m.vencimento) : '—'}</td></tr>`).join('')}
            </tbody></table></div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Vendas consideradas</h2><table><thead><tr><th>Data</th><th>Ativo</th><th class="r">Qtd.</th><th class="r">Preço médio</th><th class="r">Valor da venda</th><th class="r">Resultado</th></tr></thead><tbody>
            ${L.flatMap(m => m.ops.slice().reverse()).slice(0, 120).map(o => `<tr><td class="num small">${dBR(o.data)}</td><td class="mono"><b>${nomeAt(o.ativo_id)}</b>${o.descoberto ? '<div class="small gold">maior que a posição</div>' : ''}</td><td class="r num pv">${ctx.num(o.quantidade, o.quantidade % 1 ? 2 : 0)}</td><td class="r num pv">${ctx.num(o.pm, 2)}</td><td class="r num pv">${brl(o.venda)}</td><td class="r num pv ${cls(o.resultado)}">${brl(o.resultado)}</td></tr>`).join('')}
            </tbody></table>
            <p class="small muted" style="margin:10px 0 0">Regras de 2026 para operações comuns (swing trade): ações com lucro isento no mês em que as vendas de ações somam até R$ 20.000 (acima, 15% sobre o lucro); ETFs de ações e BDRs, 15% sem isenção; FIIs, 20% sem isenção. Prejuízo compensa lucro dos meses seguintes (ações, ETFs e BDRs juntos; FIIs à parte). Abate o IRRF de 0,005% sobre as vendas. DARF com código 6015, pago até o último dia útil do mês seguinte; abaixo de R$ 10 soma no mês seguinte. Preço médio somando todas as corretoras, com as taxas. Fica de fora: day trade, ETFs de renda fixa, ativos dos EUA (apuração anual) e renda fixa (IR retido na fonte). Ferramenta de apoio: confira com seu contador antes de pagar.</p></div>` + dt;
        },
        // day trade: operações do Diário de trades (WIN, WDO…), resultado líquido de custos
        async ligar(ctx) { rotular(); try { await this.ligarDayTrade(ctx); } finally { rotular(); } },
        async ligarDayTrade(ctx) {
            const box = ctx.$('ir-dt'); if (!box) return;
            let T = []; if (window.LXPRO_TRADER && window.LXCalc.irDayTrade) { try { T = await (window.LXPRO_TRADER.tradesIR || window.LXPRO_TRADER.trades)(ctx); } catch (_) { box.innerHTML = '<div class="alert">Não foi possível ler o Diário de trades.</div>'; } }
            if (!ctx.$('ir-dt')) return;
            try { darfPronto(ctx, T); } catch (_) { }
            if (!window.LXCalc.irDayTrade || box.innerHTML) return;
            const { brl, dBR, cls } = ctx, M = window.LXCalc.apuracaoIR(ctx.DB.movs, ctx.DB.ativos, T, window.LXCalc.opcIR(ctx.PREFS)).dayTrade.slice().reverse(), hoje = ctx.hoje();
            if (!M.length) { box.innerHTML = '<div class="panel"><h2>Day trade (Diário de trades)</h2><p class="muted">Aparece quando houver operações no Diário de trades.</p></div>'; return; }
            const prox = M.filter(m => m.darf > 0 && m.vencimento >= hoje).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
            box.innerHTML = `<div class="panel" style="overflow-x:auto"><h2>Day trade <span class="src">DIÁRIO DE TRADES · 20%</span></h2>
                <p class="small" style="margin:0 0 8px">${prox ? `Próximo DARF do day trade: <b class="gold pv">${brl(prox.darf)}</b> · ${nomeMes(prox.mes)} · vence ${dBR(prox.vencimento)} (código 6015, o mesmo do swing trade: some os dois no mesmo DARF)` : 'Nenhum imposto de day trade em aberto.'}${M[0].prejuizo ? ` · Prejuízo a compensar: <b class="pv">${brl(M[0].prejuizo)}</b>` : ''}</p>
                <table class="t-cartoes"><thead><tr><th>Mês</th><th class="r">Resultado líquido</th><th class="r">Dias</th><th class="r">Compensado</th><th class="r">IRRF 1%</th><th class="r">Imposto 20%</th><th class="r">DARF</th><th>Vencimento</th></tr></thead><tbody>
                ${M.map(m => `<tr><td><b>${nomeMes(m.mes)}</b></td><td class="r num pv ${cls(m.resultado)}">${brl(m.resultado)}</td><td class="r num">${m.dias}</td><td class="r num pv">${m.compensado ? brl(m.compensado) : '—'}</td><td class="r num pv">${brl(m.irrf)}</td><td class="r num pv">${brl(m.imposto)}</td>
                    <td class="r num pv"><b>${m.darf ? brl(m.darf) : '—'}</b>${!m.darf && m.acumuladoProximo ? `<div class="small muted">${brl(m.acumuladoProximo)} sozinho fica abaixo de R$ 10: soma com o swing no DARF único do mês (veja "DARF pronto")</div>` : ''}${m.creditoIrrf ? `<div class="small muted">crédito de IRRF: ${brl(m.creditoIrrf)}</div>` : ''}</td><td class="num small">${m.darf ? dBR(m.vencimento) : '—'}</td></tr>`).join('')}
                </tbody></table>
                <p class="small muted" style="margin:10px 0 0">Day trade: 20% sobre o resultado líquido do mês (com as corretagens e emolumentos lançados em "custos" no Diário); prejuízo de day trade só compensa day trade; o IRRF de 1% sobre o resultado positivo de cada dia (retido pela corretora) abate do imposto, e o que sobrar vira crédito. Estimativa a partir do que você lançou no Diário: confira com a nota de corretagem e com seu contador.</p></div>`;
        }
    });
})();
/* Lectnex PRO · Declaração anual (IRPF): Bens e Direitos em 31/12, rendimentos e renda variável mês a mês, a partir das movimentações.
   Valores pelo CUSTO de aquisição (como a Receita pede), não pelo valor de mercado. Apoio para preencher o programa; confira sempre. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    // PTAX de venda diária (série 1 do Banco Central) desde a primeira operação em dólar; lida uma vez e a tela é redesenhada com ela
    async function carregarPtax(ctx) {
        const { DB } = ctx, usd = new Set(DB.ativos.filter(a => a.moeda === 'USD').map(a => a.id)), datas = DB.movs.filter(m => usd.has(m.ativo_id)).map(m => m.data).sort();
        if (!datas.length || ctx.cache.ptax) return;
        ctx.cache.ptax = { serie: null };   // marca "já pedi" (uma falha não fica repetindo a chamada)
        try {
            const br = iso => iso.split('-').reverse().join('/'), ini = new Date(new Date(datas[0] + 'T12:00:00Z').getTime() - 12 * 864e5).toISOString().slice(0, 10);
            const serie = {};
            // o Banco Central entrega no máximo 10 anos por consulta
            for (let de = ini; de <= ctx.hoje(); de = String(+de.slice(0, 4) + 9) + de.slice(4)) {
                const ate = String(+de.slice(0, 4) + 9) + de.slice(4) < ctx.hoje() ? String(+de.slice(0, 4) + 9) + de.slice(4) : ctx.hoje();
                const r = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.1/dados?formato=json&dataInicial=${br(de)}&dataFinal=${br(ate)}`); if (!r.ok) throw new Error('PTAX ' + r.status);
                (await r.json()).forEach(x => { const v = Number(x.valor); if (v > 0) serie[x.data.split('/').reverse().join('-')] = v; });
            }
            if (!Object.keys(serie).length) return;
            ctx.cache.ptax = { serie };
            if (location.hash.replace(/^#\/?/, '').split('?')[0] === 'ir-anual') ctx.render();
        } catch (_) { /* fica o dólar do mês, com o aviso da tela */ }
    }
    // grupo e código da ficha Bens e Direitos (tabela vigente desde a declaração de 2024)
    const COD = { acao: ['03', '01', 'Ações'], acao_us: ['03', '01', 'Ações (exterior)'], fii: ['07', '03', 'Fundo de Investimento Imobiliário (FII)'], etf: ['07', '09', 'Fundo de índice (ETF)'],
        etf_us: ['07', '09', 'Fundo de índice no exterior (ETF) — confira o código'], reit: ['07', '99', 'REIT no exterior — confira o código'], bdr: ['04', '04', 'BDR / ativo negociado em bolsa no Brasil'],
        tesouro: ['04', '02', 'Título público (Tesouro Direto)'], cdb: ['04', '02', 'Título privado sujeito a IR (CDB/RDB)'], lc: ['04', '02', 'Título privado sujeito a IR (LC)'],
        debenture: ['04', '02', 'Debênture (incentivada isenta: 04-03)'], lci_lca: ['04', '03', 'Título isento (LCI/LCA)'], cri_cra: ['04', '03', 'Título isento (CRI/CRA)'], previdencia: ['99', '06', 'VGBL (PGBL vai em Pagamentos Efetuados)'],
        cripto: ['08', '01', 'Criptoativo — 01 Bitcoin, 02 outras, 03 stablecoins'] };
    // LCI, LCA, LIG, CRI e CRA emitidos de 2027 em diante deixam de ser isentos (Lei 15.588/2026): saem do 04-03 para o código dos títulos sujeitos a IR
    const codRF = (a, t) => t === 'ir5' ? ['04', '02', `Título com IR de 5% na fonte (${a.classe === 'cri_cra' ? 'CRI/CRA' : 'LCI/LCA'}) — confira o código`]
        : t === 'misto' ? ['04', '03', 'Parte isenta (04-03) e parte com IR de 5% (04-02): separe em dois itens'] : null;
    const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
    MODS.push({
        id: 'ir-anual',
        html(ctx) {
            const { DB, esc, brl, num } = ctx, C = window.LXCalc;
            // combinado com o dono: a declaração começa pelo ano-calendário de 2027 (o histórico no PRO começou no fim de 2026)
            const INICIO = 2027, h = ctx.hoje(), padrao = Math.max(INICIO, +h.slice(5, 7) === 12 ? +h.slice(0, 4) : +h.slice(0, 4) - 1), ano = Math.max(INICIO, ctx.cache.irAno || padrao);
            const anos = [...new Set(DB.movs.map(m => +m.data.slice(0, 4)))].concat(padrao).filter(y => y >= INICIO && y <= +h.slice(0, 4) + 1).sort((a, b) => b - a).filter((v, i, a) => a.indexOf(v) === i);
            const emCurso = `${ano}-12-31` > h;
            const at = id => DB.ativos.find(a => a.id === id) || {};
            // dólar do mês de cada movimento (histórico mensal do Yahoo, se já carregado) para o custo em reais dos ativos dos EUA
            const fxH = (DB.hist && DB.hist.px && DB.hist.px['BRL=X']) || {}, fxAtual = ctx.usdbrl();
            let fxAprox = false;
            // 1º a PTAX de venda do dia (Banco Central, carregada em ligar()); sem ela, o dólar médio do mês; sem ele, o de hoje (com aviso)
            const ptax = ctx.cache.ptax && ctx.cache.ptax.serie; let fxMensal = false;
            const fxMes = d => { const v = C.cambioNaData(ptax, d); if (v) return v; const k = d.slice(0, 7); if (fxH[k]) { fxMensal = true; return fxH[k]; } fxAprox = true; return fxAtual || 0; };
            const brlMovs = ate => DB.movs.filter(m => m.data <= ate).map(m => at(m.ativo_id).moeda === 'USD' ? Object.assign({}, m, { preco: Number(m.preco || 0) * fxMes(m.data), valor: Number(m.valor || 0) * fxMes(m.data), taxas: Number(m.taxas || 0) * fxMes(m.data) }) : m);
            const temUS = DB.movs.some(m => at(m.ativo_id).moeda === 'USD');
            const P1 = C.posicoes(brlMovs(`${ano}-12-31`)), P0 = C.posicoes(brlMovs(`${ano - 1}-12-31`));
            const carteiraDe = id => { const p = P1.get(id) || P0.get(id); if (!p) return ''; const ids = Object.entries(p.porCarteira || {}).filter(([, q]) => q > 0).map(([c]) => c); return ids.map(c => (DB.carteiras.find(x => x.id === c) || {}).instituicao || (DB.carteiras.find(x => x.id === c) || {}).nome).filter(Boolean).join(', '); };
            const ids = [...new Set([...P1.keys(), ...P0.keys()])].filter(id => ((P1.get(id) || {}).qtd > 0) || ((P0.get(id) || {}).qtd > 0));
            const linhas = ids.map(id => { const a = at(id), p1 = P1.get(id) || { qtd: 0, custo: 0 }, p0 = P0.get(id) || { qtd: 0, custo: 0 }, cd = codRF(a, ctx.tribRF ? ctx.tribRF(a, `${p1.qtd > 0 ? ano : ano - 1}-12-31`) : null) || COD[a.classe] || ['99', '99', 'Outros — confira'];
                const qt = p1.qtd > 0 ? p1.qtd : p0.qtd, unid = ['acao', 'acao_us', 'bdr'].includes(a.classe) ? 'ações' : ['fii', 'etf', 'etf_us', 'reit', 'previdencia'].includes(a.classe) ? 'cotas' : 'título(s)';
                const disc = `${['cdb', 'lc', 'lci_lca', 'cri_cra', 'debenture', 'previdencia'].includes(a.classe) ? '' : num(qt, qt % 1 ? 4 : 0) + ' ' + unid + ' de '}${a.codigo}${a.nome && a.nome !== a.codigo ? ' (' + a.nome + ')' : ''}${a.rf_emissor ? ', emissor ' + a.rf_emissor : ''}${a.rf_vencimento ? ', vencimento ' + ctx.dBR(a.rf_vencimento) : ''}${carteiraDe(id) ? ', custódia em ' + carteiraDe(id) : ''}${p1.qtd > 0 && p1.qtd && ['acao', 'acao_us', 'bdr', 'fii', 'etf', 'etf_us', 'reit'].includes(a.classe) ? ', preço médio R$ ' + num(p1.custo / p1.qtd, 2) : ''}${a.moeda === 'USD' ? '. Ativo no exterior (EUA), custo convertido pelo dólar da data da compra' : ''}.`;
                return { a, cd, disc, v0: p0.qtd > 0 ? p0.custo : 0, v1: p1.qtd > 0 ? p1.custo : 0 }; })
                .sort((x, y) => (x.cd[0] + x.cd[1] + x.a.codigo).localeCompare(y.cd[0] + y.cd[1] + y.a.codigo));
            // rendimentos do ano
            const doAno = DB.movs.filter(m => m.data.startsWith(String(ano)));
            const soma = (tipos, cl) => doAno.filter(m => tipos.includes(m.tipo) && (!cl || cl.includes(at(m.ativo_id).classe))).reduce((x, m) => x + Number(m.valor || 0) * (at(m.ativo_id).moeda === 'USD' ? fxMes(m.data) : 1), 0);
            const divBR = soma(['dividendo'], ['acao', 'bdr', 'etf']), rendFii = soma(['rendimento'], ['fii']), jcp = soma(['jcp']), provUS = soma(['dividendo', 'rendimento'], ['acao_us', 'etf_us', 'reit']);
            const SW = C.apuracaoIR(DB.movs, DB.ativos, [], window.LXCalc.opcIR(ctx.PREFS)).swing.filter(m => m.mes.startsWith(String(ano)));
            const isento = SW.reduce((x, m) => x + (m.lucroIsento || 0), 0);
            const tot = k => linhas.reduce((x, l) => x + l[k], 0);
            const cab = `<div class="page-h"><h1>Carteira<span class="dot">·</span><em>Declaração anual</em></h1></div>`;
            return cab + `
            <div class="panel"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><h2 style="margin:0">IRPF ${ano + 1} · ano-calendário ${ano}</h2>
                <div class="seg">${anos.slice(0, 5).map(y => `<button type="button" data-irano="${y}" class="${y === ano ? 'on' : ''}">${y}</button>`).join('')}</div></div>
                ${emCurso ? `<div class="note" style="margin-top:8px">A declaração do PRO começa pelo ano de <b>${ano}</b> (IRPF ${ano + 1}, entregue em ${ano + 1}). O ano ainda está em curso: os números abaixo são <b>parciais</b> e se completam até 31/12/${ano}. A de 2026 faça como de costume, com os informes das instituições.</div>` : ''}
                <p class="small muted" style="margin:6px 0 0">Valores pelo <b>custo de aquisição</b> (o que a Receita pede em Bens e Direitos), somando todas as carteiras. Copie a discriminação e confira com os informes de rendimentos das instituições antes de enviar.</p></div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Bens e Direitos <span class="src">${linhas.length} ITENS</span></h2>
                <table><thead><tr><th>Grupo · código</th><th>Discriminação</th><th class="r">31/12/${ano - 1}</th><th class="r">31/12/${ano}</th><th></th></tr></thead><tbody>
                ${linhas.map((l, i) => `<tr><td class="num small"><b>${l.cd[0]} · ${l.cd[1]}</b><div class="muted" style="white-space:normal;min-width:150px">${esc(l.cd[2])}</div></td><td class="small" style="min-width:260px">${esc(l.disc)}</td><td class="r num pv">${brl(l.v0)}</td><td class="r num pv">${brl(l.v1)}</td><td><button class="btn" type="button" data-copia="${i}" style="padding:4px 8px">Copiar</button></td></tr>`).join('')}
                <tr><td></td><td class="small"><b>Total</b></td><td class="r num pv"><b>${brl(tot('v0'))}</b></td><td class="r num pv"><b>${brl(tot('v1'))}</b></td><td></td></tr></tbody></table>
                ${temUS && !fxAprox ? `<p class="small muted" id="ira-fx" style="margin:6px 0 0">Ativos dos EUA convertidos ${fxMensal ? 'pelo dólar médio do mês (a cotação do dia ainda não carregou)' : 'pela PTAX de venda do Banco Central no dia de cada operação'}.</p>` : ''}
                ${fxAprox ? '<p class="small gold" style="margin:6px 0 0">Ativos dos EUA: parte das compras foi convertida pelo dólar de hoje (o histórico mensal ainda não carregou). Abra Patrimônio uma vez e volte aqui, ou use a cotação PTAX de venda da data de cada compra.</p>' : ''}</div>
            <div class="grid g2" style="margin-top:14px;align-items:start">
                <div class="panel"><h2>Rendimentos do ano</h2><table><tbody>
                    <tr><td>Dividendos de ações (Brasil)<div class="small muted">Rendimentos isentos · lucros e dividendos</div></td><td class="r num pv">${brl(divBR)}</td></tr>
                    <tr><td>Rendimentos de FII<div class="small muted">Rendimentos isentos (confira o código na ficha)</div></td><td class="r num pv">${brl(rendFii)}</td></tr>
                    <tr><td>Lucro isento em vendas de ações (até R$ 20 mil/mês)<div class="small muted">Rendimentos isentos</div></td><td class="r num pv">${brl(isento)}</td></tr>
                    <tr><td>Juros sobre capital próprio (JCP)<div class="small muted">Tributação exclusiva/definitiva (já retido)</div></td><td class="r num pv">${brl(jcp)}</td></tr>
                    <tr><td>Dividendos e rendimentos dos EUA<div class="small muted">Aplicações no exterior (Lei 14.754/2023): apuração anual, ficha própria</div></td><td class="r num pv">${brl(provUS)}</td></tr>
                </tbody></table><p class="small muted" style="margin:8px 0 0">Valores como você lançou (proventos já líquidos de IR quando for o caso). Renda fixa e previdência: use o informe de rendimentos do banco ou da seguradora.</p></div>
                <div class="panel" style="overflow-x:auto"><h2>Renda variável · mês a mês</h2><div id="ira-rv"><p class="small muted">Calculando…</p></div></div>
            </div>`;
        },
        async ligar(ctx) {
            carregarPtax(ctx);
            document.querySelectorAll('[data-irano]').forEach(b => b.onclick = () => { ctx.cache.irAno = +b.dataset.irano; ctx.render(); });
            document.querySelectorAll('[data-copia]').forEach(b => b.onclick = async () => {
                const td = b.closest('tr').children[1]; try { await navigator.clipboard.writeText(td.innerText.trim()); b.textContent = 'Copiado'; } catch (_) { b.textContent = 'Selecione'; } setTimeout(() => { b.textContent = 'Copiar'; }, 1500);
            });
            const box = ctx.$('ira-rv'); if (!box) return;
            const { DB, brl, cls } = ctx, C = window.LXCalc, h = ctx.hoje(), ano = Math.max(2027, ctx.cache.irAno || (+h.slice(5, 7) === 12 ? +h.slice(0, 4) : +h.slice(0, 4) - 1));
            const at = id => DB.ativos.find(a => a.id === id) || {};
            let TT = []; try { if (window.LXPRO_TRADER) TT = await (window.LXPRO_TRADER.tradesIR || window.LXPRO_TRADER.trades)(ctx); } catch (_) { }
            const AP = C.apuracaoIR(DB.movs, DB.ativos, TT, window.LXCalc.opcIR(ctx.PREFS)), SW = AP.swing, DT = AP.dayTrade, DF = AP.darf;
            if (!ctx.$('ira-rv')) return;
            const linhas = MES.map((nm, i) => { const k = `${ano}-${String(i + 1).padStart(2, '0')}`, s = SW.find(m => m.mes === k) || {}, d = DT.find(m => m.mes === k) || {};
                // prejuízo de ações em mês isento continua na ficha (a declaração acumula); lucro isento vai em "Rendimentos isentos"
                const comum = (s.isento ? Math.min(0, s.lucroAcoes || 0) : (s.lucroAcoes || 0)) + (s.lucroEtf || 0), f = DF.find(m => m.mes === k) || {};
                return { nm, comum, dt: d.resultado || 0, fii: s.lucroFii || 0, irrfC: s.irrf || 0, irrfD: d.irrf || 0, irrf: (s.irrf || 0) + (d.irrf || 0), darf: f.darf || 0 }; });
            const t = k => linhas.reduce((x, l) => x + l[k], 0);
            box.innerHTML = `<table><thead><tr><th>Mês</th><th class="r">Operações comuns</th><th class="r">Day trade</th><th class="r">FII</th><th class="r">IRRF comuns</th><th class="r">IRRF day trade</th><th class="r">DARF</th></tr></thead><tbody>
                ${linhas.map(l => `<tr><td>${l.nm}</td><td class="r num pv ${cls(l.comum)}">${l.comum ? brl(l.comum) : '—'}</td><td class="r num pv ${cls(l.dt)}">${l.dt ? brl(l.dt) : '—'}</td><td class="r num pv ${cls(l.fii)}">${l.fii ? brl(l.fii) : '—'}</td><td class="r num pv">${l.irrfC ? brl(l.irrfC) : '—'}</td><td class="r num pv">${l.irrfD ? brl(l.irrfD) : '—'}</td><td class="r num pv">${l.darf ? brl(l.darf) : '—'}</td></tr>`).join('')}
                <tr><td><b>Total</b></td><td class="r num pv"><b>${brl(t('comum'))}</b></td><td class="r num pv"><b>${brl(t('dt'))}</b></td><td class="r num pv"><b>${brl(t('fii'))}</b></td><td class="r num pv"><b>${brl(t('irrfC'))}</b></td><td class="r num pv"><b>${brl(t('irrfD'))}</b></td><td class="r num pv"><b>${brl(t('darf'))}</b></td></tr></tbody></table>
                <p class="small muted" style="margin:8px 0 0">Para a ficha Renda Variável (operações comuns e day trade, mês a mês, e a de FII). Operações comuns: ações (lucro só nos meses com vendas acima de R$ 20 mil; prejuízo em qualquer mês), mais ETFs e BDRs. Day trade: Diário de trades e compra e venda no mesmo dia na mesma corretora. Cada IRRF vai na sua ficha. Os prejuízos acumulados o programa da Receita calcula sozinho a partir desses resultados.</p>`;
        }
    });
})();

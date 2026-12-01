/* Lectnex PRO · IR do mês (renda variável, operações comuns). O cálculo fica em calc.js (irMensal), a partir das suas movimentações.
   Educacional e de apoio: confira sempre com um contador ou com o programa da Receita antes de pagar. */
(function () {
    'use strict';
    const MODS = window.LXPRO_MODS = window.LXPRO_MODS || [];
    const CL = { acao: 'acao', etf: 'etf', bdr: 'bdr', fii: 'fii' };
    const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const nomeMes = k => `${MES[+k.slice(5) - 1]}/${k.slice(0, 4)}`;
    MODS.push({
        id: 'ir',
        html(ctx) {
            const { DB, esc, brl, dBR, cls } = ctx;
            if (!window.LXCalc || !window.LXCalc.irMensal) return '<div class="alert">Cálculo indisponível.</div>';
            const at = id => DB.ativos.find(a => a.id === id) || {};
            const R = window.LXCalc.irMensal(DB.movs, id => CL[at(id).classe] || null);
            const L = R.meses.slice().reverse(), hoje = ctx.hoje();
            const prox = R.meses.filter(m => m.darf > 0 && m.vencimento >= hoje).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
            const ult = R.meses[R.meses.length - 1];
            const k = (t, v, s) => `<div class="panel kpi"><div><div class="lbl">${t}</div><div class="val pv">${v}</div><div class="sub">${s || ''}</div></div></div>`;
            const nomeAt = id => esc(at(id).codigo || '?');
            const cab = `<div class="page-h"><h1>Wealth Management<span class="dot">·</span><em>IR do mês</em></h1></div>`;
            const dt = '<div id="ir-dt" style="margin-top:14px"></div>';
            if (!L.length) return cab + `<div class="panel"><h2>Swing trade (ações, ETFs, BDRs e FIIs)</h2><p class="muted">Aparece quando houver vendas de ações, ETFs, BDRs ou FIIs nas suas movimentações (lance à mão ou importe o extrato de Negociação da B3).</p></div>` + dt;
            return cab + `
            <div class="grid kpis">${k('Próximo DARF', prox ? brl(prox.darf) : 'nada a pagar', prox ? `${nomeMes(prox.mes)} · vence ${dBR(prox.vencimento)} · código 6015` : 'nenhum imposto em aberto')}
                ${k('Prejuízo a compensar · ações/ETFs/BDRs', brl(ult.prejComum), 'abate lucros futuros')}${k('Prejuízo a compensar · FIIs', brl(ult.prejFii), 'só compensa com FIIs')}
                ${k('Vendas de ações no mês atual', brl((R.meses.find(m => m.mes === hoje.slice(0, 7)) || { vendasAcoes: 0 }).vendasAcoes), 'isento até R$ 20.000 em vendas')}</div>
            ${R.dayTradeAtivos.length ? `<div class="note" style="margin-top:12px">Compra e venda do mesmo ativo no mesmo dia (day trade, 20%) ficou de fora deste cálculo: ${R.dayTradeAtivos.map(nomeAt).join(', ')}.</div>` : ''}
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Mês a mês</h2><table><thead><tr><th>Mês</th><th class="r">Vendas de ações</th><th class="r">Resultado ações</th><th class="r">ETFs/BDRs</th><th class="r">FIIs</th><th class="r">Compensado</th><th class="r">IRRF (0,005%)</th><th class="r">DARF</th><th>Vencimento</th></tr></thead><tbody>
            ${L.map(m => `<tr><td><b>${nomeMes(m.mes)}</b>${m.isento && m.lucroAcoes > 0 ? '<div class="small pos">lucro de ações isento</div>' : ''}</td>
                <td class="r num pv">${brl(m.vendasAcoes)}${m.vendasAcoes > 20000 ? '<div class="small gold">acima de R$ 20 mil</div>' : ''}</td>
                <td class="r num pv ${cls(m.lucroAcoes)}">${brl(m.lucroAcoes)}</td><td class="r num pv ${cls(m.lucroEtf)}">${brl(m.lucroEtf)}</td><td class="r num pv ${cls(m.lucroFii)}">${brl(m.lucroFii)}</td>
                <td class="r num pv">${m.compensado ? brl(m.compensado) : '—'}</td><td class="r num pv">${brl(m.irrf)}</td>
                <td class="r num pv"><b>${m.darf ? brl(m.darf) : '—'}</b>${!m.darf && m.acumuladoProximo ? `<div class="small muted">${brl(m.acumuladoProximo)} vai para o mês seguinte (DARF mínimo R$ 10)</div>` : ''}</td>
                <td class="num small">${m.darf ? dBR(m.vencimento) : '—'}</td></tr>`).join('')}
            </tbody></table></div>
            <div class="panel" style="margin-top:14px;overflow-x:auto"><h2>Vendas consideradas</h2><table><thead><tr><th>Data</th><th>Ativo</th><th class="r">Qtd.</th><th class="r">Preço médio</th><th class="r">Valor da venda</th><th class="r">Resultado</th></tr></thead><tbody>
            ${L.flatMap(m => m.ops.slice().reverse()).slice(0, 120).map(o => `<tr><td class="num small">${dBR(o.data)}</td><td class="mono"><b>${nomeAt(o.ativo_id)}</b></td><td class="r num pv">${ctx.num(o.quantidade, o.quantidade % 1 ? 2 : 0)}</td><td class="r num pv">${ctx.num(o.pm, 2)}</td><td class="r num pv">${brl(o.venda)}</td><td class="r num pv ${cls(o.resultado)}">${brl(o.resultado)}</td></tr>`).join('')}
            </tbody></table>
            <p class="small muted" style="margin:10px 0 0">Regras de 2026 para operações comuns (swing trade): ações com lucro isento no mês em que as vendas de ações somam até R$ 20.000 (acima, 15% sobre o lucro); ETFs de ações e BDRs, 15% sem isenção; FIIs, 20% sem isenção. Prejuízo compensa lucro dos meses seguintes (ações, ETFs e BDRs juntos; FIIs à parte). Abate o IRRF de 0,005% sobre as vendas. DARF com código 6015, pago até o último dia útil do mês seguinte; abaixo de R$ 10 soma no mês seguinte. Preço médio somando todas as corretoras, com as taxas. Fica de fora: day trade, ETFs de renda fixa, ativos dos EUA (apuração anual) e renda fixa (IR retido na fonte). Ferramenta de apoio: confira com seu contador antes de pagar.</p></div>` + dt;
        },
        // day trade: operações do Diário de trades (WIN, WDO…), resultado líquido de custos
        async ligar(ctx) {
            const box = ctx.$('ir-dt'); if (!box || !window.LXPRO_TRADER || !window.LXCalc.irDayTrade) return;
            let T = []; try { T = await window.LXPRO_TRADER.trades(ctx); } catch (_) { box.innerHTML = '<div class="alert">Não foi possível ler o Diário de trades.</div>'; return; }
            if (!ctx.$('ir-dt')) return;
            const { brl, dBR, cls } = ctx, M = window.LXCalc.irDayTrade(T).reverse(), hoje = ctx.hoje();
            if (!M.length) { box.innerHTML = '<div class="panel"><h2>Day trade (Diário de trades)</h2><p class="muted">Aparece quando houver operações no Diário de trades.</p></div>'; return; }
            const prox = M.filter(m => m.darf > 0 && m.vencimento >= hoje).sort((a, b) => a.vencimento.localeCompare(b.vencimento))[0];
            box.innerHTML = `<div class="panel" style="overflow-x:auto"><h2>Day trade <span class="src">DIÁRIO DE TRADES · 20%</span></h2>
                <p class="small" style="margin:0 0 8px">${prox ? `Próximo DARF do day trade: <b class="gold pv">${brl(prox.darf)}</b> · ${nomeMes(prox.mes)} · vence ${dBR(prox.vencimento)} (código 6015, o mesmo do swing trade: some os dois no mesmo DARF)` : 'Nenhum imposto de day trade em aberto.'}${M[0].prejuizo ? ` · Prejuízo a compensar: <b class="pv">${brl(M[0].prejuizo)}</b>` : ''}</p>
                <table><thead><tr><th>Mês</th><th class="r">Resultado líquido</th><th class="r">Dias</th><th class="r">Compensado</th><th class="r">IRRF 1%</th><th class="r">Imposto 20%</th><th class="r">DARF</th><th>Vencimento</th></tr></thead><tbody>
                ${M.map(m => `<tr><td><b>${nomeMes(m.mes)}</b></td><td class="r num pv ${cls(m.resultado)}">${brl(m.resultado)}</td><td class="r num">${m.dias}</td><td class="r num pv">${m.compensado ? brl(m.compensado) : '—'}</td><td class="r num pv">${brl(m.irrf)}</td><td class="r num pv">${brl(m.imposto)}</td>
                    <td class="r num pv"><b>${m.darf ? brl(m.darf) : '—'}</b>${!m.darf && m.acumuladoProximo ? `<div class="small muted">${brl(m.acumuladoProximo)} vai para o mês seguinte</div>` : ''}${m.creditoIrrf ? `<div class="small muted">crédito de IRRF: ${brl(m.creditoIrrf)}</div>` : ''}</td><td class="num small">${m.darf ? dBR(m.vencimento) : '—'}</td></tr>`).join('')}
                </tbody></table>
                <p class="small muted" style="margin:10px 0 0">Day trade: 20% sobre o resultado líquido do mês (com as corretagens e emolumentos lançados em "custos" no Diário); prejuízo de day trade só compensa day trade; o IRRF de 1% sobre o resultado positivo de cada dia (retido pela corretora) abate do imposto, e o que sobrar vira crédito. Estimativa a partir do que você lançou no Diário: confira com a nota de corretagem e com seu contador.</p></div>`;
        }
    });
})();

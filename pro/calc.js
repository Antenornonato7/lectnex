/* Lectnex PRO · cálculo das posições a partir das movimentações (metodologia documentada).
   Preço médio ponderado por ativo, somando todas as carteiras (como a Receita Federal pede para ações):
   - compra, saldo inicial e transferência de entrada: quantidade += q; custo += q·preço + taxas
   - venda: resultado realizado += q·preço − taxas − q·preço médio; custo −= q·preço médio (preço médio não muda)
   - transferência de saída: sai a quantidade ao preço médio, sem resultado
   - desdobramento (fator f): quantidade × f, custo igual · grupamento (fator f): quantidade ÷ f, custo igual
   - bonificação: quantidade += q; custo += q·preço atribuído pela empresa
   - dividendo, JCP e rendimento: somam em proventos (o valor informado, já líquido de IR quando for o caso)
   - amortização: devolve capital, reduz o custo (sem ficar negativo)
   - taxa e imposto avulsos: somam em custos e reduzem o resultado
   - avaliação (valor atual informado, ex.: saldo do extrato do Tesouro/CDB): não mexe no custo; o valor de mercado passa a ser
     o valor informado + o custo do que entrou/saiu depois dele (compras somam ao custo, vendas tiram ao preço médio)
   Arredondamento: quantidades a 10 casas e valores a centavos em cada passo (o banco guarda tudo em numeric exato). */
(function (raiz) {
    'use strict';
    const R2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
    const RQ = v => Math.round(v * 1e10) / 1e10;
    const ORDEM = { saldo_inicial: 0, transferencia_entrada: 1, compra: 2, bonificacao: 3, desdobramento: 4, grupamento: 4, venda: 5, transferencia_saida: 6, amortizacao: 7, dividendo: 8, jcp: 8, rendimento: 8, taxa: 9, imposto: 9, avaliacao: 10 };
    function posicoes(movs) {
        const por = new Map();
        const lista = [...movs].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (ORDEM[a.tipo] ?? 9) - (ORDEM[b.tipo] ?? 9)));
        for (const m of lista) {
            const k = m.ativo_id;
            if (!por.has(k)) por.set(k, { ativo_id: k, qtd: 0, custo: 0, realizado: 0, proventos: 0, custos: 0, compras: 0, vendas: 0, erros: [], primeira: m.data, ultima: m.data, porCarteira: {} });
            const p = por.get(k), q = Number(m.quantidade || 0), pr = Number(m.preco || 0), v = Number(m.valor || 0), tx = Number(m.taxas || 0);
            p.ultima = m.data;
            const pc = p.porCarteira[m.carteira_id] = p.porCarteira[m.carteira_id] || 0;
            const pm = p.qtd > 0 ? p.custo / p.qtd : 0;
            switch (m.tipo) {
                case 'compra': case 'saldo_inicial': case 'transferencia_entrada':
                    p.qtd = RQ(p.qtd + q); p.custo = R2(p.custo + q * pr + tx); p.porCarteira[m.carteira_id] = RQ(pc + q);
                    if (m.tipo === 'compra') p.compras = R2(p.compras + q * pr + tx);
                    break;
                case 'venda': case 'transferencia_saida':
                    if (q > p.qtd + 1e-9) { p.erros.push(`${m.data}: ${m.tipo === 'venda' ? 'venda' : 'saída'} de ${q} maior que a posição de ${p.qtd}`); break; }
                    if (m.tipo === 'venda') { p.realizado = R2(p.realizado + q * pr - tx - q * pm); p.vendas = R2(p.vendas + q * pr - tx); }
                    p.custo = R2(p.custo - q * pm); p.qtd = RQ(p.qtd - q); p.porCarteira[m.carteira_id] = RQ(pc - q);
                    if (p.qtd <= 1e-9) { p.qtd = 0; p.custo = 0; }
                    break;
                case 'desdobramento': if (m.fator > 0) { p.qtd = RQ(p.qtd * m.fator); for (const c in p.porCarteira) p.porCarteira[c] = RQ(p.porCarteira[c] * m.fator); } break;
                case 'grupamento': if (m.fator > 0) { p.qtd = RQ(p.qtd / m.fator); for (const c in p.porCarteira) p.porCarteira[c] = RQ(p.porCarteira[c] / m.fator); } break;
                case 'bonificacao': p.qtd = RQ(p.qtd + q); p.custo = R2(p.custo + q * pr); p.porCarteira[m.carteira_id] = RQ(pc + q); break;
                case 'dividendo': case 'jcp': case 'rendimento': p.proventos = R2(p.proventos + v); break;
                case 'amortizacao': p.custo = R2(Math.max(0, p.custo - v)); break;
                case 'taxa': case 'imposto': p.custos = R2(p.custos + v); p.realizado = R2(p.realizado - v); break;
                case 'avaliacao': p.avaliacao = { valor: v, data: m.data, custoNaData: p.custo }; break;
            }
        }
        for (const p of por.values()) {
            p.pm = p.qtd > 0 ? p.custo / p.qtd : 0;
            // valor de mercado informado, ajustado pelo que entrou/saiu (ao custo) depois da avaliação
            p.valorInformado = p.avaliacao && p.qtd > 0 ? R2(Math.max(0, p.avaliacao.valor + (p.custo - p.avaliacao.custoNaData))) : null;
        }
        return por;
    }
    function totais(pos, cotacao) {
        // cotacao(ativo_id) → preço atual ou null (sem cotação: o valor de mercado usa o custo e marca "sem cotação")
        let custo = 0, mercado = 0, semCot = 0, realizado = 0, proventos = 0;
        for (const p of pos.values()) {
            custo += p.custo; realizado += p.realizado; proventos += p.proventos;
            if (p.qtd > 0) { const c = cotacao ? cotacao(p.ativo_id) : null; if (c != null) mercado += p.qtd * c; else if (p.valorInformado != null) mercado += p.valorInformado; else { mercado += p.custo; semCot++; } }
        }
        return { custo: R2(custo), mercado: R2(mercado), naoRealizado: R2(mercado - custo), realizado: R2(realizado), proventos: R2(proventos), semCotacao: semCot };
    }
    /* Série mensal (evolução patrimonial) pelo método de Dietz modificado, mês a mês e encadeado.
       F = fluxo do período (compras, saldo inicial e entradas − vendas e saídas), cada um pesado pela fração do período investida; D = proventos e amortizações − taxas avulsas;
       V = valor no fim do mês (qtd × preço do mês; sem preço: valor informado ou custo, marcado como estimado);
       r = (V − V_anterior − F + D) / (V_anterior + Σ peso × fluxo); sem V_anterior, r = (V − F + D) / F. Movimentos com m.fx (ativos em dólar) são convertidos para reais. */
    function serieMensal(movs, meses, precoMes) {
        const brl = movs.map(m => m.fx ? Object.assign({}, m, { preco: Number(m.preco || 0) * m.fx, valor: Number(m.valor || 0) * m.fx, taxas: Number(m.taxas || 0) * m.fx }) : m);
        const out = []; let vAnt = 0, acum = 1, aportesAcum = 0, posAnt = new Map();
        for (const mes of meses) {
            const nk = mes.length, ate = brl.filter(m => m.data.slice(0, nk) <= mes), doMes = brl.filter(m => m.data.slice(0, nk) === mes);   // mes = "AAAA-MM" (mensal) ou "AAAA-MM-DD" (diário)
            const pos = posicoes(ate);
            let V = 0, estimado = false;
            for (const p of pos.values()) {
                if (p.qtd <= 0) continue;
                const c = precoMes ? precoMes(p.ativo_id, mes) : null;
                if (c != null) V += p.qtd * c; else { V += p.valorInformado != null ? p.valorInformado : p.custo; estimado = true; }
            }
            let F = 0, Fw = 0, D = 0, prov = 0;
            const dim = nk === 7 ? new Date(+mes.slice(0, 4), +mes.slice(5, 7), 0).getDate() : 1;
            for (const m of doMes) {
                const q = Number(m.quantidade || 0), pr = Number(m.preco || 0), v = Number(m.valor || 0), tx = Number(m.taxas || 0);
                const w = nk === 7 ? (dim - (+m.data.slice(8, 10) || 1) + 1) / dim : 1, F0 = F;
                switch (m.tipo) {
                    case 'compra': case 'saldo_inicial': case 'transferencia_entrada': F += q * pr + tx; break;
                    case 'venda': F -= q * pr - tx; break;
                    case 'transferencia_saida': { const pa = posAnt.get(m.ativo_id); F -= q * (pr || (pa && pa.qtd > 0 ? pa.custo / pa.qtd : 0)); break; }
                    case 'dividendo': case 'jcp': case 'rendimento': D += v; prov += v; break;
                    case 'amortizacao': D += v; break;
                    case 'taxa': case 'imposto': D -= v; break;
                }
                Fw += (F - F0) * w;
            }
            // Dietz modificado: cada aporte pesa pela fração do período em que ficou investido (no diário, o período todo).
            // Sem patrimônio no começo do período, o retorno é medido a partir do aporte (peso 1).
            const base = vAnt > 0.005 ? vAnt + Fw : F, r = base > 0.005 ? (V - vAnt - F + D) / base : 0;
            acum *= 1 + r; aportesAcum += F;
            out.push({ mes, patrimonio: R2(V), aporte: R2(F), proventos: R2(prov), aportesAcum: R2(aportesAcum), r, acum: acum - 1, estimado });
            vAnt = V; posAnt = pos;
        }
        return out;
    }
    const api = { posicoes, totais, serieMensal };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.LXCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);

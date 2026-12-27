/* Lectnex PRO · cálculo das posições a partir das movimentações (metodologia documentada).
   Preço médio ponderado por ativo, somando todas as carteiras (como a Receita Federal pede para ações):
   - compra, saldo inicial e transferência de entrada: quantidade += q; custo += q·preço + taxas
   - venda: resultado realizado += q·preço − taxas − q·preço médio; custo −= q·preço médio (preço médio não muda)
   - day trade (compra e venda do mesmo ativo, no mesmo dia, na mesma carteira): só a quantidade casada; o resultado
     (venda − compra − taxas proporcionais) vai para o realizado e NÃO mexe no preço médio do que já estava em carteira.
     É a mesma regra do irMensal, para o custo de Bens e Direitos e o preço médio do Patrimônio baterem com o IR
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
    const ORDEM = { desdobramento: -1, grupamento: -1, bonificacao: -1, saldo_inicial: 0, transferencia_entrada: 1, compra: 2, venda: 5, transferencia_saida: 6, amortizacao: 7, dividendo: 8, jcp: 8, rendimento: 8, taxa: 9, imposto: 9, avaliacao: 10 };
    const ordenar = movs => [...movs].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (ORDEM[a.tipo] ?? 9) - (ORDEM[b.tipo] ?? 9)));
    // day trade = compra e venda do mesmo ativo, no mesmo dia, NA MESMA corretora (carteira); só a quantidade casada (o menor dos dois lados)
    const chaveDT = m => m.ativo_id + '|' + m.data + '|' + (m.carteira_id || '');
    function gruposDT(lista) {
        const G = new Map();
        lista.forEach(m => { if (m.tipo !== 'compra' && m.tipo !== 'venda') return; const g = G.get(chaveDT(m)) || { qc: 0, vc: 0, tc: 0, qv: 0, vv: 0, tv: 0 }; G.set(chaveDT(m), g);
            const q = Number(m.quantidade || 0), v = q * Number(m.preco || 0), t = Number(m.taxas || 0); if (m.tipo === 'compra') { g.qc += q; g.vc += v; g.tc += t; } else { g.qv += q; g.vv += v; g.tv += t; } });
        G.forEach(g => { g.dq = Math.min(g.qc, g.qv); g.fc = g.qc ? g.dq / g.qc : 0; g.fv = g.qv ? g.dq / g.qv : 0;
            // resultado da parte casada: vendas − compras, com as taxas proporcionais
            g.res = g.dq > 0 ? R2(g.dq * (g.vv / g.qv) - g.dq * (g.vc / g.qc) - g.tv * g.fv - g.tc * g.fc) : 0; });
        return G;
    }
    function posicoes(movs) {
        const por = new Map();
        const lista = ordenar(movs), G = gruposDT(lista), feitoDT = new Set();
        for (const m of lista) {
            const k = m.ativo_id;
            if (!por.has(k)) por.set(k, { ativo_id: k, qtd: 0, custo: 0, realizado: 0, proventos: 0, custos: 0, compras: 0, vendas: 0, erros: [], primeira: m.data, ultima: m.data, porCarteira: {} });
            const p = por.get(k), pr = Number(m.preco || 0), v = Number(m.valor || 0);
            let q = Number(m.quantidade || 0), tx = Number(m.taxas || 0);
            p.ultima = m.data;
            const g = (m.tipo === 'compra' || m.tipo === 'venda') ? G.get(chaveDT(m)) : null;
            if (g && g.dq > 0) {
                if (m.tipo === 'compra') p.compras = R2(p.compras + q * pr + tx); else p.vendas = R2(p.vendas + q * pr - tx);   // totais do extrato: a operação inteira
                if (!feitoDT.has(chaveDT(m))) { feitoDT.add(chaveDT(m)); p.realizado = R2(p.realizado + g.res); }
                const f = m.tipo === 'compra' ? g.fc : g.fv; q = RQ(q * (1 - f)); tx = tx * (1 - f);   // só o que sobra mexe na posição e no preço médio
                if (q <= 1e-12) continue;
            }
            const dt = !!(g && g.dq > 0);
            const pc = p.porCarteira[m.carteira_id] = p.porCarteira[m.carteira_id] || 0;
            const pm = p.qtd > 0 ? p.custo / p.qtd : 0;
            switch (m.tipo) {
                case 'compra': case 'saldo_inicial': case 'transferencia_entrada':
                    p.qtd = RQ(p.qtd + q); p.custo = p.custo + q * pr + tx; p.porCarteira[m.carteira_id] = RQ(pc + q);
                    if (m.tipo === 'compra' && !dt) p.compras = R2(p.compras + q * pr + tx);
                    break;
                case 'venda': case 'transferencia_saida':
                    if (q > p.qtd + 1e-9) { p.erros.push(`${m.data}: ${m.tipo === 'venda' ? 'venda' : 'saída'} de ${q} maior que a posição de ${p.qtd}`); break; }
                    if (m.tipo === 'venda') { p.realizado = R2(p.realizado + q * pr - tx - q * pm); if (!dt) p.vendas = R2(p.vendas + q * pr - tx); }
                    p.custo = p.custo - q * pm; p.qtd = RQ(p.qtd - q); p.porCarteira[m.carteira_id] = RQ(pc - q);
                    if (p.qtd <= 1e-9) { p.qtd = 0; p.custo = 0; }
                    break;
                case 'desdobramento': if (m.fator > 0) { p.qtd = RQ(p.qtd * m.fator); for (const c in p.porCarteira) p.porCarteira[c] = RQ(p.porCarteira[c] * m.fator); } break;
                case 'grupamento': if (m.fator > 0) { p.qtd = RQ(p.qtd / m.fator); for (const c in p.porCarteira) p.porCarteira[c] = RQ(p.porCarteira[c] / m.fator); } break;
                case 'bonificacao': p.qtd = RQ(p.qtd + q); p.custo = p.custo + q * pr; p.porCarteira[m.carteira_id] = RQ(pc + q); break;
                case 'dividendo': case 'jcp': case 'rendimento': p.proventos = R2(p.proventos + v); break;
                case 'amortizacao': p.custo = Math.max(0, p.custo - v); break;   // sem arredondar no meio: igual ao irMensal (arredonda só no fim)
                case 'taxa': case 'imposto': p.custos = R2(p.custos + v); p.realizado = R2(p.realizado - v); break;
                case 'avaliacao': p.avaliacao = { valor: v, data: m.data, custoNaData: p.custo }; break;
            }
        }
        for (const p of por.values()) {
            p.pm = p.qtd > 0 ? p.custo / p.qtd : 0; p.custo = R2(p.custo); if (p.avaliacao) p.avaliacao.custoNaData = R2(p.avaliacao.custoNaData);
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
        // a janela pode começar depois da primeira movimentação (60 meses no mensal, 260 pregões no diário): o período de abertura parte do
        // valor da carteira no período anterior (preço do mês/dia anterior; sem preço, valor informado ou custo) e do que já tinha sido aplicado.
        // Sem isso o 1º período media o retorno só sobre o aporte dele (R$ 100 mil de carteira + R$ 1 mil de aporte virava +10.000%).
        if (meses.length) {
            const nk0 = meses[0].length, antes = brl.filter(m => m.data.slice(0, nk0) < meses[0]);
            if (antes.length) {
                const d0 = nk0 === 7 ? new Date(Date.UTC(+meses[0].slice(0, 4), +meses[0].slice(5, 7) - 2, 1)) : new Date(Date.parse(meses[0] + 'T12:00:00Z') - 864e5), k0 = d0.toISOString().slice(0, nk0);
                posAnt = posicoes(antes);
                for (const p of posAnt.values()) { if (p.qtd <= 0) continue; const c = precoMes ? precoMes(p.ativo_id, k0) : null; vAnt += c != null ? p.qtd * c : (p.valorInformado != null ? p.valorInformado : p.custo); }
                for (const m of antes) { const q = Number(m.quantidade || 0), pr = Number(m.preco || 0), tx = Number(m.taxas || 0);
                    if (['compra', 'saldo_inicial', 'transferencia_entrada'].includes(m.tipo)) aportesAcum += q * pr + tx; else if (m.tipo === 'venda') aportesAcum -= q * pr - tx; else if (m.tipo === 'transferencia_saida') aportesAcum -= q * pr; }
            }
        }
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
    /* IR mensal da renda variável (operações comuns / swing trade, regras vigentes em 2026):
       - ações (inclui units): lucro isento no mês em que o total de VENDAS de ações for de até R$ 20.000; acima, 15% sobre o lucro
       - ETFs de ações e BDRs: 15%, sem isenção · FIIs: 20%, sem isenção
       - prejuízo compensa lucro futuro: ações/ETFs/BDRs num bolso, FIIs em outro (prejuízo de mês isento também acumula)
       - IRRF "dedo-duro" de 0,005% sobre as vendas abate do imposto; DARF abaixo de R$ 10 passa para o mês seguinte (código 6015)
       - compra e venda do mesmo ativo no mesmo dia é day trade (20%) e fica de fora, com aviso
       classeDe(ativo_id) → 'acao' | 'etf' | 'bdr' | 'fii' | outra (outras ficam de fora). */
    function irMensal(movs, classeDe, opc) {
        const dtNoLimite = opc ? opc.dtNoLimite : undefined;   // true = venda de day trade de ações conta no limite de R$ 20 mil; false = não conta; sem escolha = não conta e avisa
        const lista = ordenar(movs);
        const pos = new Map(), meses = new Map(), dt = new Set(), dtOps = [];
        const G = gruposDT(lista), gk = chaveDT;
        const mes = k => { if (!meses.has(k)) meses.set(k, { mes: k, vendasAcoes: 0, lucroAcoes: 0, lucroEtf: 0, lucroFii: 0, vendasComuns: 0, vendasFii: 0, notas: {}, ops: [], dayTrade: [], dtResultado: 0, vendasDtAcoes: 0 }); return meses.get(k); };
        const feitoDT = new Set();
        for (const m of lista) {
            const cl = classeDe(m.ativo_id); if (!['acao', 'etf', 'bdr', 'fii'].includes(cl)) continue;
            const p = pos.get(m.ativo_id) || { qtd: 0, custo: 0 }; pos.set(m.ativo_id, p);
            let q = Number(m.quantidade || 0), tx = Number(m.taxas || 0); const pr = Number(m.preco || 0), pm = p.qtd > 0 ? p.custo / p.qtd : 0;
            const g = (m.tipo === 'compra' || m.tipo === 'venda') ? G.get(gk(m)) : null;
            if (g && g.dq > 0) {
                const key = gk(m);
                if (!feitoDT.has(key)) {   // resultado do day trade do grupo, uma vez: vendas − compras da parte casada, com as taxas proporcionais
                    feitoDT.add(key); const res = g.res;
                    const M = mes(m.data.slice(0, 7)); M.dayTrade.push({ ativo_id: m.ativo_id, data: m.data, quantidade: g.dq, resultado: res }); M.dtResultado = R2(M.dtResultado + res);
                    if (cl === 'acao') M.vendasDtAcoes = R2(M.vendasDtAcoes + g.dq * (g.vv / g.qv));   // só para o aviso do limite de R$ 20 mil (não muda o imposto)
                    dt.add(m.ativo_id); dtOps.push({ data: m.data, liq: res, ativo_id: m.ativo_id });
                }
                const f = m.tipo === 'compra' ? g.fc : g.fv; q = q * (1 - f); tx = tx * (1 - f);   // só o que sobra entra no swing trade (e no preço médio)
                if (q <= 1e-12) continue;
            }
            if (['compra', 'saldo_inicial', 'transferencia_entrada', 'bonificacao'].includes(m.tipo)) { p.qtd = RQ(p.qtd + q); p.custo = p.custo + q * pr + tx; }
            else if (m.tipo === 'desdobramento' && m.fator > 0) p.qtd = RQ(p.qtd * m.fator);
            else if (m.tipo === 'grupamento' && m.fator > 0) p.qtd = RQ(p.qtd / m.fator);
            else if (m.tipo === 'amortizacao') p.custo = Math.max(0, p.custo - Number(m.valor || 0));
            else if (m.tipo === 'transferencia_saida') { p.custo = p.custo - Math.min(q, p.qtd) * pm; p.qtd = RQ(Math.max(0, p.qtd - q)); }
            else if (m.tipo === 'venda') {
                const M = mes(m.data.slice(0, 7)), qv = Math.min(q, p.qtd), bruto = R2(q * pr), res = R2(qv * pr - tx - qv * pm);
                if (cl === 'acao') { M.vendasAcoes = R2(M.vendasAcoes + bruto); M.lucroAcoes = R2(M.lucroAcoes + res); M.vendasComuns = R2(M.vendasComuns + bruto); }
                else if (cl === 'fii') { M.lucroFii = R2(M.lucroFii + res); M.vendasFii = R2(M.vendasFii + bruto); }
                else { M.lucroEtf = R2(M.lucroEtf + res); M.vendasComuns = R2(M.vendasComuns + bruto); }
                const kn = m.data + '|' + (m.carteira_id || ''); M.notas[kn] = R2((M.notas[kn] || 0) + bruto);   // vendas por nota (dia + corretora) para o IRRF
                M.ops.push({ ativo_id: m.ativo_id, data: m.data, classe: cl, venda: bruto, resultado: res, quantidade: q, pm: R2(pm), descoberto: q > p.qtd + 1e-9 });
                p.custo = p.custo - qv * pm; p.qtd = RQ(p.qtd - qv); if (p.qtd <= 1e-9) { p.qtd = 0; p.custo = 0; }
            }
        }
        let prejComum = 0, prejFii = 0, acumulado = 0, credito = 0, anoCred = null;
        const out = [...meses.values()].sort((a, b) => a.mes.localeCompare(b.mes)).map(M => {
            const isento = M.vendasAcoes + (dtNoLimite === true ? M.vendasDtAcoes : 0) <= 20000;
            const dtTirouIsencao = dtNoLimite === true && !isento && M.vendasAcoes <= 20000 && M.lucroAcoes > 0;   // só para a tela dizer por que o mês não ficou isento
            // base comum: ações (se não isento) + ETFs/BDRs; prejuízo de ações em mês isento também entra no acumulado
            let baseComum = M.lucroEtf + (isento ? Math.min(0, M.lucroAcoes) : M.lucroAcoes), compComum = 0;
            if (baseComum > 0 && prejComum > 0) { compComum = Math.min(baseComum, prejComum); baseComum -= compComum; prejComum -= compComum; }
            if (baseComum < 0) { prejComum += -baseComum; baseComum = 0; }
            let baseFii = M.lucroFii, compFii = 0;
            if (baseFii > 0 && prejFii > 0) { compFii = Math.min(baseFii, prejFii); baseFii -= compFii; prejFii -= compFii; }
            if (baseFii < 0) { prejFii += -baseFii; baseFii = 0; }
            // ponto sem regra expressa: a IN RFB 1.585/2015 (art. 59) fala no total das alienações do mês e não diz se a venda de day trade entra no limite.
            // Sem escolha em Configurações o cálculo NÃO soma (como sempre foi) e, quando somar mudaria o resultado, o mês leva um aviso com o imposto
            // que apareceria. Com a escolha feita (conta ou não conta), vale a escolha e o aviso some.
            const limiteDT = dtNoLimite === undefined && isento && M.lucroAcoes > 0 && M.vendasAcoes + M.vendasDtAcoes > 20000;
            const impSeContarDT = limiteDT ? R2(Math.max(0, M.lucroAcoes - prejComum) * 0.15) : 0;
            const impComum = R2(baseComum * 0.15), impFii = R2(baseFii * 0.20);
            // IRRF "dedo-duro" 0,005% (IN RFB 1.585/2015, art. 63): calculado em cada nota (dia + corretora) e dispensado quando a nota dá até R$ 1,00;
            // o que sobrar sem imposto vira crédito dentro do mesmo ano
            if (anoCred !== M.mes.slice(0, 4)) { credito = 0; anoCred = M.mes.slice(0, 4); }
            const irrf = R2(Object.values(M.notas).reduce((a, v) => { const r = R2(v * 0.00005); return a + (r > 1 ? r : 0); }, 0));
            const abate = R2(irrf + credito), devido = Math.max(0, R2(impComum + impFii - abate)); credito = Math.max(0, R2(abate - impComum - impFii));
            const total = R2(devido + acumulado), pagar = total >= 10 ? total : 0;
            acumulado = total >= 10 ? 0 : total;
            const [y, mm] = M.mes.split('-').map(Number), venc = ultimoDiaUtil(mm === 12 ? y + 1 : y, mm === 12 ? 1 : mm + 1);
            return Object.assign(M, { isento, lucroIsento: isento && M.lucroAcoes > 0 ? M.lucroAcoes : 0, compensado: R2(compComum + compFii), baseComum: R2(baseComum), baseFii: R2(baseFii), impComum, impFii, irrf, creditoIrrf: R2(credito), devido, darf: R2(pagar), acumuladoProximo: R2(acumulado), prejComum: R2(prejComum), prejFii: R2(prejFii), vencimento: venc, limiteDT, impSeContarDT, dtTirouIsencao });
        });
        return { meses: out, dayTradeAtivos: [...dt], dtOps };
    }
    // último dia útil bancário do mês: fins de semana, feriados nacionais fixos, 31/12 (sem expediente bancário: o DARF vence dia 30),
    // Carnaval (segunda e terça), Sexta-feira Santa e Corpus Christi (calendário de feriados bancários da Febraban;
    // Resolução CMN 4.880/2020: vencimento em dia sem expediente antecipa)
    function pascoa(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1; return Date.UTC(y, mes - 1, dia); }
    function ultimoDiaUtil(y, m) {
        const fixos = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25', '12-31'], P = pascoa(y), moveis = [-48, -47, -2, 60].map(n => new Date(P + n * 864e5).toISOString().slice(0, 10));
        for (let d = new Date(Date.UTC(y, m, 0)); ; d = new Date(d - 864e5)) { const k = d.toISOString().slice(0, 10), w = d.getUTCDay(); if (w > 0 && w < 6 && !fixos.includes(k.slice(5)) && !moveis.includes(k)) return k; }
    }
    /* IR do day trade (minicontratos, ações no mesmo dia), regras de 2026: 20% sobre o resultado líquido do mês
       (já descontadas as corretagens e emolumentos lançados em "custos"); prejuízo de day trade só compensa day trade;
       IRRF de 1% sobre o resultado positivo de cada dia EM CADA CORRETORA (cada nota), retido pela corretora, abate do imposto; DARF 6015, mínimo R$ 10.
       trades: [{data, liq, conta?}] (liq = resultado líquido em R$ da operação; conta = corretora/conta, para o IRRF por nota). */
    function irDayTrade(trades) {
        const porDia = new Map();
        trades.forEach(t => { if (t && t.data && isFinite(t.liq)) { const kd = t.data + '|' + (t.conta || t.carteira_id || ''); porDia.set(kd, (porDia.get(kd) || 0) + t.liq); } });
        const meses = new Map(), diasVistos = new Map();
        [...porDia.entries()].sort().forEach(([kd, v]) => {
            const d = kd.split('|')[0], k = d.slice(0, 7); if (!meses.has(k)) { meses.set(k, { mes: k, resultado: 0, irrf: 0, dias: 0, diasPos: 0 }); diasVistos.set(k, new Map()); }
            const M = meses.get(k), dv = diasVistos.get(k); M.resultado = R2(M.resultado + v); if (v > 0) M.irrf = R2(M.irrf + v * 0.01);
            dv.set(d, (dv.get(d) || 0) + v);
        });
        meses.forEach((M, k) => { const dv = diasVistos.get(k); M.dias = dv.size; M.diasPos = [...dv.values()].filter(v => v > 0).length; });
        let prej = 0, acum = 0, credito = 0, anoCred = null;   // IRRF retido sem imposto no mês fica de crédito para os meses seguintes do MESMO ano
        return [...meses.values()].map(M => {
            if (anoCred !== M.mes.slice(0, 4)) { credito = 0; anoCred = M.mes.slice(0, 4); }
            let base = M.resultado, comp = 0;
            if (base > 0 && prej > 0) { comp = Math.min(base, prej); base -= comp; prej -= comp; }
            if (base < 0) { prej += -base; base = 0; }
            const imposto = R2(base * 0.20), abate = R2(M.irrf + credito), devido = Math.max(0, R2(imposto - abate)); credito = Math.max(0, R2(abate - imposto));
            const total = R2(devido + acum), darf = total >= 10 ? total : 0;
            acum = total >= 10 ? 0 : total;
            const [y, mm] = M.mes.split('-').map(Number);
            return Object.assign(M, { compensado: R2(comp), base: R2(base), imposto, devido, darf: R2(darf), acumuladoProximo: R2(acum), prejuizo: R2(prej), creditoIrrf: R2(credito), vencimento: ultimoDiaUtil(mm === 12 ? y + 1 : y, mm === 12 ? 1 : mm + 1) });
        });
    }
    /* DARF 6015 do mês: swing trade e day trade vão na MESMA guia, e o mínimo de R$ 10 vale para a soma (o que não chega acumula). */
    function darfMensal(sw, dt) {
        const ks = [...new Set([...(sw || []).map(m => m.mes), ...(dt || []).map(m => m.mes)])].sort();
        let acum = 0;
        return ks.map(k => { const a = (sw || []).find(m => m.mes === k) || {}, b = (dt || []).find(m => m.mes === k) || {};
            const dSw = a.devido || 0, dDt = b.devido || 0, anterior = acum, total = R2(dSw + dDt + acum), darf = total >= 10 ? total : 0; acum = darf ? 0 : total;
            const [y, mm] = k.split('-').map(Number);
            return { mes: k, sw: R2(dSw), dt: R2(dDt), acumAnterior: R2(anterior), total, darf: R2(darf), acumuladoProximo: R2(acum), vencimento: ultimoDiaUtil(mm === 12 ? y + 1 : y, mm === 12 ? 1 : mm + 1) }; });
    }
    /* Apuração de IR num lugar só: swing trade (movimentações), day trade (Diário de trades + ações no mesmo dia) e o DARF único de cada mês.
       ativos: lista [{id, classe}] ou função classeDe(ativo_id); trades: [{data, liq, conta?}] (já sem as contas que não entram no IR).
       Devolve { swing, dayTrade, darf, dayTradeAtivos, dtOps, mes(k) } — as telas e o aviso do celular usam só esta função. */
    const CLASSES_IR = ['acao', 'etf', 'bdr', 'fii'];
    function classeIR(classe) { return CLASSES_IR.includes(classe) ? classe : null; }
    // Dólar PTAX de venda na data (Lei 14.754/2023, art. 15: cotação de fechamento para venda do Banco Central na data do fato gerador).
    // serie = { 'AAAA-MM-DD': valor }. Fim de semana e feriado não têm PTAX: vale a do dia útil anterior (até 10 dias para trás). Sem dado: null.
    function cambioNaData(serie, data) {
        if (!serie || !/^\d{4}-\d{2}-\d{2}$/.test(String(data || ''))) return null;
        const d = new Date(data + 'T12:00:00Z');
        for (let i = 0; i <= 10; i++) { const v = serie[new Date(d.getTime() - i * 864e5).toISOString().slice(0, 10)]; if (v > 0) return v; }
        return null;
    }
    // escolha gravada em Configurações (PREFS.irDtLimite: 'sim' | 'nao' | sem escolha) no formato que o cálculo recebe
    const opcIR = prefs => ({ dtNoLimite: prefs && prefs.irDtLimite === 'sim' ? true : prefs && prefs.irDtLimite === 'nao' ? false : undefined });
    function apuracaoIR(movs, ativos, trades, opc) {
        let classeDe = ativos;
        if (typeof ativos !== 'function') { const mapa = new Map((ativos || []).map(a => [a.id, a.classe])); classeDe = id => classeIR(mapa.get(id)); }
        const sw = irMensal(movs || [], classeDe, opc), dayTrade = irDayTrade((trades || []).concat(sw.dtOps || [])), darf = darfMensal(sw.meses, dayTrade);
        const acha = (L, k) => L.find(m => m.mes === k) || null;
        return { swing: sw.meses, dayTrade, darf, dayTradeAtivos: sw.dayTradeAtivos, dtOps: sw.dtOps, mes: k => ({ swing: acha(sw.meses, k), dayTrade: acha(dayTrade, k), darf: acha(darf, k) }) };
    }
    const api = { posicoes, totais, serieMensal, irMensal, irDayTrade, darfMensal, apuracaoIR, opcIR, classeIR, ultimoDiaUtil, cambioNaData };
    if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.LXCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);

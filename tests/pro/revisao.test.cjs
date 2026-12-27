// Revisão de dez/2026 (Patrimônio, IR e Trading Desk): cada bloco mostra um erro achado na revisão, com dados de exemplo.
// Uso: node tests/pro/revisao.test.cjs
const C = require('../../pro/calc.js');
let falhas = 0;
const igual = (a, b, msg) => { if (!(Math.abs(a - b) <= 1e-6)) { falhas++; console.log(`ERRO ${msg}: ${a} (esperado ${b})`); } else console.log(`ok  ${msg}: ${b}`); };
const certo = (c, msg) => { if (!c) { falhas++; console.log('ERRO ' + msg); } else console.log('ok  ' + msg); };
const mv = (data, tipo, extra) => Object.assign({ ativo_id: 'P', carteira_id: 'C1', data, tipo }, extra);

// 1) Rentabilidade: a janela (60 meses no mensal, 260 pregões no diário) começa DEPOIS da primeira compra.
//    Carteira de R$ 100.000 desde 2020 + aporte de R$ 1.000 em mar/2026, preço parado: o retorno do mês é 0%, não +10.000%.
{
    const movs = [mv('2020-01-10', 'compra', { quantidade: 1000, preco: 100 }), mv('2026-03-05', 'compra', { quantidade: 10, preco: 100 })];
    const sm = C.serieMensal(movs, ['2026-03', '2026-04'], () => 100);
    igual(sm[0].r, 0, 'janela começa com carteira já existente: retorno do 1º mês');
    igual(sm[0].patrimonio, 101000, 'patrimônio do 1º mês da janela');
    igual(sm[0].aportesAcum, 101000, 'valor aplicado acumulado inclui o que entrou antes da janela');
    igual(sm[1].acum, 0, 'acumulado da janela');
    // com valorização: 100 → 110 no mês anterior à janela e 110 → 121 no 1º mês: +10% no mês, medido sobre o valor de abertura
    const px = { '2026-02': 110, '2026-03': 121 };
    const s2 = C.serieMensal([mv('2020-01-10', 'compra', { quantidade: 1000, preco: 100 })], ['2026-03'], (id, mes) => px[mes]);
    igual(Math.round(s2[0].r * 1e6) / 1e6, 0.1, 'abertura da janela pelo preço do mês anterior: +10%');
    // série diária: mesma regra (dia anterior)
    const sd = C.serieMensal([mv('2020-01-10', 'compra', { quantidade: 100, preco: 10 }), mv('2026-03-02', 'compra', { quantidade: 10, preco: 10 })], ['2026-03-02', '2026-03-03'], () => 10);
    igual(sd[0].r, 0, 'série diária: 1º dia da janela com aporte e carteira já existente');
    // quem começa dentro da janela continua igual (retorno medido do aporte)
    const s3 = C.serieMensal([mv('2026-11-29', 'compra', { quantidade: 10, preco: 10 })], ['2026-10', '2026-11'], () => 9.8);
    igual(Math.round(s3[1].r * 1e4) / 1e4, -0.02, 'carteira que nasce dentro da janela: inalterado');
}

// 2) Preço médio e custo do Patrimônio/Bens e Direitos iguais aos do IR quando há day trade parcial.
//    1.000 ações a R$ 30; num dia compra 100 a R$ 40 e vende 500 a R$ 42 na mesma corretora.
//    Day trade: 100 × (42 − 40) = 200. Swing: 400 × (42 − 30) = 4.800. Ficam 600 ações ao PM de R$ 30 (custo R$ 18.000).
{
    const movs = [mv('2026-01-10', 'compra', { quantidade: 1000, preco: 30 }), mv('2026-03-15', 'compra', { quantidade: 100, preco: 40 }), mv('2026-03-15', 'venda', { quantidade: 500, preco: 42 })];
    const p = C.posicoes(movs).get('P');
    igual(p.qtd, 600, 'day trade parcial: quantidade');
    igual(p.pm, 30, 'day trade parcial: preço médio das 600 continua R$ 30 (igual ao do IR)');
    igual(p.custo, 18000, 'day trade parcial: custo para Bens e Direitos');
    igual(p.realizado, 5000, 'day trade parcial: realizado = 200 (day trade) + 4.800 (swing)');
    // o IR e o Patrimônio têm de bater no resultado do mês
    const M = C.irMensal(movs, () => 'acao').meses.find(x => x.mes === '2026-03');
    igual(p.realizado, M.dtResultado + M.lucroAcoes, 'Patrimônio e IR com o mesmo resultado realizado');
    // corretoras diferentes: não é day trade, entra no preço médio normal
    const q = C.posicoes([mv('2026-01-10', 'compra', { quantidade: 100, preco: 10 }), mv('2026-05-05', 'compra', { quantidade: 100, preco: 12, carteira_id: 'C2' }), mv('2026-05-05', 'venda', { quantidade: 100, preco: 13 })]).get('P');
    igual(q.pm, 11, 'corretoras diferentes: preço médio ponderado normal'); igual(q.realizado, 200, 'corretoras diferentes: 100 × (13 − 11)');
    // day trade com taxas, sem posição anterior: resultado líquido das taxas e posição zerada
    const z = C.posicoes([mv('2026-06-01', 'compra', { quantidade: 10, preco: 10, taxas: 1 }), mv('2026-06-01', 'venda', { quantidade: 10, preco: 11, taxas: 1 })]).get('P');
    igual(z.qtd, 0, 'day trade puro zera a posição'); igual(z.realizado, 8, 'day trade puro: 10 − 2 de taxas');
    // venda maior que a posição continua recusada (a parte que não é day trade)
    const e = C.posicoes([mv('2026-01-10', 'compra', { quantidade: 10, preco: 10 }), mv('2026-02-01', 'compra', { quantidade: 5, preco: 10 }), mv('2026-02-01', 'venda', { quantidade: 30, preco: 10 })]).get('P');
    certo(e.erros.length === 1, 'venda a descoberto ainda é sinalizada com day trade no mesmo dia');
}

// 3) Vencimento do DARF: Corpus Christi (sem expediente bancário) no último dia útil do mês. 31/05/2029 é Corpus Christi → vence 30/05.
certo(C.ultimoDiaUtil(2029, 5) === '2029-05-30', 'DARF de abr/2029 vence 30/05/2029 (31/05 é Corpus Christi): ' + C.ultimoDiaUtil(2029, 5));
certo(C.ultimoDiaUtil(2027, 5) === '2027-05-31', 'maio/2027 sem mudança: ' + C.ultimoDiaUtil(2027, 5));

// 4) Diário de trades: operação sem conta gravada pertence à conta padrão. No IRRF de 1% por corretora ela não pode virar "outra corretora".
//    +R$ 1.000 (sem conta, antiga) e −R$ 1.000 (conta padrão "Santander") no mesmo dia: resultado do dia zero → IRRF zero, não R$ 10.
{
    global.window = {}; require('../../pro/mod-trader.js'); const T = global.window.LXPRO_TRADER;
    const base = { ativo: 'WINZ26', multiplicador: 0.2, direcao: 'compra', contratos: 5, custos: 0, data: '2026-06-03' };
    const brutos = [Object.assign({ id: 'a', entrada: 100000, saida: 101000, conta: null }, base), Object.assign({ id: 'b', entrada: 100000, saida: 99000, conta: 'Santander' }, base),
        Object.assign({ id: 'c', entrada: 100000, saida: 100500, conta: 'Mesa Euroinvest', ir: false }, base)];
    const ctx = { cache: { trades: brutos.map(T.calc) }, PREFS: {} };
    (async () => {
        const ir = await T.tradesIR(ctx), D = C.irDayTrade(ir);
        igual(ir.length, 2, 'mesa proprietária fora do IR');
        igual(D[0].irrf, 0, 'IRRF do dia: +1.000 e −1.000 na mesma corretora (uma sem conta gravada)');
        // WIN R$ 0,20 e WDO R$ 10 por ponto por contrato
        igual(T.calc({ entrada: 130000, saida: 130150, multiplicador: T.ATIVOS.WIN, contratos: 5, custos: 3.5, direcao: 'compra' }).liq, 146.5, 'WIN: 150 pts × R$ 0,20 × 5 − 3,50');
        igual(T.calc({ entrada: 5400, saida: 5392.5, multiplicador: T.ATIVOS.WDO, contratos: 2, custos: 4, direcao: 'venda' }).liq, 146, 'WDO vendido: 7,5 pts × R$ 10 × 2 − 4,00');
        // 5) resultado por conta: o filtro de conta vale para qualquer tela que use o Diário (Trading Desk inclusive)
        certo(typeof T.visiveis === 'function', 'LXPRO_TRADER.visiveis disponível para o Trading Desk');
        if (typeof T.visiveis === 'function') {
            const so = T.visiveis({ PREFS: { contaFiltro: 'Mesa Euroinvest' }, cache: {} }, ctx.cache.trades);
            igual(so.reduce((x, t) => x + t.liq, 0), 500, 'filtro "Mesa Euroinvest": só o resultado da mesa (R$ 500)');
            igual(T.visiveis({ PREFS: { contaFiltro: 'Santander' }, cache: {} }, ctx.cache.trades).reduce((x, t) => x + t.liq, 0), 0, 'filtro "Santander": +1.000 − 1.000 (inclui a operação sem conta gravada)');
        }
        // conta gravada na operação e que não está na lista de contas: aparece em "Todas" e tem botão próprio no filtro
        const fora = ctx.cache.trades.concat([Object.assign({}, ctx.cache.trades[0], { conta: 'Corretora Antiga', liq: 70 })]);
        const barra = T.barraContas({ PREFS: {}, cache: {}, esc: x => String(x) }, fora);
        certo(barra.includes('data-conta-f="Corretora Antiga"'), 'conta fora da lista ganha botão no filtro');
        igual(T.visiveis({ PREFS: { contaFiltro: 'Corretora Antiga' }, cache: {} }, fora).reduce((x, t) => x + t.liq, 0), 70, 'filtro da conta fora da lista: só a operação dela (R$ 70)');
        certo(T.barraContas({ PREFS: {}, cache: { tradesCortado: true }, esc: x => String(x) }, fora).includes('podem estar incompletos'), 'histórico cortado no teto: a tela avisa');
        certo(!barra.includes('podem estar incompletos'), 'sem corte, sem aviso');
        console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES DA REVISÃO PASSARAM'); process.exit(falhas ? 1 : 0);
    })();
}

// ---------- 5) Apuração de IR num lugar só (apuracaoIR): os valores são os mesmos das três funções separadas ----------
{
    const assert = require('assert'), C = require('../../pro/calc.js');
    const ativos = [{ id: 'A', classe: 'acao' }, { id: 'E', classe: 'etf' }, { id: 'F', classe: 'fii' }, { id: 'R', classe: 'cdb' }];
    const mv = (ativo_id, data, tipo, quantidade, preco, taxas) => ({ ativo_id, data, tipo, quantidade, preco, taxas: taxas || 0, carteira_id: 'c1' });
    const movs = [
        mv('A', '2027-01-05', 'compra', 1000, 30, 10), mv('E', '2027-01-06', 'compra', 100, 100), mv('F', '2027-01-07', 'compra', 50, 100), mv('R', '2027-01-08', 'compra', 1, 1000),
        mv('A', '2027-02-10', 'venda', 400, 42, 5),                                         // R$ 16.800 em vendas: lucro isento
        mv('A', '2027-02-10', 'compra', 100, 40), mv('A', '2027-02-10', 'venda', 100, 42),   // day trade de ações no mesmo dia: +R$ 4.200 em vendas
        mv('E', '2027-03-03', 'venda', 100, 90), mv('F', '2027-03-04', 'venda', 50, 130),
        mv('A', '2027-04-12', 'venda', 600, 45, 8)];                                         // R$ 27.000: acima do limite
    const trades = [{ data: '2027-02-10', liq: 800, conta: 'X' }, { data: '2027-02-11', liq: -300, conta: 'X' }, { data: '2027-03-15', liq: 1500, conta: 'X' }];
    const cl = id => ({ acao: 'acao', etf: 'etf', bdr: 'bdr', fii: 'fii' })[(ativos.find(a => a.id === id) || {}).classe] || null;
    const sw = C.irMensal(movs, cl), dt = C.irDayTrade(trades.concat(sw.dtOps)), df = C.darfMensal(sw.meses, dt);
    const AP = C.apuracaoIR(movs, ativos, trades);
    assert.deepStrictEqual(AP.swing, sw.meses, 'swing igual ao irMensal');
    assert.deepStrictEqual(AP.dayTrade, dt, 'day trade igual ao irDayTrade');
    assert.deepStrictEqual(AP.darf, df, 'DARF igual ao darfMensal');
    assert.deepStrictEqual(C.apuracaoIR(movs, cl, trades).darf, df, 'aceita função de classe');
    assert.deepStrictEqual(AP.mes('2027-03').darf, df.find(m => m.mes === '2027-03'));
    assert.strictEqual(AP.mes('2030-01').swing, null);
    // números fixos do exemplo
    const fev = AP.mes('2027-02'), abr = AP.mes('2027-04');
    assert.strictEqual(fev.swing.vendasAcoes, 16800); assert.strictEqual(fev.swing.isento, true); assert.strictEqual(fev.swing.devido, 0);
    assert.strictEqual(fev.dayTrade.resultado, 699);   // 800 − 300 do Diário + 199 do day trade de ações (200 menos R$ 1 da taxa da venda, proporcional às 100 de 500 vendidas)
    assert.strictEqual(abr.swing.isento, false); assert.strictEqual(abr.swing.impComum > 0, true);
    // aviso do limite: com o day trade as vendas de fevereiro somam R$ 21.000; o imposto NÃO muda, só aparece o aviso com o valor
    assert.strictEqual(fev.swing.vendasDtAcoes, 4200); assert.strictEqual(fev.swing.limiteDT, true);
    assert.strictEqual(fev.swing.impSeContarDT, Math.round(fev.swing.lucroAcoes * 15) / 100);
    assert.strictEqual(abr.swing.limiteDT, false);
    // ---------- 6) Regra do limite de R$ 20 mil escolhida em Configurações ----------
    // sem escolha: nada muda (os asserts acima). "Não contam": mesmo imposto, sem aviso. "Contam": fevereiro perde a isenção e paga o que o aviso mostrava.
    assert.deepStrictEqual(C.opcIR({}), { dtNoLimite: undefined }); assert.deepStrictEqual(C.opcIR({ irDtLimite: 'sim' }), { dtNoLimite: true }); assert.deepStrictEqual(C.opcIR({ irDtLimite: 'nao' }), { dtNoLimite: false });
    const NAO = C.apuracaoIR(movs, ativos, trades, C.opcIR({ irDtLimite: 'nao' })), SIM = C.apuracaoIR(movs, ativos, trades, C.opcIR({ irDtLimite: 'sim' }));
    assert.strictEqual(NAO.mes('2027-02').swing.limiteDT, false, '"não contam": o aviso some');
    assert.strictEqual(NAO.mes('2027-02').swing.isento, true); assert.strictEqual(NAO.mes('2027-02').swing.devido, 0);
    assert.deepStrictEqual(NAO.darf.map(m => [m.mes, m.darf]), AP.darf.map(m => [m.mes, m.darf]), '"não contam": DARF igual ao de quem não escolheu');
    const fevS = SIM.mes('2027-02').swing;
    assert.strictEqual(fevS.isento, false, '"contam": R$ 16.800 + R$ 4.200 passam de R$ 20 mil'); assert.strictEqual(fevS.limiteDT, false); assert.strictEqual(fevS.dtTirouIsencao, true);
    assert.strictEqual(fevS.impComum, fev.swing.impSeContarDT, '"contam": o imposto é o que o aviso mostrava');
    assert.strictEqual(fevS.lucroIsento, 0);
    assert.strictEqual(SIM.mes('2027-04').swing.impComum, abr.swing.impComum, 'mês que já passava do limite não muda');
    assert.strictEqual(SIM.mes('2027-04').swing.dtTirouIsencao, false);
    // venda maior que a posição: o IR marca a operação (a tela avisa), como o Patrimônio já fazia
    const desc = C.apuracaoIR([mv('A', '2027-05-03', 'compra', 100, 10), mv('A', '2027-06-01', 'venda', 150, 12)], ativos, []).mes('2027-06').swing.ops[0];
    assert.strictEqual(desc.descoberto, true); assert.strictEqual(desc.resultado, 200, 'só as 100 que tinham compra dão resultado: 100 × (12 − 10)');
    assert.strictEqual(C.posicoes([mv('A', '2027-05-03', 'compra', 100, 10), mv('A', '2027-06-01', 'venda', 150, 12)]).get('A').erros.length, 1);
    // ---------- 7) Dólar do dia (PTAX de venda) para os ativos dos EUA ----------
    const PT = { '2027-03-12': 5.40, '2027-03-15': 5.50 };   // 13 e 14/03/2027 são fim de semana
    assert.strictEqual(C.cambioNaData(PT, '2027-03-15'), 5.50); assert.strictEqual(C.cambioNaData(PT, '2027-03-14'), 5.40, 'domingo usa a sexta');
    assert.strictEqual(C.cambioNaData(PT, '2027-03-12'), 5.40); assert.strictEqual(C.cambioNaData(PT, '2027-02-20'), null, 'sem cotação até 10 dias antes: nada');
    assert.strictEqual(C.cambioNaData(null, '2027-03-15'), null); assert.strictEqual(C.cambioNaData(PT, ''), null);
    // 10 ações a US$ 150 compradas em 15/03: custo de R$ 8.250,00 pela PTAX do dia (pelo dólar médio de março, 5,45, seriam R$ 8.175,00)
    assert.strictEqual(10 * 150 * C.cambioNaData(PT, '2027-03-15'), 8250);
    console.log('APURAÇÃO DE IR CENTRALIZADA OK (lucro isento fev: R$ ' + fev.swing.lucroAcoes + ' · imposto se o day trade contar: R$ ' + fev.swing.impSeContarDT + ')');
}

// Testes do cálculo de posições (pro/calc.js). Uso: node tests/pro/calc.test.cjs
const { posicoes, totais } = require('../../pro/calc.js');
let falhas = 0;
const igual = (a, b, msg) => { if (Math.abs(a - b) > 1e-6) { falhas++; console.log(`ERRO ${msg}: ${a} (esperado ${b})`); } else console.log(`ok  ${msg}: ${b}`); };
const m = (data, tipo, extra) => Object.assign({ ativo_id: 'A', carteira_id: 'C1', data, tipo }, extra);
// compras com taxas → preço médio
let p = posicoes([m('2026-01-10', 'compra', { quantidade: 100, preco: 10, taxas: 5 }), m('2026-02-10', 'compra', { quantidade: 100, preco: 12, taxas: 5 })]).get('A');
igual(p.qtd, 201, 'PROVA: falha de propósito no PRO'); igual(p.custo, 2210, 'custo inclui taxas'); igual(p.pm, 11.05, 'preço médio ponderado');
// venda parcial: resultado realizado e preço médio inalterado
p = posicoes([m('2026-01-10', 'compra', { quantidade: 200, preco: 11.05 }), m('2026-03-10', 'venda', { quantidade: 50, preco: 13, taxas: 2.5 })]).get('A');
igual(p.qtd, 150, 'quantidade após venda'); igual(p.realizado, 95, 'lucro realizado = 50×13 − 2,50 − 50×11,05'); igual(p.pm, 11.05, 'preço médio não muda na venda');
// desdobramento e grupamento
p = posicoes([m('2026-01-10', 'compra', { quantidade: 100, preco: 30 }), m('2026-04-01', 'desdobramento', { fator: 3 })]).get('A');
igual(p.qtd, 300, 'desdobramento 1→3'); igual(p.pm, 10, 'preço médio dividido por 3'); igual(p.custo, 3000, 'custo igual no desdobramento');
p = posicoes([m('2026-01-10', 'compra', { quantidade: 1000, preco: 1 }), m('2026-04-01', 'grupamento', { fator: 10 })]).get('A');
igual(p.qtd, 100, 'grupamento 10→1'); igual(p.pm, 10, 'preço médio × 10');
// bonificação com custo atribuído
p = posicoes([m('2026-01-10', 'compra', { quantidade: 100, preco: 20 }), m('2026-05-01', 'bonificacao', { quantidade: 10, preco: 15 })]).get('A');
igual(p.qtd, 110, 'bonificação 10%'); igual(p.custo, 2150, 'custo + 10 × 15 atribuído');
// proventos, amortização, taxa avulsa
p = posicoes([m('2026-01-10', 'compra', { quantidade: 10, preco: 100 }), m('2026-02-01', 'dividendo', { valor: 12.34 }), m('2026-02-15', 'jcp', { valor: 5.1 }), m('2026-03-01', 'amortizacao', { valor: 100 }), m('2026-03-02', 'taxa', { valor: 7 })]).get('A');
igual(p.proventos, 17.44, 'proventos somados'); igual(p.custo, 900, 'amortização reduz o custo'); igual(p.realizado, -7, 'taxa avulsa reduz o resultado');
// venda maior que a posição é recusada e sinalizada
p = posicoes([m('2026-01-10', 'compra', { quantidade: 10, preco: 10 }), m('2026-01-11', 'venda', { quantidade: 20, preco: 10 })]).get('A');
igual(p.qtd, 10, 'venda maior que a posição não é aplicada'); p.erros.length === 1 ? console.log('ok  erro sinalizado') : (falhas++, console.log('ERRO sem sinal de venda a descoberto'));
// mesma data: compra antes da venda (ordem do dia)
p = posicoes([m('2026-01-10', 'venda', { quantidade: 5, preco: 11 }), m('2026-01-10', 'compra', { quantidade: 5, preco: 10 })]).get('A');
igual(p.qtd, 0, 'compra e venda no mesmo dia'); igual(p.realizado, 5, 'resultado do dia');
// venda total zera custo; nova compra recomeça o preço médio
p = posicoes([m('2026-01-10', 'compra', { quantidade: 3, preco: 10 }), m('2026-01-20', 'venda', { quantidade: 3, preco: 9 }), m('2026-02-01', 'compra', { quantidade: 1, preco: 50 })]).get('A');
igual(p.pm, 50, 'preço médio recomeça após zerar'); igual(p.realizado, -3, 'prejuízo realizado');
// precisão decimal (frações de cotas)
p = posicoes([m('2026-01-10', 'compra', { quantidade: 0.1, preco: 0.2 }), m('2026-01-11', 'compra', { quantidade: 0.2, preco: 0.1 })]).get('A');
igual(p.qtd, 0.3, 'soma 0,1 + 0,2 sem erro de ponto flutuante');
// avaliação de renda fixa: valor informado e ajuste por aporte posterior
p = posicoes([m('2026-01-10', 'compra', { quantidade: 1, preco: 10000 }), m('2026-06-30', 'avaliacao', { valor: 10650 })]).get('A');
igual(p.custo, 10000, 'avaliação não mexe no custo'); igual(p.valorInformado, 10650, 'valor informado');
p = posicoes([m('2026-01-10', 'compra', { quantidade: 1, preco: 10000 }), m('2026-06-30', 'avaliacao', { valor: 10650 }), m('2026-07-05', 'compra', { quantidade: 1, preco: 2000 })]).get('A');
igual(p.valorInformado, 12650, 'aporte depois da avaliação soma ao valor informado');
p = posicoes([m('2026-01-10', 'compra', { quantidade: 2, preco: 5000 }), m('2026-06-30', 'avaliacao', { valor: 10600 }), m('2026-07-05', 'venda', { quantidade: 1, preco: 5300 })]).get('A');
igual(p.valorInformado, 5600, 'resgate parcial depois da avaliação sai ao preço médio');
igual(totais(posicoes([m('2026-01-10', 'compra', { quantidade: 1, preco: 10000 }), m('2026-06-30', 'avaliacao', { valor: 10650 })]), () => null).mercado, 10650, 'total usa o valor informado');
// totais com e sem cotação
const pos = posicoes([m('2026-01-10', 'compra', { quantidade: 10, preco: 10 }), Object.assign(m('2026-01-10', 'compra', { quantidade: 1, preco: 500 }), { ativo_id: 'B' })]);
const t = totais(pos, id => id === 'A' ? 12 : null);
igual(t.custo, 600, 'capital investido'); igual(t.mercado, 620, 'patrimônio (B sem cotação entra pelo custo)'); igual(t.semCotacao, 1, 'ativos sem cotação contados');
// série mensal (Dietz modificado)
{ const { serieMensal } = require('../../pro/calc.js');
  const sm = serieMensal([m('2026-01-10', 'compra', { quantidade: 100, preco: 10 }), m('2026-03-05', 'compra', { quantidade: 100, preco: 11 }), m('2026-03-20', 'dividendo', { valor: 20 })], ['2026-01', '2026-02', '2026-03'], (id, mes) => ({ '2026-01': 10, '2026-02': 11, '2026-03': 12 })[mes]);
  igual(sm[0].r, 0, 'mês da compra sem ganho'); { const z = serieMensal([m('2026-11-29', 'compra', { quantidade: 10, preco: 10 })], ['2026-11'], () => 9.8); igual(Math.round(z[0].r * 1e4) / 1e4, -0.02, 'comprou no fim do mês: retorno medido do aporte (−2%), sem dobrar'); } igual(Math.round(sm[1].r * 1e6) / 1e6, 0.1, 'fev +10%'); igual(sm[2].patrimonio, 2400, 'patrimônio em mar');
  igual(sm[2].aportesAcum, 2100, 'aportes acumulados'); igual(Math.round(sm[2].r * 1e4) / 1e4, 0.1069, 'mar com aporte em 05/03 pesado por 27/31 e provento (Dietz)');
  const sd = serieMensal([m('2026-01-10', 'compra', { quantidade: 10, preco: 10 })], ['2026-01-10', '2026-01-11', '2026-01-12'], (id, d) => ({ '2026-01-10': 10, '2026-01-11': 11, '2026-01-12': 10.45 })[d]);
  igual(Math.round(sd[1].r * 1e4) / 1e4, 0.1, 'série diária: +10% no 2º dia'); igual(Math.round(sd[2].r * 1e4) / 1e4, -0.05, 'série diária: −5% no 3º dia');
  const usd = serieMensal([Object.assign(m('2026-01-10', 'compra', { quantidade: 1, preco: 100 }), { fx: 5 })], ['2026-01'], () => 500);
  igual(usd[0].aporte, 500, 'compra em dólar convertida pelo câmbio'); }
// ---------- auditoria do IR (dez/2026): achados da revisão com o Gemini, conferidos ----------
{
    const C = require('../../pro/calc.js'), cl = () => 'acao';
    const mv = (data, tipo, extra) => Object.assign({ ativo_id: 'P', carteira_id: 'C1', data, tipo }, extra);
    // 1) day trade parcial na mesma corretora: 100 casadas viram day trade, 400 são swing ao PM antigo; PM das 600 restantes fica 30
    let R = C.irMensal([mv('2026-01-10', 'compra', { quantidade: 1000, preco: 30 }), mv('2026-03-15', 'compra', { quantidade: 100, preco: 40 }), mv('2026-03-15', 'venda', { quantidade: 500, preco: 42 })], cl);
    let M = R.meses.find(x => x.mes === '2026-03');
    igual(M.dtResultado, 200, 'day trade parcial: 100 × (42 − 40)'); igual(M.lucroAcoes, 4800, 'swing: 400 × (42 − 30)'); igual(M.vendasAcoes, 16800, 'vendas de swing: 400 × 42');
    R = C.irMensal([mv('2026-01-10', 'compra', { quantidade: 1000, preco: 30 }), mv('2026-03-15', 'compra', { quantidade: 100, preco: 40 }), mv('2026-03-15', 'venda', { quantidade: 500, preco: 42 }), mv('2026-04-10', 'venda', { quantidade: 600, preco: 31 })], cl);
    igual(R.meses.find(x => x.mes === '2026-04').lucroAcoes, 600, 'PM das 600 restantes continua 30 (600 × (31 − 30))');
    igual(R.dtOps.length, 1, 'day trade vira lançamento para o IR de 20%');
    // compra e venda no mesmo dia em corretoras diferentes NÃO é day trade
    R = C.irMensal([mv('2026-01-10', 'compra', { quantidade: 100, preco: 10 }), mv('2026-05-05', 'compra', { quantidade: 100, preco: 12, carteira_id: 'C2' }), mv('2026-05-05', 'venda', { quantidade: 100, preco: 13 })], cl);
    igual(R.meses.find(x => x.mes === '2026-05').dtResultado, 0, 'corretoras diferentes: sem day trade');
    // 2) DARF único: swing R$ 6,50 + day trade R$ 5,50 = R$ 12,00 a pagar
    const D = C.darfMensal([{ mes: '2026-03', devido: 6.5 }], [{ mes: '2026-03', devido: 5.5 }]);
    igual(D[0].darf, 12, 'DARF soma swing + day trade para o mínimo de R$ 10');
    const D2 = C.darfMensal([{ mes: '2026-03', devido: 4 }, { mes: '2026-04', devido: 7 }], []);
    igual(D2[0].darf, 0, 'abaixo de R$ 10 não paga'); igual(D2[1].darf, 11, 'acumula para o mês seguinte');
    // 3) vencimento: 31/12 sem expediente bancário → 30/12; Sexta-feira Santa antecipa
    console.log(C.ultimoDiaUtil(2026, 12) === '2026-12-30' ? 'ok  DARF de nov/2026 vence 30/12/2026' : (falhas++, 'ERRO vencimento dezembro ' + C.ultimoDiaUtil(2026, 12)));
    console.log(C.ultimoDiaUtil(2029, 3) === '2029-03-29' ? 'ok  Sexta-feira Santa 30/03/2029 antecipa para 29/03' : (falhas++, 'ERRO Sexta-feira Santa ' + C.ultimoDiaUtil(2029, 3)));
    // 4) IRRF 0,005%: dispensa até R$ 1 e crédito no mesmo ano
    R = C.irMensal([mv('2026-01-02', 'compra', { quantidade: 1000, preco: 102 }), mv('2026-04-10', 'venda', { quantidade: 1000, preco: 100 }), mv('2026-04-20', 'compra', { quantidade: 400, preco: 90 }), mv('2026-05-10', 'venda', { quantidade: 400, preco: 100 })], cl);
    M = R.meses.find(x => x.mes === '2026-05');
    igual(M.irrf, 2, 'IRRF de maio (R$ 40 mil × 0,005%)'); igual(M.devido, 293, 'maio: 15% × (4.000 − 2.000) − 2 − 5 de crédito de abril');
    // 5) desdobramento na data-ex com compra no mesmo dia: a compra já está ajustada
    const P = C.posicoes([mv('2026-01-10', 'compra', { quantidade: 100, preco: 20 }), mv('2026-06-01', 'compra', { quantidade: 100, preco: 10 }), mv('2026-06-01', 'desdobramento', { fator: 2 })]).get('P');
    igual(P.qtd, 300, 'desdobramento na data-ex antes da compra do dia'); igual(P.pm, 10, 'PM 10');
    // 6) day trade (futuros): crédito de IRRF de dezembro não passa para janeiro
    const T = C.irDayTrade([{ data: '2026-12-02', liq: 2000 }, { data: '2026-12-03', liq: -2500 }, { data: '2027-01-05', liq: 1500 }]);
    igual(T.find(x => x.mes === '2027-01').devido, 185, 'jan/2027: 20% × 1.000 − 15 (sem o crédito de dez)');
    // 7) PM não sobe com arredondamento em vendas parciais
    const Q = C.posicoes([mv('2026-01-10', 'compra', { quantidade: 3, preco: 10.003333333 }), mv('2026-02-10', 'venda', { quantidade: 1, preco: 11 }), mv('2026-03-10', 'venda', { quantidade: 1, preco: 11 })]).get('P');
    igual(Q.custo, 10, 'custo da última cota continua ~10,00');
    // 8) Auditoria Gemini (dez/2026): IRRF 0,005% por nota — 3 vendas de R$ 10 mil em dias diferentes → R$ 0,50 cada, dispensado
    let R8 = C.irMensal([mv('2026-05-02', 'compra', { quantidade: 3000, preco: 10 }), mv('2026-05-10', 'venda', { quantidade: 1000, preco: 10 }), mv('2026-05-17', 'venda', { quantidade: 1000, preco: 10 }), mv('2026-05-24', 'venda', { quantidade: 1000, preco: 10 })], cl);
    igual(R8.meses.find(x => x.mes === '2026-05').irrf, 0, 'IRRF por nota: 3 × R$ 0,50 dispensados (não R$ 1,50 no mês)');
    R8 = C.irMensal([mv('2026-05-02', 'compra', { quantidade: 4000, preco: 10 }), mv('2026-05-10', 'venda', { quantidade: 3000, preco: 10 })], cl);
    igual(R8.meses.find(x => x.mes === '2026-05').irrf, 1.5, 'IRRF por nota: venda de R$ 30 mil numa nota retém R$ 1,50');
    // 9) IRRF de 1% do day trade por corretora no mesmo dia: +1.000 numa, −1.000 na outra → R$ 10 retidos
    const D9 = C.irDayTrade([{ data: '2026-06-03', liq: 1000, conta: 'A' }, { data: '2026-06-03', liq: -1000, conta: 'B' }]);
    igual(D9[0].irrf, 10, 'IRRF day trade por corretora: R$ 10 (não zero)'); igual(D9[0].dias, 1, 'conta 1 pregão');
    // 10) amortizações sem arredondar no meio: 1000 − 4 × 10,124 = 959,504 → 959,50
    const P10 = C.posicoes([mv('2026-01-10', 'compra', { quantidade: 100, preco: 10 }), ...[1, 2, 3, 4].map(i => mv(`2026-0${i + 1}-01`, 'amortizacao', { valor: 10.124 }))]).get('P');
    igual(P10.custo, 959.5, 'amortizações sem arredondar a cada evento');
    if (falhas) { console.log(`\n${falhas} FALHA(S)`); process.exit(1); } else console.log('\nTODOS OS TESTES DA AUDITORIA PASSARAM');
}

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES DE CÁLCULO PASSARAM'); process.exit(falhas ? 1 : 0);

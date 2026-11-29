// Testes do cálculo de posições (pro/calc.js). Uso: node tests/pro/calc.test.cjs
const { posicoes, totais } = require('../../pro/calc.js');
let falhas = 0;
const igual = (a, b, msg) => { if (Math.abs(a - b) > 1e-6) { falhas++; console.log(`ERRO ${msg}: ${a} (esperado ${b})`); } else console.log(`ok  ${msg}: ${b}`); };
const m = (data, tipo, extra) => Object.assign({ ativo_id: 'A', carteira_id: 'C1', data, tipo }, extra);
// compras com taxas → preço médio
let p = posicoes([m('2026-01-10', 'compra', { quantidade: 100, preco: 10, taxas: 5 }), m('2026-02-10', 'compra', { quantidade: 100, preco: 12, taxas: 5 })]).get('A');
igual(p.qtd, 200, 'quantidade após 2 compras'); igual(p.custo, 2210, 'custo inclui taxas'); igual(p.pm, 11.05, 'preço médio ponderado');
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
console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTODOS OS TESTES DE CÁLCULO PASSARAM'); process.exit(falhas ? 1 : 0);

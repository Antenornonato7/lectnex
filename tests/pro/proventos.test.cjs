/* Teste dos proventos automáticos (sem navegador): node tests/pro/proventos.test.cjs */
const assert = require('assert'), LXCalc = require('../../pro/calc.js'), P = require('../../pro/mod-proventos.js');
let id = 0; const mv = (ativo_id, data, tipo, o) => Object.assign({ id: 'm' + (++id), carteira_id: 'c1', ativo_id, data, tipo, quantidade: null, preco: null, valor: null, taxas: 0, origem: 'manual', evento: null }, o);
const A = [{ id: 'f', codigo: 'BTLG11', classe: 'fii', moeda: 'BRL' }, { id: 't', codigo: 'TAEE11', classe: 'acao', moeda: 'BRL' }, { id: 'u', codigo: 'KO', classe: 'acao_us', moeda: 'USD' }];
const fundos = { BTLG11: [{ com: '2026-12-15', pag: '2026-12-23', valor: 0.81, tipo: 'rendimento' }, { com: '2026-11-13', pag: '2026-11-25', valor: 0.81, tipo: 'rendimento' }, { com: '2026-09-15', pag: '2026-09-25', valor: 0.81, tipo: 'rendimento' }] };
const acoes = { TAEE11: [{ com: '2026-12-28', pag: null, valor: 0.2, tipo: 'jcp' }, { com: '2026-12-10', pag: null, valor: 0.3, tipo: 'jcp' }, { com: '2026-11-16', pag: '2027-01-27', valor: 1.05610815696, tipo: 'dividendo' }, { com: '2026-08-14', pag: '2026-11-26', valor: 0.24076375464, tipo: 'dividendo' }, { com: '2026-08-14', pag: '2026-11-26', valor: 0.35947457988, tipo: 'jcp' }, { com: '2026-08-14', pag: '2026-11-26', valor: 0.0165, tipo: 'outro', nome: 'rendimento' }], KO: [{ com: '2026-11-30', pag: '2026-12-15', valor: 0.53, tipo: 'dividendo' }] };
const roda = (movs, x) => P.calcular(Object.assign({ ativos: A, movs, fundos, acoes, hoje: '2026-12-24', LXCalc }, x));
const compra = (a, d, q, o) => mv(a, d, 'compra', Object.assign({ quantidade: q, preco: 100 }, o)), acha = (L, k) => L.find(x => x.chave === k);

// cotas na data com: compra do próprio dia conta, a do dia seguinte não; antes da primeira compra não há direito; dólar fica de fora
let base = [compra('f', '2026-10-01', 10), compra('f', '2026-12-15', 5), compra('f', '2026-12-16', 100), compra('u', '2026-10-01', 10)], L = roda(base);
assert.deepEqual(L.map(x => [x.chave, x.cotas, x.total, x.estado]), [['rendimento|2026-12-15|2026-12-23', 15, 12.15, 'lancar'], ['rendimento|2026-11-13|2026-11-25', 10, 8.1, 'lancar']]);
assert.equal(roda([mv('f', '2026-12-01', 'saldo_inicial', { quantidade: 8, preco: 50 })]).length, 1);                       // saldo inicial: nada antes dele
assert.equal(roda([compra('f', '2026-10-01', 10), mv('f', '2026-12-15', 'venda', { quantidade: 10, preco: 100 })]).length, 1);   // vendeu no dia da data com: sem direito
assert.equal(roda([compra('f', '2026-10-01', 10), mv('f', '2026-12-01', 'desdobramento', { fator: 10 })])[0].cotas, 100);      // desdobramento
// registro: data do pagamento, origem e chave próprias
const reg = P.registro(L[0]); assert.deepEqual([reg.data, reg.tipo, reg.valor, reg.origem, reg.evento], ['2026-12-23', 'rendimento', 12.15, 'automatico', 'rendimento|2026-12-15|2026-12-23']); assert.ok(/× 15 · data com 15\/12\/2026/.test(reg.observacao), reg.observacao);
// repetir a conta depois de lançar não gera nada; em outra carteira, cada uma tem a sua parcela
base.push(mv('f', reg.data, reg.tipo, { valor: reg.valor, origem: 'automatico', evento: reg.evento })); assert.equal(roda(base).filter(x => x.estado === 'lancar').length, 1);
assert.deepEqual(roda([compra('f', '2026-12-01', 3), compra('f', '2026-12-01', 7, { carteira_id: 'c2' })]).map(x => [x.cid, x.total]).sort(), [['c1', 2.43], ['c2', 5.67]]);
// apagado não volta; corrigido à mão (origem manual com a chave) não é mexido; automático com cotas diferentes é atualizado
L = roda([compra('f', '2026-12-01', 10)], { apagados: new Set(['c1|f|rendimento|2026-12-15|2026-12-23']) }); assert.equal(L[0].estado, 'apagado');
const comAuto = o => roda([compra('f', '2026-12-01', 10), mv('f', '2026-12-23', 'rendimento', Object.assign({ valor: 7, evento: 'rendimento|2026-12-15|2026-12-23' }, o))])[0];
assert.ok(comAuto({ origem: 'automatico' }).atualizar); assert.ok(!comAuto({ origem: 'manual' }).atualizar && comAuto({ origem: 'manual' }).estado === 'lancado');
// digitado antes: mesmo valor 2 dias depois, ou mesmo dia com valor um pouco diferente, conta como lançado
const hand = (data, valor, o) => roda([compra('f', '2026-12-01', 10), mv('f', data, 'rendimento', Object.assign({ valor }, o))])[0].estado;
assert.equal(hand('2026-12-24', 8.1), 'lancado'); assert.equal(hand('2026-12-23', 6.5), 'lancado'); assert.equal(hand('2026-12-02', 8.1), 'lancar'); assert.equal(hand('2026-12-24', 6.5), 'conferir'); assert.equal(hand('2026-12-10', 6.5), 'lancar');
// ações: JCP líquido de 17,5%, dividendo sem imposto, "rendimento" de ação só com a pessoa, sem data não entra, futuro fica a receber
const acao = (extra, o) => roda([compra('t', '2026-08-01', 100), ...(extra || [])], o);
L = acao(); const T = k => acha(L, k);
assert.deepEqual([T('jcp|2026-08-14|2026-11-26').bruto, T('jcp|2026-08-14|2026-11-26').ir, T('jcp|2026-08-14|2026-11-26').total, T('dividendo|2026-08-14|2026-11-26').total], [35.95, 6.29, 29.66, 24.08]);
assert.equal(T('outro:rendimento|2026-08-14|2026-11-26').estado, 'conferir'); assert.equal(T('dividendo|2026-11-16|2027-01-27').estado, 'receber'); assert.equal(T('jcp|2026-12-10|').estado, 'semdata'); assert.ok(!T('jcp|2026-12-28|'));
assert.equal(P.irJcp('2025-12-30'), 0.15);
// Itaúsa publica R$ 0,0242425 bruto e R$ 0,02 líquido; Telefônica, R$ 0,21943924138 e R$ 0,18103737414
assert.ok(Math.abs(0.0242425 * (1 - P.irJcp('2027-01-04')) - 0.02) < 1e-7 && Math.abs(0.21943924138 * (1 - P.irJcp('2027-04-30')) - 0.18103737414) < 1e-9);
// um lançamento só com a soma do dia cobre as parcelas; valor que não bate com nada pede conferência e não duplica
const dia = v => acao([mv('t', '2026-11-26', 'dividendo', { valor: v })]).filter(x => x.e.pag === '2026-11-26').map(x => x.estado);
assert.deepEqual(new Set(dia(55.4)), new Set(['lancado'])); assert.ok(!dia(80).includes('lancar')); assert.equal(dia(24.08).filter(s => s === 'lancado').length, 1);
// extrato da B3 corrige o automático certo
const ex = [mv('t', '2026-11-26', 'jcp', { valor: 29.66, origem: 'automatico', evento: 'jcp|2026-08-14|2026-11-26' }), mv('t', '2026-11-26', 'dividendo', { valor: 24.08, origem: 'automatico', evento: 'dividendo|2026-08-14|2026-11-26' })];
assert.equal(P.autoDoExtrato(ex, 't', { tipo: 'jcp', data: '2026-11-26', valor: 29.65 }), ex[0]); assert.equal(P.autoDoExtrato(ex, 't', { tipo: 'dividendo', data: '2026-11-27', valor: 24.07 }), ex[1]); assert.equal(P.autoDoExtrato(ex, 't', { tipo: 'jcp', data: '2026-10-26', valor: 29.65 }), null); assert.equal(P.autoDoExtrato(ex, 't', { tipo: 'compra', data: '2026-11-26', valor: 29.65 }), null);
console.log('PROVENTOS AUTOMÁTICOS OK');

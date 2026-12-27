// Testes do valor corrido da renda fixa (valorPos em pro/pro.js): avaliação, IOF, resgate depois do último CDI e IPCA pró-rata. Uso: node tests/pro/rf.test.cjs
const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '../../pro/pro.js'), 'utf8');
const pega = (ini, fim) => { const i = src.indexOf(ini); const j = src.indexOf(fim, i); if (i < 0 || j < 0) throw new Error('não achei ' + ini); return src.slice(i, j); };
const codigo = [pega('    const debIsenta =', '    function valorPos('), pega('    function valorPos(', '    async function cotarRendaFixa(')].join('\n');
const mk = (DB) => new Function('DB', 'PREFS', 'BRT', 'brl', 'num', 'dBR', codigo + '\nreturn valorPos;')(DB, {}, { timeZone: 'America/Sao_Paulo' }, v => 'R$ ' + v.toFixed(2), (v, n) => Number(v).toFixed(n || 0), d => d);
const iso = d => d.toISOString().slice(0, 10), hoje = new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }) + 'T12:00:00Z');
const diasUteis = (de, ate) => { const out = []; for (let d = new Date(de + 'T12:00:00Z'); iso(d) <= ate; d = new Date(+d + 864e5)) { const w = d.getUTCDay(); if (w > 0 && w < 6) out.push(iso(d)); } return out; };
const cdiDe = (de, ate, tx = 0.05) => { const dias = diasUteis(de, ate), t = {}; dias.forEach(d => t[d] = tx); return { ini: de, dias, tx: t }; };
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok  ' : 'ERRO ') + m); };
const det = r => r.det;
// A) avaliação mantém a base e o prazo do IR
{ const ontem = iso(new Date(+hoje - 864e5)), a = { id: 'A', classe: 'cdb', rf_indexador: 'cdi', rf_taxa: 100 };
  const movs = [{ ativo_id: 'A', data: '2023-01-02', tipo: 'compra', quantidade: 1, preco: 100000 }, { ativo_id: 'A', data: ontem, tipo: 'avaliacao', valor: 130000 }];
  const r = mk({ movs, pos: new Map([['A', { qtd: 1, custo: 100000 }]]) })(a, cdiDe('2023-01-02', ontem), null);
  const liq = Number(det(r).match(/≈ R\$ ([\d.]+)/)[1]); ok(Math.abs(liq - (130000 - 30000 * 0.15)) < 5, `avaliação: líquido ≈ 125.500 (15% sobre 30 mil), deu ${liq}`); }
// B) IOF nos primeiros dias
{ const de = iso(new Date(+hoje - 10 * 864e5)), ontem = iso(new Date(+hoje - 864e5)), a = { id: 'B', classe: 'cdb', rf_indexador: 'cdi', rf_taxa: 100 };
  const movs = [{ ativo_id: 'B', data: de, tipo: 'compra', quantidade: 1, preco: 100000 }];
  const r = mk({ movs, pos: new Map([['B', { qtd: 1, custo: 100000 }]]) })(a, cdiDe(de, ontem), null);
  ok(/IOF/.test(det(r)), 'IOF aparece no 10º dia: ' + det(r).slice(0, 140)); }
// B2) debênture não paga IOF (Decreto 6.306/2007, art. 32, § 2º, VI): no 10º dia o líquido desconta só o IR de 22,5%
{ const de = iso(new Date(+hoje - 10 * 864e5)), ontem = iso(new Date(+hoje - 864e5)), a = { id: 'B2', classe: 'debenture', rf_indexador: 'cdi', rf_taxa: 100, nome: 'DEB COMUM' };
  const movs = [{ ativo_id: 'B2', data: de, tipo: 'compra', quantidade: 1, preco: 100000 }];
  const r = mk({ movs, pos: new Map([['B2', { qtd: 1, custo: 100000 }]]) })(a, cdiDe(de, ontem), null);
  const liq = Number(det(r).match(/≈ R\$ ([\d.]+)/)[1]), g = r.preco - 100000;
  ok(!/IOF/.test(det(r)), 'debênture: sem IOF no 10º dia: ' + det(r).slice(0, 120));
  ok(g > 0 && Math.abs(liq - (r.preco - g * 0.225)) < 0.02, `debênture: líquido = bruto − 22,5% do rendimento (${liq.toFixed(2)})`); }
// C) resgate depois do último CDI divulgado baixa o saldo
{ const ontem = iso(new Date(+hoje - 864e5)), hj = iso(hoje), a = { id: 'C', classe: 'cdb', rf_indexador: 'cdi', rf_taxa: 100 };
  const movs = [{ ativo_id: 'C', data: '2025-01-02', tipo: 'compra', quantidade: 1, preco: 100000 }, { ativo_id: 'C', data: hj, tipo: 'venda', quantidade: 0.5, preco: 100000 }];
  const r = mk({ movs, pos: new Map([['C', { qtd: 0.5, custo: 50000 }]]) })(a, cdiDe('2025-01-02', ontem), null);
  const bruto = r.preco * 0.5; ok(bruto < 100000 && bruto > 50000, `resgate de hoje baixa o bruto: ${bruto.toFixed(2)}`); }
// D) IPCA no 1º mês parcial: 2 dias úteis não recebem o mês inteiro
{ const a = { id: 'D', classe: 'debenture', rf_indexador: 'ipca', rf_taxa: 0, nome: 'DEB INCENTIVADA' }, ipca = { m: { '2025-01': 0.008, '2025-02': 0 }, ult: '2025-02' };
  const movs = [{ ativo_id: 'D', data: '2025-01-30', tipo: 'compra', quantidade: 1, preco: 100000 }];
  const r = mk({ movs, pos: new Map([['D', { qtd: 1, custo: 100000 }]]) })(a, cdiDe('2025-01-30', '2025-02-28', 0), ipca);
  ok(r.preco < 100100, `IPCA pró-rata no 1º mês: ${r.preco.toFixed(2)} (antes daria ~100.800)`); }
console.log(falhas ? `${falhas} FALHA(S)` : 'TESTES DA RENDA FIXA PASSARAM'); process.exit(falhas ? 1 : 0);

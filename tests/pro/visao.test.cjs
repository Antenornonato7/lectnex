// Contas da Visão do mercado (pro/mod-visao.js), com números feitos à mão e com o pregão de 30/12/2026. Uso: node tests/pro/visao.test.cjs
const V = require('../../pro/mod-visao.js'), R = require('../../data/ritmo.json'), D = require('../../data/dias/2026-12-30.json');
let falhas = 0; const ver = (c, m, d) => { console.log((c ? 'ok   ' : 'ERRO ') + m + (c ? '' : ': ' + JSON.stringify(d))); if (!c) falhas++; }, J = (a, b, m) => ver(JSON.stringify(a) === JSON.stringify(b), m, [a, b]);
const M = { inicio: 600, p25: [0, 50, 100, 150], p50: [0, 100, 200, 300], p75: [0, 150, 300, 450], feito: [0, 33, 67, 100] };
J(V.andou(M, [['09:55', 50], ['10:00', 100], ['10:10', 104], ['10:15', 98]]), [0, 0, 4, 6], 'andou: ignora antes da abertura, repete a barra que falta e só cresce');
J(V.andou(M, [['10:05', 100], ['17:55', 110]]).length, 4, 'andou: barra depois do fim conta na última');
{ const G = V.ritmo(M, [['10:00', 1000], ['10:05', 1010], ['10:10', 1000]], 1000, 1); J([G.agora, G.comum, G.feito, G.fim, G.lado], [10, 20, 67, 30, 'menos'], 'ritmo: pontos pelo fechamento anterior, dia comum e lado'); }
ver(V.ritmo(M, [['10:00', 1000]], 1000, 1) === null && V.ritmo(null, [], 1, 1) === null && V.ritmo(M, [['10:00', 1], ['10:05', 2]], 0, 1) === null, 'ritmo: sem preço, sem resumo ou sem fechamento anterior não inventa');
const O = (t, L) => { const o = V.deOnde(t, L); return o && [o.so, o.mundo, o.frase]; };
J(O(-1.11, [-.28, -.13, -.75]), [-.72, -.39, 'Mais Brasil que mundo'], 'dólar: 17/12/2026 (taxas do Fed)');
J(O(1, [.9, .9, .9]), [.1, .9, 'Quase só o mundo'], 'dólar: quase só o mundo'); J(O(1, [.1, .1, .1]), [.9, .1, 'Quase só o Brasil'], 'dólar: quase só o Brasil');
J(O(.5, [-.3, -.3, -.3]), [.8, -.3, 'O Brasil puxa, o mundo segura'], 'dólar: sentidos contrários'); J(O(.5, [.9, .9, .9]), [-.4, .9, 'O mundo puxa, o Brasil segura'], 'dólar: o mundo andou mais que o real');
J(O(.1, [.5, .5, .5])[2], 'Dólar quase parado', 'dólar: parado'); ver(V.deOnde(1, [1, null, null]) === null && V.deOnde(null, [1, 1, 1]) === null, 'dólar: com uma moeda só, não compara');
for (let i = 0, bom = true; i < 400; i++) { const t = Math.sin(i) * 2, o = V.deOnde(t, [Math.cos(i), Math.sin(i * 3), .3]); if (Math.abs(o.so + o.mundo - o.t) > .0051) bom = false; if (i === 399) ver(bom, 'dólar: as duas partes sempre somam a variação da faixa'); }
const T = h => Date.parse(`2026-12-30T${h}:00-03:00`), x = { prev: 10, pts: [[T('10:50'), 10.1], [T('11:00'), 10.2], [T('11:10'), 10.5]] };
ver(Math.abs(V.naHora(x, '2026-12-30', '11:00') - 2) < 1e-9 && V.naHora(x, '2026-12-30', '12:00') === null && V.naHora(x, '2026-12-29', '11:00') === null, 'outras moedas: o preço da mesma hora, nunca de outro dia ou parado');
J(V.noDia({ '2026-12-29': 10, '2026-12-30': 11 }, '2026-12-30').toFixed(2), '10.00', 'outras moedas: fechamento do mesmo dia'); ver(V.noDia({ '2026-12-29': 10 }, '2026-12-30') === null, 'sem o dia, sem número');
{ const a = D.ibov.pontos.filter(p => p[0] <= '11:00'), v = a.map(p => p[1]), G = V.ritmo(R.ibov, a, D.ibov.anterior, 1); ver(G.agora === Math.max(...v) - Math.min(...v) && G.k === 12 && G.comum > 500 && G.comum < 2000, '30/12 às 11h: bate com a máxima e a mínima do arquivo', G && [G.agora, G.comum, G.k]); }
{ const G = V.ritmo(R.dolar, D.dolar.pontos, D.dolar.anterior, 1000), v = D.dolar.pontos.map(p => p[1]); ver(G.acabou && Math.abs(G.agora - (Math.max(...v) - Math.min(...v)) * 1000) < 1e-6, '30/12: dólar do dia inteiro em pontos do WDO', G && [G.agora, G.k]); }
process.exit(falhas ? 1 : 0);

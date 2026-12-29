// Copom no PRO: calendário (2026 e 2027 no código, mais data/copom-calendario.json), fase da reunião e o arquivo do resultado. Uso: node tests/pro/copom.test.cjs
const fs = require('fs'), path = require('path'), raiz = path.join(__dirname, '../..'), ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const src = ler('pro/mod-mercado.js'), i = src.indexOf('    const COPOM = ['), j = src.indexOf('    MODS.push(', i);
if (i < 0 || j < 0) { console.log('ERRO não achei o bloco do Copom em mod-mercado.js'); process.exit(1); }
const { reunioes, fase } = new Function(src.slice(i, j) + '\nreturn { reunioes: copomDatas, fase: copomFase };')();
let falhas = 0; const ok = (c, m) => { if (!c) falhas++; console.log((c ? 'ok  ' : 'ERRO ') + m); };
const cal = JSON.parse(ler('data/copom-calendario.json')), cop = JSON.parse(ler('data/copom.json')), R = reunioes(cal), prox = h => R.find(d => d >= h);
ok(R.length === new Set(R).size && R.filter(d => d.startsWith('2026')).length === 8 && R.filter(d => d.startsWith('2027')).length === 8, 'oito reuniões em 2026 e oito em 2027');
ok(prox('2026-12-28') === '2027-01-27' && prox('2027-01-27') === '2027-01-27' && prox('2027-01-28') === '2027-03-17', 'depois de dezembro, a próxima é 27/01/2027');
ok(reunioes(null).length === 16 && reunioes({ reunioes: [{ decisao: '2028-01-26' }, { decisao: 'x' }, null] }).length === 17, 'o arquivo só acrescenta datas válidas às do código');
const a = { data: '2026-12-09', resultado: {} }, p = { data: '2027-01-27' };
ok(fase(a, R, '2026-12-28') === 'resultado', 'reunião decidida e nenhuma depois: resultado');
ok(fase(a, R, '2027-01-27') === 'resultado' && fase(a, R, '2027-01-28') === 'velho', 'passou outra reunião sem atualizar o arquivo: velho');
ok(fase({ data: '2026-11-04', resultado: {} }, R, '2026-12-28') === 'velho', 'o caso de hoje (parado em novembro) é reconhecido como velho');
ok(fase(p, R, '2027-01-20') === 'previa' && fase(p, R, '2027-01-27') === 'previa' && fase(p, R, '2027-01-28') === 'velho', 'prévia até o dia; sem resultado no dia seguinte, velho');
ok(fase(null, R, '2027-01-01') === null, 'sem arquivo: nada a mostrar');
ok(R.includes(cop.data) && cop.selic_atual > 0 && (!cop.resultado || (cop.resultado.titulo && cop.resultado.selic === cop.selic_atual)), `data/copom.json coerente: ${cop.reuniao} reunião, ${cop.data}, Selic ${cop.selic_atual}%`);
console.log(falhas ? `${falhas} FALHA(S)` : 'TESTES DO COPOM PASSARAM'); process.exit(falhas ? 1 : 0);

// Calendário do pregão do PRO (pro/pregao.js): datas oficiais da B3, igualdade com o site e com os robôs, e o texto em cada tipo de dia.
// Uso: node tests/pro/pregao.test.cjs   (sem navegador; a hora é passada para as funções)
const fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const raiz = path.resolve(__dirname, '../..'), ler = f => fs.readFileSync(path.join(raiz, f), 'utf8'), P = require('../../pro/pregao.js');
let falhas = 0; const vale = (c, m, x) => { console.log(`${c ? 'ok  ' : 'ERRO'} ${m}${c || x === undefined ? '' : ' → ' + JSON.stringify(x)}`); if (!c) falhas++; };
const igual = (a, b, m) => vale(JSON.stringify(a) === JSON.stringify(b), m, a);
const dias = (de, ate) => { const L = []; for (let t = Date.parse(de + 'T12:00:00Z'); t <= Date.parse(ate + 'T12:00:00Z'); t += 864e5) L.push(new Date(t).toISOString().slice(0, 10)); return L; };
const util = d => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w > 0 && w < 6; };

// 1) datas sem pregão publicadas pela B3 (só as que caem de segunda a sexta)
const OFICIAL = {
    2026: ['01-01', '02-16', '02-17', '04-03', '04-21', '05-01', '06-04', '09-07', '10-12', '11-02', '11-20', '12-24', '12-25', '12-31'],   // Ofício Circular 003/2026-VNC
    2027: ['01-01', '02-08', '02-09', '03-26', '04-21', '05-27', '09-07', '10-12', '11-02', '11-15', '12-24', '12-31']                        // Ofício Circular 057/2026-VNC
};
Object.entries(OFICIAL).forEach(([y, L]) => igual(dias(`${y}-01-01`, `${y}-12-31`).filter(d => util(d) && !P.temPregao(d)), L.map(d => `${y}-${d}`), `${y}: ${L.length} dias sem pregão, iguais ao ofício da B3`));
igual(['2026-02-18', '2027-02-10'].map(d => [P.sessao(d).abre, P.sessao(d).abreFut, P.sessao(d).especial]), Array(2).fill([780, 780, 'Quarta-feira de Cinzas']), 'Quarta-feira de Cinzas abre às 13h (ações e futuros)');
igual(dias('2026-01-01', '2027-12-31').filter(d => (P.sessao(d) || {}).especial), ['2026-02-18', '2027-02-10'], 'nenhum outro dia tem horário especial');
['2027-01-25', '2026-07-09', '2027-07-09', '2026-11-26', '2026-12-30', '2027-02-11'].forEach(d => vale(P.temPregao(d), `${d}: pregão normal (feriado só de SP, dos EUA ou dia comum)`));

// 2) o site, os robôs e a função de avisos usam as mesmas datas
const nada = () => { }, w = { document: { readyState: 'loading', addEventListener: nada, documentElement: { classList: { contains: () => false, add: nada, toggle: nada }, dataset: {} }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: { dataset: {} }, createElement: () => ({ style: {}, setAttribute: nada }), head: { appendChild: nada }, cookie: '' },
    localStorage: { getItem: () => null, setItem: nada }, location: { pathname: '/', search: '', hash: '', hostname: 'x', href: 'http://x/' }, navigator: { userAgent: '' }, addEventListener: nada, matchMedia: () => ({ matches: false, addEventListener: nada }), setInterval: nada, setTimeout: nada, fetch: () => new Promise(nada), Intl, URL, URLSearchParams, console, history: {} };
w.window = w; vm.createContext(w); vm.runInContext('Date.now = ((o) => () => globalThis.__T || o())(Date.now)', w); vm.runInContext(ler('assets/lectnex-core.js'), w);
const LX = w.LX, longe = dias('2024-01-01', '2036-12-31');
igual(longe.filter(d => LX.isBusinessDay(LX.parseISO(d)) !== P.temPregao(d)), [], 'site e PRO concordam em todos os dias de 2024 a 2036');
const ts = ler('supabase/functions/resumo-mensal/index.ts'), S = new Set(eval('[' + /const FERIADOS = new Set\(\[([\s\S]*?)\]\)/.exec(ts)[1] + ']'));
igual(dias('2026-01-01', '2027-12-31').filter(d => util(d) && (S.has(d) || S.has(d.slice(5))) === P.temPregao(d)), [], 'função de avisos do Supabase concorda em 2026 e 2027');
const py = JSON.parse(execFileSync('python3', ['-c', 'import sys,json;sys.path.insert(0,"scripts");import ultimo_pregao as u;print(json.dumps(sorted(set().union(*[u.b3(y) for y in range(2024,2037)]))))'], { cwd: raiz }).toString());
igual(longe.filter(d => util(d) && py.includes(d) === P.temPregao(d)), [], 'robôs em Python concordam de 2024 a 2036');
const cal = JSON.parse(ler('data/calendario.json')).eventos.filter(e => /B3 fechada/.test(e.evento || '') && util(e.data)).map(e => e.data);
// só avisa: a agenda é escrita todo dia, e um texto errado nela não pode segurar a publicação do site
{ const x = cal.filter(d => P.temPregao(d)); console.log(x.length ? `aviso agenda do site diz "B3 fechada" em dia de pregão: ${x}` : `ok   agenda do site: ${cal.length} dia(s) "B3 fechada" também sem pregão no PRO`); }

// 3) contratos vigentes iguais aos do site (de manhã, no fechamento e depois dele)
const dif = []; for (const d of dias('2026-01-01', '2029-12-31')) for (const h of ['10:00', '18:24', '18:25']) {
    const t = Date.parse(`${d}T${h}:30-03:00`); w.__T = t; const L = LX.liveContracts(), C = P.contratos(t);
    const a = [L.WIN.code, LX.iso(L.WIN.expiry), L.WDO.code, LX.iso(L.WDO.expiry), LX.iso(L.WDO.lastTrade)], b = ['WIN' + C.win.c, C.win.v, 'WDO' + C.wdo.c, C.wdo.v, C.wdo.ultimo];
    if (JSON.stringify(a) !== JSON.stringify(b)) dif.push([d, h, a, b]);
}
igual(dif.slice(0, 3), [], 'contratos de WIN e WDO iguais aos do site em todos os dias de 2026 a 2029'); w.__T = 0;

// 4) o que a tela diz em cada tipo de dia. A hora entra em UTC-6 (Chicago) para provar que a conta é a de Brasília
const E = (d, h) => { const e = P.estado(new Date(`${d}T${h}:00-03:00`)); return [e.fase, e.motivo, e.volta.txt, e.abre]; };
igual(E('2026-12-25', '09:00'), ['sem', 'Natal', 'seg 28/12 10h', null], 'Natal de manhã: sem pregão, volta segunda 28/12');
igual(E('2026-12-25', '14:00'), ['sem', 'Natal', 'seg 28/12 10h', null], 'Natal à tarde: não diz que o pregão está aberto');
igual(E('2026-12-23', '15:00')[0], 'aberto', 'antevéspera do Natal: pregão normal');
igual(E('2026-12-23', '19:00'), ['depois', null, 'seg 28/12 10h', '10h'], 'antevéspera depois do fechamento: volta só em 28/12');
igual(E('2026-12-24', '11:00'), ['sem', 'Véspera de Natal', 'seg 28/12 10h', null], 'véspera de Natal: sem pregão');
igual(E('2026-12-26', '11:00'), ['sem', null, 'seg 10h', null], 'sábado depois do Natal: volta segunda');
igual(E('2026-12-28', '09:00'), ['antes', null, 'ter 10h', '10h'], 'dia seguinte ao feriado prolongado: abre hoje às 10h');
igual(E('2026-12-30', '20:00')[2], 'seg 04/01 10h', '30/12 depois do fechamento: volta em 04/01 (31/12 e 01/01 sem pregão)');
igual(E('2027-02-05', '19:00')[2], 'qua 10/02 13h', 'sexta antes do Carnaval: volta quarta às 13h');
igual(E('2027-02-06', '12:00')[2], 'qua 10/02 13h', 'sábado de Carnaval: volta quarta às 13h');
igual(E('2027-02-10', '10:30'), ['antes', null, 'qui 10h', '13h'], 'Quarta-feira de Cinzas às 10h30: ainda fechado, abre 13h');
igual(E('2027-02-10', '13:30')[0], 'aberto', 'Quarta-feira de Cinzas às 13h30: aberto');
igual(E('2027-11-13', '12:00')[2], 'ter 16/11 10h', 'sábado antes de feriado na segunda: volta terça');
igual(E('2027-01-13', '09:59'), ['antes', null, 'qui 10h', '10h'], 'dia comum 9h59: abre hoje');
igual([E('2027-01-13', '10:00')[0], E('2027-01-13', '17:59')[0], E('2027-01-13', '18:00')[0]], ['aberto', 'aberto', 'depois'], 'dia comum: abre 10h, fecha 18h');
igual([P.estado(new Date('2026-12-23T23:30:00-06:00')).iso, P.estado(new Date('2026-12-23T23:30:00-06:00')).motivo], ['2026-12-24', 'Véspera de Natal'], '23h30 em Chicago já é o dia seguinte em Brasília');
igual(P.diasSemPregao('2026-12-23', '2026-12-28'), 4, 'de 23 a 28/12 há 4 dias sem pregão no caminho');
if (falhas) { console.log(`\nPREGÃO FALHOU (${falhas})`); process.exit(1); } console.log('\nPREGÃO OK');

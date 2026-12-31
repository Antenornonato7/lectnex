/* Lectnex Business · Carro (motorista) e Moto (entregador): quanto o veículo custa por mês, os gastos anotados e o que vence.
   O custo do mês junta combustível, manutenção, parcela e seguro. A manutenção anotada vira média e, com um toque, acerta o que
   a pessoa guarda por dia. "Vence" guarda só o nome e a data: nunca o número de um documento.
   Registros: 'man' {oque, dia, valor, meses: de quanto em quanto tempo repete} e 'doc' {nome, vence}.
   Os números do carro do motorista são os do Mínimo ('fer-motorista'); os da moto ficam em 'vei-entregador' (tipo 'fer'). */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, deISO, iso} = U, {campo, apagarBloco, so, novoId, doProf, ESTADOS, ddmm} = L.mods.receber.u;
const st = () => ui.vei || (ui.vei = {tela: '', id: null, form: null, apagar: false});
ESTADOS.vei = () => ui.vei;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const P = {motorista: {o: 'o carro', seu: 'Seu carro', com: 'com o carro', do: 'do carro', gastos: ['Óleo', 'Pneu', 'Freio', 'Revisão', 'Lavagem']}, entregador: {o: 'a moto', seu: 'Sua moto', com: 'com a moto', do: 'da moto', gastos: ['Óleo', 'Relação', 'Pneu', 'Freio', 'Revisão']}};
const DOCS = ['CNH', 'Licenciamento', 'Seguro', 'IPVA', 'Vistoria do aplicativo'];
const CORES = ['#22D3EE', '#F39200', '#A78BFA', '#34D399'];
const dec = c => (c / 100).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const idNum = f => f.id === 'motorista' ? 'fer-motorista' : 'vei-' + f.id;
const nums = f => { const c = itens.pega(idNum(f)); return c && c.litro > 0 && c.kml > 0 && c.km > 0 ? c : null; };
const gastos = f => doProf('man', f).filter(x => ehData(x.dia || '') && x.valor > 0).sort((a, b) => a.dia < b.dia ? 1 : -1);
const docs = f => doProf('doc', f).filter(x => x.nome && ehData(x.vence || ''));
const dias = d => Math.round((deISO(d) - deISO(hoje())) / 864e5);
const mais = (d, meses) => { const x = deISO(d), n = x.getDate(); x.setMonth(x.getMonth() + meses); if (x.getDate() !== n) x.setDate(0); return iso(x); };
// média por mês do que foi anotado: do primeiro gasto até hoje (no mínimo um mês, no máximo seis)
function media(f) { const h = hoje(), l = gastos(f).filter(x => x.dia <= h && dias(x.dia) >= -183); if (!l.length) return 0;
  const meses = Math.max(1, -dias(l[l.length - 1].dia) / 30.4); return Math.round(l.reduce((s, x) => s + x.valor, 0) / meses / 100) * 100; }
function custo(f) { const c = nums(f); if (!c) return null; const md = media(f), man = md || c.manut || 0;
  const p = [['Combustível', Math.round(c.litro / c.kml * c.km / 100) * 100, CORES[0]], ['Manutenção', man, CORES[1]], ['Parcela ou aluguel', c.parcela || 0, CORES[2]], ['Seguro', c.seguro || 0, CORES[3]]].filter(x => x[1] > 0);
  return {p, mes: p.reduce((s, x) => s + x[1], 0), km: c.km, md, dito: c.manut || 0, c}; }
// o que vence: documentos e a próxima vez de cada manutenção que repete (a mais nova de cada nome)
function vence(f) { const l = docs(f).map(d => ({id: d.id, nome: d.nome, dia: d.vence, doc: 1})), visto = {};
  gastos(f).forEach(g => { const k = g.oque.toLowerCase(); if (visto[k]) return; visto[k] = 1; if (g.meses > 0) l.push({id: g.id, nome: g.oque, dia: mais(g.dia, g.meses), doc: 0}); });
  return l.sort((a, b) => a.dia < b.dia ? -1 : 1); }
const chip = d => { const n = dias(d); return n < 0 ? `<span class="chip neg">${n === -1 ? 'venceu ontem' : 'venceu há ' + -n + ' dias'}</span>` : `<span class="chip ${n <= 30 ? 'al' : 'ok'}">${n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : 'em ' + n + ' dias'}</span>`; };
const linha = (id, rot, dica, val, o = {}) => `<label class="campo r"><span>${esc(rot)}${dica ? `<small>${esc(dica)}</small>` : ''}</span><input id="vei-${id}" data-f="${id}" inputmode="${o.modo || 'decimal'}" autocomplete="off" enterkeyhint="${o.fim ? 'done' : 'next'}" value="${esc(val)}" placeholder="${esc(o.ex || '0')}"></label>`;

function numeros(f, comeco) {
  const s = st(), p = P[f.id]; if (!s.form || s.tela !== 'numeros') { const c = itens.pega(idNum(f)) || {}; s.tela = 'numeros'; s.form = {litro: txtDin(c.litro || 0), kml: c.kml ? String(c.kml).replace('.', ',') : '', km: c.km ? String(c.km) : '', parcela: txtDin(c.parcela || 0), seguro: txtDin(c.seguro || 0)}; ui.ocupado = true; }
  const fo = s.form;
  return {compacta: !comeco, faixa: `${comeco ? '' : `<button class="volta" data-a="veiInicio">‹ ${esc(f.menu[ui.tab][0])}</button>`}<p class="rot">${esc(p.seu)}</p><p class="num txt">${comeco ? 'Dois minutos' : 'Seus números'}</p><p class="sub">${comeco ? 'Três números e aparece quanto ' + p.o + ' custa por mês.' : 'o que você gasta ' + p.com + ', por mês'}</p>${comeco ? svg(f.menu[ui.tab][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Números ${esc(p.do)}"><h2>${comeco ? 'Para começar' : 'Por mês'}</h2>
      ${linha('litro', 'Preço do litro', 'gasolina ou etanol', fo.litro, {ex: '6,19'})}${linha('kml', 'Km por litro', 'quanto ' + p.o + ' faz', fo.kml, {ex: f.id === 'motorista' ? '10' : '35'})}${linha('km', 'Você roda', 'km por mês', fo.km, {modo: 'numeric', ex: '2500'})}
      ${linha('parcela', 'Parcela ou aluguel', p.do + ', por mês', fo.parcela)}${linha('seguro', 'Seguro', 'e proteção, por mês', fo.seguro, {fim: 1})}
      <p class="peq nota">A manutenção não precisa estimar: anote cada gasto e a média aparece sozinha.</p></section></div>
      <div class="acoes"><button class="pri" data-a="veiNumSalvar">${comeco ? 'Ver quanto custa por mês' : 'Guardar'}</button>${comeco ? L.tira(f) : ''}</div>`};
}
function inicio(f) {
  const p = P[f.id], k = custo(f);
  if (!k) return f.id === 'motorista' ? {faixa: `<p class="rot">${esc(p.seu)}</p><p class="num txt">Falta o seu mínimo</p><p class="sub">Diga o preço do litro, os km por litro e os km do mês em ${esc(f.menu[0][0])}. O custo do carro sai de lá.</p>${svg(f.menu[ui.tab][1], 'motivo')}`, corpo: `<div class="acoes"><button class="pri" data-a="tab" data-i="0">Ir para ${esc(f.menu[0][0])}</button></div>`} : numeros(f, true);
  const d = L.S.din[f.id] || {}, vs = vence(f), gs = gastos(f), difere = k.md > 0 && Math.abs(k.md - k.dito) > Math.max(1000, k.dito * 0.1);
  return {faixa: `<p class="rot">${esc(p.seu)} por mês</p><p class="num">${fmt(k.mes)}</p><p class="sub">R$ ${dec(k.mes / k.km)} por km${d.dias ? ' · ' + fmt(Math.round(k.mes / d.dias / 100) * 100) + ' por dia de trabalho' : ''}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para onde vai"><h2>Para onde vai</h2><div class="barra">${k.p.map(x => `<i style="width:${(x[1] / k.mes * 100).toFixed(1)}%;background:${x[2]}"></i>`).join('')}</div>
        <div class="leg um">${k.p.map(x => `<span><i style="background:${x[2]}"></i>${esc(x[0])}${x[0] === 'Manutenção' ? `<small class="peq em">${k.md ? 'média do que você anotou' : 'o que você disse'}</small>` : ''}<b>${fmt(x[1])}</b></span>`).join('')}</div>
        ${difere ? `<p class="estado">Pelo que você anotou, a manutenção dá ${fmt(k.md)} por mês. ${k.dito ? 'Na sua conta está ' + fmt(k.dito) + '.' : 'Na sua conta ela ainda não entra.'}</p><button class="sec larga" data-a="veiUsar">Usar ${fmt(k.md)} na minha conta</button>` : ''}
        <button class="link" data-a="veiNumeros">Acertar os meus números</button></section>
      <section class="cartao" aria-label="Vence"><h2>Vence</h2>${vs.length ? vs.map(x => `<button class="lin dia" data-a="${x.doc ? 'veiDoc' : 'veiGasto'}" data-id="${esc(x.id)}"><span><b>${esc(x.nome)}</b><small>${x.doc ? 'vence' : 'próxima'} em ${ddmm(x.dia)}/${x.dia.slice(0, 4)}</small></span>${chip(x.dia)}</button>`).join('') : '<p class="peq">Nada anotado. Ponha a CNH, o licenciamento e o seguro: o aviso aparece aqui antes de vencer.</p>'}
        <button class="sec larga" data-a="veiDocNovo">+ Documento que vence</button><p class="peq nota">Só o nome e a data. O número do documento não é guardado aqui.</p></section>
      <section class="cartao" aria-label="Gastos"><h2>Gastos ${esc(p.com)}</h2>${gs.length ? gs.slice(0, 8).map(g => `<button class="lin dia" data-a="veiGasto" data-id="${esc(g.id)}"><span><b>${esc(g.oque)}</b><small>${ddmm(g.dia)}${g.meses ? ' · a cada ' + g.meses + (g.meses === 1 ? ' mês' : ' meses') : ''}</small></span><span class="v">${fmt(g.valor)} ›</span></button>`).join('') : '<p class="peq">Anote a troca de óleo, o pneu, a revisão. A média do mês sai sozinha.</p>'}</section></div>
      <div class="acoes"><button class="pri" data-a="veiGastoNovo">Anotar gasto ${esc(p.com)}</button>${L.tira(f)}</div>`};
}
function gastoForm(f) {
  const s = st(), fo = s.form, p = P[f.id];
  return {compacta: true, faixa: `<button class="volta" data-a="veiInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${s.id ? 'Gasto anotado' : 'Gasto ' + esc(p.com)}</p><p class="num txt">${esc(so(fo.oque, 22)) || 'O que foi?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Gasto"><div class="rapido">${p.gastos.map(g => `<button class="sec" data-a="veiOque" data-n="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      ${campo('vei', 'oque', 'O que foi', fo.oque, {txt: 1, ex: 'Troca de óleo'})}${campo('vei', 'valor', 'Quanto custou', fo.valor, {modo: 'decimal', ex: '0'})}${campo('vei', 'dia', 'Quando', fo.dia, {tipo: 'date', txt: 1})}
      ${campo('vei', 'meses', 'Repete de quantos em quantos meses?', fo.meses, {modo: 'numeric', ex: '0', fim: 1, dica: 'Opcional. Com isso, a próxima aparece em Vence.'})}
      ${s.id ? apagarBloco(s, 'este gasto', 'veiApagar') : ''}</section></div><div class="acoes"><button class="pri" data-a="veiGastoSalvar">Guardar o gasto</button></div>`};
}
function docForm(f) {
  const s = st(), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="veiInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${s.id ? 'Documento' : 'Documento que vence'}</p><p class="num txt">${esc(so(fo.nome, 22)) || 'Qual é?'}</p><p class="sub">só o nome e a data</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Documento"><div class="rapido">${DOCS.map(g => `<button class="sec" data-a="veiDocNome" data-n="${esc(g)}">${esc(g)}</button>`).join('')}</div>
      ${campo('vei', 'nome', 'Nome', fo.nome, {txt: 1, ex: 'CNH'})}${campo('vei', 'vence', 'Vence em', fo.vence, {tipo: 'date', txt: 1, fim: 1})}
      <p class="peq nota">Não escreva o número do documento. Aqui fica só o lembrete.</p>${s.id ? apagarBloco(s, 'este lembrete', 'veiApagar') : ''}</section></div><div class="acoes"><button class="pri" data-a="veiDocSalvar">Guardar o lembrete</button></div>`};
}

const paraInicio = msg => { const s = st(); s.tela = ''; s.id = null; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const abre = (tela, id, form, foco) => { const s = st(); s.tela = tela; s.id = id; s.form = form; s.apagar = false; ui.ocupado = true; L.render(); topo(); const e = foco && L.$(foco); if (e) e.focus(); };
Object.assign(A, {
  veiInicio: () => paraInicio(),
  veiNumeros: () => { const f = L.ficha(); if (f.id === 'motorista' && A.rodNumeros) { ui.tab = 0; ui.vei = null; return A.rodNumeros(); } const s = st(); s.tela = ''; s.form = null; numeros(f, false); L.render(); topo(); },
  veiNumSalvar: () => {
    const f = L.ficha(), fo = st().form, litro = lerDin(fo.litro), kc = lerDin(fo.kml), km = (fo.km || '').trim() === '' ? 0 : /^\d{1,6}$/.test(fo.km.trim()) ? +fo.km : null, parcela = lerDin(fo.parcela), seguro = lerDin(fo.seguro);
    if ([litro, kc, km, parcela, seguro].includes(null)) return L.aviso('Confira os números: use só algarismos e vírgula.');
    if (!(litro > 0) || !(kc > 0) || !(km > 0)) return L.aviso('Diga o preço do litro, os km por litro e os km do mês.');
    const ant = itens.pega(idNum(f)) || {}; itens.poe(idNum(f), 'fer', Object.assign({}, ant, {id: idNum(f), prof: f.id, litro, kml: kc / 100, km, parcela, seguro})); paraInicio('Guardado');
  },
  // a média do que foi anotado passa a valer na conta: no mínimo por km (motorista) e no que se guarda por dia
  veiUsar: () => { const f = L.ficha(), k = custo(f); if (!k || !k.md) return; const d = L.S.din[f.id] || {imp: 0, man: 0, dias: 22, meta: 0};
    itens.poe(idNum(f), 'fer', Object.assign({}, k.c, {manut: k.md})); L.S.din[f.id] = Object.assign({}, d, {man: k.md + (k.c.parcela || 0) + (k.c.seguro || 0)}); L.save(); redesenha();
    L.aviso(f.id === 'motorista' ? 'Pronto: o seu mínimo por km já conta ' + fmt(k.md) + ' de manutenção.' : 'Pronto: o que você guarda por dia já conta ' + fmt(k.md) + ' de manutenção.'); },
  veiGastoNovo: () => abre('gasto', null, {oque: '', valor: '', dia: hoje(), meses: ''}, '#vei-oque'),
  veiGasto: el => { const g = itens.pega(el.dataset.id); if (g) abre('gasto', g.id, {oque: g.oque, valor: txtDin(g.valor), dia: g.dia, meses: g.meses ? String(g.meses) : ''}); },
  veiOque: el => { const s = st(); s.form.oque = el.dataset.n; redesenha(); const e = L.$('#vei-valor'); if (e) e.focus(); },
  veiGastoSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, oque = so(fo.oque, 40), valor = lerDin(fo.valor), meses = (fo.meses || '').trim() === '' ? 0 : /^\d{1,2}$/.test(fo.meses.trim()) ? +fo.meses : null;
    if (!oque) { const e = L.$('#vei-oque'); if (e) e.focus(); return L.aviso('Diga o que foi.'); }
    if (valor === null || !(valor > 0)) { const e = L.$('#vei-valor'); if (e) e.focus(); return L.aviso('Diga quanto custou, só com números e vírgula.'); }
    if (!ehData(fo.dia || '') || fo.dia > hoje()) return L.aviso('Confira o dia: de hoje para trás.');
    if (meses === null || meses > 60) return L.aviso('De quantos em quantos meses: só o número, até 60.');
    const id = s.id || novoId('man', f); itens.poe(id, 'man', {id, prof: f.id, oque, dia: fo.dia, valor, meses}); paraInicio('Gasto guardado');
  },
  veiDocNovo: () => abre('doc', null, {nome: '', vence: ''}, '#vei-nome'),
  veiDoc: el => { const d = itens.pega(el.dataset.id); if (d) abre('doc', d.id, {nome: d.nome, vence: d.vence}); },
  veiDocNome: el => { const s = st(); s.form.nome = el.dataset.n; redesenha(); const e = L.$('#vei-vence'); if (e) e.focus(); },
  veiDocSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, nome = so(fo.nome, 40);
    if (!nome) { const e = L.$('#vei-nome'); if (e) e.focus(); return L.aviso('Diga o nome do documento.'); }
    if (/\d{5,}/.test(nome.replace(/[\s.\-\/]/g, ''))) return L.aviso('Só o nome, sem o número do documento.');
    if (!ehData(fo.vence || '')) { const e = L.$('#vei-vence'); if (e) e.focus(); return L.aviso('Diga o dia em que vence.'); }
    const id = s.id || novoId('doc', f); itens.poe(id, 'doc', {id, prof: f.id, nome, vence: fo.vence}); paraInicio('Lembrete guardado');
  },
  veiApagar: () => { st().apagar = true; redesenha(); }, veiApagarNao: () => { st().apagar = false; redesenha(); },
  veiApagarSim: () => { const s = st(); if (s.id) itens.tira(s.id); paraInicio('Apagado'); }
});
return {nome: 'veiculo', entrar: () => { ui.vei = null; }, tela: f => { const s = st(); return s.tela === 'numeros' && s.form ? numeros(f, !nums(f)) : s.tela === 'gasto' && s.form ? gastoForm(f) : s.tela === 'doc' && s.form ? docForm(f) : inicio(f); },
  u: {vence, custo}};
});

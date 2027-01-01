/* Lectnex Business · dentro do Dinheiro, para todas as profissões:
   O QUE VENCE: lembretes de documentos ('doc': só o nome e a data, nunca o número). No motorista e no entregador são os mesmos
   da aba Carro/Moto, junto com as manutenções que repetem.
   RELATÓRIO DO MÊS: o mês em uma tela (entrou, gastou, guardou, sobrou, melhor dia, dia da semana que mais rende, comparação com
   o mês anterior, a receber) e o texto pronto para copiar. Só soma o que já está no caderno: não cria nem sobe nada. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, hoje, ehData, diaCurto, deISO, iso} = U, R = L.mods.receber, {campo, apagarBloco, so, novoId, doProf, ESTADOS, copiar, ddmm} = R.u;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const volta = (f, a) => `<button class="volta" data-a="${a}">‹ ${esc(f.menu[f.din.tab][0])}</button>`;
const faltam = d => Math.round((deISO(d) - deISO(hoje())) / 864e5);

/* ---------- o que vence ---------- */
const SUG = {mecanico: ['Alvará', 'Bombeiros', 'Aluguel'], sobrancelha: ['Alvará', 'Vigilância', 'Curso'], tecnico: ['Alvará', 'Aluguel', 'Garantia'], costureira: ['Alvará', 'Contrato', 'Curso'], cuidador: ['Contrato', 'Curso', 'Certificado'], cosmeticos: ['Boleto', 'Contrato', 'Cadastro'], personal: ['Registro profissional', 'Seguro', 'Contrato'], motorista: ['CNH', 'Licenciamento', 'Seguro'], entregador: ['CNH', 'Licenciamento', 'Seguro'], frete: ['CNH', 'Licenciamento', 'ANTT'], pedreiro: ['Curso NR-35', 'Seguro', 'Contrato'], eletricista: ['Curso NR-10', 'Seguro', 'Contrato'],
  marmita: ['Alvará', 'Vigilância', 'Curso'], confeitaria: ['Alvará', 'Vigilância', 'Curso'], salgados: ['Alvará', 'Vigilância', 'Curso'], lanches: ['Alvará', 'Vigilância', 'Curso'], cabeleireiro: ['Alvará', 'Vigilância', 'Aluguel'], barbeiro: ['Alvará', 'Vigilância', 'Aluguel'], manicure: ['Alvará', 'Vigilância', 'Curso'], esteticista: ['Alvará', 'Vigilância', 'Curso'],
  diarista: ['Contrato', 'Seguro', 'Curso'], roupas: ['Alvará', 'Boleto', 'Contrato'], professor: ['Contrato', 'Plataforma', 'Curso']};
const sv = () => ui.ven || (ui.ven = {tela: '', id: null, form: null, apagar: false});
ESTADOS.ven = () => ui.ven;
const lista = f => { const v = L.mods.veiculo, tem = v && v.u && f.menu.some(m => m[4] === 'veiculo'); return tem ? v.u.vence(f) : doProf('doc', f).filter(d => d.nome && ehData(d.vence || '')).map(d => ({id: d.id, nome: d.nome, dia: d.vence, doc: 1})).sort((a, b) => a.dia < b.dia ? -1 : 1); };
const perto = f => lista(f).filter(x => faltam(x.dia) <= 30).length;
const chip = d => { const n = faltam(d); return n < 0 ? `<span class="chip neg">${n === -1 ? 'venceu ontem' : 'venceu há ' + -n + ' dias'}</span>` : `<span class="chip ${n <= 30 ? 'al' : 'ok'}">${n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : 'em ' + n + ' dias'}</span>`; };
function venLista(f) { const l = lista(f), p = l[0], n = p ? faltam(p.dia) : 0;
  return {compacta: true, faixa: `${volta(f, 'venSair')}<p class="rot">${p ? (n < 0 ? 'Já venceu' : 'O próximo vence') : 'O que vence'}</p><p class="num txt">${p ? (n < 0 ? 'Venceu' : n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : 'Em ' + n + ' dias') : 'Nada anotado'}</p><p class="sub">${p ? (n < 0 ? esc(p.nome) + ' · há ' + -n + (n === -1 ? ' dia' : ' dias') : esc(p.nome) + ' · ' + diaCurto(p.dia)) : 'Anote o nome e a data. O Lectnex avisa quando estiver perto.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O que vence"><h2>O que vence</h2>${l.map(x => x.doc ? `<button class="lin dia" data-a="venAbre" data-id="${esc(x.id)}"><span><b>${esc(x.nome)}</b><small>${diaCurto(x.dia)}</small></span>${chip(x.dia)}</button>` : `<div class="lin"><span><b>${esc(x.nome)}</b><small>${diaCurto(x.dia)} · manutenção que repete</small></span>${chip(x.dia)}</div>`).join('') || '<p class="peq">Alvará, curso, seguro, contrato, boleto: o que tiver data para vencer.</p>'}
      <p class="peq nota">Só o nome e a data. O número do documento não é guardado aqui.</p></section></div><div class="acoes"><button class="pri" data-a="venNovo">Guardar um lembrete</button></div>`}; }
function venForm(f) { const s = sv(), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="venVolta">‹ O que vence</button><p class="rot">${s.id ? 'Lembrete' : 'Guardar um lembrete'}</p><p class="num txt">${esc(so(fo.nome, 22)) || 'O que vence?'}</p><p class="sub">só o nome e a data</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lembrete">${s.id ? '' : `<div class="rapido">${(SUG[f.id] || ['Alvará', 'Seguro', 'Contrato']).map(g => `<button class="sec" data-a="venNome" data-n="${esc(g)}">${esc(g)}</button>`).join('')}</div>`}
      ${campo('ven', 'nome', 'Nome', fo.nome, {txt: 1, ex: 'Alvará'})}${campo('ven', 'vence', 'Vence em', fo.vence, {tipo: 'date', txt: 1, fim: 1})}
      <p class="peq nota">Não escreva o número do documento. Aqui fica só o lembrete.</p>${s.id ? apagarBloco(s, 'este lembrete', 'venApagar') : ''}</section></div><div class="acoes"><button class="pri" data-a="venSalvar">Guardar o lembrete</button></div>`}; }
const venVai = (tela, id, form, msg) => { const s = sv(); s.tela = tela; s.id = id || null; s.form = form || null; s.apagar = false; ui.ocupado = tela === 'form'; L.render(); topo(); if (msg) L.aviso(msg); };

/* ---------- relatório do mês ---------- */
const sr = () => ui.rel || (ui.rel = {tela: '', mes: hoje().slice(0, 7)});
const outroMes = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1); return iso(d).slice(0, 7); };
const sobra = d => (d.ent || 0) - (d.gas || 0) - (d.gua || 0);
function conta(f, mes) { const ds = itens.lista('dia').filter(d => d.prof === f.id && ehData(d.dia || '') && d.dia.slice(0, 7) === mes).sort((a, b) => a.dia < b.dia ? -1 : 1), soma = k => ds.reduce((s, d) => s + (d[k] || 0), 0);
  const r = {mes, n: ds.length, ent: soma('ent'), gas: soma('gas'), gua: soma('gua'), qtd: soma('qtd'), sob: ds.reduce((s, d) => s + sobra(d), 0), melhor: null, pior: null, sem: null};
  if (ds.length) { r.melhor = ds.reduce((a, d) => sobra(d) > sobra(a) ? d : a); r.pior = ds.reduce((a, d) => sobra(d) < sobra(a) ? d : a);
    const w = {}; ds.forEach(d => { const k = deISO(d.dia).getDay(); (w[k] = w[k] || []).push(sobra(d)); });
    const ms = Object.keys(w).filter(k => w[k].length >= 2).map(k => [+k, red(w[k].reduce((a, b) => a + b, 0) / w[k].length)]).sort((a, b) => b[1] - a[1]); if (ms.length >= 2) r.sem = ms[0]; }
  const cobs = doProf('cob', f); r.rec = cobs.filter(c => c.pago && (c.pagoDia || '').slice(0, 7) === mes).reduce((s, c) => s + (c.valor || 0), 0); r.aberto = cobs.filter(c => !c.pago).reduce((s, c) => s + (c.valor || 0), 0); r.devem = cobs.filter(c => !c.pago).length;
  return r; }
const red = v => Math.round(v / 100) * 100;                                           // médias em reais inteiros
const nomeMes = m => MES[+m.slice(5) - 1], var2 = (a, b) => b > 0 ? Math.round((a - b) * 100 / b) : null, sinal = n => (n > 0 ? '+' : '') + n + '%';
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function texto(f, r, ant) { const q = f.din.qtd;
  return ['Relatório de ' + nomeMes(r.mes) + ' de ' + r.mes.slice(0, 4) + ' · ' + f.nome, 'Dias fechados: ' + r.n, 'Entrou: ' + fmt(r.ent), 'Gastou: ' + fmt(r.gas), r.gua ? 'Guardado (imposto e manutenção): ' + fmt(r.gua) : '', 'Sobrou de verdade: ' + fmt(r.sob),
    r.n ? 'Média por dia: ' + fmt(red(r.sob / r.n)) : '', r.qtd ? q[0] + ': ' + r.qtd + ' · ' + fmt(red(r.ent / r.qtd)) + ' por ' + q[1] : '', r.melhor && r.n > 1 ? 'Melhor dia: ' + diaCurto(r.melhor.dia) + ' (' + fmt(sobra(r.melhor)) + ')' : '',
    ant.n ? 'Mês anterior: entrou ' + fmt(ant.ent) + ', sobrou ' + fmt(ant.sob) : '', r.aberto ? 'A receber: ' + fmt(r.aberto) : ''].filter(Boolean).join('\n').replace(/\u00A0/g, ' '); }
function relTela(f) { const s = sr(), r = conta(f, s.mes), ant = conta(f, outroMes(s.mes, -1)), q = f.din.qtd, este = s.mes === hoje().slice(0, 7), ve = var2(r.ent, ant.ent), vs = ant.sob > 0 ? var2(r.sob, ant.sob) : null;
  const lin = (a, b, v, cls) => `<div class="lin${cls || ''}"><span><b>${a}</b>${b ? `<small>${b}</small>` : ''}</span><span class="v">${v}</span></div>`;
  const nav = `<div class="mesnav"><button data-a="relMes" data-d="-1" aria-label="Mês anterior">‹</button><h2>${nomeMes(s.mes)} de ${s.mes.slice(0, 4)}</h2><button data-a="relMes" data-d="1" aria-label="Mês seguinte"${este ? ' disabled' : ''}>›</button></div>`;
  return {compacta: true, faixa: `${volta(f, 'relSair')}<p class="rot">Relatório de ${nomeMes(s.mes)}</p><p class="num">${fmt(r.sob)}</p><p class="sub">${r.n ? 'sobrou de verdade em ' + r.n + (r.n === 1 ? ' dia fechado' : ' dias fechados') : 'nenhum dia fechado neste mês'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O mês">${nav}${r.n ? lin('Entrou', '', fmt(r.ent)) + lin('Gastou', '', fmt(r.gas)) + (r.gua ? lin('Guardado', 'imposto e manutenção', fmt(r.gua)) : '') + lin('Sobrou de verdade', '', fmt(r.sob), ' tot') : '<p class="peq">Feche um dia e o relatório se monta sozinho.</p>'}</section>
      ${r.n ? `<section class="cartao" aria-label="Como foi"><h2>Como foi</h2>${lin('Média por dia', r.n + (r.n === 1 ? ' dia fechado' : ' dias fechados'), fmt(red(r.sob / r.n)))}${r.qtd ? lin(esc(q[0]), fmt(red(r.ent / r.qtd)) + ' por ' + esc(q[1]), String(r.qtd)) : ''}
        ${r.n > 1 ? lin('Melhor dia', diaCurto(r.melhor.dia), fmt(sobra(r.melhor))) + lin('Dia mais fraco', diaCurto(r.pior.dia), fmt(sobra(r.pior))) : ''}${r.sem ? lin('Rende mais', 'média do que sobra', DIAS[r.sem[0]] + ' · ' + fmt(r.sem[1])) : ''}</section>` : ''}
      ${r.n && ant.n ? `<section class="cartao" aria-label="Comparado"><h2>Comparado com ${nomeMes(ant.mes)}</h2>${lin('Entrou', nomeMes(ant.mes) + ': ' + fmt(ant.ent), ve === null ? fmt(r.ent) : `<span class="chip ${ve >= 0 ? 'ok' : 'neg'}">${sinal(ve)}</span>`)}${lin('Sobrou', nomeMes(ant.mes) + ': ' + fmt(ant.sob), vs === null ? fmt(r.sob) : `<span class="chip ${vs >= 0 ? 'ok' : 'neg'}">${sinal(vs)}</span>`)}${este ? '<p class="peq nota">O mês ainda não acabou: a comparação muda até o último dia.</p>' : ''}</section>` : ''}
      ${r.rec || r.aberto ? `<section class="cartao" aria-label="${esc(f.cob.titulo)}"><h2>${esc(f.cob.titulo)}</h2>${r.rec ? lin('Recebido em ' + nomeMes(s.mes), 'do que estava para receber', fmt(r.rec)) : ''}${r.aberto ? lin('Ainda em aberto', r.devem + (r.devem === 1 ? ' pessoa' : ' pessoas'), fmt(r.aberto)) : ''}</section>` : ''}
      ${r.n ? `<section class="cartao" aria-label="Texto pronto"><h2>Texto pronto</h2><p class="msg" id="rel-msg">${esc(texto(f, r, ant))}</p></section>` : ''}</div>
      <div class="acoes">${r.n ? '<button class="pri" data-a="relCopia">Copiar o relatório</button>' : '<button class="pri" data-a="relSair">Voltar</button>'}</div>`}; }

Object.assign(A, {
  venAbrir: () => { const f = L.ficha(); ui.tab = f.din.tab; ui.rel = null; ui.ven = null; sv().tela = 'lista'; ui.ocupado = false; L.render(); topo(); },
  venSair: () => { ui.ven = null; ui.ocupado = false; L.render(); topo(); },
  venVolta: () => venVai('lista'),
  venNovo: () => { venVai('form', null, {nome: '', vence: ''}); const e = L.$('#ven-nome'); if (e) e.focus(); },
  venAbre: el => { const d = itens.pega(el.dataset.id); if (d) venVai('form', d.id, {nome: d.nome, vence: d.vence}); },
  venNome: el => { sv().form.nome = el.dataset.n; redesenha(); const e = L.$('#ven-vence'); if (e) e.focus(); },
  venSalvar: () => { const f = L.ficha(), s = sv(), fo = s.form, nome = so(fo.nome, 40);
    if (!nome) { const e = L.$('#ven-nome'); if (e) e.focus(); return L.aviso('Diga o que vence.'); }
    if (/\d{5,}/.test(nome.replace(/[\s.\-\/]/g, ''))) return L.aviso('Só o nome, sem o número do documento.');
    if (!ehData(fo.vence || '')) { const e = L.$('#ven-vence'); if (e) e.focus(); return L.aviso('Diga o dia em que vence.'); }
    const id = s.id || novoId('doc', f); itens.poe(id, 'doc', {id, prof: f.id, nome, vence: fo.vence}); venVai('lista', null, null, 'Lembrete guardado'); },
  venApagar: () => { sv().apagar = true; redesenha(); }, venApagarNao: () => { sv().apagar = false; redesenha(); },
  venApagarSim: () => { const s = sv(); if (s.id) itens.tira(s.id); venVai('lista', null, null, 'Lembrete apagado'); },
  relAbrir: () => { const f = L.ficha(); ui.tab = f.din.tab; ui.ven = null; ui.rel = null; sr().tela = 'mes'; L.render(); topo(); },
  relSair: () => { ui.rel = null; L.render(); topo(); },
  relMes: el => { const s = sr(), m = outroMes(s.mes, +el.dataset.d); if (m > hoje().slice(0, 7)) return; s.mes = m; redesenha(); },
  relCopia: () => { const e = L.$('#rel-msg'); if (e) copiar(e.innerText, 'Relatório copiado'); }
});
return [
  {nome: 'vence', ativo: () => !!(ui.ven && ui.ven.tela), entrar: () => { ui.ven = null; }, tela: f => sv().tela === 'form' && sv().form ? venForm(f) : venLista(f), u: {perto, lista, faltam}},
  {nome: 'relatorio', ativo: () => !!(ui.rel && ui.rel.tela), entrar: () => { ui.rel = null; }, tela: relTela}
];
});

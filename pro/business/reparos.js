/* Lectnex Business · manicure · Reparos: quem tem conserto dentro do prazo e quando encaixar.
   Nada é digitado duas vezes: quem foi atendida sai da agenda (horário marcado como feito). A regra é um número só, o prazo
   em dias (registro 'fer-manicure', campo prazo). O reparo vira um horário de 30 minutos na agenda, com a marca rep,
   sem valor quando está dentro do prazo. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, hoje, ehData, diaCurto, deISO, iso} = U, R = L.mods.receber, {campo, so, zap, novoId, doProf, ESTADOS, lerTel, telTxt} = R.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const primeiro = n => (n || '').split(' ')[0], chave = n => (n || '').trim().toLowerCase();
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); }, dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5);
const hm = h => (h || '').replace(/^0/, ''), hh = h => (h.length < 5 ? '0' : '') + h;
const st = () => ui.rep || (ui.rep = {tela: '', alvo: null, dia: '', hora: '', form: null, regra: false});
ESTADOS.rep = () => ui.rep;
const PRAZOS = [3, 5, 7, 10, 15], MIN = 30;
const prazo = f => { const r = itens.pega('fer-' + f.id); return r && PRAZOS.includes(r.prazo) ? r.prazo : 7; };
const marcs = f => doProf('marc', f).filter(m => m.nome && ehData(m.dia || ''));
// o último atendimento de cada cliente dentro do prazo, sem reparo já marcado ou feito depois dele
function noPrazo(f) { const p = prazo(f), l = marcs(f), m = {};
  l.filter(x => x.st === 'feito' && !x.rep && x.dia <= hoje() && dias(x.dia, hoje()) <= p).forEach(x => { const k = chave(x.nome); if (!m[k] || x.dia > m[k].dia) m[k] = x; });
  return Object.values(m).filter(x => !l.some(r => r.rep && r.st !== 'faltou' && chave(r.nome) === chave(x.nome) && r.dia >= x.dia)).map(x => ({nome: x.nome, tel: x.tel || '', dia: x.dia, oque: x.oque || '', de: x.id, n: dias(x.dia, hoje())})).sort((a, b) => b.n - a.n || (a.nome < b.nome ? -1 : 1)); }
const marcados = f => marcs(f).filter(x => x.rep && !x.st && x.dia >= hoje()).sort((a, b) => a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : (a.hora || '') < (b.hora || '') ? -1 : 1);
const chipDia = (a, p) => a.n >= p ? '<span class="chip al">último dia</span>' : `<span class="chip ok">dia ${a.n} de ${p}</span>`;
const vagas = f => { const ag = L.mods.agenda, l = []; if (ag && f.ag) for (let i = 0; i < 14 && l.length < 3; i++) { const d = mais(hoje(), i), h = ag.u.livres(f, d); if (h.length) l.push([d, h.slice(0, 4)]); } return l; };
function texto(f, s) { const a = s.alvo, p = prazo(f), v = vagas(f);
  return 'Oi, ' + primeiro(a.nome) + '! ' + (a.dia ? 'Seu reparo está dentro do prazo (dia ' + a.n + ' de ' + p + '): não tem custo.' : 'O reparo já passou do prazo de ' + p + ' dias' + (a.valor ? ': fica ' + fmt(a.valor) + '.' : '.'))
    + (s.hora ? ' Posso te encaixar ' + (s.dia === hoje() ? 'hoje' : diaCurto(s.dia)) + ' às ' + hm(s.hora) + '. Pode ser?' : v.length ? '\nPosso te encaixar:\n' + v.map(([d, h]) => (d === hoje() ? 'hoje' : diaCurto(d)) + ': ' + h.join(', ')).join('\n') + '\nQual fica melhor?' : ' Qual dia fica melhor para você?'); }

function inicio(f) {
  const s = st(), p = prazo(f), l = noPrazo(f), mk = marcados(f), mes = hoje().slice(0, 7), ms = marcs(f).filter(x => x.st === 'feito' && x.dia.slice(0, 7) === mes), feitos = ms.filter(x => x.rep).length, atend = ms.length - feitos, h = mk.find(x => x.dia === hoje()), ic = svg(f.menu[ui.tab][1], 'motivo');
  const faixa = h ? `<p class="rot">Reparo de hoje</p><p class="num">${esc(hm(h.hora))}</p><p class="sub">${esc(h.nome)}${h.valor ? ' · ' + fmt(h.valor) : ' · sem custo'}</p>${ic}`
    : `<p class="rot">Dentro do prazo de reparo</p><p class="num">${l.length}</p><p class="sub">${l.length === 1 ? 'cliente' : 'clientes'} · reparo sem custo até ${p} dias depois</p>${ic}`;
  return {faixa, corpo: `<div class="lado">
      ${mk.length ? `<section class="cartao" aria-label="Reparos marcados"><h2>Reparos marcados</h2>${mk.map(x => `<div class="lin"><span><b>${esc(x.nome)}</b><small>${x.dia === hoje() ? 'hoje' : diaCurto(x.dia)}, ${esc(hm(x.hora))}${x.valor ? ' · ' + fmt(x.valor) : ' · sem custo'}</small></span><button class="sec" data-a="repDesmarca" data-id="${esc(x.id)}">Desmarcar</button></div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Dentro do prazo"><h2>Dentro do prazo</h2>${l.map((a, i) => `<button class="lin dia" data-a="repAbrir" data-i="${i}"><span><b>${esc(a.nome)}</b><small>${diaCurto(a.dia)}${a.oque ? ' · ' + esc(a.oque) : ''}</small></span>${chipDia(a, p)}</button>`).join('') || `<p class="peq">Ninguém atendida nos últimos ${p} dias. Quem você marcar como feita na agenda aparece aqui sozinha.</p>`}</section>
      <section class="cartao" aria-label="Sua regra"><h2>Sua regra</h2>${s.regra ? `<p class="sub2">Reparo sem custo em até</p><div class="seg n5">${PRAZOS.map(n => `<button data-a="repPrazo" data-n="${n}"${n === p ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n} dias</button>`).join('')}</div>`
        : `<div class="lin"><span><b>Até ${p} dias é sem custo</b><small>Depois disso, o reparo é cobrado</small></span><button class="sec" data-a="repRegra">Mudar</button></div>`}
        <div class="lin"><span><b>Neste mês</b><small>${atend} ${atend === 1 ? 'atendimento' : 'atendimentos'}</small></span><span class="v">${feitos} ${feitos === 1 ? 'reparo' : 'reparos'}</span></div></section></div>
    <div class="acoes"><button class="pri" data-a="repFora">Reparo fora do prazo</button>${L.tira(f)}</div>`};
}
function ver(f) {
  const s = st(), a = s.alvo, p = prazo(f), v = vagas(f), msg = texto(f, s);
  return {compacta: true, faixa: `<button class="volta" data-a="repInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Reparo de ${esc(primeiro(a.nome))}${a.dia ? ' · dia ' + a.n + ' de ' + p : ''}</p><p class="num txt">${a.dia ? 'Sem custo' : a.valor ? fmt(a.valor) : 'Fora do prazo'}</p><p class="sub">${a.dia ? 'feito ' + diaCurto(a.dia) + (a.oque ? ' · ' + esc(a.oque) : '') : 'passou do prazo de ' + p + ' dias'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Quando encaixar"><h2>Quando encaixar · 30 min</h2>${v.map(([d, h]) => `<p class="sub2">${d === hoje() ? 'Hoje' : diaCurto(d)}</p><div class="seg n4">${h.map(x => `<button data-a="repHora" data-d="${d}" data-h="${hh(x)}"${s.dia === d && s.hora === hh(x) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x}</button>`).join('')}</div>`).join('') || '<p class="peq">Sem horário livre nas próximas duas semanas. Marque pela agenda.</p>'}</section>
      <section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta</h2><p class="msg" id="rep-msg">${esc(msg)}</p><a class="sec larga centro" href="${esc(zap(a.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a></section></div>
      <div class="acoes"><button class="pri" data-a="repMarcar">${s.hora ? 'Marcar o reparo: ' + (s.dia === hoje() ? 'hoje' : diaCurto(s.dia)) + ', ' + hm(s.hora) : 'Marcar o reparo'}</button></div>`};
}
function form(f) {
  const s = st(), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="repInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Reparo fora do prazo</p><p class="num txt">${esc(so(fo.nome, 20)) || 'De quem?'}</p><p class="sub">passou de ${prazo(f)} dias: é cobrado</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Reparo">${campo('rep', 'nome', 'Cliente', fo.nome, {txt: 1})}${campo('rep', 'tel', 'WhatsApp', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}${campo('rep', 'valor', 'Valor do reparo', fo.valor, {modo: 'decimal', ex: '0', fim: 1})}</section></div>
      <div class="acoes"><button class="pri" data-a="repFormOk">Escolher o horário</button></div>`};
}
const volta = msg => { const s = st(); s.tela = ''; s.alvo = null; s.dia = ''; s.hora = ''; s.form = null; s.regra = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };

Object.assign(A, {
  repInicio: () => volta(),
  repAbrir: el => { const f = L.ficha(), s = st(), a = noPrazo(f)[+el.dataset.i]; if (!a) return; s.tela = 'ver'; s.alvo = a; s.dia = ''; s.hora = ''; L.render(); topo(); },
  repHora: el => { const s = st(), igual = s.dia === el.dataset.d && s.hora === el.dataset.h; s.dia = igual ? '' : el.dataset.d; s.hora = igual ? '' : el.dataset.h; redesenha(); },
  repMarcar: () => { const f = L.ficha(), s = st(), a = s.alvo; if (!a) return; if (!s.hora) return L.aviso('Escolha um horário.');
    const id = novoId('marc', f); itens.poe(id, 'marc', {id, prof: f.id, dia: s.dia, hora: s.hora, min: MIN, nome: a.nome, tel: a.tel || '', oque: 'Reparo', local: '', valor: a.dia ? 0 : a.valor || 0, st: '', pago: false, cob: '', rep: 1, de: a.de || ''});
    volta('Reparo marcado: ' + (s.dia === hoje() ? 'hoje' : diaCurto(s.dia)) + ' às ' + hm(s.hora) + '.'); },
  repDesmarca: el => { const x = itens.pega(el.dataset.id); if (!x || !x.rep) return; itens.tira(x.id); redesenha(); L.aviso('Reparo desmarcado'); },
  repRegra: () => { st().regra = true; redesenha(); },
  repPrazo: el => { const f = L.ficha(), n = +el.dataset.n; if (!PRAZOS.includes(n)) return; itens.poe('fer-' + f.id, 'fer', Object.assign({id: 'fer-' + f.id, prof: f.id}, itens.pega('fer-' + f.id) || {}, {prazo: n})); st().regra = false; redesenha(); L.aviso('Regra guardada: reparo sem custo até ' + n + ' dias.'); },
  repFora: () => { const s = st(); s.tela = 'form'; s.form = {nome: '', tel: '', valor: ''}; ui.ocupado = true; L.render(); topo(); },
  repFormOk: () => { const f = L.ficha(), s = st(), fo = s.form, nome = so(fo.nome, 60), tel = lerTel(fo.tel), valor = lerDin(fo.valor);
    if (!nome) { const e = L.$('#rep-nome'); if (e) e.focus(); return L.aviso('Diga de quem é o reparo.'); } if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); if (valor === null) return L.aviso('Confira o valor: só números e vírgula.');
    const dentro = noPrazo(f).find(a => chave(a.nome) === chave(nome)), q = R.conhece(f, nome, tel);
    s.alvo = dentro || {nome: q.nome, tel: q.tel || '', dia: '', oque: '', de: '', n: 0, valor: valor || 0}; s.tela = 'ver'; s.form = null; s.dia = ''; s.hora = ''; ui.ocupado = false; L.render(); topo(); if (dentro) L.aviso(primeiro(nome) + ' ainda está dentro do prazo: sem custo.'); }
});
return {nome: 'reparos', u: {noPrazo, prazo, vagas}, entrar: () => { ui.rep = null; }, tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' && s.alvo ? ver(f) : inicio(f); }};
});

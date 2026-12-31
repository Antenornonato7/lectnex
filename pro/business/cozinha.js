/* Lectnex Business · cozinha por encomenda (prévia): confeitaria. Salgados e lanches entram aqui depois.
   Aproveita a base da marmita: as receitas moram em 'fer-<profissão>' como os pratos do cardápio (marmita.js), com o que vai em cada uma.
   Encomendas: quem pediu, o que é, o dia, o valor e o sinal. A mensagem com o preço e o pedido de sinal sai pronta; quem manda é a pessoa.
   Receitas: ingredientes + embalagem + gás e tempo = custo; quanto cobra, quanto sobra e a quanto sai cada fatia.
   Preço dos ingredientes: corrigir um preço muda em todas as receitas; se subiu, fica o aviso do que ficou mais caro e quanto cobrar para sobrar o mesmo.
   Compras: a soma do que vai nas encomendas dos próximos 7 dias.
   As palavras de cada profissão vêm da ficha (f.coz). Nada daqui pede documento.
   Registros: 'ped' {dia, hora, nome, tel, itens: [[receita, quantas]], total, sinal, sp: dia em que o sinal foi pago, av: dia em que a mensagem foi mandada,
                     ent: dia da entrega, rp: 'p' recebeu o resto | 'c' ficou a receber, rv: quanto recebeu na entrega, cob}
              em 'fer-<profissão>': pratos com emb, gas e rende; subiu: [{nome, un, de, para, dia, recs: [{id, antes, depois, alvo}]}] */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaCurto, diaLongo, ehData} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, telTxt, campo, zap, apagarBloco, copiar, pixCola, ddmm} = R.u;
const P = L.mods.pedidos.u, {cfg, grava, custoIng, custoPrato, qTxt} = P;
const tem = f => !!f && f.menu.some(m => m[4] === 'encomendas'), W = f => f.coz || {};
const st = () => ui.enc || (ui.enc = {tela: '', id: null, form: null, apagar: false, entrega: false});
const sr = () => ui.rec || (ui.rec = {tela: '', id: null, k: '', form: null});
ESTADOS.enc = () => ui.enc; ESTADOS.rec = () => ui.rec;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const primeiro = n => String(n || '').trim().split(/\s+/)[0], cap = t => t.charAt(0).toUpperCase() + t.slice(1), limpo = t => t.replace(/\u00A0/g, ' ');
const pix = () => { const p = L.S.pix; return p && p.chave && p.nome && p.cidade ? p : null; };
const aba = (f, nome) => f.menu.findIndex(m => m[4] === nome), nomeAba = (f, nome) => (f.menu[aba(f, nome)] || [''])[0];
const irAba = nome => { const i = aba(L.ficha(), nome); if (i >= 0) A.tab({dataset: {i: String(i)}}); };
const hh = h => !h ? '' : +h.slice(0, 2) + 'h' + (h.slice(3) === '00' ? '' : h.slice(3));

/* ---------- encomendas ---------- */
const encs = f => doProf('ped', f).filter(p => Array.isArray(p.itens) && ehData(p.dia || ''));
const ordem = (a, b) => a.dia + (a.hora || '99') < b.dia + (b.hora || '99') ? -1 : 1;
const abertas = f => encs(f).filter(p => !p.ent).sort(ordem);
const receita = (c, id) => c.pratos.find(x => x.id === id);
const itensTxt = (c, its, w) => its.filter(i => i[1] > 0).map(i => { const r = receita(c, i[0]); return i[1] + ' ' + (r ? r.nome : w.um + ' apagada'); }).join(', ');
const valorDe = (c, its) => its.reduce((s, i) => { const r = receita(c, i[0]); return s + (r ? r.valor * i[1] : 0); }, 0);
const custoDe = (c, its) => its.reduce((s, i) => { const r = receita(c, i[0]); return s + (r ? custoPrato(c, r) * i[1] : 0); }, 0);
const sinalDe = p => p.sinal || 0, resto = p => Math.max(0, (p.total || 0) - (p.sp ? sinalDe(p) : 0));
const metade = v => v ? txtDin(Math.round(v / 200) * 100) : '';
const quando = p => (p.dia === hoje() ? 'hoje' : p.dia === mais(hoje(), 1) ? 'amanhã' : diaLongo(p.dia)) + (p.hora ? ', às ' + hh(p.hora) : '');
// a mensagem pronta: o que é, quando, o valor, o sinal e o Pix
function msg(f, p) {
  const c = cfg(f), w = W(f), px = pix(), s = sinalDe(p), fica = (p.total || 0) - s, assina = L.S.assina || (px ? px.nome : '');
  return limpo(`Oi, ${primeiro(p.nome)}! Segue a sua ${w.enc[0]}:\n` + p.itens.filter(i => i[1] > 0).map(i => { const r = receita(c, i[0]); return '- ' + i[1] + ' ' + (r ? r.nome : w.um); }).join('\n') + `\n\nEntrega: ${diaLongo(p.dia)}${p.hora ? ', às ' + hh(p.hora) : ''}.\nValor: ${fmt(p.total || 0)}.`
    + (s > 0 && !p.sp ? `\n\nPara reservar a data, o sinal é de ${fmt(s)}.` + (px ? `\nMeu Pix: ${px.chave}\n(${px.nome})` : '') + (fica > 0 ? `\n\nO restante, ${fmt(fica)}, fica para a entrega.` : '')
      : s > 0 ? `\n\nSinal de ${fmt(s)} recebido.` + (fica > 0 ? ` O restante, ${fmt(fica)}, fica para a entrega.` : '') : '') + (assina ? '\n\n' + assina : ''));
}
function inicio(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), h = hoje(), ab = abertas(f), sem = ab.filter(p => p.dia <= mais(h, 7)), tot = sem.reduce((t, p) => t + (p.total || 0), 0), semSinal = sem.filter(p => sinalDe(p) > 0 && !p.sp).length, grupos = [];
  ab.forEach(p => { const k = p.dia < h ? 'a' : p.dia; let g = grupos.find(x => x.k === k); if (!g) grupos.push(g = {k, ps: []}); g.ps.push(p); });
  const tit = k => k === 'a' ? 'Passou do dia' : k === h ? 'Hoje' : k === mais(h, 1) ? 'Amanhã, ' + diaCurto(k) : cap(diaLongo(k));
  const ent = encs(f).filter(p => p.ent).sort((a, b) => a.ent < b.ent ? 1 : -1), mes = ent.filter(p => p.ent.slice(0, 7) === h.slice(0, 7));
  const linha = p => `<button class="lin dia" data-a="encVer" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${esc(itensTxt(c, p.itens, w))}${p.hora ? ' · às ' + hh(p.hora) : ''}</small><small>${p.ent ? 'entregue em ' + ddmm(p.ent) : sinalDe(p) > 0 ? p.sp ? 'sinal pago · falta ' + fmt(resto(p)) : 'falta o sinal de ' + fmt(sinalDe(p)) : 'sem sinal'}</small></span><span class="v">${fmt(p.total || 0)} ›</span></button>`;
  return {faixa: `<p class="rot">${cap(w.enc[1])} da semana</p><p class="num">${sem.length}</p><p class="sub">${sem.length ? fmt(tot) + ' · ' + (semSinal ? semSinal + ' sem sinal' : 'sinais em dia') : ab.length ? 'a próxima é ' + quando(ab[0]) : 'nenhuma nos próximos 7 dias'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${cap(w.enc[1])}">${grupos.length ? grupos.map((g, i) => `<h2${i ? ' class="sub3"' : ''}>${esc(tit(g.k))}</h2>${g.ps.map(linha).join('')}`).join('') : `<h2>${cap(w.enc[1])}</h2><p class="peq nota">Nenhuma ${w.enc[0]} anotada. Anote a primeira: o custo, o sinal e as compras saem daí.</p>`}</section>
      ${ent.length ? `<section class="cartao" aria-label="Entregues"><h2>Entregues</h2>${ent.slice(0, 3).map(linha).join('')}<p class="peq nota">Neste mês: ${mes.length} ${mes.length === 1 ? 'entregue' : 'entregues'} · ${fmt(mes.reduce((t, p) => t + (p.total || 0), 0))}.</p></section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="encNova">Anotar ${w.enc[0]}</button>${L.tira(f)}</div>`};
}
function abrir(p) {
  const s = st(), q = {}; if (p) p.itens.forEach(i => { q[i[0]] = i[1]; });
  s.tela = 'form'; s.id = p ? p.id : null; s.apagar = false; s.entrega = false;
  s.form = {nome: p ? p.nome : '', tel: p ? telTxt(p.tel || '') : '', q, dia: p ? p.dia : '', hora: p ? p.hora || '' : '', valor: p ? txtDin(p.total || 0) : '', sinal: p ? txtDin(p.sinal || 0) : '', vMeu: !!p, sMeu: !!p};
  ui.ocupado = true; L.render(); topo();
}
// o valor acompanha as receitas e o sinal acompanha o valor, até a pessoa escrever outro
function acerta(f, fo) { const c = cfg(f); if (!fo.vMeu) fo.valor = txtDin(valorDe(c, c.pratos.map(p => [p.id, fo.q[p.id] || 0]))); if (!fo.sMeu) fo.sinal = metade(lerDin(fo.valor)); }
function form(f) {
  const s = st(), fo = s.form, c = cfg(f), w = W(f), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]), nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="encInicio">‹ ${esc(nomeAba(f, 'encomendas'))}</button><p class="rot">${s.id ? 'Corrigir a ' + w.enc[0] : cap(w.enc[0]) + ' nova'}</p><p class="num txt">${esc(so(fo.nome, 24)) || 'Para quem?'}</p><p class="sub">${its.length ? esc(itensTxt(c, its, w)) : 'escolha o que vai'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para quem"><datalist id="enc-nomes">${nomes.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      ${campo('enc', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'enc-nomes'})}${campo('enc', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="O que vai"><h2>O que vai</h2>${c.pratos.map(p => `<div class="passo"><span><b>${esc(p.nome)}</b><small class="peq">${fmt(p.valor)}</small></span><span class="pm curto"><button data-a="encPasso" data-id="${esc(p.id)}" data-d="-1" aria-label="Menos ${esc(p.nome)}">−</button><b>${fo.q[p.id] || 0}</b><button data-a="encPasso" data-id="${esc(p.id)}" data-d="1" aria-label="Mais ${esc(p.nome)}">+</button></span></div>`).join('')}</section>
      <section class="cartao" aria-label="Quando entrega"><h2>Quando entrega</h2>${campo('enc', 'dia', 'Dia', fo.dia, {tipo: 'date'})}${campo('enc', 'hora', 'Hora, se já combinou', fo.hora, {tipo: 'time'})}</section>
      <section class="cartao" aria-label="Valor e sinal"><h2>Valor e sinal</h2>${campo('enc', 'valor', 'Valor da ' + w.enc[0], fo.valor, {modo: 'decimal', ex: '180'})}${campo('enc', 'sinal', 'Sinal para reservar a data', fo.sinal, {modo: 'decimal', ex: '90', fim: 1})}
        <p class="peq nota">O valor vem das ${esc(w.uns)} e o sinal já vem na metade. Combinou outro? É só mudar. Sem sinal: deixe em branco.</p>${s.id ? apagarBloco(s, 'esta ' + w.enc[0], 'encApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="encSalvar">Guardar a ${w.enc[0]}</button></div>`};
}
function ver(f) {
  const s = st(), p = itens.pega(s.id); if (!p || !Array.isArray(p.itens)) { s.tela = ''; return inicio(f); }
  const c = cfg(f), w = W(f), h = hoje(), sn = sinalDe(p), r = resto(p), custo = custoDe(c, p.itens), sobra = (p.total || 0) - custo, m = msg(f, p), px = pix(), pede = sn > 0 && !p.sp, entregando = s.entrega && !p.ent && r > 0;
  const estado = p.ent ? `Entregue em ${ddmm(p.ent)}. ` + (p.rp === 'c' ? `${fmt(p.total - (p.sp ? sn : 0))} ficaram em ${f.cob.titulo}.` : 'Recebido tudo.')
    : sn > 0 ? p.sp ? `Sinal de ${fmt(sn)} pago em ${ddmm(p.sp)}. ` + (r ? `Falta receber ${fmt(r)} na entrega.` : 'Está tudo pago.') : `Sinal de ${fmt(sn)}: ainda não pagou.` + (p.av ? ` Mensagem mandada em ${ddmm(p.av)}.` : '') : `Sem sinal: ${fmt(r)} na entrega.` + (p.av ? ` Mensagem mandada em ${ddmm(p.av)}.` : '');
  const mandar = pede && p.av !== h || !sn && !p.av, pri = entregando ? `<button class="pri" data-a="encRecebi">Recebi os ${fmt(r)}</button>`
    : p.ent ? `<button class="pri" data-a="encInicio">Voltar para ${esc(nomeAba(f, 'encomendas'))}</button>`
    : mandar ? `<a class="pri" href="${esc(zap(p.tel, m))}" target="_blank" rel="noopener" data-a="encMandou" data-id="${esc(p.id)}">${pede ? 'Mandar preço e pedir sinal' : 'Mandar o preço'}</a>`
    : pede ? `<button class="pri" data-a="encSinal">O sinal foi pago</button>` : `<button class="pri" data-a="encEntregar">Entreguei</button>`;
  return {compacta: true, faixa: `<button class="volta" data-a="encInicio">‹ ${esc(nomeAba(f, 'encomendas'))}</button><p class="rot">${cap(w.enc[0])} · ${esc(p.nome)}</p><p class="num">${fmt(p.total || 0)}</p><p class="sub">${p.ent ? 'entregue em ' + ddmm(p.ent) : 'para ' + quando(p)}</p>`,
    corpo: `<div class="lado">${entregando ? `<section class="cartao" aria-label="Entrega"><h2>Entrega</h2><p class="estado">Falta receber ${fmt(r)}. Recebeu agora?</p><button class="sec larga" data-a="encFica">Ficou para depois: pôr em ${esc(f.cob.titulo)}</button><button class="link" data-a="encEntregaNao">Ainda não entreguei</button></section>` : ''}
      <section class="cartao" aria-label="A ${w.enc[0]}"><h2>A ${w.enc[0]}</h2>${p.itens.filter(i => i[1] > 0).map(i => { const x = receita(c, i[0]); return `<div class="lin"><span><b>${i[1]} ${esc(x ? x.nome : w.um + ' apagada')}</b></span><span class="v">${x ? fmt(x.valor * i[1]) : ''}</span></div>`; }).join('')}
        ${custo ? `<div class="lin"><span><b>Custa para fazer</b></span><span class="v">${fmt(custo)}</span></div><div class="lin tot${sobra < 0 ? ' neg' : ''}"><span>${sobra < 0 ? 'Falta' : 'Sobra'}</span><span class="v">${fmt(Math.abs(sobra))}</span></div>` : `<p class="peq nota">Diga em ${esc(nomeAba(f, 'receitas'))} o que vai em cada ${w.um}: eu mostro quanto sobra nesta ${w.enc[0]}.</p>`}</section>
      <section class="cartao" aria-label="Sinal e mensagem"><h2>${p.ent ? 'Como ficou' : 'Sinal e mensagem'}</h2><p class="estado" id="enc-estado">${esc(estado)}</p>
        ${p.ent ? `<button class="link" data-a="encDesfaz">Não entreguei ainda: desfazer</button>` : `<p class="msg" id="enc-msg">${esc(m)}</p><button class="sec larga" data-a="encCopiar">Copiar a mensagem</button>
        ${px && pede ? `<button class="sec larga" data-a="encPix">Copiar o Pix copia e cola, com o valor do sinal</button>` : ''}${px ? '' : `<p class="peq nota">Sem Pix guardado, a mensagem vai sem a chave. Guarde o seu em ${esc(f.cob.titulo)}.</p>`}
        ${pede && mandar ? `<button class="sec larga" data-a="encSinal">O sinal foi pago</button>` : ''}${pede && !mandar ? `<a class="sec larga" href="${esc(zap(p.tel, m))}" target="_blank" rel="noopener" data-a="encMandou" data-id="${esc(p.id)}">Mandar a mensagem de novo</a>` : ''}
        ${sn > 0 && p.sp ? `<button class="link" data-a="encSinal">O sinal não foi pago: desfazer</button>` : ''}`}</section>
      ${p.ent ? '' : `<section class="cartao" aria-label="Mudar">${mandar || pede ? `<button class="sec larga" data-a="encEntregar">Entreguei</button>` : ''}<button class="sec larga" data-a="encEditar">Corrigir a ${w.enc[0]}</button></section>`}</div>
      <div class="acoes">${pri}</div>`};
}
// o que entrou no dia: os sinais pagos e o que foi recebido nas entregas
function doDia(f, dia) {
  if (!tem(f)) return null; const w = W(f), es = encs(f), ent = es.filter(p => p.ent === dia), sin = es.filter(p => p.sp === dia).reduce((t, p) => t + sinalDe(p), 0), rec = ent.filter(p => p.rp === 'p').reduce((t, p) => t + (p.rv || 0), 0);
  if (!ent.length && !sin) return null;
  return {ent: sin + rec, qtd: ent.length, txt: (ent.length ? ent.length + ' ' + w.enc[ent.length === 1 ? 0 : 1] + (ent.length === 1 ? ' entregue' : ' entregues') : '') + (sin ? (ent.length ? ' e ' : '') + fmt(sin) + ' de sinal' : '')};
}
// para o "Para hoje": o que entrega hoje, o sinal que falta de amanhã e o ingrediente que subiu
function paraHoje(f) {
  if (!tem(f)) return []; const c = cfg(f), w = W(f), h = hoje(), am = mais(h, 1), ab = abertas(f), r = [];
  ab.filter(p => p.dia <= h).forEach(p => r.push({g: 'Entregar', t: (p.dia < h ? 'Passou do dia · ' : 'Entregar hoje · ') + primeiro(p.nome), s: itensTxt(c, p.itens, w) + (p.hora ? ' · às ' + hh(p.hora) : '') + (resto(p) ? ' · falta receber ' + fmt(resto(p)) : ''), rot: 'Ver', a: 'encVer', id: p.id}));
  ab.filter(p => p.dia === am && sinalDe(p) > 0 && !p.sp).forEach(p => r.push({g: 'Cobrar', t: primeiro(p.nome) + ' ainda não pagou o sinal', s: 'entrega amanhã · sinal de ' + fmt(sinalDe(p)), rot: 'Pedir', href: zap(p.tel, msg(f, p)), a: 'encMandou', id: p.id}));
  (c.subiu || []).forEach(a => { const n = a.recs.filter(x => receita(c, x.id)).length; if (n) r.push({g: 'Preço', t: a.nome + ' subiu', s: n + ' ' + (n === 1 ? w.um + ' ' + w.cara[0] : w.uns + ' ' + w.cara[1]), rot: 'Ver', a: 'hjAba', id: 'receitas'}); });
  return r;
}

/* ---------- receitas: custo, preço e o ingrediente que subiu ---------- */
const unTxt = un => un === 'un' ? 'a unidade' : 'o quilo';
const chave = g => g[0].toLowerCase() + '|' + g[2];
const ings = c => { const m = new Map(); c.pratos.forEach(p => p.ing.forEach(g => { const k = chave(g), a = m.get(k) || {k, nome: g[0], un: g[2], preco: 0, em: new Set()}; a.em.add(p.id); a.preco = Math.max(a.preco, g[3]); m.set(k, a); })); return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); };
function custoCartao(c, p, w) {
  const ing = p.ing.reduce((s, i) => s + custoIng(i), 0), custo = custoPrato(c, p), sobra = p.valor - custo, partes = [[w.partes[0], ing], [w.partes[1], p.emb || 0], [w.partes[2], p.gas || 0]].map((x, i) => x.concat(w.cores[i])).filter(x => x[1] > 0);
  if (!custo) return `<section class="cartao" aria-label="Custo e preço"><h2>Custo e preço</h2><p class="peq nota">Falta dizer o que vai nesta ${w.um}. Com os ingredientes, a embalagem e o gás, eu mostro quanto custa e quanto sobra.</p></section>`;
  return `<section class="cartao" aria-label="Custo e preço"><h2>Custo e preço</h2><div class="barra alta">${partes.map(x => `<i style="width:${(x[1] / custo * 100).toFixed(1)}%;background:${x[2]}"></i>`).join('')}</div><div class="leg um">${partes.map(x => `<span><i style="background:${x[2]}"></i>${x[0]}<b>${fmt(x[1])}</b></span>`).join('')}</div>
    <div class="lin tot"><span>Custa para fazer</span><span class="v">${fmt(custo)}</span></div><div class="lin"><span><b>Você cobra</b></span><span class="v">${fmt(p.valor)}</span></div><div class="lin tot${sobra < 0 ? ' neg' : ''}"><span>${sobra < 0 ? 'Falta' : 'Sobra'}</span><span class="v">${fmt(Math.abs(sobra))}</span></div>
    ${p.rende ? `<p class="peq nota" id="rec-rende">Rende ${p.rende} ${w.rende[p.rende === 1 ? 0 : 1]}: cada uma custa ${fmt(custo / p.rende)} e sai a ${fmt(p.valor / p.rende)}.</p>` : ''}${sobra < 0 ? `<p class="estado">Do jeito que está, cada ${w.um} dá prejuízo. Confira os preços ou cobre mais.</p>` : ''}</section>`;
}
const alerta = (c, w, a, i) => { const rs = a.recs.map(x => [x, receita(c, x.id)]).filter(x => x[1]); return !rs.length ? '' : `<section class="cartao" aria-label="Subiu: ${esc(a.nome)}"><h2>Subiu <span class="chip al">${esc(a.nome)}</span></h2><p class="estado">${esc(a.nome)} subiu de ${fmt(a.de)} para ${fmt(a.para)} ${unTxt(a.un)}.</p>
  ${rs.map(([x, p]) => { const ja = p.valor >= x.alvo; return `<div class="lin"><span><b>${esc(p.nome)}</b><small>custava ${fmt(x.antes)}, agora custa ${fmt(x.depois)}</small><small>${ja ? 'você já cobra ' + fmt(p.valor) : 'para sobrar o mesmo, cobre ' + fmt(x.alvo)}</small></span></div>${ja ? '' : `<button class="sec larga" data-a="recCobrar" data-i="${i}" data-id="${esc(p.id)}">Passar para ${fmt(x.alvo)}</button>`}`; }).join('')}
  <button class="link" data-a="recEntendi" data-i="${i}">Entendi</button></section>`; };
function receitas(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), ig = ings(c), n = c.pratos.length, i = aba(f, 'receitas');
  return {faixa: `<p class="rot">${esc(f.menu[i][0])}</p><p class="num">${n}</p><p class="sub">${n === 1 ? w.um : w.uns} · o custo, o preço e quanto sobra</p>${svg(f.menu[i][1], 'motivo')}`,
    corpo: `<div class="lado">${(c.subiu || []).map((a, k) => alerta(c, w, a, k)).join('')}
      <section class="cartao" aria-label="${esc(f.menu[i][0])}"><h2>${esc(f.menu[i][0])}</h2>${c.pratos.map(p => { const k = custoPrato(c, p); return `<button class="lin dia" data-a="recVer" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${k ? 'custa ' + fmt(k) + ' · ' + (p.valor - k < 0 ? 'falta ' : 'sobra ') + fmt(Math.abs(p.valor - k)) : 'falta dizer o que vai'}</small></span><span class="v">${fmt(p.valor)} ›</span></button>`; }).join('')}</section>
      ${ig.length ? `<section class="cartao" aria-label="Preço dos ingredientes"><h2>Preço dos ingredientes</h2>${ig.map(x => `<button class="lin dia" data-a="recPreco" data-k="${esc(x.k)}"><span><b>${esc(x.nome)}</b><small>em ${x.em.size} ${x.em.size === 1 ? w.um : w.uns}</small></span><span class="v">${fmt(x.preco)} ›</span></button>`).join('')}
        <p class="peq nota">Subiu no mercado? Toque e corrija: o preço muda em todas as ${w.uns} e eu aviso o que ficou mais caro.</p></section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="carNovo">Pôr ${w.um}</button></div>`};
}
function recVer(f) {
  const s = sr(), c = cfg(f), w = W(f), p = receita(c, s.id); if (!p) { s.tela = ''; return receitas(f); }
  const k = custoPrato(c, p);
  return {compacta: true, faixa: `<button class="volta" data-a="recLista">‹ ${esc(nomeAba(f, 'receitas'))}</button><p class="rot">${cap(w.um)}</p><p class="num txt">${esc(p.nome)}</p><p class="sub">cobra ${fmt(p.valor)}${k ? ' · ' + (p.valor - k < 0 ? 'falta ' : 'sobra ') + fmt(Math.abs(p.valor - k)) : ''}</p>`,
    corpo: `<div class="lado">${custoCartao(c, p, w)}${p.ing.length ? `<section class="cartao" aria-label="${esc(w.cada)}"><h2>${esc(w.cada)}</h2>${p.ing.map(g => `<div class="lin"><span><b>${esc(g[0])}</b><small>${qTxt(g[1], g[2])} · ${fmt(g[3])} ${unTxt(g[2])}</small></span><span class="v">${fmt(custoIng(g))}</span></div>`).join('')}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="carAbrir" data-id="${esc(p.id)}">${esc(w.corrigir)}</button></div>`};
}
function recPreco(f) {
  const s = sr(), c = cfg(f), w = W(f), x = ings(c).find(y => y.k === s.k); if (!x) { s.tela = ''; return receitas(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="recLista">‹ ${esc(nomeAba(f, 'receitas'))}</button><p class="rot">Preço de hoje</p><p class="num txt">${esc(so(x.nome, 28))}</p><p class="sub">em ${x.em.size} ${x.em.size === 1 ? w.um : w.uns} · está ${fmt(x.preco)} ${unTxt(x.un)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Preço">${campo('rec', 'preco', x.un === 'un' ? 'Preço da unidade' : 'Preço do quilo', s.form.preco, {modo: 'decimal', fim: 1})}<p class="peq nota">Vale para todas as ${w.uns} que levam ${esc(x.nome.toLowerCase())}.</p></section></div>
      <div class="acoes"><button class="pri" data-a="recPrecoSalvar">Guardar o preço</button></div>`};
}

/* ---------- compras: o que vai nas encomendas dos próximos 7 dias ---------- */
function lista(f) {
  const c = cfg(f), h = hoje(), es = abertas(f).filter(p => p.dia <= mais(h, 7)), m = new Map();
  es.forEach(p => p.itens.forEach(i => { const r = receita(c, i[0]); if (!r || !i[1]) return; r.ing.concat(c.base).forEach(g => { const k = chave(g), a = m.get(k) || {nome: g[0], un: g[2], q: 0, custo: 0}; a.q += g[1] * i[1]; a.custo += custoIng(g) * i[1]; m.set(k, a); }); }));
  const tm = c.tem.dia === h ? c.tem.nomes : [];
  return {es, cs: [...m.values()].map(x => Object.assign(x, {tem: tm.includes(x.nome.toLowerCase())})).sort((a, b) => b.custo - a.custo)};
}
function comprasTela(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), {es, cs} = lista(f), n = es.length, falta = cs.filter(x => !x.tem), comprar = falta.reduce((t, x) => t + x.custo, 0), i = aba(f, 'aComprar'), ate = diaCurto(mais(hoje(), 7));
  const txt = `Compras para ${n} ${w.enc[n === 1 ? 0 : 1]} (até ${ate}):\n` + falta.map(x => '- ' + x.nome + ': ' + qTxt(x.q, x.un)).join('\n');
  return {faixa: `<p class="rot">Compras da semana</p><p class="num">${fmt(Math.round(comprar / 100) * 100)}</p><p class="sub">${n ? 'para ' + n + ' ' + w.enc[n === 1 ? 0 : 1] + ' até ' + ate : 'sem ' + w.enc[1] + ' nos próximos 7 dias'}</p>${svg(f.menu[i][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lista de compras"><h2>Lista de compras</h2>
        ${cs.length ? cs.map(x => `<button class="lin ckb${x.tem ? ' f' : ''}" data-a="cozTenho" data-n="${esc(x.nome.toLowerCase())}" aria-pressed="${x.tem ? 'true' : 'false'}"><span><b>${esc(x.nome)}</b><small>${qTxt(x.q, x.un)}</small></span><span class="v">${x.tem ? 'tenho' : fmt(Math.round(x.custo / 100) * 100)}</span></button>`).join('') + `<p class="peq nota">Toque no que você já tem em casa: sai da conta de hoje. A lista soma o que vai em cada ${w.um}, vezes as ${w.enc[1]} dos próximos 7 dias.</p>`
          : `<p class="peq nota">${!n ? 'Sem ' + w.enc[1] + ' nos próximos 7 dias, não há o que comprar.' : 'Falta dizer o que vai em cada ' + w.um + '. Com isso, a lista sai com o peso e o custo de cada coisa.'}</p>${n ? `<button class="sec larga" data-a="cozAba" data-id="receitas">Abrir ${esc(nomeAba(f, 'receitas'))}</button>` : ''}`}</section></div>
      <div class="acoes">${falta.length ? `<a class="pri" href="${esc(zap('', txt))}" target="_blank" rel="noopener">Mandar a lista para o meu WhatsApp</a>` : `<button class="pri" data-a="cozAba" data-id="encomendas">Ver as ${w.enc[1]}</button>`}</div>`};
}

/* ---------- ações ---------- */
const paraInicio = msg => { const s = st(); s.tela = ''; s.id = null; s.form = null; s.apagar = false; s.entrega = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraVer = (id, msg) => { const s = st(); s.tela = 'ver'; s.id = id; s.form = null; s.apagar = false; s.entrega = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const muda = (p, m) => itens.poe(p.id, 'ped', Object.assign({}, p, m));
const atual = () => { const p = itens.pega(st().id); return p && Array.isArray(p.itens) ? p : null; };
function entrega(f, p, rp) {
  const r = resto(p), w = W(f); let cob = '';
  if (rp === 'c' && r > 0) cob = R.criar(f, {nome: p.nome, tel: p.tel, valor: r, motivo: cap(w.enc[0]) + ' de ' + ddmm(p.dia), dia: hoje()});
  muda(p, {ent: hoje(), rp: r > 0 ? rp : 'p', rv: rp === 'p' ? r : 0, cob});
  paraVer(p.id, 'Entregue. ' + (!r ? 'Estava tudo pago.' : rp === 'p' ? fmt(r) + ' entram no fechar o dia de hoje.' : fmt(r) + ' ficaram em ' + f.cob.titulo + '.'));
}
Object.assign(A, {
  encInicio: () => paraInicio(),
  encNova: () => abrir(null),
  encVer: el => { const f = L.ficha(), i = aba(f, 'encomendas'), p = itens.pega(el.dataset.id); if (!p || i < 0) return; if (ui.tab !== i) A.tab({dataset: {i: String(i)}}); paraVer(p.id); },
  encEditar: () => { const p = atual(); if (p) abrir(p); },
  encPasso: el => { const fo = st().form; if (!fo) return; fo.q[el.dataset.id] = Math.max(0, Math.min(99, (fo.q[el.dataset.id] || 0) + (+el.dataset.d || 0))); acerta(L.ficha(), fo); redesenha(); },
  encSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, c = cfg(f), w = W(f); if (!fo) return;
    const nome = so(fo.nome, 60), tel = lerTel(fo.tel), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]), ant = s.id && itens.pega(s.id), valor = lerDin(fo.valor), sinal = lerDin(fo.sinal), hora = String(fo.hora || '').trim(), foco = id => { const e = L.$(id); if (e) e.focus(); };
    if (!nome) { foco('#enc-nome'); return L.aviso('Diga de quem é a ' + w.enc[0] + '.'); }
    if (tel === null) { foco('#enc-tel'); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    if (!its.length) return L.aviso('Escolha pelo menos uma ' + w.um + '.');
    if (!ehData(fo.dia || '')) { foco('#enc-dia'); return L.aviso('Diga o dia da entrega.'); }
    if (!ant && fo.dia < hoje()) { foco('#enc-dia'); return L.aviso('Esse dia já passou. Confira o dia da entrega.'); }
    if (hora && !/^\d\d:\d\d$/.test(hora)) { foco('#enc-hora'); return L.aviso('Confira a hora da entrega.'); }
    if (valor === null || !(valor > 0)) { foco('#enc-valor'); return L.aviso('Diga o valor da ' + w.enc[0] + ', só com números e vírgula.'); }
    if (sinal === null || sinal > valor) { foco('#enc-sinal'); return L.aviso(sinal === null ? 'Confira o sinal: só números e vírgula.' : 'O sinal não pode ser maior que o valor.'); }
    const q = R.conhece(f, nome, tel), id = s.id || novoId('ped', f);
    itens.poe(id, 'ped', Object.assign({id, prof: f.id, sp: '', av: '', ent: '', rp: '', rv: 0, cob: ''}, ant, {dia: fo.dia, hora, nome: q.nome, tel: q.tel, itens: its, total: valor, sinal: sinal || 0}, sinal ? {} : {sp: ''}));
    paraVer(id, cap(w.enc[0]) + ' guardada. A mensagem com o preço' + (sinal ? ' e o sinal' : '') + ' já está pronta.');
  },
  encApagar: () => { st().apagar = true; redesenha(); }, encApagarNao: () => { st().apagar = false; redesenha(); },
  encApagarSim: () => { const p = atual(); if (p) itens.tira(p.id); paraInicio(cap(W(L.ficha()).enc[0]) + ' apagada'); },
  // o link abre o WhatsApp; aqui só fica anotado o dia em que a mensagem foi mandada
  encMandou: el => { const p = itens.pega(el.dataset.id || st().id); if (!p) return; muda(p, {av: hoje()}); if (st().tela === 'ver') redesenha(); else L.render();
    L.aviso(sinalDe(p) > 0 && !p.sp ? 'Anotado: mensagem mandada hoje. Quando o sinal cair, toque em “O sinal foi pago”.' : 'Anotado: mensagem mandada hoje.'); },
  encCopiar: () => { const p = atual(); if (p) copiar(msg(L.ficha(), p), 'Mensagem copiada'); },
  encPix: () => { const p = atual(), px = pix(); if (p && px) copiar(pixCola(px, sinalDe(p)), 'Pix copiado, já com o valor do sinal. Cole em uma mensagem só dele.'); },
  encSinal: () => { const p = atual(); if (!p || !sinalDe(p)) return; muda(p, {sp: p.sp ? '' : hoje()}); redesenha(); L.aviso(p.sp ? 'Sinal voltou para “ainda não pagou”.' : 'Sinal de ' + fmt(sinalDe(p)) + ' anotado: entra no fechar o dia de hoje.'); },
  encEntregar: () => { const p = atual(); if (!p || p.ent) return; if (resto(p) > 0) { st().entrega = true; L.render(); topo(); } else entrega(L.ficha(), p, 'p'); },
  encEntregaNao: () => { st().entrega = false; redesenha(); },
  encRecebi: () => { const p = atual(); if (p && !p.ent) entrega(L.ficha(), p, 'p'); },
  encFica: () => { const p = atual(); if (p && !p.ent) entrega(L.ficha(), p, 'c'); },
  encDesfaz: () => { const p = atual(); if (!p || !p.ent) return; const k = p.cob && itens.pega(p.cob); if (k && !k.pago) itens.tira(k.id); muda(p, {ent: '', rp: '', rv: 0, cob: ''}); redesenha(); L.aviso('Voltou para as ' + W(L.ficha()).enc[1] + ' por entregar.'); },
  cozAba: el => irAba(el.dataset.id),
  cozTenho: el => { const f = L.ficha(), c = cfg(f), h = hoje(), n = el.dataset.n, nomes = c.tem.dia === h ? c.tem.nomes.slice() : [], i = nomes.indexOf(n); if (i >= 0) nomes.splice(i, 1); else nomes.push(n); grava(f, {tem: {dia: h, nomes: nomes.slice(0, 80)}}); redesenha(); },
  recLista: () => { ui.rec = null; ui.ocupado = false; L.render(); topo(); },
  recVer: el => { const s = sr(); s.tela = 'ver'; s.id = el.dataset.id; s.form = null; ui.ocupado = false; L.render(); topo(); },
  recPreco: el => { const s = sr(), x = ings(cfg(L.ficha())).find(y => y.k === el.dataset.k); if (!x) return; s.tela = 'preco'; s.k = x.k; s.form = {preco: txtDin(x.preco)}; ui.ocupado = true; L.render(); topo(); const e = L.$('#rec-preco'); if (e) { e.focus(); e.select(); } },
  // o preço novo vale em todas as receitas; se subiu, fica o aviso do que ficou mais caro e de quanto cobrar para sobrar o mesmo
  recPrecoSalvar: () => {
    const f = L.ficha(), s = sr(), c = cfg(f), w = W(f), x = ings(c).find(y => y.k === s.k), novo = lerDin(s.form ? s.form.preco : ''); if (!x) return;
    if (novo === null || !(novo > 0)) { const e = L.$('#rec-preco'); if (e) e.focus(); return L.aviso('Diga o preço, só com números e vírgula.'); }
    const antes = {}; c.pratos.forEach(p => { antes[p.id] = custoPrato(c, p); });
    const pratos = c.pratos.map(p => Object.assign({}, p, {ing: p.ing.map(g => chave(g) === x.k ? [g[0], g[1], g[2], novo] : g)})), c2 = Object.assign({}, c, {pratos});
    const recs = pratos.filter(p => custoPrato(c2, p) > antes[p.id] + 0.5).map(p => ({id: p.id, antes: Math.round(antes[p.id]), depois: Math.round(custoPrato(c2, p)), alvo: Math.ceil((p.valor + custoPrato(c2, p) - antes[p.id]) / 100) * 100}));
    let subiu = (c.subiu || []).slice();
    if (recs.length) { const ja = subiu.find(a => a.nome.toLowerCase() + '|' + a.un === x.k);   // subiu de novo antes do "Entendi": a conta continua a partir do primeiro preço
      if (ja) recs.forEach(r => { const o = ja.recs.find(y => y.id === r.id); if (o) { r.antes = o.antes; r.alvo = Math.max(r.alvo, o.alvo); } });
      subiu = subiu.filter(a => a !== ja).concat([{nome: x.nome, un: x.un, de: ja ? ja.de : x.preco, para: novo, dia: hoje(), recs}]).slice(-6); }
    grava(f, {pratos, subiu}); ui.rec = null; ui.ocupado = false; L.render(); topo();
    L.aviso(recs.length ? x.nome + ' subiu: ' + recs.length + ' ' + (recs.length === 1 ? w.um + ' ' + w.cara[0] : w.uns + ' ' + w.cara[1]) + '.' : 'Preço guardado em ' + x.em.size + ' ' + (x.em.size === 1 ? w.um : w.uns) + '.');
  },
  recCobrar: el => { const f = L.ficha(), c = cfg(f), a = (c.subiu || [])[+el.dataset.i], x = a && a.recs.find(y => y.id === el.dataset.id), p = x && receita(c, x.id); if (!p) return;
    grava(f, {pratos: c.pratos.map(y => y.id === p.id ? Object.assign({}, y, {valor: x.alvo}) : y)}); redesenha(); L.aviso(p.nome + ' passa a ' + fmt(x.alvo) + ' nas próximas ' + W(f).enc[1] + '.'); },
  recEntendi: el => { const f = L.ficha(), c = cfg(f), i = +el.dataset.i; grava(f, {subiu: (c.subiu || []).filter((a, k) => k !== i)}); redesenha(); }
});
// o valor escrito à mão deixa de seguir as receitas; o sinal segue o valor até ser escrito também
document.addEventListener('input', ev => { const e = ev.target, fo = ui.enc && ui.enc.form; if (!fo) return;
  if (e.id === 'enc-valor') { fo.vMeu = true; if (!fo.sMeu) { fo.sinal = metade(lerDin(e.value)); const q = L.$('#enc-sinal'); if (q) q.value = fo.sinal; } } else if (e.id === 'enc-sinal') fo.sMeu = true; });

return [
  {nome: 'encomendas', entrar: () => { if (ui.enc) { ui.enc.tela = ''; ui.enc.form = null; ui.enc.id = null; ui.enc.entrega = false; } }, u: {tem, paraHoje, msg},
    tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? ver(f) : inicio(f); }, doDia},
  {nome: 'receitas', entrar: () => { ui.rec = null; },
    tela: f => { const s = sr(); return ui.car && ui.car.tela === 'prato' && ui.car.form ? P.pratoForm(f) : s.tela === 'ver' ? recVer(f) : s.tela === 'preco' && s.form ? recPreco(f) : receitas(f); }},
  {nome: 'aComprar', tela: comprasTela}
];
});

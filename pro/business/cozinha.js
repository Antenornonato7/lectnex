/* Lectnex Business · cozinha (prévia): confeitaria e salgados por encomenda; lanches com a venda na hora (no fim do arquivo).
   Aproveita a base da marmita: as receitas moram em 'fer-<profissão>' como os pratos do cardápio (marmita.js), com o que vai em cada uma.
   Encomendas: quem pediu, o que é, o dia, o valor e o sinal. A mensagem com o preço e o pedido de sinal sai pronta; quem manda é a pessoa.
   Receitas: ingredientes + embalagem + gás e tempo = custo; quanto cobra, quanto sobra e a quanto sai cada fatia.
   Preço dos ingredientes: corrigir um preço muda em todas as receitas; se subiu, fica o aviso do que ficou mais caro e quanto cobrar para sobrar o mesmo.
   Compras: a soma do que vai nas encomendas dos próximos 7 dias.
   Salgados: o preço é do cento e o pedido é em unidades (f.coz.por = 100). Produção: a que horas começar a fritar para entregar no horário,
   pela quantidade, por quantos frita por vez e em quantos minutos; começada a produção, cada fritada pronta é um toque.
   As palavras de cada profissão vêm da ficha (f.coz); masc = palavras no masculino (o pedido, o salgado). Nada daqui pede documento.
   Registros: 'ped' {dia, hora, nome, tel, itens: [[receita, quantas]], total, sinal, sp: dia em que o sinal foi pago, av: dia em que a mensagem foi mandada,
                     ent: dia da entrega, rp: 'p' recebeu o resto | 'c' ficou a receber, rv: quanto recebeu na entrega, cob}
              em 'fer-<profissão>': pratos com emb, gas e rende; subiu: [{nome, un, de, para, dia, recs: [{id, antes, depois, alvo}]}];
                     frit: {por: quantos frita por vez, min: minutos de cada fritada, folga: minutos para embalar e levar}; prod: {dia, ini, feitas, fim} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaCurto, diaLongo, ehData} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, telTxt, campo, zap, apagarBloco, copiar, pixCola, ddmm} = R.u;
const P = L.mods.pedidos.u, {cfg, grava, custoIng, custoPrato, qTxt} = P;
const tem = f => !!f && f.menu.some(m => m[4] === 'encomendas'), W = f => f.coz || {};
const o = (w, fem, masc) => w.masc ? masc : fem, por = w => w.por || 1, val = (w, r, n) => Math.round(r.valor * n / por(w));   // o gênero das palavras; o preço por lote (o cento)
const lotesTxt = (w, n) => { const k = n / por(w); return k === 0.5 ? 'meio ' + w.lotes[0] : k.toLocaleString('pt-BR', {maximumFractionDigits: 2}) + ' ' + w.lotes[k === 1 ? 0 : 1]; };
const unid = p => p.itens.reduce((t, i) => t + (i[1] || 0), 0), unTxt2 = (w, n) => n + ' ' + w.unid[n === 1 ? 0 : 1];
const VL = () => L.mods.valeu && L.mods.valeu.u;   // quanto sobrou e quanto deu por hora (valeu.js)
const st = () => ui.enc || (ui.enc = {tela: '', id: null, form: null, apagar: false, entrega: false});
const sr = () => ui.rec || (ui.rec = {tela: '', id: null, k: '', form: null});
const sp = () => ui.prod || (ui.prod = {tela: '', q: null, form: null});
ESTADOS.enc = () => ui.enc; ESTADOS.rec = () => ui.rec; ESTADOS.prod = () => ui.prod;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const primeiro = n => String(n || '').trim().split(/\s+/)[0], cap = t => t.charAt(0).toUpperCase() + t.slice(1), limpo = t => t.replace(/\u00A0/g, ' ');
const pix = () => { const p = L.S.pix; return p && p.chave && p.nome && p.cidade ? p : null; };
const aba = (f, nome) => f.menu.findIndex(m => m[4] === nome), nomeAba = (f, nome) => (f.menu[aba(f, nome)] || [''])[0];
const irAba = nome => { const i = aba(L.ficha(), nome); if (i >= 0) A.tab({dataset: {i: String(i)}}); };
const hh = h => !h ? '' : +h.slice(0, 2) + 'h' + (h.slice(3) === '00' ? '' : h.slice(3));
// onde moram as receitas: na aba própria ou, sem ela, dentro da Produção (salgados)
const temRec = f => aba(f, 'receitas') >= 0, ondeRec = f => temRec(f) ? nomeAba(f, 'receitas') : nomeAba(f, 'producao'), voltaRec = f => temRec(f) ? nomeAba(f, 'receitas') : W(f).listaVolta || W(f).uns;

/* ---------- encomendas ---------- */
const encs = f => doProf('ped', f).filter(p => Array.isArray(p.itens) && ehData(p.dia || ''));
const ordem = (a, b) => a.dia + (a.hora || '99') < b.dia + (b.hora || '99') ? -1 : 1;
const abertas = f => encs(f).filter(p => !p.ent).sort(ordem);
const receita = (c, id) => c.pratos.find(x => x.id === id);
const itensTxt = (c, its, w) => its.filter(i => i[1] > 0).map(i => { const r = receita(c, i[0]); return i[1] + ' ' + (r ? r.nome : w.um + o(w, ' apagada', ' apagado')); }).join(', ');
const valorDe = (c, its, w) => its.reduce((s, i) => { const r = receita(c, i[0]); return s + (r ? val(w, r, i[1]) : 0); }, 0);
const custoDe = (c, its, w) => its.reduce((s, i) => { const r = receita(c, i[0]); return s + (r ? custoPrato(c, r) * i[1] / por(w) : 0); }, 0);
const sinalDe = p => p.sinal || 0, resto = p => Math.max(0, (p.total || 0) - (p.sp ? sinalDe(p) : 0));
const metade = v => v ? txtDin(Math.round(v / 200) * 100) : '';
const quando = p => (p.dia === hoje() ? 'hoje' : p.dia === mais(hoje(), 1) ? 'amanhã' : diaLongo(p.dia)) + (p.hora ? ', às ' + hh(p.hora) : '');
// a mensagem pronta: o que é, quando, o valor, o sinal e o Pix
function msg(f, p) {
  const c = cfg(f), w = W(f), px = pix(), s = sinalDe(p), fica = (p.total || 0) - s, assina = L.S.assina || (px ? px.nome : '');
  return limpo(`Oi, ${primeiro(p.nome)}! Segue ${o(w, 'a sua', 'o seu')} ${w.enc[0]}:\n` + p.itens.filter(i => i[1] > 0).map(i => { const r = receita(c, i[0]); return '- ' + i[1] + ' ' + (r ? r.nome : w.um); }).join('\n') + (w.por ? `\nSão ${unTxt2(w, unid(p))} (${lotesTxt(w, unid(p))}).` : '') + `\n\nEntrega: ${diaLongo(p.dia)}${p.hora ? ', às ' + hh(p.hora) : ''}.\nValor: ${fmt(p.total || 0)}.`
    + (s > 0 && !p.sp ? `\n\nPara reservar a data, o sinal é de ${fmt(s)}.` + (px ? `\nMeu Pix: ${px.chave}\n(${px.nome})` : '') + (fica > 0 ? `\n\nO restante, ${fmt(fica)}, fica para a entrega.` : '')
      : s > 0 ? `\n\nSinal de ${fmt(s)} recebido.` + (fica > 0 ? ` O restante, ${fmt(fica)}, fica para a entrega.` : '') : '') + (assina ? '\n\n' + assina : ''));
}
// a tabela de preços por lote (o cento), para quem pergunta quanto é
function tabela(f) {
  const c = cfg(f), w = W(f), px = pix(), assina = L.S.assina || (px ? px.nome : '');
  return limpo(`Oi! Segue o preço d${w.lote} dos meus ${w.unid[1]}:\n` + c.pratos.map(p => '- ' + p.nome + ': ' + fmt(p.valor)).join('\n') + '\n\nPara reservar a data, peço um sinal de metade do valor.' + (px ? `\nMeu Pix: ${px.chave}\n(${px.nome})` : '') + (assina ? '\n\n' + assina : ''));
}
const tabelaBtn = (f, w) => `<a class="sec larga" id="coz-tabela" href="${esc(zap('', tabela(f)))}" target="_blank" rel="noopener">Mandar preço d${w.lote}</a>`;
function inicio(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), h = hoje(), ab = abertas(f), sem = ab.filter(p => p.dia <= mais(h, 7)), tot = sem.reduce((t, p) => t + (p.total || 0), 0), semSinal = sem.filter(p => sinalDe(p) > 0 && !p.sp).length, grupos = [];
  ab.forEach(p => { const k = p.dia < h ? 'a' : p.dia; let g = grupos.find(x => x.k === k); if (!g) grupos.push(g = {k, ps: []}); g.ps.push(p); });
  const tit = k => k === 'a' ? 'Passou do dia' : k === h ? 'Hoje' : k === mais(h, 1) ? 'Amanhã, ' + diaCurto(k) : cap(diaLongo(k));
  const ent = encs(f).filter(p => p.ent).sort((a, b) => a.ent < b.ent ? 1 : -1), mes = ent.filter(p => p.ent.slice(0, 7) === h.slice(0, 7));
  const linha = p => `<button class="lin dia" data-a="encVer" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${esc(itensTxt(c, p.itens, w))}${p.hora ? ' · às ' + hh(p.hora) : ''}</small><small>${p.ent ? 'entregue em ' + ddmm(p.ent) : sinalDe(p) > 0 ? p.sp ? 'sinal pago · falta ' + fmt(resto(p)) : 'falta o sinal de ' + fmt(sinalDe(p)) : 'sem sinal'}</small></span><span class="v">${fmt(p.total || 0)} ›</span></button>`;
  if (f.cara === 'confeitaria' && L.mods.cara) return vitrine(f, {c, w, h, ab, sem, tot, semSinal, grupos, tit, ent, mes, linha});
  const r = {faixa: `<p class="rot">${cap(w.enc[1])} da semana</p><p class="num">${sem.length}</p><p class="sub">${sem.length ? fmt(tot) + ' · ' + (semSinal ? semSinal + ' sem sinal' : 'sinais em dia') : ab.length ? o(w, 'a próxima é ', 'o próximo é ') + quando(ab[0]) : o(w, 'nenhuma', 'nenhum') + ' nos próximos 7 dias'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${cap(w.enc[1])}">${grupos.length ? grupos.map((g, i) => `<h2${i ? ' class="sub3"' : ''}>${esc(tit(g.k))}</h2>${g.ps.map(linha).join('')}`).join('') : `<h2>${cap(w.enc[1])}</h2><p class="peq nota">${o(w, 'Nenhuma', 'Nenhum')} ${w.enc[0]} ${o(w, 'anotada', 'anotado')}. Anote ${o(w, 'a primeira', 'o primeiro')}: o custo, o sinal e as compras saem daí.</p>`}</section>
      ${ent.length ? `<section class="cartao" aria-label="Entregues"><h2>Entregues</h2>${ent.slice(0, 3).map(linha).join('')}<p class="peq nota">Neste mês: ${mes.length} ${mes.length === 1 ? 'entregue' : 'entregues'} · ${fmt(mes.reduce((t, p) => t + (p.total || 0), 0))}.</p>${VL() ? VL().atalho(f) : ''}</section>` : ''}
      ${w.por ? `<section class="cartao" aria-label="Preço d${w.lote}"><h2>Preço d${w.lote}</h2>${c.pratos.map(p => `<div class="lin"><span><b>${esc(p.nome)}</b></span><span class="v">${fmt(p.valor)}</span></div>`).join('')}${tabelaBtn(f, w)}<p class="peq nota">Perguntaram quanto é? A tabela sai pronta, com o seu Pix para o sinal.</p></section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="encNova">Anotar ${w.enc[0]}</button>${L.tira(f)}</div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {c, w, h, p: ab.find(y => y.dia >= h) || ab[0], unid, receita, hh, hm, quando, plano: dia => plano(f, dia), tabela: w.por ? tabelaBtn(f, w) : ''}) : r;
}
// a cara da confeitaria (cara.js): a próxima encomenda na vitrine, quanto custa, quanto cobrar e o que falta fazer com ela
function vitrine(f, x) {
  const {c, w} = x, p = x.ab.find(y => y.dia >= x.h) || x.ab[0], nova = pri => `<button class="${pri ? 'pri' : 'sec larga'}" data-a="encNova">${pri ? '' : '+ '}Anotar ${w.enc[0]}</button>`; let v = null, pri = nova(true);
  if (p) {
    const its = p.itens.filter(i => i[1] > 0 && receita(c, i[0])).map(i => [receita(c, i[0]), i[1]]), soma = fn => Math.round(its.reduce((t, [r, n]) => t + fn(r) * n / por(w), 0));
    const partes = [[w.partes[0], soma(r => r.ing.reduce((s, g) => s + custoIng(g), 0)), 0], [w.partes[1], soma(r => r.emb || 0), 1], [w.partes[2], soma(r => r.gas || 0), 2]].filter(y => y[1] > 0), custo = custoDe(c, p.itens, w), sn = sinalDe(p), pede = sn > 0 && !p.sp;
    const [r0, n0] = its[0] || [], fat = its.length === 1 && r0.rende ? r0.rende * n0 : 0, m = msg(f, p);
    v = {id: p.id, tit: r0 ? (n0 > 1 ? n0 + ' ' : '') + r0.nome + (its.length > 1 ? ' e mais ' + (its.length - 1) : '') : cap(w.enc[0]), para: 'para ' + primeiro(p.nome), quando: (p.dia < x.h ? 'era para ' : '') + quando(p), custo: custo ? partes : null, total: p.total || 0, sobra: (p.total || 0) - custo,
      falta: 'Diga em ' + ondeRec(f) + ' o que vai em cada ' + w.um + ': eu mostro quanto custa e quanto sobra.', fatias: fat ? fat + ' ' + w.rende[fat === 1 ? 0 : 1] + ' de ' + fmt((p.total || 0) / fat) : '', estado: sn > 0 ? p.sp ? 'sinal pago · falta ' + fmt(resto(p)) : 'falta o sinal de ' + fmt(sn) : 'sem sinal combinado'};
    pri = pede && p.av !== x.h || !sn && !p.av ? `<a class="pri" href="${esc(zap(p.tel, m))}" target="_blank" rel="noopener" data-a="encMandou" data-id="${esc(p.id)}">${pede ? 'Mandar preço e pedir sinal' : 'Mandar o preço'}</a>`
      : `<button class="pri" data-a="encVer" data-id="${esc(p.id)}">${pede ? 'Esperando o sinal: abrir' : p.dia <= x.h ? 'Entregar hoje: abrir' : 'Abrir a ' + w.enc[0]}</button>`;
  }
  return L.mods.cara.u.confeitaria(f, {p: v, pri, nova: p ? nova(false) : '', subiu: (c.subiu || []).filter(a => a.recs.some(r => receita(c, r.id))).map(a => a.nome)[0] || '', rot: cap(w.enc[1]) + ' da semana', n: x.sem.length,
    sub: x.sem.length ? fmt(x.tot) + ' · ' + (x.semSinal ? x.semSinal + ' sem sinal' : 'sinais em dia') : p ? 'a próxima é ' + quando(p) : 'nenhuma nos próximos 7 dias',
    lista: `${x.grupos.length ? `<section class="cartao" aria-label="${cap(w.enc[1])}">${x.grupos.map((g, i) => `<h2${i ? ' class="sub3"' : ''}>${esc(x.tit(g.k))}</h2>${g.ps.map(x.linha).join('')}`).join('')}</section>` : `<section class="cartao" aria-label="${cap(w.enc[1])}"><p class="peq nota">Nenhuma encomenda anotada. Anote a primeira: o custo, o sinal e as compras saem daí.</p></section>`}
      ${x.ent.length ? `<section class="cartao" aria-label="Entregues"><h2>Entregues</h2>${x.ent.slice(0, 3).map(x.linha).join('')}<p class="peq nota">Neste mês: ${x.mes.length} ${x.mes.length === 1 ? 'entregue' : 'entregues'} · ${fmt(x.mes.reduce((t, y) => t + (y.total || 0), 0))}.</p>${VL() ? VL().atalho(f) : ''}</section>` : ''}`, tira: L.tira(f)});
}
function abrir(p) {
  const s = st(), q = {}; if (p) p.itens.forEach(i => { q[i[0]] = i[1]; });
  s.tela = 'form'; s.id = p ? p.id : null; s.apagar = false; s.entrega = false;
  s.form = {nome: p ? p.nome : '', tel: p ? telTxt(p.tel || '') : '', q, dia: p ? p.dia : '', hora: p ? p.hora || '' : '', valor: p ? txtDin(p.total || 0) : '', sinal: p ? txtDin(p.sinal || 0) : '', vMeu: !!p, sMeu: !!p};
  ui.ocupado = true; L.render(); topo();
}
// o valor acompanha as receitas e o sinal acompanha o valor, até a pessoa escrever outro
function acerta(f, fo) { const c = cfg(f); if (!fo.vMeu) fo.valor = txtDin(valorDe(c, c.pratos.map(p => [p.id, fo.q[p.id] || 0]), W(f))); if (!fo.sMeu) fo.sinal = metade(lerDin(fo.valor)); }
const totTxt = (w, fo) => { const n = Object.values(fo.q).reduce((t, x) => t + (x || 0), 0); return n ? unTxt2(w, n) + ' · ' + lotesTxt(w, n) : 'Diga quantos de cada: ' + por(w) + ' é um ' + w.lotes[0] + '.'; };
function form(f) {
  const s = st(), fo = s.form, c = cfg(f), w = W(f), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]), nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="encInicio">‹ ${esc(nomeAba(f, 'encomendas'))}</button><p class="rot">${s.id ? 'Corrigir ' + o(w, 'a ', 'o ') + w.enc[0] : cap(w.enc[0]) + o(w, ' nova', ' novo')}</p><p class="num txt">${esc(so(fo.nome, 24)) || 'Para quem?'}</p><p class="sub" id="enc-sub">${its.length ? esc(itensTxt(c, its, w)) : 'escolha o que vai'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para quem"><datalist id="enc-nomes">${nomes.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      ${campo('enc', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'enc-nomes'})}${campo('enc', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="O que vai"><h2>O que vai</h2>${w.por ? c.pratos.map(p => `<label class="campo r"><span><b>${esc(p.nome)}</b><small>${fmt(p.valor)} ${w.lote}</small></span><input id="enc-q-${esc(p.id)}" data-q="${esc(p.id)}" inputmode="numeric" autocomplete="off" enterkeyhint="next" maxlength="4" value="${fo.q[p.id] || ''}" placeholder="0" aria-label="Quantos ${esc(w.unid[1])}: ${esc(p.nome)}"></label>`).join('') + `<p class="peq nota" id="enc-tot">${esc(totTxt(w, fo))}</p>` : c.pratos.map(p => `<div class="passo"><span><b>${esc(p.nome)}</b><small class="peq">${fmt(p.valor)}</small></span><span class="pm curto"><button data-a="encPasso" data-id="${esc(p.id)}" data-d="-1" aria-label="Menos ${esc(p.nome)}">−</button><b>${fo.q[p.id] || 0}</b><button data-a="encPasso" data-id="${esc(p.id)}" data-d="1" aria-label="Mais ${esc(p.nome)}">+</button></span></div>`).join('')}</section>
      <section class="cartao" aria-label="Quando entrega"><h2>Quando entrega</h2>${campo('enc', 'dia', 'Dia', fo.dia, {tipo: 'date'})}${campo('enc', 'hora', 'Hora, se já combinou', fo.hora, {tipo: 'time'})}</section>
      ${VL() ? VL().lembra(f, its) : ''}
      <section class="cartao" aria-label="Valor e sinal"><h2>Valor e sinal</h2>${campo('enc', 'valor', 'Valor ' + o(w, 'da ', 'do ') + w.enc[0], fo.valor, {modo: 'decimal', ex: '180'})}${campo('enc', 'sinal', 'Sinal para reservar a data', fo.sinal, {modo: 'decimal', ex: '90', fim: 1})}
        <p class="peq nota">O valor vem ${o(w, 'das', 'dos')} ${esc(w.uns)} e o sinal já vem na metade. Combinou outro? É só mudar. Sem sinal: deixe em branco.</p>${s.id ? apagarBloco(s, o(w, 'esta ', 'este ') + w.enc[0], 'encApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="encSalvar">Guardar ${o(w, 'a', 'o')} ${w.enc[0]}</button></div>`};
}
function ver(f) {
  const s = st(), p = itens.pega(s.id); if (!p || !Array.isArray(p.itens)) { s.tela = ''; return inicio(f); }
  const c = cfg(f), w = W(f), h = hoje(), sn = sinalDe(p), r = resto(p), custo = custoDe(c, p.itens, w), sobra = (p.total || 0) - custo, m = msg(f, p), px = pix(), pede = sn > 0 && !p.sp, entregando = s.entrega && !p.ent && r > 0;
  const estado = p.ent ? `Entregue em ${ddmm(p.ent)}. ` + (p.rp === 'c' ? `${fmt(p.total - (p.sp ? sn : 0))} ficaram em ${f.cob.titulo}.` : 'Recebido tudo.')
    : sn > 0 ? p.sp ? `Sinal de ${fmt(sn)} pago em ${ddmm(p.sp)}. ` + (r ? `Falta receber ${fmt(r)} na entrega.` : 'Está tudo pago.') : `Sinal de ${fmt(sn)}: ainda não pagou.` + (p.av ? ` Mensagem mandada em ${ddmm(p.av)}.` : '') : `Sem sinal: ${fmt(r)} na entrega.` + (p.av ? ` Mensagem mandada em ${ddmm(p.av)}.` : '');
  const mandar = pede && p.av !== h || !sn && !p.av, pri = entregando ? `<button class="pri" data-a="encRecebi">Recebi os ${fmt(r)}</button>`
    : p.ent ? `<button class="pri" data-a="encInicio">Voltar para ${esc(nomeAba(f, 'encomendas'))}</button>`
    : mandar ? `<a class="pri" href="${esc(zap(p.tel, m))}" target="_blank" rel="noopener" data-a="encMandou" data-id="${esc(p.id)}">${pede ? 'Mandar preço e pedir sinal' : 'Mandar o preço'}</a>`
    : pede ? `<button class="pri" data-a="encSinal">O sinal foi pago</button>` : `<button class="pri" data-a="encEntregar">Entreguei</button>`;
  return {compacta: true, faixa: `<button class="volta" data-a="encInicio">‹ ${esc(nomeAba(f, 'encomendas'))}</button><p class="rot">${cap(w.enc[0])} · ${esc(p.nome)}</p><p class="num">${fmt(p.total || 0)}</p><p class="sub">${p.ent ? 'entregue em ' + ddmm(p.ent) : 'para ' + quando(p)}</p>`,
    corpo: `<div class="lado">${entregando ? `<section class="cartao" aria-label="Entrega"><h2>Entrega</h2><p class="estado">Falta receber ${fmt(r)}. Recebeu agora?</p><button class="sec larga" data-a="encFica">Ficou para depois: pôr em ${esc(f.cob.titulo)}</button><button class="link" data-a="encEntregaNao">Ainda não entreguei</button></section>` : ''}
      <section class="cartao" aria-label="${o(w, 'A', 'O')} ${w.enc[0]}"><h2>${o(w, 'A', 'O')} ${w.enc[0]}</h2>${p.itens.filter(i => i[1] > 0).map(i => { const x = receita(c, i[0]); return `<div class="lin"><span><b>${i[1]} ${esc(x ? x.nome : w.um + o(w, ' apagada', ' apagado'))}</b></span><span class="v">${x ? fmt(val(w, x, i[1])) : ''}</span></div>`; }).join('')}
        ${w.por ? `<p class="peq nota" id="enc-unid">${esc(unTxt2(w, unid(p)) + ' · ' + lotesTxt(w, unid(p)))}</p>` : ''}
        ${custo ? `<div class="lin"><span><b>Custa para fazer</b></span><span class="v">${fmt(custo)}</span></div><div class="lin tot${sobra < 0 ? ' neg' : ''}"><span>${sobra < 0 ? 'Falta' : 'Sobra'}</span><span class="v">${fmt(Math.abs(sobra))}</span></div>` : `<p class="peq nota">Diga em ${esc(ondeRec(f))} o que vai ${w.por ? 'n' + w.lote.replace(/^o /, 'um ') : 'em cada ' + w.um}: eu mostro quanto sobra ${o(w, 'nesta', 'neste')} ${w.enc[0]}.</p>`}</section>
      <section class="cartao" aria-label="Sinal e mensagem"><h2>${p.ent ? 'Como ficou' : 'Sinal e mensagem'}</h2><p class="estado" id="enc-estado">${esc(estado)}</p>
        ${p.ent ? `<button class="link" data-a="encDesfaz">Não entreguei ainda: desfazer</button>` : `<p class="msg" id="enc-msg">${esc(m)}</p><button class="sec larga" data-a="encCopiar">Copiar a mensagem</button>
        ${px && pede ? `<button class="sec larga" data-a="encPix">Copiar o Pix copia e cola, com o valor do sinal</button>` : ''}${px ? '' : `<p class="peq nota">Sem Pix guardado, a mensagem vai sem a chave. Guarde o seu em ${esc(f.cob.titulo)}.</p>`}
        ${pede && mandar ? `<button class="sec larga" data-a="encSinal">O sinal foi pago</button>` : ''}${pede && !mandar ? `<a class="sec larga" href="${esc(zap(p.tel, m))}" target="_blank" rel="noopener" data-a="encMandou" data-id="${esc(p.id)}">Mandar a mensagem de novo</a>` : ''}
        ${sn > 0 && p.sp ? `<button class="link" data-a="encSinal">O sinal não foi pago: desfazer</button>` : ''}`}</section>
      ${p.ent && VL() ? VL().cartao(f, p.id, true) : ''}
      ${p.ent ? '' : `<section class="cartao" aria-label="Mudar">${mandar || pede ? `<button class="sec larga" data-a="encEntregar">Entreguei</button>` : ''}<button class="sec larga" data-a="encEditar">Corrigir ${o(w, 'a', 'o')} ${w.enc[0]}</button></section>`}</div>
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
  if (aba(f, 'producao') >= 0) prodHoje(f, r);
  ab.filter(p => p.dia <= h).forEach(p => r.push({g: 'Entregar', t: (p.dia < h ? 'Passou do dia · ' : 'Entregar hoje · ') + primeiro(p.nome), s: itensTxt(c, p.itens, w) + (p.hora ? ' · às ' + hh(p.hora) : '') + (resto(p) ? ' · falta receber ' + fmt(resto(p)) : ''), rot: 'Ver', a: 'encVer', id: p.id}));
  ab.filter(p => p.dia === am && sinalDe(p) > 0 && !p.sp).forEach(p => r.push({g: 'Cobrar', t: primeiro(p.nome) + ' ainda não pagou o sinal', s: 'entrega amanhã · sinal de ' + fmt(sinalDe(p)), rot: 'Pedir', href: zap(p.tel, msg(f, p)), a: 'encMandou', id: p.id}));
  subiuHoje(f, c, w, r);
  return r;
}

/* ---------- receitas: custo, preço e o ingrediente que subiu ---------- */
const unTxt = un => un === 'un' ? 'a unidade' : 'o quilo';
const chave = g => g[0].toLowerCase() + '|' + g[2];
const ings = c => { const m = new Map(); c.pratos.forEach(p => p.ing.forEach(g => { const k = chave(g), a = m.get(k) || {k, nome: g[0], un: g[2], preco: 0, em: new Set()}; a.em.add(p.id); a.preco = Math.max(a.preco, g[3]); m.set(k, a); })); return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); };
function custoCartao(c, p, w) {
  const ing = p.ing.reduce((s, i) => s + custoIng(i), 0), custo = custoPrato(c, p), sobra = p.valor - custo, partes = [[w.partes[0], ing], [w.partes[1], p.emb || 0], [w.partes[2], p.gas || 0]].map((x, i) => x.concat(w.cores[i])).filter(x => x[1] > 0);
  if (!custo) return `<section class="cartao" aria-label="Custo e preço"><h2>Custo e preço</h2><p class="peq nota">Falta dizer o que vai ${w.por ? 'n' + w.lote.replace(/^o /, 'um ') : o(w, 'nesta ', 'neste ') + w.um}. Com os ingredientes, a embalagem e o gás, eu mostro quanto custa e quanto sobra.</p></section>`;
  return `<section class="cartao" aria-label="Custo e preço"><h2>Custo e preço${w.lote ? ' d' + w.lote : ''}</h2><div class="barra alta">${partes.map(x => `<i style="width:${(x[1] / custo * 100).toFixed(1)}%;background:${x[2]}"></i>`).join('')}</div><div class="leg um">${partes.map(x => `<span><i style="background:${x[2]}"></i>${x[0]}<b>${fmt(x[1])}</b></span>`).join('')}</div>
    <div class="lin tot"><span>Custa para fazer</span><span class="v">${fmt(custo)}</span></div><div class="lin"><span><b>Você cobra</b></span><span class="v">${fmt(p.valor)}</span></div><div class="lin tot${sobra < 0 ? ' neg' : ''}"><span>${sobra < 0 ? 'Falta' : 'Sobra'}</span><span class="v">${fmt(Math.abs(sobra))}</span></div>
    ${p.rende ? `<p class="peq nota" id="rec-rende">Rende ${p.rende} ${w.rende[p.rende === 1 ? 0 : 1]}: cada uma custa ${fmt(custo / p.rende)} e sai a ${fmt(p.valor / p.rende)}.</p>` : ''}${sobra < 0 ? `<p class="estado">Do jeito que está, cada ${w.lotes ? w.lotes[0] : w.um} dá prejuízo. Confira os preços ou cobre mais.</p>` : ''}</section>`;
}
const alerta = (c, w, a, i) => { const rs = a.recs.map(x => [x, receita(c, x.id)]).filter(x => x[1]); return !rs.length ? '' : `<section class="cartao" aria-label="Subiu: ${esc(a.nome)}"><h2>Subiu <span class="chip al">${esc(a.nome)}</span></h2><p class="estado">${esc(a.nome)} subiu de ${fmt(a.de)} para ${fmt(a.para)} ${unTxt(a.un)}.</p>
  ${rs.map(([x, p]) => { const ja = p.valor >= x.alvo; return `<div class="lin"><span><b>${esc(p.nome)}</b><small>custava ${fmt(x.antes)}, agora custa ${fmt(x.depois)}</small><small>${ja ? 'você já cobra ' + fmt(p.valor) : 'para sobrar o mesmo, cobre ' + fmt(x.alvo)}</small></span></div>${ja ? '' : `<button class="sec larga" data-a="recCobrar" data-i="${i}" data-id="${esc(p.id)}">Passar para ${fmt(x.alvo)}</button>`}`; }).join('')}
  <button class="link" data-a="recEntendi" data-i="${i}">Entendi</button></section>`; };
function receitas(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), ig = ings(c), n = c.pratos.length, i = aba(f, 'receitas'), tit = i >= 0 ? f.menu[i][0] : w.listaTit;
  return {compacta: i < 0, faixa: `${i < 0 ? `<button class="volta" data-a="recFechar">‹ ${esc(nomeAba(f, 'producao'))}</button>` : ''}<p class="rot">${esc(tit)}</p><p class="num">${n}</p><p class="sub">${n === 1 ? w.um : w.uns} · o custo, o preço e quanto sobra</p>${i >= 0 ? svg(f.menu[i][1], 'motivo') : ''}`,
    corpo: `<div class="lado">${(c.subiu || []).map((a, k) => alerta(c, w, a, k)).join('')}
      <section class="cartao" aria-label="${esc(tit)}"><h2>${esc(tit)}</h2>${c.pratos.map(p => { const k = custoPrato(c, p); return `<button class="lin dia" data-a="recVer" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${k ? 'custa ' + fmt(k) + ' · ' + (p.valor - k < 0 ? 'falta ' : 'sobra ') + fmt(Math.abs(p.valor - k)) : 'falta dizer o que vai'}</small></span><span class="v">${fmt(p.valor)} ›</span></button>`; }).join('')}</section>
      ${ig.length ? `<section class="cartao" aria-label="Preço dos ingredientes"><h2>Preço dos ingredientes</h2>${ig.map(x => `<button class="lin dia" data-a="recPreco" data-k="${esc(x.k)}"><span><b>${esc(x.nome)}</b><small>em ${x.em.size} ${x.em.size === 1 ? w.um : w.uns}</small></span><span class="v">${fmt(x.preco)} ›</span></button>`).join('')}
        <p class="peq nota">Subiu no mercado? Toque e corrija: o preço muda em ${o(w, 'todas as', 'todos os')} ${w.uns} e eu aviso o que ficou mais caro.</p></section>` : ''}
      ${w.por ? `<section class="cartao" aria-label="Tabela de preços">${tabelaBtn(f, w)}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="carNovo">Pôr ${w.um}</button></div>`};
}
function recVer(f) {
  const s = sr(), c = cfg(f), w = W(f), p = receita(c, s.id); if (!p) { s.tela = ''; return receitas(f); }
  const k = custoPrato(c, p);
  return {compacta: true, faixa: `<button class="volta" data-a="recLista">‹ ${esc(voltaRec(f))}</button><p class="rot">${cap(w.um)}</p><p class="num txt">${esc(p.nome)}</p><p class="sub">cobra ${fmt(p.valor)}${w.lote ? ' ' + w.lote : ''}${k ? ' · ' + (p.valor - k < 0 ? 'falta ' : 'sobra ') + fmt(Math.abs(p.valor - k)) : ''}</p>`,
    corpo: `<div class="lado">${custoCartao(c, p, w)}${p.ing.length ? `<section class="cartao" aria-label="${esc(w.cada)}"><h2>${esc(w.cada)}</h2>${p.ing.map(g => `<div class="lin"><span><b>${esc(g[0])}</b><small>${qTxt(g[1], g[2])} · ${fmt(g[3])} ${unTxt(g[2])}</small></span><span class="v">${fmt(custoIng(g))}</span></div>`).join('')}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="carAbrir" data-id="${esc(p.id)}">${esc(w.corrigir)}</button></div>`};
}
function recPreco(f) {
  const s = sr(), c = cfg(f), w = W(f), x = ings(c).find(y => y.k === s.k); if (!x) { s.tela = ''; return receitas(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="recLista">‹ ${esc(voltaRec(f))}</button><p class="rot">Preço de hoje</p><p class="num txt">${esc(so(x.nome, 28))}</p><p class="sub">em ${x.em.size} ${x.em.size === 1 ? w.um : w.uns} · está ${fmt(x.preco)} ${unTxt(x.un)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Preço">${campo('rec', 'preco', x.un === 'un' ? 'Preço da unidade' : 'Preço do quilo', s.form.preco, {modo: 'decimal', fim: 1})}<p class="peq nota">Vale para ${o(w, 'todas as', 'todos os')} ${w.uns} que levam ${esc(x.nome.toLowerCase())}.</p></section></div>
      <div class="acoes"><button class="pri" data-a="recPrecoSalvar">Guardar o preço</button></div>`};
}

/* ---------- compras: o que vai nas encomendas dos próximos 7 dias ---------- */
function lista(f) {
  const c = cfg(f), w = W(f), h = hoje(), es = abertas(f).filter(p => p.dia <= mais(h, 7)), m = new Map();
  es.forEach(p => p.itens.forEach(i => { const r = receita(c, i[0]); if (!r || !i[1]) return; r.ing.concat(c.base).forEach(g => { const k = chave(g), a = m.get(k) || {nome: g[0], un: g[2], q: 0, custo: 0}; a.q += g[1] * i[1] / por(w); a.custo += custoIng(g) * i[1] / por(w); m.set(k, a); }); }));
  const tm = c.tem.dia === h ? c.tem.nomes : [];
  return {es, cs: [...m.values()].map(x => Object.assign(x, {tem: tm.includes(x.nome.toLowerCase())})).sort((a, b) => b.custo - a.custo)};
}
function comprasTela(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const w = W(f), {es, cs} = lista(f), n = es.length, falta = cs.filter(x => !x.tem), comprar = falta.reduce((t, x) => t + x.custo, 0), i = aba(f, 'aComprar'), ate = diaCurto(mais(hoje(), 7));
  const txt = `Compras para ${n} ${w.enc[n === 1 ? 0 : 1]} (até ${ate}):\n` + falta.map(x => '- ' + x.nome + ': ' + qTxt(x.q, x.un)).join('\n');
  return {faixa: `<p class="rot">Compras da semana</p><p class="num">${fmt(Math.round(comprar / 100) * 100)}</p><p class="sub">${n ? 'para ' + n + ' ' + w.enc[n === 1 ? 0 : 1] + ' até ' + ate : 'sem ' + w.enc[1] + ' nos próximos 7 dias'}</p>${svg(f.menu[i][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lista de compras"><h2>Lista de compras</h2>
        ${cs.length ? cs.map(x => `<button class="lin ckb${x.tem ? ' f' : ''}" data-a="cozTenho" data-n="${esc(x.nome.toLowerCase())}" aria-pressed="${x.tem ? 'true' : 'false'}"><span><b>${esc(x.nome)}</b><small>${qTxt(x.q, x.un)}</small></span><span class="v">${x.tem ? 'tenho' : fmt(Math.round(x.custo / 100) * 100)}</span></button>`).join('') + `<p class="peq nota">Toque no que você já tem em casa: sai da conta de hoje. A lista soma o que vai em cada ${w.lotes ? w.lotes[0] : w.um}, vezes ${o(w, 'as', 'os')} ${w.enc[1]} dos próximos 7 dias.</p>`
          : `<p class="peq nota">${!n ? 'Sem ' + w.enc[1] + ' nos próximos 7 dias, não há o que comprar.' : 'Falta dizer o que vai em cada ' + (w.lotes ? w.lotes[0] : w.um) + '. Com isso, a lista sai com o peso e o custo de cada coisa.'}</p>${n ? `<button class="sec larga" data-a="recIr">Abrir ${esc(temRec(f) ? nomeAba(f, 'receitas') : w.listaTit)}</button>` : ''}`}</section></div>
      <div class="acoes">${falta.length ? `<a class="pri" href="${esc(zap('', txt))}" target="_blank" rel="noopener">Mandar a lista para o meu WhatsApp</a>` : `<button class="pri" data-a="cozAba" data-id="encomendas">Ver ${o(w, 'as', 'os')} ${w.enc[1]}</button>`}</div>`};
}

/* ---------- produção (salgados): a que horas começar a fritar para entregar no horário ---------- */
const mm = h => +h.slice(0, 2) * 60 + +h.slice(3), hm = m => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
const dur = m => m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
const agora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const nFrit = n => n + (n === 1 ? ' fritada' : ' fritadas');
const frit = c => { const x = c.frit || {}; return x.por > 0 && x.min > 0 ? {por: x.por, min: x.min, folga: x.folga >= 0 ? x.folga : 30} : null; };
const prodDe = (c, dia) => c.prod && c.prod.dia === dia && /^\d\d:\d\d$/.test(c.prod.ini || '') ? c.prod : null;
// fritando na ordem das entregas, cada uma tem de ficar pronta 'folga' minutos antes da hora; quem não tem hora entra no fim da fila
function plano(f, dia) {
  const c = cfg(f), fr = frit(c), ps = abertas(f).filter(p => p.dia === dia), com = ps.filter(p => p.hora).sort(ordem), sem = ps.filter(p => !p.hora), tot = ps.reduce((t, p) => t + unid(p), 0), r = {c, fr, ps, com, sem, tot, nf: 0, min: 0, ini: null, ents: []};
  if (!fr || !tot) return r;
  let ac = 0; r.nf = Math.ceil(tot / fr.por); r.min = r.nf * fr.min;
  r.ents = com.map(p => { ac += unid(p); const k = Math.ceil(ac / fr.por), lim = mm(p.hora) - fr.folga; if (r.ini === null || lim - k * fr.min < r.ini) r.ini = lim - k * fr.min; return {p, k, lim}; });
  return r;
}
// continuando a partir de 'de' (minutos do dia) com 'feitas' fritadas prontas: quem atrasa e quanto
const atrasos = (pl, feitas, de) => pl.ents.map(e => [e, de + Math.max(0, e.k - feitas) * pl.fr.min - e.lim]).filter(x => x[1] > 0);
const atrasoTxt = a => `a entrega das ${hh(a[0].p.hora)} (${primeiro(a[0].p.nome)}) atrasa ${dur(a[1])}`;
function prodHoje(f, r) {
  const h = hoje(), pl = plano(f, h), w = W(f); if (!pl.tot) return;
  const pr = prodDe(pl.c, h), ag = agora(), base = {g: 'Produzir', rot: 'Ver', a: 'hjAba', id: 'producao'};
  if (!pl.fr) r.push(Object.assign({t: 'Diga como você frita', s: unTxt2(w, pl.tot) + ' para hoje · eu digo a hora de começar'}, base));
  else if (pr) { const fe = Math.min(pl.nf, pr.feitas || 0); if (fe < pl.nf) r.push(Object.assign({t: 'Fritadas: ' + fe + ' de ' + pl.nf, s: 'faltam ' + (pl.nf - fe) + ' · termina às ' + hm(ag + (pl.nf - fe) * pl.fr.min)}, base)); }
  else if (pl.ini !== null) r.push(Object.assign(ag > pl.ini ? {t: 'Já era hora de começar a fritar', s: (pl.ini < 0 ? 'não cabe no dia' : 'era para começar às ' + hm(pl.ini)) + ' · ' + unTxt2(w, pl.tot) + ' · ' + nFrit(pl.nf)}
    : {t: 'Comece a fritar às ' + hm(pl.ini), s: unTxt2(w, pl.tot) + ' · ' + nFrit(pl.nf) + ' · primeira entrega às ' + hh(pl.com[0].hora)}, base));
}
function fritForm(f, w, pode) {
  const fo = sp().form;
  return {compacta: true, faixa: `${pode ? `<button class="volta" data-a="prodVolta">‹ ${esc(nomeAba(f, 'producao'))}</button>` : ''}<p class="rot">Como você frita</p><p class="num txt">Uma vez só</p><p class="sub">Com isso eu digo a que horas começar para entregar no horário.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Como você frita">${campo('prod', 'por', 'Quantos ' + w.unid[1] + ' por vez', fo.por, {modo: 'numeric', ex: '50'})}${campo('prod', 'min', 'Minutos de cada fritada', fo.min, {modo: 'numeric', ex: '8', dica: 'conte o tempo de o óleo esquentar de novo'})}${campo('prod', 'folga', 'Minutos para embalar e levar', fo.folga, {modo: 'numeric', ex: '30', fim: 1})}
        <p class="peq nota">Assa no forno? Diga quantos cabem por fornada e o tempo de cada uma.</p></section>
      ${pode ? '' : `<section class="cartao" aria-label="${esc(w.listaTit)}"><button class="sec larga" data-a="recIr">${esc(w.listaTit)}</button></section>`}</div>
      <div class="acoes"><button class="pri" data-a="prodFritSalvar">Guardar</button></div>`};
}
function producao(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const s = sp(), w = W(f), fr = frit(c), h = hoje(), am = mais(h, 1);
  if (!fr || s.tela === 'frit') { if (!s.form) { s.tela = 'frit'; s.form = {por: fr ? String(fr.por) : '', min: fr ? String(fr.min) : '', folga: String(fr ? fr.folga : 30)}; ui.ocupado = true; } return fritForm(f, w, !!fr); }
  if (s.q === null) s.q = !plano(f, h).tot && plano(f, am).tot ? 1 : 0;
  const dia = s.q ? am : h, pl = plano(f, dia), pr = s.q ? null : prodDe(c, h), ag = agora(), n = pl.ps.length, dTxt = s.q ? 'amanhã' : 'hoje', ic = svg(f.menu[aba(f, 'producao')][1], 'motivo');
  const seg = `<div class="seg n2" role="group" aria-label="Dia da produção">${[[0, 'Hoje'], [1, 'Amanhã, ' + diaCurto(am)]].map(x => `<button data-a="prodQuando" data-q="${x[0]}"${s.q === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>`;
  const mais2 = `<section class="cartao" aria-label="${esc(w.listaTit)}"><button class="sec larga" data-a="recIr">${esc(w.listaTit)}</button><button class="link" data-a="prodFrit">Mudar como eu frito: ${fr.por} por vez, ${fr.min} min</button></section>`;
  if (!pl.tot) return {faixa: `<p class="rot">Produção de ${dTxt}</p><p class="num">0</p><p class="sub">${o(w, 'nenhuma', 'nenhum')} ${w.enc[0]} para ${dTxt}</p>${ic}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Produção">${seg}<p class="peq nota">Sem ${w.enc[1]} para ${dTxt}, não há o que fritar. Anote ${o(w, 'a', 'o')} ${w.enc[0]} com o dia e a hora: eu digo quando começar.</p></section>${mais2}</div>
      <div class="acoes"><button class="pri" data-a="cozAba" data-id="encomendas">Ver ${o(w, 'as', 'os')} ${w.enc[1]}</button></div>`};
  const fe = pr ? Math.min(pl.nf, pr.feitas || 0) : 0, pronto = pr && fe >= pl.nf, exato = pl.tot % fr.por === 0;
  const ents = `<section class="cartao" aria-label="Entregas"><h2>Entregas de ${dTxt}</h2>${pl.ents.map(e => `<button class="lin dia" data-a="encVer" data-id="${esc(e.p.id)}"><span><b>${hh(e.p.hora)} · ${esc(e.p.nome)}</b><small>${esc(unTxt2(w, unid(e.p)))} · ${pr && fe >= e.k ? 'já está frito' : 'fica pronto na fritada ' + e.k}</small></span><span class="v">›</span></button>`).join('')}
    ${pl.sem.map(p => `<button class="lin dia" data-a="encVer" data-id="${esc(p.id)}"><span><b>Sem hora · ${esc(p.nome)}</b><small>${esc(unTxt2(w, unid(p)))} · ponha a hora ${o(w, 'na', 'no')} ${w.enc[0]}</small></span><span class="v">›</span></button>`).join('')}</section>`;
  if (pr) { const at = pronto ? [] : atrasos(pl, fe, ag), fim = hm(ag + (pl.nf - fe) * fr.min), pc = Math.round(fe / pl.nf * 100);
    return {faixa: `<p class="rot">${pronto ? 'Produção pronta' : 'Fritadas'}</p><p class="num">${fe} de ${pl.nf}</p><p class="sub">${pronto ? 'tudo frito' + (pr.fim ? ' às ' + pr.fim : '') + ' · começou às ' + pr.ini : 'faltam ' + (pl.nf - fe) + ' · termina às ' + fim}</p>${ic}`,
      corpo: `<div class="lado"><section class="cartao" aria-label="Produção de hoje"><h2>Produção de hoje</h2><div class="prog${at.length ? ' neg' : ''}" role="img" aria-label="${pc}% frito"><i style="width:${pc}%"></i></div>
          <p class="estado" id="prod-estado">${pronto ? 'Tudo frito. Agora é embalar e entregar.' : at.length ? 'Do jeito que vai, ' + esc(atrasoTxt(at[0])) + '. Vale avisar.' : pl.ini === null ? 'No ritmo de ' + fr.min + ' min por fritada, termina às ' + fim + '.' : 'Dá tempo: no ritmo de ' + fr.min + ' min por fritada, termina às ' + fim + '.'}</p>
          <div class="lin"><span><b>Começou às</b></span><span class="v">${pr.ini}</span></div><div class="lin"><span><b>Já fritou</b></span><span class="v">${Math.min(pl.tot, fe * fr.por)} de ${pl.tot}</span></div>
          ${fe ? '<button class="link" data-a="prodMenos">Desfazer a última fritada</button>' : '<button class="link" data-a="prodParar">Não comecei ainda: desfazer</button>'}</section>${ents}</div>
        <div class="acoes">${pronto ? `<button class="pri" data-a="cozAba" data-id="encomendas">Ver ${o(w, 'as', 'os')} ${w.enc[1]} de hoje</button>` : `<button class="pri" data-a="prodMais">Fritada ${fe + 1} de ${pl.nf} pronta</button>`}</div>`}; }
  const tarde = !s.q && pl.ini !== null && ag > pl.ini, at = tarde ? atrasos(pl, 0, ag) : [], naoCabe = pl.ini !== null && pl.ini < 0;
  return {faixa: pl.ini === null ? `<p class="rot">Produção de ${dTxt}</p><p class="num">${pl.nf}</p><p class="sub">${pl.nf === 1 ? 'fritada' : 'fritadas'} · ${esc(unTxt2(w, pl.tot))} · ${dur(pl.min)} de fritura</p>${ic}`
      : naoCabe ? `<p class="rot">Fritura de ${dTxt}</p><p class="num">${dur(pl.min)}</p><p class="sub">não cabe antes da primeira entrega, às ${hh(pl.com[0].hora)}</p>${ic}`
      : `<p class="rot">${s.q ? 'Amanhã, comece a fritar às' : tarde ? 'Era para começar às' : 'Comece a fritar às'}</p><p class="num">${hm(pl.ini)}</p><p class="sub">${esc(unTxt2(w, pl.tot))} · ${nFrit(pl.nf)} · primeira entrega às ${hh(pl.com[0].hora)}</p>${ic}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A conta da fritura">${seg}<h2 class="sub3">A conta</h2>
        <div class="lin"><span><b>${esc(unTxt2(w, pl.tot))}</b><small>${n} ${w.enc[n === 1 ? 0 : 1]} para ${dTxt}</small></span><span class="v">${nFrit(pl.nf)}</span></div>
        <div class="lin"><span><b>${fr.por} por vez, ${fr.min} min cada</b><small>${pl.tot} ÷ ${fr.por} ${exato ? '=' : 'arredonda para'} ${nFrit(pl.nf)} × ${fr.min} min</small></span><span class="v">${dur(pl.min)}</span></div>
        <div class="lin"><span><b>Embalar e levar</b><small>antes de cada entrega</small></span><span class="v">${dur(fr.folga)}</span></div>
        ${pl.ini !== null && !naoCabe ? `<div class="lin tot"><span>Comece às</span><span class="v">${hm(pl.ini)}</span></div>` : ''}
        <p class="estado" id="prod-estado">${pl.ini === null ? `${o(w, 'Nenhuma', 'Nenhum')} ${w.enc[0]} de ${dTxt} tem hora combinada. Ponha a hora ${o(w, 'na', 'no')} ${w.enc[0]} e eu digo quando começar.`
          : naoCabe ? `São ${dur(pl.min)} de fritura: não cabe no dia da entrega. Adiante uma parte na véspera.`
          : at.length ? 'Já passou da hora. Começando agora, ' + esc(atrasoTxt(at[0])) + '. Vale avisar.'
          : `Começando às ${hm(pl.ini)}, cada entrega fica pronta ${dur(fr.folga)} antes da hora.`}</p></section>${ents}${mais2}</div>
      <div class="acoes">${s.q ? `<button class="pri" data-a="cozAba" data-id="encomendas">Ver ${o(w, 'as', 'os')} ${w.enc[1]}</button>` : '<button class="pri" data-a="prodComecar">Começar a produção</button>'}</div>`};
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
    if (!nome) { foco('#enc-nome'); return L.aviso('Diga de quem é ' + o(w, 'a ', 'o ') + w.enc[0] + '.'); }
    if (tel === null) { foco('#enc-tel'); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    if (!its.length) { if (w.por) { const e = L.$('[data-q]'); if (e) e.focus(); } return L.aviso(w.por ? 'Diga quantos ' + w.unid[1] + ' de cada.' : 'Escolha pelo menos ' + o(w, 'uma ', 'um ') + w.um + '.'); }
    if (!ehData(fo.dia || '')) { foco('#enc-dia'); return L.aviso('Diga o dia da entrega.'); }
    if (!ant && fo.dia < hoje()) { foco('#enc-dia'); return L.aviso('Esse dia já passou. Confira o dia da entrega.'); }
    if (hora && !/^\d\d:\d\d$/.test(hora)) { foco('#enc-hora'); return L.aviso('Confira a hora da entrega.'); }
    if (valor === null || !(valor > 0)) { foco('#enc-valor'); return L.aviso('Diga o valor ' + o(w, 'da ', 'do ') + w.enc[0] + ', só com números e vírgula.'); }
    if (sinal === null || sinal > valor) { foco('#enc-sinal'); return L.aviso(sinal === null ? 'Confira o sinal: só números e vírgula.' : 'O sinal não pode ser maior que o valor.'); }
    const q = R.conhece(f, nome, tel), id = s.id || novoId('ped', f);
    itens.poe(id, 'ped', Object.assign({id, prof: f.id, sp: '', av: '', ent: '', rp: '', rv: 0, cob: ''}, ant, {dia: fo.dia, hora, nome: q.nome, tel: q.tel, itens: its, total: valor, sinal: sinal || 0}, sinal ? {} : {sp: ''}));
    paraVer(id, cap(w.enc[0]) + o(w, ' guardada', ' guardado') + '. A mensagem com o preço' + (sinal ? ' e o sinal' : '') + ' já está pronta.');
  },
  encApagar: () => { st().apagar = true; redesenha(); }, encApagarNao: () => { st().apagar = false; redesenha(); },
  encApagarSim: () => { const p = atual(); if (p) { itens.tira(p.id); if (VL()) VL().apaga(p.id); } paraInicio(cap(W(L.ficha()).enc[0]) + o(W(L.ficha()), ' apagada', ' apagado')); },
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
  encDesfaz: () => { const p = atual(); if (!p || !p.ent) return; const k = p.cob && itens.pega(p.cob); if (k && !k.pago) itens.tira(k.id); muda(p, {ent: '', rp: '', rv: 0, cob: ''}); redesenha(); L.aviso('Voltou para ' + o(W(L.ficha()), 'as ', 'os ') + W(L.ficha()).enc[1] + ' por entregar.'); },
  cozAba: el => irAba(el.dataset.id),
  cozTenho: el => { const f = L.ficha(), c = cfg(f), h = hoje(), n = el.dataset.n, nomes = c.tem.dia === h ? c.tem.nomes.slice() : [], i = nomes.indexOf(n); if (i >= 0) nomes.splice(i, 1); else nomes.push(n); grava(f, {tem: {dia: h, nomes: nomes.slice(0, 80)}}); redesenha(); },
  recLista: () => { ui.rec = temRec(L.ficha()) ? null : {tela: 'lista', id: null, k: '', form: null}; ui.ocupado = false; L.render(); topo(); },
  // sem aba própria, a lista das receitas abre dentro da Produção
  recIr: () => { const f = L.ficha(); irAba(temRec(f) ? 'receitas' : 'producao'); if (!temRec(f)) { sr().tela = 'lista'; ui.ocupado = false; L.render(); topo(); } },
  recFechar: () => { ui.rec = null; ui.ocupado = false; L.render(); topo(); },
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
    grava(f, {pratos, subiu}); ui.rec = temRec(f) ? null : {tela: 'lista', id: null, k: '', form: null}; ui.ocupado = false; L.render(); topo();
    L.aviso(recs.length ? x.nome + ' subiu: ' + recs.length + ' ' + (recs.length === 1 ? w.um + ' ' + w.cara[0] : w.uns + ' ' + w.cara[1]) + '.' : 'Preço guardado em ' + x.em.size + ' ' + (x.em.size === 1 ? w.um : w.uns) + '.');
  },
  recCobrar: el => { const f = L.ficha(), c = cfg(f), a = (c.subiu || [])[+el.dataset.i], x = a && a.recs.find(y => y.id === el.dataset.id), p = x && receita(c, x.id); if (!p) return;
    grava(f, {pratos: c.pratos.map(y => y.id === p.id ? Object.assign({}, y, {valor: x.alvo}) : y)}); redesenha(); L.aviso(p.nome + ' passa a ' + fmt(x.alvo) + o(W(f), ' nas próximas ', ' nos próximos ') + W(f).enc[1] + '.'); },
  recEntendi: el => { const f = L.ficha(), c = cfg(f), i = +el.dataset.i; grava(f, {subiu: (c.subiu || []).filter((a, k) => k !== i)}); redesenha(); },
  prodQuando: el => { sp().q = el.dataset.q === '1' ? 1 : 0; redesenha(); },
  prodFrit: () => { const s = sp(), fr = frit(cfg(L.ficha())); s.tela = 'frit'; s.form = {por: fr ? String(fr.por) : '', min: fr ? String(fr.min) : '', folga: String(fr ? fr.folga : 30)}; ui.ocupado = true; L.render(); topo(); },
  prodVolta: () => { const s = sp(); s.tela = ''; s.form = null; ui.ocupado = false; L.render(); topo(); },
  prodFritSalvar: () => {
    const f = L.ficha(), s = sp(), fo = s.form || {}, num = (t, a, b) => { const x = String(t == null ? '' : t).trim(); return /^\d{1,3}$/.test(x) && +x >= a && +x <= b ? +x : null; }, foco = id => { const e = L.$(id); if (e) e.focus(); };
    const por = num(fo.por, 1, 999), min = num(fo.min, 1, 180), folga = String(fo.folga == null ? '' : fo.folga).trim() === '' ? 0 : num(fo.folga, 0, 240);
    if (por === null) { foco('#prod-por'); return L.aviso('Diga quantos ' + W(f).unid[1] + ' você frita por vez, só com números.'); }
    if (min === null) { foco('#prod-min'); return L.aviso('Diga quantos minutos leva cada fritada, só com números.'); }
    if (folga === null) { foco('#prod-folga'); return L.aviso('Confira os minutos para embalar e levar.'); }
    grava(f, {frit: {por, min, folga}}); s.tela = ''; s.form = null; ui.ocupado = false; L.render(); topo(); L.aviso('Guardado. Agora eu digo a hora de começar.');
  },
  prodComecar: () => { const f = L.ficha(), pl = plano(f, hoje()), h = hm(agora()); if (!pl.fr || !pl.tot) return; grava(f, {prod: {dia: hoje(), ini: h, feitas: 0, fim: ''}}); L.render(); topo(); L.aviso('Produção começada às ' + h + '. A cada fritada pronta, um toque.'); },
  prodMais: () => { const f = L.ficha(), pl = plano(f, hoje()), pr = prodDe(pl.c, hoje()); if (!pr || !pl.nf) return; const n = Math.min(pl.nf, (pr.feitas || 0) + 1); grava(f, {prod: Object.assign({}, pr, {feitas: n, fim: n >= pl.nf ? hm(agora()) : ''})}); redesenha(); if (n >= pl.nf) { topo(); L.aviso('Tudo frito. Agora é embalar e entregar.'); } },
  prodMenos: () => { const f = L.ficha(), pr = prodDe(cfg(f), hoje()); if (!pr) return; grava(f, {prod: Object.assign({}, pr, {feitas: Math.max(0, (pr.feitas || 0) - 1), fim: ''})}); redesenha(); },
  prodParar: () => { const f = L.ficha(); grava(f, {prod: {dia: ''}}); L.render(); topo(); L.aviso('Voltou para antes de começar.'); }
});
// o valor escrito à mão deixa de seguir as receitas; o sinal segue o valor até ser escrito também
document.addEventListener('input', ev => { const e = ev.target, fo = ui.enc && ui.enc.form; if (!fo) return;
  if (e.dataset && e.dataset.q) { const f = L.ficha(), w = W(f), n = parseInt(e.value.replace(/\D/g, ''), 10) || 0; fo.q[e.dataset.q] = Math.min(9999, n); acerta(f, fo);   // pedido em unidades: o valor e o sinal acompanham sem refazer a tela
    [['#enc-valor', fo.valor], ['#enc-sinal', fo.sinal]].forEach(x => { const q = L.$(x[0]); if (q) q.value = x[1]; }); const tt = L.$('#enc-tot'), sb = L.$('#enc-sub'), c = cfg(f), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]);
    if (tt) tt.textContent = totTxt(w, fo); if (sb) sb.textContent = its.length ? itensTxt(c, its, w) : 'escolha o que vai'; return; }
  if (e.id === 'enc-valor') { fo.vMeu = true; if (!fo.sMeu) { fo.sinal = metade(lerDin(e.value)); const q = L.$('#enc-sinal'); if (q) q.value = fo.sinal; } } else if (e.id === 'enc-sinal') fo.sMeu = true; });

/* ---------- lanches: a venda na hora, quanto sobra em cada lanche e no dia, e o estoque que avisa ----------
   Registros: 'ped' {dia, hora, n: ordem, itens: [[lanche, quantos, preço, custo, nome]], total, pg: 'd' dinheiro | 'x' Pix | 'f' fiado, nome, tel, cob}
              em 'fer-lanches': est: {nome do item: {q: quantos tem, min: avisar com quantos}} (só o que vai nos lanches em unidades) */
const temV = f => !!f && f.menu.some(m => m[4] === 'vendas');
const sv = () => ui.ven || (ui.ven = {tela: '', q: {}, pg: 'd', form: {nome: '', tel: ''}, id: null});
const se = () => ui.est || (ui.est = {tela: '', k: '', form: null});
ESTADOS.ven = () => ui.ven; ESTADOS.est = () => ui.est;
const nLan = n => n + (n === 1 ? ' lanche' : ' lanches'), PG = {d: 'dinheiro', x: 'Pix', f: 'fiado'}, EM = {d: 'em dinheiro', x: 'no Pix', f: 'no fiado'};
const focoEm = id => { const e = L.$(id); if (e) e.focus(); };
const vendas = (f, dia) => doProf('ped', f).filter(p => Array.isArray(p.itens) && PG[p.pg] && (!dia || p.dia === dia)).sort((a, b) => a.dia === b.dia ? (b.n || 0) - (a.n || 0) : a.dia < b.dia ? 1 : -1);
const qtdV = p => p.itens.reduce((t, i) => t + (i[1] || 0), 0), custoV = p => p.itens.reduce((t, i) => t + (i[3] || 0) * i[1], 0);
const somaV = vs => { const r = {n: 0, tot: 0, custo: 0, d: 0, x: 0, f: 0}; vs.forEach(p => { r.n += qtdV(p); r.tot += p.total || 0; r.custo += custoV(p); r[p.pg] += p.total || 0; }); r.sobra = r.tot - r.custo; return r; };
const vendaTxt = (c, p) => p.itens.map(i => { const r = receita(c, i[0]); return i[1] + ' ' + (r ? r.nome : i[4] || 'lanche apagado'); }).join(', ');
// o que mais rende: o lanche que mais deixou dinheiro nos últimos 7 dias (não é sempre o que mais vende)
function rende(f) {
  const de = mais(hoje(), -6), m = new Map(), c = cfg(f);
  vendas(f).filter(p => p.dia >= de).forEach(p => p.itens.forEach(i => { const r = receita(c, i[0]), a = m.get(i[0]) || {nome: r ? r.nome : i[4] || 'lanche apagado', n: 0, lucro: 0, custo: 0}; a.n += i[1]; a.lucro += ((i[2] || 0) - (i[3] || 0)) * i[1]; a.custo += (i[3] || 0) * i[1]; m.set(i[0], a); }));
  const l = [...m.values()]; return {top: l.filter(a => a.custo > 0).sort((a, b) => b.lucro - a.lucro)[0] || null, mais: l.slice().sort((a, b) => b.n - a.n)[0] || null};
}
// estoque: só o que vai nos lanches em unidades; cada venda desconta, desfazer devolve
const itensEst = c => ings(c).filter(x => x.un === 'un'), ek = x => x.nome.toLowerCase(), estDe = c => c.est || {};
const qT = q => q.toLocaleString('pt-BR', {maximumFractionDigits: 1});
const tenho = (c, x) => { const e = estDe(c)[ek(x)]; return e && Number.isFinite(e.q) ? e.q : null; };
const minDe = (c, x) => { const e = estDe(c)[ek(x)]; return e && e.min >= 0 ? e.min : 10; };
const usoDe = (c, x) => { const us = c.pratos.map(p => p.ing.filter(g => g[2] === 'un' && g[0].toLowerCase() === ek(x)).reduce((t, g) => t + g[1], 0)).filter(q => q > 0); return us.length ? Math.min(...us) : 1; };
const daPara = (c, x) => { const q = tenho(c, x); return q === null ? null : Math.max(0, Math.floor(q / usoDe(c, x))); };
const acabando = c => itensEst(c).map(x => ({x, q: tenho(c, x), n: daPara(c, x)})).filter(y => y.q !== null && y.q <= minDe(c, y.x));
const acabT = y => y.x.nome + (y.q <= 0 ? ' acabou' : ' está acabando'), acabS = y => y.q <= 0 ? 'reponha para continuar vendendo' : 'tem ' + qT(y.q) + ' · dá para mais ' + nLan(y.n);
const limite = (c, p) => p.ing.filter(g => g[2] === 'un' && g[1] > 0).map(g => { const q = tenho(c, {nome: g[0]}); return q === null ? null : {n: Math.floor(q / g[1]), nome: g[0]}; }).filter(Boolean).sort((a, b) => a.n - b.n)[0] || null;
function baixa(f, its, sinal) {
  const c = cfg(f), e = Object.assign({}, estDe(c)); let mudou = false;
  its.forEach(i => { const r = receita(c, i[0]); if (r) r.ing.forEach(g => { const k = g[0].toLowerCase(), a = e[k]; if (g[2] !== 'un' || !a || !Number.isFinite(a.q)) return; e[k] = Object.assign({}, a, {q: Math.max(0, Math.round((a.q - sinal * g[1] * i[1]) * 10) / 10)}); mudou = true; }); });
  if (mudou) grava(f, {est: e});
}
const subiuHoje = (f, c, w, r) => (c.subiu || []).forEach(a => { const n = a.recs.filter(x => receita(c, x.id)).length; if (n) r.push({g: 'Preço', t: a.nome + ' subiu', s: n + ' ' + (n === 1 ? w.um + ' ' + w.cara[0] : w.uns + ' ' + w.cara[1]), rot: 'Ver', a: temRec(f) ? 'hjAba' : 'recIr', id: 'receitas'}); });
function paraHojeV(f) {
  if (!temV(f)) return []; const c = cfg(f), r = [];
  acabando(c).forEach(y => r.push({g: 'Comprar', t: acabT(y), s: acabS(y), rot: 'Ver', a: 'hjAba', id: 'estoque'}));
  subiuHoje(f, c, W(f), r); return r;
}
// para o fechar o caixa: o que entrou em dinheiro e no Pix; o fiado só entra quando pagarem
function doDiaV(f, dia) {
  if (!temV(f)) return null; const k = somaV(vendas(f, dia)); if (!k.n) return null;
  return {ent: k.d + k.x, qtd: k.n, txt: nLan(k.n) + (k.n === 1 ? ' vendido' : ' vendidos') + (k.f ? ' (' + fmt(k.f) + ' no fiado não entram)' : '')};
}
function vendasInicio(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const s = sv(), vs = vendas(f, hoje()), k = somaV(vs), rd = rende(f), semCusto = c.pratos.every(p => !custoPrato(c, p));
  const formas = ['d', 'x', 'f'].filter(g => k[g]).map(g => fmt(k[g]) + ' ' + EM[g]).join(' · ');
  const r = {faixa: `<p class="rot">Vendas de hoje</p><p class="num">${fmt(k.tot)}</p><p class="sub">${k.n ? nLan(k.n) + (k.custo ? ' · ' + (k.sobra < 0 ? 'faltam ' : 'sobram ') + fmt(Math.abs(k.sobra)) : '') : 'nenhuma venda anotada hoje'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado">
      <section class="cartao" aria-label="O dia de hoje"><h2>O dia de hoje</h2>${k.n ? `<div class="lin"><span><b>Vendeu</b><small>${nLan(k.n)}</small></span><span class="v">${fmt(k.tot)}</span></div>${k.custo ? `<div class="lin"><span><b>Custou para fazer</b></span><span class="v">${fmt(k.custo)}</span></div><div class="lin tot${k.sobra < 0 ? ' neg' : ''}"><span>${k.sobra < 0 ? 'Faltou' : 'Sobrou'}</span><span class="v">${fmt(Math.abs(k.sobra))}</span></div>` : ''}
          <p class="peq nota" id="lan-formas">${formas}.${k.f ? ' O fiado está em ' + esc(f.cob.titulo) + ' e só entra no caixa quando pagarem.' : ''}</p>` : '<p class="peq nota">Nenhuma venda hoje. Toque em “Anotar venda”: diga o que saiu e como pagou.</p>'}
        ${semCusto ? `<p class="peq nota">Falta dizer o que vai em cada lanche. Com isso, eu mostro quanto custou e quanto sobrou.</p><button class="sec larga" data-a="cozAba" data-id="receitas">Abrir o ${esc(nomeAba(f, 'receitas'))}</button>` : ''}</section>
      ${rd.top ? `<section class="cartao" aria-label="O que mais rende"><h2>O que mais rende</h2><div class="lin tot"><span>${esc(rd.top.nome)}</span><span class="v">${fmt(rd.top.lucro)}</span></div>
        <p class="peq nota">Nos últimos 7 dias: ${rd.top.n} ${rd.top.n === 1 ? 'vendido' : 'vendidos'}, sobra ${fmt(rd.top.lucro / rd.top.n)} em cada um.${rd.mais && rd.mais.nome !== rd.top.nome && rd.mais.n > rd.top.n ? ' O mais vendido foi ' + esc(rd.mais.nome) + ' (' + rd.mais.n + '), que deixou ' + fmt(rd.mais.lucro) + '.' : ''}</p></section>` : ''}
      ${vs.length ? `<section class="cartao" aria-label="Vendas de hoje"><h2>Vendas de hoje</h2>${vs.slice(0, 15).map(p => `<button class="lin dia" data-a="lanSel" data-id="${esc(p.id)}" aria-expanded="${s.id === p.id ? 'true' : 'false'}"><span><b>${esc(vendaTxt(c, p))}</b><small>${p.hora ? 'às ' + esc(p.hora) + ' · ' : ''}${PG[p.pg]}${p.pg === 'f' && p.nome ? ' · ' + esc(p.nome) : ''}</small></span><span class="v">${fmt(p.total || 0)} ›</span></button>
          ${s.id === p.id ? `<div class="desf"><button class="sec larga perigo" data-a="lanDesfaz">Desfazer esta venda</button><p class="peq">Sai das vendas de hoje e o que foi contado volta para o estoque.</p></div>` : ''}`).join('')}${vs.length > 15 ? `<p class="peq nota">E mais ${vs.length - 15} ${vs.length - 15 === 1 ? 'venda' : 'vendas'} antes dessas.</p>` : ''}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="lanNova">Anotar venda</button>${L.tira(f)}</div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {c, k, rd, ac: acabando(c), custoPrato, qT, nLan}) : r;
}
function vendaForm(f) {
  const s = sv(), c = cfg(f), ac = acabando(c), its = c.pratos.map(p => [p, s.q[p.id] || 0]), n = its.reduce((t, x) => t + x[1], 0), tot = its.reduce((t, x) => t + x[0].valor * x[1], 0);
  return {compacta: true, faixa: `<button class="volta" data-a="lanInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">Venda</p><p class="num">${fmt(tot)}</p><p class="sub">${n ? nLan(n) : 'toque no que saiu'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O que saiu"><h2>O que saiu</h2>${ac.length ? `<p class="estado" id="lan-acabando">${ac.map(y => esc(acabT(y)) + (y.q > 0 ? ': dá para mais ' + nLan(y.n) : '')).join('. ')}.</p>` : ''}${its.map(([p, q]) => { const lim = limite(c, p), falta = lim && (q > lim.n || !lim.n);
        return `<div class="passo"><button class="toca" data-a="lanMais" data-id="${esc(p.id)}"><b>${esc(p.nome)}</b><small class="peq">${fmt(p.valor)}${falta ? ' · ' + (lim.n ? 'só tem ' + esc(lim.nome.toLowerCase()) + ' para ' + lim.n : 'acabou: ' + esc(lim.nome.toLowerCase())) : ''}</small></button><span class="pm curto"><button data-a="lanMenos" data-id="${esc(p.id)}" aria-label="Menos um ${esc(p.nome)}"${q ? '' : ' disabled'}>−</button><b>${q}</b><button data-a="lanMais" data-id="${esc(p.id)}" aria-label="Mais um ${esc(p.nome)}">+</button></span></div>`; }).join('')}
        <p class="peq nota">Cada toque no lanche é mais um.</p></section>
      <section class="cartao" aria-label="Como pagou"><h2>Como pagou</h2><div class="seg" role="group" aria-label="Forma de pagar">${[['d', 'Dinheiro'], ['x', 'Pix'], ['f', 'Fiado']].map(x => `<button data-a="lanPg" data-p="${x[0]}"${s.pg === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        ${s.pg === 'f' ? campo('ven', 'nome', 'Quem ficou devendo', s.form.nome, {txt: 1, ex: 'Carlos'}) + campo('ven', 'tel', 'WhatsApp, se tiver', s.form.tel, {tipo: 'tel', modo: 'tel', ex: '(11) 98888-7777', fim: 1}) + `<p class="peq nota">Fica em ${esc(f.cob.titulo)}, com o que levou. Só entra no caixa quando pagar.</p>` : '<p class="peq nota">Entra no fechar o caixa de hoje.</p>'}</section></div>
      <div class="acoes"><button class="pri" data-a="lanFechar">${n ? 'Fechar: ' + fmt(tot) + ' ' + EM[s.pg] : 'Fechar a venda'}</button></div>`};
}
function estoqueTela(f) {
  const c = cfg(f); if (!c.pratos.length) return P.comeco(f);
  const its = itensEst(c), ac = acabando(c), cont = its.filter(x => tenho(c, x) !== null).length, i = aba(f, 'estoque');
  const txt = 'Comprar para os lanches:\n' + ac.map(y => '- ' + y.x.nome + ': ' + (y.q <= 0 ? 'acabou' : 'tem ' + qT(y.q) + ', dá para mais ' + nLan(y.n))).join('\n');
  return {faixa: `<p class="rot">${esc(f.menu[i][0])}</p><p class="num${ac.length ? '' : ' txt'}">${ac.length ? ac.length : !its.length ? 'Vazio' : cont ? 'Em dia' : 'Contar'}</p><p class="sub">${ac.length ? (ac.length === 1 ? 'item acabando' : 'itens acabando') + ' · ' + cont + ' de ' + its.length + ' contados' : its.length ? cont + ' de ' + its.length + (its.length === 1 ? ' item contado' : ' itens contados') : 'o estoque sai do que vai em cada lanche'}</p>${svg(f.menu[i][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O que é contado"><h2>O que é contado</h2>${its.length ? its.map(x => { const q = tenho(c, x), baixo = q !== null && q <= minDe(c, x);
          return `<button class="lin dia" data-a="estAbrir" data-k="${esc(ek(x))}"><span><b>${esc(x.nome)}</b><small>${q === null ? 'diga quantos você tem' : 'dá para mais ' + nLan(daPara(c, x))}</small>${baixo ? `<small><span class="chip ${q <= 0 ? 'neg' : 'al'}">${q <= 0 ? 'acabou' : 'acabando'}</span></small>` : ''}</span><span class="v">${q === null ? 'contar' : qT(q)} ›</span></button>`; }).join('') + '<p class="peq nota">Entra aqui o que vai nos lanches em unidades. Cada venda desconta sozinha; desfazer a venda devolve. O que vai em gramas não é contado.</p>'
        : `<p class="peq nota">Nada para contar ainda. No ${esc(nomeAba(f, 'receitas'))}, diga o que vai em cada lanche em unidades (pão, hambúrguer, salsicha): cada um aparece aqui.</p>`}</section></div>
      <div class="acoes">${ac.length ? `<a class="pri" id="est-lista" href="${esc(zap('', txt))}" target="_blank" rel="noopener">Mandar para mim a lista do que comprar</a>` : `<button class="pri" data-a="cozAba" data-id="${its.length ? 'vendas' : 'receitas'}">${its.length ? 'Ver as vendas' : 'Abrir o ' + esc(nomeAba(f, 'receitas'))}</button>`}</div>`};
}
function estItem(f) {
  const s = se(), c = cfg(f), x = itensEst(c).find(y => ek(y) === s.k); if (!x) { ui.est = null; ui.ocupado = false; return estoqueTela(f); }
  const q = tenho(c, x), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="estLista">‹ ${esc(nomeAba(f, 'estoque'))}</button><p class="rot">${esc(x.nome)}</p><p class="num${q === null ? ' txt' : ''}">${q === null ? 'Quantos tem?' : qT(q)}</p><p class="sub">${q === null ? 'conte uma vez: depois, cada venda desconta sozinha' : 'dá para mais ' + nLan(daPara(c, x)) + ' · vai em ' + nLan(x.em.size)}</p>`,
    corpo: `<div class="lado">${q !== null ? `<section class="cartao" aria-label="Comprei"><h2>Comprei</h2>${campo('est', 'mais', 'Quantos chegaram', fo.mais, {modo: 'decimal', ex: '24', fim: 1})}<p class="peq nota">Soma ao que você já tem.</p></section>` : ''}
      <section class="cartao" aria-label="Contagem"><h2>${q === null ? 'Contagem' : 'Contei de novo'}</h2>${campo('est', 'q', 'Tenho agora', fo.q, {modo: 'decimal', ex: '30'})}${campo('est', 'min', 'Avisar quando tiver', fo.min, {modo: 'numeric', ex: '10', dica: 'ou menos', fim: 1})}${q !== null ? '<button class="sec larga" data-a="estSalvar">Guardar a contagem</button>' : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="${q === null ? 'estSalvar' : 'estSomar'}">${q === null ? 'Guardar a contagem' : 'Somar ao estoque'}</button></div>`};
}
const paraVendas = msg => { ui.ven = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraEstoque = msg => { ui.est = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const numEst = t => { const x = String(t == null ? '' : t).trim().replace(',', '.'); return /^\d{1,5}(\.\d)?$/.test(x) ? +x : null; };
const poeEst = (f, k, m) => { const e = Object.assign({}, estDe(cfg(f))); e[k] = Object.assign({}, e[k], m); grava(f, {est: e}); };
Object.assign(A, {
  lanInicio: () => paraVendas(),
  lanNova: () => { ui.ven = null; const s = sv(); s.tela = 'form'; ui.ocupado = true; L.render(); topo(); },
  lanMais: el => { const s = sv(), id = el.dataset.id; s.q[id] = Math.min(99, (s.q[id] || 0) + 1); redesenha(); },
  lanMenos: el => { const s = sv(), id = el.dataset.id; s.q[id] = Math.max(0, (s.q[id] || 0) - 1); redesenha(); },
  lanPg: el => { const s = sv(); s.pg = PG[el.dataset.p] ? el.dataset.p : 'd'; redesenha(); if (s.pg === 'f') focoEm('#ven-nome'); },
  lanFechar: () => {
    const f = L.ficha(), s = sv(), c = cfg(f), its = c.pratos.filter(p => s.q[p.id] > 0).map(p => [p.id, s.q[p.id], p.valor, Math.round(custoPrato(c, p)), p.nome]);
    if (!its.length) return L.aviso('Toque no que saiu: cada toque é mais um lanche.');
    const fiado = s.pg === 'f', nome = so(s.form.nome, 60), tel = lerTel(s.form.tel), total = its.reduce((t, i) => t + i[2] * i[1], 0);
    if (fiado && !nome) { focoEm('#ven-nome'); return L.aviso('Diga quem ficou devendo.'); }
    if (fiado && tel === null) { focoEm('#ven-tel'); return L.aviso('Confira o WhatsApp: DDD e número. Ou deixe em branco.'); }
    const antes = new Set(acabando(c).map(y => ek(y.x))), id = novoId('ped', f), d = new Date(), hora = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    const p = {id, prof: f.id, dia: hoje(), hora, n: Math.max(Date.now(), ...vendas(f).map(v => (v.n || 0) + 1)), itens: its, total, pg: s.pg, nome: fiado ? nome : '', tel: fiado ? tel || '' : '', cob: ''};
    if (fiado) p.cob = R.criar(f, {nome, tel: tel || '', valor: total, motivo: so(vendaTxt(c, p), 60), dia: hoje()}) || '';
    itens.poe(id, 'ped', p); baixa(f, its, 1);
    const novo = acabando(cfg(f)).find(y => !antes.has(ek(y.x)));
    paraVendas('Venda anotada: ' + fmt(total) + ' ' + EM[s.pg] + '.' + (novo ? ' ' + acabT(novo) + ': ' + acabS(novo) + '.' : ''));
  },
  lanSel: el => { const s = sv(); s.id = s.id === el.dataset.id ? null : el.dataset.id; redesenha(); },
  lanDesfaz: () => {
    const f = L.ficha(), s = sv(), p = s.id && itens.pega(s.id); if (!p || !PG[p.pg] || !Array.isArray(p.itens)) return;
    const k = p.cob && itens.pega(p.cob), pago = !!(k && k.pago); if (k && !k.pago) itens.tira(k.id);
    baixa(f, p.itens, -1); itens.tira(p.id); s.id = null; redesenha(); L.aviso('Venda desfeita.' + (pago ? ' O fiado dela já tinha sido pago: confira em ' + f.cob.titulo + '.' : ''));
  },
  estLista: () => paraEstoque(),
  estAbrir: el => { const f = L.ficha(), c = cfg(f), x = itensEst(c).find(y => ek(y) === el.dataset.k); if (!x) return; const s = se(), q = tenho(c, x); s.tela = 'item'; s.k = ek(x); s.form = {mais: '', q: q === null ? '' : qT(q), min: String(minDe(c, x))}; ui.ocupado = true; L.render(); topo(); focoEm(q === null ? '#est-q' : '#est-mais'); },
  estSomar: () => {
    const f = L.ficha(), s = se(), c = cfg(f), x = itensEst(c).find(y => ek(y) === s.k), n = numEst((s.form || {}).mais); if (!x) return;
    if (n === null || !(n > 0)) { focoEm('#est-mais'); return L.aviso('Diga quantos chegaram, só com números.'); }
    const q = Math.round(((tenho(c, x) || 0) + n) * 10) / 10; poeEst(f, s.k, {q}); paraEstoque(x.nome + ': agora tem ' + qT(q) + '.');
  },
  estSalvar: () => {
    const f = L.ficha(), s = se(), c = cfg(f), x = itensEst(c).find(y => ek(y) === s.k), fo = s.form || {}, q = numEst(fo.q), min = String(fo.min == null ? '' : fo.min).trim() === '' ? 10 : numEst(fo.min); if (!x) return;
    if (q === null) { focoEm('#est-q'); return L.aviso('Diga quantos você tem agora, só com números.'); }
    if (min === null) { focoEm('#est-min'); return L.aviso('Diga com quantos eu devo avisar, só com números.'); }
    poeEst(f, s.k, {q, min}); paraEstoque('Contagem guardada: ' + x.nome + ', ' + qT(q) + '.');
  }
});

return [
  {nome: 'encomendas', entrar: () => { if (ui.enc) { ui.enc.tela = ''; ui.enc.form = null; ui.enc.id = null; ui.enc.entrega = false; } }, u: {tem, paraHoje, msg, subiram: f => { const c = cfg(f); return (c.subiu || []).flatMap((a, i) => a.recs.map(x => ({x, p: receita(c, x.id)})).filter(y => y.p && y.p.valor < y.x.alvo).map(y => ({i, nome: a.nome, id: y.p.id, prato: y.p.nome, valor: y.p.valor, alvo: y.x.alvo}))); }, custoDe: (f, its) => custoDe(cfg(f), its, W(f)), itensTxt: (f, its) => itensTxt(cfg(f), its, W(f)), nomeRec: (f, id) => (receita(cfg(f), id) || {}).nome || ''},
    tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? ver(f) : inicio(f); }, doDia},
  {nome: 'receitas', entrar: () => { ui.rec = null; },
    tela: f => { const s = sr(); return ui.car && ui.car.tela === 'prato' && ui.car.form ? P.pratoForm(f) : s.tela === 'ver' ? recVer(f) : s.tela === 'preco' && s.form ? recPreco(f) : receitas(f); }},
  {nome: 'aComprar', tela: comprasTela},
  {nome: 'producao', entrar: () => { ui.rec = null; ui.prod = null; },
    tela: f => { const s = sr(); return ui.car && ui.car.tela === 'prato' && ui.car.form ? P.pratoForm(f) : s.tela === 'ver' ? recVer(f) : s.tela === 'preco' && s.form ? recPreco(f) : s.tela === 'lista' ? receitas(f) : producao(f); }},
  {nome: 'vendas', entrar: () => { ui.ven = null; }, u: {tem: temV, paraHoje: paraHojeV},
    tela: f => sv().tela === 'form' ? vendaForm(f) : vendasInicio(f), doDia: doDiaV},
  {nome: 'estoque', entrar: () => { ui.est = null; },
    tela: f => { const s = se(); return s.tela === 'item' && s.form ? estItem(f) : estoqueTela(f); }}
];
});

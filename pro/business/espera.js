/* Lectnex Business · frete · Espera: o relógio da hora parada, para cobrar a espera sem discussão.
   "Cheguei" começa a contar; "Carregamos" para. Os primeiros 30 minutos são grátis; depois vale o preço da hora de espera
   que a pessoa disse em Calcular. No fim sai a mensagem pronta, com a hora de chegada, a hora em que começou e a conta.
   Não usa GPS: a hora é a do toque no botão. Registro: 'esp' {dia, ini, fim, nome, tel, valor, cob}. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, hoje, ehData, p2} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, telTxt, campo, zap, apagarBloco, ddmm} = R.u;
const GRATIS = 30 * 60000;
const st = () => ui.esp || (ui.esp = {tela: '', id: null, form: {nome: '', tel: ''}, apagar: false});
ESTADOS.esp = () => ui.esp;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const preco = f => { const c = itens.pega('fer-' + f.id); return c && c.esp > 0 ? c.esp : 0; };
const todas = f => doProf('esp', f).filter(e => ehData(e.dia || '') && e.ini > 0).sort((a, b) => b.ini - a.ini);
const aberta = f => todas(f).find(e => !e.fim) || null;
const hm = ts => { const d = new Date(ts); return d.getHours() + ':' + p2(d.getMinutes()); };
const dur = ms => { const m = Math.max(0, Math.floor(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h' + p2(m % 60) : m + ' min'; };
const cobrados = e => Math.max(0, Math.floor(((e.fim || Date.now()) - e.ini - GRATIS) / 60000));          // minutos depois dos 30 grátis
const valor = (e, pr) => Math.round(cobrados(e) * pr / 60 / 100) * 100;                                    // em reais inteiros
const primeiro = n => (n || '').split(' ')[0];
const fretesHoje = f => doProf('marc', f).filter(m => m.dia === hoje() && !m.st && m.nome).sort((a, b) => (a.hora || '') < (b.hora || '') ? -1 : 1).slice(0, 4);
function mensagem(e, pr) { const v = e.valor || 0, p = L.S.pix;
  return `Oi${e.nome ? ', ' + primeiro(e.nome) : ''}! Cheguei às ${hm(e.ini)} e começamos às ${hm(e.fim)}: ${dur(e.fim - e.ini)} de espera.\nCombinado: 30 minutos grátis e, depois, ${fmt(pr)} por hora.\n${v ? 'Espera a acertar: ' + cobrados(e) + ' min, ' + fmt(v) + '.' + (p ? '\nMeu Pix: ' + p.chave + ' (' + p.nome + ')' : '') : 'Ficou dentro dos 30 minutos grátis: nada a acertar.'}`; }

function linhaDe(e) { const c = e.cob && itens.pega(e.cob);
  return `<button class="lin dia" data-a="espVer" data-id="${esc(e.id)}"><span><b>${esc(e.nome || 'Espera')}</b><small>${ddmm(e.dia)} · ${dur(e.fim - e.ini)} parado${c ? c.pago ? ' · pago' : ' · a receber' : ''}</small></span><span class="v">${e.valor ? fmt(e.valor) : 'grátis'} ›</span></button>`; }
function parado(f) {
  const s = st(), pr = preco(f), ant = todas(f).filter(e => e.fim).slice(0, 8), hj = fretesHoje(f);
  if (!pr) return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Falta o preço</p><p class="sub">Diga quanto você cobra pela hora de espera em ${esc(f.menu[0][0])}, nos seus preços.</p>${svg(f.menu[ui.tab][1], 'motivo')}`, corpo: `<div class="acoes"><button class="pri" data-a="espPrecos">Dizer o preço da hora de espera</button></div>`};
  return {faixa: `<p class="rot">Relógio da espera</p><p class="num txt">Chegou?</p><p class="sub">30 minutos grátis. Depois, ${fmt(pr)} por hora.</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="De quem é a espera"><h2>De quem é a espera</h2>${hj.length ? `<div class="rapido col">${hj.map(m => `<button data-a="espQuem" data-id="${esc(m.id)}">${esc(m.nome)} · ${esc((m.hora || '').replace(/^0/, ''))}</button>`).join('')}</div>` : ''}
        ${campo('esp', 'nome', 'Cliente', s.form.nome, {txt: 1, ex: 'pode ficar em branco'})}${campo('esp', 'tel', 'WhatsApp, com DDD', s.form.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}
        <p class="peq nota">A hora que vale é a do toque no botão. Avise o cliente que você chegou.</p></section>
      ${ant.length ? `<section class="cartao" aria-label="Esperas anteriores"><h2>Esperas anteriores</h2>${ant.map(linhaDe).join('')}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="espChegar">Cheguei: começar a contar</button>${L.tira(f)}</div>`};
}
function contando(f, e) {
  const pr = preco(f), t = Date.now() - e.ini, v = valor(e, pr);
  return {faixa: `<p class="rot">Esperando${e.nome ? ' ' + esc(primeiro(e.nome)) : ''} desde as ${hm(e.ini)}</p><p class="num" id="esp-valor">${fmt(v)}</p><p class="sub" id="esp-sub">${t < GRATIS ? 'parado há ' + dur(t) + ' · grátis até as ' + hm(e.ini + GRATIS) : 'parado há ' + dur(t) + ' · ' + cobrados(e) + ' min cobrados'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A conta da espera"><div class="lin"><span><b>Chegada</b><small>a hora do seu toque</small></span><span class="v">${hm(e.ini)}</span></div>
        <div class="lin"><span><b>Grátis até</b><small>os primeiros 30 minutos</small></span><span class="v">${hm(e.ini + GRATIS)}</span></div>
        <div class="lin"><span><b>Depois disso</b><small>conta por minuto</small></span><span class="v">${fmt(pr)} por hora</span></div>
        <button class="sec larga" data-a="espAntes">Cheguei 5 minutos antes</button>${apagarBloco(st(), 'esta espera', 'espApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="espParar">Carregamos: parar o relógio</button></div>`};
}
function ver(f) {
  const s = st(), e = itens.pega(s.id); if (!e || !e.fim) { s.tela = ''; s.id = null; return parado(f); }
  const pr = e.pr || preco(f), msg = mensagem(e, pr), c = e.cob && itens.pega(e.cob);
  return {compacta: true, faixa: `<button class="volta" data-a="espInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${esc(e.nome || 'Espera')} · ${ddmm(e.dia)}</p><p class="num">${fmt(e.valor || 0)}</p><p class="sub">${dur(e.fim - e.ini)} parado · ${e.valor ? cobrados(e) + ' min cobrados' : 'dentro dos 30 minutos grátis'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta</h2><p class="msg" id="esp-msg">${esc(msg)}</p>
        ${e.valor ? c ? `<p class="peq nota">${c.pago ? 'Já foi paga.' : 'Está em ' + esc(f.cob.titulo) + ', a receber.'}</p>` : '<button class="sec larga" data-a="espCobrar">Pôr como a receber</button>' : ''}${apagarBloco(s, 'esta espera', 'espApagar')}</section></div>
      <div class="acoes"><a class="pri" href="${esc(zap(e.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a></div>`};
}
// o relógio anda sozinho enquanto a tela está aberta
function vivo() { const f = L.ficha(); if (!f || f.id !== 'frete' || document.hidden || f.menu[ui.tab][4] !== 'espera') return; const e = aberta(f), a = L.$('#esp-valor'), b = L.$('#esp-sub'); if (!e || !a || !b) return;
  const t = Date.now() - e.ini, tv = fmt(valor(e, preco(f))).replace(/R\$ /g, 'R$\u00A0'), ts = t < GRATIS ? 'parado há ' + dur(t) + ' · grátis até as ' + hm(e.ini + GRATIS) : 'parado há ' + dur(t) + ' · ' + cobrados(e) + ' min cobrados';
  if (!a.querySelector('.rs') && a.textContent !== tv) a.textContent = tv; if (b.textContent !== ts) b.textContent = ts; }
setInterval(vivo, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) vivo(); });

const inicio = msg => { const s = st(); s.tela = ''; s.id = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
Object.assign(A, {
  espInicio: () => inicio(),
  espPrecos: () => { ui.tab = 0; ui.esp = null; if (A.frtPrecos) A.frtPrecos(); else L.render(); },
  espQuem: el => { const m = itens.pega(el.dataset.id), s = st(); if (!m) return; s.form.nome = m.nome; s.form.tel = telTxt(m.tel || ''); redesenha(); },
  espChegar: () => { const f = L.ficha(), s = st(), tel = lerTel(s.form.tel); if (aberta(f)) return inicio(); if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    const nome = so(s.form.nome, 60), q = nome ? R.conhece(f, nome, tel) : {nome: '', tel: tel || ''}, id = novoId('esp', f);
    itens.poe(id, 'esp', {id, prof: f.id, dia: hoje(), ini: Date.now(), fim: 0, nome: q.nome, tel: q.tel, valor: 0, cob: ''}); s.form = {nome: '', tel: ''}; inicio('Contando desde as ' + hm(Date.now()) + '. Grátis por 30 minutos.'); },
  espAntes: () => { const f = L.ficha(), e = aberta(f); if (!e) return; itens.poe(e.id, 'esp', Object.assign({}, e, {ini: e.ini - 300000})); redesenha(); L.aviso('Chegada acertada para as ' + hm(e.ini - 300000)); },
  espParar: () => { const f = L.ficha(), e = aberta(f), s = st(); if (!e) return inicio(); const pr = preco(f), n = Object.assign({}, e, {fim: Date.now(), pr}); n.valor = valor(n, pr);
    itens.poe(e.id, 'esp', n); s.tela = 'ver'; s.id = e.id; s.apagar = false; L.render(); topo(); L.aviso(n.valor ? 'Espera de ' + dur(n.fim - n.ini) + ': ' + fmt(n.valor) + ' a acertar.' : 'Ficou dentro dos 30 minutos grátis.'); },
  espVer: el => { const s = st(); s.tela = 'ver'; s.id = el.dataset.id; s.apagar = false; L.render(); topo(); },
  espCobrar: () => { const f = L.ficha(), s = st(), e = itens.pega(s.id); if (!e || !e.valor || (e.cob && itens.pega(e.cob))) return;
    const cob = R.criar(f, {nome: e.nome || 'Espera', tel: e.tel, valor: e.valor, motivo: 'Espera de ' + cobrados(e) + ' min no frete de ' + ddmm(e.dia), dia: hoje()}); itens.poe(e.id, 'esp', Object.assign({}, e, {cob})); redesenha(); L.aviso('Está em ' + f.cob.titulo + ', a receber.'); },
  espApagar: () => { st().apagar = true; redesenha(); }, espApagarNao: () => { st().apagar = false; redesenha(); },
  espApagarSim: () => { const f = L.ficha(), s = st(), e = s.tela === 'ver' ? itens.pega(s.id) : aberta(f); if (e) itens.tira(e.id); inicio('Espera apagada'); }
});
return {nome: 'espera', u: {aberta, valor, preco, dur, GRATIS}, entrar: () => { if (ui.esp) { ui.esp.tela = ''; ui.esp.id = null; ui.esp.apagar = false; } },
  tela: f => { const s = st(), e = aberta(f); return s.tela === 'ver' && s.id ? ver(f) : e ? contando(f, e) : parado(f); }};
});

/* Lectnex Business · entregador · Acerto por loja: para quem entrega direto para lojas, sem aplicativo no meio.
   Cada loja tem o valor da entrega e da devolução. Na rua, um toque soma uma entrega. No fim da semana, o acerto sai pronto:
   dia por dia, com devolução e taxa extra, e vira uma cobrança em A receber. O dinheiro só entra no dia quando a loja paga.
   O valor fica gravado em cada dia: mudar o preço da loja não mexe no que já foi feito.
   Registros: 'loja' {nome, tel, v, dv} e 'lent' (um dia em uma loja) {loja, dia, n, dev, ext, exq, v, dv, cob: id da cobrança} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, diaCurto} = U, R = L.mods.receber, {campo, apagarBloco, so, zap, novoId, doProf, ESTADOS, lerTel, telTxt, ddmm} = R.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const st = () => ui.loj || (ui.loj = {tela: '', id: '', dia: '', form: null, apagar: false});
ESTADOS.loj = () => ui.loj;
const nb = t => t.replace(/R\$ /g, 'R$\u00A0'), ne = n => n + (n === 1 ? ' entrega' : ' entregas'), nd = n => n + (n === 1 ? ' devolução' : ' devoluções');
const lojas = f => doProf('loja', f).filter(l => l.nome).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const cobrado = e => !!(e.cob && itens.pega(e.cob));   // se a cobrança foi apagada, o dia volta a ficar para acertar
const dias = (f, id) => doProf('lent', f).filter(e => e.loja === id && ehData(e.dia || '')).sort((a, b) => a.dia < b.dia ? -1 : 1);
const abertos = (f, id) => dias(f, id).filter(e => !cobrado(e) && (e.n || e.dev || e.ext));
const valor = e => (e.n || 0) * (e.v || 0) + (e.dev || 0) * (e.dv || 0) + (e.ext || 0), soma = l => l.reduce((s, e) => s + valor(e), 0), qtd = l => l.reduce((s, e) => s + (e.n || 0), 0);
const linhaDia = e => [ne(e.n || 0), e.dev ? nd(e.dev) : '', e.ext ? 'extra de ' + fmt(e.ext) + (e.exq ? ' (' + e.exq + ')' : '') : ''].filter(Boolean).join(', ');
const periodo = l => l.length ? (l[0].dia === l[l.length - 1].dia ? ddmm(l[0].dia) : ddmm(l[0].dia) + ' a ' + ddmm(l[l.length - 1].dia)) : '';
// o dia de hoje de uma loja, ainda sem cobrança
const doDiaLoja = (f, l, dia) => dias(f, l.id).find(e => e.dia === dia && !cobrado(e)) || null;
function muda(f, l, dia, fn) { const e = doDiaLoja(f, l, dia) || {id: novoId('lent', f), prof: f.id, loja: l.id, dia, n: 0, dev: 0, ext: 0, exq: '', v: l.v, dv: l.dv, cob: ''}, n = Object.assign({}, e, fn(e)); if (!n.n && !n.dev && !n.ext) { if (itens.pega(n.id)) itens.tira(n.id); return n; } itens.poe(n.id, 'lent', n); return n; }

/* o cartão das lojas, no Turno e em Apps */
function cartao(f, curto) {
  if (L.VER) return ''; const l = lojas(f); if (!l.length) return curto ? '' : `<section class="cartao" aria-label="Lojas"><h2>Entrega direto para lojas?</h2><p class="peq">Anote as entregas de cada loja com um toque. O acerto da semana sai pronto para cobrar.</p><button class="sec larga" data-a="lojNova">Pôr uma loja</button></section>`;
  const tot = l.reduce((s, x) => s + soma(abertos(f, x.id)), 0);
  return `<section class="cartao" aria-label="Lojas"><h2>Lojas${tot ? ' · ' + fmt(tot) + ' para acertar' : ''}</h2>${l.map(x => { const h = doDiaLoja(f, x, hoje()), ab = abertos(f, x.id); return `<div class="passo"><button class="toca" data-a="lojVer" data-id="${esc(x.id)}"><b>${esc(x.nome)} ›</b><small class="peq">${h ? 'hoje, ' + linhaDia(h) : 'hoje, nenhuma'}${ab.length ? ' · acerto ' + fmt(soma(ab)) : ''}</small></button><span class="pm"><button data-a="lojMais" data-id="${esc(x.id)}" aria-label="Mais uma entrega: ${esc(x.nome)}">+</button></span></div>`; }).join('')}
    <button class="link" data-a="lojNova">Pôr outra loja</button></section>`;
}
function ver(f, l) {
  const s = st(), ab = abertos(f, l.id), h = doDiaLoja(f, l, hoje()) || {n: 0, dev: 0, ext: 0}, cobs = [...new Set(dias(f, l.id).filter(cobrado).map(e => e.cob))].map(id => itens.pega(id)).sort((a, b) => a.dia < b.dia ? 1 : -1).slice(0, 6);
  const passo = (c, rot, v) => `<div class="passo"><span><b>${rot}</b><small class="peq">${v ? fmt(v) + ' cada' : 'sem cobrar'}</small></span><span class="pm curto"><button data-a="lojPasso" data-c="${c}" data-d="-1" aria-label="Menos: ${rot}"${h[c] ? '' : ' disabled'}>−</button><b>${h[c] || 0}</b><button data-a="lojPasso" data-c="${c}" data-d="1" aria-label="Mais: ${rot}">+</button></span></div>`;
  return {compacta: true, faixa: `<button class="volta" data-a="lojSai">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${esc(l.nome)} · para acertar</p><p class="num">${fmt(soma(ab))}</p><p class="sub">${ab.length ? ne(qtd(ab)) + ' · ' + periodo(ab) : 'Nada para acertar agora.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Hoje"><h2>Hoje</h2>${passo('n', 'Entregas', l.v)}${passo('dev', 'Devoluções', l.dv)}
        <button class="lin dia" data-a="lojDia" data-dia="${hoje()}"><span><b>Taxa extra</b><small>${h.ext ? esc(h.exq || 'de hoje') : 'chuva, longe, espera'}</small></span><span class="v">${h.ext ? fmt(h.ext) : 'pôr'} ›</span></button></section>
      <section class="cartao" aria-label="Dia por dia"><h2>Dia por dia</h2>${ab.slice().reverse().map(e => `<button class="lin dia" data-a="lojDia" data-dia="${e.dia}"><span><b>${e.dia === hoje() ? 'Hoje' : diaCurto(e.dia)}</b><small>${esc(linhaDia(e))}</small></span><span class="v">${fmt(valor(e))} ›</span></button>`).join('') || '<p class="peq">As entregas aparecem aqui, dia por dia, até o acerto.</p>'}<button class="link" data-a="lojDia" data-dia="">Anotar outro dia</button></section>
      ${cobs.length ? `<section class="cartao" aria-label="Acertos já cobrados"><h2>Acertos já cobrados</h2>${cobs.map(c => `<div class="lin"><span><b>${esc(c.motivo || ddmm(c.dia))}</b><small>${c.pago ? 'pago em ' + ddmm(c.pagoDia || c.dia) : 'falta receber, desde ' + ddmm(c.dia)}</small></span><span class="v">${fmt(c.valor)}</span></div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="A loja"><div class="lin"><span><b>${fmt(l.v)} por entrega</b><small>${[l.dv ? fmt(l.dv) + ' por devolução' : 'devolução sem cobrar', l.tel ? telTxt(l.tel) : 'sem WhatsApp'].join(' · ')}</small></span><button class="sec" data-a="lojEdita">Mudar</button></div>
        ${s.apagar && ab.length ? `<p class="estado">Atenção: ${fmt(soma(ab))} ainda não foram cobrados desta loja.</p>` : ''}${apagarBloco(s, 'a loja ' + l.nome, 'lojApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="lojAcerto"${soma(ab) ? '' : ' disabled'}>Fazer o acerto</button></div>`};
}
function form(f, l) {
  const fo = st().form;
  return {compacta: true, faixa: `<button class="volta" data-a="${l ? 'lojVolta' : 'lojSai'}">‹ Voltar</button><p class="rot">${l ? 'Acertar a loja' : 'Loja nova'}</p><p class="num txt">${esc(so(fo.nome, 24)) || 'Para quem você entrega?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A loja">${campo('loj', 'nome', 'Nome da loja', fo.nome, {txt: 1, ex: 'Pizzaria do Zé'})}${campo('loj', 'v', 'Quanto a loja paga por entrega', fo.v, {modo: 'decimal', ex: '8'})}${campo('loj', 'dv', 'E por devolução', fo.dv, {modo: 'decimal', ex: '0', dica: 'Quando você volta com o pedido. Se não cobra, deixe em branco.'})}${campo('loj', 'tel', 'WhatsApp de quem paga, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}
      ${l ? '<p class="peq nota">O valor novo vale das próximas entregas em diante. O que já está anotado não muda.</p>' : ''}</section></div><div class="acoes"><button class="pri" data-a="lojSalva">Guardar a loja</button></div>`};
}
function dia(f, l) {
  const s = st(), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="lojVolta">‹ ${esc(l.nome)}</button><p class="rot">${esc(l.nome)}</p><p class="num txt">${s.dia ? s.dia === hoje() ? 'Hoje' : diaCurto(s.dia) : 'Outro dia'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O dia">${s.dia ? '' : campo('loj', 'dia', 'Que dia', fo.dia, {tipo: 'date', max: hoje()})}${campo('loj', 'n', 'Entregas', fo.n, {modo: 'numeric', ex: '0'})}${campo('loj', 'dev', 'Devoluções', fo.dev, {modo: 'numeric', ex: '0'})}${campo('loj', 'ext', 'Taxa extra', fo.ext, {modo: 'decimal', ex: '0'})}${campo('loj', 'exq', 'Extra de quê', fo.exq, {txt: 1, ex: 'chuva, bairro longe', fim: 1})}</section></div><div class="acoes"><button class="pri" data-a="lojDiaSalva">Guardar o dia</button></div>`};
}
const doAcerto = (f, l, s) => abertos(f, l.id).filter(e => !s.ontem || e.dia < hoje());
function texto(f, l, ab) { const p = L.S.pix;
  return `Oi! Segue o acerto das entregas${l.nome ? ' de ' + l.nome : ''}, ${ab.length > 1 && periodo(ab).includes(' a ') ? 'de ' : 'dia '}${periodo(ab)}:\n${ab.map(e => '• ' + ddmm(e.dia) + ': ' + linhaDia(e) + ' = ' + fmt(valor(e))).join('\n')}\n\nTotal: ${fmt(soma(ab))} (${ne(qtd(ab))}).${p ? `\n\nMeu Pix: ${p.chave}\n(${p.nome})` : ''}`; }
function acerto(f, l) {
  const s = st(), tudo = abertos(f, l.id), temHoje = tudo.some(e => e.dia === hoje()) && tudo.some(e => e.dia < hoje()), ab = doAcerto(f, l, s), t = texto(f, l, ab);
  return {compacta: true, faixa: `<button class="volta" data-a="lojVolta">‹ ${esc(l.nome)}</button><p class="rot">Acerto com ${esc(l.nome)}</p><p class="num">${fmt(soma(ab))}</p><p class="sub">${ne(qtd(ab))} · ${periodo(ab)}</p>`,
    corpo: `<div class="lado">${temHoje ? `<section class="cartao" aria-label="Até quando"><h2>Até quando</h2><div class="seg n2" role="group" aria-label="Até quando"><button data-a="lojAte" data-v=""${s.ontem ? ' aria-pressed="false"' : ' class="on" aria-pressed="true"'}>Com hoje</button><button data-a="lojAte" data-v="1"${s.ontem ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>Só até ontem</button></div></section>` : ''}
      <section class="cartao" aria-label="A mensagem"><h2>A mensagem que vai</h2><p class="msg">${esc(t)}</p>${L.S.pix ? '' : `<p class="peq nota">Cadastre o seu Pix em ${esc(f.cob.titulo)} para ele ir junto.</p>`}<p class="peq nota">Ao mandar, o acerto vira uma cobrança em ${esc(f.cob.titulo)}. O dinheiro só entra no seu dia quando a loja pagar.</p></section></div>
      <div class="acoes"><a class="pri" data-a="lojCobra" href="${esc(zap(l.tel, t))}" target="_blank" rel="noopener">Mandar no WhatsApp</a><button class="link" data-a="lojCobra">Já cobrei de outro jeito: só anotar</button></div>`};
}
const loja = () => itens.pega(st().id), sai = msg => { ui.loj = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraLoja = msg => { const s = st(); s.tela = 'ver'; s.form = null; s.apagar = false; s.ontem = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const inteiro = t => { t = String(t || '').trim(); return !t ? 0 : /^\d{1,3}$/.test(t) ? +t : null; };
Object.assign(A, {
  lojNova: () => { ui.loj = {tela: 'form', id: '', dia: '', form: {nome: '', v: '', dv: '', tel: ''}, apagar: false}; ui.ocupado = true; L.render(); topo(); const e = L.$('#loj-nome'); if (e) e.focus(); },
  lojEdita: () => { const s = st(), l = loja(); if (!l) return sai(); s.tela = 'form'; s.form = {nome: l.nome, v: txtDin(l.v), dv: txtDin(l.dv || 0), tel: l.tel ? telTxt(l.tel) : ''}; ui.ocupado = true; L.render(); topo(); },
  lojSalva: () => { const f = L.ficha(), s = st(), fo = s.form, ant = s.id ? loja() : null; if (!fo) return sai(); const nome = so(fo.nome, 40), v = lerDin(fo.v), dv = lerDin(fo.dv), tel = lerTel(fo.tel), foco = id => { const e = L.$('#loj-' + id); if (e) e.focus(); };
    if (!nome) { foco('nome'); return L.aviso('Diga o nome da loja.'); } if (!(v > 0)) { foco('v'); return L.aviso('Diga quanto a loja paga por entrega.'); } if (dv === null) { foco('dv'); return L.aviso('Confira o valor da devolução: só números e vírgula.'); } if (tel === null) { foco('tel'); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    if (lojas(f).some(x => x.nome.toLowerCase() === nome.toLowerCase() && (!ant || x.id !== ant.id))) { foco('nome'); return L.aviso('Essa loja já está na lista.'); }
    const id = ant ? ant.id : novoId('loja', f); itens.poe(id, 'loja', Object.assign({id, prof: f.id}, ant, {nome, v, dv, tel})); s.id = id; paraLoja(ant ? 'Loja guardada' : 'Loja pronta. Um toque no + soma uma entrega.'); },
  lojVer: el => { ui.loj = {tela: 'ver', id: el.dataset.id, dia: '', form: null, apagar: false}; ui.ocupado = false; L.render(); topo(); },
  lojSai: () => sai(), lojVolta: () => paraLoja(),
  lojMais: el => { const f = L.ficha(), l = itens.pega(el.dataset.id); if (!l) return; const e = muda(f, l, hoje(), x => ({n: Math.min(999, (x.n || 0) + 1)})); redesenha(); const b = L.$(`[data-a=lojMais][data-id="${l.id}"]`); if (b) b.focus({preventScroll: true}); L.aviso(l.nome + ': ' + ne(e.n) + ' hoje'); },
  lojPasso: el => { const f = L.ficha(), l = loja(), c = el.dataset.c === 'dev' ? 'dev' : 'n', d = +el.dataset.d || 0; if (!l) return; muda(f, l, hoje(), x => ({[c]: Math.max(0, Math.min(999, (x[c] || 0) + d))})); redesenha(); },
  lojDia: el => { const f = L.ficha(), s = st(), l = loja(), d = el.dataset.dia || ''; if (!l) return; const e = d && doDiaLoja(f, l, d) || {}; s.tela = 'dia'; s.dia = d; s.form = {dia: '', n: e.n ? String(e.n) : '', dev: e.dev ? String(e.dev) : '', ext: txtDin(e.ext || 0), exq: e.exq || ''}; ui.ocupado = true; L.render(); topo(); },
  lojDiaSalva: () => { const f = L.ficha(), s = st(), l = loja(), fo = s.form; if (!l || !fo) return sai(); const d = s.dia || fo.dia, n = inteiro(fo.n), dev = inteiro(fo.dev), ext = lerDin(fo.ext);
    if (!ehData(d || '') || d > hoje()) return L.aviso('Diga o dia, até hoje.'); if (n === null || dev === null || ext === null) return L.aviso('Confira os números: use só algarismos e vírgula.');
    if (!s.dia && doDiaLoja(f, l, d)) return L.aviso('Esse dia já está anotado. Toque nele na lista para mudar.');
    muda(f, l, d, () => ({n, dev, ext, exq: ext ? so(fo.exq, 40) : ''})); paraLoja('Dia guardado'); },
  lojAcerto: () => { const s = st(); s.tela = 'acerto'; s.ontem = false; L.render(); topo(); }, lojAte: el => { st().ontem = !!el.dataset.v; redesenha(); },
  // o próprio link abre o WhatsApp; aqui o acerto vira cobrança e os dias ficam presos a ela
  lojCobra: () => { const f = L.ficha(), s = st(), l = loja(); if (!l) return sai(); const ab = doAcerto(f, l, s), v = soma(ab); if (!v) return paraLoja(); const q = R.conhece(f, l.nome, l.tel), cob = R.criar(f, {nome: q.nome, tel: l.tel || q.tel, valor: v, motivo: ne(qtd(ab)) + ', ' + periodo(ab), dia: hoje()});
    ab.forEach(e => itens.poe(e.id, 'lent', Object.assign({}, e, {cob}))); setTimeout(() => paraLoja(nb('Acerto de ' + fmt(v)) + ' anotado em ' + f.cob.titulo), 300); },
  lojApagar: () => { st().apagar = true; redesenha(); }, lojApagarNao: () => { st().apagar = false; redesenha(); },
  lojApagarSim: () => { const f = L.ficha(), l = loja(); if (l) { dias(f, l.id).forEach(e => itens.tira(e.id)); itens.tira(l.id); } sai('Loja apagada. O que já foi cobrado continua em ' + f.cob.titulo); }
});
return {nome: 'lojas', sobre: () => { const s = ui.loj; return !!(s && s.tela && (s.tela === 'form' && !s.id || itens.pega(s.id))); }, entrar: () => { ui.loj = null; },
  tela: f => { const s = st(), l = s.id ? loja() : null; return s.tela === 'form' && s.form ? form(f, l) : s.tela === 'dia' && s.form ? dia(f, l) : s.tela === 'acerto' && soma(doAcerto(f, l, s)) ? acerto(f, l) : ver(f, l); },
  // no fechar o dia entram as entregas; o dinheiro só entra quando a loja paga (pela cobrança)
  doDia: (f, d) => { if (f.id !== 'entregador') return null; const l = doProf('lent', f).filter(e => e.dia === d), n = qtd(l); return n ? {ent: 0, qtd: n, txt: ne(n) + ' para lojas, a receber no acerto'} : null; }, u: {cartao}};
});

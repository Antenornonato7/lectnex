/* Lectnex Business · "Para hoje" e "Falar".
   - parahoje: a tela inicial mostra o que o Business já sabe que precisa ser feito hoje, cada coisa com um botão: responder
     pedido do link, avisar quem vem amanhã, fechar o dia de ontem, cobrar quem deve, chamar quem está na hora de voltar,
     o que é da profissão (retoque da cor, pacote acabando, sacola vencida, marmitas de amanhã, material da obra) e o que vence.
     Nada é mandado sozinho: o botão abre o WhatsApp com a mensagem pronta. "Chamar" e "Perguntar" somem por uns dias depois do toque
     (registro 'fer' hj-<profissão>, campo adia).
   - fala: a pessoa fala ou escreve ("fiz três cortes, 150 no Pix, gastei 20 de lâmina") e o Business mostra o que entendeu
     antes de guardar. A voz vira texto no próprio navegador (sem serviço pago); a conta é feita aqui, sem IA. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, D = L.mods.dinheiro, U = D.u, {fmt, lerDin, hoje, ontem, iso, deISO, diaCurto, ehData, p2, idDia, sabe, sobra, qtdTxt} = U, R = L.mods.receber;
const {zap, so, doProf, ESTADOS, ddmm} = R.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); }, dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5);
const primeiro = n => (n || '').trim().split(' ')[0], chave = n => (n || '').trim().toLowerCase();
const emMin = h => +h.slice(0, 2) * 60 + +h.slice(3), hm = h => (h || '').replace(/^0/, '');
const ha = n => n === 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias';
const aba = (f, nome) => f.menu.findIndex(m => m[4] === nome);

/* ================= para hoje ================= */
const adias = f => (itens.pega('hj-' + f.id) || {}).adia || {};
const adiado = (f, k) => (adias(f)[k] || '') > hoje();
const adia = (f, k, n) => { const a = {}, h = hoje(); Object.entries(adias(f)).forEach(([x, ate]) => { if (ate > h) a[x] = ate; }); a[k] = mais(h, n); itens.poe('hj-' + f.id, 'fer', {id: 'hj-' + f.id, prof: f.id, adia: a}); };
const VOLTA = {personal: 10, cabeleireiro: 40, barbeiro: 25, manicure: 20, esteticista: 30, professor: 10, diarista: 16};   // dias sem vir até eu sugerir chamar
const livresFrase = f => f.ag && L.mods.agenda ? L.mods.agenda.u.livresTxt(f).replace(/^Oi! /, '').replace(/\n\nQual fica melhor para você\?$/, '') : '';

function lista(f) {
  const r = [], h = hoje(), am = mais(h, 1), w = f.ag, M = L.mods, poe = x => r.push(x);
  // 1. pedidos que chegaram pelo link de marcação
  if (M.link) M.link.u.pedidos(f).forEach(p => poe({g: 'Responder', t: p.nome + ' quer ' + M.link.u.quando(p), s: p.servico + ' · pediu pelo link', rot: 'Ver', a: 'lkPedido', id: p.id}));
  // 1b. vagou um horário e alguém da lista de espera pode querer
  if (M.vaga && w) M.vaga.u.abertas(f).forEach(v => { const n = M.vaga.u.quem(f, v).length; poe({g: 'Chamar', t: 'Vagou ' + M.vaga.u.qd(f, v), s: (n === 1 ? '1 pessoa' : n + ' pessoas') + ' na lista de espera', rot: 'Chamar', a: 'vgVaga', id: v.id}); });
  // 1c. a semana: o dia mais perto com horário livre que serve para alguém da lista de espera
  if (M.vaga && w) { const sm = M.vaga.u.semana(f).filter(y => y.novos), x = sm[0], n = x ? x.novos : 0; if (x) poe({g: 'Chamar', t: M.vaga.u.temTxt(f, x), s: (n === 1 ? '1 pessoa' : n + ' pessoas') + ' na lista de espera' + (sm.length > 1 ? ' · mais ' + (sm.length === 2 ? '1 dia' : sm.length - 1 + ' dias') + ' na semana' : ''), rot: 'Chamar', a: 'vgDia', id: x.dia}); }
  // 2. quem vem amanhã e ainda não foi avisado
  if (w && M.agenda) doProf('marc', f).filter(m => m.dia === am && !m.st && !m.avisado && !m.conf).sort((a, b) => a.hora < b.hora ? -1 : 1).forEach(m => poe({g: 'Confirmar', t: 'Avisar ' + primeiro(m.nome), s: 'amanhã' + (w.dur >= 480 && m.min >= 480 ? '' : ' às ' + hm(m.hora)) + (m.oque ? ' · ' + m.oque : ''), rot: 'Avisar', href: zap(m.tel, M.agenda.u.confirma(m, w).replace(/\u00A0/g, ' ')), a: 'agAvisou', id: m.id}));
  // 3. ontem ficou sem fechar e eu já sei de alguma coisa
  if (!itens.pega(idDia(f, ontem()))) { const k = sabe(f, ontem()); if (k.ent || k.qtd) poe({g: 'Fechar', t: 'Ontem ficou sem fechar', s: 'já sei de ' + k.txt.join(', '), rot: 'Fechar', a: 'hjOntem'}); }
  // 4. quem deve há 3 dias ou mais (e não foi lembrado nos últimos 3)
  doProf('cob', f).filter(c => !c.pago && c.valor > 0 && ehData(c.dia || '') && (ehData(c.para || '') ? c.para <= h : dias(c.dia, h) >= 3) && !(c.lemb && dias(c.lemb, h) < 3)).sort((a, b) => a.dia < b.dia ? -1 : 1).slice(0, 6)
    .forEach(c => poe({g: 'Cobrar', t: 'Cobrar ' + primeiro(c.nome) + ' · ' + fmt(c.valor), s: (c.motivo ? c.motivo + ' · ' : '') + (ehData(c.para || '') ? 'ficou de pagar ' + (c.para === h ? 'hoje' : c.para === ontem() ? 'ontem' : 'dia ' + ddmm(c.para)) : ha(dias(c.dia, h))), rot: 'Cobrar', href: zap(c.tel, R.u.mensagem(c).replace(/\u00A0/g, ' ')), a: 'hjCobrou', id: c.id}));
  // 5. o que é de cada profissão
  const marcado = n => doProf('marc', f).some(m => chave(m.nome) === chave(n) && m.dia >= h && !m.st), comCor = {};
  if (f.id === 'cabeleireiro' && M.cores) doProf('cor', f).forEach(c => { const d = M.cores.u.retoque(f, c); if (!d || d > mais(h, 7) || marcado(c.nome) || adiado(f, 'rt-' + c.id)) return; comCor[chave(c.nome)] = 1;
    poe({g: 'Chamar', t: 'Retoque da cor · ' + primeiro(c.nome), s: d < h ? 'passou do dia ' + ddmm(d) : d === h ? 'é hoje' : 'dia ' + ddmm(d), rot: 'Chamar', href: zap(c.tel, 'Oi, ' + primeiro(c.nome) + '! Está chegando a hora do retoque da cor. ' + (livresFrase(f) || 'Quer marcar?')), a: 'hjAdia', id: 'rt-' + c.id, d: 7}); });
  if (M.saldo && M.saldo.u.acabando) M.saldo.u.acabando(f).filter(a => !adiado(f, 'pc-' + chave(a.nome))).forEach(a => poe({g: 'Renovar', t: 'Pacote · ' + primeiro(a.nome), s: a.txt, rot: 'Ver', a: 'hjSaldo', id: a.nome}));
  // roupas: a sacola que passou do dia já está na própria tela de Sacolas, com o botão de lembrar; aqui seria repetir
  if (f.id === 'roupas' && M.pecas && M.pecas.u) M.pecas.u.chegaram(f).forEach(g => { const q = g.gente.find(x => !x.ch), n = g.gente.length; poe({g: 'Chamar', t: 'Chegou a peça que ' + primeiro(q.nome) + ' queria', s: g.tem.nome + (g.tem.tam ? ' (' + g.tem.tam + ')' : '') + (n > 1 ? ' · ' + n + ' pessoas esperando' : ''), rot: 'Avisar', a: 'falVer', id: g.k}); });
  if (f.id === 'marmita' && M.pedidos && M.pedidos.u) { const k = M.pedidos.u.cozinhar(f, am), n = k.tot, kh = M.pedidos.u.cozinhar(f, h);
    if (n) poe({g: 'Comprar', t: n + (n === 1 ? ' marmita' : ' marmitas') + ' para amanhã', s: (k.ex ? k.ped + (k.ped === 1 ? ' pedida' : ' pedidas') + ' + ' + k.ex + ' para vender na hora · ' : '') + 'a lista de compras já está somada', rot: 'Compras', a: 'hjAba', id: 'compras'});
    if (kh.sobra === null && (kh.ped || kh.dito) && new Date().getHours() >= 14) poe({g: 'Fechar', t: 'Quantas marmitas sobraram hoje?', s: 'diga e eu acerto quantas cozinhar da próxima vez', rot: 'Dizer', a: 'marFim'}); }
  // cozinha por encomenda: o que entrega hoje, o sinal que falta de amanhã e o ingrediente que subiu
  if (M.encomendas && M.encomendas.u.tem(f)) M.encomendas.u.paraHoje(f).forEach(poe);
  // lanches: o que está acabando no estoque e o ingrediente que subiu
  if (M.vendas && M.vendas.u.tem(f)) M.vendas.u.paraHoje(f).forEach(poe);
  if (f.id === 'pedreiro' && M.obra && M.obra.u.paradas) M.obra.u.paradas(f).forEach(x => poe({g: 'Perguntar', t: 'Obra parada ' + x.ha + ' · ' + x.o.titulo, s: 'falta material: ' + x.p.falta + (x.p.av ? '' : ' · ainda sem aviso'), rot: 'Ver', a: 'obrVer', id: x.o.id}));
  if (f.id === 'pedreiro') { const n = doProf('mat', f).filter(m => !m.st).length; if (n) poe({g: 'Comprar', t: 'Material · falta comprar ' + n + (n === 1 ? ' item' : ' itens'), s: 'a lista está em Material', rot: 'Ver', a: 'hjAba', id: 'material'}); }
  // 6a. barbeiro: quem passou do próprio ritmo (ritmo.js); a regra geral, abaixo, fica para quem ainda não tem ritmo
  if (M.nova) M.nova.u.paraHoje(f).forEach(poe);
  if (M.contas) M.contas.u.paraHoje(f).forEach(poe);
  if (M.ritmo) M.ritmo.u.paraHoje(f).forEach(poe);
  // 6. quem está na hora de voltar: a última vez foi há tantos dias e não há nada marcado
  if (VOLTA[f.id]) { const N = VOLTA[f.id], u = {}, tel = {}; doProf('cli', f).forEach(c => { if (c.tel) tel[chave(c.nome)] = c.tel; });
    doProf('marc', f).concat(itens.lista('fila').filter(x => x.prof === f.id)).forEach(m => { if (m.st !== 'feito' || !m.nome || !ehData(m.dia || '')) return; const k = chave(m.nome); if (m.tel) tel[k] = m.tel; if (!u[k] || m.dia > u[k].dia) u[k] = m; });
    Object.entries(u).map(([k, m]) => ({k, m, n: dias(m.dia, h)})).filter(x => x.n >= N && x.n <= N + 45 && tel[x.k] && !comCor[x.k] && !(M.ritmo && M.ritmo.u.cuida(f, x.m.nome)) && !marcado(x.m.nome) && !adiado(f, 'vt-' + x.k)).sort((a, b) => a.n - b.n).slice(0, 3)
      .forEach(x => poe({g: 'Chamar', t: primeiro(x.m.nome) + ' não vem há ' + x.n + ' dias', s: 'última vez: ' + (x.m.oque ? x.m.oque + ', ' : '') + ddmm(x.m.dia), rot: 'Chamar', href: zap(tel[x.k], 'Oi, ' + primeiro(x.m.nome) + '! Tudo bem? Já faz ' + x.n + ' dias da última vez. ' + (livresFrase(f) || 'Quer marcar?')), a: 'hjAdia', id: 'vt-' + x.k, d: 14})); }
  // 6b. acabou a obra ou a encomenda: valeu a pena? (só para quem já usou uma vez)
  if (M.valeu) M.valeu.u.paraHoje(f).forEach(poe);
  // 7. combinado ou orçamento mandado há 2 dias ou mais, sem aceite
  doProf('comb', f).filter(c => c.link && c.enviado && !(c.aceito && c.aceito.v === c.versao) && !/^Sacola para provar/.test(c.titulo || '') && (Date.now() - Date.parse(c.enviado)) / 864e5 >= 2 && !adiado(f, 'cm-' + c.id)).slice(0, 3)
    .forEach(c => poe({g: 'Perguntar', t: f.comb.um[0].toUpperCase() + f.comb.um.slice(1) + ' sem resposta · ' + primeiro(c.nome), s: (c.titulo ? c.titulo + ' · ' : '') + 'mandado ' + ha(Math.floor((Date.now() - Date.parse(c.enviado)) / 864e5)), rot: 'Perguntar',
      href: zap(c.tel, 'Oi, ' + primeiro(c.nome) + '! Conseguiu ver ' + f.comb.o + ' ' + f.comb.um + '? ' + new URL('combinado/#c=' + c.link, location.origin + location.pathname).href), a: 'hjAdia', id: 'cm-' + c.id, d: 3}));
  // 8. o que vence em até 7 dias (ou já venceu)
  if (M.vence) M.vence.u.lista(f).filter(x => M.vence.u.faltam(x.dia) <= 7).slice(0, 3).forEach(x => { const n = M.vence.u.faltam(x.dia); poe({g: 'Vence', t: x.nome + (n < 0 ? ' venceu' : n === 0 ? ' vence hoje' : n === 1 ? ' vence amanhã' : ' vence em ' + n + ' dias'), s: 'dia ' + ddmm(x.dia), rot: 'Ver', a: 'venAbrir'}); });
  return r;
}
const linha = x => `<div class="lin"><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${x.href ? `<a class="sec" data-a="${x.a}" data-id="${esc(x.id || '')}"${x.d ? ` data-d="${x.d}"` : ''} href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.rot)}</a>` : `<button class="sec" data-a="${x.a}" data-id="${esc(x.id || '')}">${esc(x.rot)}</button>`}</div>`;
function cartao(f) {
  if (L.VER) return ''; const l = lista(f); if (!l.length) return '';
  return `<section class="cartao parahoje" aria-label="Para hoje"><h2>Para hoje · ${l.length}</h2>${l.slice(0, 3).map(linha).join('')}${l.length > 3 ? `<button class="link" data-a="hjTudo">Ver ${l.length === 4 ? 'a outra' : 'as outras ' + (l.length - 3)}</button>` : ''}</section>`;
}
function tudo(f) {
  const l = lista(f), g = []; l.forEach(x => { const k = g.find(y => y[0] === x.g); if (k) k[1].push(x); else g.push([x.g, [x]]); });
  return {compacta: true, faixa: `<button class="volta" data-a="hjSair">‹ ${esc(f.menu[0][0])}</button><p class="rot">Para hoje</p><p class="num${l.length ? '' : ' txt'}">${l.length || 'Tudo em dia'}</p><p class="sub">${l.length ? (l.length === 1 ? 'coisa' : 'coisas') + ' com um toque cada' : 'Nada esperando por você.'}</p>`,
    corpo: `<div class="lado">${g.map(([n, xs]) => `<section class="cartao" aria-label="${esc(n)}"><h2>${esc(n)}</h2>${xs.map(linha).join('')}</section>`).join('') || '<section class="cartao"><p>Quando houver alguém para avisar, cobrar ou chamar, aparece aqui.</p></section>'}</div>
      <div class="acoes"><button class="pri" data-a="hjSair">Voltar</button></div>`};
}
const depois = () => setTimeout(() => { if (!ui.ocupado) L.render(); }, 600);   // o WhatsApp abre em outra aba; a lista se arruma logo depois
Object.assign(A, {
  hjTudo: () => { ui.hj = {tela: 'tudo'}; L.render(); topo(); },
  hjSair: () => { ui.hj = null; L.render(); topo(); },
  hjCobrou: el => { const c = itens.pega(el.dataset.id); if (c) itens.poe(c.id, 'cob', Object.assign({}, c, {lemb: hoje()})); depois(); },
  hjAdia: el => { adia(L.ficha(), el.dataset.id, +el.dataset.d || 7); depois(); },
  hjOntem: () => { const f = L.ficha(); ui.hj = null; U.abrir(f, ontem()); },
  hjAba: el => { const i = aba(L.ficha(), el.dataset.id); if (i >= 0) A.tab({dataset: {i: String(i)}}); },
  hjSaldo: el => { const i = aba(L.ficha(), 'saldo'); if (i < 0) return; A.tab({dataset: {i: String(i)}}); if (A.salAbrir) A.salAbrir({dataset: {n: el.dataset.id}}); }
});

/* ================= falar ou escrever ================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const fs = () => ui.fala || (ui.fala = {tela: '', form: {txt: ''}, ouvindo: false});
ESTADOS.fala = () => ui.fala;
const sem = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const NUM = {zero: 0, um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19,
  vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quatrocentas: 400, quinhentos: 500, quinhentas: 500,
  seiscentos: 600, seiscentas: 600, setecentos: 700, setecentas: 700, oitocentos: 800, oitocentas: 800, novecentos: 900, novecentas: 900};
// "cento e cinquenta" vira "150"; "mil e duzentos" vira "1200". O resto do texto fica como está.
function algarismos(t) {
  const p = t.split(/\s+/), r = []; let i = 0;
  const vale = w => w === 'mil' || Object.prototype.hasOwnProperty.call(NUM, w);
  while (i < p.length) {
    const w = sem(p[i]).replace(/[.,;!?]+$/, ''); if (!vale(w) || ((w === 'um' || w === 'uma') && !(p[i + 1] && /^(real|reais|conto|pila|e$|mil)/.test(p[i + 1])) && !QTDW.test(p[i + 1] || ''))) { r.push(p[i]); i++; continue; }
    let total = 0, cur = 0, fim = '';
    while (i < p.length) { const x = sem(p[i]).replace(/[.,;!?]+$/, ''), pont = p[i].slice(x.length);
      if (x === 'mil') { total += (cur || 1) * 1000; cur = 0; } else if (Object.prototype.hasOwnProperty.call(NUM, x)) cur += NUM[x]; else if (x === 'e' && !pont && p[i + 1] && vale(sem(p[i + 1]).replace(/[.,;!?]+$/, ''))) { i++; continue; } else break;
      i++; if (pont) { fim = pont; break; } }
    r.push(String(total + cur) + fim);
  }
  return r.join(' ');
}
const SIN = {mecanico: 'carros?|consertos?', sobrancelha: 'clientes?|sobrancelhas?|cilios', pintor: 'dias?|diarias?', tecnico: 'aparelhos?|celular(?:es)?|notebooks?|computador(?:es)?', costureira: 'pecas?|barras?|roupas?|vestidos?', encanador: 'chamados?|visitas?|servicos?', ar: 'aparelhos?|limpezas?|instalacao|instalacoes', cuidador: 'plantao|plantoes|turnos?', cosmeticos: 'produtos?|itens|pedidos?', personal: 'treinos?|aulas?|alunos?', cabeleireiro: 'clientes?|cabelos?|cabecas?', barbeiro: 'cortes?|barbas?|clientes?|cabelos?', manicure: 'clientes?|unhas?|maos?|pes?', esteticista: 'sessoes|sessao|clientes?', motorista: 'km|quilometros?', entregador: 'entregas?|pedidos?|corridas?',
  frete: 'fretes?|carretos?|mudancas?', pedreiro: 'horas?', eletricista: 'horas?', diarista: 'casas?|faxinas?|diarias?', marmita: 'marmitas?|quentinhas?|marmitex', roupas: 'pecas?|roupas?', professor: 'aulas?|alunos?', confeitaria: 'encomendas?|bolos?|doces?|tortas?', salgados: 'pedidos?|centos?|festas?|encomendas?', lanches: 'lanches?|hamburgue(?:r|res)|sanduiches?|pasteis|pastel'};
let QTDW = /^$/;
const GASTO = /^(gastei|gasto|gastos|gastamos|paguei|pagamos|saiu|sairam|despesa|despesas|abasteci|coloquei|comprei|custou)$/, ENTRA = /^(entrou|entraram|recebi|recebemos|ganhei|faturei|fiz|deu|vendi|tirei|rendeu|lucrei)$/;
const DEGASTO = /^(de|com|em|na|no|pra|para)$/, COISA = /^(gasolina|combustivel|etanol|alcool|diesel|gas|produto|produtos|lanche|almoco|janta|comida|material|materiais|pedagio|estacionamento|embalagem|embalagens|passagem|onibus|uber|lamina|laminas|esmalte|esmaltes|tinta|ajudante|compras|mercado|agua|luz|aluguel|oleo|manutencao|pneu|internet|taxa|taxas)$/;
const numDe = x => { let t = x.replace(/^r\$/, ''); if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(t)) return null; return parseFloat(t.replace(/\./g, '').replace(',', '.')); };
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
const cap = s => s.split(' ').filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
// de quem se fala: as palavras entre os artigos e o verbo ("a maria me deve" -> Maria)
const nomeDe = (orig, a, b) => cap(so(orig.slice(a, b).replace(/[.,;!?]/g, ' ').replace(/(^|\s)(a|o|as|os|que|e|para|pra|da|do|de|cliente|aluno|aluna|dona|seu|sr|sra)(?=\s|$)/gi, ' '), 40).split(' ').slice(-2).join(' '));

// o preço que o Business já conhece para um serviço: o da lista de preços ou, sem ela, o do último horário marcado com o mesmo nome
const precoDe = (f, oque) => { const k = (oque || '').trim().toLowerCase(); if (!k) return '';
  const s = R.u.servicos(f).find(x => (x.nome || '').trim().toLowerCase() === k); if (s && s.preco) return U.txtDin(s.preco);
  const m = R.u.doProf('marc', f).filter(x => x.valor && !x.sinal && (x.oque || '').trim().toLowerCase() === k).sort((x, y) => (y.dia + y.hora).localeCompare(x.dia + x.hora))[0]; return m ? U.txtDin(m.valor) : ''; };
const DEVE = /\b(me deve|ta devendo|esta devendo|ficou devendo|ficou de pagar|paga depois|pagar depois|vai pagar depois|no fiado|fiado|nao me pagou|nao pagou)\b/;
const PAGADIA = /\b(?:(?:vai|fica de|ficou de|so) )?(?:me )?(?:pagar?|acertar?)(?: o (?:resto|restante))?(?: (?:ate|so|na|no|em|proxim[oa]|ess[ae]|est[ae]))* (?:depois de amanha|amanha|hoje|dia \d{1,2}|(?:domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira| feira)?)\b/;
// o próximo dia de que se fala: hoje, amanhã, depois de amanhã, sexta, dia 5
function diaDe(t) {
  const h = hoje(); let x;
  if ((x = /\bdepois de amanha\b/.exec(t))) return {i: x.index, dia: mais(h, 2)};
  if ((x = /\bamanha\b/.exec(t))) return {i: x.index, dia: mais(h, 1)};
  if ((x = /\bhoje\b/.exec(t))) return {i: x.index, dia: h};
  if ((x = /\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(-feira| feira)?\b/.exec(t))) return {i: x.index, dia: mais(h, (DIAS.indexOf(x[1]) - deISO(h).getDay() + 7) % 7 || 7)};
  if ((x = /\bdia (\d{1,2})\b/.exec(t)) && +x[1] >= 1 && +x[1] <= 31) { const d = deISO(h); if (+x[1] < d.getDate()) d.setMonth(d.getMonth() + 1, 1); d.setDate(Math.min(+x[1], new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return {i: x.index, dia: iso(d)}; }
  return {i: -1, dia: ''};
}
function entende(f, bruto) {
  const orig = so(bruto, 300), t0 = sem(orig); if (!t0) return null;
  QTDW = new RegExp('^(' + SIN[f.id] + ')[.,;!?]*$');
  // 1. alguém ficou devendo
  const pd = PAGADIA.exec(t0); let m = DEVE.exec(t0); if (pd && (!m || pd.index < m.index)) m = pd;
  if (m) { const para = pd ? diaDe(t0.slice(pd.index)).dia : '', t = algarismos(t0).replace(PAGADIA, ' '), v = (t.match(/r\$ ?[\d.,]*\d|\d[\d.]*(,\d{1,2})?/g) || []).map(x => numDe(x.replace(/\s/g, ''))).filter(x => x > 0)[0], nome = nomeDe(orig, 0, m.index) || nomeDe(orig, m.index + m[0].length, orig.length).replace(/\b\d.*$/, '').trim();
    return v && nome ? {tipo: 'cob', nome, valor: Math.round(v * 100), para} : {tipo: 'cob', falta: !nome ? 'Diga quem ficou devendo.' : 'Diga quanto.'}; }
  // 1b. pôr alguém na lista de espera (só em quem tem agenda)
  m = f.ag && /\b(?:lista|fila) de espera\b/.exec(t0);
  if (m) { const depois = t0.slice(m.index + m[0].length), ro = orig.slice(m.index + m[0].length), per = /\b(de|pela|na parte da) manha\b/.test(depois) ? 'm' : /\b(de|a|pela|na parte da) tarde\b/.test(depois) ? 't' : '';
    const pra = /\b(?:para|pra) (?:fazer |uma? )?([a-z ]{3,40}?)(?:,? (?:de|pela|a|na parte da) (?:manha|tarde))?[.!]?$/.exec(depois), oque = pra ? so(ro.slice(pra.index).replace(/^\S+\s+(?:fazer\s+|uma?\s+)?/i, '').slice(0, pra[1].length), 40) : '';
    const nome = nomeDe(orig.slice(0, m.index).replace(/(^|\s)(p[oôõ]e|p[oô]r|coloca|colocar|coloque|bota|botar|ponha|anota|anotar|deixa|deixar|na|no|em|quer|entrar|entra|ficar|fica)(?=\s|$)/gi, ' '), 0, 999);
    return nome ? {tipo: 'quer', nome, oque: oque ? oque[0].toUpperCase() + oque.slice(1) : '', per} : {tipo: 'quer', falta: 'Diga quem entra na lista de espera.'}; }
  // 2. marcar na agenda (só em quem tem agenda)
  m = f.ag && /\b(marca|marcar|marque|agenda|agendar|agende|encaixa|encaixar)\b/.exec(t0);
  if (m) {
    const cru = t0.slice(m.index + m[0].length), resto = algarismos(cru), ro = orig.slice(m.index + m[0].length), h = hoje(); let dia = '', hora = '', corta = resto.length;
    const acha = (re, fn) => { const x = re.exec(resto); if (x) { corta = Math.min(corta, x.index); fn(x); } return x; };
    acha(/\bdepois de amanha\b/, () => { dia = mais(h, 2); }) || acha(/\bamanha\b/, () => { dia = mais(h, 1); }) || acha(/\bhoje\b/, () => { dia = h; }) ||
      acha(/\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(-feira| feira)?\b/, x => { const d = (DIAS.indexOf(x[1]) - deISO(h).getDay() + 7) % 7 || 7; dia = mais(h, d); }) ||
      acha(/\bdia (\d{1,2})\b/, x => { const d = deISO(h); if (+x[1] < d.getDate()) d.setMonth(d.getMonth() + 1); d.setDate(+x[1]); dia = iso(d); });
    acha(/\b(?:as|a|para as|pras|das) (\d{1,2}|uma)(?:[:h](\d{2}))?(?: e (meia))?(?: horas?| hrs?)?( da tarde| da noite| da manha)?/, x => { let hr = x[1] === 'uma' ? 1 : +x[1]; const mi = x[3] ? 30 : +x[2] || 0; if ((x[4] === ' da tarde' || x[4] === ' da noite') && hr < 12) hr += 12; else if (!x[4] && hr >= 1 && hr <= 7) hr += 12; if (hr < 24 && mi < 60) hora = p2(hr) + ':' + p2(mi); }) ||
      acha(/\b(\d{1,2})[:h](\d{2})?\b/, x => { const hr = +x[1], mi = +x[2] || 0; if (hr < 24 && mi < 60) hora = p2(hr) + ':' + p2(mi); }) || acha(/\bmeio[- ]dia\b/, () => { hora = '12:00'; });
    const pra = /\b(?:para|pra) (?:fazer |uma? )?(?!as |a uma|amanha|hoje|dia |depois )([a-z ]{3,40})[.!]?$/.exec(cru), oque = pra ? so(ro.slice(cru.length - pra[1].length - (/[.!]$/.test(cru) ? 1 : 0)).replace(/[.!]$/, ''), 40) : '';
    const nome = nomeDe(ro, 0, corta);
    return nome ? {tipo: 'marc', nome, dia: dia || h, hora, oque: oque ? oque[0].toUpperCase() + oque.slice(1) : ''} : {tipo: 'marc', falta: 'Diga ' + (f.ag.fem ? 'de quem é' : 'quem é') + '.'};
  }
  // 3. o dia: quanto entrou, quanto gastou e quanto fez
  const p = algarismos(t0).replace(/r\$ +/g, 'r$').split(/\s+/), r = {tipo: 'dia', dia: /\bontem\b/.test(t0) ? ontem() : hoje(), ent: 0, gas: 0, qtd: 0}; let modo = 'ent', achou = false;
  for (let i = 0; i < p.length; i++) {
    const w = p[i].replace(/[.,;!?]+$/, ''); if (GASTO.test(w)) { modo = 'gas'; continue; } if (ENTRA.test(w)) { modo = 'ent'; continue; }
    const n = numDe(w); if (n === null) continue; const a = (p[i + 1] || '').replace(/[.,;!?]+$/, ''), b = (p[i + 2] || '').replace(/[.,;!?]+$/, '');
    if (!/^r\$/.test(w) && QTDW.test(a)) { r.qtd += n; achou = true; continue; }
    if (/^(horas?|h|hrs?|minutos?|min|dias?)$/.test(a) && !QTDW.test(a)) continue;   // "trabalhei 8 horas": não é dinheiro
    const dinheiro = /^r\$/.test(w) || /^(reais|real|conto|contos|pila|pilas)$/.test(a) || n >= 10 || /,/.test(w); if (!dinheiro) continue;
    const c = /^(reais|real|conto|contos|pila|pilas)$/.test(a) ? [b, (p[i + 3] || '').replace(/[.,;!?]+$/, '')] : [a, b];
    const eGasto = modo === 'gas' || (DEGASTO.test(c[0]) && COISA.test(c[1]));
    r[eGasto ? 'gas' : 'ent'] += Math.round(n * 100); achou = true;
  }
  r.qtd = Math.round(r.qtd * 10) / 10;
  return achou && r.ent <= 99999999 && r.gas <= 99999999 && r.qtd <= 99999 ? r : null;
}
/* ---------- uma fala, várias anotações ----------
   "cortei o João, 50, paga sexta, gastei 20 de lâmina e marca a Ana amanhã às 3" vira quatro coisas: o atendimento, o que ele
   ficou de pagar (com o lembrete de sexta), o gasto do dia e o horário da Ana. A fala é cortada em pedaços; o pedaço solto
   ("50", "paga sexta") pertence à última pessoa de quem se falou. O que não couber em nada aparece como "ficou de fora". */
const FEZ = 'cortei|atendi|fiz|dei|pintei|escovei|hidratei|penteei|alisei|barbeei|depilei|maquiei|massageei|limpei|faxinei|lavei|entreguei|levei|carreguei|instalei|consertei|arrumei|troquei|montei|terminei|vendi';
const FEITO = new RegExp(`^(?:(?:hoje|ontem|agora|ja|eu|tambem|ai|e) )*(${FEZ})\\b`);
const DIRETO = /^(cortei|atendi|escovei|hidratei|penteei|barbeei|depilei|maquiei|massageei)$/;
const FAZ = {cortei: 'Corte', escovei: 'Escova', hidratei: 'Hidratação', penteei: 'Penteado', barbeei: 'Barba', depilei: 'Depilação', maquiei: 'Maquiagem', massageei: 'Massagem', pintei: 'Pintura', limpei: 'Limpeza', faxinei: 'Faxina'};
const NAOPES = /^(casas?|obras?|cabelos?|barbas?|unhas?|pes?|maos?|escovas?|pix|dinheiro|cartao|credito|debito|cortes?|clientes?|salao|rua|loja|banco|mercado|bairro|centro|manha|tarde|noite|dia|semana|mes|domingo|segunda|terca|quarta|quinta|sexta|sabado|feira|hoje|ontem|amanha|agora|festa|casamento|sala|quarto|cozinha|banheiro|parede|muro|teto|piso|predio|apartamento|carro|moto|rapaz|moca|menin[oa]|crianca|homem|mulher|aulas?|total|tudo|todos|todas|mais|menos|por|paga|pagou|vai|ficou|de|do|da|e|que|no|na|em|com|para|pra|um|uma|os|as|reais|real|fiado|ainda|ja|nao|foi|era|deu|sem|ele|ela|minha|meu)$/;
const SERVICO = /^(cortes?|barba|sobrancelha|escova|progressiva|hidratacao|coloracao|tintura|luzes|mechas|penteado|maquiagem|unhas?|pe|mao|pe e mao|gel|esmaltacao|massagem|drenagem|limpeza de pele|depilacao|cabelo)( e (barba|corte|escova|hidratacao|sobrancelha|mao|pe))?$/;
const MARCA = /\b(marca|marcar|marque|agenda|agendar|agende|encaixa|encaixar)\b/, ESPERA = /\b(?:lista|fila) de espera\b/;
const NPAGOU = /\b(nao pagou|nao me pagou|sem pagar|vai pagar)\b/, PAGOU = /\b(pagou|pago|ja recebi|a vista)\b/, FORMA = /\b(pix|dinheiro|cartao|credito|debito)\b/;
const INICIO = `(?:${FEZ}|marca|marcar|marque|agendar|agende|encaixa|encaixar|gastei|paguei|comprei|abasteci|entrou|recebi|faturei|ganhei|poe|coloca|bota)\\b|(?:a|o|dona|seu) [a-z]+(?: [a-z]+)? (?:me deve|ta devendo|esta devendo|ficou devendo|ficou de pagar)\\b|(?:a|o|dona|seu) [a-z]+(?:(?: d[aoe]s?)? [a-z]+){0,2}(?: ja)?(?: me)? (?:pagou|acertou|quitou)\\b`;
const CORTE = new RegExp(`(?:[,;](?!\\d)|[.!?](?!\\d))\\s*(?:e\\s+)?|\\s+(?:e\\s+)?(?=${INICIO})|\\s+e\\s+(?=(?:a|o|dona|seu|d[oa]) [a-z]|(?:r\\$ ?)?\\d[\\d.,]* (?:reais )?d[oa] [a-z])`, 'g');
const semDia = t => t.replace(PAGADIA, ' ').replace(/\bdia \d{1,2}\b/g, ' ');
const valorEm = t => { const v = (semDia(t).match(/r\$ ?[\d.,]*\d|\d[\d.]*(?:,\d{1,2})?(?! ?(?:horas?|h|hrs?|minutos?|min|dias?|x)\b)/g) || []).map(x => numDe(x.replace(/\s/g, ''))).filter(x => x > 0)[0]; return v ? Math.round(v * 100) : 0; };
// de quem foi o serviço: "cortei o João", "a unha da Maria", "aula para o Pedro"
function pessoaEm(f, verbo, r, ro) {
  const res = [/(?:^|\s)(?:d[oa]|n[oa]|com [oa]|pr[oa]|para [oa]|pra [oa]|para|pra|com)\s+(?:(?:dona|seu)\s+)?([a-z]{2,})/g]; if (DIRETO.test(verbo) || (verbo === 'levei' && f.id === 'motorista')) res.unshift(/^\s*(?:[oa]\s+)?(?:(?:dona|seu)\s+)?([a-z]{2,})/g);
  for (const re of res) { let m; while ((m = re.exec(r))) { const a = m.index + m[0].length - m[1].length; if (NAOPES.test(m[1]) || QTDW.test(m[1]) || COISA.test(m[1])) { if (re.source[0] === '^') break; re.lastIndex = a; continue; }
    let b = a + m[1].length; const s = /^\s+([a-z]{2,})/.exec(r.slice(b)); if (s && !NAOPES.test(s[1]) && !/^(pr[oa]|n[oa]|a|o)$/.test(s[1])) b += s[0].length;
    return {nome: cap(ro.slice(a, b).trim()), ini: m.index, fim: b}; } }
  return null;
}
function pagamento(f, x, t) {
  const d = PAGADIA.exec(t), v = valorEm(t); if (v && !x.valor) x.valor = v;
  if (d) { x.deve = true; x.para = diaDe(t.slice(d.index)).dia; } else if (NPAGOU.test(t) || DEVE.test(t)) x.deve = true; else if (PAGOU.test(t) || FORMA.test(t)) x.deve = false;
}
function atendeu(f, c, dia) {
  const m = FEITO.exec(c.t); if (!m) return null;
  const r = c.t.slice(m[0].length), ro = c.o.slice(m[0].length); if (/^\s*\d/.test(r) && QTDW.test((r.trim().split(/\s+/)[1] || ''))) return null;
  const p = pessoaEm(f, m[1], r, ro); if (!p) return null;
  const obj = so(ro.slice(0, p.ini).replace(/[.,;!?]/g, ' ').replace(/^\s*(?:o|a|os|as|um|uma|\d+)\s+/i, '').replace(/ e (?:o|a|um|uma) /gi, ' e '), 40), x = {tipo: 'atend', nome: p.nome, oque: /^cabelos?$/i.test(obj) ? 'Corte' : obj ? obj[0].toUpperCase() + obj.slice(1) : FAZ[m[1]] || '', valor: 0, deve: false, para: '', dia, verbo: m[1]};
  pagamento(f, x, r.slice(p.fim)); return x;
}
// quem pagou: "a Ana pagou", "o João já me pagou 50", "recebi 80 da Ana". Acha as cobranças abertas dela e diz em quais dá baixa.
const PAGOUQUEM = /^(?:(?:hoje|ontem|e|ai|tambem) )*(?:(?:a|o|dona|seu) )*([a-z]{2,}(?:(?: d[aoe]s?)? (?!ja |me |nao )[a-z]{2,}){0,2})(?: ja)?(?: me)? (?:pagou|acertou|quitou)\b/, proprio = x => x.tipo === 'atend' || x.tipo === 'pagou';
function devedor(f, nome) {
  const k = sem(nome).trim(), ab = doProf('cob', f).filter(c => !c.pago && c.valor > 0), igual = ab.filter(c => sem(c.nome).trim() === k), l = igual.length ? igual : ab.filter(c => k.includes(' ') ? sem(c.nome).startsWith(k + ' ') : sem(c.nome).split(' ')[0] === k);
  return {cobs: l.sort((a, b) => a.dia < b.dia ? -1 : 1), nomes: [...new Map(l.map(c => [sem(c.nome).trim(), c.nome])).values()]};
}
function pagouQuem(f, c, dia) {
  if (/\bnao (me )?pagou\b/.test(c.t)) return null; const v = valorEm(c.t), meio = /\bmetade\b/.test(c.t); let m = PAGOUQUEM.exec(c.t);
  if (m) { if (NAOPES.test(m[1].split(' ')[0]) && !(m[1].includes(' ') && devedor(f, m[1]).cobs.length)) return null; const i = c.t.indexOf(m[1], m[0].lastIndexOf(m[1])); return {tipo: 'pagou', nome: cap(c.o.slice(i, i + m[1].length)), valor: v, meio, dia, para: ''}; }
  if (!/^(?:(?:hoje|ontem|e|ai|tambem|eu|ja) )*(?:recebi|recebemos)\b/.test(c.t)) return null;
  const re = /\bd[oa] (?:(?:dona|seu) )?([a-z]{2,})(?: ([a-z]{2,}))?/g; while ((m = re.exec(c.t))) { for (const n of [m[2] ? m[1] + ' ' + m[2] : '', m[1]]) if (n && devedor(f, n).cobs.length) { const i = c.t.indexOf(n, m.index + 3); return {tipo: 'pagou', nome: cap(c.o.slice(i, i + n.length)), valor: v, meio, dia, para: ''}; } re.lastIndex = m.index + 3; }
  return null;   // "recebi 80 da feira": sem cobrança com esse nome, é dinheiro do dia
}
function fechaPagou(f, x) {
  const {cobs, nomes} = devedor(f, x.nome), total = cobs.reduce((s, c) => s + c.valor, 0); x.baixa = []; x.resta = 0;
  if (nomes.length > 1) { x.falta = 'Mais de uma pessoa deve com esse nome: ' + nomes.join(', ') + '. Diga o nome completo.'; return x; }
  if (!cobs.length) { if (x.valor) x.solto = true; else x.falta = 'Não achei cobrança de ' + x.nome + ' em ' + f.cob.titulo + '. Se quiser, diga quanto pagou.'; return x; }
  x.nome = cobs[0].nome; if (!x.valor) x.valor = x.meio ? Math.round(total / 2) : total;
  if (x.valor > total) { x.falta = primeiro(x.nome) + ' deve ' + fmt(total) + ', e você disse ' + fmt(x.valor) + '. Confira o valor.'; return x; }
  const certo = cobs.find(c => c.valor === x.valor); let falta = x.valor;   // o valor bate com uma cobrança: é essa; senão, da mais antiga para a mais nova
  (certo ? [certo] : cobs).forEach(c => { const v = Math.min(falta, c.valor); if (v > 0) { x.baixa.push({id: c.id, v, tudo: v === c.valor, oque: c.motivo || '', de: c.dia}); falta -= v; } }); x.resta = total - x.valor; return x;
}
function daBaixa(x) {
  x.baixa.forEach(b => { const c = itens.pega(b.id); if (!c || c.pago) return; if (b.tudo) return itens.poe(c.id, 'cob', Object.assign({}, c, {pago: true, pagoDia: x.dia}));
    const f = L.ficha(), id = R.u.novoId('cob', f); itens.poe(id, 'cob', Object.assign({}, c, {id, valor: b.v, pago: true, pagoDia: x.dia}));   // pagou uma parte: a parte paga vira um pagamento, e o resto continua a receber
    itens.poe(c.id, 'cob', Object.assign({}, c, {valor: c.valor - b.v})); });
  if (x.para && x.resta) devedor(L.ficha(), x.nome).cobs.forEach(c => itens.poe(c.id, 'cob', Object.assign({}, c, {para: x.para})));
}
function entendeTudo(f, bruto) {
  const um = entende(f, bruto), nada = {its: um ? [um] : [], fora: []}; QTDW = new RegExp('^(' + SIN[f.id] + ')[.,;!?]*$');
  const orig = algarismos(so(String(bruto || '').normalize('NFC'), 300)), t = sem(orig); if (!t || t.length !== orig.length) return nada;
  const dia = /\bontem\b/.test(t) ? ontem() : hoje(), cl = []; let a = 0, m; CORTE.lastIndex = 0;
  while ((m = CORTE.exec(t))) { if (!m[0]) { CORTE.lastIndex++; continue; } cl.push([a, m.index]); a = m.index + m[0].length; } cl.push([a, t.length]); let fim = 0;
  const its = [], soltos = [], fora = []; let at = null;
  cl.map(([i, j]) => { const liga = /^\s+e\s+$/.test(t.slice(fim, i)) ? ' e ' : ', '; fim = j; return {o: orig.slice(i, j).trim(), t: t.slice(i, j).trim(), liga}; }).reduce((l, c) => { const u = l[l.length - 1];   // "cortei o cabelo e a barba do João" é uma coisa só
    if (u && c.liga === ' e ' && FEITO.test(u.t) && !/\d/.test(u.t) && !FEITO.test(c.t) && !atendeu(f, u, dia)) { u.t += ' e ' + c.t; u.o += ' e ' + c.o; } else l.push(c); return l; }, []).filter(c => c.t).forEach(c => {
    const novo = x => { its.push(x); at = x; }, dv = DEVE.exec(c.t) || PAGADIA.exec(c.t), quem = (dv ? nomeDe(c.o, 0, dv.index) : '').replace(/^(?:(?:ele|ela|e|mas|resto|restante)\s*)+$/i, '');
    if (f.ag && (ESPERA.test(c.t) || MARCA.test(c.t))) return novo({cru: c.o});
    const x = atendeu(f, c, dia); if (x) return novo(x);
    if (dv && !quem && at && at.tipo === 'pagou') { const d = PAGADIA.exec(c.t); if (d) { at.para = diaDe(c.t.slice(d.index)).dia; return; } }
    if (!dv || /^(?:(?:hoje|ontem) )?recebi/.test(c.t)) { const q = pagouQuem(f, at && at.tipo === 'pagou' && /^(?:r\$ ?)?\d[\d.,]* (?:reais )?d[oa] /.test(c.t) ? {t: 'recebi ' + c.t, o: 'recebi ' + c.o} : c, dia);
      if (q) { const dele = its.find(y => y.tipo === 'atend' && chave(y.nome) === chave(q.nome)); if (dele) return pagamento(f, dele, c.t); return novo(q); } }
    if (dv) { const dele = quem ? its.find(y => y.tipo === 'atend' && chave(y.nome) === chave(quem)) : at; if (dele && dele.tipo === 'atend') return pagamento(f, dele, c.t); if (quem || valorEm(c.t)) { if (!quem && at && at.cru) { at.cru += c.liga + c.o; return; } return novo({cru: c.o}); } if (at && at.cru) { at.cru += c.liga + c.o; return; } }
    if (at && at.tipo === 'atend') {
      const so1 = /^(?:tambem )?(?:(?:d[oa]|a|o|dona|seu) )+([a-z]{2,})(?: ([a-z]{2,}))?(?: (?:por )?(?:r\$ ?)?\d.*)?$/.exec(c.t);
      if (so1 && !NAOPES.test(so1[1]) && !COISA.test(so1[1]) && !QTDW.test(so1[1])) { const y = {tipo: 'atend', nome: cap(c.o.slice(c.t.indexOf(so1[1])).replace(/\s*(?:por )?(?:r\$ ?)?\d.*$/i, '')), oque: at.oque, valor: 0, deve: false, para: '', dia, verbo: at.verbo}; pagamento(f, y, c.t); return novo(y); }
      const obj = /^(?:tambem )?(?:a|o|um|uma) [a-z]+ (?:d[oa]|n[oa]|pr[oa]|para [oa]) /.test(c.t) && atendeu(f, {t: at.verbo + ' ' + c.t, o: at.verbo + ' ' + c.o}, dia); if (obj) return novo(obj);   // "e a barba do Pedro"
      if (NPAGOU.test(c.t) || PAGOU.test(c.t) || (FORMA.test(c.t) && !/\d/.test(c.t)) || (!at.valor && valorEm(c.t) && !GASTO.test(c.t.split(' ')[0]) && !ENTRA.test(c.t.split(' ')[0]))) return pagamento(f, at, c.t);
      const sv = c.t.replace(/^(?:a|o|um|uma|de) /, ''), s = R.u.servicos(f).find(y => sem(y.nome) === sv), soServ = s || SERVICO.test(sv); if (soServ) { const n = s ? s.nome : c.o.slice(c.t.length - sv.length); at.oque = at.oque ? at.oque + ' e ' + n.toLowerCase() : n[0].toUpperCase() + n.slice(1); return; }
    } else if (at && at.cru && !GASTO.test(c.t.split(' ')[0]) && !ENTRA.test(c.t.split(' ')[0])) { at.cru += c.liga + c.o; return; }
    at = null; soltos.push(c.o); if (!/\d/.test(c.t) && c.t.length > 3 && !/^(hoje|ontem|agora|entao|tambem|bom dia|boa tarde|boa noite)$/.test(c.t)) fora.push(c.o);
  });
  const r = its.map(x => { if (x.cru) return entende(f, x.cru); return x.tipo === 'pagou' ? fechaPagou(f, x) : fechaAtend(f, x); }).filter(Boolean), d = soltos.length ? entende(f, (dia === ontem() ? 'ontem ' : '') + soltos.join(', ')) : null; if (d && d.tipo === 'dia') r.push(d);
  return !r.length || (r.length === 1 && !proprio(r[0]) && (r[0].tipo === 'dia' || r[0].falta || !fora.length && cl.length === 1)) ? nada : {its: r, fora};
}
// completa o atendimento com o que o Business já sabe: o horário que estava marcado e o preço do serviço
function fechaAtend(f, x) {
  const k = f.ag && L.mods.agenda.u.marcado(f, x.nome, x.dia); if (k) { x.marc = k.id; x.hora = k.hora; x.nome = k.nome; x.oque = x.oque || k.oque || ''; if (!x.valor && k.valor) { x.valor = k.valor; x.dePreco = 'marcado'; } }
  if (!x.valor) { const v = lerDin(precoDe(f, x.oque)); if (v) { x.valor = v; x.dePreco = 'tabela'; } }
  if (!x.valor && (x.deve || !(f.ag || f.fila))) x.falta = 'Diga quanto foi de ' + primeiro(x.nome) + '.';
  return x;
}
// o que vai para o dia: o que foi dito + o que veio dos atendimentos. Dia aberto só fecha se a pessoa falou do dia (entrou, gastou, quantos fez).
function contaDia(f, its) {
  const d = its.find(x => x.tipo === 'dia'), at = its.filter(x => x.tipo === 'atend'), pg = its.filter(x => x.tipo === 'pagou'), dia = d ? d.dia : (at[0] || pg[0] || {}).dia || '', tem = f.ag || f.fila; if (!dia) return null;
  const deAt = at.reduce((s, x) => s + (x.deve ? 0 : x.valor), 0), conta = l => l.reduce((s, x) => s + (x.valor || 0), 0), sabido = (tem ? deAt : 0) + conta(pg.filter(x => !x.solto)), solto = (tem ? 0 : deAt) + conta(pg.filter(x => x.solto)), pago = sabido + solto, ja = itens.pega(idDia(f, dia)), n = tem ? at.length : 0;   // sabido: o fechar o dia já acha sozinho
  if (!d && !ja && !solto) return {dia, ja, x: null, pago, sabido, n};
  const x = {ent: (d ? d.ent : 0) + pago, gas: d ? d.gas : 0, qtd: (d ? d.qtd : 0) + n}; let sei = 0;
  if (!ja) { const k = sabe(f, dia); if (!(d && d.ent)) { x.ent += k.ent; sei = k.ent; } if (!(d && d.qtd)) x.qtd += k.qtd; if (!x.gas) x.gas = k.gas || 0; }
  return {dia, ja, x, pago, sabido, n, sei};
}
function diaTxt(f, c) {
  const {ja, x, dia, sei} = c, onde = dia === hoje() ? 'hoje' : 'ontem', fica = ja ? {ent: ja.ent + x.ent, gas: ja.gas + x.gas, gua: ja.gua || 0} : {ent: x.ent, gas: x.gas, gua: U.guarda(f)};
  return ja ? 'O dia de ' + onde + ' já tem ' + fmt(ja.ent) + '. Somando, fica ' + fmt(fica.ent) + ' e sobra ' + fmt(sobra(fica)) + '.' : 'Fecha o dia de ' + onde + (sei ? ', já com os ' + fmt(sei) + ' que eu sabia' : '') + ': sobra ' + fmt(sobra(fica)) + (fica.gua ? ', já sem os ' + fmt(fica.gua) + ' guardados.' : '.');
}
function lancaDia(f, its) {
  const c = contaDia(f, its); if (!c || !c.x) return null; const r = D.lanca(f, c.dia, c.x);
  return Object.assign(r, {depois: () => { if (c.sabido) { const d = itens.pega(idDia(f, c.dia)); itens.poe(idDia(f, c.dia), 'dia', Object.assign({}, d, {sabe: (d.sabe || 0) + c.sabido})); } }});
}
let ultima = null;   // a última fala guardada, só na memória, para o Desfazer
const avisaDesf = (f, txt, l, msg) => { ultima = l.length ? {l, txt, prof: f.id} : null; return l.length ? L.aviso(msg, 'Desfazer', 'falaDesfazer', 15000) : L.aviso(msg); };
const ativos = (s, r) => r.its.filter((x, i) => !(s.form.tirou || []).includes(i));
const quandoPaga = d => d === hoje() ? 'hoje' : d === mais(hoje(), 1) ? 'amanhã' : diaCurto(d);
function linhas(f, x) {
  if (x.falta) return [x.falta];
  if (x.tipo === 'atend') { const on = x.dia === hoje() ? 'hoje' : 'ontem', r = [f.ag || f.fila ? (x.hora ? 'fecha o horário das ' + hm(x.hora) : 'atendimento de ' + on) : 'serviço de ' + on];
    if (x.deve) { r.push('vai para ' + f.cob.titulo); if (x.para) r.push('lembro você de cobrar ' + quandoPaga(x.para)); } else r.push(x.valor ? 'já recebido' : 'sem valor'); if (x.dePreco) r.push(x.dePreco === 'marcado' ? 'valor do horário marcado' : 'valor da sua tabela'); return r; }
  if (x.tipo === 'pagou') return x.solto ? ['não achei cobrança com esse nome: entra como dinheiro ' + (x.dia === hoje() ? 'de hoje' : 'de ontem')] : ['dou baixa em ' + f.cob.titulo + ': ' + (x.baixa.length === 1 ? (x.baixa[0].oque ? x.baixa[0].oque + ', ' : '') + 'de ' + ddmm(x.baixa[0].de) : x.baixa.length + ' cobranças'), x.resta ? 'ainda deve ' + fmt(x.resta) + (x.para ? ' · lembro você de cobrar ' + quandoPaga(x.para) : '') : 'não deve mais nada'];
  if (x.tipo === 'cob') return ['ficou devendo · vai para ' + f.cob.titulo].concat(x.para ? ['lembro você de cobrar ' + quandoPaga(x.para)] : []);
  if (x.tipo === 'quer') return ['entra na lista de espera' + (x.oque ? ' · ' + x.oque : '') + (x.per === 'm' ? ' · de manhã' : x.per === 't' ? ' · de tarde' : '')];
  if (x.tipo === 'marc') { const b = L.mods.agenda.u.bate(f, x); return [f.ag.um + ' ' + diaCurto(x.dia) + (x.hora ? ' às ' + hm(x.hora) : '') + (x.oque ? ' · ' + x.oque : '')].concat(b ? ['atenção: bate com ' + b.nome + ' às ' + hm(b.hora)] : []); }
  return [x.ent ? 'entrou ' + fmt(x.ent) : '', x.gas ? 'gastou ' + fmt(x.gas) : '', x.qtd ? qtdTxt(f, x.qtd) : ''].filter(Boolean);
}
const foraTxt = r => r.fora.length ? `<p class="peq nota" id="fala-fora">Ficou de fora, não entendi: “${esc(r.fora.join('”, “'))}”.</p>` : '';
function resumoTudo(f, r) {
  if (r.its.length === 1 && !proprio(r.its[0])) { const u = resumo(f, r.its[0]); if (r.fora.length) u.html += foraTxt(r); return u; } if (!r.its.length) return resumo(f, null);
  const s = fs(), fica = ativos(s, r), varios = r.its.length > 1, c = contaDia(f, fica); fica.forEach(x => { if (x.tipo === 'marc' && !x.hora) x.falta = 'Falta a hora. Diga a hora' + (varios ? ' ou tire daqui' : '') + '.'; });
  const falta = fica.some(x => x.falta);
  return {html: r.its.map((x, i) => { const saiu = !fica.includes(x), v = x.tipo === 'dia' ? '' : x.valor ? fmt(x.valor) : '', nome = x.tipo === 'dia' ? 'O dia' : x.nome ? x.nome + (x.tipo === 'atend' && x.oque ? ' · ' + x.oque : x.tipo === 'pagou' ? ' pagou' : '') : 'Falta uma parte';
      return `<div class="lin fala-it${saiu ? ' saiu' : ''}"><span><b>${esc(nome)}</b>${saiu ? '<small>não vou guardar</small>' : linhas(f, x).map(l => `<small${x.falta ? ' class="falta"' : ''}>${esc(l)}</small>`).join('')}</span>${v ? `<span class="v">${v}</span>` : ''}${varios ? `<button class="sec" data-a="falaTirar" data-i="${i}" aria-label="${saiu ? 'Pôr de volta' : 'Tirar'}: ${esc(nome)}">${saiu ? 'Pôr' : 'Tirar'}</button>` : ''}</div>`; }).join('') +
      foraTxt(r) +
      (c && !falta ? c.x ? `<p class="estado" id="fala-sobra">${diaTxt(f, c)}</p>` : c.pago ? `<p class="estado" id="fala-sobra">Os ${fmt(c.pago)} já entram quando você fechar o dia.</p>` : '' : ''),
    rot: fica.length > 1 ? 'Guardar as ' + fica.length + ' anotações' : 'Guardar', ok: fica.length > 0 && !falta};
}
function guardaTudo(f, its) {
  const dia = lancaDia(f, its);   // a conta do dia vem antes: depois de guardar os atendimentos, eles já apareceriam como sabidos
  its.forEach(x => {
    if (x.tipo === 'atend') { const q = R.conhece(f, x.nome, ''), cob = x.deve && x.valor ? R.criar(f, {nome: q.nome, tel: q.tel, valor: x.valor, motivo: x.oque, dia: x.dia, para: x.para}) : '', y = Object.assign({}, x, {nome: q.nome, tel: q.tel, pago: !x.deve, cob}); if (f.ag) L.mods.agenda.u.feito(f, y); else if (f.fila) L.mods.fila.u.feito(f, y); }
    else if (x.tipo === 'pagou') daBaixa(x);
    else if (x.tipo === 'cob') { const q = R.conhece(f, x.nome, ''); R.criar(f, {nome: q.nome, tel: q.tel, valor: x.valor, motivo: '', dia: hoje(), para: x.para}); }
    else if (x.tipo === 'quer' && L.mods.vaga) L.mods.vaga.u.poe(f, x);
    else if (x.tipo === 'marc') L.mods.agenda.u.marca(f, Object.assign({}, x, {valor: lerDin(precoDe(f, x.oque)) || 0}));
  });
  if (dia) dia.depois(); return dia;
}
const EXEMPLO = {mecanico: 'Entreguei 2 carros, entrou 840 e gastei 120 de peça', sobrancelha: 'Atendi 4 clientes, entrou 480 e gastei 30 de cola', pintor: 'Pintei um dia, recebi 300 e gastei 45 de lixa', tecnico: 'Entreguei 3 aparelhos, entrou 620 e gastei 180 de tela', costureira: 'Entreguei 5 peças, entrou 240 e gastei 20 de linha',
  encanador: 'Fiz 3 chamados, entrou 390 e gastei 60 de peça', ar: 'Fiz 4 limpezas, entrou 720 e gastei 50 de combustível', cuidador: 'Fiz 1 plantão, entrou 200 e gastei 12 de passagem', cosmeticos: 'Entreguei 6 produtos, entrou 310 e gastei 15 de sacola', personal: 'Dei 5 treinos, entrou 400 e gastei 12 de passagem',
  cabeleireiro: 'Atendi 5 clientes, entrou 610 e gastei 40 de produto', barbeiro: 'Fiz 8 cortes, 320 no Pix, gastei 20 de lâmina', manicure: 'Atendi 6 clientes, entrou 300 e gastei 25 de esmalte', esteticista: 'Fiz 4 sessões, entrou 480',
  motorista: 'Rodei 180 km, entrou 290 e gastei 95 de gasolina', entregador: 'Fiz 22 entregas, entrou 210, gastei 40 de gasolina', frete: 'Fiz 2 fretes, entrou 450, gastei 80 de combustível', pedreiro: 'Trabalhei 8 horas, recebi 250',
  eletricista: 'Trabalhei 5 horas, recebi 380, gastei 60 de material', diarista: 'Fiz 1 casa, entrou 180, gastei 12 de passagem', marmita: 'Vendi 32 marmitas, entrou 640, gastei 210 de compras', roupas: 'Vendi 4 peças, entrou 360', professor: 'Dei 3 aulas, entrou 240', confeitaria: 'Vendi 2 bolos, entrou 360, gastei 95 de ingredientes', salgados: 'Entreguei 2 pedidos, entrou 510, gastei 140 de ingredientes', lanches: 'Vendi 30 lanches, entrou 540, gastei 210 de compras'};
const JUNTO = {x: 'fiz o serviço da Vera, 200, paga sexta, e gastei 30 de material', cabeleireiro: 'fiz a escova da Ana, 80, paga sexta, e gastei 20 de produto', barbeiro: 'cortei o João, 50, paga sexta, e gastei 20 de lâmina', manicure: 'fiz a unha da Bia, 45, paga sexta, e gastei 15 de esmalte', esteticista: 'atendi a Lia, 120, paga sexta, e marca a Ana amanhã às 3 da tarde',
  professor: 'dei aula para o Pedro, 80, paga sexta, e marca a Ana amanhã às 3 da tarde', diarista: 'limpei a casa da Vera, 180, paga sexta, e gastei 12 de passagem', frete: 'levei a mudança do João, 300, paga sexta, e gastei 80 de combustível', motorista: 'rodei 180 km, entrou 290, e levei o João, 60, paga sexta', entregador: 'fiz 22 entregas, entrou 210, e o Zé ficou devendo 30',
  roupas: 'vendi um vestido para a Ana, 129, paga sexta, e gastei 40 de sacola', marmita: 'vendi 20 marmitas, entrou 400, e a Cida ficou devendo 36', confeitaria: 'entreguei o bolo da Vera, 180, paga sexta, e gastei 95 de ingredientes', salgados: 'entreguei o cento da Rita, 85, paga sexta, e gastei 60 de compras', lanches: 'vendi 30 lanches, entrou 540, e o Carlos ficou devendo 36'};
function resumo(f, e) {
  const txt = fs().form.txt.trim();
  if (!e) return {html: `<p class="peq" id="fala-nao">${txt ? 'Ainda não entendi. Diga quanto entrou, quanto gastou ou ' + esc(f.din.qtd[0].toLowerCase()) + '.' : 'O que eu entender aparece aqui, antes de guardar.'}</p>`, rot: 'Guardar', ok: false};
  if (e.falta) return {html: `<p class="peq" id="fala-nao">${esc(e.falta)}</p>`, rot: 'Guardar', ok: false};
  if (e.tipo === 'cob') return {html: `<div class="lin so"><span><b>${esc(e.nome)} ficou devendo</b><small>vai para ${esc(f.cob.titulo)}, com a cobrança pronta</small>${e.para ? `<small>lembro você de cobrar ${esc(quandoPaga(e.para))}</small>` : ''}</span><span class="v">${fmt(e.valor)}</span></div>`, rot: 'Anotar a cobrança', ok: true};
  if (e.tipo === 'quer') return {html: `<div class="lin so"><span><b>${esc(e.nome)}</b><small>${esc(['entra na lista de espera', e.oque, e.per === 'm' ? 'de manhã' : e.per === 't' ? 'de tarde' : ''].filter(Boolean).join(' · '))}</small></span><span class="v">espera</span></div><p class="peq nota">Se alguém desmarcar, eu mostro quem chamar.</p>`, rot: 'Pôr na lista de espera', ok: !!L.mods.vaga};
  if (e.tipo === 'marc') return {html: `<div class="lin so"><span><b>${esc(e.nome)}</b><small>${esc(diaCurto(e.dia) + (e.hora ? ' às ' + hm(e.hora) : ' · falta a hora') + (e.oque ? ' · ' + e.oque : ''))}</small></span><span class="v">${esc(f.ag.um)}</span></div><p class="peq nota">Abro ${esc(f.ag.novo.toLowerCase())} já preenchido para você conferir.</p>`, rot: 'Conferir e marcar', ok: true};
  const c = contaDia(f, [e]), ja = c.ja, onde = e.dia === hoje() ? 'hoje' : 'ontem';
  return {html: `${e.ent ? `<div class="lin so"><span><b>${esc(f.din.ent)}</b></span><span class="v">${fmt(e.ent)}</span></div>` : ''}${e.gas ? `<div class="lin${e.ent ? '' : ' so'}"><span><b>${esc(f.din.gas)}</b></span><span class="v">${fmt(e.gas)}</span></div>` : ''}${e.qtd ? `<div class="lin${e.ent || e.gas ? '' : ' so'}"><span><b>${esc(f.din.qtd[0])}</b></span><span class="v">${esc(qtdTxt(f, e.qtd))}</span></div>` : ''}
      <p class="estado" id="fala-sobra">${diaTxt(f, c)}</p>`, rot: ja ? 'Somar ao dia de ' + onde : 'Fechar o dia de ' + onde, ok: true};
}
function tela(f) {
  const s = fs(), r = resumoTudo(f, entendeTudo(f, s.form.txt)), tem = s.form.txt.trim() ? ' hidden' : '';   // com texto na tela, as explicações saem e o "Entendi assim" sobe
  return {compacta: true, faixa: `<button class="volta" data-a="falaSair">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Fale ou escreva</p><p class="num txt">O que você fez?</p><p class="sub" data-dica${tem}>Fale tudo de uma vez. Eu separo o que entrou, o que gastou, ${esc(f.din.qtd[0].toLowerCase())} e quem ficou devendo.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Fale ou escreva"><label class="campo g t">Do seu jeito<small data-dica${tem}>Exemplo: “${esc(EXEMPLO[f.id])}”</small><textarea id="fala-txt" data-f="txt" rows="2" maxlength="300" placeholder="${esc(EXEMPLO[f.id])}">${esc(s.form.txt)}</textarea></label>
      ${SR ? `<button class="sec larga falar" id="fala-mic" data-a="falaOuvir" aria-pressed="false">${svg('mic', 'ic24')}<span>Falar</span></button>` : '<p class="peq nota" id="fala-sem" data-dica' + tem + '>Para falar neste aparelho, toque no microfone do teclado.</p>'}
      <div id="fala-dicas" data-dica${tem}><p class="peq nota" id="fala-junto">Pode juntar: “${esc(JUNTO[f.id] || JUNTO.x)}”.</p>
      <p class="peq nota">${f.ag ? 'Também entendo “a Maria ficou devendo 80”, “a Ana pagou”, “marca a Ana amanhã às 3 da tarde” e “põe a Bia na lista de espera”.' : 'Também entendo “o João ficou devendo 80” e “o João pagou”.'}</p></div></section>
    <section class="cartao" aria-label="Entendi assim"><h2>Entendi assim</h2><div id="fala-ent" aria-live="polite">${r.html}</div></section>
    <p class="peq nota fora">A voz vira texto no seu navegador, sem custo. O Business guarda só as anotações, nunca o áudio.</p></div>
    <div class="acoes"><button class="pri" id="fala-ok" data-a="falaGuardar"${r.ok ? '' : ' disabled'}>${esc(r.rot)}</button></div>`};
}
const vivo = () => { const f = L.ficha(), a = L.$('#fala-ent'), b = L.$('#fala-ok'); if (!f || !a || !b) return; const r = resumoTudo(f, entendeTudo(f, fs().form.txt)); a.innerHTML = r.html; document.querySelectorAll('[data-dica]').forEach(x => { x.hidden = !!fs().form.txt.trim(); }); b.textContent = r.rot; b.disabled = !r.ok; };
document.addEventListener('input', ev => { if (ev.target.id === 'fala-txt') { fs().form.txt = ev.target.value; fs().form.tirou = []; vivo(); } });
let rec = null;
const para = () => { const s = fs(); s.ouvindo = false; const b = L.$('#fala-mic'); if (b) { b.setAttribute('aria-pressed', 'false'); b.querySelector('span').textContent = 'Falar'; } if (rec) { try { rec.stop(); } catch (e) {} rec = null; } };
Object.assign(A, {
  falaAbrir: () => { if (L.VER) return; ui.fala = {tela: 'fala', form: {txt: ''}, ouvindo: false}; ui.ocupado = true; L.render(); topo(); if (!SR) { const e = L.$('#fala-txt'); if (e) e.focus(); } },
  falaSair: () => { para(); ui.fala = null; ui.ocupado = false; L.render(); topo(); },
  falaOuvir: () => {
    const s = fs(), b = L.$('#fala-mic'); if (!SR || !b) return; if (s.ouvindo) return para();
    const base = s.form.txt.trim(); let r;
    try { r = new SR(); r.lang = 'pt-BR'; r.interimResults = true; r.continuous = false; } catch (e) { return L.aviso('Este navegador não deixou usar a voz. Use o microfone do teclado.'); }
    r.onresult = ev => { const dito = Array.from(ev.results).map(x => x[0].transcript).join(' ').trim(); s.form.txt = so((base ? base + ', ' : '') + dito, 300); s.form.tirou = []; const e = L.$('#fala-txt'); if (e) e.value = s.form.txt; vivo(); };
    r.onerror = ev => { const k = ev.error; if (k !== 'aborted') L.aviso(k === 'not-allowed' || k === 'service-not-allowed' ? 'Libere o microfone para este site, ou use o microfone do teclado.' : k === 'network' ? 'Sem internet, a voz não funciona. Escreva ou use o microfone do teclado.' : k === 'no-speech' ? 'Não ouvi nada. Toque e fale de novo.' : 'A voz falhou agora. Escreva ou tente de novo.'); };
    r.onend = () => { if (rec === r) para(); const e = L.$('section[aria-label="Entendi assim"]'); if (e && s.form.txt.trim()) e.scrollIntoView({block: 'nearest'}); };
    try { r.start(); } catch (e) { return L.aviso('A voz falhou agora. Escreva ou tente de novo.'); }
    rec = r; s.ouvindo = true; b.setAttribute('aria-pressed', 'true'); b.querySelector('span').textContent = 'Ouvindo… toque para parar';
  },
  falaTirar: el => { const s = fs(), i = +el.dataset.i, t = s.form.tirou || []; s.form.tirou = t.includes(i) ? t.filter(x => x !== i) : t.concat([i]); vivo(); const b = L.$(`#fala-ent [data-i="${i}"]`); if (b) b.focus(); },
  // volta tudo o que a última fala guardada mudou, de uma vez
  falaDesfazer: () => {
    const d = ultima; ultima = null; if (!d) return; if (!L.itens.desfaz(d.l)) return L.aviso('Alguma dessas anotações já mudou depois. Não desfiz nada.');
    Object.values(L.mods).forEach(m => m.entrar && m.entrar()); ui.ocupado = false; L.render(); topo(); ultima = {txt: d.txt, prof: d.prof}; L.aviso('Desfeito. Voltou tudo como estava.', 'Corrigir a fala', 'falaCorrigir', 15000);
  },
  falaCorrigir: () => { const d = ultima; ultima = null; document.querySelectorAll('.aviso').forEach(x => x.remove()); if (!d || L.VER || L.ficha().id !== d.prof) return;
    ui.fala = {tela: 'fala', form: {txt: d.txt}, ouvindo: false}; ui.ocupado = true; L.render(); topo(); const e = L.$('#fala-txt'); if (e) e.focus(); },
  falaGuardar: () => {
    const f = L.ficha(), s = fs(), tudo = entendeTudo(f, s.form.txt);
    if (tudo.its.length > 1 || (tudo.its[0] && proprio(tudo.its[0]))) {
      if (!resumoTudo(f, tudo).ok) return L.aviso('Falta uma parte. Confira em “Entendi assim”.');
      const its = ativos(s, tudo); para(); const l = L.itens.anota(() => guardaTudo(f, its)), txt = s.form.txt; ui.fala = null; ui.ocupado = false; L.render(); topo();
      const d = its.map(x => x.para).filter(Boolean).sort()[0]; return avisaDesf(f, txt, l, (its.length > 1 ? 'Guardei as ' + its.length + ' anotações' : its[0].tipo === 'pagou' ? its[0].nome + ' pagou ' + fmt(its[0].valor).replace('R$ ', 'R$\u00A0') + (its[0].resta ? '. Ainda deve ' + fmt(its[0].resta).replace('R$ ', 'R$\u00A0') : '') : 'Guardado: ' + its[0].nome) + (d ? '. Lembro você de cobrar ' + quandoPaga(d) + '.' : '')); }
    const e = tudo.its[0] || null; if (!e || e.falta) return L.aviso('Ainda não entendi. Mude o texto e confira em “Entendi assim”.');
    para(); const txt = s.form.txt; let l = [];
    if (e.tipo === 'cob') { let q; l = L.itens.anota(() => { q = R.conhece(f, e.nome, ''); R.criar(f, {nome: q.nome, tel: q.tel, valor: e.valor, motivo: '', dia: hoje(), para: e.para}); }); ui.fala = null; ui.ocupado = false; L.render(); topo(); return avisaDesf(f, txt, l, q.nome + ' ficou devendo ' + fmt(e.valor).replace('R$ ', 'R$\u00A0') + '. Está em ' + f.cob.titulo + '.'); }
    if (e.tipo === 'quer') { let ok = false; l = L.itens.anota(() => { ok = L.mods.vaga && L.mods.vaga.u.poe(f, e); }); ui.fala = null; ui.ocupado = false; L.render(); topo(); return avisaDesf(f, txt, l, ok ? e.nome.split(' ')[0] + ' entrou na lista de espera' : e.nome.split(' ')[0] + ' já estava na lista de espera'); }
    if (e.tipo === 'marc') { ui.fala = null; ui.tab = f.ag.tab; A.agNovo(); Object.assign(ui.ag.form, {nome: e.nome, dia: e.dia, hora: e.hora, oque: e.oque, valor: precoDe(f, e.oque)}); L.render(); topo(); return L.aviso(e.hora ? 'Confira e toque em marcar.' : 'Falta a hora. Escolha e toque em marcar.'); }
    let x; l = L.itens.anota(() => { x = lancaDia(f, [e]); }); ui.fala = null; ui.ocupado = false; L.render(); topo(); avisaDesf(f, txt, l, (x.ja ? 'Somado' : 'Dia fechado') + ': sobrou ' + fmt(x.sobra).replace('R$ ', 'R$\u00A0'));
  }
});

return [
  {nome: 'parahoje', sobre: () => !!(ui.hj && ui.hj.tela) && ui.tab === 0, entrar: () => { ui.hj = null; }, tela: tudo, cartao, u: {lista, adia, adiado}},
  {nome: 'fala', sobre: () => !!(ui.fala && ui.fala.tela), entrar: () => { if (ui.fala) { para(); ui.fala = null; } }, tela, u: {entende, entendeTudo, algarismos}}
];
});

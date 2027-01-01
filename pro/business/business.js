/* Lectnex Business · área privada dentro do Lectnex PRO (/pro/business/). Este arquivo é a casca:
   entrada só de quem o banco libera (lx_business), escolha da profissão com busca por apelido, a tela de cada profissão,
   troca de profissão, uso sem internet e o que fica guardado, no aparelho primeiro e na conta quando há internet:
   - preferências (profissões, quanto guardar, meta): uma linha por pessoa em business_dados; a gravação mais nova vence;
   - registros (um dia fechado, e depois clientes, combinados…): business_itens, um por linha, com marca de apagado.
   Cada parte do menu que já funciona é um módulo (dinheiro.js…) que se registra em window.LX_MODULOS.
   As ferramentas que ainda não chegaram mostram DADOS DE EXEMPLO, marcados na tela.
   Nunca guarda senha, número de documento nem dado de saúde. */
(function () {
'use strict';
const F = window.LX_FICHAS, IC = window.LX_ICONES, BREVE = window.LX_EM_BREVE, ENT = window.LX_ENTREGAS;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const svg = (k, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${IC[k] || ''}</svg>`;
const sem = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const KEY = 'lectnexbusiness.v2', KI = 'lectnexbusiness.itens.v1', OKK = 'lectnexbusiness.ok2', MAX_PROFS = 4;
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const Q = new URLSearchParams(location.search);
const VER = F.find(f => f.id === Q.get('p')) || null;      // ?p=barbeiro: só olhar uma profissão, sem gravar nada
let OLHO = false; try { OLHO = localStorage.getItem('lectnexbusiness.olho') === '1'; } catch (e) {}   // esconder os valores: só neste aparelho
const TAPADO = Q.get('tapado') === '1';                    // ?tapado=1: cobre o nome da profissão (prova do desenho)
const view = $('#view');

/* ---------- o que fica guardado ---------- */
let S = {v: 2, upd: 0, profs: [], ativa: null, din: {}, pix: null, ag: {}, assina: '', mei: ''};
let I = {puxado: 0, itens: {}};      // registros: id → {id, tipo, dados, apagado, sujo}
const ui = {tab: 0, escolher: false, busca: '', folha: false, sinc: 'aparelho', pedeApagar: false, ocupado: false};
let sb = null, uid = null;
function load() {
  try { const o = JSON.parse(lsGet(KEY) || 'null'); if (o && o.v === 2) aplicar(o); } catch (e) {}
  try { const o = JSON.parse(lsGet(KI) || 'null'); if (o && o.itens && typeof o.itens === 'object') I = {puxado: +o.puxado || 0, itens: o.itens}; } catch (e) {}
}
function aplicar(o) {
  const profs = (Array.isArray(o.profs) ? o.profs : []).filter(id => F.some(f => f.id === id)).slice(0, MAX_PROFS);
  const n = (v, max) => { v = Math.round(+v); return v >= 0 && v <= max ? v : 0; }, din = {};
  // quanto guardar e meta, por profissão (valores em centavos por mês)
  F.forEach(f => { const d = o.din && o.din[f.id]; if (d && typeof d === 'object') din[f.id] = {imp: n(d.imp, 99999999), man: n(d.man, 99999999), dias: Math.min(31, Math.max(1, n(d.dias, 31) || 22)), meta: n(d.meta, 999999999)}; });
  // Pix para receber (nunca CPF nem CNPJ: listas.js recusa) e horário de trabalho de cada profissão
  const t = (v, max) => typeof v === 'string' ? v.slice(0, max) : '', hm = v => /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null, ag = {};
  const pix = o.pix && typeof o.pix === 'object' && t(o.pix.chave, 77) && !/^\d{11}$|^\d{14}$/.test(o.pix.chave) ? {chave: t(o.pix.chave, 77), nome: t(o.pix.nome, 25), cidade: t(o.pix.cidade, 15)} : null;
  F.forEach(f => { const a = o.ag && o.ag[f.id]; if (a && typeof a === 'object' && hm(a.ini) && hm(a.fim) && a.ini < a.fim) ag[f.id] = {ini: a.ini, fim: a.fim, dias: (Array.isArray(a.dias) ? a.dias : []).filter(d => Number.isInteger(d) && d >= 0 && d <= 6).slice(0, 7)}; });
  S = {v: 2, upd: +o.upd || 0, profs, ativa: profs.includes(o.ativa) ? o.ativa : profs[0] || null, din, pix, ag, assina: t(o.assina, 40), mei: o.mei === 's' || o.mei === 'n' || o.mei === 'c' ? o.mei : ''};   // assina = o nome que vai no combinado; mei = tem MEI? ('s', 'n' ou ainda não disse)
}
function save() { S.upd = Date.now(); if (VER) return; if (!lsSet(KEY, JSON.stringify(S))) aviso('Não consegui guardar neste aparelho'); agendaSinc(); }
function gravaItens() { if (VER) return; if (!lsSet(KI, JSON.stringify(I))) aviso('Não consegui guardar neste aparelho'); }
let ANOTA = null;   // enquanto anota: id → o registro como estava antes (null = não existia)
const antes = id => { if (ANOTA && !(id in ANOTA)) ANOTA[id] = I.itens[id] || null; };
const itens = {
  lista: tipo => Object.values(I.itens).filter(x => x.tipo === tipo && !x.apagado && x.dados).map(x => x.dados),
  pega: id => { const x = I.itens[id]; return x && !x.apagado ? x.dados : null; },
  poe: (id, tipo, dados) => { antes(id); I.itens[id] = {id, tipo, dados: Object.assign({}, dados, {upd: Date.now()}), apagado: false, sujo: 1}; gravaItens(); agendaSinc(); },
  tira: id => { const x = I.itens[id]; if (!x) return; antes(id); I.itens[id] = {id, tipo: x.tipo, dados: {upd: Date.now()}, apagado: true, sujo: 1}; gravaItens(); agendaSinc(); },
  // roda fn e devolve o que ela mudou, para dar para desfazer
  anota: fn => { ANOTA = {}; try { fn(); return Object.keys(ANOTA).map(id => ({id, era: ANOTA[id], upd: I.itens[id].dados.upd})); } finally { ANOTA = null; } },
  // volta tudo ou nada: se algum registro já mudou depois (aqui ou em outro aparelho), não mexe em nenhum
  desfaz: l => { if (!l.length || l.some(m => !I.itens[m.id] || I.itens[m.id].dados.upd !== m.upd)) return false;
    l.forEach(m => { const upd = Math.max(Date.now(), m.upd + 1), e = m.era && !m.era.apagado; I.itens[m.id] = {id: m.id, tipo: I.itens[m.id].tipo, dados: e ? Object.assign({}, m.era.dados, {upd}) : {upd}, apagado: !e, sujo: 1}; }); gravaItens(); agendaSinc(); return true; }
};
const ficha = () => VER || F.find(f => f.id === S.ativa) || null;

/* ---------- busca da profissão: nome ou apelido ("uber", "faxineira", "salão") ---------- */
function buscar(texto) {
  const n = sem(texto); if (n.length < 2) return {achou: F, breve: []};
  const partes = n.split(/\s+/).filter(p => p.length >= 3);
  const pontos = f => { const nome = sem(f.nome), ap = ' ' + sem(f.apelidos) + ' ';
    if (nome.startsWith(n)) return 4; if (nome.includes(n)) return 3; if (ap.includes(' ' + n)) return 2;
    return partes.some(p => nome.includes(p) || ap.includes(' ' + p)) ? 1 : 0; };
  return {achou: F.map(f => [pontos(f), f]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]), breve: BREVE.filter(b => sem(b).includes(n) || partes.some(p => sem(b).includes(p))).slice(0, 6)};
}

/* ---------- telas ---------- */
function tema(f) {
  const r = document.documentElement, t = f ? f.tema : {};
  ['cor', 'tinta', 'num', 'forte', 'fundo', 'cartao', 'ink', 'mut', 'line', 'btn', 'btnTinta'].forEach(k => { const v = t[k] || (k === 'num' ? t.tinta : null); if (v) r.style.setProperty('--' + k, v); else r.style.removeProperty('--' + k); });
  r.style.setProperty('--perigo', t.fundo && parseInt(t.fundo.slice(1, 3), 16) < 128 ? '#FF9C94' : '#B3261E');   // vermelho que dá leitura em tema escuro
  const m = $('meta[name=theme-color]'); if (m) m.content = f ? f.tema.cor : '#0C1A2A';
}
function vEscolher() {
  const primeira = !S.profs.length, r = buscar(ui.busca);
  const lista = r.achou.map(f => { const tem = S.profs.includes(f.id);
    return `<button class="op${tem ? ' on' : ''}" data-a="escolhe" data-id="${f.id}"><i style="background:${f.tema.btn}"></i>${esc(f.nome)}${tem ? '<small>já é sua</small>' : ''}</button>`; }).join('');
  const breve = r.breve.map(n => `<button class="op" disabled><i style="background:var(--line)"></i>${esc(n)}<small>em breve</small></button>`).join('');
  const nada = !r.achou.length && !r.breve.length ? `<p class="meta">Não achei "${esc(ui.busca.trim())}". Tente outro nome. As demais ocupações entram pela lista oficial do MEI em uma próxima entrega.</p>` : '';
  return `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p>
    <h1>${primeira ? 'O que você faz?' : 'Outra profissão'}</h1>
    <p class="meta">${primeira ? 'Escolha a sua profissão. A tela inteira muda para ela: menu, palavras e ferramenta principal.' : 'Você pode ter até ' + MAX_PROFS + ' profissões na mesma conta e trocar com um toque.'}</p>
    <label class="campo">Procure pelo nome ou pelo apelido<input id="busca" type="search" autocomplete="off" enterkeyhint="search" placeholder="uber, faxineira, salão…" value="${esc(ui.busca)}"></label>
    <div class="ops" id="res">${lista}${breve}${nada}</div>
    ${primeira ? '' : '<button class="link" data-a="voltar">Voltar</button>'}</div></div>`;
}
function vInicio(f) {
  // a cobrança mora dentro do Dinheiro nas profissões em que ela não tem lugar próprio no menu
  const noDin = ui.tab === f.din.tab, mod = noDin && ui.cob && ui.cob.emDin && MODS.receber ? MODS.receber : noDin && ui.comb && ui.comb.emDin && MODS.combinado ? MODS.combinado : MODS[f.menu[ui.tab][4]], sobre = !noDin && Object.values(MODS).find(m => m.sobre && m.sobre()), exemplo = ui.tab === 0 && !mod;
  const topo = `<div class="topo"><span class="marca"><span>Lectnex <b>Business</b></span>${exemplo ? '<span class="ex">exemplo</span>' : ''}</span><span class="dir"><button class="olho" data-a="olho" aria-pressed="${OLHO}" aria-label="${OLHO ? 'Mostrar os valores' : 'Esconder os valores'}" title="${OLHO ? 'Mostrar os valores' : 'Esconder os valores'}">${svg(OLHO ? 'olhoNao' : 'olho')}</button><button class="prof" data-a="conta" aria-label="${TAPADO ? 'Conta e profissões' : esc(f.nome) + ': conta e profissões'}"><span>${esc(f.nome)}</span>${svg(f.cara ? 'pessoa' : 'seta')}</button></span></div>`;
  const tabs = `<nav class="tabs" aria-label="Menu"><p class="lat">Lectnex <b>Business</b></p>${f.menu.map(([nome, ic], i) => `<button data-a="tab" data-i="${i}"${i === ui.tab ? ' class="on" aria-current="page"' : ''}>${svg(ic)}<span>${esc(nome)}</span></button>`).join('')}</nav>`;
  let faixa, corpo, compacta = false, cena = false, painel = false;
  if (mod) { const r = (sobre || mod).tela(f); compacta = !!r.compacta; cena = !!r.cena; painel = !!r.painel; faixa = topo + r.faixa + (f.listra ? '<i class="listra"></i>' : ''); corpo = r.corpo;
    // "Para hoje": só na tela inicial da profissão, nunca por cima de um formulário
    if (!sobre && ui.tab === 0 && !ui.ocupado && MODS.parahoje && (!compacta || corpo.includes('class="tira"')) && !corpo.includes('data-f')) corpo = corpo.replace('<div class="lado">', '<div class="lado">' + MODS.parahoje.cartao(f)); }
  else if (ui.tab === 0) {
    const din = MODS.dinheiro, h = din ? din.hoje(f) : f.hoje;
    faixa = `${topo}<p class="rot">${esc(f.rot)}</p><p class="num${f.txt ? ' txt' : ''}">${esc(f.num)}</p><p class="sub">${esc(f.sub)}</p>${svg(f.menu[0][1], 'motivo')}${f.listra ? '<i class="listra"></i>' : ''}`;
    corpo = `<section class="cartao" aria-label="${esc(f.menu[0][0])}">${f.ferramenta}</section>
      <div class="acoes"><button class="pri" data-a="${din && f.din.pri ? 'dinHoje' : 'exemplo'}">${esc(f.acao)}</button><button class="hoje" data-a="${din ? 'dinHoje' : 'exemplo'}"><span>${esc(h[0])}</span><b>${esc(h[1])} ›</b></button></div>`;
  } else {
    const [nome, ic, desc, ent] = f.menu[ui.tab];
    faixa = `${topo}<p class="rot">${esc(f.menu[0][0])} ›</p><p class="num txt">${esc(nome)}</p>${svg(ic, 'motivo')}${f.listra ? '<i class="listra"></i>' : ''}`;
    corpo = `<section class="cartao breve"><p>${esc(desc)}</p><div class="quando">${svg('relogio', 'ic24')}<span>Chega na <b>Entrega ${ent}</b>: ${esc(ENT[ent])}.</span></div></section>
      <div class="acoes"><button class="pri" data-a="tab" data-i="0">Voltar para ${esc(f.menu[0][0])}</button></div>`;
  }
  return `<div class="app${TAPADO ? ' tapado' : ''}${f.tema.serifa ? ' serifa' : ''}${f.cara ? ' cara cara-' + f.cara + (cena ? ' cena' : '') + (painel ? ' painel' : '') : ''}"><main><header class="faixa${compacta ? ' compacta' : ''}">${faixa}</header><div class="corpo">${corpo}</div></main>${tabs}</div>`;
}
const SINC = {aparelho: 'Guardado neste aparelho. Entra na conta quando houver internet.', indo: 'Guardando na conta…', ok: 'Guardado neste aparelho e na conta.',
  semtabela: 'Guardado neste aparelho. O banco do Business ainda não foi ligado na conta (migração 0030).', erro: 'Guardado neste aparelho. Não consegui falar com a conta agora; tento de novo sozinho.', ver: 'Você está só olhando esta profissão. Nada foi gravado.'};
function vConta() {
  const at = ficha();
  const minhas = S.profs.map(id => F.find(f => f.id === id)).filter(Boolean).map(f => `<button class="op${f.id === S.ativa ? ' on' : ''}" data-a="ativa" data-id="${f.id}"><i style="background:${f.tema.btn}"></i>${esc(f.nome)}${f.id === S.ativa ? '<small>aberta agora</small>' : S.profs.length > 1 ? '' : ''}</button>`).join('');
  const apagar = ui.pedeApagar
    ? `<p class="estado">Isso apaga as suas profissões e tudo o que o Business guardou, neste aparelho e na conta. Não dá para desfazer.</p><button class="nav" style="background:#B3261E;color:#fff" data-a="apagarSim">Apagar tudo agora</button><button class="link" data-a="apagarNao">Não apagar</button>`
    : `<button class="link perigo" data-a="apagar">Apagar todos os meus dados</button>`;
  return `<div class="folha" data-a="fechaFolha"><div class="cx" role="dialog" aria-modal="true" aria-label="Conta e profissões">
    <h2>Suas profissões</h2><div class="ops">${minhas}</div>
    ${S.profs.length < MAX_PROFS ? '<button class="sec" data-a="outra">+ Outra profissão</button>' : ''}
    ${S.profs.length > 1 && at ? `<button class="link" data-a="tirar">Tirar ${esc(at.nome)} da minha conta</button>` : ''}
    <h3>Seus dados</h3><p class="estado" id="estado">${esc(SINC[VER ? 'ver' : ui.sinc])}</p>
    <button class="sec" data-a="baixar">Baixar todos os meus dados</button>${apagar}
    <h3>Lectnex</h3><a class="sec" style="display:grid;place-items:center;text-decoration:none" href="../">Voltar ao Lectnex PRO</a>
    <button class="link" data-a="fecha">Fechar</button></div></div>`;
}
function render() {
  const f = ficha(), escolher = !f || ui.escolher;
  if (ui.ocupado || escolher || ui.folha) document.querySelectorAll('.aviso.passa').forEach(x => x.remove());   // abriu um formulário: o desfazer da tela anterior sai
  tema(escolher ? null : f);
  document.title = 'Lectnex Business' + (!escolher && !TAPADO ? ' · ' + f.nome : '');
  // "R$ 495" nunca quebra no meio
  view.innerHTML = (escolher ? vEscolher() : vInicio(f) + (ui.folha ? vConta() : '')).replace(/R\$ /g, () => 'R$\u00A0');
  if (OLHO && !escolher) tapaValores();
  equilibra();
}
// computador: dos dois blocos da tela inicial, põe embaixo da figura o que deixa as colunas mais parecidas em altura
function equilibra() {
  const m = $('.cena main'), c = m && m.querySelector('.corpo>.cr-dir:not(.dois)'), d = m && m.querySelector('.corpo>.dois'), b = m && m.querySelector('.corpo>.pri'); if (!c || !d || !b || innerWidth < 900) return;
  if (m.querySelector('.faixa .nv-resp')) return m.classList.remove('troca');   // com a resposta do cliente no topo, os preços ficam sempre ao lado
  m.classList.remove('troca'); const e = m.querySelector('.faixa').offsetHeight + b.offsetHeight + 36, a = c.offsetHeight, z = d.offsetHeight;
  if (Math.abs(e + z - a) < Math.abs(e + a - z)) m.classList.add('troca');
}
addEventListener('resize', () => equilibra());
// olho fechado: todo "R$ 123" escrito na tela fica borrado (quem atende com o celular à vista do cliente). O texto continua lá: copiar e mandar não mudam.
function tapaValores() {
  const w = document.createTreeWalker(view, NodeFilter.SHOW_TEXT), nos = []; while (w.nextNode()) if (/R\$[\u00A0 ]?\d/.test(w.currentNode.nodeValue)) nos.push(w.currentNode);
  nos.forEach(n => { const p = n.parentNode; if (!p || p.closest('.rs')) return; const fr = document.createDocumentFragment();
    n.nodeValue.split(/(R\$[\u00A0 ]?[\d.]+(?:,\d+)?)/).forEach((t, i) => { if (!t) return; if (i % 2) { const s = document.createElement('span'); s.className = 'rs'; s.textContent = t; fr.appendChild(s); } else fr.appendChild(document.createTextNode(t)); });
    p.replaceChild(fr, n); });
}
let tAviso = 0;
function aviso(txt, botao, acao, tempo) {   // com botão, fica até a pessoa tocar, ou pelo tempo dado
  document.querySelectorAll('.aviso').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'aviso' + (botao && tempo ? ' passa' : ''); d.setAttribute('role', 'status');
  d.innerHTML = `<span>${esc(txt)}</span>${botao ? `<button data-a="${acao}">${esc(botao)}</button>` : ''}`; document.body.appendChild(d);
  clearTimeout(tAviso); if (!botao || tempo) tAviso = setTimeout(() => d.remove(), tempo || 3200);
}

/* ---------- ações ---------- */
const A = {
  tab: el => { ui.tab = +el.dataset.i || 0; ui.ocupado = false; Object.values(MODS).forEach(m => m.entrar && m.entrar()); render(); const m = $('main'); if (m) m.scrollTop = 0; },
  conta: () => { document.querySelectorAll('.aviso').forEach(x => x.remove()); ui.folha = true; ui.pedeApagar = false; render(); },
  olho: () => { OLHO = !OLHO; try { OLHO ? localStorage.setItem('lectnexbusiness.olho', '1') : localStorage.removeItem('lectnexbusiness.olho'); } catch (e) {} const m = document.querySelector('main'), y = m ? m.scrollTop : 0; render(); const n = document.querySelector('main'); if (n) n.scrollTop = y;
    const b = document.querySelector('.olho'); if (b) b.focus(); aviso(OLHO ? 'Valores escondidos neste aparelho' : 'Valores à mostra'); },
  fecha: () => { ui.folha = false; render(); },
  fechaFolha: (el, ev) => { if (ev.target === el) A.fecha(); },
  outra: () => { ui.folha = false; ui.escolher = true; ui.busca = ''; render(); },
  voltar: () => { ui.escolher = false; render(); },
  escolhe: el => {
    const id = el.dataset.id; if (!F.some(f => f.id === id)) return;
    if (VER) { location.search = '?p=' + id; return; }
    if (!S.profs.includes(id)) { if (S.profs.length >= MAX_PROFS) return aviso('Você já tem ' + MAX_PROFS + ' profissões. Tire uma para pôr outra.'); S.profs.push(id); }
    S.ativa = id; ui.escolher = false; ui.tab = 0; ui.busca = ''; save(); render();
  },
  ativa: el => { if (VER) return; S.ativa = el.dataset.id; ui.folha = false; ui.tab = 0; ui.ocupado = false; save(); render(); },
  tirar: () => { if (VER || S.profs.length < 2) return; S.profs = S.profs.filter(id => id !== S.ativa); S.ativa = S.profs[0]; ui.tab = 0; save(); render(); },
  exemplo: () => aviso('Isto ainda é um exemplo. A ferramenta de verdade chega na sua entrega.'),
  baixar: () => {
    const o = {app: 'Lectnex Business', baixado_em: new Date().toISOString(), profissoes: S.profs, profissao_aberta: S.ativa, guardar_e_meta_em_centavos_por_mes: S.din, meu_pix: S.pix, horario_de_trabalho: S.ag,
      registros: Object.values(I.itens).filter(x => !x.apagado && x.dados).map(x => Object.assign({tipo: x.tipo}, x.dados, {upd: undefined, gravado_em: new Date(x.dados.upd || 0).toISOString()})),
      observacao: 'Valores em centavos. Cada dia fechado traz: profissão, dia, quantidade (qtd), quanto entrou (ent), quanto gastou (gas) e quanto foi guardado (gua). Os outros registros: marc = o que está marcado na agenda; fila = fila do dia; cli = clientes; srv = serviços e preços; cob = cobranças (quem deve e quem pagou); comb = combinados e orçamentos, com o aceite do cliente; quer = lista de espera (quem pediu um horário que não tinha: nome, WhatsApp e o que quer); falta = quem quer uma peça que faltou (nome, WhatsApp, peça e tamanho); fer = os números de cada ferramenta (o mínimo por km, os preços do frete, os aplicativos); jor = cada dia ou turno de quem roda, com início, fim, km, pausas e o que entrou por aplicativo; obra = obras com as etapas e o valor de cada uma; planta = pontos contados por cômodo; ped = pedidos de marmita, encomendas e vendas de lanches (nome, WhatsApp, o que é, dia, valor e sinal); peca e sac = peças e sacolas para provar; man = gastos com o carro ou a moto; doc = lembretes do que vence (só o nome e a data); esp = esperas do frete, com a hora de chegada e de saída; corte = o último corte de cada cliente da barbearia; valeu = o tempo e a conta de cada obra ou encomenda; vlp = quanto quer ganhar por hora; rit = o ritmo combinado, quem pediu para não ser chamado e os dias em que você chamou; parede = cômodos fechados e testes de circuito de cada planta; loja e lent = lojas atendidas direto e as entregas de cada dia; mat = material de cada obra e quem pagou; pac = pacotes de aulas vendidos; res = resumos de aula; cor = fórmula de cor de cada cliente; trab = carros, aparelhos, roupas, chamados e pinturas em andamento; rec = cada recebimento na entrega; mapa = medidas de sobrancelha e cílios; med = medidas de roupa; comp = lista de peças para comprar; apar = aparelhos de ar-condicionado e as limpezas; plt = plantões, com a passagem de turno (só rotina); pdc = pedidos da revista; est = estoque; carga = exercícios e pesos de cada aluno; rcb = recibos feitos. As fotos ficam só no aparelho e não entram neste arquivo.'};
    const u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], {type: 'application/json'})), a = document.createElement('a');
    a.href = u; a.download = 'lectnex-business-meus-dados.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); aviso('Arquivo baixado');
  },
  apagar: () => { ui.pedeApagar = true; render(); },
  apagarNao: () => { ui.pedeApagar = false; render(); },
  apagarSim: async () => {
    if (VER) return;
    if (!navigator.onLine || !sb) return aviso('Para apagar também da conta, é preciso estar com internet.');
    let error = null; try { error = (await T(sb.rpc('lx_business_apagar_tudo'), 12000)).error; } catch (e) { error = e; }
    if (error && !semFuncao(error)) return aviso('Não consegui apagar da conta. Tente de novo em um minuto.');
    S = {v: 2, upd: 0, profs: [], ativa: null, din: {}, pix: null, ag: {}, assina: '', mei: ''}; I = {puxado: 0, itens: {}}; OLHO = false; try { localStorage.removeItem(KEY); localStorage.removeItem(KI); localStorage.removeItem('lectnexbusiness.olho'); } catch (e) {}
    Object.values(MODS).forEach(m => m.apagarTudo && m.apagarTudo());   // o que fica só no aparelho (fotos das obras) vai junto
    ui.folha = false; ui.pedeApagar = false; ui.tab = 0; ui.ocupado = false; ui.sinc = 'aparelho'; render(); aviso('Tudo apagado');
  },
  atualizar: () => { navigator.serviceWorker.getRegistration().then(r => { if (r && r.waiting) r.waiting.postMessage('ATUALIZAR'); else location.reload(); }); },
  retry: () => location.reload()
};
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return; const fn = A[el.dataset.a]; if (fn) fn(el, ev); });
document.addEventListener('input', ev => { if (ev.target.id !== 'busca') return; ui.busca = ev.target.value; const fora = document.createElement('div'); fora.innerHTML = vEscolher(); $('#res').innerHTML = fora.querySelector('#res').innerHTML; });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && ui.folha) A.fecha(); });

/* ---------- conta: preferências guardadas também no banco (a gravação mais nova vence) ---------- */
const semFuncao = e => !!e && (e.code === 'PGRST202' || e.code === 'PGRST205' || e.code === '42P01' || e.code === '42883' || /business_dados|lx_business|schema cache/i.test(e.message || ''));
function setSinc(s) { ui.sinc = s; const e = $('#estado'); if (e && !VER) e.textContent = SINC[s]; }
let tSinc = 0, sincando = false;
function agendaSinc() { clearTimeout(tSinc); tSinc = setTimeout(sinc, 2500); }
async function sinc() {
  if (VER || !sb || !uid || !liberado || sincando) return;
  if (!navigator.onLine) return setSinc('aparelho');
  sincando = true; setSinc('indo');
  try {
    const {data, error} = await T(sb.from('business_dados').select('dados').eq('user_id', uid).maybeSingle(), 12000);
    if (error) { setSinc(semFuncao(error) ? 'semtabela' : 'erro'); return; }
    const rem = data && data.dados && data.dados.v === 2 ? data.dados : null;
    let mudou = false;
    if (rem && (+rem.upd || 0) > S.upd) { const ativa = S.ativa; aplicar(rem); if (S.profs.includes(ativa)) S.ativa = ativa; else ui.tab = 0; lsSet(KEY, JSON.stringify(S)); mudou = true; }   // a profissão aberta neste aparelho continua aberta
    else if (S.profs.length && (!rem || S.upd > (+rem.upd || 0))) {
      const r = await T(sb.from('business_dados').upsert({user_id: uid, dados: S}, {onConflict: 'user_id'}), 12000);
      if (r.error) { setSinc(semFuncao(r.error) ? 'semtabela' : 'erro'); return; }
    }
    const ri = await sincItens();
    if (ri === 'erro' || ri === 'semtabela') { setSinc(ri); return; }
    if ((mudou || ri === 'mudou') && !ui.ocupado) render();       // no meio de um formulário, a tela não é trocada
    setSinc('ok');
  } catch (e) { setSinc('erro'); clearTimeout(tSinc); tSinc = setTimeout(sinc, 60000); } finally { sincando = false; }
}
// registros: primeiro busca o que mudou na conta desde a última vez (com 2 min de folga), depois manda o que mudou aqui (200 por vez).
// Em cada registro vence a gravação mais nova; apagar é uma gravação (a marca de apagado viaja para os outros aparelhos).
async function sincItens() {
  const falha = e => semFuncao(e) || /business_itens/.test(e.message || '') ? 'semtabela' : 'erro';
  let mudou = false, maior = I.puxado;
  for (let de = 0; ; de += 500) {
    const r = await T(sb.from('business_itens').select('id,tipo,dados,apagado,atualizado_em').eq('user_id', uid).gte('atualizado_em', new Date(Math.max(0, I.puxado - 120000)).toISOString()).order('atualizado_em').range(de, de + 499), 15000);
    if (r.error) return falha(r.error);
    for (const x of r.data || []) {
      const a = I.itens[x.id], ru = +(x.dados && x.dados.upd) || 0, t = Date.parse(x.atualizado_em) || 0; if (t > maior) maior = t;
      if (typeof x.id !== 'string' || (a && (+(a.dados && a.dados.upd) || 0) >= ru)) continue;
      I.itens[x.id] = {id: x.id, tipo: String(x.tipo), dados: x.dados || {upd: ru}, apagado: !!x.apagado, sujo: 0}; mudou = true;
    }
    if (!r.data || r.data.length < 500 || de > 20000) break;
  }
  I.puxado = maior; gravaItens();
  const sujos = Object.values(I.itens).filter(x => x.sujo);
  for (let i = 0; i < sujos.length; i += 200) {
    const lote = sujos.slice(i, i + 200), r = await T(sb.from('business_itens').upsert(lote.map(x => ({user_id: uid, id: x.id, tipo: x.tipo, dados: x.dados, apagado: !!x.apagado})), {onConflict: 'user_id,id'}), 15000);
    if (r.error) return falha(r.error);
    lote.forEach(x => { const a = I.itens[x.id]; if (a && a.dados.upd === x.dados.upd) a.sujo = 0; });
  }
  if (sujos.length) gravaItens();
  return mudou ? 'mudou' : 'ok';
}
addEventListener('online', () => liberado ? sinc() : emSegundoPlano());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') liberado ? agendaSinc() : emSegundoPlano(); });

/* ---------- acesso: o login privado do PRO e, além dele, a liberação do Business ---------- */
function porta(tipo) {
  const M = {
    login: ['Entre no Lectnex PRO', 'O Lectnex Business usa o mesmo login privado do PRO. Entre lá e volte para cá.'],
    mfa: ['Confirme o código de 6 dígitos', 'Abra o Lectnex PRO e confirme o código do autenticador. Depois volte para cá.'],
    negado: ['Acesso negado', 'Esta conta não está autorizada. A tentativa foi registrada.'],
    fechado: ['O Business ainda não abriu para esta conta', 'Por enquanto o Lectnex Business está em construção e aberto só para o dono do PRO.'],
    pendente: ['Falta ligar o banco do Business', 'A migração 0030 ainda não foi aplicada no Supabase. Depois dela, esta tela abre sozinha.'],
    offline: ['Sem internet', 'Na primeira vez neste aparelho, o Business precisa de internet para confirmar o acesso. Depois ele abre sem internet.'],
    erro: ['Não consegui confirmar o acesso', 'Confira a internet e tente de novo em um minuto.']
  }[tipo];
  tema(null);
  view.innerHTML = `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><h1>${M[0]}</h1><p class="meta">${M[1]}</p>
    <a class="nav" href="../">Abrir o Lectnex PRO</a>${tipo === 'erro' || tipo === 'offline' || tipo === 'pendente' ? '<button class="link" data-a="retry">Tentar de novo</button>' : ''}</div></div>`;
  return false;
}
const T = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
async function confere() {
  const {data: {session}} = await T(sb.auth.getSession(), 9000);
  if (!session) return 'login';
  uid = session.user.id;
  const aal = await T(sb.auth.mfa.getAuthenticatorAssuranceLevel(), 9000);
  if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') return 'mfa';
  const pro = await T(sb.rpc('lx_registrar_acesso', {p_evento: 'business', p_navegador: navigator.userAgent.slice(0, 300)}), 9000);
  if (pro.error) return 'erro';
  if (pro.data !== true) return 'negado';
  const biz = await T(sb.rpc('lx_business'), 9000);
  if (biz.error) return semFuncao(biz.error) ? 'pendente' : 'erro';
  return biz.data === true ? 'ok' : 'fechado';
}
let liberado = false, aberto = false, conferindo = false;   // liberado: o banco confirmou nesta sessão · aberto: o app está na tela
const roda = async () => { if (!sb) return 'erro'; try { return await confere(); } catch (e) { return 'erro'; } };
// app aberto pelo passe de 30 dias (ou sem internet): confere de novo assim que der, e só então fala com a conta
async function emSegundoPlano() {
  if (!aberto || liberado || conferindo || !navigator.onLine) return;
  conferindo = true; const r = await roda(); conferindo = false;
  if (r === 'ok') { liberado = true; lsSet(OKK, String(Date.now())); sinc(); } else if (r !== 'erro') { aberto = false; try { localStorage.removeItem(OKK); } catch (e) {} porta(r); }
}
async function acesso() {
  const recente = Date.now() - (+(lsGet(OKK) || 0)) < 30 * 864e5 && !!lsGet('lx-pro-auth');
  const cfg = window.LX_PRO_CONFIG || {};
  try { if (cfg.supabaseUrl && window.supabase && window.supabase.createClient) sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'lx-pro-auth'}}); } catch (e) {}
  if (recente) { aberto = true; emSegundoPlano(); return true; }   // já confirmado neste aparelho nos últimos 30 dias: abre na hora, mesmo sem internet
  if (!navigator.onLine) return porta('offline');
  view.innerHTML = '<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><p class="meta">Confirmando o acesso…</p></div></div>';
  const r = await roda();
  if (r === 'ok') { liberado = aberto = true; lsSet(OKK, String(Date.now())); sinc(); return true; }
  return porta(r);
}

/* ---------- sem internet: o aparelho guarda os arquivos do app (não os dados da conta) ---------- */
if ('serviceWorker' in navigator && window.isSecureContext) addEventListener('load', () => {
  const tinha = !!navigator.serviceWorker.controller; let recarregou = false;
  navigator.serviceWorker.register('sw.js', {scope: './'}).then(reg => {
    const nova = () => aviso('Tem versão nova do Business.', 'Atualizar', 'atualizar');
    // só é "versão nova" se esta página já abriu com uma versão guardada; na primeira instalação o Safari avisa tarde e parecia atualização
    if (reg.waiting && tinha) nova();
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && tinha) nova(); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recarregou || !tinha) return; recarregou = true; location.reload(); });
});

/* ---------- módulos: cada parte do menu que já funciona ---------- */
const MODS = {};
// a tira "hoje" (fechar o dia) que acompanha a tela inicial de cada profissão
const tira = f => { const h = MODS.dinheiro.hoje(f); return `<div class="tira"><button class="hoje" data-a="dinHoje"><span>${esc(h[0])}</span><b>${esc(h[1])} ›</b></button>${MODS.fala && !VER ? `<button class="mic" data-a="falaAbrir" aria-label="Falar ou escrever o que você fez" title="Falar ou escrever o que você fez">${svg('mic')}</button>` : ''}</div>`; };
const L = {F, esc, svg, itens, ui, render, save, aviso, A, VER, $, sinc, get S() { return S; }, ficha, mods: MODS, tira, banco: () => !VER && sb && uid && liberado ? {sb, uid} : null};
(window.LX_MODULOS || []).forEach(m => [].concat(m(L)).forEach(r => { MODS[r.nome] = r; }));

(async function start() {
  load();
  if (!(await acesso())) return;
  render();
})();
})();

/* Lectnex Business · marmita (Entrega 5, segunda parte): os pedidos de amanhã viram a lista de compras.
   O Cardápio diz o preço de cada prato e o que vai em cada marmita (gramas ou unidades, com o preço do quilo ou da unidade).
   Cada pedido anotado soma na lista de compras, com o peso e o custo; o que a pessoa marca como "tenho" sai da conta.
   "Na conta da semana" vira uma cobrança só por cliente, que cresce a cada pedido.
   Registros: 'fer' (fer-marmita): {pratos: [{id, nome, valor, ing: [[nome, quantidade, 'g' | 'un', preço]]}], base: [o que vai em toda marmita], fecha: 'HH:MM', tem: {dia, nomes}}
              'ped' {dia da entrega, nome, tel, itens: [[id do prato, quantas]], total, entrega: 'e' eu entrego | 'b' vem buscar, pago: 'p' pagou | 'c' na conta, cob}
   QUANTAS COZINHAR: as pedidas + a média das vendidas na hora no mesmo dia da semana. No fim do dia, quantas sobraram.
              em fer-marmita: dias: {dia: {ex: quantas fez além das pedidas, sobra: quantas sobraram}} (só os últimos 70 dias) */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaCurto, SEM} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo, zap, apagarBloco} = R.u;
const CORES = ['#B3261E', '#E08A2B', '#3F7D20', '#1668C4', '#7B4FB5', '#0E8C8C', '#8A6D3B', '#C2185B'], SEMANA = ['todo domingo', 'toda segunda', 'toda terça', 'toda quarta', 'toda quinta', 'toda sexta', 'todo sábado'];
const st = () => ui.mar || (ui.mar = {tela: '', quando: 1, id: null, form: null, apagar: false, fim: null});
const sc = () => ui.car || (ui.car = {tela: '', id: null, form: null, apagar: false});
ESTADOS.mar = () => ui.mar; ESTADOS.car = () => ui.car;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const cfg = f => { const c = itens.pega('fer-' + f.id) || {}, r = {pratos: Array.isArray(c.pratos) ? c.pratos.filter(p => p && p.id && p.nome) : [], base: Array.isArray(c.base) ? c.base : [], fecha: /^\d\d:\d\d$/.test(c.fecha || '') ? c.fecha : '20:00', tem: c.tem && Array.isArray(c.tem.nomes) ? c.tem : {dia: '', nomes: []}, dias: c.dias && typeof c.dias === 'object' && !Array.isArray(c.dias) ? c.dias : {}}; if (Array.isArray(c.subiu) && c.subiu.length) r.subiu = c.subiu; ['frit', 'prod', 'est'].forEach(k => { if (c[k] && typeof c[k] === 'object' && !Array.isArray(c[k])) r[k] = c[k]; }); return r; };   // subiu: avisos de ingrediente que subiu; frit e prod: como frita e a produção do dia; est: o estoque contado dos lanches (cozinha.js)
const grava = (f, muda) => itens.poe('fer-' + f.id, 'fer', Object.assign({id: 'fer-' + f.id, prof: f.id}, cfg(f), muda));
const alvo = () => mais(hoje(), st().quando);
const peds = (f, dia) => doProf('ped', f).filter(p => p.dia === dia && Array.isArray(p.itens)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const quantas = p => p.itens.reduce((s, i) => s + (i[1] || 0), 0);
const nMar = n => n + (n === 1 ? ' marmita' : ' marmitas');
const valorDe = (c, its) => its.reduce((s, i) => { const p = c.pratos.find(x => x.id === i[0]); return s + (p ? p.valor * i[1] : 0); }, 0);
const itensTxt = (c, its) => its.filter(i => i[1] > 0).map(i => { const p = c.pratos.find(x => x.id === i[0]); return i[1] + ' ' + (p ? p.nome.toLowerCase() : 'prato apagado'); }).join(', ');
const lerQ = t => { const s = String(t == null ? '' : t).trim().replace(',', '.'); return s === '' ? 0 : /^\d+(\.\d+)?$/.test(s) ? +s : null; };
const qTxt = (q, un) => un === 'g' ? (q >= 1000 ? (q / 1000).toLocaleString('pt-BR', {maximumFractionDigits: 1}) + ' kg' : Math.round(q) + ' g') : Math.ceil(q) + ' un';
const custoIng = i => i[2] === 'g' ? i[1] / 1000 * i[3] : i[1] * i[3];          // centavos por marmita
const custoPrato = (c, p) => p.ing.concat(c.base).reduce((s, i) => s + custoIng(i), 0) + (p.emb || 0) + (p.gas || 0);   // emb e gas: só onde a profissão pergunta (confeitaria)
// as palavras do cardápio: a marmita é o padrão; as outras cozinhas trazem as suas na ficha (f.coz)
const PAD = {um: 'prato', uns: 'pratos', este: 'este prato', novo: 'Prato novo', corrigir: 'Corrigir o prato', qual: 'Qual é o prato?', secNome: 'O prato', rotNome: 'Prato', exNome: 'Frango grelhado', rotPreco: 'Preço da marmita', exPreco: '18',
  cada: 'O que vai em cada marmita', exIng: ['Frango, peito', 'Legumes', 'Tempero'], exIng2: 'Molho', notaIng: 'Em gramas, diga o preço do quilo. Toque em “g” para trocar por unidades (embalagem, ovo, pão).', guardar: 'Guardar o prato', guardado: 'Prato guardado', apagado: 'Prato apagado',
  nomeFalta: 'Diga o nome do prato.', precoFalta: 'Diga o preço da marmita.', quantoFalta: 'Diga quanto vai em cada marmita.', cheio: 'Cabem até 12 pratos no cardápio.', max: 8, maxP: 12,
  cRot: 'Seus pedidos', cSub: 'Diga os pratos e o preço. Os pedidos e a lista de compras saem daí.', cTit: 'Os pratos que você vende', cEx: ['Frango grelhado', 'Carne de panela', 'Vegetariana'],
  cNota: 'Um prato já basta para começar. Depois, no Cardápio, diga o que vai em cada um e a lista de compras sai com peso e custo.', cBtn: 'Guardar e anotar pedidos', cPreco: 'Diga o preço do prato, só com números e vírgula.', cUm: 'Diga pelo menos um prato e o preço.', cOk: 'Cardápio guardado. Agora é só anotar os pedidos.'};
const V = f => Object.assign({}, PAD, f && f.coz);
const abaCar = f => f.menu.find(m => m[4] === 'cardapio' || m[4] === 'receitas') || (f.coz && f.coz.listaVolta ? [f.coz.listaVolta] : f.menu[2]);
const reais = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
// a lista de compras: soma o que cada marmita pedida leva
function compras(f, dia) {
  const c = cfg(f), m = new Map(), soma = (i, n) => { const k = i[0].toLowerCase() + '|' + i[2], a = m.get(k) || {nome: i[0], un: i[2], q: 0, custo: 0}; a.q += i[1] * n; a.custo += custoIng(i) * n; m.set(k, a); };
  peds(f, dia).forEach(p => p.itens.forEach(i => { const pr = c.pratos.find(x => x.id === i[0]); if (!pr || !i[1]) return; pr.ing.forEach(g => soma(g, i[1])); c.base.forEach(g => soma(g, i[1])); }));
  extras(f, c, dia).forEach(x => { x[0].ing.forEach(g => soma(g, x[1])); c.base.forEach(g => soma(g, x[1])); });
  const tem = c.tem.dia === dia ? c.tem.nomes : [];
  return [...m.values()].map(x => Object.assign(x, {tem: tem.includes(x.nome.toLowerCase())})).sort((a, b) => b.custo - a.custo);
}
const semReceita = c => !c.base.length && c.pratos.every(p => !p.ing.length);
// a conta da semana: uma cobrança só por cliente, que cresce a cada pedido
const contaDe = (f, nome) => doProf('cob', f).find(x => x.conta && !x.pago && x.nome.toLowerCase() === nome.toLowerCase());
function naConta(f, nome, tel, dif) {
  if (!dif) return ''; const a = contaDe(f, nome);
  if (a) { const v = a.valor + dif; if (v > 0) itens.poe(a.id, 'cob', Object.assign({}, a, {valor: v})); else itens.tira(a.id); return v > 0 ? a.id : ''; }
  if (dif < 0) return ''; const id = novoId('cob', f); itens.poe(id, 'cob', {id, prof: f.id, nome, tel: tel || '', valor: dif, motivo: 'Marmitas na conta', dia: hoje(), pago: false, pagoDia: '', conta: 1}); return id;
}
const ultimo = (f, nome) => doProf('ped', f).filter(p => p.nome.toLowerCase() === nome.toLowerCase() && Array.isArray(p.itens)).sort((a, b) => a.dia < b.dia ? 1 : -1)[0] || null;
const fixos = (f, dia) => { const ja = new Set(peds(f, dia).map(p => p.nome.toLowerCase())); return peds(f, mais(dia, -7)).filter(p => !ja.has(p.nome.toLowerCase())); };
const quandoSeg = a => `<div class="seg n2" role="group" aria-label="Dia da entrega">${[[1, 'Amanhã, ' + diaCurto(mais(hoje(), 1))], [0, 'Hoje']].map(x => `<button data-a="${a}" data-q="${x[0]}"${st().quando === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>`;

/* ---------- quantas cozinhar ----------
   Cozinhar = as pedidas + as que vão ser vendidas na hora. De cada dia fica só {ex: quantas fez além das pedidas, sobra: quantas sobraram}.
   Vendidas na hora = ex - sobra. A sugestão é a média das 4 últimas vezes no mesmo dia da semana (sem nenhuma, a dos outros dias). */
const DS = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];
const int = v => Number.isInteger(v) && v >= 0;
const nPed = (f, dia) => peds(f, dia).reduce((t, p) => t + quantas(p), 0);
const info = (c, dia) => { const d = c.dias[dia]; return d && typeof d === 'object' ? d : {}; };
const naHora = (c, dia) => { const d = info(c, dia); return int(d.ex) && int(d.sobra) ? Math.max(0, d.ex - d.sobra) : null; };
function media(c, dia) {
  const med = l => Math.round(l.reduce((t, x) => t + x, 0) / l.length), mesmo = [];
  for (let k = 1; k <= 8 && mesmo.length < 4; k++) { const a = naHora(c, mais(dia, -7 * k)); if (a !== null) mesmo.push(a); }
  if (mesmo.length) return {n: med(mesmo), de: mesmo.length, t: 's'};
  const todos = Object.keys(c.dias).filter(d => d < dia).sort().reverse().map(d => naHora(c, d)).filter(a => a !== null).slice(0, 8);
  return todos.length ? {n: med(todos), de: todos.length, t: 't'} : {n: 0, de: 0, t: ''};
}
function cozinhar(f, dia) { const c = cfg(f), ped = nPed(f, dia), m = media(c, dia), d = info(c, dia), dito = int(d.ex), ex = dito ? d.ex : m.n; return {ped, m, ex, tot: ped + ex, dito, mudou: dito && d.ex !== m.n, sobra: int(d.sobra) ? d.sobra : null}; }
function poeDia(f, dia, muda, tira) { const c = cfg(f), lim = mais(hoje(), -70), dias = {}; Object.keys(c.dias).forEach(k => { if (k >= lim) dias[k] = c.dias[k]; }); const d = Object.assign({}, info(c, dia), muda); if (tira) delete d[tira]; dias[dia] = d; grava(f, {dias}); }
// as que vão ser vendidas na hora, repartidas pelos pratos como os pedidos do dia (sem pedido, em partes iguais)
function extras(f, c, dia) {
  const ex = cozinhar(f, dia).ex; if (!ex || !c.pratos.length) return [];
  const por = c.pratos.map(p => peds(f, dia).reduce((t, x) => t + x.itens.filter(i => i[0] === p.id).reduce((a, i) => a + i[1], 0), 0)), tot = por.reduce((t, x) => t + x, 0), parte = por.map(q => tot ? q / tot * ex : ex / c.pratos.length), n = parte.map(Math.floor);
  let falta = ex - n.reduce((t, x) => t + x, 0); parte.map((b, i) => [b - n[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).forEach(x => { if (falta > 0) { n[x[1]]++; falta--; } });
  return c.pratos.map((p, i) => [p, n[i]]).filter(x => x[1]);
}
function mediaTxt(k, dia) { const w = deISO(dia).getDay(), masc = w === 0 || w === 6, um = DS[w].slice(0, -1), m = k.m;
  return m.t === 's' ? m.de === 1 ? `${masc ? 'No último' : 'Na última'} ${um} você vendeu ${m.n} na hora.` : `${masc ? 'Nos últimos' : 'Nas últimas'} ${m.de} ${DS[w]} você vendeu ${m.n} na hora, em média.`
    : m.t === 't' ? `Ainda não tenho ${masc ? 'um' : 'uma'} ${um} anotad${masc ? 'o' : 'a'}: usei a média dos outros dias, ${m.n} na hora.`
    : 'Ainda não sei quantas você vende na hora. No fim de cada dia, diga quantas cozinhou e quantas sobraram: eu aprendo e passo a sugerir.'; }
function cozinharCartao(f, dia) {
  const k = cozinhar(f, dia);
  return `<section class="cartao" aria-label="Quantas cozinhar"><h2>Quantas cozinhar amanhã</h2><div class="lin tot"><span>Cozinhar</span><span class="v">${nMar(k.tot)}</span></div>
    <div class="passo sep2"><span><b>Para vender na hora</b><small class="peq">${k.ped} ${k.ped === 1 ? 'pedida' : 'pedidas'} + ${k.ex} na hora</small></span><span class="pm curto"><button data-a="marEx" data-d="-1" aria-label="Menos uma para vender na hora">−</button><b>${k.ex}</b><button data-a="marEx" data-d="1" aria-label="Mais uma para vender na hora">+</button></span></div>
    <p class="peq nota">${esc(mediaTxt(k, dia))}${k.mudou && k.m.t ? ' Você mudou para ' + k.ex + '.' : ''}${k.ex ? ' A lista de compras já conta com elas.' : ''}</p>
    ${k.mudou && k.m.t ? `<button class="link" data-a="marExMedia">Voltar para a média: ${k.m.n}</button>` : ''}</section>`;
}
function fimCartao(f, dia) {
  const s = st(), c = cfg(f), k = cozinhar(f, dia), fim = s.fim || {}, vFiz = fim.fiz != null ? fim.fiz : k.ped || k.dito || k.m.n ? String(k.tot) : '', vSob = fim.sobra != null ? fim.sobra : k.sobra !== null ? String(k.sobra) : '';
  const cs = c.pratos.filter(p => p.ing.length || c.base.length).map(p => custoPrato(c, p)), cm = cs.length ? cs.reduce((t, x) => t + x, 0) / cs.length : 0, w = deISO(dia).getDay(), masc = w === 0 || w === 6, v = k.sobra === null ? 0 : k.ex - k.sobra;
  return `<section class="cartao" aria-label="Como foi hoje"><h2>Como foi hoje</h2><div class="dois meio"><label>Cozinhei<input id="mar-fiz" inputmode="numeric" autocomplete="off" enterkeyhint="next" maxlength="3" value="${esc(vFiz)}" placeholder="0"></label><label>Sobraram<input id="mar-sobra" inputmode="numeric" autocomplete="off" enterkeyhint="done" maxlength="3" value="${esc(vSob)}" placeholder="0"></label></div>
    ${k.sobra !== null ? `<p class="estado" id="mar-foi">${v > 0 ? 'Vendeu ' + v + ' na hora' : 'Não vendeu na hora'}${k.sobra ? ' e ' + (k.sobra === 1 ? 'sobrou 1' : 'sobraram ' + k.sobra) + (cm ? ': cerca de ' + reais(k.sobra * cm) + ' de custo parado' : '') : ' e não sobrou nenhuma'}. Já entra na conta d${masc ? 'o próximo' : 'a próxima'} ${DS[w].slice(0, -1)}.</p>`
      : `<p class="peq nota">${k.ped ? k.ped + (k.ped === 1 ? ' pedida' : ' pedidas') + ' para hoje. ' : ''}No fim do dia, diga quantas cozinhou e quantas sobraram: eu aprendo quantas você vende na hora.</p>`}
    <button class="sec larga" data-a="marFimSalvar">${k.sobra !== null ? 'Corrigir o dia' : 'Guardar o dia'}</button></section>`;
}

/* ---------- pedidos ---------- */
function comeco(f) {
  const s = st(); if (!s.form || s.tela !== 'comeco') { s.tela = 'comeco'; s.form = {n0: '', v0: '', n1: '', v1: '', n2: '', v2: ''}; ui.ocupado = true; }
  const fo = s.form;
  return {faixa: `<p class="rot">${esc(V(f).cRot)}</p><p class="num txt">Dois minutos</p><p class="sub">${esc(V(f).cSub)}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(V(f).cTit)}"><h2>${esc(V(f).cTit)}</h2>${[0, 1, 2].map(i => `<div class="dois"><label>${esc(V(f).rotNome)} ${i + 1}<input id="mar-n${i}" data-f="n${i}" autocomplete="off" enterkeyhint="next" value="${esc(fo['n' + i])}" placeholder="${esc(V(f).cEx[i])}"></label><label>Preço<input id="mar-v${i}" data-f="v${i}" inputmode="decimal" autocomplete="off" enterkeyhint="${i === 2 ? 'done' : 'next'}" value="${esc(fo['v' + i])}" placeholder="${esc(V(f).exPreco)}"></label></div>`).join('')}
      <p class="peq nota">${esc(V(f).cNota)}</p></section></div>
      <div class="acoes"><button class="pri" data-a="marComecoSalvar">${esc(V(f).cBtn)}</button>${L.tira(f)}</div>`};
}
function inicio(f) {
  const c = cfg(f); if (!c.pratos.length) return comeco(f);
  const s = st(), dia = alvo(), ps = peds(f, dia), n = ps.reduce((t, p) => t + quantas(p), 0), tot = ps.reduce((t, p) => t + (p.total || 0), 0), por = c.pratos.map(p => [p, ps.reduce((t, x) => t + x.itens.filter(i => i[0] === p.id).reduce((a, i) => a + i[1], 0), 0)]).filter(x => x[1]);
  const cs = compras(f, dia), fx = fixos(f, dia), sem = SEMANA[deISO(dia).getDay()];
  const r = {faixa: `<p class="rot">Pedidos de ${s.quando ? 'amanhã' : 'hoje'}</p><p class="num">${n}</p><p class="sub">${n === 1 ? 'marmita' : 'marmitas'}${s.quando ? ' · fecha às ' + c.fecha : n ? ' · ' + fmt(tot) : ''}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pedidos">${quandoSeg('marQuando')}
        ${n ? `<div class="barra alta sep2">${por.map((x, i) => `<i style="width:${(x[1] / n * 100).toFixed(1)}%;background:${CORES[c.pratos.indexOf(x[0]) % 8]}"></i>`).join('')}</div><div class="leg um">${por.map(x => `<span><i style="background:${CORES[c.pratos.indexOf(x[0]) % 8]}"></i>${esc(x[0].nome)}<b>${x[1]}</b></span>`).join('')}</div>` : `<p class="peq nota">Nenhum pedido para ${s.quando ? 'amanhã' : 'hoje'} ainda.</p>`}
        <button class="sec larga" data-a="marNovo">+ Anotar pedido</button>
        ${ps.map(p => `<button class="lin dia" data-a="marAbrir" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${esc(itensTxt(c, p.itens))} · ${p.entrega === 'b' ? 'vem buscar' : 'entrego'} · ${p.pago === 'c' ? 'na conta' : 'pagou'}</small></span><span class="v">${fmt(p.total || 0)} ›</span></button>`).join('')}</section>
      ${s.quando ? cozinharCartao(f, dia) : fimCartao(f, dia)}
      ${n ? `<section class="cartao" aria-label="Viram estas compras"><h2>Viram estas compras</h2>${cs.length ? `<ul class="ck">${cs.slice(0, 5).map(x => `<li${x.tem ? ' class="f"' : ''}>${esc(x.nome)}<b>${x.tem ? 'tenho' : qTxt(x.q, x.un)}</b></li>`).join('')}</ul>${cs.length > 5 ? `<p class="peq nota">e mais ${cs.length - 5} na lista</p>` : ''}` : `<p class="peq">Diga no ${esc(abaCar(f)[0])} o que vai em cada prato. A lista de compras sai com o peso e o custo de cada coisa.</p>`}</section>` : ''}</div>
      <div class="acoes">${n ? `<button class="pri" data-a="marCompras">Abrir a lista de compras</button>` : `<button class="pri" data-a="marNovo">Anotar pedido</button>`}${fx.length ? `<button class="hoje" data-a="marRepetir"><span>${fx.length} ${fx.length === 1 ? 'pede' : 'pedem'} ${sem}</span><b>Repetir os de sempre ›</b></button>` : L.tira(f)}</div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {c, s, dia, n, tot, por, cs, seg: quandoSeg('marQuando'), custo: por.reduce((t, x) => t + custoPrato(c, x[0]) * x[1], 0), qTxt, fixos: fx.length, sem}) : r;
}
function pedido(f) {
  const s = st(), fo = s.form, c = cfg(f), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]), tot = valorDe(c, its), n = its.reduce((t, i) => t + i[1], 0), nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120), ult = so(fo.nome, 60) && ultimo(f, so(fo.nome, 60));
  return {compacta: true, faixa: `<button class="volta" data-a="marInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">Pedido para ${s.quando ? 'amanhã' : 'hoje'}</p><p class="num txt">${esc(so(fo.nome, 24)) || 'Novo pedido'}</p><p class="sub">${n ? nMar(n) + ' · ' + fmt(tot) : 'escolha os pratos'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para quem"><datalist id="mar-nomes">${nomes.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      ${campo('mar', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'mar-nomes'})}${campo('mar', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}</section>
      <section class="cartao" aria-label="Cardápio"><h2>Cardápio de ${s.quando ? 'amanhã' : 'hoje'}</h2>${c.pratos.map(p => `<div class="passo"><span><b>${esc(p.nome)}</b><small class="peq">${fmt(p.valor)}</small></span><span class="pm curto"><button data-a="marPasso" data-id="${esc(p.id)}" data-d="-1" aria-label="Menos ${esc(p.nome)}">−</button><b>${fo.q[p.id] || 0}</b><button data-a="marPasso" data-id="${esc(p.id)}" data-d="1" aria-label="Mais ${esc(p.nome)}">+</button></span></div>`).join('')}
        ${ult && ult.id !== s.id ? `<button class="sec larga" data-a="marUltimo">Repetir o último pedido: ${esc(itensTxt(c, ult.itens))}</button>` : ''}</section>
      <section class="cartao" aria-label="Como vai e como paga"><h2>Como vai</h2><div class="seg n2" role="group" aria-label="Como vai">${[['e', 'Eu entrego'], ['b', 'Vem buscar']].map(x => `<button data-a="marOp" data-k="entrega" data-v="${x[0]}"${fo.entrega === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        <h2 class="sub3">Como paga</h2><div class="seg n2" role="group" aria-label="Como paga">${[['p', 'Pagou'], ['c', 'Na conta da semana']].map(x => `<button data-a="marOp" data-k="pago" data-v="${x[0]}"${fo.pago === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        ${s.id ? apagarBloco(s, 'este pedido', 'marApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="marSalvar">Guardar o pedido${tot ? ' · ' + fmt(tot) : ''}</button></div>`};
}

/* ---------- compras ---------- */
function comprasTela(f) {
  const c = cfg(f), s = st(), dia = alvo(), ps = peds(f, dia), n = ps.reduce((t, p) => t + quantas(p), 0), cs = compras(f, dia), falta = cs.filter(x => !x.tem), custo = cs.reduce((t, x) => t + x.custo, 0), comprar = falta.reduce((t, x) => t + x.custo, 0), venda = ps.reduce((t, p) => t + (p.total || 0), 0), ex = cozinhar(f, dia).ex, nt = n + ex;
  const txt = `Compras para ${nMar(nt)} (${diaCurto(dia)}):\n` + falta.map(x => '- ' + x.nome + ': ' + qTxt(x.q, x.un)).join('\n');
  return {faixa: `<p class="rot">Compras para ${nMar(nt)}</p><p class="num">${fmt(Math.round(comprar / 100) * 100)}</p><p class="sub">${nt && custo ? reais(custo / nt) + ' por marmita' + (n ? ' · você vende a ' + reais(venda / n) : '') : s.quando ? 'dos pedidos de amanhã' : 'dos pedidos de hoje'}</p>${svg(f.menu[1][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lista de compras">${quandoSeg('marQuando')}
        ${cs.length ? cs.map(x => `<button class="lin ckb${x.tem ? ' f' : ''}" data-a="marTenho" data-n="${esc(x.nome.toLowerCase())}" aria-pressed="${x.tem ? 'true' : 'false'}"><span><b>${esc(x.nome)}</b><small>${qTxt(x.q, x.un)}</small></span><span class="v">${x.tem ? 'tenho' : fmt(Math.round(x.custo / 100) * 100)}</span></button>`).join('') + `<p class="peq nota">Toque no que você já tem em casa: sai da conta. A lista vem do ${esc(abaCar(f)[0])}: o que vai em cada marmita, vezes os pedidos${ex ? ' e as ' + ex + ' para vender na hora' : ''}.</p>`
          : `<p class="peq nota">${!nt ? 'Sem pedidos para ' + (s.quando ? 'amanhã' : 'hoje') + ', não há o que comprar.' : 'Falta dizer o que vai em cada prato. Com isso, a lista sai com o peso e o custo de cada coisa.'}</p>${nt && semReceita(c) ? `<button class="sec larga" data-a="marCardapio">Abrir o ${esc(abaCar(f)[0])}</button>` : ''}`}</section></div>
      <div class="acoes">${falta.length ? `<a class="pri" href="${esc(zap('', txt))}" target="_blank" rel="noopener">Mandar a lista para o meu WhatsApp</a>` : `<button class="pri" data-a="marPedidos">Ver os pedidos</button>`}</div>`};
}

/* ---------- cardápio ---------- */
function cardapio(f) {
  const c = cfg(f); if (!c.pratos.length) return comeco(f);
  const cb = c.base.reduce((t, i) => t + custoIng(i), 0);
  return {faixa: `<p class="rot">${esc(abaCar(f)[0])}</p><p class="num">${c.pratos.length}</p><p class="sub">${c.pratos.length === 1 ? 'prato' : 'pratos'} · o que vai em cada um vira a lista de compras</p>${svg(abaCar(f)[1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pratos"><h2>Pratos</h2>${c.pratos.map(p => { const k = custoPrato(c, p); return `<button class="lin dia" data-a="carAbrir" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${p.ing.length || c.base.length ? 'custo ' + reais(k) + ' · sobra ' + reais(p.valor - k) + ' por marmita' : 'falta dizer o que vai neste prato'}</small></span><span class="v">${fmt(p.valor)} ›</span></button>`; }).join('')}</section>
      <section class="cartao" aria-label="Em toda marmita"><button class="lin dia" data-a="carAbrir" data-id="base"><span><b>Em toda marmita</b><small>${c.base.length ? esc(c.base.map(i => i[0].toLowerCase()).join(', ')) + ' · ' + reais(cb) : 'arroz, feijão, embalagem: o que vai em todas'}</small></span><span class="v">›</span></button>
        <label class="campo r sep2"><span>Pedidos fecham às<small>aparece na tela dos pedidos de amanhã</small></span><input id="car-fecha" type="time" value="${esc(c.fecha)}"></label></section></div>
      <div class="acoes"><button class="pri" data-a="carNovo">Pôr prato</button></div>`};
}
function pratoForm(f) {
  const s = sc(), fo = s.form, base = s.id === 'base', v = V(f);
  return {compacta: true, faixa: `<button class="volta" data-a="carLista">‹ ${esc(abaCar(f)[0])}</button><p class="rot">${base ? 'Vai em todas' : s.id ? v.corrigir : v.novo}</p><p class="num txt">${base ? 'Em toda marmita' : esc(so(fo.nome, 24)) || v.qual}</p>`,
    corpo: `<div class="lado">${base ? '' : `<section class="cartao" aria-label="${esc(v.secNome)}">${campo('car', 'nome', v.rotNome, fo.nome, {txt: 1, ex: v.exNome})}${campo('car', 'valor', v.rotPreco, fo.valor, {modo: 'decimal', ex: v.exPreco})}</section>`}
      <section class="cartao" aria-label="${esc(v.cada)}"><h2>${esc(v.cada)}</h2>${Array.from({length: fo.linhas}, (_, i) => `<div class="ing"><label class="lg">${i + 1}. O quê<input id="car-n${i}" data-f="n${i}" autocomplete="off" enterkeyhint="next" value="${esc(fo['n' + i] || '')}" placeholder="${base ? ['Arroz', 'Feijão', 'Embalagem'][i] || 'Salada' : v.exIng[i] || v.exIng2}"></label>
          <label>Quanto<input id="car-q${i}" data-f="q${i}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(fo['q' + i] || '')}" placeholder="${fo['u' + i] === 'un' ? '1' : '200'}"></label>
          <button class="un" data-a="carUn" data-i="${i}" aria-label="Medida: ${fo['u' + i] === 'un' ? 'unidades' : 'gramas'}. Toque para trocar">${fo['u' + i] === 'un' ? 'un' : 'g'}</button>
          <label>${fo['u' + i] === 'un' ? 'Preço da unidade' : 'Preço do quilo'}<input id="car-p${i}" data-f="p${i}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(fo['p' + i] || '')}" placeholder="${fo['u' + i] === 'un' ? '0,90' : '18'}"></label></div>`).join('')}
        ${fo.linhas < v.max ? '<button class="sec larga" data-a="carLinha">+ Mais um ingrediente</button>' : ''}
        <p class="peq nota">${esc(v.notaIng)}</p>${s.id && !base ? apagarBloco(s, v.este, 'carApagar') : ''}</section>
      ${!base && v.extra ? `<section class="cartao" aria-label="Além dos ingredientes"><h2>Além dos ingredientes</h2>${campo('car', 'emb', 'Embalagem', fo.emb || '', {modo: 'decimal', ex: '9', dica: (v.dicas || ['caixa, base, fita'])[0]})}${campo('car', 'gas', 'Gás e tempo', fo.gas || '', Object.assign({modo: 'decimal', ex: '39', dica: (v.dicas || [0, 'o gás, a luz e as suas horas de trabalho'])[1]}, v.rende ? {} : {fim: 1}))}${v.rende ? campo('car', 'rende', 'Rende quantas ' + v.rende[1], fo.rende || '', {modo: 'numeric', ex: '20', fim: 1}) : ''}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="carSalvar">${base ? 'Guardar' : v.guardar}</button></div>`};
}

/* ---------- ações ---------- */
const paraInicio = msg => { const s = st(); s.tela = ''; s.id = null; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraCardapio = msg => { ui.car = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const abaDe = nome => L.ficha().menu.findIndex(m => m[4] === nome);
const irAba = nome => { const i = abaDe(nome); if (i < 0) return; ui.tab = i; ui.ocupado = false; const s = st(); s.tela = ''; s.form = null; ui.car = null; L.render(); topo(); };
function abrirPedido(f, p) { const s = st(), q = {}; if (p) p.itens.forEach(i => { q[i[0]] = i[1]; }); s.tela = 'pedido'; s.id = p ? p.id : null; s.apagar = false; s.form = {nome: p ? p.nome : '', tel: p ? p.tel || '' : '', q, entrega: p ? p.entrega : 'e', pago: p ? p.pago : 'p'}; ui.ocupado = true; L.render(); topo(); }
// guarda o pedido e acerta a conta da semana (a diferença entre o que já estava na conta e o que fica)
function guardaPedido(f, id, d, ant) {
  const antes = ant && ant.pago === 'c' && ant.cob && itens.pega(ant.cob) && !itens.pega(ant.cob).pago ? ant.total || 0 : 0, pagoJa = ant && ant.pago === 'c' && !antes;   // a conta antiga já foi paga: não mexe mais nela
  let cob = ant ? ant.cob || '' : '';
  if (!pagoJa) { if (ant && antes && ant.nome.toLowerCase() !== d.nome.toLowerCase()) { naConta(f, ant.nome, ant.tel, -antes); cob = naConta(f, d.nome, d.tel, d.pago === 'c' ? d.total : 0); } else cob = naConta(f, d.nome, d.tel, (d.pago === 'c' ? d.total : 0) - antes) || (d.pago === 'c' ? cob : ''); }
  itens.poe(id, 'ped', Object.assign({id, prof: f.id}, d, {cob: d.pago === 'c' ? cob : ''}));
}
Object.assign(A, {
  marComecoSalvar: () => {
    const f = L.ficha(), fo = st().form, pratos = [];
    for (let i = 0; i < 3; i++) { const n = so(fo['n' + i], 40), v = lerDin(fo['v' + i]); if (!n && !fo['v' + i].trim()) continue;
      if (!n || v === null || !(v > 0)) { const e = L.$(!n ? '#mar-n' + i : '#mar-v' + i); if (e) e.focus(); return L.aviso(!n ? V(f).nomeFalta : V(f).cPreco); }
      pratos.push({id: 'p' + Date.now().toString(36) + i, nome: n, valor: v, ing: []}); }
    if (!pratos.length) { const e = L.$('#mar-n0'); if (e) e.focus(); return L.aviso(V(f).cUm); }
    grava(f, {pratos}); paraInicio(V(f).cOk);
  },
  marInicio: () => paraInicio(),
  marQuando: el => { const s = st(); s.quando = el.dataset.q === '0' ? 0 : 1; s.fim = null; redesenha(); },
  // quantas cozinhar: as da hora de amanhã (um toque muda) e como foi hoje
  marEx: el => { const f = L.ficha(), dia = alvo(); poeDia(f, dia, {ex: Math.max(0, Math.min(500, cozinhar(f, dia).ex + (+el.dataset.d || 0)))}); redesenha(); },
  marExMedia: () => { const f = L.ficha(); poeDia(f, alvo(), {}, 'ex'); redesenha(); },
  marFim: () => { const s = st(); s.quando = 0; s.fim = null; irAba('pedidos'); const e = L.$('#mar-sobra'); if (e) { e.scrollIntoView({block: 'center'}); e.focus(); } },
  marFimSalvar: () => { const f = L.ficha(), s = st(), dia = hoje(), k = cozinhar(f, dia), le = id => { const e = L.$(id), t = e ? e.value.trim() : ''; return /^\d{1,3}$/.test(t) ? +t : null; }, fiz = le('#mar-fiz'), sobra = le('#mar-sobra'), foco = id => { const e = L.$(id); if (e) e.focus(); };
    if (fiz === null) { foco('#mar-fiz'); return L.aviso('Diga quantas marmitas você cozinhou hoje, só com números.'); }
    if (sobra === null) { foco('#mar-sobra'); return L.aviso('Diga quantas sobraram. Se vendeu tudo, ponha 0.'); }
    if (sobra > fiz) { foco('#mar-sobra'); return L.aviso('Não dá para sobrar mais do que você cozinhou.'); }
    const ex = Math.max(0, fiz - k.ped), v = Math.max(0, ex - sobra); poeDia(f, dia, {ex, sobra}); s.fim = null; redesenha();
    L.aviso('Dia guardado: ' + (v ? v + (v === 1 ? ' vendida' : ' vendidas') + ' na hora' : 'nenhuma vendida na hora') + (sobra ? ' e ' + sobra + (sobra === 1 ? ' sobrou.' : ' sobraram.') : '.')); },
  marNovo: () => abrirPedido(L.ficha(), null),
  marAbrir: el => { const p = itens.pega(el.dataset.id); if (p) abrirPedido(L.ficha(), p); },
  marPasso: el => { const fo = st().form; if (!fo) return; fo.q[el.dataset.id] = Math.max(0, Math.min(99, (fo.q[el.dataset.id] || 0) + (+el.dataset.d || 0))); redesenha(); },
  marOp: el => { const fo = st().form; if (fo && /^(entrega|pago)$/.test(el.dataset.k)) { fo[el.dataset.k] = el.dataset.v; redesenha(); } },
  marUltimo: () => { const f = L.ficha(), fo = st().form, u = fo && ultimo(f, so(fo.nome, 60)); if (!u) return; fo.q = {}; u.itens.forEach(i => { fo.q[i[0]] = i[1]; }); fo.entrega = u.entrega; fo.pago = u.pago; if (!fo.tel) fo.tel = u.tel || ''; redesenha(); },
  marSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, c = cfg(f); if (!fo) return;
    const nome = so(fo.nome, 60), tel = lerTel(fo.tel), its = c.pratos.map(p => [p.id, fo.q[p.id] || 0]).filter(i => i[1]);
    if (!nome) { const e = L.$('#mar-nome'); if (e) e.focus(); return L.aviso('Diga de quem é o pedido.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (!its.length) return L.aviso('Escolha pelo menos uma marmita.');
    const q = R.conhece(f, nome, tel), ant = s.id && itens.pega(s.id), tot = valorDe(c, its);
    guardaPedido(f, s.id || novoId('ped', f), {dia: ant ? ant.dia : alvo(), nome: q.nome, tel: q.tel, itens: its, total: tot, entrega: fo.entrega, pago: fo.pago}, ant);
    paraInicio('Pedido guardado' + (fo.pago === 'c' ? '. ' + fmt(tot) + ' na conta da semana.' : ''));
  },
  marApagar: () => { st().apagar = true; redesenha(); }, marApagarNao: () => { st().apagar = false; redesenha(); },
  marApagarSim: () => { const f = L.ficha(), p = itens.pega(st().id); if (p) { if (p.pago === 'c' && p.cob && itens.pega(p.cob) && !itens.pega(p.cob).pago) naConta(f, p.nome, p.tel, -(p.total || 0)); itens.tira(p.id); } paraInicio('Pedido apagado'); },
  marRepetir: () => { const f = L.ficha(), c = cfg(f), dia = alvo(), fx = fixos(f, dia); let n = 0;
    fx.forEach(p => { const its = p.itens.filter(i => c.pratos.some(x => x.id === i[0])); if (!its.length) return; guardaPedido(f, novoId('ped', f), {dia, nome: p.nome, tel: p.tel || '', itens: its, total: valorDe(c, its), entrega: p.entrega, pago: p.pago}, null); n++; });
    paraInicio(n ? n + (n === 1 ? ' pedido repetido' : ' pedidos repetidos') + '. Confira quem já pagou.' : 'Nada para repetir.'); },
  marCompras: () => irAba('compras'), marPedidos: () => irAba('pedidos'), marCardapio: () => irAba('cardapio'),
  marTenho: el => { const f = L.ficha(), c = cfg(f), dia = alvo(), n = el.dataset.n, nomes = c.tem.dia === dia ? c.tem.nomes.slice() : [], i = nomes.indexOf(n); if (i >= 0) nomes.splice(i, 1); else nomes.push(n); grava(f, {tem: {dia, nomes: nomes.slice(0, 60)}}); redesenha(); },
  carLista: () => paraCardapio(),
  carNovo: () => { const s = sc(); s.tela = 'prato'; s.id = null; s.apagar = false; s.form = Object.assign({nome: '', valor: '', linhas: 3}, V(L.ficha()).unPad ? {u0: 'un', u1: 'un'} : {}); ui.ocupado = true; L.render(); topo(); const e = L.$('#car-nome'); if (e) e.focus(); },
  carAbrir: el => { const f = L.ficha(), c = cfg(f), s = sc(), id = el.dataset.id, p = id === 'base' ? {nome: '', valor: 0, ing: c.base} : c.pratos.find(x => x.id === id); if (!p) return;
    s.tela = 'prato'; s.id = id; s.apagar = false; s.form = {nome: p.nome, valor: txtDin(p.valor), linhas: Math.min(V(f).max, Math.max(3, p.ing.length + 1)), emb: txtDin(p.emb || 0), gas: txtDin(p.gas || 0), rende: p.rende ? String(p.rende) : ''};
    p.ing.forEach((g, i) => { s.form['n' + i] = g[0]; s.form['q' + i] = String(g[1]).replace('.', ','); s.form['u' + i] = g[2]; s.form['p' + i] = txtDin(g[3]); }); ui.ocupado = true; L.render(); topo(); },
  carUn: el => { const fo = sc().form; if (!fo) return; const k = 'u' + (+el.dataset.i || 0); fo[k] = fo[k] === 'un' ? 'g' : 'un'; redesenha(); },
  carLinha: () => { const fo = sc().form; if (fo && fo.linhas < V(L.ficha()).max) { fo.linhas++; redesenha(); const e = L.$('#car-n' + (fo.linhas - 1)); if (e) e.focus(); } },
  carSalvar: () => {
    const f = L.ficha(), s = sc(), fo = s.form, c = cfg(f), base = s.id === 'base', ing = [];
    const nome = so(fo.nome, 40), valor = lerDin(fo.valor);
    if (!base && !nome) { const e = L.$('#car-nome'); if (e) e.focus(); return L.aviso(V(f).nomeFalta); }
    if (!base && (valor === null || !(valor > 0))) { const e = L.$('#car-valor'); if (e) e.focus(); return L.aviso(V(f).precoFalta); }
    for (let i = 0; i < fo.linhas; i++) { const n = so(fo['n' + i], 30), q = lerQ(fo['q' + i]), p = lerDin(fo['p' + i] || ''); if (!n && !(fo['q' + i] || '').trim()) continue;
      if (!n || q === null || !(q > 0) || p === null) { const e = L.$(!n ? '#car-n' + i : p === null ? '#car-p' + i : '#car-q' + i); if (e) e.focus(); return L.aviso(!n ? 'Diga o que é o ingrediente ' + (i + 1) + '.' : p === null ? 'Confira o preço: só números e vírgula.' : V(f).quantoFalta); }
      ing.push([n, q, fo['u' + i] === 'un' ? 'un' : 'g', p || 0]); }
    const x = {}; if (!base && V(f).extra) { const emb = lerDin(fo.emb || ''), gas = lerDin(fo.gas || ''), rt = String(fo.rende || '').trim(), rende = rt === '' ? 0 : /^\d{1,3}$/.test(rt) ? +rt : null;   // o que a profissão pergunta além dos ingredientes
      if (emb === null || gas === null) { const e = L.$(emb === null ? '#car-emb' : '#car-gas'); if (e) e.focus(); return L.aviso('Confira o valor: só números e vírgula.'); }
      if (rende === null) { const e = L.$('#car-rende'); if (e) e.focus(); return L.aviso('Diga quantas ' + (V(f).rende || ['', 'porções'])[1] + ' rende, só com números.'); }
      Object.assign(x, {emb: emb || 0, gas: gas || 0, rende}); }
    if (base) grava(f, {base: ing}); else if (s.id) grava(f, {pratos: c.pratos.map(p => p.id === s.id ? Object.assign({}, p, {nome, valor, ing}, x) : p)}); else { if (c.pratos.length >= V(f).maxP) return L.aviso(V(f).cheio); grava(f, {pratos: c.pratos.concat([Object.assign({id: 'p' + Date.now().toString(36), nome, valor, ing}, x)])}); }
    paraCardapio(base ? 'Guardado' : V(f).guardado);
  },
  carApagar: () => { sc().apagar = true; redesenha(); }, carApagarNao: () => { sc().apagar = false; redesenha(); },
  carApagarSim: () => { const f = L.ficha(), c = cfg(f); grava(f, {pratos: c.pratos.filter(p => p.id !== sc().id)}); paraCardapio(V(f).apagado); }
});
document.addEventListener('change', ev => { if (ev.target.id !== 'car-fecha') return; const f = L.ficha(); if (f && f.id === 'marmita' && /^\d\d:\d\d$/.test(ev.target.value)) { grava(f, {fecha: ev.target.value}); L.aviso('Pedidos fecham às ' + ev.target.value); } });
// como foi hoje: o que é digitado fica guardado sem refazer a tela; Enter passa de um campo para o outro e guarda
document.addEventListener('input', ev => { const e = ev.target; if (ui.mar && (e.id === 'mar-fiz' || e.id === 'mar-sobra')) (ui.mar.fim = ui.mar.fim || {})[e.id === 'mar-fiz' ? 'fiz' : 'sobra'] = e.value; });
document.addEventListener('keydown', ev => { const e = ev.target; if (ev.key !== 'Enter' || !ui.mar) return; if (e.id === 'mar-fiz') { ev.preventDefault(); const q = L.$('#mar-sobra'); if (q) q.focus(); } else if (e.id === 'mar-sobra') { ev.preventDefault(); A.marFimSalvar(); } });

return [
  {nome: 'pedidos', entrar: () => { if (ui.mar) { ui.mar.tela = ''; ui.mar.form = null; ui.mar.id = null; ui.mar.fim = null; } }, u: {cozinhar, cfg, grava, custoIng, custoPrato, qTxt, comeco, pratoForm},
    tela: f => { const s = st(); return s.tela === 'pedido' && s.form ? pedido(f) : inicio(f); },
    // para o fechar o dia: as marmitas do dia e o que já foi pago (a conta da semana entra quando for paga)
    doDia: (f, dia) => { if (f.id !== 'marmita') return null; const ps = peds(f, dia), n = ps.reduce((t, p) => t + quantas(p), 0), ent = ps.filter(p => p.pago === 'p').reduce((t, p) => t + (p.total || 0), 0), nh = naHora(cfg(f), dia) || 0; return {ent, qtd: n + nh, txt: nMar(n) + ' dos pedidos' + (ent ? ' (' + fmt(ent) + ' já pagos)' : '') + (nh ? ' e ' + nh + (nh === 1 ? ' vendida' : ' vendidas') + ' na hora' : '')}; }},
  {nome: 'compras', tela: comprasTela},
  {nome: 'cardapio', entrar: () => { ui.car = null; }, tela: f => (sc().tela === 'prato' && sc().form ? pratoForm : cardapio)(f)}
];
});

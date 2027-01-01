/* Lectnex Business · combinado com aceite (Entrega 4).
   O profissional escreve o combinado (o quê, itens e preço, quando, sinal e regras), gera um link e manda pelo WhatsApp.
   O cliente abre o link sem cadastro (combinado/<profissão>/ ou orcamento/<profissão>/, com a tela de combinado/index.html), confere e toca em "Li e aceito"; a data e o nome ficam gravados.
   O texto enviado não muda: corrigir ou pôr um extra cria outra versão, com outro link, que pede novo aceite.
   O rascunho mora nos registros do app ('comb'); o que o cliente vê mora em business_combinados (migração 0031).
   Do cliente fica só o nome e o WhatsApp que o profissional anotou e o nome que ele digitar ao aceitar. Nada de documento. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, R = L.mods.receber, {fmt, lerDin, txtDin, p2} = U;
const {campo, apagarBloco, copiar, zap, telTxt, lerTel, so, novoId, doProf, ESTADOS, pixCola} = R.u, {diaCurto, ehData} = U;
const novoSt = () => ({tela: 'lista', id: null, form: null, apagar: false, emDin: false, indo: false, extras: false, volta: null});   // volta = [ação, nome]: quando o combinado foi aberto de outra ferramenta
const cb = () => ui.comb || (ui.comb = novoSt());
ESTADOS.comb = () => ui.comb;
const total = c => (c.itens || []).reduce((s, i) => s + (i[1] || 0), 0);
const quandoFoi = iso => { const d = new Date(iso); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' às ' + d.getHours() + ':' + p2(d.getMinutes()); };
const hoje = U.hoje, ddmm = R.u.ddmm;
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const sinalPago = c => { const x = c.sinalCob && itens.pega(c.sinalCob); return x && x.pago ? x : null; };
const resta = c => Math.max(0, total(c) - (sinalPago(c) ? c.sinal || 0 : 0));   // o que ainda falta receber, já sem o sinal anotado
// tenta ler o dia e a hora do que foi escrito em "Quando" ("sábado, 09/01, às 8h", "amanhã 14:30"); o que não der, a pessoa diz
function lerQuando(txt) {
  const t = (txt || '').toLowerCase(), h = hoje(), r = {dia: '', hora: ''}, d = t.match(/(?:^|\D)(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
  if (d) { const a = d[3] ? +(d[3].length === 2 ? '20' + d[3] : d[3]) : U.deISO(h).getFullYear(); let x = new Date(a, +d[2] - 1, +d[1]); if (!d[3] && U.iso(x) < h) x = new Date(a + 1, +d[2] - 1, +d[1]); if (x.getMonth() === +d[2] - 1 && x.getDate() === +d[1]) r.dia = U.iso(x); }
  else if (/\bhoje\b/.test(t)) r.dia = h; else if (/amanh[ãa]/.test(t)) { const x = U.deISO(h); x.setDate(x.getDate() + 1); r.dia = U.iso(x); }
  const m = t.replace(/\d{1,2}\/\d{1,2}(\/\d{2,4})?/g, ' ').match(/(?:^|\D)([01]?\d|2[0-3])\s*(?:horas|hs|h|:)\s*([0-5]\d)?/); if (m) r.hora = p2(+m[1]) + ':' + (m[2] || '00');
  return r;
}
// depois do aceite: um toque para anotar o sinal e outro para pôr na agenda
function aposAceite(f, c, st) {
  const sp = sinalPago(c), mc = c.marcado && itens.pega(c.marcado), l = [];
  if (c.sinal) l.push(sp ? `<p class="peq nota">Sinal de ${fmt(c.sinal)} recebido em ${ddmm(sp.pagoDia)}. Entra no fechar o dia.</p><button class="link" data-a="combSinalDesfaz">Desfazer o sinal</button>` : `<button class="sec larga" data-a="combSinal">Anotar o sinal de ${fmt(c.sinal)} como recebido</button>`);
  if (f.ag && !mc) { const q = lerQuando(c.quando), d = st.md || q.dia, h = st.mh || q.hora;
    l.push(`<div class="dois meio"><label>Dia<input id="comb-mdia" type="date" min="${hoje()}" value="${esc(d)}"></label><label>Hora<input id="comb-mhora" type="time" value="${esc(h)}"></label></div><button class="sec larga" data-a="combMarcar">Marcar em ${esc(f.menu[f.ag.tab][0])}</button>`); }
  return l.length ? `<h2 class="depois">Agora que aceitou</h2>${l.join('')}` : '';
}
const estado = c => !c.link ? 'rascunho' : c.aceito && c.aceito.v === c.versao ? 'aceito' : 'esperando';
// um endereço por profissão, com o cartão do WhatsApp. O código do link vai depois do #: não chega ao servidor do site nem ao cartão
const endereco = c => { const f = (window.LX_FICHAS || []).find(x => x.id === c.prof) || L.ficha(); return window.LX_CODIGO.endereco(f.comb.um === 'orçamento' ? 'orcamento' : 'combinado', f.id, c.link); };
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const tabDe = f => f.comb.tab != null ? f.comb.tab : f.din.tab;
const todos = f => doProf('comb', f).sort((a, b) => (b.upd || 0) - (a.upd || 0));
const convite = (c, w) => { const ex = (c.itens || []).filter(i => i[2]).slice(-1)[0];
  return (ex && c.versao > 1 ? `Oi, ${c.nome.split(' ')[0]}! Apareceu um extra: ${ex[0]}, ${fmt(ex[1])}. O total passa a ${fmt(total(c))}.` : c.segue ? `Oi, ${c.nome.split(' ')[0]}! ${c.segue}.` : `Oi, ${c.nome.split(' ')[0]}! ${w.segue || 'Segue ' + w.o + ' ' + w.um}${c.titulo ? ' (' + c.titulo + ')' : ''}${total(c) ? ', no valor de ' + fmt(total(c)) : ''}.`) + `\nÉ só abrir, conferir e tocar em "Li e aceito":\n${endereco(c)}`; };

/* ---------- telas ---------- */
function lista(f) {
  const st = cb(), w = f.comb, L2 = todos(f).filter(c => !st.extras || c.link), esp = L2.filter(c => estado(c) === 'esperando').length, nomeTab = st.extras ? f.menu[ui.tab][0] : w.titulo;
  const chip = c => ({aceito: '<span class="chip ok">aceito</span>', esperando: '<span class="chip al">esperando</span>', rascunho: '<span class="chip">rascunho</span>'}[estado(c)]);
  const linhas = L2.map(c => `<button class="lin dia" data-a="${st.extras ? 'combExtra' : 'combVer'}" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>${esc([c.titulo, total(c) ? fmt(total(c)) : ''].filter(Boolean).join(' · ') || 'sem valor')}</small></span><span class="v">${st.extras ? 'pôr extra ›' : chip(c) + ' ›'}</span></button>`).join('');
  return {faixa: `${st.emDin ? `<button class="volta" data-a="combSair">‹ ${esc(f.menu[f.din.tab][0])}</button>` : ''}<p class="rot">${esc(nomeTab)}</p><p class="num">${st.extras ? L2.length : esp}</p><p class="sub">${st.extras ? 'Toque em um ' + w.um + ' para pôr um extra. O cliente recebe um link novo e aceita de novo.' : L2.length ? (esp === 1 ? 'esperando o aceite' : 'esperando o aceite') + ' · ' + L2.length + ' no total' : esc(w.vazio)}</p>${st.emDin ? '' : svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(nomeTab)}">${linhas || `<p class="peq">${st.extras ? 'Nenhum ' + w.um + ' enviado ainda.' : 'O cliente abre um link, confere o preço, as datas e as regras e toca em “Li e aceito”. Sem cadastro.'}</p>`}</section></div>
      <div class="acoes">${st.extras ? `<button class="pri" data-a="tab" data-i="${f.menu.findIndex(m => m[4] === 'combinado')}">Ver os ${w.uns}</button>` : `<button class="pri" data-a="combNovo">${esc(w.novo)}</button>`}</div>`};
}
function form(f) {
  const st = cb(), w = f.comb, c = st.id ? itens.pega(st.id) : null, fo = st.form, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120), soma = fo.itens.reduce((s, i) => s + i[1], 0);
  return {compacta: true, faixa: `<button class="volta" data-a="combVoltar">‹ ${esc(w.titulo)}</button><p class="rot">${c ? 'Corrigindo' : esc(w.novo)}</p><p class="num" id="comb-soma">${fmt(soma)}</p><p class="sub">${c && c.link ? 'Como já foi enviado, guardar pede um link novo e novo aceite.' : 'total do que está na lista'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(w.novo)}"><datalist id="comb-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('comb', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'comb-nomes'})}${campo('comb', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}${campo('comb', 'titulo', 'O que é', fo.titulo, {txt: 1, ex: w.ex})}
      <p class="rotulo">O que entra e quanto custa</p>${fo.itens.map((i, k) => `<div class="lin"><span><b>${esc(i[0])}</b></span><span class="v">${fmt(i[1])} <button class="tira" data-a="combTira" data-k="${k}" aria-label="Tirar ${esc(i[0])}">×</button></span></div>`).join('')}
      <div class="par">${campo('comb', 'it', 'Item', fo.it, {txt: 1, ex: w.exItem})}${campo('comb', 'iv', 'Valor', fo.iv, {modo: 'decimal', ex: '0'})}</div><button class="sec larga" data-a="combItem">Pôr na lista</button>
      ${campo('comb', 'quando', 'Quando', fo.quando, {txt: 1, ex: w.exQuando})}${campo('comb', 'sinal', 'Sinal para reservar', fo.sinal, {modo: 'decimal', ex: '0', dica: L.S.pix ? 'O cliente recebe o seu Pix copia e cola com este valor.' : 'Cadastre o seu Pix em ' + f.cob.titulo + ' para o código ir junto.'})}
      ${campo('comb', 'regras', 'Regras', fo.regras, {txt: 1, area: 1, dica: 'Vêm prontas; mude como quiser.'})}${campo('comb', 'assina', 'Quem assina', fo.assina, {txt: 1, ex: 'seu nome ou o do negócio', fim: 1})}
      <p class="peq nota">Não escreva número de documento nem dado de saúde do cliente.</p>
    </section></div><div class="acoes"><button class="pri" data-a="combSalvar">Guardar</button></div>`};
}
function ver(f) {
  const st = cb(), w = f.comb, c = itens.pega(st.id); if (!c) { st.tela = 'lista'; return lista(f); }
  const e = estado(c), msg = e === 'rascunho' ? '' : convite(c, w), ant = c.aceito && c.aceito.v !== c.versao ? c.aceito : null;
  const mc = c.marcado && itens.pega(c.marcado);
  const faixa = `<button class="volta" data-a="${st.volta ? esc(st.volta[0]) : 'combVoltar'}">‹ ${esc(st.volta ? st.volta[1] : w.titulo)}</button><p class="rot">${esc(c.nome)}${c.titulo ? ' · ' + esc(c.titulo) : ''}</p><p class="num${total(c) ? '' : ' txt'}">${total(c) ? fmt(total(c)) : esc(w.titulo)}</p><p class="sub">${e === 'aceito' ? 'aceito por ' + esc(c.aceito.por) + ' em ' + quandoFoi(c.aceito.em) : e === 'esperando' ? 'esperando o aceite' + (c.versao > 1 ? ' da versão ' + c.versao : '') : 'rascunho: ainda não foi enviado'}</p>`;
  const resumo = `<section class="cartao" aria-label="O que foi combinado">${(c.itens || []).map(i => `<div class="lin"><span><b>${esc(i[0])}</b>${i[2] ? '<small>extra</small>' : ''}</span><span class="v">${fmt(i[1])}</span></div>`).join('')}
      ${c.quando ? `<p class="peq nota">Quando: ${esc(c.quando)}</p>` : ''}${c.sinal ? `<p class="peq nota">Sinal: ${fmt(c.sinal)}</p>` : ''}${c.regras ? `<p class="peq nota regras">${esc(c.regras)}</p>` : ''}</section>`;
  let acao, pri;
  if (e === 'rascunho') { acao = `<p class="estado">${ant ? 'A versão anterior foi aceita em ' + quandoFoi(ant.em) + '. Esta mudança precisa de novo aceite.' : 'Confira e gere o link. Depois de enviado, o texto não muda: mudar pede novo aceite.'}</p><button class="link" data-a="combEditar">Corrigir</button>`; pri = `<button class="pri" data-a="combGerar"${st.indo ? ' disabled' : ''}>${st.indo ? 'Gerando…' : 'Gerar o link'}</button>`; }
  else if (e === 'esperando') { acao = `<h2>Mensagem pronta</h2><p class="msg" id="comb-msg">${esc(msg)}</p><button class="sec larga" data-a="combCopiar">Copiar a mensagem</button><button class="sec larga" data-a="combConfere">Ver se já aceitou</button>${ant ? `<p class="peq nota">A versão ${ant.v} foi aceita por ${esc(ant.por)} em ${quandoFoi(ant.em)}.</p>` : ''}<button class="link" data-a="combEditar">Corrigir</button>`;
    pri = `<a class="pri" href="${esc(zap(c.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a>`; }
  else { acao = `<p class="estado">Aceito por ${esc(c.aceito.por)} em ${quandoFoi(c.aceito.em)}${c.versao > 1 ? ' (versão ' + c.versao + ')' : ''}. O texto aceito fica guardado como está.</p>${mc && f.ag ? `<p class="peq nota">Já está em ${esc(f.menu[f.ag.tab][0])}: ${diaCurto(mc.dia)}, às ${esc(mc.hora.replace(/^0/, ''))}${sinalPago(c) && !mc.st ? ', faltando ' + fmt(mc.valor) : ''}.</p>` : ''}${aposAceite(f, c, st)}<button class="sec larga" data-a="combCopiarLink">Copiar o link do que foi aceito</button>`; pri = `<button class="pri" data-a="combExtra" data-id="${esc(c.id)}">Pôr um extra</button>`; }
  return {compacta: true, faixa, corpo: `<div class="lado">${resumo}<section class="cartao" aria-label="Aceite">${acao}${apagarBloco(st, 'este ' + w.um, 'combApagar')}</section></div><div class="acoes">${pri}</div>`};
}
function extra(f) {
  const st = cb(), c = itens.pega(st.id), fo = st.form; if (!c) { st.tela = 'lista'; return lista(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="combVoltar">‹ ${esc(c.nome)}</button><p class="rot">Extra para ${esc(c.nome)}</p><p class="num txt">O que apareceu?</p><p class="sub">Vira uma versão nova, com link novo. Só vale depois do novo aceite.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Extra">${campo('comb', 'it', 'O que é o extra', fo.it, {txt: 1, ex: f.comb.exItem})}${campo('comb', 'iv', 'Quanto custa', fo.iv, {modo: 'decimal', ex: '0', fim: 1})}
      <p class="peq nota">Hoje o total é ${fmt(total(c))}.</p></section></div><div class="acoes"><button class="pri" data-a="combExtraSalvar"${st.indo ? ' disabled' : ''}>${st.indo ? 'Gerando…' : 'Guardar e gerar o link novo'}</button></div>`};
}

/* ---------- conta: gerar o link, saber se aceitou, apagar ---------- */
const semTabela = e => /business_combinados|schema cache|does not exist|PGRST20[25]|42P01/i.test((e && (e.message || '') + ' ' + (e.code || '')) || '');
async function gerar(c) {
  const f = L.ficha(), b = L.banco();
  if (L.VER) return L.aviso('Você está só olhando esta profissão. Nada foi gravado.'), null;
  if (!b || !navigator.onLine) return L.aviso('Para gerar o link é preciso internet. O rascunho ficou guardado.'), null;
  const v = (c.versao || 0) + 1, pix = L.S.pix && L.S.pix.chave && L.S.pix.nome && L.S.pix.cidade ? L.S.pix : null;
  const dados = {v: 1, prof: f.id, de: so(c.assina || (pix ? pix.nome : ''), 40), para: c.nome, titulo: c.titulo || '', itens: c.itens || [], total: total(c), quando: c.quando || '', sinal: c.sinal || 0, pix: pix && c.sinal ? pixCola(pix, c.sinal) : '', chave: pix && c.sinal ? pix.chave : '', regras: c.regras || '', um: f.comb.um};
  try {
    const {data, error} = await b.sb.from('business_combinados').insert({ref: c.id, versao: v, dados}).select('id').single();
    if (error || !data || !data.id) { L.aviso(semTabela(error) ? 'O combinado ainda não foi ligado na conta (migração 0031). O rascunho ficou guardado.' : 'Não consegui gerar o link agora. O rascunho ficou guardado.'); return null; }
    const n = Object.assign({}, c, {versao: v, link: data.id, enviado: new Date().toISOString()}); itens.poe(c.id, 'comb', n); return n;
  } catch (e) { L.aviso('Não consegui gerar o link agora. O rascunho ficou guardado.'); return null; }
}
async function confere(avisa) {
  const b = L.banco(), f = L.ficha(); if (!b || !f || !navigator.onLine) { if (avisa) L.aviso('Sem internet agora.'); return; }
  try {
    const {data, error} = await b.sb.from('business_combinados').select('id,ref,versao,aceito_em,aceito_por').eq('user_id', b.uid); if (error || !data) { if (avisa) L.aviso('Não consegui falar com a conta agora.'); return; }
    let mudou = 0, marcou = ''; data.forEach(r => { const c = r.aceito_em && itens.pega(r.ref); if (c && c.link === r.id && !(c.aceito && c.aceito.v === r.versao)) { const n = marcar(Object.assign({}, c, {aceito: {v: r.versao, em: r.aceito_em, por: r.aceito_por}})); if (n.marcado && !c.marcado) marcou = n.marcado; itens.poe(c.id, 'comb', n); mudou++; } });
    const onde = marcou && (L.F.find(x => x.id === itens.pega(marcou).prof) || {}).ag, ag = onde ? ' Já está na agenda: ' + diaCurto(itens.pega(marcou).dia) + '.' : '';
    if (mudou && !ui.ocupado) { L.render(); L.aviso((mudou === 1 ? 'Chegou um aceite.' : 'Chegaram ' + mudou + ' aceites.') + ag); } else if (avisa) L.aviso('Ainda não aceitou.');
  } catch (e) { if (avisa) L.aviso('Não consegui falar com a conta agora.'); }
}
// aceito e já com dia e hora (o frete calculado): entra sozinho na agenda da profissão; num novo aceite, só o valor é acertado
function marcar(c) {
  const f = L.F.find(x => x.id === c.prof), m = c.marca, ja = c.marcado && itens.pega(c.marcado);
  if (ja) { if (ja.valor !== resta(c) && !ja.st) itens.poe(ja.id, 'marc', Object.assign({}, ja, {valor: resta(c)})); return c; }
  if (!f || !f.ag || !m || c.marcado || !ehData(m.dia || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(m.hora || '')) return c;
  const id = novoId('marc', f); itens.poe(id, 'marc', {id, prof: f.id, dia: m.dia, hora: m.hora, min: +m.min || f.ag.dur, nome: c.nome, tel: c.tel || '', oque: so(c.titulo, 80), local: so(m.local, 120), valor: resta(c), st: '', pago: false, cob: ''});
  return Object.assign({}, c, {marcado: id});
}
// o dia e a hora escolhidos não se perdem se a tela for refeita antes do toque
document.addEventListener('input', ev => { const e = ev.target; if (ui.comb && (e.id === 'comb-mdia' || e.id === 'comb-mhora')) ui.comb[e.id === 'comb-mdia' ? 'md' : 'mh'] = e.value; });
const naTela = () => { const f = L.ficha(); return !!(f && ui.comb && (f.menu[ui.tab][4] === 'combinado' || f.menu[ui.tab][4] === 'extras' || ui.comb.emDin || ui.comb.volta)); };
// quem espera aceite de um orçamento que marca sozinho fica sabendo ao abrir o app, sem precisar entrar na tela dele
const esperaMarcar = () => itens.lista('comb').some(c => c.marca && !c.marcado && estado(c) === 'esperando');
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (naTela() || esperaMarcar())) confere(false); });
[4000, 20000].forEach(ms => setTimeout(() => { if (esperaMarcar()) confere(false); }, ms));
setInterval(() => { if (naTela() && !document.hidden && !ui.ocupado && todos(L.ficha()).some(c => estado(c) === 'esperando')) confere(false); }, 30000);

/* ---------- ações ---------- */
const vazio = f => ({nome: '', tel: '', titulo: '', itens: [], it: '', iv: '', quando: '', sinal: '', regras: L.mods.caras ? L.mods.caras.u.regras(f) : f.comb.regras, assina: L.S.assina || (L.S.pix ? L.S.pix.nome : '')});
const voltaLista = msg => { const st = cb(); st.tela = 'lista'; st.apagar = false; ui.ocupado = false; L.render(); if (msg) L.aviso(msg); };
// o item digitado e ainda não posto na lista entra junto
function poeItem(fo, obrigatorio) { const t = so(fo.it, 60), v = lerDin(fo.iv); if (!t && !fo.iv) return !obrigatorio; if (!t || v === null) return false; if (fo.itens.length >= 12) return false; fo.itens.push([t, v || 0]); fo.it = ''; fo.iv = ''; return true; }
Object.assign(A, {
  combAbrir: () => { const f = L.ficha(); ui.comb = null; if (f.comb.tab != null) ui.tab = f.comb.tab; else cb().emDin = true; L.render(); topo(); confere(false); },
  combSair: () => { ui.comb = null; ui.ocupado = false; L.render(); },
  combNovo: () => { const st = cb(); st.tela = 'form'; st.id = null; st.apagar = false; st.form = vazio(L.ficha()); ui.ocupado = true; L.render(); topo(); const e = L.$('#comb-nome'); if (e) e.focus(); },
  combVer: el => { const st = cb(); if (!itens.pega(el.dataset.id)) return; st.tela = 'ver'; st.id = el.dataset.id; st.apagar = false; st.md = st.mh = ''; L.render(); topo(); },
  combVoltar: () => { const st = cb(); if ((st.tela === 'form' && st.id) || (st.tela === 'extra' && !st.extras)) { st.tela = 'ver'; ui.ocupado = false; L.render(); } else voltaLista(); },
  combEditar: () => { const st = cb(), c = itens.pega(st.id); if (!c) return; st.tela = 'form'; st.form = {nome: c.nome, tel: telTxt(c.tel), titulo: c.titulo || '', itens: (c.itens || []).map(i => i.slice()), it: '', iv: '', quando: c.quando || '', sinal: txtDin(c.sinal), regras: c.regras || '', assina: c.assina || ''}; ui.ocupado = true; L.render(); topo(); },
  combItem: () => { const fo = cb().form; if (!poeItem(fo, true)) return L.aviso(fo.itens.length >= 12 ? 'Cabem até 12 itens.' : 'Diga o item e o valor, só com números e vírgula.'); L.render(); const e = L.$('#comb-it'); if (e) e.focus(); },
  combTira: el => { cb().form.itens.splice(+el.dataset.k, 1); L.render(); },
  combSalvar: () => {
    const f = L.ficha(), st = cb(), fo = st.form, nome = so(fo.nome, 60), tel = lerTel(fo.tel), sinal = lerDin(fo.sinal), ant = st.id ? itens.pega(st.id) : null;
    if (!nome) { const e = L.$('#comb-nome'); if (e) e.focus(); return L.aviso('Diga para quem é.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (!poeItem(fo, false)) return L.aviso('Confira o item e o valor que estão digitados.');
    if (sinal === null) return L.aviso('Confira o sinal: só números e vírgula.');
    const titulo = so(fo.titulo, 80), regras = String(fo.regras || '').trim().slice(0, 1200), assina = so(fo.assina, 40);
    if (!titulo && !fo.itens.length && !regras) return L.aviso('Escreva pelo menos o que é ou um item.');
    const k = R.conhece(f, nome, tel); if (assina && assina !== L.S.assina) { L.S.assina = assina; L.save(); }
    const id = st.id || novoId('comb', f);
    // mudou depois de enviado: o link antigo deixa de ser o atual e o aceite antigo fica como histórico
    itens.poe(id, 'comb', Object.assign({}, ant || {}, {id, prof: f.id, nome: k.nome, tel: k.tel, titulo, itens: fo.itens, quando: so(fo.quando, 120), sinal: sinal || 0, regras, assina, versao: ant ? ant.versao || 0 : 0, link: ''}));
    st.id = id; st.tela = 'ver'; ui.ocupado = false; L.render(); topo(); L.aviso('Guardado. Agora é gerar o link.');
  },
  combGerar: async () => { const st = cb(), c = itens.pega(st.id); if (!c || st.indo) return; st.indo = true; L.render(); const n = await gerar(c); st.indo = false; L.render(); if (n) L.aviso('Link pronto. É só mandar.'); },
  combCopiar: () => { const c = itens.pega(cb().id); if (c) copiar(convite(c, L.ficha().comb).replace(/\u00A0/g, ' '), 'Mensagem copiada'); },
  combSinal: () => { const f = L.ficha(), st = cb(), c = itens.pega(st.id); if (!c || !c.sinal || estado(c) !== 'aceito' || sinalPago(c)) return;
    const ja = c.sinalCob && itens.pega(c.sinalCob), id = ja ? ja.id : R.criar(f, {nome: c.nome, tel: c.tel, valor: c.sinal, motivo: 'Sinal: ' + (c.titulo || f.comb.um), dia: hoje()});
    itens.poe(id, 'cob', Object.assign({}, itens.pega(id), {pago: true, pagoDia: hoje()})); itens.poe(c.id, 'comb', marcar(Object.assign({}, c, {sinalCob: id}))); redesenha(); L.aviso('Sinal anotado: ' + fmt(c.sinal) + ' entram no fechar o dia de hoje.'); },
  combSinalDesfaz: () => { const st = cb(), c = itens.pega(st.id); if (!c || !c.sinalCob) return; itens.tira(c.sinalCob); itens.poe(c.id, 'comb', marcar(Object.assign({}, c, {sinalCob: ''}))); redesenha(); L.aviso('Sinal desfeito'); },
  combMarcar: () => { const f = L.ficha(), st = cb(), c = itens.pega(st.id), ed = L.$('#comb-mdia'), eh = L.$('#comb-mhora'), d = ed ? ed.value : '', h = eh ? eh.value.slice(0, 5) : ''; if (!c || !f.ag || estado(c) !== 'aceito' || (c.marcado && itens.pega(c.marcado))) return;
    if (!ehData(d) || d < hoje()) { if (ed) ed.focus(); return L.aviso('Diga o dia, de hoje em diante.'); } if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h)) { if (eh) eh.focus(); return L.aviso('Diga a hora.'); }
    itens.poe(c.id, 'comb', marcar(Object.assign({}, c, {marca: {dia: d, hora: h, min: f.ag.dur, local: ''}, marcado: ''}))); st.md = st.mh = ''; redesenha(); L.aviso('Marcado em ' + f.menu[f.ag.tab][0] + ': ' + diaCurto(d) + ', às ' + h.replace(/^0/, '')); },
  combCopiarLink: () => { const c = itens.pega(cb().id); if (c) copiar(endereco(c), 'Link copiado'); },
  combConfere: () => confere(true),
  combExtra: el => { const st = cb(), c = itens.pega(el.dataset.id); if (!c) return; st.id = c.id; st.tela = 'extra'; st.form = {it: '', iv: '', itens: []}; ui.ocupado = true; L.render(); topo(); const e = L.$('#comb-it'); if (e) e.focus(); },
  combExtraSalvar: async () => { const st = cb(), c = itens.pega(st.id), t = so(st.form.it, 60), v = lerDin(st.form.iv); if (!c || st.indo) return; if (!t || !v) return L.aviso('Diga o que é o extra e quanto custa.');
    const novo = Object.assign({}, c, {itens: (c.itens || []).concat([[t, v, 1]]), link: ''}); itens.poe(c.id, 'comb', novo); st.indo = true; L.render(); const n = await gerar(novo); st.indo = false; st.extras = false;
    const f = L.ficha(); if (f.menu[ui.tab][4] === 'extras') ui.tab = f.menu.findIndex(m => m[4] === 'combinado'); st.tela = 'ver'; ui.ocupado = false; L.render(); topo(); if (n) L.aviso('Extra guardado. Mande o link novo para o aceite.'); },
  combApagar: () => { cb().apagar = true; L.render(); }, combApagarNao: () => { cb().apagar = false; L.render(); },
  combApagarSim: async () => { const st = cb(), id = st.id, b = L.banco(); itens.tira(id); voltaLista('Apagado'); if (b && navigator.onLine) try { await b.sb.from('business_combinados').delete().eq('ref', id).eq('user_id', b.uid); } catch (e) {} }
});
document.addEventListener('input', ev => { if (ev.target.id !== 'comb-iv' && ev.target.id !== 'comb-it') return; const st = ui.comb, s = L.$('#comb-soma'); if (!st || st.tela !== 'form' || !s) return; const v = lerDin(st.form.iv); s.textContent = fmt(st.form.itens.reduce((a, i) => a + i[1], 0) + (v || 0)).replace('R$ ', 'R$\u00A0'); });

return [
  {nome: 'combinado', entrar: () => { ui.comb = null; setTimeout(() => { if (naTela()) confere(false); }, 400); }, tela: f => { const st = cb(); st.extras = false; return ({lista, form, ver, extra}[st.tela] || lista)(f); },
    resumo: f => { const t = todos(f); return {n: t.length, esp: t.filter(c => estado(c) === 'esperando').length}; }, confere,
    u: {todos, estado, total, gerar, endereco, mostra: (id, volta) => { ui.comb = Object.assign(novoSt(), {tela: 'ver', id, volta}); }}},
  {nome: 'extras', entrar: () => { ui.comb = null; }, tela: f => { const st = cb(); if (st.tela === 'lista') st.extras = true; return ({lista, extra}[st.tela] || lista)(f); }}
];
});

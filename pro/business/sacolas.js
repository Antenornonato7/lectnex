/* Lectnex Business · vendedor de roupas (Entrega 5, segunda parte): as sacolas que estão na rua para provar.
   Montar a sacola vira uma lista que a cliente aceita pelo link (o mesmo do combinado). Na devolução, um toque por peça:
   o que ficou vira venda (paga na hora, no Pix ou no fiado) e o que voltou retorna sozinho para Peças.
   Registros: 'peca' {nome, tam, valor, st: 'e' em casa | 'r' na rua | 'v' vendida, sac, dia, pg: 'p' pagou | 'x' Pix | 'f' fiado}
              'sac'  {nome, tel, pecas: [id], volta: dia, comb: id da lista enviada, fim: {dia, ficou: [id], total, pago, cob}}
              'falta' {peca, tam, nome, tel, em, ch}: quem quer uma peça que faltou (ver "quem quer essa peça") */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaLongo, SEM} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo, zap, apagarBloco, ddmm, telTxt} = R.u, C = L.mods.combinado;
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const st = () => ui.sac || (ui.sac = {tela: '', id: null, form: null, conf: null, apagar: false});
const sp = () => ui.pec || (ui.pec = {tela: '', id: null, form: null, apagar: false});
ESTADOS.sac = () => ui.sac; ESTADOS.pec = () => ui.pec;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const dif = (a, b) => Math.round((deISO(a) - deISO(b)) / 86400000);
const pecas = f => doProf('peca', f).filter(p => p.nome).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
const sacs = f => doProf('sac', f).filter(s => s.nome && Array.isArray(s.pecas));
const abertas = f => sacs(f).filter(s => !s.fim && ehDia(s.volta)).sort((a, b) => a.volta < b.volta ? -1 : 1);
const ehDia = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
const daSac = s => s.pecas.map(id => itens.pega(id)).filter(Boolean);
const soma = ps => ps.reduce((t, p) => t + (p.valor || 0), 0);
const nPecas = n => n + (n === 1 ? ' peça' : ' peças');
const pNome = p => p.nome + (p.tam ? ' (' + p.tam + ')' : '');
const primeiro = nome => nome.split(' ')[0];
// quando volta, na língua de quem vende: "volta hoje", "sexta", "2 dias atrasada"
function prazo(s) { const d = dif(s.volta, hoje()); return d < 0 ? [(-d) + (d === -1 ? ' dia atrasada' : ' dias atrasada'), 'neg'] : d === 0 ? ['volta hoje', 'al'] : d === 1 ? ['amanhã', 'ok'] : d < 7 ? [SEM[deISO(s.volta).getDay()], 'ok'] : [ddmm(s.volta), 'ok']; }
const lembrete = s => { const ps = daSac(s); return `Oi, ${primeiro(s.nome)}! Passando para lembrar da sacola: ${nPecas(ps.length)} (${ps.map(p => p.nome).join(', ')}). O combinado era devolver até ${diaLongo(s.volta)}. Posso passar para buscar?`; };
const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>';

/* ---------- sacolas ---------- */
function inicio(f) {
  const ab = abertas(f), tudo = ab.reduce((t, s) => t + soma(daSac(s)), 0), n = ab.reduce((t, s) => t + daSac(s).length, 0), venc = ab.filter(s => s.volta <= hoje()), atras = ab.find(s => s.volta < hoje());
  const lista = ab.map(s => { const ps = daSac(s), [txt, cor] = prazo(s); return `<button class="sac${s.volta <= hoje() ? ' hj' : ''}" data-a="sacVer" data-id="${esc(s.id)}"><span class="ic">${ICONE}</span><span><b>${esc(s.nome)}</b><small class="peq">${nPecas(ps.length)} · ${fmt(soma(ps))}</small></span><span class="chip ${cor}">${txt}</span></button>`; }).join('');
  const r = {faixa: `<p class="rot">Na rua para provar</p><p class="num${ab.length ? '' : ' txt'}">${ab.length ? fmt(tudo) : 'Nenhuma sacola'}</p><p class="sub">${ab.length ? ab.length + (ab.length === 1 ? ' sacola · ' : ' sacolas · ') + nPecas(n) : 'Monte a primeira: a cliente recebe a lista e aceita pelo link.'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Sacolas na rua">${lista || `<p class="peq">Escolha as peças, diga para quem é e quando volta. Na devolução, um toque por peça: o que ficou vira venda ou fiado, o que voltou retorna para Peças.</p>`}</section>
      ${atras ? `<section class="cartao" aria-label="Sacola atrasada"><div class="lin sep"><span><b>${esc(primeiro(atras.nome))} está atrasada</b><small>mensagem pronta, com a lista das ${nPecas(daSac(atras).length)}</small></span><a class="sec" href="${esc(zap(atras.tel, lembrete(atras)))}" target="_blank" rel="noopener">Lembrar</a></div></section>` : ''}</div>
      <div class="acoes">${venc.length ? `<button class="pri" data-a="sacConf" data-id="${esc(venc[0].id)}">${esc(primeiro(venc[0].nome))} devolveu: conferir as peças</button><button class="hoje" data-a="sacMontar"><span>Nova cliente quer provar?</span><b>Montar sacola ›</b></button>${L.tira(f)}` : `<button class="pri" data-a="sacMontar">Montar sacola</button>${L.tira(f)}`}</div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {ab, tudo, n, atras: !!atras, daSac, soma, prazo, nPecas, conf: st().conf, id: st().id}) : r;
}
function montar(f) {
  const s = st(), fo = s.form, na = fo.pecas.map(id => itens.pega(id)).filter(Boolean), casa = pecas(f).filter(p => p.st === 'e' && !fo.pecas.includes(p.id)), nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="sacInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">Montar sacola</p><p class="num">${fmt(soma(na))}</p><p class="sub">${na.length ? nPecas(na.length) : 'escolha as peças'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para quem é"><datalist id="sac-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('sac', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'sac-nomes'})}${campo('sac', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="Peças na sacola"><h2>Peças na sacola</h2>${na.map(p => `<div class="lin"><span><b>${esc(p.nome)}</b>${p.tam ? `<small>tamanho ${esc(p.tam)}</small>` : ''}</span><span class="v">${fmt(p.valor)}</span><button class="xis" data-a="sacTira" data-id="${esc(p.id)}" aria-label="Tirar ${esc(p.nome)} da sacola">×</button></div>`).join('') || '<p class="peq">Nenhuma peça ainda.</p>'}
        ${casa.length ? `<h2 class="sub3">Das suas peças</h2><div class="rapido col">${casa.slice(0, 6).map(p => `<button data-a="sacPoe" data-id="${esc(p.id)}">+ ${esc(pNome(p))} · ${fmt(p.valor)}</button>`).join('')}</div>${casa.length > 6 ? `<p class="peq nota">e mais ${casa.length - 6} em ${esc(f.menu[2][0])}</p>` : ''}` : ''}
        <h2 class="sub3">Peça nova</h2><div class="tres pn"><label>Peça<input id="sac-pn" data-g="pn" autocomplete="off" value="${esc(fo.pn)}" placeholder="Vestido midi"></label><label>Tamanho<input id="sac-pt" data-g="pt" autocomplete="off" value="${esc(fo.pt)}" placeholder="M"></label><label>Preço<input id="sac-pv" data-g="pv" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(fo.pv)}" placeholder="129"></label></div>
        <button class="sec larga" data-a="sacNova">+ Pôr na sacola</button></section>
      <section class="cartao" aria-label="Volta em"><h2>Volta em</h2><div class="seg" role="group" aria-label="Prazo para devolver">${[[2, '2 dias'], [3, '3 dias'], [7, '1 semana']].map(x => `<button data-a="sacPrazo" data-n="${x[0]}"${fo.volta === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        <p class="peq nota">Até ${diaLongo(mais(hoje(), fo.volta))}. A cliente recebe a lista com os preços e aceita pelo link, sem cadastro.</p></section></div>
      <div class="acoes"><button class="pri" data-a="sacMandar">Mandar a lista para ${esc(primeiro(so(fo.nome, 60)) || 'a cliente')} aceitar</button></div>`};
}
function ver(f) {
  const s = st(), k = itens.pega(s.id); if (!k || k.fim) { s.tela = ''; return inicio(f); }
  const ps = daSac(k), c = k.comb && itens.pega(k.comb), [txt, cor] = prazo(k);
  return {compacta: true, faixa: `<button class="volta" data-a="sacInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">Sacola · ${esc(k.nome)}</p><p class="num">${fmt(soma(ps))}</p><p class="sub">${nPecas(ps.length)} · volta até ${diaLongo(k.volta)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Peças na sacola"><h2>Peças na sacola <span class="chip ${cor}">${txt}</span></h2>${ps.map(p => `<div class="lin"><span><b>${esc(p.nome)}</b>${p.tam ? `<small>tamanho ${esc(p.tam)}</small>` : ''}</span><span class="v">${fmt(p.valor)}</span></div>`).join('')}</section>
      <section class="cartao" aria-label="A lista enviada"><p class="estado">${c && c.aceito ? 'Lista aceita por ' + esc(c.aceito.por || k.nome) + '.' : c && c.link ? 'Lista enviada. Esperando o aceite.' : 'A lista ainda não foi enviada.'}</p>
        ${c ? '<button class="sec larga" data-a="sacLista">Ver a lista enviada</button>' : ''}<a class="sec larga" href="${esc(zap(k.tel, lembrete(k)))}" target="_blank" rel="noopener">Lembrar no WhatsApp</a>
        ${apagarBloco(s, 'esta sacola', 'sacApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="sacConf" data-id="${esc(k.id)}">Conferir a devolução</button></div>`};
}
const ficou = (s, k) => daSac(k).filter(p => s.conf.ficou[p.id]);
function conferir(f) {
  const s = st(), k = itens.pega(s.id); if (!k || k.fim) { s.tela = ''; return inicio(f); }
  const ps = daSac(k), fi = ficou(s, k), t = soma(fi), volta = ps.length - fi.length;
  return {compacta: true, faixa: `<button class="volta" data-a="sacInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">${esc(primeiro(k.nome))} devolveu</p><p class="num">${fmt(t)}</p><p class="sub">ficou com ${fi.length} das ${nPecas(ps.length)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O que ficou e o que voltou"><h2>O que ficou e o que voltou</h2>${ps.map(p => `<div class="lin fv"><span><b>${esc(p.nome)}</b><small>${fmt(p.valor)}${p.tam ? ' · ' + esc(p.tam) : ''}</small></span><span class="seg n2" role="group" aria-label="${esc(p.nome)}">${[[1, 'Ficou'], [0, 'Voltou']].map(x => `<button data-a="sacFV" data-id="${esc(p.id)}" data-v="${x[0]}"${!!s.conf.ficou[p.id] === !!x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</span></div>`).join('')}</section>
      <section class="cartao" aria-label="Como paga">${t ? `<h2>Como paga os ${fmt(t)}?</h2><div class="seg" role="group" aria-label="Forma de pagar">${[['p', 'Pagou'], ['x', 'Pix'], ['f', 'Fiado']].map(x => `<button data-a="sacPago" data-p="${x[0]}"${s.conf.pago === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        <p class="peq nota">${{p: 'Entra no fechar o dia de hoje.', x: 'Abre a cobrança com o seu Pix copia e cola, pronta para mandar.', f: 'Entra em ' + esc(f.cob.titulo) + ', com a lista do que levou.'}[s.conf.pago]}</p>` : ''}
        <p class="peq${t ? ' nota' : ''}">${volta ? (volta === 1 ? 'A peça que voltou entra' : 'As ' + volta + ' peças que voltaram entram') + ' de novo em ' + esc(f.menu[2][0]) + '.' : 'Ficou com tudo: nada volta para ' + esc(f.menu[2][0]) + '.'}</p></section></div>
      <div class="acoes"><button class="pri" data-a="sacFechar">Fechar a sacola</button></div>`};
}

/* ---------- peças ---------- */
function pecasLista(f) {
  const ps = pecas(f), casa = ps.filter(p => p.st === 'e'), rua = ps.filter(p => p.st === 'r'), mes = hoje().slice(0, 7), vend = ps.filter(p => p.st === 'v' && (p.dia || '').slice(0, 7) === mes), dono = {};
  sacs(f).forEach(s => s.pecas.forEach(id => { dono[id] = s.nome; }));
  const lin = (p, peq) => `<button class="lin dia" data-a="pecAbrir" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${esc(peq)}</small></span><span class="v">${fmt(p.valor)} ›</span></button>`;
  return {faixa: `<p class="rot">${esc(f.menu[2][0])} em casa</p><p class="num">${casa.length}</p><p class="sub">${rua.length} na rua · ${vend.length} ${vend.length === 1 ? 'vendida' : 'vendidas'} em ${MES[+mes.slice(5) - 1]}${vend.length ? ' (' + fmt(soma(vend)) + ')' : ''}</p>${svg(f.menu[2][1], 'motivo')}`,
    corpo: `<div class="lado">${querCartao(f)}<section class="cartao" aria-label="Em casa"><h2>Em casa</h2>${casa.map(p => lin(p, p.tam ? 'tamanho ' + p.tam : 'sem tamanho')).join('') || '<p class="peq">Ponha as peças aqui, ou direto ao montar uma sacola. Cada uma mostra se está em casa, na rua ou vendida.</p>'}</section>
      ${rua.length ? `<section class="cartao" aria-label="Na rua"><h2>Na rua</h2>${rua.map(p => `<div class="lin"><span><b>${esc(p.nome)}</b><small>com ${esc(dono[p.id] || 'cliente')}</small></span><span class="v">${fmt(p.valor)}</span></div>`).join('')}</section>` : ''}
      ${vend.length ? `<section class="cartao" aria-label="Vendidas este mês"><h2>Vendidas em ${MES[+mes.slice(5) - 1]}</h2>${vend.slice(0, 30).map(p => `<div class="lin"><span><b>${esc(p.nome)}</b><small>${ddmm(p.dia)} · ${{p: 'pagou', x: 'Pix', f: 'fiado'}[p.pg] || 'vendida'}</small></span><span class="v">${fmt(p.valor)}</span></div>`).join('')}</section>` : ''}</div>
      <div class="acoes"><button class="pri" data-a="pecNova">Pôr peça</button></div>`};
}
function pecaForm(f) {
  const s = sp(), fo = s.form, p = s.id && itens.pega(s.id);
  return {compacta: true, faixa: `<button class="volta" data-a="pecLista">‹ ${esc(f.menu[2][0])}</button><p class="rot">${p ? 'Corrigir a peça' : 'Peça nova'}</p><p class="num txt">${esc(so(fo.nome, 28)) || 'Qual é a peça?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A peça">${campo('pec', 'nome', 'Peça', fo.nome, {txt: 1, ex: 'Vestido midi floral'})}${campo('pec', 'tam', 'Tamanho', fo.tam, {txt: 1, ex: 'M'})}${campo('pec', 'valor', 'Preço', fo.valor, {modo: 'decimal', ex: '129', fim: 1})}
      ${p ? `<button class="sec larga" data-a="pecVendi">Vendi esta peça: já pagou</button>${apagarBloco(s, 'esta peça', 'pecApagar')}` : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="pecSalvar">Guardar a peça</button></div>`};
}

/* ---------- quem quer essa peça ----------
   Faltou a peça ou o tamanho: fica anotado quem quer. Quando uma peça que serve entra em casa (nova, ou devolvida de uma sacola),
   o Business mostra quem estava esperando, na ordem em que pediram, com a mensagem pronta.
   Registro: 'falta' {peca, tam, nome, tel, em: dia em que pediu, ch: dia em que foi avisada, n: ordem de chegada} */
const sf = () => ui.fal || (ui.fal = {tela: '', k: '', id: null, form: null, apagar: false});
ESTADOS.fal = () => ui.fal;
const chave = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const faltas = f => doProf('falta', f).filter(x => x.peca && x.nome).sort((a, b) => (a.em || '') < (b.em || '') ? -1 : (a.em || '') > (b.em || '') ? 1 : (a.n || 0) - (b.n || 0));
// a peça serve para o pedido: o nome bate (um contém o outro) e o tamanho é o pedido (sem tamanho pedido, qualquer um)
const bate = (x, p) => { const a = chave(x.peca), b = chave(p.nome); return a.length >= 3 && (b.includes(a) || a.includes(b) && b.length >= 3) && (!x.tam || chave(p.tam) === chave(x.tam)); };
const gKey = x => chave(x.peca) + '|' + chave(x.tam);
function grupos(f) {
  const m = new Map(), casa = pecas(f).filter(p => p.st === 'e');
  faltas(f).forEach(x => { const k = gKey(x), g = m.get(k) || {k, peca: x.peca, tam: x.tam, gente: [], tem: null}; g.gente.push(x); m.set(k, g); });
  return [...m.values()].map(g => Object.assign(g, {tem: casa.find(p => bate(g.gente[0], p)) || null})).sort((a, b) => (b.tem ? 1 : 0) - (a.tem ? 1 : 0) || b.gente.length - a.gente.length);
}
const gNome = g => g.peca + (g.tam ? ' · ' + g.tam : '');
const esperam = n => n === 1 ? '1 pessoa esperando' : n + ' pessoas esperando';
const pediu = x => { const d = ehDia(x.em) ? dif(hoje(), x.em) : 0; return d <= 0 ? 'pediu hoje' : d === 1 ? 'pediu ontem' : 'pediu há ' + d + ' dias'; };
const chegouMsg = (x, p) => `Oi, ${primeiro(x.nome)}! Chegou a peça que você queria: ${p.nome}${p.tam ? ', tamanho ' + p.tam : ''}, ${fmt(p.valor)}. Quer que eu separe para você? Posso levar numa sacola para você provar.`;
const comprarTxt = gs => 'Peças que estão pedindo:\n' + gs.map(g => '- ' + g.peca + (g.tam ? ', tamanho ' + g.tam : '') + ': ' + (g.gente.length === 1 ? '1 pessoa' : g.gente.length + ' pessoas')).join('\n');
// uma peça entrou em casa: quem estava esperando por ela
const querem = (f, p) => faltas(f).filter(x => bate(x, p));
function querCartao(f) {
  const gs = grupos(f), falta = gs.filter(g => !g.tem);
  return `<section class="cartao" aria-label="Quem quer peça"><h2>Quem quer peça</h2>${gs.map(g => `<button class="lin dia" data-a="falVer" data-k="${esc(g.k)}"><span><b>${esc(gNome(g))}</b><small>${esc(esperam(g.gente.length) + ': ' + g.gente.map(x => primeiro(x.nome)).join(', '))}</small></span>${g.tem ? '<span class="chip ok">chegou</span>' : '<span class="v">falta ›</span>'}</button>`).join('')
    || '<p class="peq">Faltou a peça ou o tamanho? Anote quem quer. Quando a peça entrar aqui, eu mostro quem estava esperando, com a mensagem pronta.</p>'}
    <button class="sec larga" data-a="falNovo">Anotar quem quer uma peça</button>${falta.length ? `<a class="link" id="fal-comprar" href="${esc(zap('', comprarTxt(falta)))}" target="_blank" rel="noopener">Mandar para mim a lista do que comprar</a>` : ''}</section>`;
}
function falForm(f) {
  const s = sf(), fo = s.form, x = s.id && itens.pega(s.id), nomes = [...new Set(doProf('cli', f).map(c => c.nome))].slice(0, 120), ps = [...new Set(pecas(f).map(p => p.nome).concat(faltas(f).map(y => y.peca)))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="${s.k ? 'falVolta' : 'pecLista'}">‹ ${esc(s.k ? 'Quem quer' : f.menu[2][0])}</button><p class="rot">${x ? 'Corrigir' : 'Quem quer uma peça'}</p><p class="num txt">${esc(so(fo.nome, 22)) || 'Quem quer?'}</p><p class="sub">quando a peça chegar, a mensagem sai pronta</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Quem quer"><datalist id="fal-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        ${campo('fal', 'nome', 'Cliente', fo.nome, {txt: 1, lista: 'fal-nomes'})}${campo('fal', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="A peça"><datalist id="fal-pecas">${ps.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
        ${campo('fal', 'peca', 'Qual peça', fo.peca, {txt: 1, ex: 'Vestido midi floral', lista: 'fal-pecas'})}${campo('fal', 'tam', 'Tamanho que ela quer', fo.tam, {txt: 1, ex: 'G', fim: 1})}
        <p class="peq nota">Escreva a peça como ela aparece em ${esc(f.menu[2][0])}: é pelo nome e pelo tamanho que eu aviso quando chegar.</p>${x ? apagarBloco(s, 'este pedido', 'falApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="falSalvar">Guardar</button></div>`};
}
function falVer(f) {
  const s = sf(), g = grupos(f).find(y => y.k === s.k); if (!g) { ui.fal = null; return pecasLista(f); }
  const p = g.tem, n = g.gente.length, prox = p ? g.gente.find(x => x.ch !== hoje()) : null;
  return {compacta: true, faixa: `<button class="volta" data-a="pecLista">‹ ${esc(f.menu[2][0])}</button><p class="rot">${esc(gNome(g))}</p><p class="num txt">${p ? 'Chegou' : n === 1 ? '1 esperando' : n + ' esperando'}</p><p class="sub">${p ? esc(pNome(p)) + ' · ' + fmt(p.valor) + ' · em casa' + (n > 1 ? ' · ' + n + ' querem' : '') : 'quando a peça entrar em ' + esc(f.menu[2][0]) + ', eu aviso aqui'}</p>`,
    corpo: `<div class="lado">${g.gente.map((x, i) => `<section class="cartao" aria-label="${esc(x.nome)}"><h2>${esc(x.nome)}${n > 1 && i === 0 ? ' <span class="chip al">pediu primeiro</span>' : ''}</h2><p class="peq">${pediu(x)}${x.ch ? ' · avisei ' + (x.ch === hoje() ? 'hoje' : 'em ' + ddmm(x.ch)) : ''}</p>
        ${p ? `<p class="msg sep2">${esc(chegouMsg(x, p))}</p>${prox && prox.id === x.id ? '' : `<a class="sec larga" data-a="falAvisou" data-id="${esc(x.id)}" href="${esc(zap(x.tel, chegouMsg(x, p)))}" target="_blank" rel="noopener">${x.ch ? 'Avisar de novo' : 'Avisar ' + esc(primeiro(x.nome))}</a>`}
          <button class="sec larga" data-a="falSacola" data-id="${esc(x.id)}">${esc(primeiro(x.nome))} quer provar: montar a sacola</button>` : ''}
        <div class="doislinks"><button class="link" data-a="falEditar" data-id="${esc(x.id)}">Corrigir</button> <button class="link perigo" data-a="falTira" data-id="${esc(x.id)}">Não quer mais</button></div></section>`).join('')}</div>
      <div class="acoes">${prox ? `<a class="pri" data-a="falAvisou" data-id="${esc(prox.id)}" href="${esc(zap(prox.tel, chegouMsg(prox, p)))}" target="_blank" rel="noopener">Avisar ${esc(primeiro(prox.nome))} no WhatsApp</a>` : p ? `<button class="pri" data-a="pecLista">Voltar para ${esc(f.menu[2][0])}</button>` : `<button class="pri" data-a="falNovo" data-k="${esc(g.k)}">Anotar mais alguém</button>`}</div>`};
}

/* ---------- ações ---------- */
const paraInicio = msg => { ui.sac = null; ui.comb = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraPecas = msg => { ui.pec = null; ui.fal = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const lerPeca = (nome, tam, valor) => { const n = so(nome, 50), v = lerDin(valor); return !n ? 'Diga qual é a peça.' : v === null || !(v > 0) ? 'Diga o preço da peça.' : {nome: n, tam: so(tam, 8), valor: v}; };
Object.assign(A, {
  sacInicio: () => paraInicio(),
  sacMontar: () => { const s = st(); s.tela = 'montar'; s.form = {nome: '', tel: '', pecas: [], volta: 3, pn: '', pt: '', pv: ''}; ui.ocupado = true; L.render(); topo(); },
  sacPoe: el => { const s = st(); if (!s.form || s.form.pecas.length >= 30) return; s.form.pecas.push(el.dataset.id); redesenha(); },
  sacTira: el => { const s = st(); if (!s.form) return; s.form.pecas = s.form.pecas.filter(id => id !== el.dataset.id); redesenha(); },
  sacNova: () => {
    const f = L.ficha(), s = st(), fo = s.form; if (!fo) return; if (fo.pecas.length >= 30) return L.aviso('Cabe até 30 peças por sacola.');
    const p = lerPeca(fo.pn, fo.pt, fo.pv); if (typeof p === 'string') { const e = L.$(/qual/.test(p) ? '#sac-pn' : '#sac-pv'); if (e) e.focus(); return L.aviso(p); }
    const id = novoId('peca', f); itens.poe(id, 'peca', Object.assign({id, prof: f.id, st: 'e', sac: '', dia: '', pg: ''}, p)); fo.pecas.push(id); fo.pn = fo.pt = fo.pv = ''; redesenha(); const e = L.$('#sac-pn'); if (e) e.focus();
  },
  sacPrazo: el => { const s = st(); if (s.form) { s.form.volta = +el.dataset.n || 3; redesenha(); } },
  sacMandar: async () => {
    const f = L.ficha(), s = st(), fo = s.form; if (!fo || s.indo) return;
    const nome = so(fo.nome, 60), tel = lerTel(fo.tel), ps = fo.pecas.map(id => itens.pega(id)).filter(p => p && p.st === 'e');
    if (!nome) { const e = L.$('#sac-nome'); if (e) e.focus(); return L.aviso('Diga para quem é a sacola.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (!ps.length) return L.aviso('Ponha pelo menos uma peça na sacola.');
    const q = R.conhece(f, nome, tel), id = novoId('sac', f), cid = novoId('comb', f), volta = mais(hoje(), fo.volta);
    faltas(f).filter(x => chave(x.nome) === chave(q.nome) && ps.some(p => bate(x, p))).forEach(x => itens.tira(x.id));   // quem queria a peça e recebeu a sacola sai da lista de quem quer
    ps.forEach(p => itens.poe(p.id, 'peca', Object.assign({}, p, {st: 'r', sac: id})));
    itens.poe(cid, 'comb', {id: cid, prof: f.id, nome: q.nome, tel: q.tel, titulo: 'Sacola para provar: ' + nPecas(ps.length), itens: ps.map(p => [pNome(p), p.valor]), quando: 'devolver até ' + diaLongo(volta), sinal: 0, regras: f.comb.regras,
      assina: L.S.assina || (L.S.pix ? L.S.pix.nome : ''), versao: 0, link: '', segue: 'Segue a lista da sua sacola para provar, com ' + nPecas(ps.length) + ', para devolver até ' + diaLongo(volta)});
    itens.poe(id, 'sac', {id, prof: f.id, nome: q.nome, tel: q.tel, pecas: ps.map(p => p.id), volta, comb: cid, fim: null});
    s.tela = 'orc'; s.id = id; s.form = null; s.indo = true; ui.ocupado = false; C.u.mostra(cid, ['sacInicio', f.menu[0][0]]); ui.comb.indo = true; L.render(); topo();
    const n = await C.u.gerar(itens.pega(cid)); s.indo = false; if (ui.comb) ui.comb.indo = false; L.render(); if (n) L.aviso('Lista pronta. É só mandar.');
  },
  sacVer: el => { const s = st(); s.tela = 'ver'; s.id = el.dataset.id; s.apagar = false; L.render(); topo(); },
  sacLista: () => { const f = L.ficha(), s = st(), k = itens.pega(s.id); if (!k || !k.comb) return; s.tela = 'orc'; C.u.mostra(k.comb, ['sacInicio', f.menu[0][0]]); L.render(); topo(); },
  sacConf: el => { const s = st(); s.tela = 'conf'; s.id = el.dataset.id; s.conf = {ficou: {}, pago: 'p'}; L.render(); topo(); },
  sacFV: el => { const s = st(); if (!s.conf) return; s.conf.ficou[el.dataset.id] = el.dataset.v === '1'; redesenha(); },
  sacPago: el => { const s = st(); if (s.conf && /^[pxf]$/.test(el.dataset.p)) { s.conf.pago = el.dataset.p; redesenha(); } },
  sacFechar: () => {
    const f = L.ficha(), s = st(), k = itens.pega(s.id); if (!k || k.fim || !s.conf) return paraInicio();
    const ps = daSac(k), fi = ficou(s, k), t = soma(fi), pg = t ? s.conf.pago : '';
    ps.forEach(p => itens.poe(p.id, 'peca', Object.assign({}, p, s.conf.ficou[p.id] ? {st: 'v', dia: hoje(), pg} : {st: 'e', sac: '', dia: '', pg: ''})));
    const cob = t && pg !== 'p' ? R.criar(f, {nome: k.nome, tel: k.tel, valor: t, motivo: 'Sacola: ' + fi.map(p => p.nome).join(', '), dia: hoje()}) : '';
    itens.poe(k.id, 'sac', Object.assign({}, k, {fim: {dia: hoje(), ficou: fi.map(p => p.id), total: t, pago: pg, cob}}));
    if (pg === 'x') { ui.sac = null; ui.cob = {tela: 'ver', id: cob, form: null, apagar: false, emDin: false}; ui.tab = f.cob.tab; ui.ocupado = false; L.render(); topo(); return L.aviso('Sacola fechada. A cobrança com o Pix está pronta.'); }
    const esp = ps.filter(p => !s.conf.ficou[p.id] && querem(f, p).length).length, tem = esp ? ' Voltou peça que tem gente esperando: veja em ' + f.menu[2][0] + '.' : '';
    paraInicio(!t ? 'Sacola fechada. As peças voltaram para ' + f.menu[2][0] + '.' + tem : pg === 'f' ? 'Sacola fechada. ' + fmt(t) + ' entraram em ' + f.cob.titulo + '.' + tem : 'Sacola fechada. ' + fmt(t) + ' entram no fechar o dia de hoje.' + tem);
  },
  sacApagar: () => { st().apagar = true; redesenha(); }, sacApagarNao: () => { st().apagar = false; redesenha(); },
  sacApagarSim: () => { const s = st(), k = itens.pega(s.id); if (k) { daSac(k).forEach(p => itens.poe(p.id, 'peca', Object.assign({}, p, {st: 'e', sac: ''}))); itens.tira(k.id); } paraInicio('Sacola apagada. As peças voltaram para ' + L.ficha().menu[2][0] + '.'); },
  pecLista: () => paraPecas(),
  pecNova: () => { const s = sp(); s.tela = 'form'; s.id = null; s.form = {nome: '', tam: '', valor: ''}; ui.ocupado = true; L.render(); topo(); const e = L.$('#pec-nome'); if (e) e.focus(); },
  pecAbrir: el => { const s = sp(), p = itens.pega(el.dataset.id); if (!p) return; s.tela = 'form'; s.id = p.id; s.apagar = false; s.form = {nome: p.nome, tam: p.tam || '', valor: txtDin(p.valor)}; ui.ocupado = true; L.render(); topo(); },
  pecSalvar: () => {
    const f = L.ficha(), s = sp(), fo = s.form, p = lerPeca(fo.nome, fo.tam, fo.valor), ant = s.id && itens.pega(s.id); if (typeof p === 'string') { const e = L.$(/qual/.test(p) ? '#pec-nome' : '#pec-valor'); if (e) e.focus(); return L.aviso(p); }
    const id = s.id || novoId('peca', f); itens.poe(id, 'peca', Object.assign({id, prof: f.id, st: 'e', sac: '', dia: '', pg: ''}, ant, p)); const pc = itens.pega(id), qs = pc.st === 'e' ? querem(f, pc) : [];
    if (qs.length) { ui.pec = null; falAbre(gKey(qs[0])); L.aviso('Peça guardada. ' + (qs.length === 1 ? primeiro(qs[0].nome) + ' estava esperando por ela.' : qs.length + ' pessoas estavam esperando por ela.')); } else paraPecas('Peça guardada');
  },
  pecVendi: () => { const s = sp(), p = itens.pega(s.id); if (!p || p.st !== 'e') return; itens.poe(p.id, 'peca', Object.assign({}, p, {st: 'v', dia: hoje(), pg: 'p'})); paraPecas('Vendida. ' + fmt(p.valor) + ' entram no fechar o dia de hoje.'); },
  pecApagar: () => { sp().apagar = true; redesenha(); }, pecApagarNao: () => { sp().apagar = false; redesenha(); },
  pecApagarSim: () => { itens.tira(sp().id); paraPecas('Peça apagada'); }
});
// a peça nova da sacola: o que é digitado fica guardado sem refazer a tela; Enter no preço põe na sacola
document.addEventListener('input', ev => { const e = ev.target; if (e.dataset && e.dataset.g && ui.sac && ui.sac.form && /^sac-/.test(e.id)) ui.sac.form[e.dataset.g] = e.value; });
document.addEventListener('keydown', ev => { const e = ev.target; if (ev.key !== 'Enter' || !(e.dataset && e.dataset.g) || !/^sac-/.test(e.id)) return; ev.preventDefault(); if (e.id === 'sac-pv') A.sacNova(); else { const n = L.$(e.id === 'sac-pn' ? '#sac-pt' : '#sac-pv'); if (n) n.focus(); } });

// quem quer essa peça
const falAbre = k => { const s = sf(); s.tela = 'ver'; s.k = k; s.id = null; s.form = null; s.apagar = false; ui.pec = null; ui.ocupado = false; L.render(); topo(); };
Object.assign(A, {
  falVer: el => { const f = L.ficha(), k = el.dataset.k || el.dataset.id, i = f.menu.findIndex(m => m[4] === 'pecas'); if (i >= 0 && ui.tab !== i) A.tab({dataset: {i: String(i)}}); falAbre(k); },
  falVolta: () => falAbre(sf().k),
  falNovo: el => { const f = L.ficha(), s = sf(), g = el && el.dataset && el.dataset.k ? grupos(f).find(y => y.k === el.dataset.k) : null; s.tela = 'form'; s.k = g ? g.k : ''; s.id = null; s.apagar = false; s.form = {nome: '', tel: '', peca: g ? g.peca : '', tam: g ? g.tam : ''}; ui.ocupado = true; L.render(); topo(); const e = L.$('#fal-nome'); if (e) e.focus(); },
  falEditar: el => { const s = sf(), x = itens.pega(el.dataset.id); if (!x) return; s.tela = 'form'; s.id = x.id; s.apagar = false; s.form = {nome: x.nome, tel: x.tel ? telTxt(x.tel) : '', peca: x.peca, tam: x.tam || ''}; ui.ocupado = true; L.render(); topo(); },
  falSalvar: () => {
    const f = L.ficha(), s = sf(), fo = s.form; if (!fo) return; const nome = so(fo.nome, 60), tel = lerTel(fo.tel), escrita = so(fo.peca, 50), peca = pecas(f).map(p => p.nome).concat(faltas(f).map(y => y.peca)).find(n => chave(n) === chave(escrita)) || escrita, tam = so(fo.tam, 8).toUpperCase(), ant = s.id && itens.pega(s.id),   // a peça fica escrita como já está em Peças
       foco = id => { const e = L.$(id); if (e) e.focus(); };
    if (!nome) { foco('#fal-nome'); return L.aviso('Diga quem quer a peça.'); }
    if (tel === null) { foco('#fal-tel'); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    if (chave(peca).length < 3) { foco('#fal-peca'); return L.aviso('Diga qual é a peça.'); }
    if (!ant && faltas(f).length >= 200) return L.aviso('A lista está cheia. Tire quem não quer mais.');
    const q = R.conhece(f, nome, tel), id = ant ? ant.id : novoId('falta', f), x = Object.assign({id, prof: f.id, em: hoje(), ch: '', n: Math.max(Date.now(), ...faltas(f).map(y => (y.n || 0) + 1))}, ant, {nome: q.nome, tel: q.tel, peca, tam});
    itens.poe(id, 'falta', x); const g = grupos(f).find(y => y.k === gKey(x));
    if (g && g.tem) { falAbre(g.k); L.aviso('Essa peça está em casa: ' + pNome(g.tem) + '. Já dá para avisar ' + primeiro(q.nome) + '.'); } else { ui.fal = null; paraPecas(primeiro(q.nome) + ' fica anotada. Quando a peça chegar, eu aviso aqui.'); }
  },
  // o próprio botão abre o WhatsApp; aqui só fica anotado o dia do aviso
  falAvisou: el => { const x = itens.pega(el.dataset.id); if (!x) return; itens.poe(x.id, 'falta', Object.assign({}, x, {ch: hoje()})); setTimeout(() => { redesenha(); L.aviso('Anotado: ' + primeiro(x.nome) + ' foi avisada hoje.'); }, 400); },
  falTira: el => { const x = itens.pega(el.dataset.id); if (!x) return; itens.tira(x.id); redesenha(); L.aviso(primeiro(x.nome) + ' saiu da lista de quem quer esta peça.'); },
  falApagar: () => { sf().apagar = true; redesenha(); }, falApagarNao: () => { sf().apagar = false; redesenha(); },
  falApagarSim: () => { const s = sf(); if (s.id) itens.tira(s.id); if (s.k) falAbre(s.k); else { ui.fal = null; paraPecas('Pedido apagado'); } },
  // a cliente quer provar: a sacola já abre com o nome dela e a peça dentro
  falSacola: el => { const f = L.ficha(), x = itens.pega(el.dataset.id), g = x && grupos(f).find(y => y.k === gKey(x)), i = f.menu.findIndex(m => m[4] === 'sacolas'); if (!g || !g.tem || i < 0) return;
    ui.fal = null; ui.pec = null; ui.sac = {tela: 'montar', id: null, form: {nome: x.nome, tel: x.tel ? telTxt(x.tel) : '', pecas: [g.tem.id], volta: 3, pn: '', pt: '', pv: ''}, conf: null, apagar: false}; ui.tab = i; ui.ocupado = true; L.render(); topo(); }
});

return [
  {nome: 'sacolas', entrar: () => { ui.sac = null; },
    tela: f => { const s = st(); if (s.tela === 'orc') { if (ui.comb && ui.comb.volta && ui.comb.tela !== 'lista') return C.tela(f); s.tela = ''; ui.comb = null; }
      return s.tela === 'montar' && s.form ? montar(f) : s.tela === 'ver' ? ver(f) : s.tela === 'conf' && s.conf ? conferir(f) : inicio(f); },
    // para o fechar o dia: o que foi vendido hoje (peças) e o que já foi pago na hora
    doDia: (f, dia) => { if (f.id !== 'roupas') return null; const v = doProf('peca', f).filter(p => p.st === 'v' && p.dia === dia), ent = soma(v.filter(p => p.pg === 'p')); return {ent, qtd: v.length, txt: nPecas(v.length) + (v.length === 1 ? ' vendida' : ' vendidas') + (ent ? ' (' + fmt(ent) + ' já pagos)' : '')}; }},
  {nome: 'pecas', entrar: () => { ui.pec = null; ui.fal = null; }, u: {chegaram: f => grupos(f).filter(g => g.tem && g.gente.some(x => !x.ch))},
    tela: f => { const q = sf(); return q.tela === 'form' && q.form ? falForm(f) : q.tela === 'ver' ? falVer(f) : (sp().tela === 'form' && sp().form ? pecaForm : pecasLista)(f); }}
];
});

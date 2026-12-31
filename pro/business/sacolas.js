/* Lectnex Business · vendedor de roupas (Entrega 5, segunda parte): as sacolas que estão na rua para provar.
   Montar a sacola vira uma lista que a cliente aceita pelo link (o mesmo do combinado). Na devolução, um toque por peça:
   o que ficou vira venda (paga na hora, no Pix ou no fiado) e o que voltou retorna sozinho para Peças.
   Registros: 'peca' {nome, tam, valor, st: 'e' em casa | 'r' na rua | 'v' vendida, sac, dia, pg: 'p' pagou | 'x' Pix | 'f' fiado}
              'sac'  {nome, tel, pecas: [id], volta: dia, comb: id da lista enviada, fim: {dia, ficou: [id], total, pago, cob}} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaLongo, SEM} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo, zap, apagarBloco, ddmm} = R.u, C = L.mods.combinado;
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
  return {faixa: `<p class="rot">Na rua para provar</p><p class="num${ab.length ? '' : ' txt'}">${ab.length ? fmt(tudo) : 'Nenhuma sacola'}</p><p class="sub">${ab.length ? ab.length + (ab.length === 1 ? ' sacola · ' : ' sacolas · ') + nPecas(n) : 'Monte a primeira: a cliente recebe a lista e aceita pelo link.'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Sacolas na rua">${lista || `<p class="peq">Escolha as peças, diga para quem é e quando volta. Na devolução, um toque por peça: o que ficou vira venda ou fiado, o que voltou retorna para Peças.</p>`}</section>
      ${atras ? `<section class="cartao" aria-label="Sacola atrasada"><div class="lin sep"><span><b>${esc(primeiro(atras.nome))} está atrasada</b><small>mensagem pronta, com a lista das ${nPecas(daSac(atras).length)}</small></span><a class="sec" href="${esc(zap(atras.tel, lembrete(atras)))}" target="_blank" rel="noopener">Lembrar</a></div></section>` : ''}</div>
      <div class="acoes">${venc.length ? `<button class="pri" data-a="sacConf" data-id="${esc(venc[0].id)}">${esc(primeiro(venc[0].nome))} devolveu: conferir as peças</button><button class="hoje" data-a="sacMontar"><span>Nova cliente quer provar?</span><b>Montar sacola ›</b></button>` : `<button class="pri" data-a="sacMontar">Montar sacola</button>${L.tira(f)}`}</div>`};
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
    corpo: `<div class="lado"><section class="cartao" aria-label="Em casa"><h2>Em casa</h2>${casa.map(p => lin(p, p.tam ? 'tamanho ' + p.tam : 'sem tamanho')).join('') || '<p class="peq">Ponha as peças aqui, ou direto ao montar uma sacola. Cada uma mostra se está em casa, na rua ou vendida.</p>'}</section>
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

/* ---------- ações ---------- */
const paraInicio = msg => { ui.sac = null; ui.comb = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const paraPecas = msg => { ui.pec = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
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
    paraInicio(!t ? 'Sacola fechada. As peças voltaram para ' + f.menu[2][0] + '.' : pg === 'f' ? 'Sacola fechada. ' + fmt(t) + ' entraram em ' + f.cob.titulo + '.' : 'Sacola fechada. ' + fmt(t) + ' entram no fechar o dia de hoje.');
  },
  sacApagar: () => { st().apagar = true; redesenha(); }, sacApagarNao: () => { st().apagar = false; redesenha(); },
  sacApagarSim: () => { const s = st(), k = itens.pega(s.id); if (k) { daSac(k).forEach(p => itens.poe(p.id, 'peca', Object.assign({}, p, {st: 'e', sac: ''}))); itens.tira(k.id); } paraInicio('Sacola apagada. As peças voltaram para ' + L.ficha().menu[2][0] + '.'); },
  pecLista: () => paraPecas(),
  pecNova: () => { const s = sp(); s.tela = 'form'; s.id = null; s.form = {nome: '', tam: '', valor: ''}; ui.ocupado = true; L.render(); topo(); const e = L.$('#pec-nome'); if (e) e.focus(); },
  pecAbrir: el => { const s = sp(), p = itens.pega(el.dataset.id); if (!p) return; s.tela = 'form'; s.id = p.id; s.apagar = false; s.form = {nome: p.nome, tam: p.tam || '', valor: txtDin(p.valor)}; ui.ocupado = true; L.render(); topo(); },
  pecSalvar: () => {
    const f = L.ficha(), s = sp(), fo = s.form, p = lerPeca(fo.nome, fo.tam, fo.valor), ant = s.id && itens.pega(s.id); if (typeof p === 'string') { const e = L.$(/qual/.test(p) ? '#pec-nome' : '#pec-valor'); if (e) e.focus(); return L.aviso(p); }
    const id = s.id || novoId('peca', f); itens.poe(id, 'peca', Object.assign({id, prof: f.id, st: 'e', sac: '', dia: '', pg: ''}, ant, p)); paraPecas('Peça guardada');
  },
  pecVendi: () => { const s = sp(), p = itens.pega(s.id); if (!p || p.st !== 'e') return; itens.poe(p.id, 'peca', Object.assign({}, p, {st: 'v', dia: hoje(), pg: 'p'})); paraPecas('Vendida. ' + fmt(p.valor) + ' entram no fechar o dia de hoje.'); },
  pecApagar: () => { sp().apagar = true; redesenha(); }, pecApagarNao: () => { sp().apagar = false; redesenha(); },
  pecApagarSim: () => { itens.tira(sp().id); paraPecas('Peça apagada'); }
});
// a peça nova da sacola: o que é digitado fica guardado sem refazer a tela; Enter no preço põe na sacola
document.addEventListener('input', ev => { const e = ev.target; if (e.dataset && e.dataset.g && ui.sac && ui.sac.form && /^sac-/.test(e.id)) ui.sac.form[e.dataset.g] = e.value; });
document.addEventListener('keydown', ev => { const e = ev.target; if (ev.key !== 'Enter' || !(e.dataset && e.dataset.g) || !/^sac-/.test(e.id)) return; ev.preventDefault(); if (e.id === 'sac-pv') A.sacNova(); else { const n = L.$(e.id === 'sac-pn' ? '#sac-pt' : '#sac-pv'); if (n) n.focus(); } });

return [
  {nome: 'sacolas', entrar: () => { ui.sac = null; },
    tela: f => { const s = st(); if (s.tela === 'orc') { if (ui.comb && ui.comb.volta && ui.comb.tela !== 'lista') return C.tela(f); s.tela = ''; ui.comb = null; }
      return s.tela === 'montar' && s.form ? montar(f) : s.tela === 'ver' ? ver(f) : s.tela === 'conf' && s.conf ? conferir(f) : inicio(f); },
    // para o fechar o dia: o que foi vendido hoje (peças) e o que já foi pago na hora
    doDia: (f, dia) => { if (f.id !== 'roupas') return null; const v = doProf('peca', f).filter(p => p.st === 'v' && p.dia === dia), ent = soma(v.filter(p => p.pg === 'p')); return {ent, qtd: v.length, txt: nPecas(v.length) + (v.length === 1 ? ' vendida' : ' vendidas') + (ent ? ' (' + fmt(ent) + ' já pagos)' : '')}; }},
  {nome: 'pecas', entrar: () => { ui.pec = null; }, tela: f => (sp().tela === 'form' && sp().form ? pecaForm : pecasLista)(f)}
];
});

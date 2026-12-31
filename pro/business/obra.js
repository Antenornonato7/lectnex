/* Lectnex Business · pedreiro (Entrega 5, segunda parte): a obra por etapa, com foto e cobrança.
   Cada obra tem as etapas com o valor de cada uma. Etapa pronta: a cobrança sai com a mensagem, o Pix e as fotos.
   "Recebi" marca a etapa como paga, lança no fechar o dia (pela cobrança) e a próxima etapa vira a de agora.
   FOTOS: ficam só neste aparelho (banco do navegador), nunca sobem para a conta e não entram no arquivo de "baixar meus dados".
   São da obra, não de pessoas, e cada uma pode ser apagada. Apagar a obra ou apagar tudo leva as fotos junto.
   Registro: 'obra' {titulo, nome, tel, etapas: [{id, n, v, s: 0 a fazer | 1 cobrada | 2 paga, cob, feito}]} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo, zap, apagarBloco, copiar, pixCola, ddmm} = R.u;
const st = () => ui.obr || (ui.obr = {tela: '', id: null, et: 0, foto: null, form: null, apagar: false});
ESTADOS.obr = () => ui.obr;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const obras = f => doProf('obra', f).filter(o => o.titulo && Array.isArray(o.etapas) && o.etapas.length).sort((a, b) => (b.upd || 0) - (a.upd || 0));
const atual = f => { const s = st(), os = obras(f); return os.find(o => o.id === s.id) || os[0] || null; };
const paga = e => e.s === 2 || !!(e.cob && (itens.pega(e.cob) || {}).pago);
const cobrada = e => !paga(e) && e.s === 1;
const agora = o => { const i = o.etapas.findIndex(e => !paga(e)); return i; };          // a etapa de agora: a primeira ainda não paga (-1: obra paga)
const total = o => o.etapas.reduce((t, e) => t + (e.v || 0), 0);
const recebido = o => o.etapas.filter(paga).reduce((t, e) => t + (e.v || 0), 0);
const guarda = (o, muda) => itens.poe(o.id, 'obra', Object.assign({}, o, muda));
const muda = (o, i, m) => guarda(o, {etapas: o.etapas.map((e, k) => k === i ? Object.assign({}, e, m) : e)});
const primeiro = nome => (nome || '').split(' ')[0];

/* ---------- fotos: só neste aparelho ----------
   Guardadas como bytes (e não como Blob): o Safari recusa Blob no banco do navegador em aba anônima. */
const FOTOS = {}, LIDAS = new Set(); let bd = null;
const abre = () => bd || (bd = new Promise((ok, erro) => { const r = indexedDB.open('lectnexbusiness-fotos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('fotos', {keyPath: 'id'}).createIndex('obra', 'obra'); }; r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }));
const banco = async (modo, fn) => { const d = await abre(); return new Promise((ok, erro) => { const t = d.transaction('fotos', modo), q = fn(t.objectStore('fotos')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => erro(t.error); }); };
const fotosDe = (o, e) => (FOTOS[o.id] || []).filter(x => !e || x.etapa === e.id);
function carrega(o) {   // lê as fotos da obra uma vez e refaz a tela quando chegam
  if (LIDAS.has(o.id) || L.VER) return; LIDAS.add(o.id);
  banco('readonly', s => s.index('obra').getAll(o.id)).then(l => { FOTOS[o.id] = (l || []).sort((a, b) => a.id < b.id ? -1 : 1).map(x => ({id: x.id, etapa: x.etapa, dia: x.dia, url: URL.createObjectURL(new Blob([x.buf], {type: x.tipo || 'image/jpeg'}))})); if (FOTOS[o.id].length && !ui.ocupado) redesenha(); }).catch(() => { FOTOS[o.id] = []; });
}
async function reduz(arq) {   // a foto é guardada menor (até 1280 px), para caber muitas no aparelho
  try { const b = await createImageBitmap(arq), k = Math.min(1, 1280 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const j = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82)); if (j) return j; } catch (e) {}
  return arq.size <= 4e6 ? arq : null;
}
async function poeFoto(o, e, arq) {
  if (L.VER) return L.aviso('Só olhando: a foto não é guardada.');
  if (!/^image\//.test(arq.type || '')) return L.aviso('Escolha uma foto.');
  if (fotosDe(o, e).length >= 12) return L.aviso('Cabem até 12 fotos por etapa.');
  const blob = await reduz(arq); if (!blob) return L.aviso('Não consegui ler esta foto. Tente outra.');
  const x = {id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), obra: o.id, etapa: e.id, dia: hoje(), tipo: blob.type || 'image/jpeg', buf: null};
  try { x.buf = await blob.arrayBuffer(); await banco('readwrite', s => s.put(x)); } catch (er) { return L.aviso('Não consegui guardar a foto neste aparelho.'); }
  (FOTOS[o.id] = FOTOS[o.id] || []).push({id: x.id, etapa: x.etapa, dia: x.dia, url: URL.createObjectURL(blob)}); redesenha(); L.aviso('Foto guardada neste aparelho');
}
async function tiraFotos(o, ids) { const l = (FOTOS[o.id] || []).filter(x => !ids || ids.includes(x.id)); try { await banco('readwrite', s => { l.forEach(x => s.delete(x.id)); }); } catch (e) {} l.forEach(x => URL.revokeObjectURL(x.url)); FOTOS[o.id] = (FOTOS[o.id] || []).filter(x => !l.includes(x)); }
// a foto como o PDF aceita: JPEG. As guardadas já são; uma que não seja é convertida na hora
async function paraJpeg(x) { const b = new Uint8Array(x.buf); if (window.LX_PDF.jpeg(b)) return b;
  try { const bm = await createImageBitmap(new Blob([x.buf], {type: x.tipo || 'image/jpeg'})), c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0);
    const j = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82)), n = j && new Uint8Array(await j.arrayBuffer()); return n && window.LX_PDF.jpeg(n) ? n : null; } catch (e) { return null; } }
const podeMandarFoto = () => { try { return !!(navigator.canShare && navigator.share && navigator.canShare({files: [new File(['x'], 'obra.jpg', {type: 'image/jpeg'})]})); } catch (e) { return false; } };
const grade = (o, e, i, pode) => { const fs = fotosDe(o, e); return `<div class="fotos">${fs.map(x => `<button class="ft" data-a="obrFoto" data-id="${esc(x.id)}" style="background-image:url(${x.url})" aria-label="Foto de ${ddmm(x.dia)}: abrir"><span>${x.dia === hoje() ? 'Hoje' : ddmm(x.dia)}</span></button>`).join('')}${pode && fs.length < 12 ? `<label class="ft mais">+ Foto<input type="file" accept="image/*" class="obr-arq" data-et="${i}" hidden></label>` : ''}</div>`; };

/* ---------- a cobrança da etapa ---------- */
function mensagem(o, i) { const e = o.etapas[i], nf = fotosDe(o, e).length, p = L.S.pix;
  return `Oi, ${primeiro(o.nome) || 'tudo bem'}! Terminei a etapa ${i + 1} (${e.n}) de ${o.titulo}.${nf ? (nf === 1 ? ' Segue 1 foto' : ' Seguem ' + nf + ' fotos') + ' de como ficou.' : ''}${e.feito ? '\nFeito: ' + e.feito + '.' : ''}\nEtapa ${i + 1} de ${o.etapas.length}: ${fmt(e.v)}.${p ? '\nMeu Pix: ' + p.chave + ' (' + p.nome + ')' : ''}`; }
function marcaCobrada(f, o, i) { const e = o.etapas[i]; if (paga(e)) return; const ja = e.cob && itens.pega(e.cob);
  const cob = ja && !ja.pago ? e.cob : R.criar(f, {nome: o.nome || o.titulo, tel: o.tel, valor: e.v, motivo: o.titulo + ' · etapa ' + (i + 1) + ': ' + e.n, dia: hoje()}); muda(o, i, {s: 1, cob}); }

/* ---------- telas ---------- */
function obraForm(f, primeira) {
  const s = st(), fo = s.form, ant = s.id && s.tela === 'acertar' ? itens.pega(s.id) : null, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: !primeira, faixa: `${primeira ? '' : `<button class="volta" data-a="obrInicio">‹ ${esc(f.menu[0][0])}</button>`}<p class="rot">${primeira ? 'Sua obra' : ant ? 'Acertar a obra' : 'Obra nova'}</p><p class="num txt">${primeira ? 'Dois minutos' : esc(so(fo.titulo, 24)) || 'Qual é a obra?'}</p><p class="sub">${primeira ? 'Diga a obra e as etapas com o valor de cada uma. A cobrança de cada etapa sai pronta.' : 'as etapas, na ordem em que acontecem'}</p>${primeira ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A obra"><datalist id="obr-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('obr', 'titulo', 'Qual é a obra', fo.titulo, {txt: 1, ex: 'Banheiro da Dona Vera'})}${campo('obr', 'nome', 'Cliente', fo.nome, {txt: 1, lista: 'obr-nomes'})}${campo('obr', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="Etapas"><h2>Etapas e o valor de cada uma</h2>${Array.from({length: fo.linhas}, (_, i) => { const tr = ant && ant.etapas[i] && (paga(ant.etapas[i]) || cobrada(ant.etapas[i])); return `<div class="dois"><label>Etapa ${i + 1}${tr ? ' · já cobrada' : ''}<input id="obr-n${i}" data-f="n${i}" autocomplete="off" enterkeyhint="next" value="${esc(fo['n' + i] || '')}" placeholder="${['Demolição', 'Hidráulica', 'Revestimento', 'Louças e metais', 'Acabamento'][i] || 'Etapa'}"${tr ? ' disabled' : ''}></label><label>Valor<input id="obr-v${i}" data-f="v${i}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(fo['v' + i] || '')}" placeholder="${['800', '1200', '1500', '1300', '1100'][i] || '0'}"${tr ? ' disabled' : ''}></label></div>`; }).join('')}
        ${fo.linhas < 12 ? '<button class="sec larga" data-a="obrLinha">+ Mais uma etapa</button>' : ''}<p class="peq nota">Cada etapa é cobrada quando fica pronta. Linha em branco não entra.</p></section></div>
      <div class="acoes"><button class="pri" data-a="obrSalvar">${ant ? 'Guardar a obra' : 'Guardar e abrir a obra'}</button>${primeira ? L.tira(f) : ''}</div>`};
}
function inicio(f) {
  const os = obras(f), o = atual(f);
  if (!o) { const s = st(); if (!s.form || s.tela !== 'nova') { s.tela = 'nova'; s.id = null; s.form = {titulo: '', nome: '', tel: '', linhas: 4}; ui.ocupado = true; } return obraForm(f, true); }
  carrega(o); const i = agora(o), e = o.etapas[i], rec = recebido(o), tot = total(o), falta = os.reduce((t, x) => t + total(x) - recebido(x), 0), nf = e ? fotosDe(o, e).length : 0;
  const linha = (x, k) => { const pg = paga(x), cb = cobrada(x), fs = fotosDe(o, x).length, ag = k === i;
    return `<button class="etapa${pg ? ' ok' : ag ? ' agora' : ''}" data-a="obrEtapa" data-i="${k}"><i class="n">${pg ? '✓' : k + 1}</i><span><b>${esc(x.n)}</b><small class="peq">${ag && fs ? fotosDe(o, x).slice(0, 3).map(y => `<i class="mini" style="background-image:url(${y.url})"></i>`).join('') : ''}${[fs ? fs + (fs === 1 ? ' foto' : ' fotos') : '', pg ? 'paga' : cb ? 'cobrada, falta receber' : ag && !fs ? 'em andamento' : ''].filter(Boolean).join(' · ')}</small></span>${ag ? `<span class="chip al">${cb ? 'receber' : 'cobrar'} ${fmt(x.v)}</span>` : `<span class="v">${fmt(x.v)}</span>`}</button>`; };
  return {faixa: `<p class="rot">${esc(o.titulo)}</p><p class="num txt">${e ? 'Etapa ' + (i + 1) + ' de ' + o.etapas.length : 'Obra paga'}</p><p class="sub">${e ? esc(e.n) + (cobrada(e) ? ': cobrada, falta receber' : ': quando ficar pronta, é só cobrar') : fmt(tot) + ' recebidos nas ' + o.etapas.length + ' etapas'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Etapas da obra"><div class="recebido"><span>Recebido <b>${fmt(rec)}</b> de ${fmt(tot)}</span><b>${tot ? Math.round(rec / tot * 100) : 0}%</b></div><div class="prog" role="img" aria-label="${tot ? Math.round(rec / tot * 100) : 0}% recebido"><i style="width:${tot ? (rec / tot * 100).toFixed(1) : 0}%"></i></div>
        <div class="etapas">${o.etapas.map(linha).join('')}</div>${e && cobrada(e) ? '<button class="link" data-a="obrCobrar">Mandar a cobrança de novo</button>' : ''}</section></div>
      <div class="acoes">${!e ? '<button class="pri" data-a="obrNova">Obra nova</button>' : cobrada(e) ? `<button class="pri" data-a="obrRecebi">Recebi a etapa ${i + 1} · ${fmt(e.v)}</button>` : `<button class="pri" data-a="obrCobrar">Cobrar a etapa ${i + 1}${nf ? ' com as fotos' : ''}</button>`}
        <button class="hoje" data-a="obrLista"><span>${os.length > 1 ? os.length + ' obras · falta receber ' + fmt(falta) : 'Falta receber nesta obra: ' + fmt(falta)}</span><b>${os.length > 1 ? 'Trocar' : 'Obras'} ›</b></button></div>`};
}
function etapa(f) {
  const s = st(), o = atual(f), e = o && o.etapas[s.et]; if (!e) { s.tela = ''; return inicio(f); }
  carrega(o); const pg = paga(e), cb = cobrada(e);
  return {compacta: true, faixa: `<button class="volta" data-a="obrInicio">‹ ${esc(o.titulo)}</button><p class="rot">Etapa ${s.et + 1} · ${esc(e.n)}</p><p class="num">${fmt(e.v)}</p><p class="sub">${pg ? 'paga' : cb ? 'cobrada, falta receber' : s.et === agora(o) ? 'em andamento' : 'ainda não começou'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Fotos da etapa"><h2>Fotos da etapa</h2>${grade(o, e, s.et, true)}
        <p class="peq nota">Fotografe só a obra, sem pessoas. As fotos ficam neste aparelho e dá para apagar.</p></section>
      <section class="cartao" aria-label="O que foi feito"><label class="campo g t">O que foi feito<small>vai na mensagem da cobrança</small><input id="obr-feito" autocomplete="off" enterkeyhint="done" maxlength="120" value="${esc(e.feito || '')}" placeholder="parede do box, piso e rejunte"></label></section></div>
      <div class="acoes">${pg ? '<button class="pri" data-a="obrInicio">Voltar para a obra</button>' : cb ? `<button class="pri" data-a="obrRecebi" data-i="${s.et}">Recebi esta etapa · ${fmt(e.v)}</button>` : `<button class="pri" data-a="obrCobrar" data-i="${s.et}">Etapa pronta: cobrar</button>`}</div>`};
}
function cobrar(f) {
  const s = st(), o = atual(f), e = o && o.etapas[s.et]; if (!e || paga(e)) { s.tela = ''; return inicio(f); }
  carrega(o); const fs = fotosDe(o, e), msg = mensagem(o, s.et), depois = total(o) - recebido(o) - e.v, prox = o.etapas[s.et + 1], comFoto = fs.length && podeMandarFoto();
  return {compacta: true, faixa: `<button class="volta" data-a="obrInicio">‹ ${esc(o.titulo)}</button><p class="rot">${esc(primeiro(o.nome) || 'Cliente')} · etapa ${s.et + 1} de ${o.etapas.length}</p><p class="num">${fmt(e.v)}</p><p class="sub">${depois > 0 ? 'depois desta, falta receber ' + fmt(depois) : 'é a última cobrança desta obra'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta</h2><p class="msg" id="obr-msg">${esc(msg)}</p>${fs.length ? `<div class="fotos peqs">${fs.slice(0, 6).map(x => `<i class="ft" style="background-image:url(${x.url})"></i>`).join('')}</div>` : ''}
        ${L.S.pix ? '<button class="sec larga" data-a="obrPix">Copiar o Pix copia e cola</button>' : `<p class="peq nota">Cadastre o seu Pix em ${esc((f.menu.find(m => m[4] === 'receber') || ['Receber'])[0])} para ele ir na mensagem.</p>`}
        ${fs.length && !comFoto ? '<p class="peq nota">Neste aparelho as fotos não vão junto com a mensagem: mande o texto e anexe as fotos na conversa.</p>' : ''}</section>
      <section class="cartao" aria-label="Quando pagar"><h2>Quando ${esc(primeiro(o.nome) || 'o cliente')} pagar</h2><ul class="ck feito"><li>Um toque em “Recebi” e a etapa fica paga</li><li>Os ${fmt(e.v)} entram no fechar o dia</li>${prox ? `<li>A etapa ${s.et + 2}, ${esc(prox.n)}, vira a de agora</li>` : '<li>A obra fica toda paga</li>'}</ul></section></div>
      <div class="acoes">${comFoto ? '<button class="pri" data-a="obrMandar">Mandar no WhatsApp com as fotos</button>' : `<a class="pri" data-a="obrCobrada" href="${esc(zap(o.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a>`}</div>`};
}
function fotoTela(f, fundo) {
  const s = st(), o = atual(f), x = o && (FOTOS[o.id] || []).find(y => y.id === s.foto); if (!x) { s.foto = null; return (fundo || (s.tela === 'etapa' ? etapa : inicio))(f); }
  const i = o.etapas.findIndex(e => e.id === x.etapa);
  return {compacta: true, faixa: `<button class="volta" data-a="obrFotoSai">‹ Voltar</button><p class="rot">${esc(o.titulo)}</p><p class="num txt">${i >= 0 ? esc(o.etapas[i].n) : 'Foto'}</p><p class="sub">foto de ${ddmm(x.dia)} · só neste aparelho</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Foto"><img class="fotona" src="${x.url}" alt="Foto da obra, etapa ${i + 1}">${apagarBloco(s, 'esta foto', 'obrFotoApagar')}</section></div><div class="acoes"><button class="pri" data-a="obrFotoSai">Voltar</button></div>`};
}
function lista(f) {
  const s = st(), os = obras(f), at = atual(f);
  return {compacta: true, faixa: `<button class="volta" data-a="obrInicio">‹ ${esc(f.menu[0][0])}</button><p class="rot">Falta receber ${os.length === 1 ? 'nesta obra' : 'nas ' + os.length + ' obras'}</p><p class="num">${fmt(os.reduce((t, x) => t + total(x) - recebido(x), 0))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Obras">${os.map(x => { const i = agora(x); return `<button class="lin dia" data-a="obrAbrir" data-id="${esc(x.id)}"><span><b>${esc(x.titulo)}</b><small>${i < 0 ? 'paga' : 'etapa ' + (i + 1) + ' de ' + x.etapas.length}${at && x.id === at.id ? ' · aberta' : ''}</small></span><span class="v">${i < 0 ? fmt(total(x)) : 'falta ' + fmt(total(x) - recebido(x))} ›</span></button>`; }).join('')}
        ${at ? `<button class="sec larga" data-a="obrAcertar">Acertar a obra aberta</button>${apagarBloco(s, 'a obra ' + at.titulo + ', com as fotos', 'obrApagar')}` : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="obrNova">Obra nova</button></div>`};
}
function galeria(f) {   // aba Fotos: as fotos da obra aberta, etapa por etapa
  const o = atual(f); if (!o) return {faixa: `<p class="rot">${esc(f.menu[1][0])}</p><p class="num txt">Nenhuma obra</p><p class="sub">Abra a primeira obra e as fotos de cada etapa aparecem aqui.</p>${svg(f.menu[1][1], 'motivo')}`, corpo: `<div class="acoes"><button class="pri" data-a="obrParaObra">Abrir a obra</button></div>`};
  carrega(o); const n = fotosDe(o).length;
  return {faixa: `<p class="rot">${esc(o.titulo)}</p><p class="num">${n}</p><p class="sub">${n === 1 ? 'foto' : 'fotos'} · só neste aparelho</p>${svg(f.menu[1][1], 'motivo')}`,
    corpo: `<div class="lado">${o.etapas.map((e, i) => `<section class="cartao" aria-label="Etapa ${i + 1}"><h2>${i + 1}. ${esc(e.n)}${paga(e) ? ' <span class="chip ok">paga</span>' : ''}</h2>${grade(o, e, i, true)}</section>`).join('')}
      <section class="cartao" aria-label="Sobre as fotos"><p class="peq">Fotografe só a obra, sem pessoas. As fotos não sobem para a conta: ficam neste aparelho, e cada uma pode ser apagada.</p>
        ${n ? '<p class="peq nota">O álbum é um PDF montado aqui mesmo, com as fotos e o que foi feito em cada etapa. Você escolhe para quem mandar.</p>' : ''}</section></div>
      <div class="acoes">${n ? `<button class="pri" data-a="obrAlbum">Fazer o álbum da obra${o.nome ? ' para ' + esc(primeiro(o.nome)) : ''}</button>` : '<button class="pri" data-a="obrParaObra">Voltar para a obra</button>'}</div>`};
}

/* ---------- ações ---------- */
const paraInicio = msg => { const s = st(); s.tela = ''; s.form = null; s.foto = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const indice = el => { const s = st(), o = atual(L.ficha()); if (el && el.dataset && el.dataset.i != null) s.et = +el.dataset.i || 0; else if (o && s.tela !== 'etapa' && s.tela !== 'cobrar') s.et = Math.max(0, agora(o)); return s.et; };
Object.assign(A, {
  obrInicio: () => paraInicio(),
  obrParaObra: () => { ui.tab = 0; paraInicio(); },
  obrNova: () => { const s = st(); s.tela = 'nova'; s.id = null; s.form = {titulo: '', nome: '', tel: '', linhas: 4}; ui.ocupado = true; L.render(); topo(); const e = L.$('#obr-titulo'); if (e) e.focus(); },
  obrAcertar: () => { const f = L.ficha(), s = st(), o = atual(f); if (!o) return; s.tela = 'acertar'; s.id = o.id; s.form = {titulo: o.titulo, nome: o.nome || '', tel: o.tel || '', linhas: Math.min(12, o.etapas.length + 1)};
    o.etapas.forEach((e, i) => { s.form['n' + i] = e.n; s.form['v' + i] = txtDin(e.v); }); ui.ocupado = true; L.render(); topo(); },
  obrLinha: () => { const fo = st().form; if (fo && fo.linhas < 12) { fo.linhas++; redesenha(); const e = L.$('#obr-n' + (fo.linhas - 1)); if (e) e.focus(); } },
  obrSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, ant = s.tela === 'acertar' && s.id ? itens.pega(s.id) : null, titulo = so(fo.titulo, 60), nome = so(fo.nome, 60), tel = lerTel(fo.tel), etapas = [];
    if (!titulo) { const e = L.$('#obr-titulo'); if (e) e.focus(); return L.aviso('Diga qual é a obra.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    for (let i = 0; i < fo.linhas; i++) { const n = so(fo['n' + i], 40), v = lerDin(fo['v' + i] || ''), velha = ant && ant.etapas[i]; if (!n && !(fo['v' + i] || '').trim() && !velha) continue;
      if (!n || v === null || !(v > 0)) { const e = L.$(!n ? '#obr-n' + i : '#obr-v' + i); if (e) e.focus(); return L.aviso(!n ? 'Diga o nome da etapa ' + (i + 1) + '.' : 'Diga o valor da etapa ' + (i + 1) + ', só com números e vírgula.'); }
      etapas.push(velha ? Object.assign({}, velha, paga(velha) || cobrada(velha) ? {} : {n, v}) : {id: 'e' + Date.now().toString(36) + i, n, v, s: 0, cob: '', feito: ''}); }
    if (!etapas.length) { const e = L.$('#obr-n0'); if (e) e.focus(); return L.aviso('Diga pelo menos uma etapa e o valor.'); }
    const q = nome ? R.conhece(f, nome, tel) : {nome: '', tel: tel || ''}, id = ant ? ant.id : novoId('obra', f);
    itens.poe(id, 'obra', Object.assign({id, prof: f.id}, ant, {titulo, nome: q.nome, tel: q.tel, etapas})); s.id = id; paraInicio(ant ? 'Obra guardada' : 'Obra aberta. Etapa pronta, é só cobrar.');
  },
  obrAbrir: el => { st().id = el.dataset.id; paraInicio(); },
  obrLista: () => { const s = st(); s.tela = 'lista'; s.apagar = false; L.render(); topo(); },
  obrEtapa: el => { const s = st(); s.et = +el.dataset.i || 0; s.tela = 'etapa'; s.foto = null; L.render(); topo(); },
  obrCobrar: el => { const s = st(); indice(el); s.tela = 'cobrar'; s.foto = null; ui.ocupado = false; L.render(); topo(); },
  obrPix: () => { const o = atual(L.ficha()), e = o && o.etapas[st().et]; if (e && L.S.pix) copiar(pixCola(L.S.pix, e.v), 'Pix copia e cola copiado, já com o valor'); },
  // sem fotos (ou em aparelho que não manda foto junto): o próprio botão abre o WhatsApp; aqui só fica anotado que foi cobrada
  obrCobrada: () => { const f = L.ficha(), s = st(), o = atual(f); if (!o || !o.etapas[s.et]) return; marcaCobrada(f, o, s.et); setTimeout(() => paraInicio('Cobrança anotada em ' + (f.menu.find(m => m[4] === 'receber') || ['Receber'])[0] + '. Quando pagar, toque em Recebi.'), 400); },
  obrMandar: async () => {
    const f = L.ficha(), s = st(), o = atual(f), e = o && o.etapas[s.et]; if (!e || s.indo) return; s.indo = true;
    const msg = mensagem(o, s.et).replace(/\u00A0/g, ' ');
    try { const ids = fotosDe(o, e).slice(0, 6).map(x => x.id), l = await banco('readonly', st2 => st2.index('obra').getAll(o.id)), arqs = (l || []).filter(x => ids.includes(x.id)).map((x, k) => new File([x.buf], 'etapa-' + (s.et + 1) + '-foto-' + (k + 1) + '.jpg', {type: x.tipo || 'image/jpeg'}));
      try { await navigator.clipboard.writeText(msg); } catch (er) {}
      await navigator.share({files: arqs, text: msg}); marcaCobrada(f, o, s.et); s.indo = false; paraInicio('Cobrança anotada. A mensagem também foi copiada: se não aparecer junto das fotos, é só colar.');
    } catch (er) { s.indo = false; if (er && er.name === 'AbortError') return; L.aviso('Não consegui abrir o envio com fotos. Mande o texto e anexe as fotos na conversa.'); window.open(zap(o.tel, msg), '_blank', 'noopener'); marcaCobrada(f, o, s.et); paraInicio(); }
  },
  obrRecebi: el => { const f = L.ficha(), s = st(), o = atual(f); if (!o) return; const i = indice(el), e = o.etapas[i]; if (!e || paga(e)) return paraInicio();
    let c = e.cob && itens.pega(e.cob); if (!c) { const id = R.criar(f, {nome: o.nome || o.titulo, tel: o.tel, valor: e.v, motivo: o.titulo + ' · etapa ' + (i + 1) + ': ' + e.n, dia: hoje()}); c = itens.pega(id); }
    itens.poe(c.id, 'cob', Object.assign({}, c, {pago: true, pagoDia: hoje()})); muda(o, i, {s: 2, cob: c.id});
    const d = itens.pega(o.id), p = agora(d); paraInicio(p < 0 ? 'Recebido. A obra está toda paga.' : 'Recebido. ' + fmt(e.v) + ' entram no fechar o dia; agora é a etapa ' + (p + 1) + '.'); },
  // o álbum: um PDF com as fotos e o que foi feito em cada etapa, montado no aparelho
  obrAlbum: async () => {
    const f = L.ficha(), s = st(), o = atual(f); if (!o || s.indo || !window.LX_PDF) return; s.indo = true; L.aviso('Montando o álbum…');
    try {
      const l = ((await banco('readonly', b => b.index('obra').getAll(o.id))) || []).sort((a, b) => a.id < b.id ? -1 : 1), data = d => ddmm(d) + '/' + d.slice(0, 4), partes = [];
      for (let i = 0; i < o.etapas.length; i++) { const e = o.etapas[i], fs = l.filter(x => x.etapa === e.id), bs = []; if (!fs.length && !e.feito) continue;
        for (const x of fs) { const b = await paraJpeg(x); if (b) bs.push(b); }
        const ds = fs.map(x => x.dia).filter(Boolean).sort(), quando = ds.length ? 'Fotos de ' + data(ds[0]) + (ds[ds.length - 1] !== ds[0] ? ' a ' + data(ds[ds.length - 1]) : '') : '';
        partes.push({titulo: 'Etapa ' + (i + 1) + ' de ' + o.etapas.length + ': ' + e.n, textos: [e.feito ? 'Feito: ' + e.feito + (/[.!?]$/.test(e.feito) ? '' : '.') : '', quando].filter(Boolean), fotos: bs}); }
      const quem = L.S.assina || (L.S.pix ? L.S.pix.nome : ''), r = window.LX_PDF.album({titulo: o.titulo, rodape: o.titulo, partes,
        linhas: [o.nome ? 'Cliente: ' + o.nome : '', quem ? 'Feito por: ' + quem : '', partes.length + ' de ' + o.etapas.length + (o.etapas.length === 1 ? ' etapa' : ' etapas') + ' com registro · álbum feito em ' + data(hoje())].filter(Boolean)});
      const nome = 'album-' + (o.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'obra') + '.pdf', arq = new File([r.pdf], nome, {type: 'application/pdf'});
      const mb = r.pdf.length / 1048576, pronto = 'Álbum pronto: ' + r.fotos + (r.fotos === 1 ? ' foto' : ' fotos') + ' em ' + r.paginas + (r.paginas === 1 ? ' página' : ' páginas') + (mb >= 1 ? ' (' + mb.toFixed(1).replace('.', ',') + ' MB)' : '') + '.';
      let foi = false; try { if (navigator.canShare && navigator.share && navigator.canShare({files: [arq]})) { await navigator.share({files: [arq], title: 'Álbum da obra: ' + o.titulo}); foi = true; } } catch (er) { if (er && er.name === 'AbortError') { s.indo = false; return; } }
      if (!foi) { const u = URL.createObjectURL(arq), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
      s.indo = false; L.aviso(pronto + (foi ? '' : ' Está nos seus downloads: é só anexar na conversa.'));
    } catch (er) { s.indo = false; L.aviso('Não consegui montar o álbum neste aparelho.'); }
  },
  obrFoto: el => { const s = st(); s.foto = el.dataset.id; s.apagar = false; L.render(); topo(); },
  obrFotoSai: () => { const s = st(); s.foto = null; s.apagar = false; L.render(); topo(); },
  obrFotoApagar: () => { st().apagar = true; redesenha(); }, obrFotoApagarNao: () => { st().apagar = false; redesenha(); },
  obrFotoApagarSim: async () => { const s = st(), o = atual(L.ficha()); if (o) await tiraFotos(o, [s.foto]); s.foto = null; s.apagar = false; L.render(); topo(); L.aviso('Foto apagada'); },
  obrApagar: () => { st().apagar = true; redesenha(); }, obrApagarNao: () => { st().apagar = false; redesenha(); },
  obrApagarSim: async () => { const f = L.ficha(), o = atual(f); if (o) { await tiraFotos(o); mats(f, o).forEach(m => itens.tira(m.id)); itens.tira(o.id); } st().id = null; paraInicio('Obra apagada, com as fotos'); }
});
document.addEventListener('change', ev => { const e = ev.target, f = L.ficha(); if (!f || !ui.obr) return;
  if (e.classList && e.classList.contains('obr-arq')) { const o = atual(f), et = o && o.etapas[+e.dataset.et || 0], arq = e.files && e.files[0]; e.value = ''; if (et && arq) poeFoto(o, et, arq); }
  else if (e.id === 'obr-feito') { const o = atual(f), i = st().et; if (o && o.etapas[i]) muda(o, i, {feito: so(e.value, 120).replace(/\.+$/, '')}); } });

/* ---------- Material: a lista do que comprar e quem pagou ----------
   Cada item é da obra aberta. Comprado, diz quem pagou: a cliente (só fica anotado) ou o pedreiro (vira valor a cobrar).
   Registro: 'mat' {obra, nome, qtd, valor, st: 0 falta | 1 comprado, quem: 'c' cliente | 'e' eu, cob}. */
const sm = () => ui.mat || (ui.mat = {tela: '', id: null, form: null, apagar: false, n: '', q: ''});
ESTADOS.mat = () => ui.mat;
const mats = (f, o) => doProf('mat', f).filter(m => m.obra === o.id && m.nome).sort((a, b) => (a.upd || 0) - (b.upd || 0));
const cobDe = m => m.cob ? itens.pega(m.cob) : null;
const aCobrar = l => l.filter(m => m.st === 1 && m.quem === 'e' && m.valor > 0 && !cobDe(m));
const soma = l => l.reduce((t, m) => t + (m.valor || 0), 0);
const listaTxt = (o, l) => `Oi${o.nome ? ', ' + primeiro(o.nome) : ''}! Material que falta para ${o.titulo}:\n${l.map(m => '- ' + m.nome + (m.qtd ? ': ' + m.qtd : '')).join('\n')}`;
function matInicio(f) {
  const o = atual(f), s = sm(); if (!o) return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Nenhuma obra</p><p class="sub">Abra a primeira obra e a lista de material dela aparece aqui.</p>${svg(f.menu[ui.tab][1], 'motivo')}`, corpo: `<div class="acoes"><button class="pri" data-a="obrParaObra">Abrir a obra</button></div>`};
  const l = mats(f, o), falta = l.filter(m => m.st !== 1), comp = l.filter(m => m.st === 1), meu = aCobrar(l), vm = soma(meu), rec = (f.menu.find(m => m[4] === 'receber') || ['Receber'])[0];
  const estado = m => m.quem === 'c' ? 'a cliente pagou' : cobDe(m) ? cobDe(m).pago ? 'você pagou · já recebeu' : 'você pagou · está em ' + rec : m.valor ? 'você pagou · falta cobrar' : 'você pagou';
  return {faixa: `<p class="rot">${esc(o.titulo)}</p><p class="num${vm || falta.length ? '' : ' txt'}">${vm ? fmt(vm) : falta.length ? falta.length : l.length ? 'Tudo comprado' : 'Lista vazia'}</p><p class="sub">${vm ? 'do seu bolso · falta cobrar' + (o.nome ? ' de ' + esc(primeiro(o.nome)) : '') : falta.length ? (falta.length === 1 ? 'item' : 'itens') + ' para comprar' : l.length ? comp.length + (comp.length === 1 ? ' item comprado' : ' itens comprados') : 'Ponha o que a obra precisa. Dá para mandar a lista para a cliente.'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Falta comprar"><h2>Falta comprar</h2>${falta.map(m => `<button class="lin ckb" data-a="matItem" data-id="${esc(m.id)}"><span><b>${esc(m.nome)}</b>${m.qtd ? `<small>${esc(m.qtd)}</small>` : ''}</span><span class="v">comprei ›</span></button>`).join('') || '<p class="peq">Nada na lista.</p>'}
        <div class="dois nv"><label>Item<input id="mat-n" data-g autocomplete="off" enterkeyhint="next" maxlength="50" value="${esc(s.n)}" placeholder="cimento"></label><label>Quanto<input id="mat-q" data-g autocomplete="off" enterkeyhint="done" maxlength="20" value="${esc(s.q)}" placeholder="10 sacos"></label></div>
        <button class="sec larga" data-a="matPor">Pôr na lista</button></section>
      ${comp.length ? `<section class="cartao" aria-label="Comprado"><h2>Comprado${soma(comp) ? ' · ' + fmt(soma(comp)) : ''}</h2>${comp.map(m => `<button class="lin dia" data-a="matItem" data-id="${esc(m.id)}"><span><b>${esc(m.nome)}</b><small>${m.qtd ? esc(m.qtd) + ' · ' : ''}${estado(m)}</small></span><span class="v">${m.valor ? fmt(m.valor) : ''} ›</span></button>`).join('')}</section>` : ''}</div>
      <div class="acoes">${vm ? `<button class="pri" data-a="matCobrar">Cobrar ${fmt(vm)} de material</button>` : falta.length ? `<a class="pri" href="${esc(zap(o.tel, listaTxt(o, falta)))}" target="_blank" rel="noopener">Mandar a lista${o.nome ? ' para ' + esc(primeiro(o.nome)) : ''}</a>` : '<button class="pri" data-a="obrParaObra">Voltar para a obra</button>'}
        ${vm && falta.length ? `<a class="hoje" href="${esc(zap(o.tel, listaTxt(o, falta)))}" target="_blank" rel="noopener"><span>Falta comprar ${falta.length} ${falta.length === 1 ? 'item' : 'itens'}</span><b>Mandar a lista ›</b></a>` : L.tira(f)}</div>`};
}
function matForm(f) {
  const s = sm(), fo = s.form, m = itens.pega(s.id), o = atual(f);
  return {compacta: true, faixa: `<button class="volta" data-a="matInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${m && m.st === 1 ? 'Comprado' : 'Comprei'}</p><p class="num txt">${esc(so(fo.nome, 22))}</p><p class="sub">quanto custou e quem pagou</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Item">${campo('mat', 'nome', 'Item', fo.nome, {txt: 1})}${campo('mat', 'qtd', 'Quanto', fo.qtd, {txt: 1, ex: '10 sacos'})}${campo('mat', 'valor', 'Quanto custou', fo.valor, {modo: 'decimal', ex: '0', fim: 1})}
        <p class="sub2">Quem pagou</p><div class="seg n2"><button data-a="matQuem" data-q="c"${fo.quem === 'c' ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${o && o.nome ? esc(primeiro(o.nome)) + ' pagou' : 'A cliente pagou'}</button><button data-a="matQuem" data-q="e"${fo.quem === 'e' ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>Eu paguei</button></div>
        <p class="peq nota">${fo.quem === 'e' ? 'O que você pagou do bolso vira valor a cobrar.' : 'Fica só anotado: não entra na sua conta.'}</p>
        ${m && m.st === 1 ? '<button class="link" data-a="matFalta">Ainda falta comprar</button>' : ''}${apagarBloco(s, 'este item', 'matApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="matSalvar">Guardar como comprado</button></div>`};
}
const matVolta = msg => { const s = sm(); s.tela = ''; s.id = null; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
Object.assign(A, {
  matInicio: () => matVolta(),
  matPor: () => { const f = L.ficha(), o = atual(f), s = sm(), nome = so(s.n, 50), qtd = so(s.q, 20); if (!o) return; if (!nome) { const e = L.$('#mat-n'); if (e) e.focus(); return L.aviso('Diga o item.'); }
    const id = novoId('mat', f); itens.poe(id, 'mat', {id, prof: f.id, obra: o.id, nome, qtd, valor: 0, st: 0, quem: '', cob: ''}); s.n = s.q = ''; redesenha(); const e = L.$('#mat-n'); if (e) e.focus(); },
  matItem: el => { const m = itens.pega(el.dataset.id), s = sm(); if (!m) return; s.tela = 'item'; s.id = m.id; s.apagar = false; s.form = {nome: m.nome, qtd: m.qtd || '', valor: txtDin(m.valor || 0), quem: m.quem || 'e'}; ui.ocupado = true; L.render(); topo(); const e = L.$('#mat-valor'); if (e && m.st !== 1) e.focus(); },
  matQuem: el => { sm().form.quem = el.dataset.q; redesenha(); },
  matSalvar: () => { const s = sm(), fo = s.form, m = itens.pega(s.id), nome = so(fo.nome, 50), valor = lerDin(fo.valor || ''); if (!m) return matVolta();
    if (!nome) return L.aviso('Diga o item.'); if (valor === null) { const e = L.$('#mat-valor'); if (e) e.focus(); return L.aviso('Confira o valor: só números e vírgula.'); }
    if (fo.quem === 'e' && !(valor > 0)) { const e = L.$('#mat-valor'); if (e) e.focus(); return L.aviso('Diga quanto custou, para entrar no que você tem a cobrar.'); }
    itens.poe(m.id, 'mat', Object.assign({}, m, {nome, qtd: so(fo.qtd, 20), valor: valor || 0, st: 1, quem: fo.quem})); matVolta('Comprado'); },
  matFalta: () => { const s = sm(), m = itens.pega(s.id); if (m) itens.poe(m.id, 'mat', Object.assign({}, m, {st: 0, quem: '', cob: ''})); matVolta('Voltou para a lista'); },
  matCobrar: () => { const f = L.ficha(), o = atual(f); if (!o) return; const l = aCobrar(mats(f, o)), v = soma(l); if (!v) return;
    const cob = R.criar(f, {nome: o.nome || o.titulo, tel: o.tel, valor: v, motivo: o.titulo + ' · material: ' + l.map(m => m.nome).join(', '), dia: hoje()}); l.forEach(m => itens.poe(m.id, 'mat', Object.assign({}, m, {cob})));
    redesenha(); L.aviso(fmt(v) + ' de material em ' + (f.menu.find(m => m[4] === 'receber') || ['Receber'])[0] + ', com a mensagem e o Pix prontos.'); },
  matApagar: () => { sm().apagar = true; redesenha(); }, matApagarNao: () => { sm().apagar = false; redesenha(); },
  matApagarSim: () => { const s = sm(); if (s.id) itens.tira(s.id); matVolta('Item apagado'); }
});
document.addEventListener('input', ev => { const e = ev.target; if (ui.mat && (e.id === 'mat-n' || e.id === 'mat-q')) ui.mat[e.id === 'mat-n' ? 'n' : 'q'] = e.value; });
document.addEventListener('keydown', ev => { const e = ev.target; if (ev.key !== 'Enter' || !ui.mat) return; if (e.id === 'mat-n') { ev.preventDefault(); const q = L.$('#mat-q'); if (q) q.focus(); } else if (e.id === 'mat-q') { ev.preventDefault(); A.matPor(); } });

return [
  {nome: 'obra', entrar: () => { if (ui.obr) { ui.obr.tela = ''; ui.obr.form = null; ui.obr.foto = null; ui.obr.apagar = false; } },
    tela: f => { const s = st(); return s.foto ? fotoTela(f) : (s.tela === 'nova' || s.tela === 'acertar') && s.form ? obraForm(f, s.tela === 'nova' && !obras(f).length) : s.tela === 'etapa' ? etapa(f) : s.tela === 'cobrar' ? cobrar(f) : s.tela === 'lista' ? lista(f) : inicio(f); },
    // apagar tudo: as fotos guardadas neste aparelho vão junto
    u: {banco, reduz},
    apagarTudo: () => { Object.keys(FOTOS).forEach(k => { FOTOS[k].forEach(x => URL.revokeObjectURL(x.url)); delete FOTOS[k]; }); LIDAS.clear(); const fecha = bd; bd = null; Promise.resolve(fecha).then(d => { if (d) d.close(); }).catch(() => {}).then(() => { try { indexedDB.deleteDatabase('lectnexbusiness-fotos'); } catch (e) {} }); }},
  {nome: 'fotos', tela: f => st().foto ? fotoTela(f, galeria) : galeria(f)},
  {nome: 'material', entrar: () => { if (ui.mat) { ui.mat.tela = ''; ui.mat.id = null; ui.mat.form = null; ui.mat.apagar = false; } }, tela: f => { const s = sm(); return s.tela === 'item' && s.form && itens.pega(s.id) ? matForm(f) : matInicio(f); }}
];
});

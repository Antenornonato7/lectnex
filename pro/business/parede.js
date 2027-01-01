/* Lectnex Business · eletricista · Antes de fechar a parede: a foto de cada cômodo com o conduíte à vista e o teste de cada circuito.
   Fica presa à planta do serviço. No fim, um PDF para o cliente guardar, montado no aparelho (album.js).
   As fotos ficam só neste aparelho (camera.js). A foto é referência: não garante a posição exata do fio.
   O resultado do teste é o que o eletricista anotou: o app não mede nem confere a instalação.
   Registro: 'parede' (parede-<planta>) {planta, fecha: {cômodo: dia}, circ: [{id, n, a, r: 's' passou | 'n' refazer | '' não testei, dia}]} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, {hoje} = L.mods.dinheiro.u, {campo, apagarBloco, so, ESTADOS, ddmm} = L.mods.receber.u, C = L.mods.camera.u, {redesenha} = C, MAXF = 6;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const SUG = ['Chuveiro', 'Tomadas da cozinha', 'Tomadas da sala', 'Iluminação', 'Ar-condicionado', 'Máquina de lavar'], RES = [['s', 'Passou'], ['n', 'Refazer'], ['', 'Não testei']];
const st = () => ui.prd || (ui.prd = {tela: '', cm: '', form: null, foto: null, apagar: false});
ESTADOS.prd = () => ui.prd;
const planta = f => L.mods.pontos.u.atual(f), kf = pl => 'parede-' + pl.id;
const reg = pl => Object.assign({fecha: {}, circ: []}, itens.pega('parede-' + pl.id));
const poe = (pl, muda) => itens.poe('parede-' + pl.id, 'parede', Object.assign({id: 'parede-' + pl.id, prof: L.ficha().id, planta: pl.id}, reg(pl), muda));
const nf = n => n + (n === 1 ? ' foto' : ' fotos'), nc = n => n + (n === 1 ? ' circuito' : ' circuitos');
const data = d => ddmm(d) + '/' + d.slice(0, 4);
// o cartão que aparece na planta
function cartao(pl) {
  if (L.VER) return ''; C.carrega(kf(pl)); const r = reg(pl), com = pl.comodos.filter(c => C.lista(kf(pl), c.n).length).length, ok = r.circ.filter(c => c.r === 's').length, ruim = r.circ.filter(c => c.r === 'n').length;
  return `<section class="cartao" aria-label="Antes de fechar a parede"><h2>Antes de fechar a parede</h2>${com || r.circ.length ? `<button class="lin dia" data-a="prdAbre"><span><b>${com} de ${pl.comodos.length} cômodos com foto</b><small>${r.circ.length ? (ok === 1 ? '1 circuito passou' : ok + ' circuitos passaram') + ' no teste' + (ruim ? ' · ' + ruim + ' para refazer' : '') : 'nenhum circuito anotado'}</small></span><span class="v">Ver ›</span></button>` : '<p class="peq">Fotografe o conduíte de cada cômodo e anote o teste dos circuitos. No fim, o cliente recebe tudo em um PDF.</p><button class="sec larga" data-a="prdAbre">Começar</button>'}</section>`;
}
function inicio(f, pl) {
  const r = reg(pl), k = kf(pl), com = pl.comodos.filter(c => C.lista(k, c.n).length).length, tem = com || r.circ.length; C.carrega(k);
  return {compacta: true, faixa: `<button class="volta" data-a="prdSai">‹ ${esc(pl.titulo)}</button><p class="rot">Antes de fechar a parede</p><p class="num">${com} de ${pl.comodos.length}</p><p class="sub">${pl.comodos.length === 1 ? 'cômodo com foto' : 'cômodos com foto'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Foto de cada cômodo"><h2>Foto de cada cômodo</h2>${pl.comodos.map(c => { const n = C.lista(k, c.n).length, fe = r.fecha[c.n]; return `<button class="lin dia" data-a="prdCm" data-n="${esc(c.n)}"><span><b>${esc(c.n)}</b><small>${[n ? nf(n) : 'sem foto', fe ? 'fechada em ' + ddmm(fe) : ''].filter(Boolean).join(' · ')}</small></span><span class="chip ${n ? 'ok' : fe ? 'neg' : 'al'}">${n ? 'com foto' : fe ? 'fechou sem foto' : 'falta'}</span></button>`; }).join('')}</section>
      <section class="cartao" aria-label="Teste de cada circuito"><h2>Teste de cada circuito</h2>${r.circ.map(c => `<button class="lin dia" data-a="prdCirc" data-id="${esc(c.id)}"><span><b>${esc(c.n)}</b><small>${[c.a ? 'disjuntor de ' + esc(c.a) + ' A' : '', c.r && c.dia ? 'teste de ' + ddmm(c.dia) : ''].filter(Boolean).join(' · ') || 'toque para completar'}</small></span><span class="chip ${c.r === 's' ? 'ok">passou' : c.r === 'n' ? 'neg">refazer' : 'al">não testei'}</span></button>`).join('') || '<p class="peq">Anote cada circuito do quadro e o resultado do teste que você fez com o seu instrumento.</p>'}
        <button class="sec larga" data-a="prdCirc">Pôr um circuito</button></section>
      <section class="cartao" aria-label="Para o cliente"><h2>Para o cliente</h2><p class="peq">O PDF leva as fotos por cômodo e os testes. A foto é uma referência: antes de furar, o cliente ainda precisa conferir onde o fio passa.</p></section></div>
      <div class="acoes"><button class="pri" data-a="prdPdf"${tem ? '' : ' disabled'}>Entregar ao cliente em PDF</button></div>`};
}
function comodo(f, pl) {
  const s = st(), r = reg(pl), fs = C.lista(kf(pl), s.cm), fe = r.fecha[s.cm];
  return {compacta: true, faixa: `<button class="volta" data-a="prdInicio">‹ Cômodos</button><p class="rot">Antes de fechar a parede</p><p class="num txt">${esc(s.cm)}</p><p class="sub">${fe ? 'parede fechada em ' + ddmm(fe) : fs.length ? nf(fs.length) + '. Pode fechar.' : 'Fotografe antes de fechar.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Fotos do cômodo"><h2>Conduítes e caixas à vista</h2>${C.grade(fs, 'prdFoto', 'prd-arq', fs.length < MAXF)}<p class="peq nota">Pegue a parede inteira e um ponto de referência: a porta, a janela ou uma trena aberta. Só a parede, sem pessoas. A foto fica neste aparelho e dá para apagar.</p></section></div>
      <div class="acoes"><button class="pri" data-a="${fe ? 'prdInicio' : 'prdFecha'}">${fe ? 'Voltar' : 'Fechei a parede'}</button>${fe ? '<button class="link" data-a="prdReabre">Não fechou ainda</button>' : ''}</div>`};
}
function circuito(f, pl) {
  const s = st(), fo = s.form, usados = reg(pl).circ.filter(c => c.id !== s.id).map(c => c.n);
  return {compacta: true, faixa: `<button class="volta" data-a="prdInicio">‹ Circuitos</button><p class="rot">${s.id ? 'Acertar o circuito' : 'Circuito novo'}</p><p class="num txt">${esc(so(fo.n, 24)) || 'Qual circuito?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O circuito">${s.id ? '' : `<div class="seg n2" role="group" aria-label="Circuitos comuns">${SUG.filter(n => !usados.includes(n)).map(n => `<button data-a="prdNome" data-n="${esc(n)}"${fo.n === n ? ' class="on" aria-pressed="true"' : ''}>${esc(n)}</button>`).join('')}</div>`}
        <div class="sep2">${campo('prd', 'n', s.id ? 'Nome' : 'Ou escreva o nome', fo.n, {txt: 1, ex: 'Tomadas do quarto'})}${campo('prd', 'a', 'Disjuntor, em ampères', fo.a, {modo: 'numeric', ex: '20', fim: 1})}</div>
        <p class="sub2">Resultado do teste</p><div class="seg" role="group" aria-label="Resultado do teste">${RES.map(x => `<button data-a="prdRes" data-v="${x[0]}"${fo.r === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
        <p class="peq nota">Anote o teste que você fez com o seu instrumento. O aplicativo não mede nem confere a instalação.</p>${s.id ? apagarBloco(s, 'o circuito ' + fo.n, 'prdCircApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="prdCircSalva">Guardar o circuito</button></div>`};
}
function fotoVer(f, pl) {
  const s = st(), x = C.lista(kf(pl)).find(y => y.id === s.foto); if (!x) { s.foto = null; return comodo(f, pl); }
  return {compacta: true, faixa: `<button class="volta" data-a="prdFotoSai">‹ ${esc(s.cm)}</button><p class="rot">${esc(s.cm)}</p><p class="num txt">Foto de ${ddmm(x.dia)}</p><p class="sub">só neste aparelho</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Foto"><img class="fotona" src="${x.url}" alt="Parede aberta em ${esc(s.cm)}, ${ddmm(x.dia)}">${apagarBloco(s, 'esta foto', 'prdFotoApagar')}</section></div><div class="acoes"><button class="pri" data-a="prdFotoSai">Voltar</button></div>`};
}
const vai = (tela, msg) => { const s = st(); s.tela = tela; s.form = null; s.foto = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const sai = msg => { ui.prd = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
Object.assign(A, {
  prdAbre: () => vai('inicio'), prdInicio: () => vai('inicio'), prdSai: () => sai(),
  prdCm: el => { st().cm = el.dataset.n || ''; vai('comodo'); },
  prdFecha: () => { const s = st(), pl = planta(L.ficha()); if (!pl) return sai(); const n = C.lista(kf(pl), s.cm).length;
    if (!n && !s.semFoto) { s.semFoto = true; return L.aviso('Ainda não tem foto de ' + s.cm + '. Se fechou mesmo assim, toque de novo.'); }
    s.semFoto = false; poe(pl, {fecha: Object.assign({}, reg(pl).fecha, {[s.cm]: hoje()})}); vai('inicio', s.cm + ': parede fechada' + (n ? ', com ' + nf(n) : ', sem foto')); },
  prdReabre: () => { const s = st(), pl = planta(L.ficha()); if (!pl) return sai(); const fecha = Object.assign({}, reg(pl).fecha); delete fecha[s.cm]; poe(pl, {fecha}); redesenha(); },
  prdFoto: el => { const s = st(); s.foto = el.dataset.id; s.apagar = false; L.render(); topo(); }, prdFotoSai: () => vai('comodo'),
  prdFotoApagar: () => { st().apagar = true; redesenha(); }, prdFotoApagarNao: () => { st().apagar = false; redesenha(); },
  prdFotoApagarSim: async () => { const s = st(), id = s.foto, pl = planta(L.ficha()); if (pl && await C.tira(kf(pl), x => x.id === id)) vai('comodo', 'Foto apagada'); },
  prdCirc: el => { const pl = planta(L.ficha()), s = st(), c = pl && reg(pl).circ.find(x => x.id === el.dataset.id); if (!pl) return sai(); if (!c && reg(pl).circ.length >= 40) return L.aviso('Cabem até 40 circuitos por planta.');
    s.tela = 'circ'; s.id = c ? c.id : ''; s.form = c ? {n: c.n, a: c.a || '', r: c.r || ''} : {n: '', a: '', r: ''}; s.apagar = false; ui.ocupado = true; L.render(); topo(); },
  prdNome: el => { const fo = st().form; if (fo) { fo.n = el.dataset.n; redesenha(); } }, prdRes: el => { const fo = st().form; if (fo) { fo.r = el.dataset.v || ''; redesenha(); } },
  prdCircSalva: () => { const s = st(), fo = s.form, pl = planta(L.ficha()); if (!pl || !fo) return sai(); const n = so(fo.n, 40), a = so(fo.a, 5).replace(/\s*a$/i, '');
    if (!n) { const e = L.$('#prd-n'); if (e) e.focus(); return L.aviso('Diga qual é o circuito.'); } if (a && !/^\d{1,3}$/.test(a)) { const e = L.$('#prd-a'); if (e) e.focus(); return L.aviso('Disjuntor: só o número, como 20.'); }
    const l = reg(pl).circ, ant = l.find(c => c.id === s.id), c = {id: s.id || 'c' + Date.now().toString(36), n, a, r: fo.r, dia: fo.r ? (ant && ant.r === fo.r && ant.dia || hoje()) : ''};
    poe(pl, {circ: ant ? l.map(x => x.id === c.id ? c : x) : l.concat([c])}); vai('inicio', n + (fo.r === 's' ? ': passou no teste' : fo.r === 'n' ? ': para refazer' : ': guardado')); },
  prdCircApagar: () => { st().apagar = true; redesenha(); }, prdCircApagarNao: () => { st().apagar = false; redesenha(); },
  prdCircApagarSim: () => { const s = st(), pl = planta(L.ficha()); if (pl) poe(pl, {circ: reg(pl).circ.filter(c => c.id !== s.id)}); vai('inicio', 'Circuito apagado'); },
  prdPdf: async () => {
    const f = L.ficha(), s = st(), pl = planta(f); if (!pl || s.indo || !window.LX_PDF) return; s.indo = true; L.aviso('Montando o PDF…');
    try {
      const r = reg(pl), fs = await C.bytes(kf(pl)), quem = L.S.assina || (L.S.pix ? L.S.pix.nome : ''), partes = pl.comodos.map(c => { const l = fs.filter(x => x.parte === c.n); return l.length ? {titulo: c.n, textos: ['Fotos de ' + [...new Set(l.map(x => data(x.dia)))].join(', ') + (r.fecha[c.n] ? ' · parede fechada em ' + data(r.fecha[c.n]) : '')], fotos: l.map(x => x.b)} : null; }).filter(Boolean);
      if (r.circ.length) partes.push({titulo: 'Circuitos', textos: r.circ.map(c => c.n + (c.a ? ' · disjuntor de ' + c.a + ' A' : '') + ' · ' + (c.r === 's' ? 'passou no teste em ' + data(c.dia) : c.r === 'n' ? 'a refazer' : 'não testado')).concat(['Resultados anotados por quem fez o serviço.']), fotos: []});
      if (!partes.length) { s.indo = false; return L.aviso('Ainda não há foto nem circuito para entregar.'); }
      const d = window.LX_PDF.album({capa: 'Instalação elétrica: antes de fechar a parede', titulo: pl.titulo, rodape: pl.titulo, partes, linhas: [pl.nome ? 'Cliente: ' + pl.nome : '', quem ? 'Feito por: ' + quem : '', 'Registro feito em ' + data(hoje()), 'As fotos são uma referência e não garantem a posição exata dos fios. Antes de furar ou quebrar, confira no local.'].filter(Boolean)});
      const nome = 'antes-de-fechar-' + (pl.titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'servico') + '.pdf', foi = await C.manda(d.pdf, nome, pl.titulo);
      s.indo = false; if (foi !== 'desistiu') L.aviso('PDF pronto: ' + nf(d.fotos) + ' e ' + nc(r.circ.length) + '.' + (foi === 'foi' ? '' : ' Está nos seus downloads: é só anexar na conversa.'));
    } catch (e) { s.indo = false; L.aviso('Não consegui montar o PDF neste aparelho.'); }
  }
});
document.addEventListener('change', async ev => { const e = ev.target; if (!e.classList || !e.classList.contains('prd-arq')) return; const s = ui.prd, pl = planta(L.ficha()), arq = e.files && e.files[0], cm = s && s.cm; e.value = ''; if (!s || !pl || !arq || !cm) return;
  if (await C.poe(kf(pl), cm, arq, MAXF)) { redesenha(); L.aviso('Foto guardada neste aparelho'); } });
// a planta ou o cômodo foi apagado: as fotos e os testes vão junto
const apaga = async (id, cm) => { if (cm === undefined) { itens.tira('parede-' + id); return C.tira('parede-' + id); } return C.tira('parede-' + id, x => x.parte === cm); };
return {nome: 'parede', sobre: () => !!(ui.prd && ui.prd.tela && planta(L.ficha())), entrar: () => { ui.prd = null; }, tela: f => { const s = st(), pl = planta(f); return s.tela === 'circ' && s.form ? circuito(f, pl) : s.tela === 'comodo' && pl.comodos.some(c => c.n === s.cm) ? (s.foto ? fotoVer(f, pl) : comodo(f, pl)) : inicio(f, pl); }, u: {cartao, apaga}};
});

/* Lectnex Business · barbeiro · Memória do corte: como foi o último corte de cada cliente, na hora em que ele chega.
   Aparece sozinha na Fila, pelo nome: máquina dos lados, degradê, em cima, barba, o que não mexer e há quantos dias foi.
   "Repetir o corte" anota que hoje foi igual; "Mudou" abre já preenchido. Os dias também contam pela fila.
   Foto só com a autorização do cliente, marcada a cada foto, e só neste aparelho (camera.js).
   Registro: 'corte' {nome, lados, deg, cima, barba, nao, dia, hist: [{dia, t}]}. Não há campo de saúde. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {hoje, ehData, deISO} = U, {campo, apagarBloco, so, novoId, doProf, ESTADOS, ddmm} = L.mods.receber.u, C = L.mods.camera.u, {redesenha} = C;
const LADOS = ['0', '0,5', '1', '1,5', '2', '3', '4', 'Tesoura'], DEG = ['Sem degradê', 'Baixo', 'Médio', 'Alto'], CIMA = ['Só as pontas', 'Tesoura', 'Máquina', 'Não mexe'], BARBA = ['Sem barba', 'Máquina', 'Navalha', 'Desenhada'], MAXF = 6;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const chave = n => (n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(), primeiro = n => (n || '').split(' ')[0];
const dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5), ha = n => n <= 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias';
const st = () => ui.cor2 || (ui.cor2 = {tela: '', nome: '', form: null, foto: null, aut: false, apagar: false, de: ''});
ESTADOS.cor2 = () => ui.cor2;
const temNome = n => !!n && !/^cliente \d+$/i.test(n.trim());   // "Cliente 3" é quem não disse o nome
const cortes = f => doProf('corte', f).filter(c => c.nome && ehData(c.dia || ''));
const de = (f, nome) => cortes(f).find(c => chave(c.nome) === chave(nome)) || null;
const kf = nome => 'corte-' + chave(nome);
// a última vez antes de hoje: o corte anotado ou a fila, o que for mais novo
function ultima(f, nome) { const k = chave(nome), c = de(f, nome), ds = itens.lista('fila').filter(x => x.prof === f.id && x.st === 'feito' && x.dia < hoje() && chave(x.nome) === k).map(x => x.dia).concat(c ? (c.hist || []).map(h => h.dia).filter(d => d < hoje()) : []).sort(); return ds[ds.length - 1] || ''; }
const txt = c => [c.lados ? (c.lados === 'Tesoura' ? 'lados na tesoura' : 'lados na ' + c.lados) : '', c.deg ? (c.deg === DEG[0] ? 'sem degradê' : 'degradê ' + c.deg.toLowerCase()) : '', c.cima ? 'em cima: ' + c.cima.toLowerCase() : '', c.barba ? (c.barba === BARBA[0] ? 'sem barba' : 'barba: ' + c.barba.toLowerCase()) : ''].filter(Boolean).join(' · ');
const cheia = c => txt(c)[0].toUpperCase() + txt(c).slice(1);
const nao = c => c.nao ? `<p class="nmx"><b>Não mexer:</b> ${esc(c.nao)}</p>` : '';

/* ---------- dentro da Fila ---------- */
// o que aparece de quem está na cadeira ou foi aberto na fila
function caixa(f, x) {
  if (L.VER || !x || !temNome(x.nome)) return ''; const c = de(f, x.nome), u = ultima(f, x.nome), d = u ? ha(dias(u, hoje())) : '';
  if (!c) return `<div class="memo"><p class="peq">${d ? 'Última vez ' + d + '. ' : ''}Ainda não sei como é o corte de ${esc(primeiro(x.nome))}.</p><button class="sec larga" data-a="corAnota" data-n="${esc(x.nome)}">Guardar como foi o corte</button></div>`;
  const fez = c.dia === hoje(), n = C.lista(kf(c.nome)).length; C.carrega(kf(c.nome));
  return `<div class="memo"><p class="sub2">${fez ? 'Corte de hoje, anotado' : 'Da última vez' + (d ? ', ' + d : '')}</p><p class="memo-t">${esc(cheia(c))}</p>${nao(c)}
    ${fez ? '' : `<button class="sec larga" data-a="corRepete" data-n="${esc(x.nome)}">Repetir o corte</button>`}
    <div class="links"><button class="link" data-a="corAnota" data-n="${esc(x.nome)}">${fez ? 'Corrigir' : 'Hoje foi diferente'}</button><button class="link" data-a="corVer" data-n="${esc(c.nome)}">${n ? 'Ver ' + (n === 1 ? 'a foto' : 'as ' + n + ' fotos') : 'Ver a ficha'}</button></div></div>`;
}
const espera = (f, nome) => { if (!temNome(nome)) return ''; const c = de(f, nome), u = ultima(f, nome); return [u ? ha(dias(u, hoje())) : '', c && c.lados ? (c.lados === 'Tesoura' ? 'lados na tesoura' : 'lados na ' + c.lados) : '', c && c.nao ? 'não mexer: ' + c.nao : ''].filter(Boolean).join(' · '); };
// acabou de sair da cadeira sem o corte de hoje anotado: o aviso traz o botão, por uns segundos
let saiu = '';
function depois(f, x, msg) { const c = temNome(x.nome) ? de(f, x.nome) : null; if (!temNome(x.nome) || c && c.dia === hoje()) return false; saiu = x.nome; L.aviso(msg, c ? 'Repetiu o corte' : 'Guardar o corte', 'corDepois', 12000); return true; }
const atalho = f => { const n = cortes(f).length; return n ? `<button class="link" data-a="corLista">Memória dos cortes: ${n} ${n === 1 ? 'cliente' : 'clientes'}</button>` : ''; };
const nomes = f => [...new Set(cortes(f).map(c => c.nome).concat(doProf('cli', f).map(c => c.nome), itens.lista('fila').filter(x => x.prof === f.id && temNome(x.nome)).sort((a, b) => a.dia < b.dia ? 1 : -1).map(x => x.nome)))].slice(0, 150);

/* ---------- telas ---------- */
const VOLTA = {lista: ['corLista', 'Memória dos cortes'], '': ['corSai', 'Fila']};
const volta = s => { const v = VOLTA[s.de] || VOLTA['']; return `<button class="volta" data-a="${v[0]}">‹ ${v[1]}</button>`; };
const opcoes = (s, c, rot, l) => `<p class="sub2">${rot}</p><div class="seg ${l.length > 4 ? 'n4' : 'n2'}" role="group" aria-label="${rot}">${l.map(v => `<button data-a="corOp" data-c="${c}" data-v="${esc(v)}"${s.form[c] === v ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(v)}</button>`).join('')}</div>`;
function form(f) {
  const s = st(), c = de(f, s.nome);
  return {compacta: true, faixa: `<button class="volta" data-a="corVoltaForm">‹ Voltar</button><p class="rot">${c && c.dia !== hoje() ? 'O que mudou hoje?' : 'Como foi o corte?'}</p><p class="num txt">${esc(s.nome)}</p><p class="sub">${c ? 'Já veio com o último corte. Mude só o que foi diferente.' : 'Toque no que fez. Na próxima vez, aparece sozinho na fila.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O corte">${opcoes(s, 'lados', 'Lados: qual máquina', LADOS)}${opcoes(s, 'deg', 'Degradê', DEG)}${opcoes(s, 'cima', 'Em cima', CIMA)}${opcoes(s, 'barba', 'Barba', BARBA)}
      <div class="sep2">${campo('cor2', 'nao', 'O que não mexer', s.form.nao, {txt: 1, ex: 'costeleta, redemoinho atrás', fim: 1})}</div><p class="peq nota">Só sobre o corte. Não anote doença, alergia nem outro dado de saúde.</p></section></div>
      <div class="acoes"><button class="pri" data-a="corSalva">Guardar o corte</button></div>`};
}
function lista(f) {
  const l = cortes(f).map(c => { const u = c.dia === hoje() ? c.dia : ultima(f, c.nome) || c.dia; return {c, u, n: dias(u, hoje())}; }).sort((a, b) => b.n - a.n);
  return {compacta: true, faixa: `<button class="volta" data-a="corSai">‹ Fila</button><p class="rot">Memória dos cortes</p><p class="num">${l.length}</p><p class="sub">${l.length === 1 ? 'cliente com o corte guardado' : 'clientes com o corte guardado'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Clientes"><h2>Quem está há mais tempo sem vir</h2>${l.map(x => `<button class="lin dia" data-a="corVer" data-de="lista" data-n="${esc(x.c.nome)}"><span><b>${esc(x.c.nome)}</b><small>${esc(txt(x.c))}</small></span><span class="v">${ha(x.n)} ›</span></button>`).join('') || '<p class="peq">Nenhum corte guardado ainda.</p>'}</section></div><div class="acoes"><button class="pri" data-a="corSai">Voltar para a fila</button></div>`};
}
function ver(f) {
  const s = st(), c = de(f, s.nome); if (!c) return lista(f); const k = kf(c.nome), fs = C.lista(k), p = primeiro(c.nome); C.carrega(k);
  const h = (c.hist || []).slice(0, 6);
  return {compacta: true, faixa: `${volta(s)}<p class="rot">O corte de</p><p class="num txt">${esc(c.nome)}</p><p class="sub">última vez: ${ha(dias(c.dia === hoje() ? c.dia : ultima(f, c.nome) || c.dia, hoje()))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Como é o corte"><h2>Como é o corte</h2><p class="memo-t">${esc(cheia(c))}</p>${nao(c)}<button class="sec larga" data-a="corAnota" data-n="${esc(c.nome)}">Mudar</button></section>
      <section class="cartao" aria-label="Fotos"><h2>Fotos que ${esc(p)} autorizou</h2>${C.grade(fs, 'corFoto', 'cor-arq', s.aut && fs.length < MAXF)}
        <button class="lin ckb${s.aut ? ' f' : ''}" data-a="corAut" aria-pressed="${s.aut ? 'true' : 'false'}"><span><b>${esc(p)} autorizou a foto de hoje</b><small>${s.aut ? 'Agora toque em “+ Foto”' : 'Marque para liberar a câmera'}</small></span></button>
        <p class="peq nota">Ficam só neste aparelho, não sobem para a conta, e dá para apagar a qualquer hora. Sem autorização, não fotografe.</p></section>
      ${h.length > 1 ? `<section class="cartao" aria-label="Cortes anteriores"><h2>Cortes anteriores</h2>${h.map((x, i) => `<div class="lin"><span><b>${ddmm(x.dia)}</b><small>${esc(h[i + 1] && h[i + 1].t === x.t ? 'igual ao anterior' : x.t)}</small></span></div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Apagar">${apagarBloco(s, 'o corte e as fotos de ' + p, 'corApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="${(VOLTA[s.de] || VOLTA[''])[0]}">Voltar</button></div>`};
}
function fotoVer(f) {
  const s = st(), x = C.lista(kf(s.nome)).find(y => y.id === s.foto); if (!x) { s.foto = null; return ver(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="corFotoSai">‹ ${esc(primeiro(s.nome))}</button><p class="rot">O corte de ${esc(primeiro(s.nome))}</p><p class="num txt">Foto de ${ddmm(x.dia)}</p><p class="sub">só neste aparelho</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Foto"><img class="fotona" src="${x.url}" alt="Foto do corte de ${ddmm(x.dia)}">${apagarBloco(s, 'esta foto', 'corFotoApagar')}</section></div><div class="acoes"><button class="pri" data-a="corFotoSai">Voltar</button></div>`};
}

/* ---------- ações ---------- */
const sai = msg => { ui.cor2 = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
function guarda(f, nome, d) {
  const c = de(f, nome), id = c ? c.id : novoId('corte', f), t = cheia(d), hist = [{dia: hoje(), t}].concat((c && c.hist || []).filter(h => h.dia !== hoje())).slice(0, 12);
  itens.poe(id, 'corte', {id, prof: f.id, nome: c ? c.nome : so(nome, 40), lados: d.lados, deg: d.deg, cima: d.cima, barba: d.barba, nao: so(d.nao, 80), dia: hoje(), hist});
}
Object.assign(A, {
  corAnota: el => { const f = L.ficha(), n = el.dataset.n || '', s = st(), c = de(f, n), de0 = s.tela === 'ver' ? {t: 'ver', de: s.de} : null; if (!temNome(n)) return;
    ui.cor2 = {tela: 'form', nome: c ? c.nome : n, form: c ? {lados: c.lados || '', deg: c.deg || '', cima: c.cima || '', barba: c.barba || '', nao: c.nao || ''} : {lados: '', deg: '', cima: '', barba: '', nao: ''}, foto: null, aut: false, apagar: false, de: de0 ? de0.de : '', volta: !!de0}; ui.ocupado = true; L.render(); topo(); },
  corOp: el => { const fo = st().form; if (!fo) return; fo[el.dataset.c] = fo[el.dataset.c] === el.dataset.v ? '' : el.dataset.v; redesenha(); },
  corVoltaForm: () => { const s = st(); if (!s.volta) return sai(); s.tela = 'ver'; s.form = null; s.volta = false; ui.ocupado = false; L.render(); topo(); },
  corSalva: () => { const f = L.ficha(), s = st(), fo = s.form; if (!fo) return sai(); if (!txt(fo)) return L.aviso('Toque em pelo menos uma opção do corte.');
    guarda(f, s.nome, fo); const m = 'Corte de ' + primeiro(s.nome) + ' guardado'; if (!s.volta) return sai(m); s.tela = 'ver'; s.form = null; s.volta = false; ui.ocupado = false; L.render(); topo(); L.aviso(m); },
  corRepete: el => { const f = L.ficha(), c = de(f, el.dataset.n || ''); if (!c) return; guarda(f, c.nome, c); redesenha(); L.aviso('Mesmo corte de ' + primeiro(c.nome) + ', anotado hoje'); },
  corDepois: () => { document.querySelectorAll('.aviso').forEach(x => x.remove()); const f = L.ficha(), n = saiu; saiu = ''; if (!n || !f || !f.fila) return; A[de(f, n) ? 'corRepete' : 'corAnota']({dataset: {n}}); },
  corLista: () => { ui.cor2 = null; st().tela = 'lista'; ui.ocupado = false; L.render(); topo(); },
  corVer: el => { ui.cor2 = null; const s = st(); s.tela = 'ver'; s.nome = el.dataset.n || ''; s.de = el.dataset.de || ''; ui.ocupado = false; L.render(); topo(); },
  corSai: () => sai(),
  corAut: () => { const s = st(); s.aut = !s.aut; redesenha(); },
  corFoto: el => { const s = st(); s.foto = el.dataset.id; s.apagar = false; L.render(); topo(); }, corFotoSai: () => { const s = st(); s.foto = null; s.apagar = false; L.render(); topo(); },
  corFotoApagar: () => { st().apagar = true; redesenha(); }, corFotoApagarNao: () => { st().apagar = false; redesenha(); },
  corFotoApagarSim: async () => { const s = st(), id = s.foto; if (!await C.tira(kf(s.nome), x => x.id === id)) return; s.foto = null; s.apagar = false; L.render(); topo(); L.aviso('Foto apagada'); },
  corApagar: () => { st().apagar = true; redesenha(); }, corApagarNao: () => { st().apagar = false; redesenha(); },
  corApagarSim: async () => { const f = L.ficha(), s = st(), c = de(f, s.nome); if (!c || !await C.tira(kf(c.nome))) return; itens.tira(c.id); sai('Corte apagado'); }
});
document.addEventListener('change', async ev => { const e = ev.target; if (!e.classList || !e.classList.contains('cor-arq')) return; const s = ui.cor2, arq = e.files && e.files[0]; e.value = ''; if (!s || !arq) return;
  if (!s.aut) return L.aviso('Marque antes que ' + primeiro(s.nome) + ' autorizou a foto.'); if (await C.poe(kf(s.nome), '', arq, MAXF)) { s.aut = false; redesenha(); L.aviso('Foto guardada só neste aparelho'); } });
return {nome: 'corte', sobre: () => !!(ui.cor2 && ui.cor2.tela), entrar: () => { ui.cor2 = null; }, tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? (s.foto ? fotoVer(f) : ver(f)) : lista(f); }, u: {caixa, espera, depois, atalho, nomes}};
});

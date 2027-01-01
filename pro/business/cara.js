/* Lectnex Business · a cara própria de cada profissão (prévia): barbeiro, pedreiro e confeitaria.
   Aqui só mora o desenho da tela inicial dessas três: as contas e os dados continuam em agenda.js (fila), obra.js e cozinha.js,
   que chamam a função da sua profissão com tudo pronto. As cores e as letras estão em cara.css.
   As fotos são enfeite da tela (alt vazio): nunca são o cliente, a obra nem a encomenda de verdade, e a tela funciona sem elas. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg} = L, fmt = L.mods.dinheiro.u.fmt;
const foto = (n, cls, w, h) => `<img class="${cls}" src="img/${n}.webp" width="${w}" height="${h}" alt="" decoding="async">`;
const minha = (f, html) => L.mods.minhafoto ? L.mods.minhafoto.u.poe(f, html) : html;   // a foto que a pessoa pode trocar pela dela
const icone = n => foto(n, 'cr-ic', 192, 192);
// o aviso curto que leva ao "Para hoje": a lista completa fica mais abaixo na tela
function paraHoje(f, menos) {   // menos: o que a própria tela já mostrou
  const n = !L.VER && L.mods.parahoje ? L.mods.parahoje.u.lista(f).length - (menos || 0) : 0;
  return n > 0 ? `<button class="cr-aviso" data-a="crHoje">${svg('relogio')}<span>${menos ? 'Mais ' : ''}${n === 1 ? '1 coisa' : n + ' coisas'} para hoje</span></button>` : '';
}
L.A.crHoje = () => { const e = L.$('.parahoje'); if (e) e.scrollIntoView({block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'}); };

/* ---------- barbeiro: a cadeira, o tempo que falta e a fila ---------- */
// d: {cad: {nome, oque, falta, min, valor, desde}, esp: [{id, nome, oque, falta, valor, ult}], sub, pri: [ação, texto], caixa, resto, tira}
function barbeiro(f, d) {
  const c = d.cad, pc = c ? Math.max(4, Math.min(100, Math.round((1 - c.falta / Math.max(1, c.min)) * 100))) : 0;
  const cadeira = c ? minha(f, `<section class="cr-cadeira" aria-label="Na cadeira">${foto('barbeiro-cadeira', 'cr-foto', 1170, 585)}<div class="cr-quem"><p class="cr-rot">Na cadeira</p><b class="cr-nome">${esc(c.nome)}</b><small>${esc(c.oque || 'desde ' + c.desde)}</small>${c.valor ? `<small>${fmt(c.valor)}</small>` : ''}</div>
      <div class="cr-anel" style="--pc:${pc}%" role="img" aria-label="${c.falta ? 'Faltam uns ' + c.falta + ' minutos' : 'Já deu o tempo'}"><span>${c.falta ? `<b>${c.falta}</b><small>min</small>` : '<small>deu o<br>tempo</small>'}</span></div></section>`)
    : `<section class="cr-cadeira livre" aria-label="Na cadeira"><div class="cr-quem"><p class="cr-rot">Na cadeira</p><b class="cr-nome">Cadeira livre</b><small>${d.esp.length ? 'chame o próximo' : 'é chegar e sentar'}</small></div></section>`;
  const linhas = d.esp.map((x, i) => `<button class="cr-vez" data-a="filaVer" data-id="${esc(x.id)}"><i class="cr-n">${i + 1}</i><i class="cr-ini" aria-hidden="true">${esc((x.nome || '?').trim().charAt(0).toUpperCase())}</i><span class="cr-t"><b>${esc(x.nome)}</b><small>${esc([x.oque, x.valor ? fmt(x.valor) : ''].filter(Boolean).join(' · '))}</small>${x.ult ? `<small class="ult">${esc(x.ult)}</small>` : ''}</span><span class="cr-min">${x.falta < 5 ? 'já já' : esc(x.falta < 60 ? x.falta + ' min' : Math.floor(x.falta / 60) + 'h' + (x.falta % 60 ? String(x.falta % 60).padStart(2, '0') : ''))}<small>espera</small></span></button>`).join('');
  return {cena: true, faixa: cadeira, corpo: `<div class="cr-esq"><button class="pri" data-a="${d.pri[0]}">${esc(d.pri[1])}</button>${d.extra}</div>
    <div class="cr-dir">${paraHoje(f)}<div class="cr-cab"><h2 class="rot">Fila</h2><p class="cr-esp"><span class="num">${d.esp.length}</span> esperando</p></div><p class="sub" id="fila-sub">${esc(d.sub)}</p>
      <div class="cr-fila" role="group" aria-label="Esperando">${linhas || '<p class="peq">Ninguém na fila.</p>'}</div><div class="cr-dois">${d.mais ? '<button class="sec" data-a="filaNovo">+ Chegou alguém</button>' : ''}<button class="sec" data-a="filaMandar">Mandar a espera</button></div>
      <div class="lado">${d.caixa}${d.resto}</div>${d.tira}</div>`};
}

/* ---------- pedreiro: o papel da obra, a casa subindo e as etapas ---------- */
// desenhos das etapas que não têm figura própria: mesmas cores (tijolo, cimento e madeira)
const D = {
  marreta: '<rect x="13" y="8" width="26" height="15" rx="3" transform="rotate(-38 26 15)" fill="#8b8d90"/><path d="m27 27 22 26" stroke="#d98a3d" stroke-width="7"/>',
  cano: '<path d="M8 20h22a12 12 0 0 1 12 12v22" stroke="#8b8d90" stroke-width="13"/><path d="M6 11v18M33 54h18" stroke="#5f6164" stroke-width="5"/><path d="M54 8c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#3d9bd6"/>',
  raio: '<rect x="10" y="6" width="44" height="52" rx="6" fill="#8b8d90"/><path d="M36 12 21 35h10l-4 17 16-23H33z" fill="#ffc83d"/>',
  piso: '<path d="M7 7h23v23H7zM34 34h23v23H34z" fill="#d9541e"/><path d="M34 7h23v23H34zM7 34h23v23H7z" fill="#e9b184"/>',
  rolo: '<rect x="8" y="8" width="42" height="17" rx="4" fill="#d9541e"/><path d="M50 16h7v15H32v8" stroke="#5f6164" stroke-width="4"/><path d="M32 39v18" stroke="#d98a3d" stroke-width="8"/>',
  torneira: '<path d="M8 30h26a14 14 0 0 1 14 14v5" stroke="#8b8d90" stroke-width="11"/><path d="M22 30V15M12 13h20" stroke="#5f6164" stroke-width="6"/><path d="M48 52c3 3 4 5 4 7a4 4 0 0 1-8 0c0-2 1-4 4-7z" fill="#3d9bd6"/>',
  porta: '<rect x="14" y="5" width="36" height="54" rx="2" fill="#d98a3d"/><path d="M21 12h22v16H21zM21 34h22v18H21z" fill="#b8692a"/><circle cx="45" cy="32" r="2.5" fill="#ffc83d"/>',
  base: '<path d="M6 44h52v13H6z" fill="#8b8d90"/><path d="M12 30h10v14H12zM42 30h10v14H42z" fill="#a5a7aa"/><path d="M15 30V10M19 30V14M45 30V10M49 30V14" stroke="#8a4b2a" stroke-width="3"/>',
  capacete: '<path d="M10 42a22 22 0 0 1 44 0z" fill="#e8872b"/><path d="M27 20h10v14H27z" fill="#f5a94f"/><path d="M5 42h54v7H5z" fill="#d9541e"/>'
};
const DES = [[/demol|quebra|retirada|remo[cç]/, 'marreta'], [/hidr|encan|esgoto|[aá]gua|cano/, 'cano'], [/el[eé]tr|fia[cç]|tomada|luz/, 'raio'], [/telha|cobertura|laje|calha/, '*telhado'], [/revest|piso|azulej|cer[aâ]m|porcel|rejunte|contrapiso/, 'piso'], [/reboco|embo[cç]o|chapisco|massa|gesso|acabamento/, '*reboco'], [/parede|alvenaria|tijol|muro|bloco/, '*paredes'], [/pint|tinta/, 'rolo'], [/lou[cç]|met[ai]|torneira|banheir|pia/, 'torneira'], [/porta|janela|esquadr|port[aã]o/, 'porta'], [/funda|base|alicerce|sapata|viga|pilar|coluna|concret/, 'base']];
const figura = nome => { const k = (DES.find(x => x[0].test(String(nome).toLowerCase())) || [0, 'capacete'])[1]; return k[0] === '*' ? icone('pedreiro-' + k.slice(1)) : `<svg class="cr-ic" viewBox="0 0 64 64" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[k]}</svg>`; };
// d: {titulo, num, sub, et: [{n, v, st: 'paga' | 'cobrada' | 'agora' | 'depois', fotos, minis}], rec, tot, avisos, extra, resto, pri, base}
function pedreiro(f, d) {
  const pc = d.tot ? Math.round(d.rec / d.tot * 100) : 0;
  const linha = (x, k) => `<button class="cr-etapa ${x.st}${x.atual ? ' atual' : ''}" data-a="obrEtapa" data-i="${k}">${figura(x.n)}<span class="cr-t"><b>${esc(x.n)}</b>${x.fotos || x.st === 'cobrada' ? `<small>${x.minis}${[x.fotos ? x.fotos + (x.fotos === 1 ? ' foto' : ' fotos') : '', x.st === 'cobrada' ? 'cobrada, falta receber' : ''].filter(Boolean).join(' · ')}</small>` : ''}</span><span class="v">${fmt(x.v)}</span>
    ${x.st === 'paga' ? '<span class="cr-selo ok">Pago</span>' : x.st === 'cobrada' ? '<span class="cr-selo al">Receber</span>' : x.st === 'agora' ? '<span class="cr-selo al">Agora</span>' : `<span class="cr-cad" role="img" aria-label="ainda não começou"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="currentColor" stroke-width="2.6"/><rect x="4.5" y="10.5" width="15" height="11" rx="2" fill="currentColor"/></svg></span>`}</button>`;
  return {cena: true, faixa: `<p class="rot">${esc(d.titulo)}</p>${minha(f, foto('pedreiro-casa', 'cr-casa', 1170, 689))}<p class="num txt">${esc(d.num)}</p><div class="cr-barras" role="img" aria-label="${pc}% recebido">${d.et.map(x => `<i class="${x.st}"></i>`).join('')}</div><p class="sub">${d.sub}</p>`,
    corpo: `<div class="cr-dir">${paraHoje(f)}${d.topo}<section class="cartao cr-etapas" aria-label="Etapas da obra">${d.et.map(linha).join('')}<p class="cr-rec"><span>Recebido <b>${fmt(d.rec)}</b> de ${fmt(d.tot)}</span><b>${pc}%</b></p></section></div>
      ${d.pri.replace('data-a="obrCobrar">', m => m + '<span>' + svg('camera', 'cr-cam')).replace('</button>', m => (d.pri.includes('data-a="obrCobrar"') ? '</span>' : '') + m)}<div class="cr-dir dois">${d.temExtra ? `<button class="cr-mais" data-a="obrExtra">${'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'}Apareceu um extra</button>` : ''}<div class="lado">${d.resto}</div>${d.base}</div>`};
}

/* ---------- confeitaria: a próxima encomenda na vitrine, quanto custa e quanto cobrar ---------- */
// d: {p: {id, tit, para, quando, custo: [[nome, valor]...] | null, total, sobra, fatias, estado}, subiu, pri, nova, rot, n, sub, lista}
const FIG = ['confeitaria-ingredientes', 'confeitaria-embalagem', 'confeitaria-gas'];
function confeitaria(f, d) {
  const p = d.p;
  return {cena: true, faixa: minha(f, `<div class="cr-vitrine">${foto('confeitaria-bolo', 'cr-bolo', 1122, 1402)}<p class="cr-tit">${esc(p ? p.tit : 'Vitrine livre')}</p><p class="cr-dia"><span>${p ? `<b>${esc(p.para)}</b> · ${esc(p.quando)}` : 'nenhuma encomenda marcada'}</span></p></div>`),
    corpo: `<div class="cr-dir">${p ? `<section class="cartao cr-custo" aria-label="Quanto custa"><h2>Quanto custa</h2>${p.custo ? p.custo.map(x => `<div class="lin">${icone(FIG[x[2]])}<span>${esc(x[0])}</span><span class="v">${fmt(x[1])}</span></div>`).join('') : `<p class="peq nota">${esc(p.falta)}</p>`}</section>
      <button class="cr-preco" data-a="encVer" data-id="${esc(p.id)}" aria-label="Abrir a encomenda"><span><small>Cobra</small><b>${fmt(p.total)}</b></span><span>${p.custo ? `<b class="cr-sobra${p.sobra < 0 ? ' neg' : ''}">${p.sobra < 0 ? 'Falta' : 'Sobra'} ${fmt(Math.abs(p.sobra))}</b>` : ''}<small>${esc(p.fatias || p.estado)}</small></span></button>${p.custo && p.fatias ? `<p class="cr-estado">${esc(p.estado)}</p>` : ''}` : ''}
      ${d.subiu ? `<button class="cr-aviso al" data-a="hjAba" data-id="receitas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20.5h20z"/><path d="M12 9.5v5M12 17.4v.1" class="cr-traco"/></svg><span>${esc(d.subiu)} subiu</span></button>` : ''}${paraHoje(f, d.subiu ? 1 : 0)}</div>
      ${d.pri}<div class="cr-dir dois">${d.nova}<div class="cr-cab"><h2 class="rot">${esc(d.rot)}</h2><p class="num">${d.n}</p></div><p class="sub">${esc(d.sub)}</p><div class="lado">${d.lista}</div>${d.tira}</div>`};
}
return {nome: 'cara', u: {barbeiro, pedreiro, confeitaria}};
});

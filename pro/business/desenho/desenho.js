/* Lectnex Business · desenho: mostra uma ficha (?p=barbeiro), a folha com as 13 (?folha=1, &tapado=1 cobre o nome)
   ou a lista para escolher. Só desenho: os botões não gravam nada. */
(function () {
'use strict';
const F = window.LX_FICHAS, IC = window.LX_ICONES, q = new URLSearchParams(location.search), raiz = document.getElementById('raiz');
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;
const tapado = q.get('tapado') === '1' ? '&tapado=1' : '';

function tela(f) {
  document.title = 'Lectnex Business · ' + f.nome;
  return `<div class="app${tapado ? ' tapado' : ''}" style="--cor:${f.cor};--tinta:${f.tinta};--forte:${f.forte}">
    <main>
      <header class="faixa">
        <div class="topo"><span class="marca">Lectnex <b>Business</b></span><span class="prof">${esc(f.nome)}</span></div>
        <p class="rot">${esc(f.rot)}</p>
        <p class="num${f.txt ? ' txt' : ''}">${esc(f.num)}</p>
        <p class="sub">${esc(f.sub)}</p>${f.listra ? '<i class="listra"></i>' : ''}
      </header>
      <div class="corpo">
        <section class="cartao">${f.ferramenta}</section>
        <div class="acoes"><button class="pri">${esc(f.acao)}</button>
        <a class="hoje" href="#"><span>${esc(f.hoje[0])}</span><b>${esc(f.hoje[1])} ›</b></a></div>
      </div>
    </main>
    <nav class="tabs" aria-label="Menu"><p class="lat">Lectnex <b>Business</b></p>${f.menu.map(([nome, ic], i) => `<button${i ? '' : ' class="on" aria-current="page"'}>${svg(ic)}<span>${esc(nome)}</span></button>`).join('')}</nav>
  </div>`;
}
function folha() {
  return `<div class="folha"><h1>${tapado ? 'De quem é cada tela?' : 'Lectnex Business · as 13 primeiras'}</h1>
    <p>${tapado ? 'O nome da profissão está coberto. Se der para acertar pela tela, o desenho passou.' : 'Tela inicial de cada profissão, com dados de exemplo.'}</p>
    <div class="grade">${F.map((f, i) => `<figure><div class="moldura"><iframe src="?p=${f.id}${tapado}" title="${tapado ? 'Tela ' + (i + 1) : esc(f.nome)}" loading="eager"></iframe></div><figcaption><i>${i + 1}</i>${tapado ? '?' : esc(f.nome)}</figcaption></figure>`).join('')}</div></div>`;
}
function lista() {
  return `<div class="lista"><h1>Lectnex Business</h1><p>Desenho das 13 primeiras profissões. Toque em uma para ver a tela inicial. Os dados são de exemplo.</p>
    ${F.map(f => `<a href="?p=${f.id}"><i style="background:${f.cor}"></i>${esc(f.nome)}<small>${f.menu.map(m => m[0]).join(' · ')}</small></a>`).join('')}
    <a href="?folha=1"><i style="background:#0C1A2A"></i>Ver as 13 juntas</a><a href="?folha=1&tapado=1"><i style="background:#0C1A2A"></i>Prova do nome tapado</a></div>`;
}
const f = F.find(x => x.id === q.get('p'));
// "R$ 495" nunca quebra no meio
raiz.innerHTML = (f ? tela(f) : q.get('folha') ? folha() : lista()).replace(/R\$ /g, () => 'R$\u00A0');
})();

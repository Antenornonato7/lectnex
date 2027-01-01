/* Lectnex Business · eletricista (Entrega 5, segunda parte): a planta com os pontos, que vira preço.
   O preço de cada ponto é da pessoa e ela diz uma vez. Em cada serviço, conta os pontos por cômodo (tomada, interruptor,
   ponto de luz, chuveiro ou ar) e a planta soma sozinha. Um toque vira orçamento com aceite (o mesmo link do combinado).
   A planta é um desenho dos cômodos com os pontos contados: não é a planta do imóvel, e nada é medido.
   Registros: 'fer' (fer-eletricista): {p: [tomada, interruptor, ponto de luz, chuveiro ou ar]}, em centavos
              'planta' {titulo, nome, tel, comodos: [{n, p: [quantos de cada]}], orc: id do orçamento} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo, apagarBloco} = R.u, C = L.mods.combinado;
const TIPOS = [['Tomada', 'tomada', 'tomadas', '80'], ['Interruptor', 'interruptor', 'interruptores', '70'], ['Ponto de luz', 'ponto de luz', 'pontos de luz', '138'], ['Chuveiro ou ar', 'chuveiro ou ar', 'chuveiros ou ar', '220']];
const COMUNS = ['Sala', 'Cozinha', 'Quarto', 'Banheiro', 'Área de serviço', 'Garagem', 'Varanda', 'Corredor'];
const st = () => ui.pnt || (ui.pnt = {tela: '', id: null, cm: 0, form: null, apagar: false});
ESTADOS.pnt = () => ui.pnt;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const precos = f => { const c = itens.pega('fer-' + f.id); return c && Array.isArray(c.p) && c.p.some(v => v > 0) ? TIPOS.map((_, i) => c.p[i] || 0) : null; };
const plantas = f => doProf('planta', f).filter(p => p.titulo && Array.isArray(p.comodos)).sort((a, b) => (b.upd || 0) - (a.upd || 0));
const atual = f => { const s = st(), ps = plantas(f); return ps.find(p => p.id === s.id) || ps[0] || null; };
const conta = pl => TIPOS.map((_, i) => pl.comodos.reduce((t, c) => t + (c.p[i] || 0), 0));
const nPontos = n => n + (n === 1 ? ' ponto' : ' pontos');
const soma = a => a.reduce((t, v) => t + v, 0);
const valor = (pr, q) => q.reduce((t, n, i) => t + n * pr[i], 0);
const linhas = (pr, q) => q.map((n, i) => n ? [n + ' ' + TIPOS[i][n === 1 ? 1 : 2], n * pr[i]] : null).filter(Boolean);   // cada tipo vira uma linha do orçamento
const totalComb = c => (c.itens || []).reduce((t, i) => t + (i[1] || 0), 0);
// o símbolo de cada ponto, na planta e na conta
const sim = (t, x, y) => t === 0 ? `<circle cx="${x}" cy="${y}" r="6" fill="var(--forte)"/>` : t === 1 ? `<rect x="${x - 5.5}" y="${y - 5.5}" width="11" height="11" rx="2" fill="currentColor"/>`
  : t === 2 ? `<g fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="${x}" cy="${y}" r="7"/><path d="M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10"/></g>` : `<path d="M${x} ${y - 7.5}l7.5 7.5-7.5 7.5-7.5-7.5z" fill="none" stroke="var(--forte)" stroke-width="2.2"/>`;
const simLeg = t => `<svg class="sim" viewBox="0 0 16 16" aria-hidden="true">${sim(t, 8, 8)}</svg>`;
function desenho(pl) {
  const cs = pl.comodos, n = cs.length, rows = Math.ceil(n / 2) || 1, cw = 152, ch = 84, H = rows * (ch + 4) + 8;
  const sala = (c, i) => { const so1 = i === n - 1 && n % 2 === 1, x = 6 + (i % 2) * (cw + 4), y = 6 + Math.floor(i / 2) * (ch + 4), w = so1 ? cw * 2 + 4 : cw, cab = so1 ? 13 : 6, pts = []; c.p.forEach((q, t) => { for (let k = 0; k < q; k++) pts.push(t); });
    const max = cab * 2, mostra = pts.length > max ? pts.slice(0, max - 1) : pts;
    return `<rect x="${x}" y="${y}" width="${w}" height="${ch}" fill="none" stroke="currentColor" stroke-width="2.5"/><text x="${x + 8}" y="${y + 17}" font-family="Inter,sans-serif" font-size="11" font-weight="700" fill="var(--mut)">${esc(c.n.toUpperCase().slice(0, 18))}</text>`
      + mostra.map((t, k) => sim(t, x + 18 + (k % cab) * 22, y + 38 + Math.floor(k / cab) * 24)).join('') + (pts.length > max ? `<text x="${x + 18 + ((max - 1) % cab) * 22 - 8}" y="${y + 38 + 24 + 4}" font-family="Inter,sans-serif" font-size="11" font-weight="700" fill="var(--mut)">+${pts.length - max + 1}</text>` : ''); };
  return `<svg class="planta" viewBox="0 0 320 ${H}" role="img" aria-label="Desenho dos cômodos com os pontos contados em cada um">${cs.map(sala).join('')}</svg>`;
}
const cmSeg = (pl, a, on) => `<div class="comodos" role="group" aria-label="Cômodos">${pl.comodos.map((c, i) => `<button data-a="${a}" data-i="${i}"${i === on ? ' class="on" aria-pressed="true"' : ''}><b>${soma(c.p)}</b><small>${esc(c.n)}</small></button>`).join('')}</div>`;

/* ---------- telas ---------- */
function meusPrecos(f, comeco) {
  const s = st(); if (!s.form || s.tela !== 'precos') { const c = itens.pega('fer-' + f.id) || {}, p = Array.isArray(c.p) ? c.p : []; s.tela = 'precos'; s.comeco = comeco; s.form = {p0: txtDin(p[0] || 0), p1: txtDin(p[1] || 0), p2: txtDin(p[2] || 0), p3: txtDin(p[3] || 0)}; ui.ocupado = true; }
  const fo = s.form;
  return {compacta: !s.comeco, faixa: `${s.comeco ? '' : `<button class="volta" data-a="pntPlanta">‹ ${esc(f.menu[0][0])}</button>`}<p class="rot">${s.comeco ? 'Seus pontos' : 'Meus preços'}</p><p class="num txt">${s.comeco ? 'Dois minutos' : 'Por ponto'}</p><p class="sub">${s.comeco ? 'Diga quanto você cobra por ponto. Depois, é só contar os pontos de cada cômodo.' : 'Valem para todas as plantas.'}</p>${s.comeco ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Quanto você cobra por ponto"><h2>Quanto você cobra por ponto</h2>${TIPOS.map((t, i) => `<label class="campo r"><span>${simLeg(i)} ${t[0]}<small>${['mão de obra, por tomada', 'por interruptor', 'lâmpada, spot ou arandela', 'com linha própria até o quadro'][i]}</small></span><input id="pnt-p${i}" data-f="p${i}" inputmode="decimal" autocomplete="off" enterkeyhint="${i === 3 ? 'done' : 'next'}" value="${esc(fo['p' + i])}" placeholder="${t[3]}"></label>`).join('')}
      <p class="peq nota">O que você não faz pode ficar em branco.</p></section></div>
      <div class="acoes"><button class="pri" data-a="pntPrecosSalvar">Guardar os meus preços</button>${s.comeco ? L.tira(f) : ''}</div>`};
}
function nova(f, primeira) {
  const s = st(); if (!s.form || s.tela !== 'nova') { s.tela = 'nova'; s.form = {titulo: '', nome: '', tel: '', cms: COMUNS.slice(0, 4)}; ui.ocupado = true; }
  const fo = s.form, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: !primeira, faixa: `${primeira ? '' : `<button class="volta" data-a="pntPlanta">‹ ${esc(f.menu[0][0])}</button>`}<p class="rot">${primeira ? 'Primeira planta' : 'Planta nova'}</p><p class="num txt">${esc(so(fo.titulo, 26)) || 'Qual é o serviço?'}</p><p class="sub">${fo.cms.length} ${fo.cms.length === 1 ? 'cômodo' : 'cômodos'} para marcar</p>${primeira ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O serviço"><datalist id="pnt-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('pnt', 'titulo', 'Qual é o serviço', fo.titulo, {txt: 1, ex: 'Apartamento do Sr. Jorge'})}${campo('pnt', 'nome', 'Cliente', fo.nome, {txt: 1, lista: 'pnt-nomes'})}${campo('pnt', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}</section>
      <section class="cartao" aria-label="Cômodos"><h2>Cômodos</h2><div class="seg n2" role="group" aria-label="Cômodos do serviço">${COMUNS.map(n => `<button data-a="pntCm" data-n="${esc(n)}"${fo.cms.includes(n) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n}</button>`).join('')}</div>
        <p class="peq nota">Dá para pôr outros depois, com o nome que quiser.</p></section></div>
      <div class="acoes"><button class="pri" data-a="pntNovaSalvar">Começar a marcar os pontos</button>${primeira ? L.tira(f) : ''}</div>`};
}
function inicio(f) {
  const pr = precos(f); if (!pr) return meusPrecos(f, true);
  const pl = atual(f); if (!pl) return nova(f, true);
  const q = conta(pl), n = soma(q), v = valor(pr, q), c = pl.orc && itens.pega(pl.orc), emDia = c && totalComb(c.itens ? {itens: c.itens.filter(i => !i[2])} : c) === v, outras = plantas(f).length - 1;
  const conteudo = `${n ? `<div class="conta">${q.map((k, i) => k ? `${simLeg(i)}<span>${k} ${TIPOS[i][k === 1 ? 1 : 2]} × ${pr[i] ? fmt(pr[i]) : 'sem preço'}</span><b>${fmt(k * pr[i])}</b>` : '').join('')}</div>` : ''}
        <h2 class="sub3">Cômodos</h2>${cmSeg(pl, 'pntComodo', -1)}
        ${c ? `<p class="estado">${c.aceito ? 'Orçamento aceito por ' + esc(c.aceito.por || pl.nome) + '.' : 'Orçamento enviado. Esperando o aceite.'}${emDia ? '' : ' Os pontos mudaram depois dele.'}</p>` : ''}
        <button class="link" data-a="pntLista">${outras > 0 ? 'Outras plantas (' + outras + ') e meus preços' : 'Planta nova e meus preços'}</button>`;
  const r = {faixa: `<p class="rot">${esc(pl.titulo)}</p><p class="num">${nPontos(n)}</p><p class="sub">${n ? 'dá ' + fmt(v) : 'toque em um cômodo e conte os pontos'}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A planta">${desenho(pl)}
        ${conteudo}</section>${L.mods.parede ? L.mods.parede.u.cartao(pl) : ''}</div>
      <div class="acoes">${c && emDia ? `<button class="pri" data-a="pntVerOrc">Ver o orçamento</button>` : `<button class="pri" data-a="pntOrcar">Virar orçamento</button>`}<button class="hoje" data-a="pntNovoComodo"><span>Marque os pontos por cômodo</span><b>Novo cômodo ›</b></button></div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {pl, n, v, c, emDia, nomes: pl.comodos.map(x => soma(x.p)), nPontos, conteudo, guarda, parede: L.mods.parede ? L.mods.parede.u.cartao(pl) : ''}) : r;
}
function comodo(f) {
  const s = st(), pr = precos(f), pl = atual(f); if (!pl || !pr || !pl.comodos[s.cm]) { s.tela = ''; return inicio(f); }
  const c = pl.comodos[s.cm], n = soma(c.p);
  return {compacta: true, faixa: `<button class="volta" data-a="pntPlanta">‹ ${esc(pl.titulo)}</button><p class="rot">${esc(c.n)}</p><p class="num">${nPontos(n)}</p><p class="sub">${fmt(valor(pr, c.p))} só neste cômodo</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pontos do cômodo">${cmSeg(pl, 'pntComodo', s.cm)}
        ${TIPOS.map((t, i) => `<div class="passo${i ? '' : ' sep2'}"><span><b>${simLeg(i)} ${t[0]}</b><small class="peq">${pr[i] ? fmt(pr[i]) + ' cada' + (c.p[i] ? ' · ' + fmt(c.p[i] * pr[i]) : '') : 'sem preço: diga em Meus preços'}</small></span><span class="pm curto"><button data-a="pntPasso" data-t="${i}" data-d="-1" aria-label="Menos: ${t[1]}">−</button><b>${c.p[i] || 0}</b><button data-a="pntPasso" data-t="${i}" data-d="1" aria-label="Mais: ${t[1]}">+</button></span></div>`).join('')}</section>
      <section class="cartao" aria-label="Sobre os preços"><p class="peq">Os preços por ponto são os seus. Mude uma vez em Meus preços e valem para todas as plantas.</p>
        ${s.apagar ? `<p class="estado">Tirar ${esc(c.n)} desta planta? Os pontos dele saem da conta.</p><button class="sec larga perigo" data-a="pntTirarSim">Tirar o cômodo</button><button class="link" data-a="pntTirarNao">Não tirar</button>` : `<button class="link perigo" data-a="pntTirar">Tirar este cômodo</button>`}</section></div>
      <div class="acoes"><button class="pri" data-a="pntPlanta">Pronto: voltar para a planta</button></div>`};
}
function novoComodo(f) {
  const s = st(), pl = atual(f); if (!pl) { s.tela = ''; return inicio(f); }
  const tem = pl.comodos.map(c => c.n.toLowerCase()), sug = COMUNS.concat(['Quarto 2', 'Banheiro 2', 'Suíte', 'Quintal']).filter(n => !tem.includes(n.toLowerCase())).slice(0, 8);
  return {compacta: true, faixa: `<button class="volta" data-a="pntPlanta">‹ ${esc(pl.titulo)}</button><p class="rot">Novo cômodo</p><p class="num txt">Qual é?</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Novo cômodo"><div class="seg n2" role="group" aria-label="Cômodos comuns">${sug.map(n => `<button data-a="pntPorCm" data-n="${esc(n)}">${n}</button>`).join('')}</div>
      <div class="sep2">${campo('pnt', 'cm', 'Ou escreva o nome', s.form.cm, {txt: 1, ex: 'Escritório', fim: 1})}</div></section></div>
      <div class="acoes"><button class="pri" data-a="pntPorCm">Pôr o cômodo</button></div>`};
}
function orcar(f) {
  const s = st(), pr = precos(f), pl = atual(f); if (!pl || !pr) { s.tela = ''; return inicio(f); }
  const q = conta(pl), ls = linhas(pr, q), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="pntPlanta">‹ ${esc(f.menu[0][0])}</button><p class="rot">Orçamento para ${esc(pl.nome || 'o cliente')}</p><p class="num">${fmt(valor(pr, q))}</p><p class="sub">${nPontos(soma(q))} em ${pl.comodos.length} ${pl.comodos.length === 1 ? 'cômodo' : 'cômodos'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Veio da planta"><h2>Veio da planta</h2>${ls.map((l, i) => `<div class="lin"><span><b>${esc(l[0])}</b><small>${fmt(l[1] / parseInt(l[0], 10))} cada</small></span><span class="v">${fmt(l[1])}</span></div>`).join('')}</section>
      <section class="cartao" aria-label="Quando e sinal">${campo('pnt', 'quando', 'Quando', fo.quando, {txt: 1, ex: f.comb.exQuando})}${campo('pnt', 'sinal', 'Sinal para reservar', fo.sinal, {modo: 'decimal', ex: '0', fim: 1, dica: L.S.pix ? 'O cliente recebe o seu Pix copia e cola com este valor.' : 'Cadastre o seu Pix em ' + f.cob.titulo + ' para o código ir junto.'})}
        <p class="peq nota">As regras já vão escritas: material por conta do cliente e o que aparecer fora do orçamento vira extra, com novo aceite.</p></section></div>
      <div class="acoes"><button class="pri" data-a="pntGerar">Gerar o link para o aceite</button></div>`};
}
function lista(f) {
  const s = st(), pr = precos(f), ps = plantas(f), at = atual(f);
  return {compacta: true, faixa: `<button class="volta" data-a="pntPlanta">‹ ${esc(f.menu[0][0])}</button><p class="rot">Plantas</p><p class="num">${ps.length}</p><p class="sub">${ps.length === 1 ? 'serviço com os pontos contados' : 'serviços com os pontos contados'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Plantas">${ps.map(p => { const q = conta(p); return `<button class="lin dia" data-a="pntAbrir" data-id="${esc(p.id)}"><span><b>${esc(p.titulo)}</b><small>${nPontos(soma(q))}${p.nome ? ' · ' + esc(p.nome) : ''}${at && p.id === at.id ? ' · aberta' : ''}</small></span><span class="v">${fmt(valor(pr, q))} ›</span></button>`; }).join('')}
        <button class="sec larga" data-a="pntPrecos">Meus preços por ponto</button>${at ? apagarBloco(s, 'a planta ' + at.titulo, 'pntApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="pntNova">Planta nova</button></div>`};
}

/* ---------- ações ---------- */
const paraPlanta = msg => { const s = st(); s.tela = ''; s.form = null; s.apagar = false; ui.comb = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const guarda = (pl, muda) => itens.poe(pl.id, 'planta', Object.assign({}, pl, muda));
Object.assign(A, {
  pntPlanta: () => paraPlanta(),
  pntPrecos: () => { const s = st(); s.tela = 'precos'; s.form = null; meusPrecos(L.ficha(), false); s.comeco = false; L.render(); topo(); },
  pntPrecosSalvar: () => {
    const f = L.ficha(), fo = st().form, p = [0, 1, 2, 3].map(i => lerDin(fo['p' + i]));
    if (p.includes(null)) return L.aviso('Confira os números: use só algarismos e vírgula.');
    if (!p.some(v => v > 0)) { const e = L.$('#pnt-p0'); if (e) e.focus(); return L.aviso('Diga o preço de pelo menos um tipo de ponto.'); }
    itens.poe('fer-' + f.id, 'fer', {id: 'fer-' + f.id, prof: f.id, p}); paraPlanta('Preços guardados');
  },
  pntNova: () => { const s = st(); s.tela = 'nova'; s.form = null; nova(L.ficha(), false); L.render(); topo(); const e = L.$('#pnt-titulo'); if (e) e.focus(); },
  pntCm: el => { const fo = st().form; if (!fo || !fo.cms) return; const n = el.dataset.n, i = fo.cms.indexOf(n); if (i >= 0) fo.cms.splice(i, 1); else fo.cms.push(n); redesenha(); },
  pntNovaSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, titulo = so(fo.titulo, 60), nome = so(fo.nome, 60), tel = lerTel(fo.tel);
    if (!titulo) { const e = L.$('#pnt-titulo'); if (e) e.focus(); return L.aviso('Diga qual é o serviço.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (!fo.cms.length) return L.aviso('Escolha pelo menos um cômodo.');
    const q = nome ? R.conhece(f, nome, tel) : {nome: '', tel: tel || ''}, id = novoId('planta', f);
    itens.poe(id, 'planta', {id, prof: f.id, titulo, nome: q.nome, tel: q.tel, comodos: COMUNS.filter(n => fo.cms.includes(n)).map(n => ({n, p: [0, 0, 0, 0]})), orc: ''});
    s.id = id; s.cm = 0; s.tela = 'comodo'; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo();
  },
  pntAbrir: el => { st().id = el.dataset.id; paraPlanta(); },
  pntLista: () => { const s = st(); s.tela = 'lista'; s.apagar = false; L.render(); topo(); },
  pntComodo: el => { const s = st(), de = s.tela; s.tela = 'comodo'; s.cm = +el.dataset.i || 0; s.apagar = false; if (de === 'comodo') redesenha(); else { L.render(); topo(); } },
  pntPasso: el => { const f = L.ficha(), s = st(), pl = atual(f), c = pl && pl.comodos[s.cm], t = +el.dataset.t || 0; if (!c) return;
    const p = c.p.slice(); p[t] = Math.max(0, Math.min(60, (p[t] || 0) + (+el.dataset.d || 0))); guarda(pl, {comodos: pl.comodos.map((x, i) => i === s.cm ? {n: x.n, p} : x)}); redesenha(); },
  pntNovoComodo: () => { const s = st(); s.tela = 'cnovo'; s.form = {cm: ''}; ui.ocupado = true; L.render(); topo(); },
  pntPorCm: el => { const f = L.ficha(), s = st(), pl = atual(f), n = so(el.dataset.n || (s.form && s.form.cm), 24); if (!pl) return;
    if (!n) { const e = L.$('#pnt-cm'); if (e) e.focus(); return L.aviso('Diga o nome do cômodo.'); }
    if (pl.comodos.length >= 16) return L.aviso('Cabem até 16 cômodos por planta.');
    if (pl.comodos.some(c => c.n.toLowerCase() === n.toLowerCase())) return L.aviso('Esse cômodo já está na planta.');
    guarda(pl, {comodos: pl.comodos.concat([{n, p: [0, 0, 0, 0]}])}); s.cm = pl.comodos.length; s.tela = 'comodo'; s.form = null; ui.ocupado = false; L.render(); topo(); },
  pntTirar: () => { st().apagar = true; redesenha(); }, pntTirarNao: () => { st().apagar = false; redesenha(); },
  pntTirarSim: () => { const f = L.ficha(), s = st(), pl = atual(f); if (pl) { if (L.mods.parede && pl.comodos[s.cm]) L.mods.parede.u.apaga(pl.id, pl.comodos[s.cm].n); guarda(pl, {comodos: pl.comodos.filter((_, i) => i !== s.cm)}); } paraPlanta('Cômodo tirado'); },
  pntOrcar: () => { const f = L.ficha(), s = st(), pl = atual(f), pr = precos(f); if (!pl || !pr) return; if (!valor(pr, conta(pl))) return L.aviso('Conte os pontos de pelo menos um cômodo.');
    s.tela = 'orcar'; s.form = {quando: '', sinal: ''}; ui.ocupado = true; L.render(); topo(); },
  pntGerar: async () => {
    const f = L.ficha(), s = st(), fo = s.form, pl = atual(f), pr = precos(f); if (!pl || !pr || s.indo) return;
    const sinal = lerDin(fo.sinal); if (sinal === null) return L.aviso('Confira o sinal: só números e vírgula.');
    const q = conta(pl), id = novoId('comb', f);
    itens.poe(id, 'comb', {id, prof: f.id, nome: pl.nome || 'Cliente', tel: pl.tel || '', titulo: so(pl.titulo, 80), itens: linhas(pr, q), quando: so(fo.quando, 80), sinal: sinal || 0, regras: f.comb.regras, assina: L.S.assina || (L.S.pix ? L.S.pix.nome : ''), versao: 0, link: ''});
    guarda(pl, {orc: id}); s.tela = 'orc'; s.form = null; s.indo = true; ui.ocupado = false; C.u.mostra(id, ['pntPlanta', f.menu[0][0]]); ui.comb.indo = true; L.render(); topo();
    const n = await C.u.gerar(itens.pega(id)); s.indo = false; if (ui.comb) ui.comb.indo = false; L.render(); if (n) L.aviso('Orçamento pronto. É só mandar.');
  },
  pntVerOrc: () => { const f = L.ficha(), s = st(), pl = atual(f); if (!pl || !pl.orc || !itens.pega(pl.orc)) return; s.tela = 'orc'; C.u.mostra(pl.orc, ['pntPlanta', f.menu[0][0]]); L.render(); topo(); },
  pntApagar: () => { st().apagar = true; redesenha(); }, pntApagarNao: () => { st().apagar = false; redesenha(); },
  pntApagarSim: () => { const f = L.ficha(), pl = atual(f); if (pl) { itens.tira(pl.id); if (L.mods.parede) L.mods.parede.u.apaga(pl.id); } st().id = null; paraPlanta('Planta apagada'); }
});

return {nome: 'pontos', u: {atual}, entrar: () => { if (ui.pnt) { ui.pnt.tela = ''; ui.pnt.form = null; ui.pnt.apagar = false; } },
  tela: f => { const s = st(); if (s.tela === 'orc') { if (ui.comb && ui.comb.volta && ui.comb.tela !== 'lista') return C.tela(f); s.tela = ''; ui.comb = null; }
    return s.tela === 'precos' ? meusPrecos(f, s.comeco) : s.tela === 'nova' && s.form ? nova(f, !atual(f)) : s.tela === 'comodo' ? comodo(f) : s.tela === 'cnovo' && s.form ? novoComodo(f) : s.tela === 'orcar' && s.form ? orcar(f) : s.tela === 'lista' ? lista(f) : inicio(f); }};
});

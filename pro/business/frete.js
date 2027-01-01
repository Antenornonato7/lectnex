/* Lectnex Business · frete e mudança (Entrega 5, primeira parte): a calculadora que abre a tela.
   Os preços são da pessoa e ela diz uma vez (saída por volume, km, andar sem elevador, ajudante e hora de espera).
   Depois, cada frete sai em quatro toques: volume, distância, andares e ajudante. O preço vira orçamento com aceite
   (o mesmo link do combinado) e, aceito, o frete entra sozinho em Fretes, no dia e na hora combinados.
   A distância é digitada: não há mapa. O endereço fica só no aparelho e na conta de quem faz o frete; não vai no link do cliente.
   Registro: 'fer' (fer-frete): {vol: [pequeno, meio baú, baú cheio], km, andar, ajud, esp, custo}, em centavos. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, diaLongo} = U, R = L.mods.receber, {so, novoId, doProf, ESTADOS, lerTel, campo} = R.u, C = L.mods.combinado;
const VOL = ['Pequeno', 'Meio baú', 'Baú cheio'], MAX = {km: 999, andar: 20, ajud: 6};
const st = () => ui.frt || (ui.frt = {tela: '', calc: {vol: 1, km: 10, andar: 0, ajud: 0}, form: null});
ESTADOS.frt = () => ui.frt;
const precos = f => { const c = itens.pega('fer-' + f.id); return c && Array.isArray(c.vol) && c.vol.length === 3 && c.vol.every(v => v > 0) ? c : null; };
const andarTxt = n => n ? n + 'º andar' : 'Térreo';
const fmtKm = c => 'R$ ' + (c / 100).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
// o que entra no preço: cada parte vira uma linha do orçamento
function partes(c, k) {
  const p = [['Saída, ' + VOL[k.vol].toLowerCase(), c.vol[k.vol]]];
  if (k.km && c.km) p.push([k.km + ' km', k.km * c.km]);
  if (k.andar && c.andar) p.push([k.andar + 'º andar sem elevador', k.andar * c.andar]);
  if (k.ajud && c.ajud) p.push([k.ajud + (k.ajud === 1 ? ' ajudante' : ' ajudantes'), k.ajud * c.ajud]);
  return p;
}
const total = (c, k) => partes(c, k).reduce((s, x) => s + x[1], 0);
const resumo = k => [VOL[k.vol].toLowerCase(), k.km + ' km', k.andar ? k.andar + 'º andar' : '', k.ajud ? k.ajud + (k.ajud === 1 ? ' ajudante' : ' ajudantes') : ''].filter(Boolean).join(' · ');
const custoTxt = (c, k) => [2 * k.km + ' km de ida e volta × ' + fmtKm(c.custo), fmt(Math.round(2 * k.km * c.custo / 100) * 100)];
const regras = (f, c) => c.esp ? f.comb.regras.replace(/^Espera[^\n]*/, 'Espera: 30 minutos grátis. Depois, ' + fmt(c.esp) + ' por hora.') : f.comb.regras;

/* ---------- telas ---------- */
function calc(f) {
  const c = precos(f); if (!c) return meusPrecos(f, true);
  const k = st().calc, t = total(c, k);
  const passo = (id, rot, peq, meio) => `<div class="passo"><span><b>${rot}</b><small class="peq" id="frt-s${id}">${esc(peq)}</small></span><span class="pm"><button data-a="frtPasso" data-k="${id}" data-d="-1" aria-label="Menos: ${rot.toLowerCase()}">−</button>${meio}<button data-a="frtPasso" data-k="${id}" data-d="1" aria-label="Mais: ${rot.toLowerCase()}">+</button></span></div>`;
  const r = {faixa: `<p class="rot">Este frete</p><p class="num" id="frt-vivo" aria-live="polite">${fmt(t)}</p><p class="sub" id="frt-sub">${esc(resumo(k))}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Calcular o frete">
      ${passo('vol', 'Volume', 'saída ' + fmt(c.vol[k.vol]), `<b>${VOL[k.vol]}</b>`)}
      ${passo('km', 'Distância', c.km ? fmt(c.km) + ' por km · ' + fmt(k.km * c.km) : 'km até a entrega', `<label class="kmc"><input id="frt-dist" inputmode="numeric" autocomplete="off" enterkeyhint="done" aria-label="Distância em km" value="${k.km}"><span>km</span></label>`)}
      ${passo('andar', 'Andares', k.andar ? 'sem elevador' + (c.andar ? ' · ' + fmt(k.andar * c.andar) : '') : 'térreo ou com elevador', `<b>${andarTxt(k.andar)}</b>`)}
      ${passo('ajud', 'Ajudante', c.ajud ? fmt(c.ajud) + ' cada' : 'não cobrado', `<b>${k.ajud}</b>`)}</section>
      <section class="cartao" aria-label="Espera e custo">${c.esp ? `<div class="lin"><span><b>Espera</b><small>30 min grátis · depois ${fmt(c.esp)} por hora</small></span><span class="v">no dia</span></div>` : ''}
        ${c.custo ? `<div class="lin"><span><b>Seu custo neste frete</b><small id="frt-custo">${esc(custoTxt(c, k)[0])}</small></span><span class="v" id="frt-custov">${custoTxt(c, k)[1]}</span></div>` : ''}
        <button class="sec larga${c.esp || c.custo ? '' : ' cola'}" data-a="frtPrecos">Meus preços de saída, km e andar</button></section></div>
      <div class="acoes"><button class="pri" data-a="frtMandar">Mandar o preço para o cliente</button>${L.tira(f)}</div>`};
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {c, k, t, resumo: resumo(k), custo: c.custo ? custoTxt(c, k) : null}) : r;
}
function meusPrecos(f, comeco) {
  const s = st(); if (!s.form || s.tela !== 'precos') { const c = itens.pega('fer-' + f.id) || {}, v = Array.isArray(c.vol) ? c.vol : [];
    s.tela = 'precos'; s.comeco = comeco; s.form = {v0: txtDin(v[0] || 0), v1: txtDin(v[1] || 0), v2: txtDin(v[2] || 0), km: txtDin(c.km || 0), andar: txtDin(c.andar || 0), ajud: txtDin(c.ajud || 0), esp: txtDin(c.esp || 0), custo: txtDin(c.custo || 0)}; ui.ocupado = true; }
  const fo = s.form, lin = (id, rot, dica, ex, fim) => `<label class="campo r"><span>${rot}<small>${dica}</small></span><input id="frt-${id}" data-f="${id}" inputmode="decimal" autocomplete="off" enterkeyhint="${fim ? 'done' : 'next'}" value="${esc(fo[id])}" placeholder="${ex}"></label>`;
  return {compacta: !s.comeco, faixa: `${s.comeco ? '' : '<button class="volta" data-a="frtCalc">‹ Calcular</button>'}<p class="rot">${s.comeco ? 'Calcular o frete' : 'Meus preços'}</p><p class="num txt">${s.comeco ? 'Dois minutos' : 'Uma vez só'}</p><p class="sub">${s.comeco ? 'Diga os seus preços uma vez. Depois, cada frete sai em quatro toques.' : 'A calculadora usa estes valores.'}</p>${s.comeco ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Saída, por volume"><h2>Saída, por volume</h2><div class="tres">${VOL.map((n, i) => `<label>${n}<input id="frt-v${i}" data-f="v${i}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(fo['v' + i])}" placeholder="${[80, 120, 180][i]}"></label>`).join('')}</div>
        <p class="peq nota">O que você cobra só para sair de casa com o veículo, conforme o tamanho da carga.</p></section>
      <section class="cartao" aria-label="O que soma no preço"><h2>O que soma no preço</h2>${lin('km', 'Por km', 'até a entrega', '5')}${lin('andar', 'Por andar sem elevador', 'a partir do 1º andar', '50')}${lin('ajud', 'Cada ajudante', 'pelo serviço todo', '120')}
        ${lin('esp', 'Hora de espera', '30 minutos grátis; depois, por hora', '40')}${lin('custo', 'Seu custo por km', 'combustível e desgaste; pode ficar em branco', '1,20', 1)}</section></div>
      <div class="acoes"><button class="pri" data-a="frtPrecosSalvar">Guardar os meus preços</button>${s.comeco ? L.tira(f) : ''}</div>`};
}
function mandar(f) {
  const s = st(), c = precos(f), k = s.calc, fo = s.form, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="frtCalc">‹ Calcular</button><p class="rot">Mandar o preço</p><p class="num">${fmt(total(c, k))}</p><p class="sub">${esc(resumo(k))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Para quem é o frete"><datalist id="frt-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('frt', 'nome', 'Para quem', fo.nome, {txt: 1, lista: 'frt-nomes'})}${campo('frt', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}
      <div class="duo"><label class="campo g">Dia do frete<input id="frt-dia" data-f="dia" type="date" min="${hoje()}" value="${esc(fo.dia)}"></label><label class="campo g">Hora<input id="frt-hora" data-f="hora" type="time" value="${esc(fo.hora)}"></label></div>
      ${campo('frt', 'local', 'De onde para onde', fo.local, {txt: 1, ex: 'Rua A, 10 → Rua B, 200', dica: 'Fica só com você, para o dia do frete. Não vai no link.'})}
      ${campo('frt', 'sinal', 'Sinal para reservar', fo.sinal, {modo: 'decimal', ex: '0', fim: 1, dica: L.S.pix ? 'O cliente recebe o seu Pix copia e cola com este valor.' : 'Cadastre o seu Pix em ' + f.cob.titulo + ' para o código ir junto.'})}
      <p class="peq nota">Com dia e hora, o frete entra sozinho em ${esc(f.menu[f.ag.tab][0])} quando o cliente aceitar.</p></section></div>
      <div class="acoes"><button class="pri" data-a="frtGerar">Gerar o orçamento</button></div>`};
}

/* ---------- ações ---------- */
const paraCalc = msg => { const s = st(); s.tela = ''; s.form = null; ui.comb = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
// enquanto digita os km, só os números mudam (a tela não é refeita e o teclado não fecha)
function pinta(f) { const c = precos(f), k = st().calc, poe = (id, t) => { const e = L.$('#' + id); if (e) e.textContent = t.replace(/R\$ /g, 'R$\u00A0'); }; if (!c) return;
  poe('frt-vivo', fmt(total(c, k))); poe('frt-sub', resumo(k)); if (c.km) poe('frt-skm', fmt(c.km) + ' por km · ' + fmt(k.km * c.km)); if (c.custo) { poe('frt-custo', custoTxt(c, k)[0]); poe('frt-custov', custoTxt(c, k)[1]); } }
Object.assign(A, {
  frtPasso: el => { const k = st().calc, id = el.dataset.k, d = +el.dataset.d || 0; if (id === 'vol') k.vol = (k.vol + d + 3) % 3; else if (MAX[id]) k[id] = Math.max(0, Math.min(MAX[id], k[id] + d)); redesenha(); },
  frtVol: el => { const v = +el.dataset.v; if (VOL[v]) { st().calc.vol = v; redesenha(); } },
  frtPrecos: () => { const s = st(); s.tela = 'precos'; s.form = null; s.comeco = false; L.render(); topo(); },
  frtCalc: () => paraCalc(),
  frtPrecosSalvar: () => {
    const f = L.ficha(), s = st(), fo = s.form, n = Object.fromEntries(Object.keys(fo).map(x => [x, lerDin(fo[x])]));
    if (Object.values(n).includes(null)) return L.aviso('Confira os números: use só algarismos e vírgula.');
    if (!(n.v0 > 0 && n.v1 > 0 && n.v2 > 0)) { const e = L.$(!n.v0 ? '#frt-v0' : !n.v1 ? '#frt-v1' : '#frt-v2'); if (e) e.focus(); return L.aviso('Diga a saída para os três tamanhos de carga.'); }
    itens.poe('fer-' + f.id, 'fer', {id: 'fer-' + f.id, prof: f.id, vol: [n.v0, n.v1, n.v2], km: n.km, andar: n.andar, ajud: n.ajud, esp: n.esp, custo: n.custo}); paraCalc('Preços guardados');
  },
  frtMandar: () => { const f = L.ficha(), s = st(); if (!precos(f)) return; s.tela = 'mandar'; s.form = {nome: '', tel: '', dia: '', hora: '', local: '', sinal: ''}; ui.ocupado = true; L.render(); topo(); const e = L.$('#frt-nome'); if (e) e.focus(); },
  frtGerar: async () => {
    const f = L.ficha(), s = st(), fo = s.form, c = precos(f), k = s.calc; if (!c || s.indo) return;
    const nome = so(fo.nome, 60), tel = lerTel(fo.tel), sinal = lerDin(fo.sinal), dia = fo.dia || '', hora = fo.hora || '';
    if (!nome) { const e = L.$('#frt-nome'); if (e) e.focus(); return L.aviso('Diga para quem é.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (dia && !ehData(dia)) return L.aviso('Confira o dia do frete.');
    if (dia && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) { const e = L.$('#frt-hora'); if (e) e.focus(); return L.aviso('Diga também a hora do frete.'); }
    if (sinal === null) return L.aviso('Confira o sinal: só números e vírgula.');
    const q = R.conhece(f, nome, tel), id = novoId('comb', f), hTxt = hora ? (+hora.slice(0, 2)) + 'h' + (hora.slice(3) === '00' ? '' : hora.slice(3)) : '';
    const reg = {id, prof: f.id, nome: q.nome, tel: q.tel, titulo: so('Frete: ' + resumo(k).replace(/ · /g, ', '), 80), itens: partes(c, k), quando: dia ? diaLongo(dia) + ', às ' + hTxt : '', sinal: sinal || 0, regras: regras(f, c),
      assina: L.S.assina || (L.S.pix ? L.S.pix.nome : ''), versao: 0, link: '', marca: dia ? {dia, hora, min: f.ag.dur, local: so(fo.local, 120)} : null};
    itens.poe(id, 'comb', reg); s.tela = 'orc'; s.form = null; s.indo = true; ui.ocupado = false; C.u.mostra(id, ['frtCalc', 'Calcular']); ui.comb.indo = true; L.render(); topo();
    const n = await C.u.gerar(itens.pega(id)); s.indo = false; if (ui.comb) ui.comb.indo = false; L.render(); if (n) L.aviso('Orçamento pronto. É só mandar.');
  }
});
document.addEventListener('input', ev => { if (ev.target.id !== 'frt-dist') return; const f = L.ficha(), v = ev.target.value.trim(); if (!f || !ui.frt) return; if (/^\d{0,3}$/.test(v)) { st().calc.km = +v || 0; pinta(f); } });
document.addEventListener('change', ev => { if (ev.target.id === 'frt-dist' && ui.frt) ev.target.value = st().calc.km; });

return {nome: 'frete', entrar: () => { if (ui.frt) { ui.frt.tela = ''; ui.frt.form = null; } },
  tela: f => { const s = st(); if (s.tela === 'orc') { if (ui.comb && ui.comb.volta && ui.comb.tela !== 'lista') return C.tela(f); s.tela = ''; ui.comb = null; }
    return s.tela === 'precos' ? meusPrecos(f, s.comeco) : s.tela === 'mandar' && s.form ? mandar(f) : calc(f); }};
});

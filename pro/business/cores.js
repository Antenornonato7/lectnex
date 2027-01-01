/* Lectnex Business · cabeleireiro · Cores: a fórmula de cada cliente, o tempo da tinta e a data do retoque.
   'cor' = uma fórmula por cliente: tons (tom e gramas), oxidante (volume e ml), quanto tempo a tinta age, de quantas em quantas
   semanas retoca e o dia da última vez. O relógio da tinta fica no registro (ini), para não se perder se a tela fechar.
   A última vez também é lida da agenda: horário de cor marcado como feito conta sozinho.
   Nada de saúde aqui: não há campo de observação (alergia e afins não são guardadas). */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {hoje, ehData, diaCurto, deISO, iso, p2} = U, R = L.mods.receber, {campo, apagarBloco, so, zap, novoId, doProf, ESTADOS, lerTel, telTxt, ddmm} = R.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const primeiro = n => (n || '').split(' ')[0], chave = n => (n || '').trim().toLowerCase();
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); }, dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5);
const hora = t => { const d = new Date(t); return d.getHours() + ':' + p2(d.getMinutes()); }, emMin = h => +h.slice(0, 2) * 60 + +h.slice(3);
const EHCOR = /\bcor\b|color|tint|mecha|luzes|raiz|retoque|tonaliz|descolor/i;
const st = () => ui.cor || (ui.cor = {tela: '', id: null, form: null, apagar: false});
ESTADOS.cor = () => ui.cor;

const cores = f => doProf('cor', f).filter(c => c.nome && Array.isArray(c.tons) && c.tons.length).sort((a, b) => chave(a.nome) < chave(b.nome) ? -1 : 1);
const deQuem = (f, nome) => cores(f).find(c => chave(c.nome) === chave(nome)) || null;
// a última vez: o que está na fórmula ou o último horário de cor feito na agenda, o que for mais novo
const ultima = (f, c) => doProf('marc', f).filter(m => m.st === 'feito' && chave(m.nome) === chave(c.nome) && EHCOR.test(m.oque || '') && ehData(m.dia || '')).reduce((d, m) => m.dia > d ? m.dia : d, ehData(c.dia || '') ? c.dia : '');
const retoque = (f, c) => { const u = ultima(f, c); return u ? mais(u, (c.sem || 5) * 7) : ''; };
const naHora = f => cores(f).map(c => [c, retoque(f, c)]).filter(([, r]) => r && r <= mais(hoje(), 7)).sort((a, b) => a[1] < b[1] ? -1 : 1);
const resumo = c => c.tons.map(t => t.t).join(' + ') + (c.ox ? ' · Ox ' + c.ox : '');
const anda = c => c.ini && Date.now() - c.ini < ((c.age || 35) + 90) * 6e4;            // relógio ligado (some sozinho uma hora e meia depois de vencer)
const resta = c => Math.ceil(((c.age || 35) * 6e4 - (Date.now() - c.ini)) / 6e4);
const rodando = f => cores(f).filter(anda).sort((a, b) => resta(a) - resta(b));
const deHoje = f => doProf('marc', f).filter(m => m.dia === hoje() && !m.st && deQuem(f, m.nome)).sort((a, b) => (a.hora || '') < (b.hora || '') ? -1 : 1);
const chipRet = r => { const n = dias(hoje(), r); return n < 0 ? `<span class="chip neg">passou ${-n} ${n === -1 ? 'dia' : 'dias'}</span>` : n === 0 ? '<span class="chip al">é hoje</span>' : `<span class="chip al">em ${n} ${n === 1 ? 'dia' : 'dias'}</span>`; };
// a cor do tom: do 1 (preto) ao 10 (loiro claríssimo), só para a fórmula ficar fácil de bater o olho
const NIVEL = ['#1B1512', '#2A1D17', '#3B2A20', '#4E3628', '#5F4230', '#74502F', '#8C6038', '#B48A56', '#D0AC74', '#E6CF9C'];
const tomCss = t => { const n = parseInt(String(t).replace(',', '.'), 10); return n >= 1 && n <= 10 ? `background:${NIVEL[n - 1]};color:${n >= 8 ? '#2A1B10' : '#fff'}` : 'background:var(--btn);color:var(--btnTinta)'; };
const tons = c => `<div class="tons">${c.tons.map(t => `<span style="${tomCss(t.t)}">${esc(t.t)}<small>${t.g ? t.g + ' g' : '&nbsp;'}</small></span>`).join('')}${c.ox ? `<span class="ox">Ox ${esc(String(c.ox))}<small>${c.oxml ? c.oxml + ' ml' : 'vol'}</small></span>` : ''}</div>`;
function chamar(f, c) { const u = ultima(f, c), r = retoque(f, c), sem = u ? Math.round(dias(u, hoje()) / 7) : 0, ag = L.mods.agenda, l = [];
  if (ag && f.ag) for (let i = 0; i < 14 && l.length < 3; i++) { const d = mais(hoje(), i), h = ag.u.livres(f, d); if (h.length) l.push(diaCurto(d) + ': ' + h.slice(0, 4).join(', ')); }
  return 'Oi, ' + primeiro(c.nome) + '! ' + (r && r <= mais(hoje(), 7) ? (sem > 1 ? 'Já faz ' + sem + ' semanas da sua cor: ' : 'Sua cor ') + 'está na hora do retoque.' : 'Seu retoque fica para ' + diaCurto(r) + '.') + (l.length ? '\nTenho livre:\n' + l.join('\n') + '\nQual horário fica melhor?' : ' Vamos marcar?'); }

function inicio(f) {
  const l = cores(f), and = rodando(f), prox = deHoje(f), ret = naHora(f), a = and[0], p = prox[0], pc = p && deQuem(f, p.nome), ic = svg(f.menu[ui.tab][1], 'motivo');
  if (!l.length) return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Nenhuma fórmula</p><p class="sub">Guarde a fórmula uma vez. Na próxima cor ela já está aqui, com o tempo da tinta e a data do retoque.</p>${ic}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Como funciona"><p>Tom, gramas, oxidante e quanto tempo a tinta age. O Lectnex avisa quando é hora de chamar para o retoque.</p></section></div><div class="acoes"><button class="pri" data-a="corNova">Guardar uma fórmula</button>${L.tira(f)}</div>`};
  const faixa = a ? `<p class="rot">A tinta de ${esc(primeiro(a.nome))} age</p><p class="num${resta(a) > 0 ? '' : ' txt'}">${resta(a) > 0 ? resta(a) + ' min' : 'Lavar'}</p><p class="sub">${resta(a) > 0 ? 'lavar às ' + hora(a.ini + a.age * 6e4) : 'o tempo acabou às ' + hora(a.ini + a.age * 6e4)}</p>${ic}`
    : p ? `<p class="rot">Próxima cor</p><p class="num">${esc((p.hora || '').replace(/^0/, ''))}</p><p class="sub">${esc(primeiro(p.nome) + ' · ' + resumo(pc))}</p>${ic}`
    : `<p class="rot">${ret.length === 1 ? 'Retoque para chamar' : 'Retoques para chamar'}</p><p class="num">${ret.length}</p><p class="sub">${ret.length ? esc(ret.slice(0, 3).map(([c]) => primeiro(c.nome)).join(', ')) + (ret.length > 3 ? ' e mais ' + (ret.length - 3) : '') : 'de ' + l.length + (l.length === 1 ? ' fórmula guardada' : ' fórmulas guardadas')}</p>${ic}`;
  return {faixa, corpo: `<div class="lado">
      ${and.length ? `<section class="cartao" aria-label="Tinta agindo"><h2>Tinta agindo</h2>${and.map(c => `<button class="lin dia" data-a="corAbrir" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>lavar às ${hora(c.ini + c.age * 6e4)}</small></span><span class="chip ${resta(c) > 0 ? 'ok' : 'neg'}">${resta(c) > 0 ? resta(c) + ' min' : 'lavar'}</span></button>`).join('')}</section>` : ''}
      ${prox.length ? `<section class="cartao" aria-label="Cores de hoje"><h2>Cores de hoje</h2>${prox.map(m => { const c = deQuem(f, m.nome); return `<button class="lin dia" data-a="corAbrir" data-id="${esc(c.id)}"><span><b>${esc((m.hora || '').replace(/^0/, '') + ' · ' + m.nome)}</b><small>${esc(resumo(c))}</small></span><span class="v">›</span></button>`; }).join('')}</section>` : ''}
      ${ret.length ? `<section class="cartao" aria-label="Hora do retoque"><h2>Hora do retoque</h2>${ret.map(([c, r]) => `<button class="lin dia" data-a="corAbrir" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>última cor: ${ddmm(ultima(f, c))}</small></span>${chipRet(r)}</button>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Fórmulas"><h2>Fórmulas</h2>${l.map(c => `<button class="lin dia" data-a="corAbrir" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>${esc(resumo(c))}</small></span><span class="v">›</span></button>`).join('')}</section></div>
    <div class="acoes"><button class="pri" data-a="corNova">Guardar uma fórmula</button>${L.tira(f)}</div>`};
}
function ver(f) {
  const s = st(), c = itens.pega(s.id); if (!c) { s.tela = ''; return inicio(f); }
  const u = ultima(f, c), r = retoque(f, c), on = anda(c), falta = on ? resta(c) : 0, fim = on ? c.ini + c.age * 6e4 : 0, msg = chamar(f, c), g = c.tons.reduce((x, t) => x + (t.g || 0), 0);
  let encaixe = '';
  if (on && falta > 5) { const ag = new Date(), am = ag.getHours() * 60 + ag.getMinutes(), px = doProf('marc', f).filter(m => m.dia === hoje() && !m.st && chave(m.nome) !== chave(c.nome) && emMin(m.hora || '00:00') >= am).sort((a, b) => a.hora < b.hora ? -1 : 1)[0];
    encaixe = px && emMin(px.hora) < am + falta ? `<div class="lin"><span><b>${esc(px.hora.replace(/^0/, '') + ' · ' + px.nome)}</b><small>chega antes de lavar</small></span></div>` : `<div class="lin"><span><b>Livre até as ${hora(fim)}</b><small>${falta >= 20 ? 'Cabe um encaixe de até ' + Math.floor((falta - 5) / 5) * 5 + ' min enquanto a tinta age' : 'Nenhum horário marcado antes de lavar'}</small></span></div>`; }
  else if (on) encaixe = `<p class="estado">${falta > 0 ? 'Falta pouco: prepare o lavatório.' : 'O tempo acabou. Hora de lavar.'}</p>`;
  const anda2 = on ? `<div class="anda" role="img" aria-label="${Math.max(0, Math.min(100, Math.round(100 - falta * 100 / c.age)))}% do tempo"><i style="width:${Math.max(0, Math.min(100, Math.round(100 - falta * 100 / c.age)))}%"></i></div>` : '';
  return {compacta: true, faixa: `<button class="volta" data-a="corInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${on ? 'A tinta age' : 'Fórmula de ' + esc(primeiro(c.nome)) + (u ? ' · a mesma de ' + ddmm(u) : '')}</p><p class="num${on && falta <= 0 ? ' txt' : ''}" id="cor-resta">${on ? (falta > 0 ? falta + ' min' : 'Lavar') : (c.age || 35) + ' min'}</p><p class="sub">${on ? (falta > 0 ? 'lavar às ' + hora(fim) : 'o tempo acabou às ' + hora(fim)) : 'é o tempo que a tinta age'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Fórmula"><h2>Fórmula de ${esc(c.nome)}</h2>${tons(c)}<p class="nota">${g ? '<b>' + g + ' g</b> de cor' : 'Cor'}${c.oxml ? ' + <b>' + c.oxml + ' ml</b> de oxidante' + (c.ox ? ' de ' + esc(String(c.ox)) + ' volumes' : '') : c.ox ? ' · oxidante de ' + esc(String(c.ox)) + ' volumes' : ''}</p>
        ${on ? `<h2>Tempo da tinta</h2>${anda2}${encaixe}<button class="link" data-a="corCancela">Parar o relógio sem anotar</button>` : `<button class="sec larga" data-a="corEditar">Corrigir a fórmula</button>${apagarBloco(s, 'a fórmula de ' + primeiro(c.nome), 'corApagar')}`}</section>
      ${on ? '' : `<section class="cartao" aria-label="Retoque"><h2>Retoque · a cada ${c.sem || 5} semanas</h2>${u ? `<div class="lin"><span><b>${diaCurto(r)}</b><small>última cor: ${ddmm(u)}</small></span>${r <= mais(hoje(), 7) ? chipRet(r) : ''}</div>` : '<p class="peq">Ainda sem data: conta a partir da primeira cor feita.</p>'}
        ${u ? `<p class="msg" id="cor-msg">${esc(msg)}</p><a class="sec larga centro" href="${esc(zap(c.tel, msg))}" target="_blank" rel="noopener">Chamar para o retoque</a>` : ''}</section>`}</div>
      <div class="acoes">${on ? '<button class="pri" data-a="corLavei">Lavei: cor feita hoje</button>' : `<button class="pri" data-a="corComeca">Começar o tempo da tinta: ${c.age || 35} min</button>`}</div>`};
}
function form(f) {
  const s = st(), fo = s.form, n = fo.n, sem = s.id ? [] : [...new Set(doProf('marc', f).filter(m => m.nome && m.dia >= hoje() && !m.st).sort((a, b) => a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0).map(m => m.nome))].filter(x => !deQuem(f, x)).slice(0, 3);
  const seg = (campoF, ops, cls, un) => `<div class="seg ${cls}">${ops.map(o => `<button data-a="corSeg" data-k="${campoF}" data-v="${o}"${+fo[campoF] === o ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${o}${un || ''}</button>`).join('')}</div>`;
  const tom = i => `<div class="dois meio"><label>Tom ${i + 1}<input id="cor-t${i}" data-f="t${i}" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(fo['t' + i] || '')}" placeholder="${['7.1', '7.0', '0.11'][i]}"></label><label>Gramas<input id="cor-g${i}" data-f="g${i}" inputmode="numeric" autocomplete="off" enterkeyhint="next" value="${esc(fo['g' + i] || '')}" placeholder="${['40', '20', '5'][i]}"></label></div>`;
  return {compacta: true, faixa: `<button class="volta" data-a="${s.id ? 'corVolta' : 'corInicio'}">‹ ${esc(s.id ? primeiro(fo.nome) : f.menu[ui.tab][0])}</button><p class="rot">${s.id ? 'Corrigir a fórmula' : 'Guardar uma fórmula'}</p><p class="num txt">${esc(so(fo.nome, 20)) || 'De quem?'}</p><p class="sub">tom, gramas, oxidante e tempo</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Cliente">${sem.length ? `<div class="rapido">${sem.map(x => `<button class="sec" data-a="corQuem" data-n="${esc(x)}">${esc(primeiro(x))}</button>`).join('')}</div>` : ''}
        ${campo('cor', 'nome', 'Cliente', fo.nome, {txt: 1, ex: 'como está na agenda'})}${campo('cor', 'tel', 'WhatsApp', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}</section>
      <section class="cartao" aria-label="Fórmula"><h2>Fórmula</h2>${Array.from({length: n}, (_, i) => tom(i)).join('')}${n < 3 ? '<button class="link" data-a="corMaisTom">Mais um tom</button>' : ''}
        <p class="sub2">Oxidante (volumes)</p>${seg('ox', [10, 20, 30, 40], 'n4')}${campo('cor', 'oxml', 'Quantos ml de oxidante', fo.oxml, {modo: 'numeric', ex: '90'})}
        <p class="sub2">A tinta age por</p>${seg('age', [20, 30, 35, 40, 45], 'n5', ' min')}
        <p class="sub2">Retoque a cada</p>${seg('sem', [4, 5, 6, 8], 'n4', ' sem')}
        <p class="peq nota">Só a fórmula. Alergia e outros dados de saúde não são guardados aqui.</p></section></div>
      <div class="acoes"><button class="pri" data-a="corSalvar">Guardar a fórmula</button></div>`};
}
const abre = (id, msg) => { const s = st(); s.tela = id ? 'ver' : ''; s.id = id || null; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const abreForm = (fo, id) => { const s = st(); s.tela = 'form'; s.id = id || null; s.form = fo; s.apagar = false; ui.ocupado = true; L.render(); topo(); };
const num = (v, max) => { const t = String(v || '').trim(); if (!t) return 0; return /^\d{1,4}$/.test(t) && +t <= max ? +t : null; };

Object.assign(A, {
  corInicio: () => abre(), corVolta: () => abre(st().id), corAbrir: el => abre(el.dataset.id),
  corNova: () => abreForm({nome: '', tel: '', n: 2, t0: '', g0: '', t1: '', g1: '', t2: '', g2: '', ox: 20, oxml: '', age: 35, sem: 5}),
  corEditar: () => { const c = itens.pega(st().id); if (!c) return; const fo = {nome: c.nome, tel: telTxt(c.tel || ''), n: Math.max(1, Math.min(3, c.tons.length)), ox: c.ox || 0, oxml: c.oxml ? String(c.oxml) : '', age: c.age || 35, sem: c.sem || 5}; [0, 1, 2].forEach(i => { fo['t' + i] = c.tons[i] ? c.tons[i].t : ''; fo['g' + i] = c.tons[i] && c.tons[i].g ? String(c.tons[i].g) : ''; }); abreForm(fo, c.id); },
  corQuem: el => { const f = L.ficha(), s = st(), q = doProf('cli', f).concat(doProf('marc', f)).find(x => chave(x.nome) === chave(el.dataset.n) && x.tel); s.form.nome = el.dataset.n; if (q) s.form.tel = telTxt(q.tel); redesenha(); const e = L.$('#cor-t0'); if (e) e.focus(); },
  corSeg: el => { const fo = st().form, k = el.dataset.k, v = +el.dataset.v; fo[k] = k === 'ox' && fo[k] === v ? 0 : v; redesenha(); },
  corMaisTom: () => { const fo = st().form; fo.n = Math.min(3, fo.n + 1); redesenha(); const e = L.$('#cor-t' + (fo.n - 1)); if (e) e.focus(); },
  corSalvar: () => { const f = L.ficha(), s = st(), fo = s.form, nome = so(fo.nome, 60), tel = lerTel(fo.tel), oxml = num(fo.oxml, 999), ts = [];
    if (!nome) { const e = L.$('#cor-nome'); if (e) e.focus(); return L.aviso('Diga de quem é a fórmula.'); } if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    for (let i = 0; i < fo.n; i++) { const t = so(fo['t' + i], 12), g = num(fo['g' + i], 999); if (g === null) return L.aviso('Gramas: só números, até 999.'); if (t) ts.push({t, g}); }
    if (!ts.length) { const e = L.$('#cor-t0'); if (e) e.focus(); return L.aviso('Diga pelo menos um tom.'); } if (oxml === null) return L.aviso('Oxidante: só números, em ml.');
    const outra = deQuem(f, nome); if (outra && outra.id !== s.id) return L.aviso(primeiro(nome) + ' já tem fórmula guardada. Abra a dela para corrigir.');
    const ant = s.id ? itens.pega(s.id) : null, q = R.conhece(f, nome, tel), id = s.id || novoId('cor', f);
    itens.poe(id, 'cor', {id, prof: f.id, nome: q.nome, tel: q.tel || '', tons: ts, ox: +fo.ox || 0, oxml, age: +fo.age || 35, sem: +fo.sem || 5, dia: ant ? ant.dia || '' : '', ini: ant ? ant.ini || 0 : 0}); abre(id, ant ? 'Fórmula corrigida' : 'Fórmula guardada'); },
  corComeca: () => { const c = itens.pega(st().id); if (!c) return; itens.poe(c.id, 'cor', Object.assign({}, c, {ini: Date.now()})); L.render(); topo(); L.aviso('Relógio ligado: lavar às ' + hora(Date.now() + (c.age || 35) * 6e4) + '.'); },
  corCancela: () => { const c = itens.pega(st().id); if (!c) return; itens.poe(c.id, 'cor', Object.assign({}, c, {ini: 0})); L.render(); topo(); L.aviso('Relógio parado'); },
  corLavei: () => { const f = L.ficha(), c = itens.pega(st().id); if (!c) return; itens.poe(c.id, 'cor', Object.assign({}, c, {ini: 0, dia: hoje()})); L.render(); topo(); L.aviso('Anotado. Retoque de ' + primeiro(c.nome) + ': ' + diaCurto(retoque(f, itens.pega(c.id))) + '.'); },
  corApagar: () => { st().apagar = true; redesenha(); }, corApagarNao: () => { st().apagar = false; redesenha(); },
  corApagarSim: () => { const s = st(); if (s.id) itens.tira(s.id); abre(null, 'Fórmula apagada'); }
});
// o relógio da tinta anda sozinho: a tela se refaz a cada 20 segundos enquanto houver tinta agindo (sem mexer em formulário aberto)
setInterval(() => { const f = L.ficha(); if (!f || ui.ocupado || ui.folha || document.hidden || f.menu[ui.tab][4] !== 'cores' || st().tela === 'form' || !rodando(f).length) return; redesenha(); }, 20000);
return {nome: 'cores', u: {retoque, deQuem, rodando, anda, resta}, entrar: () => { ui.cor = null; }, tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? ver(f) : inicio(f); }};
});

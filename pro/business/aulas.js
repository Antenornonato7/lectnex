/* Lectnex Business · professor particular · Saldo (pacotes de aulas) e Resumos (o que foi a aula, para os pais).
   SALDO: o pacote é vendido uma vez ('pac': aluno, quantas aulas, valor, dia). Cada aula marcada na agenda SEM valor sai do pacote
   quando é dada. A falta também sai, a não ser que o professor diga que vai repor. Aula com valor é avulsa e não mexe no saldo.
   RESUMOS: três linhas sobre a aula ('res': aluno, dia, matéria, o que vimos, para casa, como foi), prontas para o WhatsApp do responsável.
   Só sobre a aula: nada de saúde nem de assunto de família. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, diaCurto} = U, R = L.mods.receber, {campo, apagarBloco, so, zap, novoId, doProf, ESTADOS, lerTel, telTxt, ddmm} = R.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const primeiro = n => (n || '').split(' ')[0], chave = n => (n || '').trim().toLowerCase();
const pix = () => L.S.pix ? '\nPix: ' + L.S.pix.chave + ' (' + L.S.pix.nome + ')' : '';

/* ---------- saldo ---------- */
const ss = () => ui.sal || (ui.sal = {tela: '', nome: '', form: null, apagar: false});
ESTADOS.sal = () => ui.sal;
function alunos(f) { const m = {};
  doProf('pac', f).filter(p => p.nome && p.n > 0 && ehData(p.dia || '')).sort((a, b) => a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : (a.upd || 0) - (b.upd || 0)).forEach(p => { const a = m[chave(p.nome)] || (m[chave(p.nome)] = {nome: p.nome, tel: '', pacs: [], dadas: [], faltas: []}); a.pacs.push(p); if (p.tel) a.tel = p.tel; });
  doProf('marc', f).forEach(x => { const a = m[chave(x.nome)]; if (!a || x.valor || !ehData(x.dia || '') || x.dia < a.pacs[0].dia) return; if (x.st === 'feito') a.dadas.push(x); else if (x.st === 'faltou') a.faltas.push(x); });
  return Object.values(m).map(a => { const total = a.pacs.reduce((s, p) => s + p.n, 0), cobr = a.faltas.filter(x => !x.repor), usadas = a.dadas.length + cobr.length, ult = a.pacs[a.pacs.length - 1];
    return Object.assign(a, {total, usadas, resta: total - usadas, ult, noAtual: Math.max(0, Math.min(ult.n, usadas - (total - ult.n))), repor: a.faltas.length - cobr.length}); }).sort((a, b) => a.resta - b.resta || (a.nome < b.nome ? -1 : 1)); }
const aluno = (f, nome) => alunos(f).find(a => chave(a.nome) === chave(nome)) || null;
const restaTxt = a => a.resta <= 0 ? (a.resta < 0 ? -a.resta + (a.resta === -1 ? ' aula' : ' aulas') + ' além do pacote' : 'o pacote acabou') : a.resta === 1 ? 'falta 1 aula' : 'faltam ' + a.resta + ' aulas';
const chipDe = a => a.resta <= 0 ? '<span class="chip neg">acabou</span>' : a.resta === 1 ? '<span class="chip al">última</span>' : `<span class="chip ok">restam ${a.resta}</span>`;
const bolas = a => `<div class="bolas" style="grid-template-columns:repeat(${Math.min(12, a.ult.n)},1fr)" role="img" aria-label="${a.noAtual} de ${a.ult.n} aulas feitas">${Array.from({length: a.ult.n}, (_, i) => `<i${i < a.noAtual ? ' class="f"' : i === a.noAtual ? ' class="a"' : ''}></i>`).join('')}</div>`;
const avisoTxt = a => `Oi! ${primeiro(a.nome)} já fez ${a.noAtual} de ${a.ult.n} aulas do pacote: ${restaTxt(a)}.${a.resta <= 1 ? ' Para renovar: mais ' + a.ult.n + ' aulas' + (a.ult.valor ? ' por ' + fmt(a.ult.valor) : '') + '.' + (a.ult.valor ? pix() : '') : ''}`;
function salInicio(f) {
  const l = alunos(f), fim = l.filter(a => a.resta <= 1), dar = l.reduce((s, a) => s + Math.max(0, a.resta), 0);
  if (!l.length) return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Nenhum pacote</p><p class="sub">Venda um pacote de aulas e o saldo de cada aluno se conta sozinho, pela agenda.</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Como funciona"><p>Aula marcada sem valor sai do pacote quando você marca “feito”. Aula com valor é avulsa e não mexe no saldo.</p></section></div><div class="acoes"><button class="pri" data-a="salNovo">Vender um pacote</button>${L.tira(f)}</div>`};
  return {faixa: `<p class="rot">${fim.length ? (fim.length === 1 ? 'Pacote no fim' : 'Pacotes no fim') : 'Aulas pagas a dar'}</p><p class="num">${fim.length || dar}</p><p class="sub">${fim.length ? esc(fim.slice(0, 3).map(a => primeiro(a.nome)).join(', ')) + (fim.length > 3 ? ' e mais ' + (fim.length - 3) : '') + ': hora de renovar' : 'de ' + l.length + (l.length === 1 ? ' aluno' : ' alunos') + ' com pacote'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Alunos com pacote"><h2>Alunos com pacote</h2>${l.map(a => `<button class="lin dia" data-a="salAbrir" data-n="${esc(a.nome)}"><span><b>${esc(a.nome)}</b><small>${a.noAtual} de ${a.ult.n} aulas${a.repor ? ' · ' + a.repor + ' para repor' : ''}</small></span>${chipDe(a)}</button>`).join('')}
        <p class="peq nota">Aula sem valor na agenda sai do pacote. Aula com valor é avulsa.</p></section></div>
      <div class="acoes"><button class="pri" data-a="salNovo">Vender um pacote</button>${L.tira(f)}</div>`};
}
function salAluno(f) {
  const s = ss(), a = aluno(f, s.nome); if (!a) { s.tela = ''; return salInicio(f); }
  const msg = avisoTxt(a), hist = a.dadas.map(x => [x, 1]).concat(a.faltas.map(x => [x, 0])).sort((x, y) => x[0].dia < y[0].dia ? 1 : -1).slice(0, 14);
  return {compacta: true, faixa: `<button class="volta" data-a="salInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${esc(a.nome)} · pacote de ${a.ult.n} aulas</p><p class="num${a.resta > 0 ? '' : ' txt'}">${a.resta > 0 ? a.resta : a.resta < 0 ? 'Passou' : 'Acabou'}</p><p class="sub">${a.resta > 0 ? (a.resta === 1 ? 'aula no saldo' : 'aulas no saldo') : esc(restaTxt(a))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Saldo"><h2>Saldo${a.ult.valor ? ' · ' + fmt(a.ult.valor) : ''}</h2>${bolas(a)}<p class="nota"><b>${a.noAtual} de ${a.ult.n}</b> · ${a.dadas.length} ${a.dadas.length === 1 ? 'dada' : 'dadas'}${a.faltas.length ? ' · ' + (a.faltas.length - a.repor) + ' falta cobrada' + (a.repor ? ' · ' + a.repor + ' para repor' : '') : ''}</p>
        <button class="sec larga" data-a="salRenovar">Renovar: mais ${a.ult.n} aulas</button>${apagarBloco(s, 'o último pacote de ' + primeiro(a.nome), 'salApagar')}</section>
      ${hist.length ? `<section class="cartao" aria-label="Aulas do pacote"><h2>Aulas do pacote</h2>${hist.map(([x, dada]) => dada ? `<div class="lin"><span><b>${diaCurto(x.dia)}</b><small>${esc(x.oque || 'aula')}</small></span><span class="chip ok">dada</span></div>` : `<div class="lin"><span><b>${diaCurto(x.dia)}</b><small>${x.repor ? 'faltou · vai repor: não saiu do saldo' : 'faltou · saiu do saldo'}</small></span><button class="sec" data-a="salRepor" data-id="${esc(x.id)}">${x.repor ? 'Cobrar' : 'Repor'}</button></div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Aviso pronto"><h2>Aviso pronto</h2><p class="msg" id="sal-msg">${esc(msg)}</p></section></div>
      <div class="acoes"><a class="pri" href="${esc(zap(a.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Avisar no WhatsApp</a></div>`};
}
function salForm(f) {
  const s = ss(), fo = s.form, sem = [...new Set(doProf('marc', f).filter(x => x.nome && x.dia >= hoje()).map(x => x.nome))].filter(n => !aluno(f, n)).slice(0, 4);
  return {compacta: true, faixa: `<button class="volta" data-a="salInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${fo.renova ? 'Renovar o pacote' : 'Vender um pacote'}</p><p class="num txt">${esc(so(fo.nome, 20)) || 'Para quem?'}</p><p class="sub">quantas aulas e por quanto</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pacote">${!fo.renova && sem.length ? `<div class="rapido">${sem.map(n => `<button class="sec" data-a="salQuem" data-n="${esc(n)}">${esc(primeiro(n))}</button>`).join('')}</div>` : ''}
      ${campo('sal', 'nome', 'Aluno', fo.nome, {txt: 1, ex: 'como está na agenda'})}${campo('sal', 'tel', 'WhatsApp do responsável', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}
      <p class="sub2">Quantas aulas</p><div class="seg n4">${[4, 8, 12, 16].map(n => `<button data-a="salN" data-n="${n}"${+fo.n === n ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n}</button>`).join('')}</div>
      ${campo('sal', 'valor', 'Valor do pacote', fo.valor, {modo: 'decimal', ex: '0', fim: 1})}
      <div class="seg n2"><button data-a="salPago" data-p="1"${fo.pago ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>Já pagou</button><button data-a="salPago" data-p="0"${fo.pago ? ' aria-pressed="false"' : ' class="on" aria-pressed="true"'}>Vai pagar</button></div>
      <p class="peq nota">${fo.pago ? 'Entra como sugestão no fechar o dia de hoje.' : 'Fica em ' + esc(f.cob.titulo) + ', com a mensagem e o Pix prontos.'}</p></section></div>
      <div class="acoes"><button class="pri" data-a="salSalvar">Guardar o pacote</button></div>`};
}
const salVolta = (msg, nome) => { const s = ss(); s.tela = nome ? 'aluno' : ''; s.nome = nome || ''; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const salAbreForm = fo => { const s = ss(); s.tela = 'form'; s.form = fo; s.apagar = false; ui.ocupado = true; L.render(); topo(); };

/* ---------- resumos ---------- */
const rs = () => ui.rsm || (ui.rsm = {tela: '', id: null, form: null, apagar: false});
ESTADOS.rsm = () => ui.rsm;
const COMO = ['Foi muito bem', 'Evoluiu', 'Precisa treinar mais', 'Faltou atenção hoje'];
const resumos = f => doProf('res', f).filter(r => r.nome && ehData(r.dia || '')).sort((a, b) => a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (b.upd || 0) - (a.upd || 0));
const semResumo = f => { const l = resumos(f); return doProf('marc', f).filter(x => x.st === 'feito' && (x.dia === hoje() || x.dia === U.ontem()) && !l.some(r => r.marc === x.id)).sort((a, b) => a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : (a.hora || '') < (b.hora || '') ? -1 : 1); };
function resumoTxt(f, r) { const prox = doProf('marc', f).filter(x => chave(x.nome) === chave(r.nome) && !x.st && x.dia > r.dia).sort((a, b) => a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : (a.hora || '') < (b.hora || '') ? -1 : 1)[0], a = aluno(f, r.nome);
  return ['Oi! Resumo da aula' + (r.materia ? ' de ' + r.materia : '') + ' · ' + primeiro(r.nome) + ' · ' + ddmm(r.dia), r.viu ? '• Vimos: ' + r.viu : '', r.casa ? '• Para casa: ' + r.casa : '', r.como ? '• Como foi: ' + r.como.toLowerCase() : '',
    prox ? 'Próxima aula: ' + diaCurto(prox.dia) + (prox.hora ? ', às ' + prox.hora.replace(/^0/, '') : '') + '.' : '', a ? 'Pacote de ' + a.ult.n + ' aulas: ' + restaTxt(a) + '.' : ''].filter(Boolean).join('\n'); }
function rsmInicio(f) {
  const falta = semResumo(f), l = resumos(f).slice(0, 10);
  return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num${falta.length ? '' : ' txt'}">${falta.length || (l.length ? 'Em dia' : 'Nenhum ainda')}</p><p class="sub">${falta.length ? (falta.length === 1 ? 'aula dada sem resumo' : 'aulas dadas sem resumo') : 'Três linhas sobre a aula, prontas para mandar aos pais.'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado">${falta.length ? `<section class="cartao" aria-label="Sem resumo"><h2>Aulas dadas sem resumo</h2>${falta.map(x => `<button class="lin dia" data-a="rsmDaAula" data-id="${esc(x.id)}"><span><b>${esc(x.nome)}</b><small>${x.dia === hoje() ? 'hoje' : 'ontem'}${x.hora ? ', ' + esc(x.hora.replace(/^0/, '')) : ''}${x.oque ? ' · ' + esc(x.oque) : ''}</small></span><span class="v">resumir ›</span></button>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Últimos resumos"><h2>Últimos resumos</h2>${l.map(r => `<button class="lin dia" data-a="rsmVer" data-id="${esc(r.id)}"><span><b>${esc(r.nome)}</b><small>${ddmm(r.dia)}${r.materia ? ' · ' + esc(r.materia) : ''}</small></span><span class="v">›</span></button>`).join('') || '<p class="peq">Marque uma aula como feita e ela aparece aqui para resumir.</p>'}</section></div>
      <div class="acoes"><button class="pri" data-a="rsmNovo">Fazer um resumo</button>${L.tira(f)}</div>`};
}
function rsmForm(f) {
  const s = rs(), fo = s.form;
  return {compacta: true, faixa: `<button class="volta" data-a="rsmInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Resumo da aula · ${ddmm(fo.dia)}</p><p class="num txt">${esc(so(fo.nome, 20)) || 'De quem?'}</p><p class="sub">três linhas bastam</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Resumo">${campo('rsm', 'nome', 'Aluno', fo.nome, {txt: 1})}${campo('rsm', 'materia', 'Matéria', fo.materia, {txt: 1, ex: 'matemática'})}${campo('rsm', 'viu', 'O que vimos', fo.viu, {txt: 1, ex: 'equações do 1º grau'})}${campo('rsm', 'casa', 'Para casa', fo.casa, {txt: 1, ex: 'lista 3, exercícios 1 a 5'})}
      <p class="sub2">Como foi</p><div class="rapido col">${COMO.map(c => `<button data-a="rsmComo" data-c="${esc(c)}"${fo.como === c ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(c)}</button>`).join('')}</div>
      ${campo('rsm', 'tel', 'WhatsApp do responsável', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}
      <p class="peq nota">Escreva só sobre a aula. Nada de saúde nem de assunto de família.</p></section></div>
      <div class="acoes"><button class="pri" data-a="rsmSalvar">Ver a mensagem</button></div>`};
}
function rsmVer(f) {
  const s = rs(), r = itens.pega(s.id); if (!r) { s.tela = ''; return rsmInicio(f); } const msg = resumoTxt(f, r);
  return {compacta: true, faixa: `<button class="volta" data-a="rsmInicio">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Resumo · ${ddmm(r.dia)}</p><p class="num txt">${esc(so(r.nome, 20))}</p><p class="sub">${esc(r.materia || 'aula')}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta</h2><p class="msg" id="rsm-msg">${esc(msg)}</p><button class="sec larga" data-a="rsmEditar">Corrigir</button>${apagarBloco(s, 'este resumo', 'rsmApagar')}</section></div>
      <div class="acoes"><a class="pri" href="${esc(zap(r.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Mandar no WhatsApp</a></div>`};
}
const rsmAbre = (fo, id) => { const s = rs(); s.tela = 'form'; s.id = id || null; s.form = fo; s.apagar = false; ui.ocupado = true; L.render(); topo(); };

Object.assign(A, {
  salInicio: () => salVolta(),
  salAbrir: el => salVolta('', el.dataset.n),
  salNovo: () => salAbreForm({nome: '', tel: '', n: 8, valor: '', pago: true, renova: false}),
  salRenovar: () => { const f = L.ficha(), a = aluno(f, ss().nome); if (a) salAbreForm({nome: a.nome, tel: telTxt(a.tel || ''), n: a.ult.n, valor: txtDin(a.ult.valor || 0), pago: true, renova: true}); },
  salQuem: el => { const f = L.ficha(), s = ss(), c = doProf('cli', f).concat(doProf('marc', f)).find(x => chave(x.nome) === chave(el.dataset.n) && x.tel); s.form.nome = el.dataset.n; if (c) s.form.tel = telTxt(c.tel); redesenha(); },
  salN: el => { ss().form.n = +el.dataset.n; redesenha(); }, salPago: el => { ss().form.pago = el.dataset.p === '1'; redesenha(); },
  salSalvar: () => { const f = L.ficha(), s = ss(), fo = s.form, nome = so(fo.nome, 60), tel = lerTel(fo.tel), valor = lerDin(fo.valor), n = +fo.n;
    if (!nome) { const e = L.$('#sal-nome'); if (e) e.focus(); return L.aviso('Diga o nome do aluno, como está na agenda.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); if (valor === null) return L.aviso('Confira o valor: só números e vírgula.'); if (!(n >= 1 && n <= 60)) return L.aviso('Escolha quantas aulas.');
    const q = R.conhece(f, nome, tel), id = novoId('pac', f), cob = !fo.pago && valor ? R.criar(f, {nome: q.nome, tel: q.tel, valor, motivo: 'Pacote de ' + n + ' aulas', dia: hoje()}) : '';
    itens.poe(id, 'pac', {id, prof: f.id, nome: q.nome, tel: q.tel || '', n, valor: valor || 0, dia: hoje(), pago: !!fo.pago, cob}); salVolta('Pacote guardado: ' + n + ' aulas para ' + primeiro(q.nome) + '.', q.nome); },
  salRepor: el => { const x = itens.pega(el.dataset.id); if (!x) return; itens.poe(x.id, 'marc', Object.assign({}, x, {repor: x.repor ? 0 : 1})); redesenha(); L.aviso(x.repor ? 'A falta voltou a sair do saldo.' : 'Anotado: vai repor. A falta não sai do saldo.'); },
  salApagar: () => { ss().apagar = true; redesenha(); }, salApagarNao: () => { ss().apagar = false; redesenha(); },
  salApagarSim: () => { const f = L.ficha(), s = ss(), a = aluno(f, s.nome); if (a) itens.tira(a.ult.id); salVolta('Pacote apagado', a && a.pacs.length > 1 ? a.nome : ''); },
  rsmInicio: () => { const s = rs(); s.tela = ''; s.id = null; s.form = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); },
  rsmNovo: () => rsmAbre({nome: '', tel: '', materia: '', viu: '', casa: '', como: '', dia: hoje(), marc: ''}),
  rsmDaAula: el => { const x = itens.pega(el.dataset.id); if (x) rsmAbre({nome: x.nome, tel: telTxt(x.tel || ''), materia: x.oque || '', viu: '', casa: '', como: '', dia: x.dia, marc: x.id}); const e = L.$('#rsm-viu'); if (e) e.focus(); },
  rsmComo: el => { const fo = rs().form; fo.como = fo.como === el.dataset.c ? '' : el.dataset.c; redesenha(); },
  rsmSalvar: () => { const f = L.ficha(), s = rs(), fo = s.form, nome = so(fo.nome, 60), tel = lerTel(fo.tel), viu = so(fo.viu, 200), casa = so(fo.casa, 200);
    if (!nome) { const e = L.$('#rsm-nome'); if (e) e.focus(); return L.aviso('Diga de quem foi a aula.'); } if (!viu && !casa && !fo.como) { const e = L.$('#rsm-viu'); if (e) e.focus(); return L.aviso('Escreva o que vocês viram na aula.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    const id = s.id || novoId('res', f); itens.poe(id, 'res', {id, prof: f.id, nome, tel: tel || '', dia: fo.dia, materia: so(fo.materia, 40), viu, casa, como: fo.como || '', marc: fo.marc || ''}); s.tela = 'ver'; s.id = id; s.form = null; ui.ocupado = false; L.render(); topo(); },
  rsmVer: el => { const s = rs(); s.tela = 'ver'; s.id = el.dataset.id; s.apagar = false; L.render(); topo(); },
  rsmEditar: () => { const r = itens.pega(rs().id); if (r) rsmAbre({nome: r.nome, tel: telTxt(r.tel || ''), materia: r.materia || '', viu: r.viu || '', casa: r.casa || '', como: r.como || '', dia: r.dia, marc: r.marc || ''}, r.id); },
  rsmApagar: () => { rs().apagar = true; redesenha(); }, rsmApagarNao: () => { rs().apagar = false; redesenha(); },
  rsmApagarSim: () => { const s = rs(); if (s.id) itens.tira(s.id); A.rsmInicio(); L.aviso('Resumo apagado'); }
});
return [
  {nome: 'saldo', entrar: () => { ui.sal = null; }, tela: f => { const s = ss(); return s.tela === 'form' && s.form ? salForm(f) : s.tela === 'aluno' ? salAluno(f) : salInicio(f); },
    // o pacote pago na hora entra como sugestão no fechar o dia
    doDia: (f, dia) => { if (f.id !== 'professor') return null; const l = doProf('pac', f).filter(p => p.dia === dia && p.pago && p.valor > 0); return l.length ? {ent: l.reduce((s, p) => s + p.valor, 0), qtd: 0, txt: l.length === 1 ? 'pacote de ' + l[0].n + ' aulas de ' + primeiro(l[0].nome) : l.length + ' pacotes de aulas'} : null; },
    u: {tem: (f, nome) => { if (f.id !== 'professor') return false; const a = aluno(f, nome); return !!a && a.resta > 0; }, txt: (f, nome) => { if (f.id !== 'professor') return ''; const a = aluno(f, nome); return a ? 'do pacote · ' + restaTxt(a) : ''; }}},
  {nome: 'resumos', entrar: () => { ui.rsm = null; }, tela: f => { const s = rs(); return s.tela === 'form' && s.form ? rsmForm(f) : s.tela === 'ver' ? rsmVer(f) : rsmInicio(f); }}
];
});

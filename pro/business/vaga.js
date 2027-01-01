/* Lectnex Business · Lista de espera (prévia): quem pediu um horário que não tinha fica guardado aqui.
   Quando alguém desmarca (ou muda de horário), o Business mostra quem chamar para aquele horário, na ordem de quem
   espera há mais tempo, com a mensagem pronta para o WhatsApp. Nada é mandado sozinho. Se a pessoa quiser, um toque
   marca o horário e tira ela da lista.
   A semana (prévia): além do que vagou, olha os próximos 7 dias. Se um dia tem horário livre que serve para alguém da lista, avisa no
   "Para hoje" e mostra quem chamar, com os horários que servem para cada pessoa.
   Só em quem tem agenda (cabeleireiro, manicure, esteticista, professor, diarista e frete).
   Registro 'quer' (uma pessoa na lista): {nome, tel, oque, per: '' | 'm' | 't', dia: '' | aaaa-mm-dd, em, n, ch: dia em que foi chamada por último}.
   Registro 'fer' vg-<profissão>: {vagas: [{id, dia, ini, min, em, ch: {idDaPessoa: 'hh:mm' | 'n'}}],
     dias: {aaaa-mm-dd: {x: 1 (não avisar mais deste dia), idDaPessoa: 'hh:mm' (chamei) | 'n' (não quis)}}}. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {hoje, iso, deISO, diaCurto, diaLongo, ehData, p2} = U, R = L.mods.receber;
const {campo, apagarBloco, zap, telTxt, lerTel, so, novoId, doProf, servicos, ESTADOS} = R.u;
const tem = f => !!(f && f.ag && L.mods.agenda);
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); }, dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5);
const emMin = h => +h.slice(0, 2) * 60 + +h.slice(3), hm = m => Math.floor(m / 60) + ':' + p2(m % 60), hh = m => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
const dur = m => m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : '') : m + ' min';
const agora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const primeiro = n => (n || '').trim().split(' ')[0], chave = s => (s || '').trim().toLowerCase();
const porDia = f => f.ag.dur >= 480;                                   // diarista: a vaga é o dia, não a hora
const umaVaga = f => porDia(f) ? 'um dia' : 'um horário';
const qd = (f, v) => diaCurto(v.dia) + (porDia(f) ? '' : ' às ' + hm(v.ini));
const inteiro = f => f.ag.dur >= 240;                                  // diarista e frete: na semana, o que fica livre é o dia
const min1 = h => { const [a, b] = h.split(':'); return +a * 60 + +b; }, pesTxt = n => n === 1 ? '1 pessoa' : n + ' pessoas';
const st = () => ui.vg || (ui.vg = {tela: '', id: null, vid: null, dia: null, form: null, apagar: false});
ESTADOS.vg = () => ui.vg;

/* ---------- quem está esperando e o que vagou ---------- */
const gente = f => doProf('quer', f).sort((a, b) => (a.n || 0) - (b.n || 0));
const vagas = f => (itens.pega('vg-' + f.id) || {}).vagas || [];
const guarda = (f, o) => { const a = itens.pega('vg-' + f.id) || {}, ds = Object.assign({}, o.dias || a.dias); Object.keys(ds).forEach(d => { if (d < hoje()) delete ds[d]; });   // dia que passou sai
  itens.poe('vg-' + f.id, 'fer', {id: 'vg-' + f.id, prof: f.id, vagas: o.vagas || a.vagas || [], dias: ds}); };
const grava = (f, l) => guarda(f, {vagas: l});
const recente = (f, oque) => { const k = chave(oque); return k ? doProf('marc', f).filter(x => chave(x.oque) === k).sort((a, b) => (b.dia + b.hora).localeCompare(a.dia + a.hora)) : []; };
const durDe = (f, oque) => { const m = recente(f, oque).find(x => x.min); return m ? m.min : f.ag.dur; };   // quanto tempo o serviço costuma levar na agenda
const precoDe = (f, oque) => { const k = chave(oque); if (!k) return 0; const s = servicos(f).find(x => chave(x.nome) === k); if (s && s.preco) return s.preco; const m = recente(f, oque).find(x => x.valor && !x.sinal); return m ? m.valor : 0; };
// quanto tempo livre há a partir do começo da vaga; 0 se já passou ou se o horário foi ocupado de novo
const folga = (f, v) => { if (v.dia < hoje() || (v.dia === hoje() && v.ini <= agora())) return 0; const b = L.mods.agenda.u.buracos(f, v.dia).find(x => x[0] <= v.ini && v.ini < x[1]); return b ? b[1] - v.ini : 0; };
const serve = (f, p, v, fg) => (!p.dia || p.dia === v.dia) && (porDia(f) || !p.per || (p.per === 'm') === (v.ini < 720)) && durDe(f, p.oque) <= fg && (v.ch || {})[p.id] !== 'n';
// quem chamar: primeiro quem pediu aquele dia, depois quem espera há mais tempo
const quem = (f, v) => { const fg = folga(f, v); return fg ? gente(f).filter(p => serve(f, p, v, fg)).sort((a, b) => (b.dia === v.dia) - (a.dia === v.dia)) : []; };
const abertas = f => tem(f) ? vagas(f).filter(v => quem(f, v).length).sort((a, b) => (a.dia + hh(a.ini)).localeCompare(b.dia + hh(b.ini))) : [];
// a agenda avisa aqui quando um horário é desmarcado ou trocado (depois de tirar da agenda). Só guarda a vaga se alguém da lista serve.
function vagou(f, m) {
  if (!tem(f) || L.VER || !m || m.st || !ehData(m.dia || '') || !/^\d\d:\d\d$/.test(m.hora || '')) return null;
  const v = {id: 'v' + Date.now().toString(36), dia: m.dia, ini: emMin(m.hora), min: m.min || f.ag.dur, em: hoje(), ch: {}};
  if (!quem(f, v).length) return null;
  grava(f, vagas(f).filter(x => folga(f, x) && !(x.dia === v.dia && x.ini === v.ini)).slice(-11).concat([v])); return v;
}
function poe(f, d) {
  const nome = so(d.nome, 60), oque = so(d.oque || '', 80); if (!tem(f) || !nome) return false;
  if (gente(f).some(p => chave(p.nome) === chave(nome) && chave(p.oque) === chave(oque))) return false;
  const q = R.conhece(f, nome, d.tel || ''), id = novoId('quer', f);
  itens.poe(id, 'quer', {id, prof: f.id, nome: q.nome, tel: q.tel, oque, per: porDia(f) ? '' : d.per || '', dia: ehData(d.dia || '') ? d.dia : '', em: hoje(), n: Date.now()}); return true;
}
const espera = p => { const n = ehData(p.em || '') ? dias(p.em, hoje()) : 0; return n <= 0 ? 'entrou hoje' : n === 1 ? 'espera desde ontem' : 'espera há ' + n + ' dias'; };
const sobreP = p => [p.oque, p.dia ? 'só ' + diaCurto(p.dia) : '', p.per === 'm' ? 'de manhã' : p.per === 't' ? 'de tarde' : '', p.ch === hoje() ? 'chamei hoje' : espera(p)].filter(Boolean).join(' · ');
const linkTxt = f => { const k = L.mods.link, c = k && k.u.tem(f) && k.u.cfg(f), url = c && c.link && c.on && k.u.endereco ? k.u.endereco(c) : ''; return url ? '\nSe preferir, marque direto pelo link: ' + url : ''; };
function msgVaga(f, p, v) {
  return 'Oi, ' + primeiro(p.nome) + '! Vagou ' + (porDia(f) ? 'um dia: ' + diaLongo(v.dia) : 'um horário: ' + diaLongo(v.dia) + ' às ' + hm(v.ini)) + '. Você estava na minha lista de espera' + (p.oque ? ' para ' + p.oque : '') + '. Quer? Me responde aqui que eu já marco.' + linkTxt(f);
}

/* ---------- a semana: horário livre que serve para quem está na lista ---------- */
const doDiaCfg = (f, dia) => ((itens.pega('vg-' + f.id) || {}).dias || {})[dia] || {};
// os horários livres do dia que servem para a pessoa: o dia e o período que ela pediu, e o tempo que o serviço leva
function horasPara(f, p, dia, liv, cfg) {
  if ((p.dia && p.dia !== dia) || cfg[p.id] === 'n') return [];
  if (inteiro(f)) return ['dia'];
  const bs = L.mods.agenda.u.buracos(f, dia), d = durDe(f, p.oque);
  return liv.filter(h => { const t = min1(h); return (!p.per || (p.per === 'm') === (t < 720)) && bs.some(b => b[0] <= t && b[1] - t >= d); });
}
function umDia(f, dia) {
  const cfg = doDiaCfg(f, dia); if (!tem(f) || cfg.x || dia < hoje() || (inteiro(f) && dia === hoje())) return null;
  const liv = L.mods.agenda.u.livres(f, dia); if (!liv.length) return null;
  // quem já foi chamada hoje para outro dia não é contada de novo: um aviso por dia basta
  const pes = gente(f).filter(p => cfg[p.id] || p.ch !== hoje()).map(p => ({p, hs: horasPara(f, p, dia, liv, cfg)})).filter(x => x.hs.length); if (!pes.length) return null;
  return {dia, pes, cfg, novos: pes.filter(x => !cfg[x.p.id]).length, hs: inteiro(f) ? ['dia'] : liv.filter(h => pes.some(x => x.hs.includes(h)))};
}
// os próximos 7 dias com horário livre que serve para alguém da lista. O que vagou por desmarcação aparece em "Vagou", não aqui.
function semana(f) {
  if (!tem(f) || L.VER || !gente(f).length) return [];
  const vs = abertas(f).map(v => v.dia), r = [];
  for (let i = 0; i < 7; i++) { const dia = mais(hoje(), i), x = vs.includes(dia) ? null : umDia(f, dia); if (x) r.push(x); }
  return r;
}
const nomeDia = dia => dia === hoje() ? 'Hoje' : dia === mais(hoje(), 1) ? 'Amanhã' : diaCurto(dia)[0].toUpperCase() + diaCurto(dia).slice(1);
const temTxt = (f, x) => nomeDia(x.dia) + (inteiro(f) ? ' está livre' : (x.dia === hoje() ? ' ainda tem ' : ' tem ') + (x.hs.length === 1 ? '1 horário livre' : x.hs.length + ' horários livres'));
function msgDia(f, p, hs, dia) {
  const l = hs.slice(0, 4), h = l.length > 1 ? l.slice(0, -1).join(', ') + ' ou ' + l[l.length - 1] : l[0];
  return 'Oi, ' + primeiro(p.nome) + '! ' + (inteiro(f) ? 'Tenho um dia livre: ' + diaLongo(dia) : 'Tenho horário livre: ' + diaLongo(dia) + ', às ' + h) + '. Você estava na minha lista de espera' + (p.oque ? ' para ' + p.oque : '') + '. '
    + (l.length > 1 ? 'Quer algum?' : 'Quer?') + ' Me responde aqui que eu já marco.' + linkTxt(f);
}

/* ---------- telas ---------- */
// o cartão que fica na agenda
function cartao(f) {
  if (!tem(f)) return ''; const g = gente(f).length, vs = abertas(f), v = vs[0], x = v ? null : semana(f).find(y => y.novos);
  if (x) return `<section class="cartao parahoje" aria-label="Lista de espera"><div class="lin so"><span><b>Lista de espera</b><small>${esc(temTxt(f, x).toLowerCase())} · tem quem queira</small></span><button class="sec" data-a="vgDia" data-id="${esc(x.dia)}">Chamar</button></div></section>`;
  return `<section class="cartao${v ? ' parahoje' : ''}" aria-label="Lista de espera"><div class="lin so"><span><b>Lista de espera</b><small>${v ? 'vagou ' + esc(qd(f, v)) + ' · tem quem queira' : g ? g + (g === 1 ? ' pessoa esperando ' : ' pessoas esperando ') + umaVaga(f) : 'para quem pede ' + umaVaga(f) + ' que você não tem'}</small></span>
    <button class="sec" data-a="${v ? 'vgVaga' : 'vgAbrir'}"${v ? ` data-id="${esc(v.id)}"` : ''}>${v ? 'Chamar' : g ? 'Ver' : 'Abrir'}</button></div></section>`;
}
function lista(f) {
  const g = gente(f), vs = abertas(f), sm = semana(f);
  return {compacta: true, faixa: `<button class="volta" data-a="vgSair">‹ ${esc(f.menu[f.ag.tab][0])}</button><p class="rot">Lista de espera</p><p class="num${g.length ? '' : ' txt'}">${g.length || 'Vazia'}</p><p class="sub">${g.length ? (g.length === 1 ? 'pessoa quer ' : 'pessoas querem ') + umaVaga(f) + ' que você não tinha' : 'Ninguém esperando ' + umaVaga(f)}</p>`,
    corpo: `<div class="lado">${vs.length ? `<section class="cartao parahoje" aria-label="Vagou"><h2>Vagou · chame quem estava esperando</h2>${vs.map(v => { const n = quem(f, v).length; return `<button class="lin dia" data-a="vgVaga" data-id="${esc(v.id)}"><span><b>${esc(qd(f, v))}</b><small>${n === 1 ? '1 pessoa pode querer' : n + ' pessoas podem querer'}</small></span><span class="v">›</span></button>`; }).join('')}</section>` : ''}
      ${sm.length ? `<section class="cartao${vs.length ? '' : ' parahoje'}" aria-label="Nesta semana"><h2>Nesta semana · ${inteiro(f) ? 'dia livre' : 'horário livre'} para quem espera</h2>${sm.map(x => `<button class="lin dia" data-a="vgDia" data-id="${esc(x.dia)}"><span><b>${esc(temTxt(f, x))}</b><small>${x.novos ? pesTxt(x.novos) + (x.novos === 1 ? ' pode' : ' podem') + ' querer' : 'chamei ' + pesTxt(x.pes.length) + ' · esperando a resposta'}</small></span><span class="v">›</span></button>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Quem está esperando"><h2>Quem está esperando</h2>${g.map(p => `<button class="lin dia" data-a="vgVer" data-id="${esc(p.id)}"><span><b>${esc(p.nome)}</b><small>${esc(sobreP(p))}</small></span><span class="v">›</span></button>`).join('')
        || `<p class="peq">Quando alguém pedir ${umaVaga(f)} que você não tem, ponha aqui. Se alguém desmarcar, eu mostro quem chamar, com a mensagem pronta.</p>`}</section></div>
      <div class="acoes"><button class="pri" data-a="vgNovo">Pôr alguém na lista</button></div>`};
}
function form(f) {
  const s = st(), fo = s.form, p = s.id ? itens.pega(s.id) : null, w = f.ag, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120);
  return {compacta: true, faixa: `<button class="volta" data-a="vgVoltar">‹ Lista de espera</button><p class="rot">${p ? 'Corrigindo' : 'Lista de espera'}</p><p class="num txt">${p ? esc(p.nome) : 'Quem quer?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lista de espera"><datalist id="vg-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="vg-srvs">${servicos(f).map(x => `<option value="${esc(x.nome)}">`).join('')}</datalist>
      ${campo('vg', 'nome', w.quem, fo.nome, {txt: 1, lista: 'vg-nomes'})}${campo('vg', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}${campo('vg', 'oque', w.oque, fo.oque, {txt: 1, ex: w.ex, lista: 'vg-srvs'})}
      ${porDia(f) ? '' : `<p class="rotulo">Quando serve</p><div class="seg" role="group" aria-label="Quando serve">${[['', 'Tanto faz'], ['m', 'De manhã'], ['t', 'De tarde']].map(([k, r]) => `<button data-a="vgPer" data-p="${k}"${fo.per === k ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${r}</button>`).join('')}</div>`}
      ${campo('vg', 'dia', 'Só serve em um dia? Pode deixar em branco', fo.dia, {tipo: 'date', fim: 1})}
    </section></div><div class="acoes"><button class="pri" data-a="vgGuardar">${p ? 'Guardar a correção' : 'Pôr na lista'}</button></div>`};
}
function ver(f) {
  const s = st(), p = itens.pega(s.id); if (!p) { s.tela = 'lista'; return lista(f); }
  const livres = L.mods.agenda.u.livresTxt(f).replace(/^Oi! /, ''), msg = 'Oi, ' + primeiro(p.nome) + '! ' + (livres ? 'Abriu espaço na minha agenda. ' + livres : 'Você continua na minha lista de espera. Assim que vagar, eu aviso.');
  return {compacta: true, faixa: `<button class="volta" data-a="vgVoltar">‹ Lista de espera</button><p class="rot">Na lista de espera</p><p class="num txt">${esc(p.nome)}</p><p class="sub">${esc(sobreP(p))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(p.nome)}"><h2>Mensagem pronta</h2><p class="msg" id="vg-msg">${esc(msg)}</p>
      <button class="link" data-a="vgEditar">Corrigir</button>${apagarBloco(s, 'e tirar da lista de espera', 'vgApagar')}</section></div>
      <div class="acoes"><a class="pri" href="${esc(zap(p.tel, msg))}" target="_blank" rel="noopener">${livres ? (porDia(f) ? 'Mandar os dias livres' : 'Mandar os horários livres') : 'Avisar no WhatsApp'}</a></div>`};
}
function vaga(f) {
  const s = st(), v = vagas(f).find(x => x.id === s.vid); if (!v) { s.tela = 'lista'; return lista(f); }
  const fg = folga(f, v), q = quem(f, v), ch = v.ch || {};
  return {compacta: true, faixa: `<button class="volta" data-a="vgVoltar">‹ Lista de espera</button><p class="rot">Vagou</p><p class="num txt">${esc(qd(f, v))}</p><p class="sub">${fg ? (porDia(f) ? 'Dia livre' : dur(fg) + ' livre') + ' · quem espera há mais tempo vem primeiro' : 'Esse horário já foi ocupado ou já passou.'}</p>`,
    corpo: `<div class="lado">${q.map(p => `<section class="cartao" aria-label="${esc(p.nome)}"><div class="lin so"><span><b>${esc(p.nome)}</b><small>${esc(ch[p.id] ? 'chamei às ' + ch[p.id] + ' · esperando a resposta' : sobreP(p))}</small></span>
        <a class="sec" data-a="vgChamou" data-id="${esc(p.id)}" href="${esc(zap(p.tel, msgVaga(f, p, v)))}" target="_blank" rel="noopener">${ch[p.id] ? 'Chamar de novo' : 'Chamar'}</a></div>
        ${ch[p.id] ? `<button class="sec larga" data-a="vgQuis" data-id="${esc(p.id)}">${esc(primeiro(p.nome))} quis: marcar ${esc(qd(f, v))}</button><button class="link" data-a="vgNaoQuis" data-id="${esc(p.id)}">${esc(primeiro(p.nome))} não quis</button>` : ''}</section>`).join('')
      || `<section class="cartao"><p id="vg-ninguem">Ninguém mais da lista serve para ${porDia(f) ? 'este dia' : 'este horário'}.</p></section>`}
      <section class="cartao" aria-label="Controle"><p class="peq nota">Nada é mandado sozinho: o botão abre o WhatsApp com a mensagem pronta.</p><button class="link" data-a="vgFecha">Não oferecer mais ${porDia(f) ? 'este dia' : 'este horário'}</button></section></div>
      <div class="acoes"><button class="pri" data-a="vgVoltar">Voltar para a lista</button></div>`};
}
function telaDia(f) {
  const s = st(), x = s.dia ? umDia(f, s.dia) : null; if (!x) { s.tela = 'lista'; return lista(f); }
  const cfg = x.cfg, nd = nomeDia(x.dia), dc = diaCurto(x.dia);
  return {compacta: true, faixa: `<button class="volta" data-a="vgVoltar">‹ Lista de espera</button><p class="rot">${inteiro(f) ? 'Dia livre' : 'Horário livre'} para quem espera</p><p class="num txt">${esc(nd.toLowerCase() === dc ? nd : nd + ', ' + dc)}</p><p class="sub">${inteiro(f) ? 'Ninguém marcado' : esc('Livre: ' + x.hs.slice(0, 6).join(', ') + (x.hs.length > 6 ? ' e mais' : ''))}</p>`,
    corpo: `<div class="lado">${x.pes.map(({p, hs}) => `<section class="cartao" aria-label="${esc(p.nome)}"><div class="lin so"><span><b>${esc(p.nome)}</b><small>${esc(cfg[p.id] ? 'chamei às ' + cfg[p.id] + ' · esperando a resposta' : sobreP(p))}</small></span>
        <a class="sec" data-a="vgDiaChamou" data-id="${esc(p.id)}" href="${esc(zap(p.tel, msgDia(f, p, hs, x.dia)))}" target="_blank" rel="noopener">${cfg[p.id] ? 'Chamar de novo' : 'Chamar'}</a></div>
        ${!cfg[p.id] ? '' : (inteiro(f) ? `<button class="sec larga" data-a="vgDiaQuis" data-id="${esc(p.id)}" data-h="dia">${esc(primeiro(p.nome))} quis: marcar ${esc(dc)}</button>`
          : `<p class="rotulo">${esc(primeiro(p.nome))} quis? Toque no horário para marcar</p><div class="horas">${hs.slice(0, 8).map(h => `<button data-a="vgDiaQuis" data-id="${esc(p.id)}" data-h="${h}">${h}</button>`).join('')}</div>`)
          + `<button class="link" data-a="vgDiaNao" data-id="${esc(p.id)}">${esc(primeiro(p.nome))} não quis</button>`}</section>`).join('')}
      <section class="cartao" aria-label="Controle"><p class="peq nota">Nada é mandado sozinho: o botão abre o WhatsApp com a mensagem pronta.</p><button class="link" data-a="vgDiaFecha">Não avisar mais deste dia</button></section></div>
      <div class="acoes"><button class="pri" data-a="vgVoltar">Voltar para a lista</button></div>`};
}
const abre = (tela, extra) => { Object.assign(st(), {tela, apagar: false}, extra); ui.ocupado = tela === 'form'; L.render(); topo(); };
const chamei = id => { const p = itens.pega(id); if (p && p.ch !== hoje()) itens.poe(id, 'quer', Object.assign({}, p, {ch: hoje()})); };
const marcaDia = (f, k, valor) => { const s = st(), ds = Object.assign({}, (itens.pega('vg-' + f.id) || {}).dias); ds[s.dia] = Object.assign({}, ds[s.dia], {[k]: valor}); guarda(f, {dias: ds}); };
// a pessoa quis: entra na agenda com o tempo e o preço que já se conhece, sai da lista e a tela vai para o dia marcado
function fecha(f, p, dia, ini, min) {
  const id = novoId('marc', f), doPacote = L.mods.saldo && L.mods.saldo.u.tem(f, p.nome);   // aluno com pacote: a aula sai do saldo
  itens.poe(id, 'marc', {id, prof: f.id, dia, hora: hh(ini), min, nome: p.nome, tel: p.tel || '', oque: p.oque || '', local: '', valor: doPacote ? 0 : precoDe(f, p.oque), st: '', pago: false, cob: '', esp: 1});
  itens.tira(p.id); ui.vg = null; ui.ocupado = false; A.agIr({dataset: {d: dia}}); const a = ui.ag; if (a) { a.tela = 'dia'; if (dia < a.ini || dia > mais(a.ini, 6)) a.ini = dia; L.render(); } topo();
  L.aviso('Marcado: ' + primeiro(p.nome) + ', ' + qd(f, {dia, ini}) + '. Saiu da lista de espera.');
}
const marca = (f, id, valor) => { const s = st(); grava(f, vagas(f).map(v => v.id === s.vid ? Object.assign({}, v, {ch: Object.assign({}, v.ch, {[id]: valor})}) : v)); };

Object.assign(A, {
  vgAbrir: () => { const f = L.ficha(); if (!tem(f)) return; if (L.VER) return L.aviso('Você está só olhando esta profissão.'); ui.hj = null; ui.tab = f.ag.tab; abre('lista', {id: null, vid: null}); },
  vgSair: () => { ui.vg = null; ui.ocupado = false; L.render(); topo(); },
  vgVoltar: () => { const s = st(); if (s.tela === 'form' && s.id) abre('ver'); else abre('lista', {id: null, vid: null}); },
  vgNovo: () => { abre('form', {id: null, form: {nome: '', tel: '', oque: '', per: '', dia: ''}}); const e = L.$('#vg-nome'); if (e) e.focus(); },
  vgVer: el => { if (itens.pega(el.dataset.id)) abre('ver', {id: el.dataset.id}); },
  vgEditar: () => { const p = itens.pega(st().id); if (p) abre('form', {form: {nome: p.nome, tel: telTxt(p.tel), oque: p.oque || '', per: p.per || '', dia: p.dia || ''}}); },
  vgPer: el => { st().form.per = el.dataset.p || ''; redesenha(); },
  vgGuardar: () => {
    const f = L.ficha(), s = st(), fo = s.form, oque = so(fo.oque, 80), dia = fo.dia || '', ant = s.id ? itens.pega(s.id) : null; let nome = so(fo.nome, 60), tel = lerTel(fo.tel);
    if (!nome) { const e = L.$('#vg-nome'); if (e) e.focus(); return L.aviso('Diga ' + (f.ag.fem ? 'de quem é' : 'quem é') + '.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (dia && (!ehData(dia) || dia < hoje())) return L.aviso('Esse dia já passou. Escolha outro ou deixe em branco.');
    ({nome, tel} = R.conhece(f, nome, tel));
    const id = s.id || novoId('quer', f);
    itens.poe(id, 'quer', {id, prof: f.id, nome, tel, oque, per: porDia(f) ? '' : fo.per || '', dia, em: ant ? ant.em : hoje(), n: ant ? ant.n : Date.now()});
    abre('lista', {id: null}); L.aviso(ant ? 'Corrigido' : primeiro(nome) + ' entrou na lista de espera');
  },
  vgApagar: () => { st().apagar = true; redesenha(); }, vgApagarNao: () => { st().apagar = false; redesenha(); },
  vgApagarSim: () => { const s = st(); if (s.id) itens.tira(s.id); abre('lista', {id: null}); L.aviso('Saiu da lista de espera'); },
  vgVaga: el => { const f = L.ficha(); if (!tem(f) || L.VER || !vagas(f).some(v => v.id === el.dataset.id)) return; ui.hj = null; ui.tab = f.ag.tab; abre('vaga', {vid: el.dataset.id, id: null}); },
  vgChamou: el => { const d = new Date(); chamei(el.dataset.id); marca(L.ficha(), el.dataset.id, d.getHours() + ':' + p2(d.getMinutes())); setTimeout(() => { if (!ui.ocupado && ui.vg && ui.vg.tela === 'vaga') redesenha(); }, 600); },   // o WhatsApp abre em outra aba
  vgNaoQuis: el => { marca(L.ficha(), el.dataset.id, 'n'); redesenha(); },
  vgQuis: el => {
    const f = L.ficha(), s = st(), v = vagas(f).find(x => x.id === s.vid), p = itens.pega(el.dataset.id); if (!v || !p) return;
    const fg = folga(f, v); if (!fg) { redesenha(); return L.aviso('Esse horário já foi ocupado ou já passou.'); }
    grava(f, vagas(f).filter(x => x.id !== v.id)); fecha(f, p, v.dia, v.ini, Math.min(durDe(f, p.oque), fg));
  },
  vgDia: el => { const f = L.ficha(), d = el.dataset.id; if (!tem(f) || L.VER || !umDia(f, d)) return; ui.hj = null; ui.tab = f.ag.tab; abre('dia', {dia: d, id: null, vid: null}); },
  vgDiaChamou: el => { const d = new Date(); chamei(el.dataset.id); marcaDia(L.ficha(), el.dataset.id, d.getHours() + ':' + p2(d.getMinutes())); setTimeout(() => { if (!ui.ocupado && ui.vg && ui.vg.tela === 'dia') redesenha(); }, 600); },
  vgDiaNao: el => { marcaDia(L.ficha(), el.dataset.id, 'n'); redesenha(); },
  vgDiaFecha: () => { marcaDia(L.ficha(), 'x', 1); abre('lista', {dia: null}); L.aviso('Certo: não aviso mais deste dia.'); },
  vgDiaQuis: el => {
    const f = L.ficha(), s = st(), p = itens.pega(el.dataset.id), x = s.dia ? umDia(f, s.dia) : null, meu = x && p ? x.pes.find(y => y.p.id === p.id) : null, h = el.dataset.h;
    if (!meu || !meu.hs.includes(h)) { redesenha(); return L.aviso('Esse horário já foi ocupado.'); }
    if (h === 'dia') return fecha(f, p, x.dia, emMin(L.mods.agenda.u.hor(f).ini), durDe(f, p.oque));
    const t = min1(h), b = L.mods.agenda.u.buracos(f, x.dia).find(y => y[0] <= t && t < y[1]); fecha(f, p, x.dia, t, Math.min(durDe(f, p.oque), b ? b[1] - t : f.ag.dur));
  },
  vgFecha: () => { const f = L.ficha(), s = st(); grava(f, vagas(f).filter(x => x.id !== s.vid)); abre('lista', {vid: null}); L.aviso('Certo: não ofereço mais.'); }
});

return {nome: 'vaga', sobre: () => !!(ui.vg && ui.vg.tela) && tem(L.ficha()), entrar: () => { ui.vg = null; }, cartao,
  tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? ver(f) : s.tela === 'vaga' ? vaga(f) : s.tela === 'dia' ? telaDia(f) : lista(f); },
  u: {tem, gente, abertas, quem, qd, vagou, poe, semana, temTxt}};
});

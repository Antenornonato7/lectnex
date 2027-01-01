/* Lectnex Business · agenda e fila (Entrega 3, segunda parte).
   - agenda ('marc'): o que está marcado, com as palavras da profissão (horário, sessão, casa, aula, frete). Mostra a próxima,
     os horários livres dentro do horário de trabalho e manda os livres e a confirmação pelo WhatsApp (a pessoa toca; nada sai sozinho).
     Concluir tem dois caminhos: "recebi" (entra como sugestão no fechar o dia) ou "cobrar depois" (vira uma cobrança sozinha).
   - fila ('fila'): quem chegou espera a vez (barbeiro). A espera sai do tempo de cada serviço cadastrado em Cortes.
   Nenhum dado de saúde nem documento: só nome, WhatsApp, o que foi marcado e o valor. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, R = L.mods.receber, {fmt, lerDin, txtDin, hoje, iso, deISO, diaCurto, diaLongo, ehData, p2, SEM} = U;
const {campo, apagarBloco, copiar, zap, telTxt, lerTel, so, novoId, doProf, servicos, ESTADOS} = R.u;
const emMin = h => +h.slice(0, 2) * 60 + +h.slice(3), hm = m => Math.floor(m / 60) + ':' + p2(m % 60), hh = m => p2(Math.floor(m / 60)) + ':' + p2(m % 60);
const agora = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dur = m => m >= 480 ? 'dia todo' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : '') : m + ' min';
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const ehHora = h => /^([01]\d|2[0-3]):[0-5]\d$/.test(h || '');
const quando = dia => dia === hoje() ? 'hoje' : dia === mais(hoje(), 1) ? 'amanhã' : diaLongo(dia);
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const partilha = (t, ok) => { t = t.replace(/\u00A0/g, ' '); if (navigator.share) navigator.share({text: t}).catch(() => {}); else copiar(t, ok); };
ESTADOS.ag = () => ui.ag; ESTADOS.hor = () => ui.ag; ESTADOS.fila = () => ui.fila;

/* ================= agenda ================= */
const novoAg = () => ({tela: 'dia', dia: hoje(), ini: hoje(), id: null, form: null, apagar: false});
const ag = () => ui.ag || (ui.ag = novoAg());
const doDia = (f, dia) => doProf('marc', f).filter(m => m.dia === dia).sort((a, b) => a.hora < b.hora ? -1 : 1);
const hor = f => L.S.ag[f.id] || {ini: '08:00', fim: '18:00', dias: [1, 2, 3, 4, 5, 6]};
// horários livres do dia: anda pelos buracos entre o que está marcado, dentro do horário de trabalho
function livres(f, dia) {
  const h = hor(f), D = f.ag.dur, ocup = doDia(f, dia).filter(m => m.st !== 'faltou').map(m => [emMin(m.hora), emMin(m.hora) + (m.min || D)]);
  if (!h.dias.includes(deISO(dia).getDay())) return [];
  if (D >= 240) return ocup.length ? [] : ['dia'];
  let t = emMin(h.ini); const fim = emMin(h.fim), r = [];
  if (dia === hoje()) t = Math.max(t, Math.ceil(agora() / 30) * 30);
  ocup.concat([[fim, fim]]).forEach(([a, b]) => { while (t + D <= Math.min(a, fim)) { r.push(hm(t)); t += D; } t = Math.max(t, b); });
  return r;
}
// os buracos do dia, em minutos, sem olhar que horas são agora: é o que vai para o link de marcação (nunca o nome de quem está marcado)
function buracos(f, dia) {
  const h = hor(f); if (!h.dias.includes(deISO(dia).getDay())) return [];
  const ini = emMin(h.ini), fim = emMin(h.fim), ocup = doDia(f, dia).filter(m => m.st !== 'faltou').map(m => [emMin(m.hora), emMin(m.hora) + (m.min || f.ag.dur)]).sort((a, b) => a[0] - b[0]);
  if (f.ag.dur >= 240) return ocup.length ? [] : [[ini, fim]];
  let t = ini; const r = []; ocup.concat([[fim, fim]]).forEach(([a, b]) => { const ate = Math.min(a, fim); if (ate - t >= 15) r.push([t, ate]); t = Math.max(t, b); });
  return r;
}
function livresTxt(f) {
  const w = f.ag, ds = []; for (let i = 0; i < 21 && ds.length < (w.dur >= 240 ? 6 : 4); i++) { const dia = mais(hoje(), i), l = livres(f, dia); if (l.length) ds.push([dia, l]); }
  if (!ds.length) return '';
  return w.dur >= 240 ? 'Oi! Meus dias livres:\n' + ds.map(([dia]) => diaCurto(dia)).join('\n') + '\n\nQual fica melhor para você?'
    : 'Oi! Meus horários livres:\n' + ds.map(([dia, l]) => diaCurto(dia) + ': ' + l.slice(0, 6).join(', ')).join('\n') + '\n\nQual fica melhor para você?';
}
const linhaMarc = (m, w) => `<button class="lin dia" data-a="agVer" data-id="${esc(m.id)}"><span><b>${w.dur >= 480 && m.min >= 480 ? '' : hm(emMin(m.hora)) + ' · '}${esc(m.nome)}</b><small>${esc([m.oque, dur(m.min || w.dur)].filter(Boolean).join(' · '))}</small></span>
  <span class="v">${m.st === 'feito' ? `<span class="chip ${m.pago ? 'ok' : 'al'}">${m.pago ? 'feito' : 'a receber'}</span>` : m.st === 'faltou' ? '<span class="chip neg">faltou</span>' : m.valor ? fmt(m.valor) + ' ›' : '›'}</span></button>`;
function agDia(f) {
  const st = ag(), w = f.ag, lista = doDia(f, st.dia), eHoje = st.dia === hoje(), n = agora(), prox = eHoje ? lista.find(m => !m.st && emMin(m.hora) + (m.min || w.dur) > n) : null, l = livres(f, st.dia);
  const am = eHoje ? doDia(f, mais(hoje(), 1)).filter(m => !m.st) : [];   // quem vem amanhã: um toque avisa cada um
  const marcada = k => w.fem ? (k === 1 ? 'marcada' : 'marcadas') : (k === 1 ? 'marcado' : 'marcados');
  const todo = prox && w.dur >= 480 && prox.min >= 480;   // dia todo (diarista): o nome vai no lugar da hora
  const faixa = prox ? `<p class="rot">${esc(emMin(prox.hora) <= n ? w.agora : w.rot)}</p><p class="num${todo ? ' txt' : ''}">${todo ? esc(prox.nome) : hm(emMin(prox.hora))}</p><p class="sub">${esc([todo ? '' : prox.nome, prox.oque, todo ? 'dia todo' : '', prox.valor ? fmt(prox.valor) : ''].filter(Boolean).join(' · '))}</p>`
    : eHoje ? `<p class="rot">Hoje · ${diaLongo(st.dia)}</p><p class="num txt">${lista.length ? 'Tudo feito' : 'Livre'}</p><p class="sub">${lista.length ? lista.length + ' ' + (lista.length === 1 ? w.um : w.uns) + ' hoje' : esc(w.vazio)}</p>`
    : `<p class="rot">${diaLongo(st.dia)}</p><p class="num">${lista.length}</p><p class="sub">${lista.length === 1 ? w.um : w.uns} ${marcada(lista.length)}</p>`;
  const dias = [0, 1, 2, 3, 4, 5, 6].map(i => { const dia = mais(st.ini, i), k = doDia(f, dia).filter(m => m.st !== 'faltou').length, d = deISO(dia);
    return `<button data-a="agIr" data-d="${dia}"${dia === st.dia ? ' class="on" aria-pressed="true"' : ''} aria-label="${diaLongo(dia)}: ${k} ${k === 1 ? w.um : w.uns}"><small>${dia === hoje() ? 'hoje' : SEM[d.getDay()]}</small><b>${d.getDate()}</b><i>${k || ''}</i></button>`; }).join('');
  const semana = `<section class="cartao" aria-label="${esc(f.menu[w.tab][0])}">
      <div class="mesnav"><button data-a="agSem" data-d="-7" aria-label="Semana anterior">‹</button><h2>${st.ini === hoje() ? 'Os próximos 7 dias' : 'De ' + diaCurto(st.ini).slice(4) + ' a ' + diaCurto(mais(st.ini, 6)).slice(4)}</h2><button data-a="agSem" data-d="7" aria-label="Semana seguinte">›</button></div>
      <div class="semana" role="group" aria-label="Dias">${dias}</div></section>`;
  const cartaoDia = linhas => `<section class="cartao" aria-label="${eHoje ? 'Hoje' : diaLongo(st.dia)}"><h2>${eHoje ? 'Hoje' : diaLongo(st.dia)}</h2>${linhas}
      ${st.dia >= hoje() ? `<p class="peq nota" id="ag-livres">${l.length ? (w.dur >= 240 ? 'Este dia está livre.' : 'Livre: ' + l.slice(0, 8).join(', ') + (l.length > 8 ? '…' : '')) : (hor(f).dias.includes(deISO(st.dia).getDay()) ? 'Sem ' + (w.dur >= 240 ? 'vaga' : 'horário livre') + ' neste dia.' : 'Você não trabalha neste dia.')}</p>` : ''}
      <button class="sec larga" data-a="agLivres">Mandar ${w.dur >= 240 ? 'os dias livres' : 'os horários livres'}</button><button class="link" data-a="agHorario">Meu horário de trabalho</button></section>`;
  const outros = `${eHoje && L.mods.link && L.mods.link.u.tem(f) && !L.VER ? (() => { const c = L.mods.link.u.cfg(f), n = L.mods.link.u.pedidos(f).length; return `<section class="cartao" aria-label="Link para marcar"><div class="lin so"><span><b>Link para marcar</b><small>${c && c.link ? (n ? n + (n === 1 ? ' pedido esperando' : ' pedidos esperando') : c.on ? 'no ar · nenhum pedido esperando' : 'pausado') : 'o cliente escolhe a hora e pede pelo WhatsApp'}</small></span><button class="sec" data-a="lkAbrir">${c && c.link ? (n ? 'Ver' : 'Abrir') : 'Criar'}</button></div></section>`; })() : ''}
    ${eHoje && L.mods.vaga && !L.VER ? L.mods.vaga.cartao(f) : ''}
    ${eHoje && am.length ? `<section class="cartao" aria-label="Amanhã"><h2>Amanhã · ${am.length} ${am.length === 1 ? w.um : w.uns} · avise com um toque</h2>${am.map(m => `<div class="lin"><span><b>${todoDia(m, w) ? '' : hm(emMin(m.hora)) + ' · '}${esc(m.nome)}</b><small>${m.conf ? 'confirmou' : m.avisado ? 'aviso mandado · confirmou?' : 'ainda sem aviso'}</small></span>
        ${m.conf ? '<span class="chip ok">confirmou</span>' : m.avisado ? `<button class="sec" data-a="agConfirmou" data-id="${esc(m.id)}">Confirmou</button>` : `<a class="sec" data-a="agAvisou" data-id="${esc(m.id)}" href="${esc(zap(m.tel, confirma(m, w).replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Avisar</a>`}</div>`).join('')}</section>` : ''}`;
  const r = {faixa: faixa + svg(f.menu[w.tab][1], 'motivo'), corpo: `<div class="lado">${semana}${cartaoDia(lista.map(m => linhaMarc(m, w)).join('') || `<p class="peq">${esc(w.vazio)}.</p>`)}${outros}</div>
    <div class="acoes"><button class="pri" data-a="agNovo">${esc(w.novo)}</button>${w.tab === 0 ? L.tira(f) : ''}</div>`};
  // a cara própria da profissão (caras.js): a mesma agenda, desenhada do jeito dela
  return w.tab === 0 && L.mods.caras ? L.mods.caras.u.veste(f, r, {dia: st.dia, ini: st.ini, eHoje, lista, prox, livres: l, n, semana, cartaoDia, outros}) : r;
}
function agForm(f) {
  const st = ag(), w = f.ag, m = st.id ? itens.pega(st.id) : null, nomes = [...new Set(doProf('cli', f).map(x => x.nome))].slice(0, 120), srv = servicos(f), fo = st.form;
  return {compacta: true, faixa: `<button class="volta" data-a="agVoltar">‹ ${esc(f.menu[w.tab][0])}</button><p class="rot">${m ? 'Corrigindo' : esc(w.novo)}</p><p class="num txt">${m ? esc(m.nome) : esc(w.quem) + '?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(w.novo)}"><datalist id="ag-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist><datalist id="ag-srvs">${srv.map(s => `<option value="${esc(s.nome)}">`).join('')}</datalist>
      ${campo('ag', 'nome', w.quem, fo.nome, {txt: 1, lista: 'ag-nomes'})}${campo('ag', 'dia', 'Dia', fo.dia, {tipo: 'date'})}${w.dur >= 480 ? '' : campo('ag', 'hora', 'Hora', fo.hora, {tipo: 'time'})}
      <p class="rotulo">Quanto tempo</p><div class="seg n${w.durs.length}" role="group" aria-label="Quanto tempo">${w.durs.map(x => `<button data-a="agDur" data-m="${x}"${+fo.min === x ? ' class="on" aria-pressed="true"' : ''}>${x === 240 && w.dur >= 240 ? 'meio dia' : dur(x)}</button>`).join('')}</div>
      ${campo('ag', 'oque', w.oque, fo.oque, {txt: 1, ex: w.ex, lista: 'ag-srvs'})}${w.local ? campo('ag', 'local', w.local, fo.local, {txt: 1, ex: 'Rua A, 10 → Rua B, 200'}) : ''}${campo('ag', 'valor', 'Valor', fo.valor, {modo: 'decimal', ex: '0'})}${campo('ag', 'tel', 'WhatsApp, com DDD', fo.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}
      ${!m && w.rep ? `<label class="marca-cx"><input type="checkbox" id="ag-rep"${fo.rep ? ' checked' : ''}><span>Repetir toda semana, nas próximas 4 semanas</span></label>` : ''}
    </section></div><div class="acoes"><button class="pri" data-a="agSalvar">${m ? 'Guardar a correção' : esc(w.novo)}</button></div>`};
}
const todoDia = (m, w) => w.dur >= 480 && m.min >= 480;
const confirma = (m, w) => `Oi, ${m.nome.split(' ')[0]}! Confirmando ${w.conf} ${quando(m.dia)}${w.dur >= 480 && m.min >= 480 ? '' : ' às ' + hm(emMin(m.hora))}${m.oque ? ' (' + m.oque + ')' : ''}${m.local ? ', ' + m.local : ''}${m.valor ? '. Valor: ' + fmt(m.valor) : ''}. Pode confirmar?`;
function agVer(f) {
  const st = ag(), w = f.ag, m = itens.pega(st.id); if (!m) { st.tela = 'dia'; return agDia(f); }
  const chegou = m.dia <= hoje(), msg = confirma(m, w), link = `href="${esc(zap(m.tel, msg.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener"`;
  const faixa = `<button class="volta" data-a="agVoltar">‹ ${esc(f.menu[w.tab][0])}</button><p class="rot">${diaCurto(m.dia)}${w.dur >= 480 && m.min >= 480 ? '' : ' · ' + hm(emMin(m.hora))}</p><p class="num txt">${esc(m.nome)}</p><p class="sub">${esc([m.oque, dur(m.min || w.dur), m.valor ? fmt(m.valor) : L.mods.saldo ? L.mods.saldo.u.txt(f, m.nome) : ''].filter(Boolean).join(' · '))}</p>`;
  let cartao, pri;
  if (m.st === 'feito') { cartao = `<p class="estado">Feito. ${m.pago ? (m.valor ? 'Recebido: entra como sugestão no fechar o dia de ' + quando(m.dia) + '.' : '') : 'Ficou para receber depois: está em ' + esc(f.cob.titulo) + '.'}</p><button class="sec larga" data-a="agDesfaz">Desfazer</button>`; pri = `<button class="pri" data-a="agVoltar">Voltar</button>`; }
  else if (m.st === 'faltou') { cartao = `<p class="estado">${esc(w.quem)} faltou.</p><button class="sec larga" data-a="agRemarcar">Remarcar</button><button class="sec larga" data-a="agDesfaz">Desfazer</button>`; pri = `<button class="pri" data-a="agVoltar">Voltar</button>`; }
  else if (chegou) { cartao = `${m.valor ? '<button class="sec larga" data-a="agFeito" data-p="0">Concluir e cobrar depois</button>' : ''}<button class="sec larga" data-a="agFaltou">Faltou</button><a class="sec larga centro" ${link}>Confirmar no WhatsApp</a>`; pri = `<button class="pri" data-a="agFeito" data-p="1">${m.valor ? 'Concluir: recebi ' + fmt(m.valor) : 'Concluir'}</button>`; }
  else { cartao = `<h2>Mensagem pronta</h2><p class="msg">${esc(msg)}</p><button class="sec larga" data-a="agCopiar">Copiar a mensagem</button>`; pri = `<a class="pri" ${link}>Confirmar no WhatsApp</a>`; }
  return {compacta: true, faixa, corpo: `<div class="lado"><section class="cartao" aria-label="${esc(m.nome)}">${m.local ? `<p class="peq">${esc(m.local)}</p>` : ''}${cartao}
      ${m.st ? '' : '<button class="link" data-a="agEditar">Corrigir</button>'}${apagarBloco(st, m.st ? 'este registro' : 'e desmarcar', 'agApagar')}</section></div><div class="acoes">${pri}</div>`};
}
function agHor(f) {
  const st = ag(), fo = st.form;
  return {compacta: true, faixa: `<button class="volta" data-a="agVoltar">‹ ${esc(f.menu[f.ag.tab][0])}</button><p class="rot">Meu horário de trabalho</p><p class="num txt">${esc(fo.ini)} às ${esc(fo.fim)}</p><p class="sub">Serve para achar os horários livres.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Meu horário">${campo('hor', 'ini', 'Começo', fo.ini, {tipo: 'time'})}${campo('hor', 'fim', 'Termino', fo.fim, {tipo: 'time', fim: 1})}
      <p class="rotulo">Dias em que trabalho</p><div class="seg n7" role="group" aria-label="Dias em que trabalho">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button data-a="agDiaSem" data-d="${d}"${fo.dias.includes(d) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${SEM[d]}</button>`).join('')}</div>
    </section></div><div class="acoes"><button class="pri" data-a="agHorSalvar">Guardar o horário</button></div>`};
}
const voltaDia = msg => { const st = ag(); st.tela = 'dia'; st.apagar = false; ui.ocupado = false; L.render(); if (msg) L.aviso(msg); };
const formDe = (m, w) => ({nome: m ? m.nome : '', dia: m ? m.dia : ag().dia >= hoje() ? ag().dia : hoje(), hora: m ? m.hora : '', min: m ? m.min || w.dur : w.dur, oque: m ? m.oque || '' : '', local: m ? m.local || '' : '', valor: m ? txtDin(m.valor) : '', tel: m ? telTxt(m.tel) : '', rep: false});
Object.assign(A, {
  agIr: el => { if (!ehData(el.dataset.d)) return; ag().dia = el.dataset.d; L.render(); },
  agSem: el => { const st = ag(); st.ini = mais(st.ini, +el.dataset.d || 0); st.dia = st.ini; L.render(); },
  agAvisou: el => { const m = itens.pega(el.dataset.id); if (!m) return; itens.poe(m.id, 'marc', Object.assign({}, m, {avisado: hoje()})); setTimeout(() => { if (!ui.ocupado) L.render(); }, 600); },
  agConfirmou: el => { const m = itens.pega(el.dataset.id); if (!m) return; itens.poe(m.id, 'marc', Object.assign({}, m, {conf: true})); L.render(); },
  agNovo: () => { const st = ag(); st.tela = 'form'; st.id = null; st.apagar = false; st.form = formDe(null, L.ficha().ag); ui.ocupado = true; L.render(); topo(); const e = L.$('#ag-nome'); if (e) e.focus(); },
  agVer: el => { const st = ag(); if (!itens.pega(el.dataset.id)) return; st.tela = 'ver'; st.id = el.dataset.id; st.apagar = false; L.render(); topo(); },
  agEditar: () => { const st = ag(), m = itens.pega(st.id); if (!m) return; st.tela = 'form'; st.form = formDe(m, L.ficha().ag); ui.ocupado = true; L.render(); topo(); },
  agRemarcar: () => { const st = ag(), m = itens.pega(st.id); if (!m) return; st.form = Object.assign(formDe(m, L.ficha().ag), {dia: hoje(), hora: ''}); st.id = null; st.tela = 'form'; ui.ocupado = true; L.render(); topo(); },
  agVoltar: () => { const st = ag(); if (st.tela === 'form' && st.id) { st.tela = 'ver'; ui.ocupado = false; L.render(); } else voltaDia(); },
  agDur: el => { ag().form.min = +el.dataset.m; L.render(); },
  agSalvar: () => {
    const f = L.ficha(), w = f.ag, st = ag(), fo = st.form, oque = so(fo.oque, 80), local = so(fo.local, 120), valor = lerDin(fo.valor), ant = st.id ? itens.pega(st.id) : null;
    let tel = lerTel(fo.tel), nome = so(fo.nome, 60), min = +fo.min || w.dur; const hora = w.dur >= 480 ? (ehHora(fo.hora) ? fo.hora : hor(f).ini) : fo.hora;
    if (!nome) { const e = L.$('#ag-nome'); if (e) e.focus(); return L.aviso('Diga ' + (w.fem ? 'de quem é' : 'quem é') + '.'); }
    if (!ehData(fo.dia)) return L.aviso('Escolha o dia.');
    if (!ehHora(hora)) { const e = L.$('#ag-hora'); if (e) e.focus(); return L.aviso('Escolha a hora.'); }
    if (valor === null) return L.aviso('Confira o valor: só números e vírgula.');
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    const s = servicos(f).find(x => x.nome.toLowerCase() === oque.toLowerCase());
    ({nome, tel} = R.conhece(f, nome, tel));                                       // quem é marcado entra sozinho na lista; o WhatsApp já conhecido vem junto
    const doPacote = !valor && L.mods.saldo && L.mods.saldo.u.tem(f, nome);                // aluno com pacote: a aula sem valor sai do saldo
    const base = {prof: f.id, hora, min, nome, tel, oque, local, valor: valor || (doPacote ? 0 : s ? s.preco : 0), st: ant ? ant.st || '' : '', pago: ant ? !!ant.pago : false, cob: ant ? ant.cob || '' : ''};
    const bate = doDia(f, fo.dia).find(m => m.id !== st.id && m.st !== 'faltou' && emMin(m.hora) < emMin(hora) + min && emMin(hora) < emMin(m.hora) + (m.min || w.dur));
    const id = st.id || novoId('marc', f); itens.poe(id, 'marc', Object.assign({id, dia: fo.dia}, base));
    let extra = 0; if (!ant && w.rep && fo.rep) for (let k = 1; k <= 4; k++) { const i2 = novoId('marc', f); itens.poe(i2, 'marc', Object.assign({id: i2, dia: mais(fo.dia, 7 * k)}, base)); extra++; }
    st.dia = fo.dia; if (fo.dia < st.ini || fo.dia > mais(st.ini, 6)) st.ini = fo.dia;
    const vg = ant && (ant.dia !== fo.dia || ant.hora !== hora) && L.mods.vaga ? L.mods.vaga.u.vagou(f, ant) : null;   // mudou de horário: o antigo vagou
    voltaDia(vg ? 'Corrigido. O horário antigo vagou e tem gente na lista de espera: veja em Para hoje.' : bate ? 'Guardado. Atenção: bate com ' + bate.nome + ' às ' + hm(emMin(bate.hora)) + '.' : extra ? 'Marcado, e nas 4 semanas seguintes' : ant ? 'Corrigido' : 'Marcado: ' + diaCurto(fo.dia) + (w.dur >= 480 && min >= 480 ? '' : ' às ' + hm(emMin(hora))));
  },
  agFeito: el => { const f = L.ficha(), st = ag(), m = itens.pega(st.id), pago = el.dataset.p === '1'; if (!m) return;
    const cob = !pago && m.valor ? R.criar(f, {nome: m.nome, tel: m.tel, valor: m.valor, motivo: m.oque || f.ag.um, dia: m.dia}) : '';
    itens.poe(m.id, 'marc', Object.assign({}, m, {st: 'feito', pago, cob})); voltaDia(pago ? (m.valor ? 'Feito. ' + fmt(m.valor).replace('R$ ', 'R$\u00A0') + ' entra no fechar o dia.' : 'Feito') : 'Feito. Ficou em ' + f.cob.titulo + '.'); },
  agFaltou: () => { const st = ag(), m = itens.pega(st.id); if (!m) return; itens.poe(m.id, 'marc', Object.assign({}, m, {st: 'faltou', pago: false})); voltaDia('Anotado: faltou'); },
  agDesfaz: () => { const st = ag(), m = itens.pega(st.id); if (!m) return; const c = m.cob && itens.pega(m.cob); if (c && !c.pago) itens.tira(m.cob);   // a cobrança que nasceu daqui sai junto, se ainda não foi paga
    itens.poe(m.id, 'marc', Object.assign({}, m, {st: '', pago: false, cob: ''})); st.tela = 'ver'; L.render(); L.aviso('Desfeito'); },
  agCopiar: () => { const m = itens.pega(ag().id); if (m) copiar(confirma(m, L.ficha().ag).replace(/\u00A0/g, ' '), 'Mensagem copiada'); },
  agApagar: () => { ag().apagar = true; L.render(); }, agApagarNao: () => { ag().apagar = false; L.render(); },
  agApagarSim: () => { const st = ag(), m = itens.pega(st.id), c = m && m.cob && itens.pega(m.cob); if (c && !c.pago) itens.tira(m.cob); itens.tira(st.id);
    const v = m && L.mods.vaga ? L.mods.vaga.u.vagou(L.ficha(), m) : null;   // vagou e tem gente na lista de espera: mostra quem chamar
    voltaDia(v ? '' : 'Apagado'); if (v) { A.vgVaga({dataset: {id: v.id}}); L.aviso('Desmarcado. Tem gente na lista de espera para ' + (L.ficha().ag.dur >= 480 ? 'esse dia' : 'esse horário') + '.'); } },
  agLivres: () => { const f = L.ficha(), t = livresTxt(f); if (!t) return L.aviso('Não achei ' + (f.ag.dur >= 240 ? 'dia livre' : 'horário livre') + ' nas próximas 3 semanas.'); partilha(t, f.ag.dur >= 240 ? 'Dias livres copiados. É só colar na conversa.' : 'Horários livres copiados. É só colar na conversa.'); },
  agHorario: () => { const st = ag(), h = hor(L.ficha()); st.tela = 'hor'; st.form = {ini: h.ini, fim: h.fim, dias: h.dias.slice()}; ui.ocupado = true; L.render(); topo(); },
  agDiaSem: el => { const fo = ag().form, d = +el.dataset.d, i = fo.dias.indexOf(d); if (i < 0) fo.dias.push(d); else fo.dias.splice(i, 1); L.render(); },
  agHorSalvar: () => { const f = L.ficha(), fo = ag().form; if (!ehHora(fo.ini) || !ehHora(fo.fim) || fo.ini >= fo.fim) return L.aviso('O começo tem de ser antes do fim.'); if (!fo.dias.length) return L.aviso('Marque pelo menos um dia.');
    L.S.ag[f.id] = {ini: fo.ini, fim: fo.fim, dias: fo.dias.slice().sort()}; L.save(); voltaDia('Horário guardado'); }
});
document.addEventListener('change', ev => { if (ev.target.id === 'ag-rep' && ui.ag && ui.ag.form) ui.ag.form.rep = ev.target.checked; });
// escolheu um serviço cadastrado: o valor e o tempo vêm sozinhos
document.addEventListener('change', ev => { if (ev.target.id !== 'ag-oque' || !ui.ag || !ui.ag.form) return; const f = L.ficha(), s = f && servicos(f).find(x => x.nome.toLowerCase() === ev.target.value.trim().toLowerCase()); if (!s) return;
  const fo = ui.ag.form; let mudou = false; if (!fo.valor && s.preco) { fo.valor = txtDin(s.preco); mudou = true; } if (s.min && f.ag.durs.includes(s.min) && +fo.min !== s.min) { fo.min = s.min; mudou = true; } if (mudou) L.render(); });
const feitos = (f, dia) => doDia(f, dia).filter(m => m.st === 'feito');

/* ================= fila ================= */
const fl = () => ui.fila || (ui.fila = {tela: 'fila', id: null, form: null});
const filaHoje = f => itens.lista('fila').filter(x => x.prof === f.id && x.dia === hoje());
const esperando = f => filaHoje(f).filter(x => x.st === 'espera').sort((a, b) => a.ord - b.ord);
const cadeira = f => filaHoje(f).find(x => x.st === 'cadeira') || null;
const resto = c => c ? Math.max(0, Math.round((c.min || 30) - (Date.now() - c.ini) / 60000)) : 0;
const uns = m => m < 5 ? 'quase nada' : m < 60 ? 'uns ' + Math.round(m / 5) * 5 + ' min' : 'mais ou menos ' + Math.floor(m / 60) + 'h' + (Math.round(m % 60 / 5) * 5 ? p2(Math.round(m % 60 / 5) * 5) : '');
const horaDe = ms => { const d = new Date(ms); return d.getHours() + ':' + p2(d.getMinutes()); };
// a memória do corte (corte.js) entra na fila do barbeiro; sem ela, a fila segue igual
const NADA = {caixa: () => '', espera: () => '', atalho: () => '', nomes: () => [], depois: () => false}, memo = f => f.fila && L.mods.corte && !L.VER ? L.mods.corte.u : NADA;
function filaTela(f) {
  const esp = esperando(f), cad = cadeira(f), fe = filaHoje(f).filter(x => x.st === 'feito'), total = resto(cad) + esp.reduce((s, x) => s + (x.min || 30), 0); let ac = resto(cad);
  const cara = f.cara === 'barbeiro' && L.mods.cara;
  if (cara) return cara.u.barbeiro(f, {cad: cad && {nome: cad.nome, oque: cad.oque, valor: cad.valor, min: cad.min || 30, falta: resto(cad), desde: horaDe(cad.ini)},
    esp: esp.map(x => { const e = ac; ac += x.min || 30; return {id: x.id, nome: x.nome, oque: x.oque, valor: x.valor, falta: Math.round(e / 5) * 5, ult: memo(f).espera(f, x.nome)}; }),
    sub: esp.length || cad ? 'quem chegar agora espera ' + uns(total) : 'Ninguém esperando. Cadeira livre.', pri: esp.length ? ['filaChamar', 'Chamar o próximo: ' + esp[0].nome] : cad ? ['filaTerminar', 'Terminou: ' + cad.nome] : ['filaNovo', 'Pôr na fila'],
    extra: cad && esp.length ? '<button class="link" data-a="filaTerminar">Terminou, sem chamar o próximo</button>' : '', mais: esp.length || cad, caixa: cad && memo(f).caixa(f, cad) ? `<section class="cartao" aria-label="O corte dele"><h2>O corte de ${esc(cad.nome)}</h2>${memo(f).caixa(f, cad)}</section>` : '',
    resto: `<section class="cartao" aria-label="Hoje"><div class="lin"><span><b>Atendidos hoje</b><small>${fe.length} ${fe.length === 1 ? f.din.qtd[1] : f.din.qtd[2]}</small></span><span class="v">${fmt(fe.reduce((s, x) => s + (x.valor || 0), 0))}</span></div><div class="links">${memo(f).atalho(f)}${L.mods.ritmo ? L.mods.ritmo.u.atalho(f) : ''}</div></section>`, tira: L.tira(f)});
  const linhas = esp.map((x, i) => { const e = ac; ac += x.min || 30; return `<button class="lin dia" data-a="filaVer" data-id="${esc(x.id)}"><span><b>${i + 1}º · ${esc(x.nome)}</b><small>${esc([x.oque, 'espera ' + uns(e)].filter(Boolean).join(' · '))}</small>${memo(f).espera(f, x.nome) ? `<small class="ult">${esc(memo(f).espera(f, x.nome))}</small>` : ''}</span><span class="v">${x.valor ? fmt(x.valor) + ' ›' : '›'}</span></button>`; }).join('');
  return {faixa: `<p class="rot">Na fila agora</p><p class="num">${esp.length}</p><p class="sub" id="fila-sub">${esp.length || cad ? 'quem chegar agora espera ' + uns(total) : 'Ninguém esperando. Cadeira livre.'}</p>${svg(f.menu[0][1], 'motivo')}${''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Na cadeira"><h2>Na cadeira</h2>${cad ? `<div class="lin"><span><b>${esc(cad.nome)}</b><small>${esc([cad.oque, 'começou às ' + horaDe(cad.ini)].filter(Boolean).join(' · '))}</small></span><span class="v">${cad.valor ? fmt(cad.valor) : ''}</span></div>${memo(f).caixa(f, cad)}${esp.length ? '<button class="sec larga" data-a="filaTerminar">Terminou, sem chamar o próximo</button>' : ''}` : '<p class="peq">Cadeira livre.</p>'}</section>
      <section class="cartao" aria-label="Esperando"><h2>Esperando</h2>${linhas || '<p class="peq">Ninguém na fila.</p>'}${esp.length || cad ? '<button class="sec larga" data-a="filaNovo">Pôr mais um na fila</button>' : ''}<button class="sec larga" data-a="filaMandar">Mandar a espera de agora</button></section>
      <section class="cartao" aria-label="Hoje"><div class="lin"><span><b>Atendidos hoje</b><small>${fe.length} ${fe.length === 1 ? f.din.qtd[1] : f.din.qtd[2]}</small></span><span class="v">${fmt(fe.reduce((s, x) => s + (x.valor || 0), 0))}</span></div><div class="links">${memo(f).atalho(f)}${L.mods.ritmo ? L.mods.ritmo.u.atalho(f) : ''}</div></section></div>
      <div class="acoes"><button class="pri" data-a="${esp.length ? 'filaChamar' : cad ? 'filaTerminar' : 'filaNovo'}">${esp.length ? 'Chamar o próximo: ' + esc(esp[0].nome) : cad ? 'Terminou: ' + esc(cad.nome) : 'Pôr na fila'}</button>${L.tira(f)}</div>`};
}
function filaNovo(f) {
  const st = fl(), srv = servicos(f);
  return {compacta: true, faixa: `<button class="volta" data-a="filaVoltar">‹ Fila</button><p class="rot">Pôr na fila</p><p class="num txt">Quem chegou?</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pôr na fila"><datalist id="fila-nomes">${memo(f).nomes(f).map(n => `<option value="${esc(n)}">`).join('')}</datalist>${campo('fila', 'nome', 'Nome', st.form.nome, {txt: 1, ex: 'pode deixar em branco', lista: 'fila-nomes'})}
      ${srv.length ? `<p class="rotulo">O que vai fazer: toque para pôr na fila</p>${srv.map(s => `<button class="lin dia" data-a="filaPor" data-s="${esc(s.id)}"><span><b>${esc(s.nome)}</b><small>${s.min ? s.min + ' min' : '30 min'}</small></span><span class="v">${fmt(s.preco)} ›</span></button>`).join('')}`
        : `${campo('fila', 'oque', 'O que vai fazer', st.form.oque, {txt: 1, ex: 'corte'})}${campo('fila', 'valor', 'Valor', st.form.valor, {modo: 'decimal', ex: '0', fim: 1})}<p class="peq nota">Cadastre os serviços em Cortes e pôr na fila vira um toque.</p>`}
    </section></div><div class="acoes"><button class="pri" data-a="filaPor">${srv.length ? 'Pôr na fila sem escolher' : 'Pôr na fila'}</button></div>`};
}
function filaVer(f) {
  const st = fl(), x = itens.pega(st.id); if (!x || x.st !== 'espera') { st.tela = 'fila'; return filaTela(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="filaVoltar">‹ Fila</button><p class="rot">Esperando desde ${horaDe(x.ord)}</p><p class="num txt">${esc(x.nome)}</p><p class="sub">${esc([x.oque, x.valor ? fmt(x.valor) : ''].filter(Boolean).join(' · '))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(x.nome)}">${memo(f).caixa(f, x)}<button class="sec larga" data-a="filaSaiu">Desistiu: tirar da fila</button></section></div><div class="acoes"><button class="pri" data-a="filaFrente">Chamar agora, na frente</button></div>`};
}
const termina = f => { const c = cadeira(f); if (c) itens.poe(c.id, 'fila', Object.assign({}, c, {st: 'feito', fim: Date.now()})); return c; };
const senta = x => itens.poe(x.id, 'fila', Object.assign({}, x, {st: 'cadeira', ini: Date.now()}));
const voltaFila = (msg, foi) => { const st = fl(); st.tela = 'fila'; ui.ocupado = false; L.render(); if (msg && !(foi && memo(L.ficha()).depois(L.ficha(), foi, msg))) L.aviso(msg); };
Object.assign(A, {
  filaNovo: () => { const st = fl(); st.tela = 'novo'; st.form = {nome: '', oque: '', valor: ''}; ui.ocupado = true; L.render(); topo(); const e = L.$('#fila-nome'); if (e) e.focus(); },
  filaVoltar: () => voltaFila(),
  filaPor: el => { const f = L.ficha(), st = fl(), s = el.dataset.s ? itens.pega(el.dataset.s) : null, valor = s ? s.preco : lerDin(st.form.valor); if (valor === null) return L.aviso('Confira o valor: só números e vírgula.');
    const n = filaHoje(f).length + 1, nome = so(st.form.nome, 40) || 'Cliente ' + n, id = novoId('fila', f), livre = !cadeira(f) && !esperando(f).length;
    itens.poe(id, 'fila', {id, prof: f.id, dia: hoje(), nome, oque: s ? s.nome : so(st.form.oque, 60), min: s && s.min ? s.min : 30, valor: valor || 0, ord: Date.now(), st: livre ? 'cadeira' : 'espera', ini: livre ? Date.now() : 0, fim: 0});
    voltaFila(livre ? nome + ' já está na cadeira' : nome + ' entrou na fila'); },
  filaChamar: () => { const f = L.ficha(), p = esperando(f)[0]; if (!p) return; const foi = termina(f); senta(p); voltaFila(p.nome + ' na cadeira', foi); },
  filaTerminar: () => { const f = L.ficha(), c = termina(f); if (!c) return; voltaFila('Terminou: ' + c.nome + (c.valor ? '. ' + fmt(c.valor).replace('R$ ', 'R$\u00A0') + ' entra no caixa.' : ''), c); },
  filaVer: el => { const st = fl(); if (!itens.pega(el.dataset.id)) return; st.tela = 'ver'; st.id = el.dataset.id; L.render(); topo(); },
  filaSaiu: () => { const x = itens.pega(fl().id); if (x) itens.poe(x.id, 'fila', Object.assign({}, x, {st: 'saiu', fim: Date.now()})); voltaFila('Tirado da fila'); },
  filaFrente: () => { const f = L.ficha(), x = itens.pega(fl().id); if (!x) return; termina(f); senta(x); voltaFila(x.nome + ' na cadeira'); },
  filaMandar: () => { const f = L.ficha(), esp = esperando(f), cad = cadeira(f), total = resto(cad) + esp.reduce((s, x) => s + (x.min || 30), 0);
    partilha(esp.length || cad ? `Agora tem ${esp.length} na fila. Quem chegar espera ${uns(total)}.` : 'Agora não tem fila: é chegar e sentar.', 'Copiado. É só colar na conversa ou no status.'); }
});
// a espera muda com o relógio: a cada minuto a tela da fila e a da agenda se atualizam (sem mexer em formulário aberto)
setInterval(() => { const f = L.ficha(); if (!f || ui.ocupado || ui.folha || document.hidden) return; const nome = f.menu[ui.tab][4];
  if ((nome === 'fila' && fl().tela === 'fila') || (nome === 'agenda' && ag().tela === 'dia')) { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const m2 = L.$('main'); if (m2) m2.scrollTop = y; } }, 60000);

/* o que a tela Falar guarda direto, depois de conferido */
// o horário ainda aberto de quem foi atendido: nome igual ou, se só uma pessoa serve, o primeiro nome
function marcado(f, nome, dia) { const l = doDia(f, dia).filter(m => !m.st), k = nome.toLowerCase(), igual = l.find(m => m.nome.toLowerCase() === k); if (igual) return igual; const p = k.includes(' ') ? [] : l.filter(m => m.nome.toLowerCase().split(' ')[0] === k); return p.length === 1 ? p[0] : null; }
const bate = (f, x) => ehHora(x.hora) ? doDia(f, x.dia).find(m => m.st !== 'faltou' && emMin(m.hora) < emMin(x.hora) + f.ag.dur && emMin(x.hora) < emMin(m.hora) + (m.min || f.ag.dur)) || null : null;
function marca(f, x) { const q = R.conhece(f, x.nome, ''), id = novoId('marc', f), pac = !x.valor && L.mods.saldo && L.mods.saldo.u.tem(f, q.nome); itens.poe(id, 'marc', {id, dia: x.dia, prof: f.id, hora: x.hora, min: f.ag.dur, nome: q.nome, tel: q.tel, oque: x.oque || '', local: '', valor: pac ? 0 : x.valor || 0, st: '', pago: false, cob: ''}); return id; }
function feito(f, x) {
  const m = x.marc && itens.pega(x.marc), fim = {st: 'feito', pago: x.pago, cob: x.cob, valor: x.valor, oque: x.oque || ''}; if (m) return itens.poe(m.id, 'marc', Object.assign({}, m, fim));
  const id = novoId('marc', f), i = Math.max(0, x.dia === hoje() ? agora() - f.ag.dur : emMin(hor(f).ini)); itens.poe(id, 'marc', Object.assign({id, dia: x.dia, prof: f.id, hora: String(Math.floor(i / 60)).padStart(2, '0') + ':' + String(Math.floor(i % 60)).padStart(2, '0'), min: f.ag.dur, nome: x.nome, tel: x.tel || '', local: ''}, fim));
}

return [
  {nome: 'agenda', entrar: () => { ui.ag = null; }, tela: f => ({dia: agDia, form: agForm, ver: agVer, hor: agHor}[ag().tela] || agDia)(f),
    doDia: (f, dia) => { if (!f.ag) return null; const x = feitos(f, dia), ent = x.filter(m => m.pago).reduce((s, m) => s + (m.valor || 0), 0); return {ent, qtd: x.length, txt: x.length + ' ' + (x.length === 1 ? f.ag.um : f.ag.uns) + ' (' + fmt(ent) + ')'}; },
    u: {livres, livresTxt, buracos, hor, confirma, marcado, bate, marca, feito}},
  {nome: 'fila', entrar: () => { ui.fila = null; }, tela: f => ({fila: filaTela, novo: filaNovo, ver: filaVer}[fl().tela] || filaTela)(f),
    u: {feito: (f, x) => { const q = itens.lista('fila').find(y => y.prof === f.id && y.dia === x.dia && (y.st === 'cadeira' || y.st === 'espera') && y.nome.toLowerCase() === x.nome.toLowerCase()), id = q ? q.id : novoId('fila', f);   // falado: se já estava na fila, fecha a vez dele
      itens.poe(id, 'fila', Object.assign({id, prof: f.id, dia: x.dia, nome: x.nome, oque: x.oque || '', min: 30, ord: Date.now(), ini: Date.now()}, q, {valor: x.pago ? x.valor : 0, st: 'feito', fim: Date.now()})); }},
    doDia: (f, dia) => { if (!f.fila) return null; const x = itens.lista('fila').filter(y => y.prof === f.id && y.dia === dia && y.st === 'feito'), ent = x.reduce((s, y) => s + (y.valor || 0), 0); return {ent, qtd: x.length, txt: x.length + ' ' + (x.length === 1 ? f.din.qtd[1] : f.din.qtd[2]) + ' (' + fmt(ent) + ')'}; }}
];
});

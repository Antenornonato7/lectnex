/* Lectnex Business · Dinheiro (Entrega 2). Fechar o dia em três campos, na língua de cada profissão, e ver quanto
   SOBROU DE VERDADE: o que entrou, menos o que gastou, menos o que precisa ficar guardado (imposto, INSS, manutenção).
   Telas: resumo do mês com o caderno · fechar o dia · guardar e meta · e se eu parar um dia?
   Nenhuma regra fiscal mora aqui: quanto guardar é a pessoa que diz (o valor do boleto dela), não uma tabela.
   Um dia fechado é um registro 'dia' (id dia-<profissão>-<AAAA-MM-DD>), com valores em centavos:
   {prof, dia, qtd, ent, gas, gua}. "gua" é o guardado daquele dia, congelado na hora de fechar. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L;
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], SEML = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const p2 = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const deISO = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const hoje = () => iso(new Date());
const ontem = () => { const d = new Date(); d.setDate(d.getDate() - 1); return iso(d); };
const diaCurto = s => { const d = deISO(s); return SEM[d.getDay()] + ' ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
const diaLongo = s => { const d = deISO(s); return SEML[d.getDay()] + ', ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
const ehData = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(deISO(s)) === s;
// dinheiro em centavos
const fmt = c => { c = Math.round(c); return (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', {minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2}); };
const num = n => (+n).toLocaleString('pt-BR', {maximumFractionDigits: 1});
const lerDin = t => { t = String(t == null ? '' : t).replace(/[R$\s]/g, ''); if (!t) return 0; if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return null; const n = Math.round(parseFloat(t) * 100); return n <= 99999999 ? n : null; };
const lerQtd = t => { t = String(t == null ? '' : t).trim().replace(',', '.'); if (!t) return 0; if (!/^\d+(\.\d+)?$/.test(t)) return null; const n = Math.round(parseFloat(t) * 10) / 10; return n <= 99999 ? n : null; };
const txtDin = c => c ? (c / 100).toLocaleString('pt-BR', {minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2, useGrouping: false}) : '';

const cfg = f => L.S.din[f.id] || {imp: 0, man: 0, dias: 22, meta: 0};
const guardaDia = c => Math.round((c.imp + c.man) / (c.dias || 22));
const idDia = (f, dia) => 'dia-' + f.id + '-' + dia;
const dias = f => itens.lista('dia').filter(d => d.prof === f.id && ehData(d.dia || '')).sort((a, b) => a.dia < b.dia ? 1 : -1);
const sobra = d => (d.ent || 0) - (d.gas || 0) - (d.gua || 0);
const qtdTxt = (f, q) => num(q) + ' ' + (q === 1 ? f.din.qtd[1] : f.din.qtd[2]);
// O que o Business já sabe do dia: horários concluídos e pagos, fila atendida e cobranças pagas. Vira o fechar o dia já preenchido.
function sabe(f, dia) {   // primeiro o que foi feito no dia; as cobranças pagas por último
  const r = {ent: 0, qtd: 0, gas: 0, txt: []};
  Object.values(L.mods).sort((a, b) => (a.nome === 'receber') - (b.nome === 'receber')).forEach(m => { const x = m.doDia && m.doDia(f, dia); if (x && (x.ent || x.qtd || x.gas)) { r.ent += x.ent || 0; r.qtd += x.qtd || 0; r.gas += x.gas || 0; if (x.txt) r.txt.push(x.txt); } });
  return r;
}
const novo = () => ({tela: 'resumo', mes: hoje().slice(0, 7), dia: hoje(), outro: false, form: {ent: '', gas: '', qtd: ''}, cfg: null, apagar: false});
const d = () => ui.din || (ui.din = novo());
const volta = f => `<button class="volta" data-a="dinTela" data-t="resumo">‹ ${esc(f.menu[f.din.tab][0])}</button>`;

/* ---------- resumo do mês e caderno ---------- */
function resumo(f) {
  const st = d(), c = cfg(f), todos = dias(f), mes = todos.filter(x => x.dia.slice(0, 7) === st.mes), total = mes.reduce((s, x) => s + sobra(x), 0);
  const [ano, m] = st.mes.split('-').map(Number), esteMes = st.mes === hoje().slice(0, 7), hj = esteMes ? itens.pega(idDia(f, hoje())) : null, rec = esteMes && L.mods.receber ? L.mods.receber.resumo(f) : null, cmb = esteMes && L.mods.combinado && f.comb.tab == null ? L.mods.combinado.resumo(f) : null;
  const faixa = `<p class="rot">Sobrou de verdade em ${MES[m - 1]}${ano !== new Date().getFullYear() ? ' de ' + ano : ''}</p><p class="num">${fmt(total)}</p>
    <p class="sub">${!todos.length ? 'Feche o primeiro dia. Leva menos de 15 segundos.' : mes.length + (mes.length === 1 ? ' dia fechado' : ' dias fechados') + (c.meta ? ' · meta de ' + fmt(c.meta) : '')}</p>${svg(f.menu[f.din.tab][1], 'motivo')}`;
  let cartoes = '';
  if (hj) {
    const s = sobra(hj);
    cartoes += `<section class="cartao" aria-label="Hoje"><h2>Hoje · ${diaLongo(hj.dia)}</h2>
      <div class="lin"><span>${esc(f.din.ent)}</span><span class="v">${fmt(hj.ent)}</span></div>
      <div class="lin"><span>${esc(f.din.gas)}</span><span class="v">${fmt(-hj.gas)}</span></div>
      <div class="lin"><span>Guardado<small>imposto, INSS e manutenção</small></span><span class="v">${fmt(-hj.gua)}</span></div>
      <div class="lin tot"><span>Sobrou de verdade</span><span class="v">${fmt(s)}</span></div>
      ${hj.qtd ? `<p class="peq nota">${qtdTxt(f, hj.qtd)} · ${fmt(s / hj.qtd)} por ${f.din.qtd[1]}, já sem os gastos</p>` : ''}</section>`;
  } else if (esteMes) {
    const u = todos[0];
    cartoes += `<section class="cartao" aria-label="Hoje"><h2>Hoje · ${diaLongo(hoje())}</h2><p>Hoje ainda não fechou.</p>${u ? `<p class="peq nota">Último dia fechado: ${diaCurto(u.dia)} · sobrou ${fmt(sobra(u))}</p>` : ''}</section>`;
  }
  const proprio = f.cara && L.mods.contas;   // barbeiro, pedreiro e confeitaria: a meta e o guardar aparecem no painel (contas.js)
  if (proprio) cartoes = hj ? cartoes : '';
  else if (c.meta) {
    const pct = Math.max(0, Math.min(100, Math.round(total / c.meta * 100))), falta = c.meta - total, restam = Math.max(0, c.dias - mes.length);
    cartoes += `<section class="cartao" aria-label="Meta do mês"><h2>Meta de ${MES[m - 1]}</h2><div class="barra"><i style="width:${pct}%;background:var(--forte)"></i></div>
      <p class="nota"><b>${fmt(total)}</b> de ${fmt(c.meta)}${falta > 0 ? ' · faltam ' + fmt(falta) : ' · meta batida'}</p>
      ${esteMes && falta > 0 && restam > 0 ? `<p class="peq">Para chegar lá: sobrar ${fmt(Math.ceil(falta / restam / 100) * 100)} por dia nos ${restam} ${restam === 1 ? 'dia que falta' : 'dias que faltam'}.</p>` : ''}</section>`;
  } else if (!c.imp && !c.man) {
    cartoes += `<section class="cartao" aria-label="Guardar e meta"><p>Diga quanto precisa guardar para imposto e manutenção. Aí o “sobrou” passa a ser de verdade.</p><button class="sec larga" data-a="dinTela" data-t="guardar">Dizer quanto guardar</button></section>`;
  }
  const linhas = mes.map(x => `<button class="lin dia" data-a="dinEditar" data-dia="${x.dia}"><span><b>${diaCurto(x.dia)}</b><small>${x.qtd ? qtdTxt(f, x.qtd) + ' · ' : ''}entrou ${fmt(x.ent)}</small></span><span class="v">${fmt(sobra(x))} ›</span></button>`).join('');
  cartoes += `<section class="cartao" aria-label="Caderno"><div class="mesnav"><button data-a="dinMes" data-d="-1" aria-label="Mês anterior">‹</button><h2>Caderno de ${MES[m - 1]}</h2><button data-a="dinMes" data-d="1" aria-label="Mês seguinte"${esteMes ? ' disabled' : ''}>›</button></div>
    ${linhas || '<p class="peq">Nenhum dia fechado neste mês.</p>'}</section>
    ${rec ? `<section class="cartao" aria-label="${esc(f.cob.titulo)}"><div class="lin"><span><b>${esc(f.cob.titulo)}${f.cob.titulo === 'A receber' ? '' : ' a receber'}</b><small>${rec.n ? 'de ' + rec.n + (rec.n === 1 ? ' pessoa' : ' pessoas') : 'ninguém te deve agora'}</small></span><span class="v">${fmt(rec.total)}</span></div><button class="sec larga" data-a="cobAbrir">${rec.n ? 'Ver e cobrar' : esc(f.cob.novo)}</button></section>` : ''}
    ${cmb ? `<section class="cartao" aria-label="${esc(f.comb.titulo)}"><div class="lin"><span><b>${esc(f.comb.titulo)}</b><small>${cmb.n ? cmb.esp + (cmb.esp === 1 ? ' esperando o aceite' : ' esperando o aceite') + ' · ' + cmb.n + ' no total' : 'preço, datas e regras com o aceite do cliente'}</small></span></div><button class="sec larga" data-a="combAbrir">${cmb.n ? 'Ver os ' + esc(f.comb.uns) : esc(f.comb.novo)}</button></section>` : ''}
    <div class="atalhos"><button class="sec" data-a="dinTela" data-t="guardar">Guardar e meta</button><button class="sec" data-a="dinTela" data-t="parar">E se eu parar um dia?</button>${L.mods.vence ? `<button class="sec" data-a="venAbrir">O que vence${L.mods.vence.u.perto(f) ? ' · ' + L.mods.vence.u.perto(f) + ' perto' : ''}</button>` : ''}${L.mods.relatorio ? '<button class="sec" data-a="relAbrir">Relatório do mês</button>' : ''}${L.mods.extrato ? '<button class="sec tudo" data-a="extAbrir">Trazer o extrato do banco</button>' : ''}</div>
    ${f.din.nota ? `<p class="peq nota fora">${esc(f.din.nota)}</p>` : ''}`;
  const pri = `<button class="pri" data-a="dinFechar">${hj ? 'Corrigir o dia de hoje' : esc(f.din.acao)}</button>`;
  if (proprio) return L.mods.contas.u.painel(f, {c, mes: st.mes, dias: mes, total, este: esteMes, fechouHoje: !!hj, novo: !todos.length, resto: cartoes, pri});
  return {faixa, corpo: `<div class="lado">${cartoes}</div><div class="acoes">${pri}</div>`};
}

/* ---------- fechar o dia: três campos ---------- */
function contas(f) {
  const st = d(), ja = itens.pega(idDia(f, st.dia)), ent = lerDin(st.form.ent), gas = lerDin(st.form.gas), qtd = lerQtd(st.form.qtd), gua = ja ? ja.gua || 0 : guardaDia(cfg(f));
  return {ja, ent, gas, qtd, gua, ok: ent !== null && gas !== null && qtd !== null, s: (ent || 0) - (gas || 0) - gua};
}
const subVivo = c => !c.ok ? 'Confira os números: use só algarismos e vírgula.' : c.gua ? 'já sem os ' + fmt(c.gua) + ' guardados para imposto e manutenção' : 'o que entrou menos o que gastou';
function fechar(f) {
  const st = d(), c = contas(f), u = dias(f).find(x => x.dia !== st.dia), h = hoje(), o = ontem(), k = sabe(f, st.dia), mais = c.ja ? k.ent - (c.ja.sabe || 0) : 0;
  const campo = (id, rot, dica, val, prox) => `<label class="campo g">${esc(rot)}${dica ? `<small>${esc(dica)}</small>` : ''}<input id="din-${id}" data-din="${id}" inputmode="decimal" autocomplete="off" enterkeyhint="${prox ? 'next' : 'done'}" value="${esc(val)}" placeholder="0"></label>`;
  const faixa = `${volta(f)}<p class="rot">${c.ja ? 'Corrigindo' : esc(f.din.acao)} · ${st.dia === h ? 'hoje' : st.dia === o ? 'ontem' : diaCurto(st.dia)}</p><p class="num" id="din-vivo" aria-live="polite">${fmt(c.s)}</p><p class="sub" id="din-sub">${esc(subVivo(c))}</p>`;
  const corpo = `<div class="lado"><section class="cartao" aria-label="${esc(f.din.acao)}">
      <div class="seg" role="group" aria-label="Qual dia"><button data-a="dinDia" data-d="${h}"${st.dia === h && !st.outro ? ' class="on" aria-pressed="true"' : ''}>Hoje</button><button data-a="dinDia" data-d="${o}"${st.dia === o && !st.outro ? ' class="on" aria-pressed="true"' : ''}>Ontem</button><button data-a="dinOutro"${st.outro ? ' class="on" aria-pressed="true"' : ''}>Outro dia</button></div>
      ${st.outro ? `<label class="campo g">Qual dia<input type="date" id="din-data" max="${h}" value="${st.dia}"></label>` : ''}
      ${k.ent || k.qtd || (k.gas && !c.ja) ? `<p class="estado sabe" id="din-sabe">${c.ja ? (mais > 0 ? `Depois que você fechou, entrou mais ${fmt(mais)} (${esc(k.txt.join(', '))} no dia).` : '') : `Já veio preenchido: ${esc(k.txt.join(', '))}. Mude se entrou mais ou menos.`}</p>${c.ja && mais > 0 ? `<button class="sec larga" data-a="dinSomar">Somar ${fmt(mais)}</button>` : ''}` : ''}
      ${campo('ent', f.din.ent, '', st.form.ent, true)}${campo('gas', f.din.gas, f.din.dica, st.form.gas, true)}${campo('qtd', f.din.qtd[0], '', st.form.qtd, false)}
      ${u && !c.ja ? `<button class="sec larga" data-a="dinRepetir">Repetir o último: ${fmt(u.ent)} · ${fmt(u.gas)}${u.qtd ? ' · ' + qtdTxt(f, u.qtd) : ''}</button>` : ''}
      ${c.ja ? (st.apagar ? `<p class="estado">Apagar ${diaCurto(st.dia)} do caderno? Não dá para desfazer.</p><button class="sec larga perigo" data-a="dinApagarSim">Apagar este dia</button><button class="link" data-a="dinApagarNao">Não apagar</button>` : `<button class="link perigo" data-a="dinApagar">Apagar este dia</button>`) : ''}
    </section></div><div class="acoes"><button class="pri" data-a="dinSalvar">${c.ja ? 'Guardar a correção' : esc(f.din.acao)}</button></div>`;
  return {faixa, corpo, compacta: true};
}
function abrirForm(f, dia) {
  const st = d(), ja = itens.pega(idDia(f, dia));
  st.tela = 'fechar'; st.dia = dia; st.outro = dia !== hoje() && dia !== ontem(); st.apagar = false; ui.ocupado = true;
  const k = ja ? null : sabe(f, dia);
  st.form = ja ? {ent: txtDin(ja.ent), gas: txtDin(ja.gas), qtd: ja.qtd ? String(ja.qtd).replace('.', ',') : ''} : {ent: txtDin(k.ent), gas: txtDin(k.gas), qtd: k.qtd ? String(k.qtd) : ''};
  L.render(); const e = L.$(k && k.ent ? '#din-gas' : '#din-ent'); if (e && !ja && !(k && k.gas)) e.focus();
}

/* ---------- guardar e meta ---------- */
function contasCfg() { const c = d().cfg, imp = lerDin(c.imp), man = lerDin(c.man), meta = lerDin(c.meta), dd = /^\d{1,2}$/.test(c.dias.trim()) ? +c.dias : null; return {imp, man, meta, dias: dd, ok: imp !== null && man !== null && meta !== null && dd >= 1 && dd <= 31}; }
const subCfg = (f, c) => { if (!c.ok) return 'Confira os números. Os dias vão de 1 a 31.'; const g = guardaDia(c), md = dias(f).slice(0, 30), gm = md.length >= 3 ? Math.round(md.reduce((s, x) => s + x.gas, 0) / md.length) : 0;
  return c.meta ? 'Para bater a meta, precisa entrar ' + fmt(Math.ceil((c.meta / c.dias + g + gm) / 100) * 100) + ' por dia' + (gm ? ', contando o seu gasto médio.' : '.') : 'para o imposto e a manutenção não virarem susto'; };
function guardar(f) {
  const st = d(), c = contasCfg();
  const campo = (id, rot, dica, prox) => `<label class="campo g">${esc(rot)}${dica ? `<small>${esc(dica)}</small>` : ''}<input id="cfg-${id}" data-cfg="${id}" inputmode="${id === 'dias' ? 'numeric' : 'decimal'}" autocomplete="off" enterkeyhint="${prox ? 'next' : 'done'}" value="${esc(st.cfg[id])}" placeholder="0"></label>`;
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Guardar por dia trabalhado</p><p class="num" id="cfg-vivo" aria-live="polite">${fmt(c.ok ? guardaDia(c) : 0)}</p><p class="sub" id="cfg-sub">${esc(subCfg(f, c))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Guardar e meta">
      ${campo('imp', 'Imposto e INSS por mês', 'O valor do seu boleto do mês. Se não paga, deixe zero.', true)}${campo('man', f.din.man + ' por mês', 'Quanto isso custa por mês, em média.', true)}
      ${campo('dias', 'Dias que você trabalha no mês', '', true)}${campo('meta', 'Meta: quanto quer que sobre por mês', '', false)}
      <p class="peq">Vale para os próximos dias. Os dias já fechados não mudam.</p></section></div>
      <div class="acoes"><button class="pri" data-a="dinCfgSalvar">Guardar</button></div>`};
}

/* ---------- e se eu parar um dia? ---------- */
function parar(f) {
  const c = cfg(f), ult = dias(f).slice(0, 30), g = guardaDia(c);
  if (ult.length < 3) return {faixa: `${volta(f)}<p class="rot">Um dia parado custa</p><p class="num txt">Ainda não sei</p><p class="sub">Feche ${3 - ult.length === 1 ? 'mais 1 dia' : 'mais ' + (3 - ult.length) + ' dias'} e eu calculo pela sua média.</p>`,
    corpo: `<div class="lado"><section class="cartao"><p>A conta usa o que sobra nos seus dias de trabalho e o que continua vencendo mesmo parado: imposto, INSS e manutenção.</p></section></div><div class="acoes"><button class="pri" data-a="dinTela" data-t="resumo">Voltar</button></div>`};
  const m = Math.round(ult.reduce((s, x) => s + sobra(x), 0) / ult.length), mes = hoje().slice(0, 7), doMes = dias(f).filter(x => x.dia.slice(0, 7) === mes), tot = doMes.reduce((s, x) => s + sobra(x), 0), restam = c.dias - doMes.length;
  const folga = c.meta && c.meta > tot && restam > 1 ? `<div class="lin"><span>Para folgar 1 dia e bater a meta<small>os outros ${restam - 1} ${restam - 1 === 1 ? 'dia precisa' : 'dias precisam'} sobrar</small></span><span class="v">${fmt(Math.ceil((c.meta - tot) / (restam - 1) / 100) * 100)}</span></div>` : '';
  return {faixa: `${volta(f)}<p class="rot">Um dia parado custa</p><p class="num">${fmt(m + g)}</p><p class="sub">pela média dos seus últimos ${ult.length} dias fechados</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="De onde vem a conta">
      <div class="lin"><span>Deixa de sobrar<small>a sua média por dia de trabalho</small></span><span class="v">${fmt(m)}</span></div>
      <div class="lin"><span>Contas que não param<small>imposto, INSS e manutenção do dia</small></span><span class="v">${fmt(g)}</span></div>${folga}
      ${g ? '' : '<p class="peq nota">Você ainda não disse quanto guarda por mês. Com isso a conta fica mais certa.</p>'}</section></div>
      <div class="acoes"><button class="pri" data-a="dinTela" data-t="resumo">Voltar</button></div>`};
}

/* ---------- ações ---------- */
const irParaDinheiro = f => { ui.tab = f.din.tab; };
Object.assign(A, {
  dinTela: el => { const st = d(), f = L.ficha(), t = el.dataset.t; st.tela = t; st.apagar = false; ui.ocupado = t === 'guardar';
    if (t === 'guardar') { const c = cfg(f); st.cfg = {imp: txtDin(c.imp), man: txtDin(c.man), dias: String(c.dias), meta: txtDin(c.meta)}; }
    L.render(); const m = L.$('main'); if (m) m.scrollTop = 0; },
  dinFechar: () => abrirForm(L.ficha(), hoje()),
  dinEditar: el => { if (ehData(el.dataset.dia)) abrirForm(L.ficha(), el.dataset.dia); },
  dinHoje: () => { const f = L.ficha(); irParaDinheiro(f); ui.din = novo(); if (itens.pega(idDia(f, hoje()))) L.render(); else abrirForm(f, hoje()); },
  dinDia: el => { if (ehData(el.dataset.d)) trocarDia(el.dataset.d, false); },
  dinOutro: () => { const st = d(); st.outro = true; L.render(); const e = L.$('#din-data'); if (e) e.focus(); },
  dinMes: el => { const st = d(), [a, m] = st.mes.split('-').map(Number), n = new Date(a, m - 1 + (+el.dataset.d || 0), 1), v = iso(n).slice(0, 7); if (v <= hoje().slice(0, 7)) { st.mes = v; L.render(); } },
  dinRepetir: () => { const f = L.ficha(), st = d(), u = dias(f).find(x => x.dia !== st.dia); if (!u) return; st.form = {ent: txtDin(u.ent), gas: txtDin(u.gas), qtd: u.qtd ? String(u.qtd).replace('.', ',') : ''}; L.render(); },
  dinSalvar: () => {
    const f = L.ficha(), st = d(), c = contas(f);
    if (!c.ok) return L.aviso('Confira os números antes de fechar.');
    if (!c.ent && !c.gas && !c.qtd) { const e = L.$('#din-ent'); if (e) e.focus(); return L.aviso('Diga pelo menos quanto entrou.'); }
    if (!ehData(st.dia) || st.dia > hoje()) return L.aviso('Escolha um dia que já passou.');
    itens.poe(idDia(f, st.dia), 'dia', {prof: f.id, dia: st.dia, qtd: c.qtd, ent: c.ent, gas: c.gas, gua: c.gua, sabe: sabe(f, st.dia).ent});   // sabe = quanto do que o Business já sabia está contado aqui
    st.tela = 'resumo'; st.mes = st.dia.slice(0, 7); ui.ocupado = false; L.render(); L.aviso((c.ja ? 'Corrigido' : 'Dia fechado') + ': sobrou ' + fmt(c.s).replace('R$ ', 'R$\u00A0'));
  },
  dinSomar: () => { const f = L.ficha(), st = d(), ja = itens.pega(idDia(f, st.dia)); if (!ja) return; const mais = sabe(f, st.dia).ent - (ja.sabe || 0), ent = lerDin(st.form.ent); if (mais <= 0 || ent === null) return;
    st.form.ent = txtDin(ent + mais); itens.poe(idDia(f, st.dia), 'dia', Object.assign({}, ja, {ent: ja.ent + mais, sabe: (ja.sabe || 0) + mais})); L.render(); L.aviso('Somado') },
  dinApagar: () => { d().apagar = true; L.render(); },
  dinApagarNao: () => { d().apagar = false; L.render(); },
  dinApagarSim: () => { const f = L.ficha(), st = d(); itens.tira(idDia(f, st.dia)); st.tela = 'resumo'; st.apagar = false; ui.ocupado = false; L.render(); L.aviso('Dia apagado'); },
  dinCfgSalvar: () => {
    const f = L.ficha(), st = d(), c = contasCfg(); if (!c.ok) return L.aviso('Confira os números. Os dias vão de 1 a 31.');
    L.S.din[f.id] = {imp: c.imp, man: c.man, dias: c.dias, meta: c.meta}; L.save(); st.tela = 'resumo'; ui.ocupado = false; L.render(); L.aviso('Guardado: ' + fmt(guardaDia(c)).replace('R$ ', 'R$\u00A0') + ' por dia trabalhado');
  }
});
function trocarDia(dia, outro) { const f = L.ficha(), st = d(), ja = itens.pega(idDia(f, dia)), tinha = itens.pega(idDia(f, st.dia)), antes = st.dia; st.dia = dia; st.outro = outro; st.apagar = false;
  if (ja) st.form = {ent: txtDin(ja.ent), gas: txtDin(ja.gas), qtd: ja.qtd ? String(ja.qtd).replace('.', ',') : ''}; else if (tinha) st.form = {ent: '', gas: '', qtd: ''}; else if (st.form.ent === txtDin(sabe(f, antes).ent)) { const k = sabe(f, dia); st.form.ent = txtDin(k.ent); st.form.qtd = k.qtd ? String(k.qtd) : st.form.qtd; }   // o que a pessoa já digitou para um dia novo continua
  L.render(); }
// enquanto digita: só os números do alto mudam (a tela não é refeita, o teclado não fecha)
document.addEventListener('input', ev => {
  const e = ev.target, f = L.ficha(); if (!f || !ui.din) return;
  if (e.dataset.din) { d().form[e.dataset.din] = e.value; const c = contas(f), v = L.$('#din-vivo'), s = L.$('#din-sub'); if (v) v.textContent = fmt(c.s).replace('R$ ', 'R$\u00A0'); if (s) s.textContent = subVivo(c).replace(/R\$ /g, 'R$\u00A0'); }
  else if (e.dataset.cfg) { d().cfg[e.dataset.cfg] = e.value; const c = contasCfg(), v = L.$('#cfg-vivo'), s = L.$('#cfg-sub'); if (v) v.textContent = fmt(c.ok ? guardaDia(c) : 0).replace('R$ ', 'R$\u00A0'); if (s) s.textContent = subCfg(f, c).replace(/R\$ /g, 'R$\u00A0'); }
});
document.addEventListener('change', ev => { if (ev.target.id === 'din-data' && ehData(ev.target.value) && ev.target.value <= hoje()) trocarDia(ev.target.value, true); });
// Enter passa para o próximo campo; no último, fecha
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Enter' || !(ev.target.dataset && (ev.target.dataset.din || ev.target.dataset.cfg))) return; ev.preventDefault();
  const campos = [...document.querySelectorAll(ev.target.dataset.din ? '[data-din]' : '[data-cfg]')], i = campos.indexOf(ev.target);
  if (campos[i + 1]) campos[i + 1].focus(); else { ev.target.blur(); A[ev.target.dataset.din ? 'dinSalvar' : 'dinCfgSalvar'](); }
});

return {
  nome: 'dinheiro',
  entrar: () => { ui.din = novo(); },
  tela: f => { const x = ['extrato', 'vence', 'relatorio', 'contas'].map(n => L.mods[n]).find(m => m && m.ativo()); return x ? x.tela(f) : ({resumo, fechar, guardar, parar}[d().tela] || resumo)(f); },
  // a faixa "hoje" da tela inicial, com o número de verdade
  // abrir: o dia ou o turno que acabou de fechar cai direto no fechar o dia daquela data, já preenchido
  // lançar sem abrir o formulário (falar ou escrever): soma no dia que já existe ou fecha o dia com o que foi dito
  lanca: (f, dia, x) => { const ja = itens.pega(idDia(f, dia)), n = ja ? Object.assign({}, ja, {ent: ja.ent + x.ent, gas: ja.gas + x.gas, qtd: Math.round(((ja.qtd || 0) + x.qtd) * 10) / 10}) : {prof: f.id, dia, qtd: x.qtd, ent: x.ent, gas: x.gas, gua: guardaDia(cfg(f)), sabe: sabe(f, dia).ent};
    itens.poe(idDia(f, dia), 'dia', n); return {ja: !!ja, dia: n, sobra: sobra(n)}; },
  u: {fmt, lerDin, txtDin, hoje, ontem, iso, deISO, diaCurto, diaLongo, ehData, p2, SEM, idDia, sabe, sobra, qtdTxt, guarda: f => guardaDia(cfg(f)), abrir: (f, dia) => { irParaDinheiro(f); ui.din = novo(); abrirForm(f, dia); const m = L.$('main'); if (m) m.scrollTop = 0; }},
  hoje: f => { const hj = itens.pega(idDia(f, hoje())); return hj ? ['Hoje: ' + (hj.qtd ? qtdTxt(f, hj.qtd) + ' · ' : '') + 'sobrou ' + fmt(sobra(hj)), 'Ver'] : ['Hoje ainda não fechou', f.din.acao]; }
};
});

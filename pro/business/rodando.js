/* Lectnex Business · quem roda (Entrega 5, primeira parte): motorista de aplicativo e entregador.
   Motorista · Mínimo: quanto precisa entrar por km para pagar combustível, carro, imposto e o salário dele, e de onde vem cada centavo.
   Motorista · Meu dia: o dia aberto conta as horas sozinho; ele anota o que entrou em cada aplicativo e os km.
   Entregador · Turno: um botão só ("Parei um pouco" / "Voltei a rodar"); sai o ganho por hora de turno e por hora rodando.
   Nos dois, o que foi anotado vira o "Fechar o dia" já preenchido. Na primeira vez, poucas perguntas (o começo de dois minutos).
   Nada aqui lê GPS nem os aplicativos de corrida: km e ganhos são digitados pela pessoa.
   Registros: 'fer' (fer-<profissão>: os números da ferramenta) e 'jor' (um dia ou turno: início, fim, km, pausas e o que entrou por aplicativo). */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, p2, SEM, deISO, diaCurto} = U, {so, novoId, doProf, ESTADOS} = L.mods.receber.u;
const dec = c => (c / 100).toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const fmtKm = c => 'R$ ' + dec(c);                                    // por km: sempre com centavos
const cheio = c => fmt(Math.round(c / 100) * 100);                     // em reais inteiros
const cheioC = c => 'R$ ' + dec(c);                                   // por hora: com centavos
const lerNum = (t, max) => { t = String(t == null ? '' : t).trim().replace(/\./g, '').replace(',', '.'); if (!t) return 0; if (!/^\d+(\.\d+)?$/.test(t)) return null; const n = Math.round(parseFloat(t) * 10) / 10; return n <= max ? n : null; };
const numTxt = n => n ? String(n).replace('.', ',') : '';
const milhar = n => Math.round(n).toLocaleString('pt-BR');
const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60); return h ? h + 'h' + p2(m % 60) : m + ' min'; };
const hm = ts => { const d = new Date(ts); return d.getHours() + ':' + p2(d.getMinutes()); };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const st = () => ui.rod || (ui.rod = {tela: '', form: null, app: null, apagar: false});
ESTADOS.rod = () => ui.rod;
const linha = (id, rot, dica, val, o = {}) => `<label class="campo r"><span>${esc(rot)}${dica ? `<small>${esc(dica)}</small>` : ''}</span><input id="rod-${id}" data-f="${id}" inputmode="${o.modo || 'decimal'}" autocomplete="off" enterkeyhint="${o.fim ? 'done' : 'next'}" value="${esc(val)}" placeholder="${esc(o.ex || '0')}"></label>`;
const APPS = {motorista: ['Uber', '99', 'inDrive', 'Particular'], entregador: ['iFood', '99Food', 'Rappi', 'Keeta', 'Particular']};
const UM = {motorista: ['corrida', 'corridas'], entregador: ['entrega', 'entregas']};
const MOTIVOS = [['e', 'Esperando pedido'], ['a', 'Almoço'], ['b', 'Abastecer'], ['o', 'Outro']];
const fer = f => itens.pega('fer-' + f.id);
const dinDe = f => L.S.din[f.id] || {imp: 0, man: 0, dias: 22, meta: 0};

/* ---------- o dia ou o turno ---------- */
const jors = f => doProf('jor', f).filter(j => ehData(j.dia || '') && j.ini > 0).sort((a, b) => b.ini - a.ini);
const aberto = f => jors(f).find(j => !j.fim) || null;
const fimDe = j => j.fim || Date.now();
const total = j => Math.max(0, fimDe(j) - j.ini);
const entrou = j => (j.apps || []).reduce((s, a) => s + (a[2] || 0), 0);
const vezes = j => (j.apps || []).reduce((s, a) => s + (a[1] || 0), 0);
const pausas = j => (j.pausas || []).map(p => [p[0], p[1] || fimDe(j), p[2]]);
const parado = j => pausas(j).reduce((s, p) => s + Math.max(0, p[1] - p[0]), 0);
const folga = j => pausas(j).filter(p => p[2] === 'a' || p[2] === 'b').reduce((s, p) => s + Math.max(0, p[1] - p[0]), 0);   // almoço e abastecer não contam no ganho por hora
const pausaAberta = j => (j.pausas || []).find(p => !p[1]) || null;
const porHora = (cent, ms) => ms >= 60000 ? cent / (ms / 3600000) : 0;
const poe = (j, muda) => itens.poe(j.id, 'jor', Object.assign({}, j, muda));
const esquecido = j => !j.fim && Date.now() - j.ini > 18 * 3600000;    // ficou aberto de um dia para o outro
function comecar(f) {
  if (aberto(f)) return aberto(f);
  const id = novoId('jor', f), j = {id, prof: f.id, dia: hoje(), ini: Date.now(), fim: 0, km: 0, apps: [], pausas: []}; itens.poe(id, 'jor', j); return j;
}
// o que entrou: soma no aplicativo (corrida por corrida ou o total que o aplicativo mostra) ou acerta o total
function lancar(j, nome, n, v, soma) {
  const apps = (j.apps || []).map(a => a.slice()), k = apps.findIndex(a => a[0].toLowerCase() === nome.toLowerCase());
  if (k < 0) { if (n || v) apps.push([nome, n, v]); } else if (soma) apps[k] = [apps[k][0], apps[k][1] + n, apps[k][2] + v]; else if (n || v) apps[k] = [apps[k][0], n, v]; else apps.splice(k, 1);
  poe(j, {apps: apps.slice(0, 8)});
}
const rapidos = f => { const c = fer(f); return (c && Array.isArray(c.apps) && c.apps.length ? c.apps : APPS[f.id]).slice(0, 2); };
const cartaoApps = (f, j, titulo) => { const u = UM[f.id];
  return `<section class="cartao" aria-label="${esc(titulo)}"><h2>${esc(titulo)}</h2>${(j.apps || []).map(a => `<button class="lin dia" data-a="rodApp" data-n="${esc(a[0])}" data-m="total"><span><b>${esc(a[0])}</b><small>${a[1]} ${a[1] === 1 ? u[0] : u[1]}</small></span><span class="v">${fmt(a[2])} ›</span></button>`).join('') || `<p class="peq">Toque no aplicativo e diga quanto entrou. Pode ser ${u[0]} por ${u[0]} ou o total que o aplicativo mostra.</p>`}
    <div class="rapido">${rapidos(f).map(n => `<button class="sec" data-a="rodApp" data-n="${esc(n)}" data-m="soma">+ ${esc(n)}</button>`).join('')}<button class="sec" data-a="rodApp" data-n="" data-m="soma">+ Outro</button></div></section>`; };
function telaApp(f) {
  const s = st(), a = s.app, u = UM[f.id], j = itens.pega(s.jid), usados = [...new Set(APPS[f.id].concat(jors(f).slice(0, 20).flatMap(x => (x.apps || []).map(y => y[0]))))];
  return {compacta: true, faixa: `<button class="volta" data-a="rodVoltar">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${a.modo === 'total' ? 'Acertar o total' : 'Quanto entrou'}</p><p class="num txt">${esc(a.nome || 'Outro aplicativo')}</p><p class="sub">${a.modo === 'total' ? 'O total deste ' + (f.id === 'motorista' ? 'dia' : 'turno') + ' neste aplicativo.' : 'Soma ao que já está anotado.'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Quanto entrou">${a.nome ? '' : `<datalist id="rod-apps">${usados.map(n => `<option value="${esc(n)}">`).join('')}</datalist><label class="campo g t">Qual aplicativo<input id="rod-nome" data-f="nome" list="rod-apps" autocomplete="off" enterkeyhint="next" value="${esc(s.form.nome)}" placeholder="inDrive, Particular…"></label>`}
      <label class="campo g">Valor<input id="rod-valor" data-f="valor" inputmode="decimal" autocomplete="off" enterkeyhint="next" value="${esc(s.form.valor)}" placeholder="0"></label>
      <label class="campo g">Quantas ${u[1]}<input id="rod-n" data-f="n" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="${esc(s.form.n)}" placeholder="1"></label>
      ${a.modo === 'total' && j ? '<p class="peq nota">Para tirar este aplicativo da lista, deixe o valor e a quantidade em zero.</p>' : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="rodAppSalvar">${a.modo === 'total' ? 'Guardar' : 'Somar'}</button></div>`};
}
// o dia ficou aberto de um dia para o outro: pergunta a hora em que parou
function telaHora(f) {
  const s = st(), j = itens.pega(s.jid);
  return {compacta: true, faixa: `<button class="volta" data-a="rodVoltar">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Aberto desde ${diaCurto(j.dia)}, ${hm(j.ini)}</p><p class="num txt">Que horas você parou?</p><p class="sub">Ficou aberto de um dia para o outro. Diga a hora para a conta sair certa.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Hora em que parou"><label class="campo g">Parei às<input id="rod-hora" data-f="hora" type="time" value="${esc(s.form.hora)}"></label></section></div><div class="acoes"><button class="pri" data-a="rodHoraSalvar">Fechar com esta hora</button></div>`};
}
// só os números que andam com o relógio mudam; a tela não é refeita (a rolagem fica onde está)
function vivo() {
  const f = L.ficha(); if (!f || !APPS[f.id] || document.hidden) return; const j = aberto(f); if (!j) return;
  const poeTxt = (id, t) => { const e = L.$('#' + id); if (e && e.textContent !== t) e.textContent = t.replace(/R\$ /g, 'R$\u00A0'); };
  poeTxt('rod-tempo', dur(total(j)));
  if (f.id !== 'entregador') return;
  const p = pausaAberta(j), par = parado(j), rod = total(j) - par, ent = entrou(j);
  poeTxt('rod-ha', p ? dur(Date.now() - p[0]) : 'há ' + dur(Date.now() - ((j.pausas || []).slice(-1)[0] || [0, j.ini])[1]));
  poeTxt('rod-rod', dur(rod)); poeTxt('rod-par', dur(par)); poeTxt('rod-turno-h', cheioC(porHora(ent, total(j) - folga(j)))); poeTxt('rod-rod-h', cheioC(porHora(ent, rod)));
  const b = L.$('#rod-barra'); if (b && total(j)) b.style.width = (rod / total(j) * 100).toFixed(1) + '%';
}
setInterval(vivo, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) vivo(); });

/* ---------- motorista: o mínimo por km ---------- */
const CORES = ['#22D3EE', '#0E94A8', '#A5F0FA', '#F39200', '#F87171', '#34D399'];
function minimo(c, d) {   // c = os números do carro; d = imposto, carro e salário por mês (os mesmos do "Guardar e meta")
  if (!c || !(c.litro > 0) || !(c.kml > 0) || !(c.km > 0)) return null;
  const comb = c.litro / c.kml, soma = (c.manut || 0) + (c.parcela || 0) + (c.seguro || 0);
  const carro = soma === (d.man || 0) ? [['Manutenção', c.manut || 0, CORES[1]], ['Parcela', c.parcela || 0, CORES[2]], ['Seguro', c.seguro || 0, CORES[3]]] : [['Carro', d.man || 0, CORES[1]]];   // mudou no "Guardar e meta": vale o total de lá
  const fat = [['Combustível', comb, CORES[0]]].concat(carro.map(x => [x[0], x[1] / c.km, x[2]]), [['Imposto e INSS', (d.imp || 0) / c.km, CORES[4]], ['Meu salário', (d.meta || 0) / c.km, CORES[5]]]).filter(x => x[1] > 0);
  const min = fat.reduce((s, x) => s + x[1], 0);
  return {comb, fat, min, mes: min * c.km, km: c.km};
}
const meuMinimo = f => f.id === 'motorista' ? minimo(fer(f), dinDe(f)) : null;
const diasKm = f => itens.lista('dia').filter(x => x.prof === f.id && ehData(x.dia || '') && x.qtd > 0 && x.ent > 0).sort((a, b) => a.dia < b.dia ? 1 : -1);
const kmPorHora = f => { const js = jors(f).filter(j => j.fim && j.km > 0 && j.fim - j.ini > 600000).slice(0, 30), h = js.reduce((s, j) => s + (j.fim - j.ini), 0) / 3600000; return h ? js.reduce((s, j) => s + j.km, 0) / h : 0; };
function formNumeros(f) { const c = fer(f) || {}, d = dinDe(f); return {litro: txtDin(c.litro || 0), kml: numTxt(c.kml), manut: txtDin(c.manut || 0), parcela: txtDin(c.parcela || 0), seguro: txtDin(c.seguro || 0), imp: txtDin(d.imp || 0), meta: txtDin(d.meta || 0), km: c.km ? String(c.km) : ''}; }
function lerNumeros(fo) {
  const o = {litro: lerDin(fo.litro), kml: lerNum(fo.kml, 99), manut: lerDin(fo.manut), parcela: lerDin(fo.parcela), seguro: lerDin(fo.seguro), imp: lerDin(fo.imp), meta: lerDin(fo.meta), km: lerNum(fo.km, 99999)};
  o.ok = Object.values(o).every(v => v !== null) && o.litro > 0 && o.kml > 0 && o.km > 0; if (o.km) o.km = Math.round(o.km); return o;
}
const minimoDoForm = fo => { const o = lerNumeros(fo); return o.ok ? minimo(o, {imp: o.imp, man: o.manut + o.parcela + o.seguro, meta: o.meta}) : null; };
function numeros(f, comeco) {
  const s = st(); if (!s.form || s.tela !== 'numeros') { s.tela = 'numeros'; s.form = formNumeros(f); s.comeco = comeco; ui.ocupado = true; }
  const fo = s.form, m = minimoDoForm(fo), d = dinDe(f), ds = diasKm(f).slice(0, 30), media = ds.length >= 5 ? Math.round(ds.reduce((x, y) => x + y.qtd, 0) / ds.length * (d.dias || 22) / 10) * 10 : 0;
  return {compacta: !s.comeco, faixa: `${s.comeco ? '' : '<button class="volta" data-a="rodVoltar">‹ Mínimo</button>'}<p class="rot">${s.comeco ? 'Meu mínimo por km' : 'De onde vem'}</p><p class="num${m ? '' : ' txt'}" id="rod-vivo" aria-live="polite">${m ? fmtKm(m.min) : s.comeco ? 'Dois minutos' : 'Falta um número'}</p><p class="sub" id="rod-vsub">${m ? 'por km · muda enquanto você digita' : s.comeco ? 'Cinco números e o seu mínimo por km aparece.' : 'Preço do litro, km por litro e km do mês não podem ficar em zero.'}</p>${s.comeco ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Seus números do mês"><h2>${s.comeco ? 'Para começar' : 'Seus números do mês'}</h2>
      ${linha('litro', 'Preço do litro', 'gasolina, etanol ou GNV', fo.litro, {ex: '6,19'})}${linha('kml', 'Km por litro', 'quanto o seu carro faz', fo.kml, {ex: '10'})}
      ${s.comeco ? '' : linha('manut', 'Manutenção', 'pneu, óleo, freio, lavagem', fo.manut)}${linha('parcela', 'Parcela ou aluguel', 'do carro, por mês', fo.parcela)}${s.comeco ? '' : linha('seguro', 'Seguro', 'e proteção veicular', fo.seguro)}
      ${s.comeco ? '' : linha('imp', 'Imposto e INSS', 'o seu boleto do mês', fo.imp)}${linha('meta', 'Quero tirar', 'o seu salário, por mês', fo.meta)}${linha('km', 'Você roda', 'km por mês', fo.km, {modo: 'numeric', ex: '3000', fim: 1})}
      ${media ? `<button class="sec larga" data-a="rodKmMedia" data-km="${media}">Usar ${milhar(media)} km, a média dos seus dias fechados</button>` : ''}
      <p class="peq nota">${s.comeco ? 'Depois dá para pôr manutenção, seguro e imposto. Quem roda 120 km por dia, 25 dias, faz 3.000 km no mês.' : 'Imposto, carro e salário são os mesmos do Guardar e meta, no Dinheiro.'}</p></section></div>
      <div class="acoes"><button class="pri" data-a="rodNumSalvar">${s.comeco ? 'Ver o meu mínimo' : 'Guardar o meu mínimo'}</button>${s.comeco ? L.tira(f) : ''}</div>`};
}
function minInicio(f) {
  const d = dinDe(f), c = fer(f) || {}, m = meuMinimo(f); if (!m) return numeros(f, true);
  const kh = kmPorHora(f), ds = diasKm(f).slice(0, 7).reverse(), vs = ds.map(x => x.ent / x.qtd), topoG = Math.max(m.min, ...vs) * 1.06, px = v => Math.max(4, Math.round(v / topoG * 92)), acima = vs.filter(v => v >= m.min).length, j = aberto(f);
  const barras = ds.length ? `<div class="d7" role="img" aria-label="${acima} ${acima === 1 ? 'dia' : 'dias'} acima do mínimo e ${ds.length - acima} abaixo" style="--min:${px(m.min)}px">${vs.map(v => `<i${v < m.min ? ' class="b"' : ''} style="height:${px(v)}px"></i>`).join('')}</div>
      <div class="d7l">${ds.map((x, i) => `<span>${SEM[deISO(x.dia).getDay()]}<b>${dec(vs[i])}</b></span>`).join('')}</div>
      <div class="lin sep"><span><b>${acima} ${acima === 1 ? 'dia' : 'dias'} acima, ${ds.length - acima} abaixo</b><small>A linha é o seu mínimo. Abaixo dela, você pagou para trabalhar.</small></span>${vs.length ? `<span class="chip ${vs[vs.length - 1] >= m.min ? 'ok">acima' : 'neg">abaixo'}</span>` : ''}</div>`
    : '<p class="peq">Feche o primeiro dia com os km rodados e ele aparece aqui, contra a linha do seu mínimo.</p>';
  const ultimos = `<section class="cartao" aria-label="Seus últimos dias, por km"><h2>${ds.length > 1 ? 'Seus últimos ' + ds.length + ' dias, por km' : 'Seus dias, por km'}</h2>${barras}</section>`, r = {faixa: `<p class="rot">Meu mínimo</p><p class="num">${fmtKm(m.min)}</p><p class="sub">por km rodado${kh ? ' · ' + cheio(m.min * kh) + ' por hora' : ''}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="De onde vem cada centavo"><h2>De onde vem cada centavo</h2><div class="barra">${m.fat.map(x => `<i style="width:${(x[1] / m.min * 100).toFixed(1)}%;background:${x[2]}"></i>`).join('')}</div>
      <div class="leg">${m.fat.map(x => `<span><i style="background:${x[2]}"></i>${esc(x[0])}<b>${dec(x[1])}</b></span>`).join('')}</div>
      ${c.manut || c.seguro || (d.man && d.man !== c.parcela) ? '' : '<p class="peq nota">Falta a manutenção e o seguro. Sem eles, o mínimo fica baixo demais.</p>'}<button class="sec larga" data-a="rodNumeros">Acertar os meus números</button></section>
      ${ultimos}</div>
      <div class="acoes">${j ? '<button class="pri" data-a="tab" data-i="1">Ver o meu dia</button>' : '<button class="pri" data-a="rodComecar">Começar o dia</button>'}${L.tira(f)}</div>`};
  const hj = jors(f).filter(x => x.dia === hoje());
  return L.mods.caras ? L.mods.caras.u.veste(f, r, {m, kh, aberto: j, ultimos, ent: hj.reduce((s, x) => s + entrou(x), 0), km: hj.reduce((s, x) => s + (x.km || 0), 0), falta: !(c.manut || c.seguro || (d.man && d.man !== c.parcela)), dec, fmtKm, milhar}) : r;
}

/* ---------- motorista: meu dia ---------- */
function diaTela(f) {
  const j = aberto(f), m = meuMinimo(f), d = dinDe(f);
  if (!j) { const hj = jors(f).filter(x => x.dia === hoje()), km = hj.reduce((s, x) => s + (x.km || 0), 0), ent = hj.reduce((s, x) => s + entrou(x), 0), t = hj.reduce((s, x) => s + total(x), 0);
    return {faixa: `<p class="rot">Meu dia</p><p class="num${hj.length && km && ent ? '' : ' txt'}">${hj.length && km && ent ? fmtKm(ent / km) : hj.length ? fmt(ent) : 'Parado'}</p><p class="sub">${hj.length ? (km && ent ? 'por km hoje · ' : 'hoje · ') + dur(t) + ' de dia' : 'Toque em Começar o dia. As horas contam sozinhas.'}</p>${svg(f.menu[1][1], 'motivo')}`,
      corpo: `<div class="lado"><section class="cartao" aria-label="Meu dia">${hj.length ? `<h2>Hoje</h2><div class="kpis"><div class="kpi"><b>${milhar(km)} km</b><small>rodados</small></div><div class="kpi"><b>${dur(t)}</b><small>de dia</small></div><div class="kpi"><b>${cheio(ent)}</b><small>entrou</small></div></div>`
        : '<p>Com o dia aberto, você anota o que entrou em cada aplicativo e os km. No fim, o Fechar o dia já vem preenchido.</p>'}</section>${L.mods.volta ? L.mods.volta.u.cartaoBairros(f) : ''}${cartaoQuando(f)}</div>
      <div class="acoes"><button class="pri" data-a="rodComecar">${hj.length ? 'Abrir o dia de novo' : 'Começar o dia'}</button>${L.tira(f)}</div>`}; }
  const ent = entrou(j), km = j.km || 0, pk = km && ent ? ent / km : 0, alvo = m ? m.mes / (d.dias || 22) : 0;
  return {faixa: `<p class="rot">Dia aberto desde ${j.dia === hoje() ? 'as ' : diaCurto(j.dia) + ', '}${hm(j.ini)}</p><p class="num">${pk ? fmtKm(pk) : fmt(ent)}</p><p class="sub">${pk ? 'por km hoje' + (m ? pk >= m.min ? ' · acima do seu mínimo' : ' · abaixo do seu mínimo de ' + fmtKm(m.min) : '') : ent ? 'entrou até agora · falta dizer os km' : 'Anote o que entrar. As horas contam sozinhas.'}</p>${svg(f.menu[1][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Meu dia até agora"><div class="kpis"><div class="kpi"><b>${milhar(km)} km</b><small>rodados</small></div><div class="kpi"><b id="rod-tempo">${dur(total(j))}</b><small>de dia aberto</small></div><div class="kpi"><b>${cheio(ent)}</b><small>entrou</small></div></div>
      ${alvo ? `<p class="sub2">Conta do mês: ${cheio(alvo)} por dia</p><div class="prog" role="img" aria-label="${Math.min(100, Math.round(ent / alvo * 100))}% do dia"><i style="width:${Math.min(100, ent / alvo * 100).toFixed(1)}%"></i></div>` : ''}
      <label class="campo r"><span>Km rodados hoje<small>do hodômetro parcial do carro</small></span><input id="rod-km" inputmode="numeric" autocomplete="off" enterkeyhint="done" value="${km ? km : ''}" placeholder="0"></label>
      ${m && km ? `<div class="lin sep"><span><b>Combustível de hoje</b><small>${milhar(km)} km × ${fmtKm(m.comb)}</small></span><span class="v">${cheio(km * m.comb)}</span></div>` : ''}</section>
      ${cartaoApps(f, j, 'Entrou hoje')}${L.mods.volta ? L.mods.volta.u.cartaoDia(f, j) : ''}</div>
      <div class="acoes"><button class="pri" data-a="rodFechar">Fechar o meu dia</button>${L.tira(f)}</div>`};
}

/* ---------- entregador: o turno ---------- */
function turnoComeco(f) {
  const s = st(); if (!s.form || s.tela !== 'comeco') { const c = fer(f) || {}; s.tela = 'comeco'; s.form = {apps: Array.isArray(c.apps) ? c.apps.slice() : [], meta: txtDin(c.meta || 0)}; s.comeco = !fer(f); ui.ocupado = true; }
  return {compacta: !s.comeco, faixa: `${s.comeco ? '' : '<button class="volta" data-a="rodVoltar">‹ Turno</button>'}<p class="rot">Seu turno</p><p class="num txt">${s.comeco ? 'Dois minutos' : 'Seus aplicativos'}</p><p class="sub">${s.comeco ? 'Duas respostas e o turno fica com a sua cara.' : 'Os dois primeiros viram os botões do turno.'}</p>${s.comeco ? svg(f.menu[0][1], 'motivo') : ''}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Seus aplicativos"><h2>Com quais aplicativos você roda?</h2><div class="seg n2" role="group" aria-label="Aplicativos">${APPS[f.id].map(n => `<button data-a="rodAppEscolhe" data-n="${esc(n)}"${s.form.apps.includes(n) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(n)}</button>`).join('')}</div>
      <p class="peq nota">Toque na ordem em que mais usa.</p>
      <label class="campo g">Quanto quer fazer por dia<small>O total que entra, antes dos gastos. Se não sabe, deixe em branco.</small><input id="rod-meta" data-f="meta" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${esc(s.form.meta)}" placeholder="200"></label></section></div>
      <div class="acoes"><button class="pri" data-a="rodTurnoCfg">${s.comeco ? 'Guardar e ver o turno' : 'Guardar'}</button>${s.comeco ? L.tira(f) : ''}</div>`};
}
const barraTurno = j => { const t = total(j) || 1, par = parado(j), rod = t - par;
  return `<div class="barra alta"><i id="rod-barra" style="width:${(rod / t * 100).toFixed(1)}%;background:var(--forte)"></i><i style="flex:1;background:var(--pausa)"></i></div><div class="leg"><span><i style="background:var(--forte)"></i>Rodando<b id="rod-rod">${dur(rod)}</b></span><span><i style="background:var(--pausa)"></i>Parado<b id="rod-par">${dur(par)}</b></span></div>`; };
const metaTurno = (f, ent) => { const c = fer(f); return c && c.meta ? `<p class="sub2">Meta do dia: ${fmt(c.meta)}</p><div class="prog" role="img" aria-label="${Math.min(100, Math.round(ent / c.meta * 100))}% da meta"><i style="width:${Math.min(100, ent / c.meta * 100).toFixed(1)}%"></i></div>` : ''; };
const lojas = (f, curto) => f.id === 'entregador' && L.mods.lojas ? L.mods.lojas.u.cartao(f, curto) : '';   // quem entrega direto para lojas (lojas.js)
function turnoTela(f) {
  const c = fer(f), j = aberto(f), u = UM[f.id];
  if (!c && !j) return turnoComeco(f);
  const veste = (r, d) => L.mods.caras ? L.mods.caras.u.veste(f, r, Object.assign({porApp: porApp(f), u, dur, hm, lojas: lojas(f, !!j)}, d)) : r;
  if (!j) { const ult = jors(f).filter(x => x.fim).slice(0, 5), u0 = ult[0];
    const hj = jors(f).filter(x => x.fim && x.dia === hoje()), t = hj.reduce((s, x) => s + total(x), 0), par = hj.reduce((s, x) => s + parado(x), 0);
    const r = {faixa: `<p class="rot">Turno</p><p class="num txt">Fechado</p><p class="sub">${u0 ? 'Último: ' + diaCurto(u0.dia) + ' · ' + dur(total(u0)) + ' · ' + cheioC(porHora(entrou(u0), total(u0) - folga(u0))) + ' por hora' : 'Toque em Começar o turno. O relógio conta sozinho.'}</p>${svg(f.menu[0][1], 'motivo')}`,
      corpo: `<div class="lado"><section class="cartao" aria-label="Seus últimos turnos"><h2>Seus últimos turnos</h2>${ult.map(x => `<button class="lin dia" data-a="rodVerTurno" data-id="${esc(x.id)}"><span><b>${diaCurto(x.dia)} · ${dur(total(x))}</b><small>${vezes(x)} ${vezes(x) === 1 ? u[0] : u[1]} · ${cheioC(porHora(entrou(x), total(x) - folga(x)))} por hora</small></span><span class="v">${fmt(entrou(x))} ›</span></button>`).join('') || '<p class="peq">Com o turno aberto, um botão marca quando você para e quando volta. No fim, sai quanto rendeu cada hora, rodando e parado.</p>'}
        <button class="sec larga" data-a="rodTurnoApps">Meus aplicativos e a meta do dia</button></section>${lojas(f)}</div>
      <div class="acoes"><button class="pri" data-a="rodComecar">Começar o turno</button>${L.tira(f)}</div>`};
    return veste(r, {fechado: true, hj: hj.length, t, par, u0, u0Txt: u0 ? diaCurto(u0.dia) + ' · ' + dur(total(u0)) : ''}); }
  const p = pausaAberta(j), ent = entrou(j), n = vezes(j), t = total(j), rod = t - parado(j), ph = porHora(ent, t - folga(j));
  const tira = `<button class="hoje" data-a="rodFechar"><span>${fmt(ent)} em ${n} ${n === 1 ? u[0] : u[1]}</span><b>Fechar o turno ›</b></button>`;
  const d = {p, j, ent, n, t, rod, par: t - rod, tira, apps: cartaoApps(f, j, 'Entrou neste turno')};
  if (p) return veste({faixa: `<p class="rot">Parado desde as ${hm(p[0])}</p><p class="num" id="rod-ha">${dur(Date.now() - p[0])}</p><p class="sub">o turno continua contando</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Por que parou"><h2>Por que parou?</h2><div class="seg n2" role="group" aria-label="Motivo">${MOTIVOS.map(x => `<button data-a="rodMotivo" data-m="${x[0]}"${p[2] === x[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${x[1]}</button>`).join('')}</div>
      <p class="peq nota">Almoço e abastecer não entram na conta do ganho por hora.</p></section>
      <section class="cartao" aria-label="Rodando e parado"><h2>Rodando e parado neste turno</h2>${barraTurno(j)}${porHora(ent, rod) ? `<div class="lin sep"><span><b>Cada hora parado custa ${cheioC(porHora(ent, rod))}</b><small>é o que você faz por hora rodando hoje</small></span></div>` : ''}</section>
      ${cartaoApps(f, j, 'Entrou neste turno')}${lojas(f, true)}</div><div class="acoes"><button class="pri" data-a="rodVoltei">Voltei a rodar</button>${tira}</div>`}, Object.assign(d, {custo: porHora(ent, rod) ? cheioC(porHora(ent, rod)) : ''}));
  const desde = ((j.pausas || []).slice(-1)[0] || [0, j.ini])[1];
  return veste({faixa: `<p class="rot">Turno aberto</p><p class="num" id="rod-tempo">${dur(t)}</p><p class="sub">desde ${j.dia === hoje() ? 'as ' : diaCurto(j.dia) + ', '}${hm(j.ini)}</p>${svg(f.menu[0][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Rodando e parado"><div class="estadao"><b><i class="bola"></i>Rodando agora</b><span class="chip" id="rod-ha">há ${dur(Date.now() - desde)}</span></div>${barraTurno(j)}
      <div class="kpis"><div class="kpi"><b id="rod-turno-h">${cheioC(ph)}</b><small>por hora de turno</small></div><div class="kpi"><b id="rod-rod-h">${cheioC(porHora(ent, rod))}</b><small>por hora rodando</small></div><div class="kpi"><b>${n}</b><small>${n === 1 ? u[0] : u[1]}</small></div></div>${metaTurno(f, ent)}</section>
      ${cartaoApps(f, j, 'Entrou neste turno')}${lojas(f, true)}</div><div class="acoes"><button class="pri" data-a="rodParei">Parei um pouco</button>${tira}</div>`}, Object.assign(d, {ha: dur(Date.now() - desde), turnoH: cheioC(ph), rodH: cheioC(porHora(ent, rod)), meta: metaTurno(f, ent)}));
}
function turnoResumo(f) {
  const s = st(), j = itens.pega(s.jid), u = UM[f.id]; if (!j) { s.tela = ''; return turnoTela(f); }
  const ent = entrou(j), t = total(j), par = parado(j), fechado = !!itens.pega(U.idDia(f, j.dia));
  return {compacta: true, faixa: `<button class="volta" data-a="rodVoltar">‹ Turno</button><p class="rot">Turno de ${j.dia === hoje() ? 'hoje' : diaCurto(j.dia)}</p><p class="num">${fmt(ent)}</p><p class="sub">em ${dur(t)} · ${cheioC(porHora(ent, t - folga(j)))} por hora${folga(j) ? ', fora almoço e abastecer' : ''}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Por aplicativo"><h2>Por aplicativo</h2>${(j.apps || []).map(a => `<div class="lin"><span><b>${esc(a[0])}</b><small>${a[1]} ${a[1] === 1 ? u[0] : u[1]}${a[1] > 1 ? ' · ' + cheioC(a[2] / a[1]) + ' cada' : ''}</small></span><span class="v">${fmt(a[2])}</span></div>`).join('') || '<p class="peq">Nada anotado neste turno.</p>'}</section>
      <section class="cartao" aria-label="Rodando e parado"><h2>Rodando e parado</h2><div class="kpis"><div class="kpi"><b>${dur(t - par)}</b><small>rodando</small></div><div class="kpi"><b>${dur(par)}</b><small>parado</small></div><div class="kpi"><b>${t ? Math.round(par / t * 100) : 0}%</b><small>do turno parado</small></div></div>
        <div class="lin sep"><span><b>Por hora rodando</b><small>sem contar o tempo parado</small></span><span class="v">${cheioC(porHora(ent, t - par))}</span></div></section>
      <section class="cartao" aria-label="Fechar o dia"><p class="peq">${fechado ? 'O dia já está fechado. Se entrou mais neste turno, o Fechar o dia oferece somar.' : 'O Fechar o dia já vem com as ' + u[1] + ' e o que entrou. Você só completa o que gastou.'}</p>
        ${s.apagar ? `<p class="estado">Apagar este turno? Não dá para desfazer.</p><button class="sec larga perigo" data-a="rodApagarSim">Apagar</button><button class="link" data-a="rodApagarNao">Não apagar</button>` : `<div class="links"><button class="link" data-a="rodReabrir">Reabrir este turno</button><button class="link perigo" data-a="rodApagar">Apagar este turno</button></div>`}</section></div>
      <div class="acoes"><button class="pri" data-a="rodDia" data-dia="${j.dia}">${fechado ? 'Ver o dia fechado' : 'Fechar o dia'}</button></div>`};
}

/* ---------- ações ---------- */
const volta = msg => { const s = st(); s.tela = ''; s.form = null; s.app = null; s.apagar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
function fechar(f, j, fim) {
  const ps = (j.pausas || []).map(p => p[1] ? p : [p[0], Math.max(p[0], fim), p[2]]); poe(j, {fim, pausas: ps});
  if (f.id === 'entregador') { ui.rod = {tela: 'resumo', jid: j.id, form: null, app: null, apagar: false}; ui.ocupado = false; L.render(); topo(); L.aviso('Turno fechado: ' + dur(fim - j.ini)); }
  else { ui.rod = null; U.abrir(f, j.dia); }
}
Object.assign(A, {
  rodNumeros: () => { const s = st(); s.tela = 'numeros'; s.form = formNumeros(L.ficha()); s.comeco = false; ui.ocupado = true; L.render(); topo(); },
  rodKmMedia: el => { st().form.km = String(+el.dataset.km || ''); redesenha(); },
  rodNumSalvar: () => {
    const f = L.ficha(), s = st(), o = lerNumeros(s.form), d = dinDe(f);
    if (!o.ok) return L.aviso(o.litro === null || o.kml === null || o.km === null || [o.manut, o.parcela, o.seguro, o.imp, o.meta].includes(null) ? 'Confira os números: use só algarismos e vírgula.' : 'Diga o preço do litro, os km por litro e os km do mês.');
    itens.poe('fer-' + f.id, 'fer', {id: 'fer-' + f.id, prof: f.id, litro: o.litro, kml: o.kml, manut: o.manut, parcela: o.parcela, seguro: o.seguro, km: o.km});
    L.S.din[f.id] = {imp: o.imp, man: o.manut + o.parcela + o.seguro, dias: d.dias || 22, meta: o.meta}; L.save();
    volta('Seu mínimo: ' + fmtKm(meuMinimo(f).min).replace('R$ ', 'R$\u00A0') + ' por km');
  },
  rodVoltar: () => volta(),
  rodComecar: () => { const f = L.ficha(), novo = !aberto(f), j = comecar(f); ui.rod = null; if (f.id === 'motorista') ui.tab = 1; L.render(); topo(); if (novo) L.aviso((f.id === 'motorista' ? 'Dia aberto às ' : 'Turno aberto às ') + hm(j.ini)); },
  rodApp: el => { const f = L.ficha(), j = aberto(f); if (!j) return; const s = st(), nome = el.dataset.n || '', a = (j.apps || []).find(x => x[0] === nome), total = el.dataset.m === 'total' && a;
    s.tela = 'app'; s.jid = j.id; s.app = {nome, modo: total ? 'total' : 'soma'}; s.form = {nome: '', valor: total ? txtDin(a[2]) : '', n: total ? String(a[1]) : ''}; ui.ocupado = true; L.render(); topo(); const e = L.$(nome ? '#rod-valor' : '#rod-nome'); if (e) e.focus(); },
  rodAppSalvar: () => {
    const s = st(), j = itens.pega(s.jid), a = s.app; if (!j || !a) return volta();
    const nome = a.nome || so(s.form.nome, 24), v = lerDin(s.form.valor), nt = String(s.form.n || '').trim(), n = nt === '' ? (a.modo === 'soma' && v ? 1 : 0) : /^\d{1,3}$/.test(nt) ? +nt : null;
    if (!nome) { const e = L.$('#rod-nome'); if (e) e.focus(); return L.aviso('Diga qual é o aplicativo.'); }
    if (v === null || n === null) return L.aviso('Confira os números: use só algarismos e vírgula.');
    if (a.modo === 'soma' && !v) { const e = L.$('#rod-valor'); if (e) e.focus(); return L.aviso('Diga quanto entrou.'); }
    lancar(j, nome, n, v, a.modo === 'soma'); volta(a.modo === 'soma' ? nome + ': mais ' + fmt(v).replace('R$ ', 'R$\u00A0') : 'Guardado');
  },
  rodParei: () => { const j = aberto(L.ficha()); if (!j || pausaAberta(j)) return; poe(j, {pausas: (j.pausas || []).concat([[Date.now(), 0, 'e']]).slice(-60)}); L.render(); topo(); },
  rodVoltei: () => { const j = aberto(L.ficha()), p = j && pausaAberta(j); if (!p) return; poe(j, {pausas: j.pausas.map(x => x === p ? [x[0], Date.now(), x[2]] : x)}); L.render(); topo(); },
  rodMotivo: el => { const j = aberto(L.ficha()), p = j && pausaAberta(j); if (!p || !MOTIVOS.some(x => x[0] === el.dataset.m)) return; poe(j, {pausas: j.pausas.map(x => x === p ? [x[0], 0, el.dataset.m] : x)}); redesenha(); },
  rodFechar: () => { const f = L.ficha(), j = aberto(f); if (!j) return;
    if (esquecido(j)) { const s = st(); s.tela = 'hora'; s.jid = j.id; s.form = {hora: ''}; ui.ocupado = true; L.render(); topo(); return; }
    fechar(f, j, Date.now()); },
  rodHoraSalvar: () => { const f = L.ficha(), s = st(), j = itens.pega(s.jid), h = s.form.hora; if (!j) return volta(); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(h || '')) return L.aviso('Diga a hora em que parou.');
    const d = new Date(j.ini); d.setHours(+h.slice(0, 2), +h.slice(3), 0, 0); if (d.getTime() <= j.ini) d.setDate(d.getDate() + 1);   // parou depois da meia-noite
    ui.ocupado = false; fechar(f, j, Math.min(d.getTime(), Date.now())); },
  rodDia: el => { if (ehData(el.dataset.dia)) { ui.rod = null; U.abrir(L.ficha(), el.dataset.dia); } },
  rodVerTurno: el => { const j = itens.pega(el.dataset.id); if (!j) return; ui.rod = {tela: 'resumo', jid: j.id, form: null, app: null, apagar: false}; L.render(); topo(); },
  rodReabrir: () => { const f = L.ficha(), s = st(), j = itens.pega(s.jid); if (!j) return volta(); if (aberto(f)) return L.aviso('Já tem um turno aberto. Feche esse primeiro.'); poe(j, {fim: 0}); volta('Turno reaberto'); },
  rodApagar: () => { st().apagar = true; redesenha(); }, rodApagarNao: () => { st().apagar = false; redesenha(); },
  rodApagarSim: () => { const s = st(); if (s.jid) itens.tira(s.jid); volta('Turno apagado'); },
  rodTurnoApps: () => { const s = st(); s.tela = 'comeco'; s.form = null; L.render(); topo(); },
  rodAppEscolhe: el => { const a = st().form.apps, n = el.dataset.n, k = a.indexOf(n); if (k >= 0) a.splice(k, 1); else if (APPS.entregador.includes(n)) a.push(n); redesenha(); },
  rodTurnoCfg: () => { const f = L.ficha(), s = st(), meta = lerDin(s.form.meta); if (meta === null) return L.aviso('Confira a meta: só números e vírgula.');
    itens.poe('fer-' + f.id, 'fer', {id: 'fer-' + f.id, prof: f.id, apps: s.form.apps.slice(0, 5), meta}); volta(s.form.apps.length ? 'Guardado' : 'Guardado. Sem escolher, os botões ficam iFood e 99Food.'); }
});
// km do dia: guarda quando a pessoa sai do campo; o mínimo aparece enquanto ela digita os números
document.addEventListener('change', ev => { if (ev.target.id !== 'rod-km') return; const j = aberto(L.ficha()), n = lerNum(ev.target.value, 2000); if (!j) return; if (n === null) return L.aviso('Km: só números.'); poe(j, {km: Math.round(n)}); redesenha(); });
document.addEventListener('input', ev => { const s = ui.rod, v = L.$('#rod-vivo'); if (!s || s.tela !== 'numeros' || !v || !ev.target.dataset || !ev.target.dataset.f) return; const m = minimoDoForm(s.form), sub = L.$('#rod-vsub');
  v.textContent = m ? fmtKm(m.min).replace('R$ ', 'R$\u00A0') : s.comeco ? 'Dois minutos' : 'Falta um número'; v.classList.toggle('txt', !m); if (sub && m) sub.textContent = 'por km · muda enquanto você digita'; });

// o que o Fechar o dia já recebe pronto: o que entrou, os km (motorista) ou as entregas (entregador) e o combustível estimado
function doDia(f, dia) {
  if (!APPS[f.id]) return null; const js = jors(f).filter(j => j.dia === dia); if (!js.length) return null;
  const ent = js.reduce((s, j) => s + entrou(j), 0), km = js.reduce((s, j) => s + (j.km || 0), 0), n = js.reduce((s, j) => s + vezes(j), 0), m = meuMinimo(f), gas = m && km ? Math.round(km * m.comb / 100) * 100 : 0;
  return f.id === 'motorista' ? {ent, qtd: km, gas, txt: milhar(km) + ' km e ' + fmt(ent) + ' do seu dia' + (gas ? ', combustível estimado em ' + fmt(gas) : '')} : {ent, qtd: n, txt: n + ' ' + (n === 1 ? 'entrega' : 'entregas') + ' (' + fmt(ent) + ') do turno'};
}
/* ---------- quando rende mais ("Vale ligar o app agora?") e quanto cada aplicativo rende ----------
   Conta feita só com os dias e turnos que a pessoa fechou: não lê os aplicativos, não usa GPS e não prevê demanda. */
const FAIXAS = [['Madrugada', 0, 6], ['Manhã', 6, 11], ['Almoço', 11, 14], ['Tarde', 14, 18], ['Noite', 18, 24]];
const faixaDe = h => FAIXAS.findIndex(x => h >= x[1] && h < x[2]);
const SEMP = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
// espalha o que entrou em cada dia ou turno pelas horas em que a pessoa esteve na rua (almoço e abastecer ficam de fora)
function quando(f) {
  const lim = Date.now() - 60 * 864e5, js = jors(f).filter(j => j.fim && j.ini >= lim && entrou(j) > 0 && j.fim - j.ini >= 1800000 && j.fim - j.ini < 20 * 3600000), cel = {}; let H = 0, E = 0;
  js.forEach(j => { const fol = pausas(j).filter(p => p[2] === 'a' || p[2] === 'b'), ps = [];
    for (let t = j.ini; t < j.fim; t += 900000) { const meio = Math.min(t + 450000, j.fim - 1); if (!fol.some(p => meio >= p[0] && meio < p[1])) ps.push(meio); }
    if (!ps.length) return; const cada = entrou(j) / ps.length;
    ps.forEach(t => { const d = new Date(t), fx = faixaDe(d.getHours()), k = d.getDay() + '-' + fx, c = cel[k] || (cel[k] = {dia: d.getDay(), fx, h: 0, ent: 0}); c.h += 0.25; c.ent += cada; H += 0.25; E += cada; }); });
  const junta = k => { const m = {}; Object.values(cel).forEach(c => { const x = m[c[k]] || (m[c[k]] = {k: c[k], h: 0, ent: 0}); x.h += c.h; x.ent += c.ent; }); return Object.values(m).filter(x => x.h >= 3).map(x => Object.assign(x, {ph: x.ent / x.h})).sort((a, b) => b.ph - a.ph); };
  const ag = new Date(), fx = faixaDe(ag.getHours()), c = cel[ag.getDay() + '-' + fx], dias = junta('dia'), fxs = junta('fx');
  // agora: primeiro o dia e o horário juntos; se rodou pouco assim, só o horário; depois, só o dia
  const agora = c && c.h >= 2 ? {ph: c.ent / c.h, de: SEMP[ag.getDay()].toLowerCase() + ', ' + FAIXAS[fx][0].toLowerCase()} : fxs.find(x => x.k === fx) ? {ph: fxs.find(x => x.k === fx).ph, de: FAIXAS[fx][0].toLowerCase()} : dias.find(x => x.k === ag.getDay()) ? {ph: dias.find(x => x.k === ag.getDay()).ph, de: SEMP[ag.getDay()].toLowerCase()} : null;
  return {n: js.length, media: H ? E / H : 0, dias, fxs, agora, ag: SEMP[ag.getDay()].toLowerCase() + ', ' + FAIXAS[fx][0].toLowerCase()};
}
function cartaoQuando(f) {
  const q = quando(f), uns = f.id === 'motorista' ? 'dias' : 'turnos';
  if (q.n < 5) return `<section class="cartao" aria-label="Vale ligar o app agora?"><h2>Vale ligar o app agora?</h2><p class="peq">Feche mais ${5 - q.n} ${5 - q.n === 1 ? uns.slice(0, -1) : uns} anotando o que entrou. Aí aparece aqui em que dia e horário você ganha mais por hora.</p></section>`;
  const a = q.agora, dif = a ? Math.round((a.ph / q.media - 1) * 100) : 0, lin = (nome, x) => `<div class="lin"><span><b>${nome}</b><small>${Math.round(x.h)} horas na rua</small></span><span class="v">${cheioC(x.ph)}/h</span></div>`;
  const r = !a ? ['Ainda não sei', 'al', 'Você rodou pouco neste horário (' + q.ag + ') para comparar.'] : dif >= 8 ? ['Vale', 'ok', 'Neste horário (' + a.de + ') você costuma fazer ' + cheioC(a.ph) + ' por hora: ' + dif + '% acima da sua média.'] : dif <= -8 ? ['Costuma render menos', 'neg', 'Neste horário (' + a.de + ') você costuma fazer ' + cheioC(a.ph) + ' por hora: ' + -dif + '% abaixo da sua média.'] : ['Na média', 'al', 'Neste horário (' + a.de + ') você costuma fazer ' + cheioC(a.ph) + ' por hora, perto da sua média.'];
  return `<section class="cartao" aria-label="Vale ligar o app agora?"><h2>Vale ligar o app agora? <span class="chip ${r[1]}">${r[0]}</span></h2><p>${esc(r[2])}</p>
    <p class="sub2">Sua média: ${cheioC(q.media)} por hora</p>
    ${q.fxs.length ? `<p class="sub2">Horários que mais rendem</p>${q.fxs.slice(0, 3).map(x => lin(FAIXAS[x.k][0] + ' (' + FAIXAS[x.k][1] + 'h às ' + FAIXAS[x.k][2] + 'h)', x)).join('')}` : ''}
    ${q.dias.length ? `<p class="sub2">Dias que mais rendem</p>${q.dias.slice(0, 3).map(x => lin(SEMP[x.k], x)).join('')}` : ''}
    <p class="peq nota">Feito com os seus ${q.n} ${uns} fechados dos últimos 60 dias. Não lê os aplicativos nem adivinha a demanda: mostra o que já aconteceu com você.</p></section>`;
}
function porApp(f) {
  const lim = Date.now() - 30 * 864e5, m = {};
  jors(f).filter(j => j.fim && j.ini >= lim && vezes(j) > 0).forEach(j => { const h = Math.max(0, total(j) - folga(j)) / 3600000, nv = vezes(j);
    (j.apps || []).forEach(a => { if (!(a[1] > 0)) return; const x = m[a[0]] || (m[a[0]] = {nome: a[0], n: 0, ent: 0, h: 0}); x.n += a[1]; x.ent += a[2] || 0; x.h += h * a[1] / nv; }); });
  return Object.values(m).map(x => Object.assign(x, {ph: x.h > 0.05 ? x.ent / x.h : 0, pe: x.ent / x.n})).sort((a, b) => b.ph - a.ph);
}
function appsTela(f) {
  const l = porApp(f), u = UM[f.id], fim = `<div class="acoes"><button class="pri" data-a="tab" data-i="0">Ir para o ${esc(f.menu[0][0].toLowerCase())}</button>${L.tira(f)}</div>`;
  if (!l.length) return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Sem turnos ainda</p><p class="sub">Feche um turno anotando o que entrou em cada aplicativo. A comparação aparece aqui.</p>${svg(f.menu[ui.tab][1], 'motivo')}`, corpo: `<div class="lado">${lojas(f)}${cartaoQuando(f)}</div>${fim}`};
  const max = Math.max(...l.map(x => x.ph)) || 1;
  return {faixa: `<p class="rot">Rende mais por hora</p><p class="num txt">${esc(l[0].nome)}</p><p class="sub">${cheioC(l[0].ph)} por hora · últimos 30 dias</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Por aplicativo"><h2>Por aplicativo, nos últimos 30 dias</h2>${l.map(x => `<div class="rende"><div class="lin"><span><b>${esc(x.nome)}</b><small>${x.n} ${x.n === 1 ? u[0] : u[1]} · ${cheioC(x.pe)} por ${u[0]} · ${cheio(x.ent)} no total</small></span><span class="v">${cheioC(x.ph)}/h</span></div><div class="prog" role="img" aria-label="${Math.round(x.ph / max * 100)}% do melhor"><i style="width:${(x.ph / max * 100).toFixed(1)}%"></i></div></div>`).join('')}
      <p class="peq nota">O tempo de cada turno, contando o parado, é dividido entre os aplicativos pelo número de ${u[1]}. Almoço e abastecer ficam de fora.</p></section>${lojas(f)}${cartaoQuando(f)}</div>${fim}`};
}
const entrar = () => { ui.rod = null; };
const telas = {app: telaApp, hora: telaHora};
return [
  {nome: 'minimo', entrar, tela: f => { const s = st(); return s.tela === 'numeros' ? numeros(f, s.comeco) : minInicio(f); }, doDia, u: {minimo: meuMinimo}},
  {nome: 'jornada', u: {jors, aberto, entrou, minimo: meuMinimo, fmtKm, milhar, lerNum, numTxt}, entrar, tela: f => (telas[st().tela] || diaTela)(f)},
  {nome: 'turno', entrar, tela: f => ({app: telaApp, hora: telaHora, comeco: turnoComeco, resumo: turnoResumo}[st().tela] || turnoTela)(f)},
  {nome: 'apps', entrar, tela: appsTela}
];
});

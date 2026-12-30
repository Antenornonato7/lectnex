/* Lectnex Business · área de TESTE dentro do Lectnex PRO (/pro/business/).
   Ajuda quem trabalha por conta própria a controlar ganhos e gastos e a acompanhar as regras do CNPJ Técnico (Reforma Tributária).
   Os dados ficam só neste aparelho (localStorage). O acesso usa o mesmo login privado do PRO.
   Conteúdo educacional: não substitui contador nem a Receita Federal. */
(function () {
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const KEY = 'lectnexbusiness.v1', OKK = 'lectnexbusiness.ok';
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

/* ---------- regras (confira e atualize aqui; a data aparece na tela) ----------
   Fonte: Receita Federal, guia "CNPJ para Pessoas Físicas" (v1.2, dez/2026); LC 214/2025; Decretos 12.955/2026 e 13.075/2026;
   Ato Conjunto RFB/CGIBS nº 8/2026. Nanoempreendedor = metade do limite do MEI. Motorista e entregador: só 25% do bruto conta. */
const REGRAS = {
  conferido: '29/12/2026',
  nano: {2026: 40500, 2027: 55000, 2028: 70000},
  mei: {2026: 81000, 2027: 110000, 2028: 140000},
  appFator: 0.25, aluguelMin: 240000, aluguelMax: 260500, rural: 3600000
};
const lim = (t, ano) => REGRAS[t][Math.min(2028, Math.max(2026, ano))];
const FONTE = `Receita Federal, guia "CNPJ para Pessoas Físicas" (v1.2), conferido em ${REGRAS.conferido}.`;

/* ---------- ícones ---------- */
const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  hex: '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 2.5 27.7 9.2v13.6L16 29.5 4.3 22.8V9.2z" stroke="#2FD1BF" stroke-width="2.2" stroke-linejoin="round"/><path d="M10.5 20.5v-6M16 20.5v-9M21.5 20.5v-4" stroke="#F39200" stroke-width="2.4" stroke-linecap="round"/></svg>',
  carro: ic('<path d="M5 16v2M19 16v2M3 12l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v4H3z"/><path d="M7 13h.01M17 13h.01"/>'),
  moto: ic('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M10 10 8.5 7H6M15 10l1-3h2"/>'),
  ferr: ic('<path d="M14.5 5.5a4 4 0 0 0-5.2 5.2L3 17v4h4l6.3-6.3a4 4 0 0 0 5.2-5.2l-2.7 2.7-2.5-.5-.5-2.5z"/>'),
  pasta: ic('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/>'),
  casa: ic('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M10 20v-6h4v6"/>'),
  esq: ic('<path d="M15 5l-7 7 7 7"/>'), dir: ic('<path d="M9 5l7 7-7 7"/>'), mais: ic('<path d="M12 5v14M5 12h14"/>'), ok: ic('<path d="M5 12l5 5 9-10"/>')
};

/* ---------- perfis ---------- */
const GASTOS_VEIC = ['Combustível', 'Manutenção', 'Aluguel ou parcela do veículo', 'Seguro', 'Lavagem', 'Pedágio e estacionamento', 'Alimentação', 'Celular e internet', 'Outro'];
const PERFIS = {
  motorista: {nome: 'Motorista de aplicativo', sub: 'Uber, 99, inDrive e corridas particulares', ico: IC.carro, km: true, app: true,
    ganhos: ['Uber', '99', 'inDrive', 'Particular', 'Outro'], gastos: GASTOS_VEIC},
  entregador: {nome: 'Entregador', sub: 'iFood, Rappi, Loggi e outras entregas', ico: IC.moto, km: true, app: true,
    ganhos: ['iFood', 'Rappi', '99 Entrega', 'Loggi', 'Mercado Livre', 'Particular', 'Outro'], gastos: GASTOS_VEIC},
  servicos: {nome: 'Autônomo de serviços', sub: 'Manicure, diarista, eletricista, pedreiro, personal e outros', ico: IC.ferr,
    ganhos: ['Serviço', 'Venda de produto', 'Outro'], gastos: ['Material', 'Transporte', 'Aluguel do espaço', 'Ferramentas', 'Alimentação', 'Celular e internet', 'Outro']},
  liberal: {nome: 'Profissional liberal', sub: 'Profissão com conselho: médico, advogado, dentista, psicólogo', ico: IC.pasta,
    ganhos: ['Consulta ou atendimento', 'Honorários', 'Outro'], gastos: ['Aluguel da sala ou consultório', 'Anuidade do conselho', 'Material', 'Sistemas e assinaturas', 'Transporte', 'Outro']},
  aluguel: {nome: 'Dono de imóveis alugados', sub: 'Recebo aluguel como pessoa física', ico: IC.casa,
    ganhos: ['Aluguel recebido', 'Outro'], gastos: ['Condomínio', 'IPTU', 'Manutenção', 'Taxa da imobiliária', 'Outro']}
};

/* ---------- estado ---------- */
let S = {v: 1, prof: null, lanc: [], res: 10, ck: {}, upd: 0};
function load() { try { const o = JSON.parse(lsGet(KEY) || 'null'); if (o && o.v === 1) S = Object.assign(S, o); } catch (e) {} if (!Array.isArray(S.lanc)) S.lanc = []; if (!S.ck) S.ck = {}; }
function save() { S.upd = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Não consegui salvar neste aparelho'); } }
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const hoje = () => iso(new Date());
const ui = {tab: 'inicio', mes: hoje().slice(0, 7), q: null, dg: {resp: {}, ordem: []}, form: null};

/* ---------- formatos ---------- */
const brl = (n, dec = 2) => (n < 0 ? '−' : '') + 'R$ ' + Math.abs(n).toLocaleString('pt-BR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
const brl0 = n => brl(Math.round(n), 0);
const num = (n, dec = 1) => n.toLocaleString('pt-BR', {minimumFractionDigits: dec, maximumFractionDigits: dec});
function parseVal(s) {
  s = String(s ?? '').replace(/[R$\s]/g, '');
  if (!s) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return isFinite(n) && /^-?\d*\.?\d*$/.test(s) ? n : NaN;
}
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mesNome = ym => `${MES[+ym.slice(5, 7) - 1]} de ${ym.slice(0, 4)}`;
const mesSoma = (ym, k) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + k, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
const diaTxt = d => { const x = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); return `${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.getDay()]} · ${p2(x.getDate())}/${p2(x.getMonth() + 1)}`; };

/* ---------- contas ---------- */
function doMes(ym) {
  const r = {g: 0, d: 0, km: 0, h: 0, n: 0};
  for (const x of S.lanc) if (x.d.slice(0, 7) === ym) { r.n++; if (x.t === 'g') { r.g += x.v; r.km += x.km || 0; r.h += x.h || 0; } else r.d += x.v; }
  r.lucro = r.g - r.d;
  return r;
}
function doAno(ano) {
  const a = String(ano); let g = 0; const meses = new Set();
  for (const x of S.lanc) if (x.t === 'g' && x.d.slice(0, 4) === a) { g += x.v; meses.add(x.d.slice(5, 7)); }
  return {g, meses: meses.size};
}
// situação do CNPJ Técnico para o perfil escolhido, com os ganhos lançados no ano
function situacao(ano) {
  const P = S.prof, per = PERFIS[P.perfil], A = doAno(ano);
  const previa = ano < 2027 ? ' A obrigação começa em 1º/1/2027: em 2026 o medidor serve só de referência.' : '';
  const med = (valor, limite, rotulo, okT, atT, crT) => {
    const pc = limite ? valor / limite : 0, nivel = pc >= 1 ? 'cr' : pc >= 0.8 ? 'at' : 'ok';
    const T = {ok: okT, at: atT, cr: crT}[nivel];
    return {nivel, titulo: T[0], texto: T[1] + previa, medidor: {valor, limite, rotulo, pc}, bruto: A.g, meses: A.meses};
  };
  if (per.app) {
    const L = lim('nano', ano), teto = L / REGRAS.appFator;
    return med(A.g * REGRAS.appFator, L, 'Contam 25% do que você recebe',
      ['Dispensado do CNPJ Técnico', `Só 25% do seu ganho bruto entra na conta. Você pode receber até cerca de ${brl0(teto)} em ${ano} e continuar dispensado, sem CNPJ e sem nota dos novos tributos.`],
      ['Perto do limite da dispensa', `Você já usou mais de 80% do limite de ${brl0(L)}. Passando dele, os caminhos são virar MEI, se couber, ou o CNPJ Técnico. Vale falar com um contador antes.`],
      ['Passou do limite da dispensa', `Os 25% do seu ganho já alcançam ${brl0(L)}. Os caminhos são virar MEI, se a atividade e o faturamento permitirem, ou seguir no CPF com o CNPJ Técnico. Procure um contador.`]);
  }
  if (P.perfil === 'servicos') {
    if (P.jaMei) {
      const L = lim('mei', ano);
      return med(A.g, L, 'Limite de faturamento do MEI',
        ['Você é MEI: já tem o seu CNPJ', 'Para a atividade do MEI você não precisa do CNPJ Técnico. O medidor mostra o quanto do limite do MEI já foi usado no ano.'],
        ['Perto do limite do MEI', `Você já usou mais de 80% do limite de ${brl0(L)}. Passar dele muda o seu enquadramento: fale com um contador antes.`],
        ['Passou do limite do MEI', `O faturamento lançado passa de ${brl0(L)}. Isso muda o seu enquadramento e os impostos: procure um contador.`]);
    }
    if (P.mei === 'nao') return {nivel: 'at', titulo: 'Você precisa do CNPJ Técnico', texto: 'A dispensa do nanoempreendedor vale só para ocupações permitidas ao MEI. Fora da lista, a atividade frequente exige a inscrição, que é gratuita. Veja o passo a passo no Guia.' + previa, bruto: A.g, meses: A.meses};
    const L = lim('nano', ano), ns = P.mei === 'ns' ? ' Isto vale só se a sua ocupação estiver na lista do MEI: confira no Portal do Empreendedor.' : '';
    return med(A.g, L, 'Limite do nanoempreendedor',
      ['Dispensado do CNPJ Técnico', `Abaixo de ${brl0(L)} por ano em ocupação permitida ao MEI você é nanoempreendedor: não precisa de CNPJ nem de nota dos novos tributos.` + ns],
      ['Perto do limite da dispensa', `Você já usou mais de 80% do limite de ${brl0(L)}. Passando dele, os caminhos são virar MEI ou o CNPJ Técnico.` + ns],
      ['Passou do limite da dispensa', `O ganho lançado alcança ${brl0(L)}. Os caminhos são virar MEI, se o faturamento couber no limite de ${brl0(lim('mei', ano))}, ou seguir no CPF com o CNPJ Técnico. Procure um contador.` + ns]);
  }
  if (P.perfil === 'liberal') return {nivel: 'at', titulo: 'Você precisa do CNPJ Técnico', texto: 'Profissões com conselho não estão entre as ocupações permitidas ao MEI, então a inscrição vale com qualquer faturamento. Ela é gratuita e você continua pessoa física. Veja o passo a passo no Guia.' + previa, bruto: A.g, meses: A.meses};
  if ((P.imoveis || 0) <= 3) return {nivel: 'ok', titulo: 'Pelo critério do aluguel, você não precisa', texto: `A obrigação alcança quem aluga mais de 3 imóveis e passa do limite de receita. Com ${P.imoveis || 0} imóvel(is), você fica fora desse critério. Aluguel por temporada e venda de imóveis têm regras próprias.` + previa, bruto: A.g, meses: A.meses};
  return med(A.g, REGRAS.aluguelMin, 'Aluguel recebido no ano',
    ['Abaixo do limite de receita', `Você aluga mais de 3 imóveis, mas a obrigação só vale acima do limite de receita. O guia oficial cita ${brl0(REGRAS.aluguelMin)} em um trecho e ${brl0(REGRAS.aluguelMax)} em outro.`],
    ['Perto do limite de receita', `Você já recebeu mais de 80% de ${brl0(REGRAS.aluguelMin)}. O guia oficial cita esse valor em um trecho e ${brl0(REGRAS.aluguelMax)} em outro: confirme com um contador.`],
    ['Acima do primeiro limite citado', `O aluguel lançado passa de ${brl0(REGRAS.aluguelMin)}. O guia oficial também cita ${brl0(REGRAS.aluguelMax)}. Confirme com um contador; a inscrição é gratuita.`]);
}

/* ---------- peças de tela ---------- */
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2400); }
const band = (titulo, sub, comMes) => `<div class="band"><div class="in"><div class="top"><div class="logo">${IC.hex}<span>Lectnex <b>Business</b></span></div><span class="teste">Teste</span></div>
  <h1>${titulo}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}
  ${comMes ? `<div class="mes" style="margin-top:14px"><button class="ib" data-a="mes" data-k="-1" aria-label="Mês anterior">${IC.esq}</button><b>${esc(mesNome(ui.mes))}</b><button class="ib" data-a="mes" data-k="1" aria-label="Próximo mês"${ui.mes >= hoje().slice(0, 7) ? ' disabled' : ''}>${IC.dir}</button></div>` : ''}</div></div>`;
function medidorHTML(st) {
  const m = st.medidor; if (!m) return '';
  const w = Math.min(100, m.pc * 100), falta = m.limite - m.valor;
  return `<div class="rw"><span class="lbl">${esc(m.rotulo)}</span><span class="num sm"><b>${brl0(m.valor)}</b> de ${brl0(m.limite)}</span></div>
    <div class="bar ${st.nivel === 'ok' ? '' : st.nivel}" role="img" aria-label="${Math.round(m.pc * 100)}% do limite usado"><i style="width:${w}%"></i></div>
    <div class="rw sm"><span class="mut">${Math.round(m.pc * 100)}% usado</span><span class="${falta > 0 ? 'mut' : 'neg'}">${falta > 0 ? 'faltam ' + brl0(falta) : 'passou ' + brl0(-falta)}</span></div>`;
}
const tagHTML = st => `<span class="tag ${st.nivel === 'ok' ? '' : st.nivel}">${st.nivel === 'ok' ? 'Em dia' : st.nivel === 'at' ? 'Atenção' : 'Ação necessária'}</span>`;

/* ---------- Início ---------- */
function vInicio() {
  const P = S.prof, per = PERFIS[P.perfil], M = doMes(ui.mes), ano = +ui.mes.slice(0, 4), st = situacao(ano), atual = ui.mes === hoje().slice(0, 7);
  let meta = '';
  if (P.meta > 0) {
    const pc = Math.min(1, M.g / P.meta), falta = P.meta - M.g;
    const fim = new Date(ano, +ui.mes.slice(5, 7), 0).getDate(), rest = atual ? fim - new Date().getDate() + 1 : 0;
    meta = `<section class="card"><div class="ch"><h2>Meta do mês</h2><button class="link" data-a="meta">Mudar</button></div>
      <div class="rw"><span class="big">${brl0(M.g)}</span><span class="mut num">de ${brl0(P.meta)}</span></div>
      <div class="bar"><i style="width:${pc * 100}%"></i></div>
      <p class="sm mut">${falta <= 0 ? 'Meta batida neste mês.' : atual ? `Faltam ${brl0(falta)}. Em ${rest} dia${rest === 1 ? '' : 's'} que restam, isso dá <b class="num" style="color:var(--ink)">${brl0(falta / rest)} por dia</b>.` : `Faltaram ${brl0(falta)} neste mês.`}</p></section>`;
  } else meta = `<section class="card"><div class="ch"><h2>Meta do mês</h2></div><p class="mut sm">Defina quanto quer ganhar por mês e o app mostra quanto falta por dia.</p><button class="btn" data-a="meta" style="margin-top:10px">Definir meta</button></section>`;
  let km = '';
  if (per.km) km = `<section class="card"><div class="ch"><h2>Por km e por hora</h2><span class="lbl">no mês</span></div>
    ${M.km || M.h ? `<div class="kpis"><div class="kpi"><span class="lbl">Ganho/km</span><b>${M.km ? brl(M.g / M.km) : '—'}</b></div><div class="kpi"><span class="lbl">Custo/km</span><b>${M.km ? brl(M.d / M.km) : '—'}</b></div><div class="kpi"><span class="lbl">Lucro/hora</span><b>${M.h ? brl(M.lucro / M.h) : '—'}</b></div></div>
    <p class="sm mut" style="margin-top:8px">${num(M.km, 0)} km e ${num(M.h, 1)} h lançados.</p>` : '<p class="mut sm">Ao lançar um ganho, informe os km rodados e as horas trabalhadas. O app calcula quanto sobra por km e por hora.</p>'}</section>`;
  const reserva = `<section class="card"><div class="ch"><h2>Reserva do mês</h2><button class="link" data-a="reserva">Mudar %</button></div>
    <div class="rw"><span class="big">${brl0(Math.max(0, M.lucro) * (S.res || 0) / 100)}</span><span class="mut num">${S.res || 0}% do lucro</span></div>
    <p class="sm mut" style="margin-top:6px">Valor para separar todo mês para imposto, INSS e imprevistos. O percentual é uma escolha sua: ajuste com um contador.</p></section>`;
  const ult = S.lanc.filter(x => x.d.slice(0, 7) === ui.mes).sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id)).slice(0, 4);
  // lucro dos últimos 6 meses
  const serie = [-5, -4, -3, -2, -1, 0].map(k => { const ym = mesSoma(ui.mes, k); return {ym, v: doMes(ym).lucro}; }), mx = Math.max(1, ...serie.map(s => Math.abs(s.v)));
  const graf = serie.some(s => s.v) ? `<section class="card"><div class="ch"><h2>Lucro por mês</h2><span class="lbl">6 meses</span></div><div class="cols" role="img" aria-label="Lucro dos últimos 6 meses">${serie.map(s => `<div><i class="${s.v < 0 ? 'n' : ''}" style="height:${Math.abs(s.v) / mx * 78}%" title="${esc(mesNome(s.ym))}: ${brl0(s.v)}"></i><small>${MES[+s.ym.slice(5, 7) - 1].slice(0, 3)}</small></div>`).join('')}</div></section>` : '';
  return band(esc(per.nome), 'Quanto entrou, quanto saiu e como você está em relação às regras do CNPJ Técnico.', true) + `<div class="pad">
    <section class="card"><div class="ch"><h2>Resumo do mês</h2><span class="lbl">${M.n} lançamento${M.n === 1 ? '' : 's'}</span></div>
      <div class="kpis"><div class="kpi"><span class="lbl">Ganhos</span><b class="pos">${brl0(M.g)}</b></div><div class="kpi"><span class="lbl">Gastos</span><b class="neg">${brl0(M.d)}</b></div><div class="kpi"><span class="lbl">Lucro</span><b>${brl0(M.lucro)}</b></div></div>
      ${M.g > 0 ? `<p class="sm mut" style="margin-top:8px">De cada R$ 100 que entram, sobram <b class="num" style="color:var(--ink)">${brl0(M.lucro / M.g * 100)}</b>.</p>` : '<p class="sm mut" style="margin-top:8px">Nada lançado neste mês. Toque em Lançar para começar.</p>'}</section>
    <section class="card"><div class="ch"><h2>CNPJ Técnico em ${ano}</h2>${tagHTML(st)}</div>
      <p style="font-weight:600">${esc(st.titulo)}</p>${medidorHTML(st) ? `<div style="margin-top:10px">${medidorHTML(st)}</div>` : ''}
      <button class="link" data-a="tab" data-t="limite" style="margin-top:6px">Ver detalhes e diagnóstico</button></section>
    <div class="g2">${meta}${reserva}</div>${km ? `<div class="g2">${km}${graf}</div>` : graf}
    <section class="card"><div class="ch"><h2>Últimos lançamentos</h2><button class="link" data-a="tab" data-t="caixa">Ver todos</button></div>${ult.length ? ult.map(itemHTML).join('') : '<p class="empty">Nenhum lançamento neste mês.</p>'}</section>
  </div>${fab()}`;
}
const fab = () => `<button class="fab" data-a="novo">${IC.mais}Lançar</button>`;
const itemHTML = x => `<button class="it" data-a="editar" data-id="${esc(x.id)}"><i class="dot ${x.t === 'd' ? 'd' : ''}"></i><span class="c"><span>${esc(x.c)}</span><small>${diaTxt(x.d)}${x.km ? ' · ' + num(x.km, 0) + ' km' : ''}${x.h ? ' · ' + num(x.h, 1) + ' h' : ''}${x.n ? ' · ' + esc(x.n) : ''}</small></span><b class="${x.t === 'g' ? 'pos' : 'neg'}">${x.t === 'g' ? '+' : '−'}${brl(x.v).replace('R$ ', '')}</b></button>`;

/* ---------- Caixa (ganhos e gastos) ---------- */
function vCaixa() {
  const M = doMes(ui.mes), L = S.lanc.filter(x => x.d.slice(0, 7) === ui.mes).sort((a, b) => b.d.localeCompare(a.d) || b.id.localeCompare(a.id));
  let h = '', dia = '';
  for (const x of L) { if (x.d !== dia) { dia = x.d; h += `<p class="dia">${diaTxt(dia)}</p>`; } h += itemHTML(x); }
  const cat = {}; for (const x of L) if (x.t === 'd') cat[x.c] = (cat[x.c] || 0) + x.v;
  const cats = Object.entries(cat).sort((a, b) => b[1] - a[1]);
  return band('Caixa', 'Todos os ganhos e gastos do mês. Toque em um lançamento para corrigir ou apagar.', true) + `<div class="pad">
    <section class="card"><div class="kpis"><div class="kpi"><span class="lbl">Ganhos</span><b class="pos">${brl0(M.g)}</b></div><div class="kpi"><span class="lbl">Gastos</span><b class="neg">${brl0(M.d)}</b></div><div class="kpi"><span class="lbl">Lucro</span><b>${brl0(M.lucro)}</b></div></div></section>
    ${cats.length ? `<section class="card"><div class="ch"><h2>Para onde foi o dinheiro</h2></div>${cats.map(([c, v]) => `<div style="margin-bottom:8px"><div class="rw sm"><span>${esc(c)}</span><span class="num">${brl0(v)} · ${Math.round(v / M.d * 100)}%</span></div><div class="bar cr" style="height:8px;margin:4px 0 0"><i style="width:${v / M.d * 100}%"></i></div></div>`).join('')}</section>` : ''}
    <section class="card">${h || '<p class="empty">Nenhum lançamento em ' + esc(mesNome(ui.mes)) + '.<br>Toque em Lançar para registrar um ganho ou um gasto.</p>'}</section>
  </div>${fab()}`;
}

/* ---------- Limite e diagnóstico ---------- */
function vLimite() {
  const ano = +ui.mes.slice(0, 4), st = situacao(ano), per = PERFIS[S.prof.perfil], fator = per.app ? REGRAS.appFator : 1;
  let proj = '';
  if (st.medidor && st.meses) {
    const fim = st.bruto / st.meses * 12, cont = fim * (S.prof.perfil === 'aluguel' || S.prof.jaMei ? 1 : fator);
    proj = `<p class="note ${cont >= st.medidor.limite ? 'cr' : cont >= st.medidor.limite * .8 ? 'at' : ''}" style="margin-top:12px">No ritmo dos ${st.meses} ${st.meses === 1 ? 'mês lançado' : 'meses lançados'}, você fecha ${ano} com cerca de <b class="num">${brl0(fim)}</b> de ganho bruto${per.app ? `, dos quais contam <b class="num">${brl0(cont)}</b>` : ''}. ${cont >= st.medidor.limite ? 'Nesse ritmo você passa do limite.' : 'Nesse ritmo você fica abaixo do limite.'}</p>`;
  }
  const linhas = MES.map((m, i) => { const r = doMes(`${ano}-${p2(i + 1)}`); return r.n ? `<tr><td>${m}</td><td class="num">${brl0(r.g)}</td><td class="num">${brl0(r.g * (st.medidor && !S.prof.jaMei && S.prof.perfil !== 'aluguel' ? fator : 1))}</td></tr>` : ''; }).join('');
  return band('Limite e CNPJ Técnico', `Regras de ${ano} para ${esc(per.nome.toLowerCase())}, com os ganhos que você lançou.`) + `<div class="pad">
    <section class="card"><div class="ch"><h2>Sua situação em ${ano}</h2>${tagHTML(st)}</div>
      <p style="font-weight:600;font-size:17px">${esc(st.titulo)}</p><p class="mut" style="margin:6px 0 12px">${st.texto}</p>${medidorHTML(st)}${proj}
      <p class="sm mut" style="margin-top:12px">Fonte: ${FONTE} O medidor usa só o que foi lançado aqui.</p></section>
    ${linhas ? `<section class="card"><div class="ch"><h2>Mês a mês</h2><span class="lbl">${ano}</span></div><table><thead><tr><th>Mês</th><th>Ganho bruto</th><th>Conta no limite</th></tr></thead><tbody>${linhas}</tbody></table></section>` : ''}
    <section class="card" id="dg">${diagHTML()}</section>
  </div>`;
}

const DG = {
  perfil: {t: 'Como essa pessoa trabalha?', o: [['auto', 'Por conta própria no CPF'], ['app', 'Motorista de aplicativo ou entregador'], ['aluguel', 'Recebe aluguel de imóveis'], ['mei', 'É MEI'], ['pj', 'Atende só por empresa (LTDA, SLU, EI)'], ['clt', 'Empregado com carteira, só salário'], ['rural', 'Produtor rural pessoa física'], ['carga', 'Caminhoneiro autônomo de carga'], ['invest', 'Investe ou faz day trade com dinheiro próprio']]},
  habitual: {t: 'A atividade é frequente ou foi um serviço isolado?', o: [['sim', 'É frequente'], ['nao', 'Foi um serviço isolado']]},
  conselho: {t: 'A profissão exige registro em conselho?', h: 'Por exemplo OAB, CRM, CRO, CREA, CRC, CRP, CAU.', o: [['sim', 'Sim'], ['nao', 'Não']]},
  socio: {t: 'É sócio ou administrador de alguma empresa?', o: [['sim', 'Sim'], ['nao', 'Não']]},
  lista: {t: 'A ocupação está na lista de atividades permitidas ao MEI?', h: 'Diarista, manicure, cabeleireiro, eletricista e pedreiro estão. A lista completa fica no Portal do Empreendedor.', o: [['sim', 'Sim'], ['nao', 'Não'], ['ns', 'Não sei']]},
  receita: {t: 'Quanto recebe por ano com essa atividade?', h: 'Valor bruto, antes de qualquer despesa.', v: 'Receita bruta no ano (R$)'},
  appBruto: {t: 'Quanto recebe por ano com corridas ou entregas?', h: 'Valor bruto, antes de combustível e outras despesas.', v: 'Valor bruto no ano (R$)'},
  imoveis: {t: 'Quantos imóveis diferentes aluga?', v: 'Número de imóveis', int: true},
  aluguelAno: {t: 'Quanto recebeu de aluguel no ano passado, somando todos?', v: 'Aluguel no ano (R$)'},
  ruralFaixa: {t: 'Qual é a situação?', o: [['abaixo', 'Até R$ 3,6 milhões por ano, sem opção pelo regime regular'], ['acima', 'Acima de R$ 3,6 milhões por ano, ou optou pelo regime regular']]},
  cargaOpcao: {t: 'Optou pelo regime regular do IBS e da CBS?', o: [['nao', 'Não optou (ou não sabe)'], ['sim', 'Sim, optou']]}
};
const R = (nivel, titulo, porque, fazer, aviso) => ({fim: true, nivel, titulo, porque, fazer, aviso});
const REG = 'Antes, vale comparar com um contador se compensa seguir no CPF com o CNPJ Técnico, virar MEI (quando a atividade permite) ou abrir empresa.';
const CAD = 'O passo a passo do cadastro, que é gratuito, está na aba Guia.';
// regras de 2027: recebe as respostas e devolve a próxima pergunta ou o resultado
function dgProximo(a) {
  const N = REGRAS.nano[2027], MEI = REGRAS.mei[2027];
  if (!a.perfil) return 'perfil';
  switch (a.perfil) {
    case 'clt': return R('ok', 'Não precisa do CNPJ Técnico', 'Quem recebe só salário como empregado não é contribuinte do IBS e da CBS por esse trabalho.', 'Nada a fazer. Se também presta serviço por conta própria com frequência, refaça escolhendo "Por conta própria no CPF".');
    case 'mei': return R('ok', 'Não precisa do CNPJ Técnico', 'O MEI já tem o seu próprio CNPJ para a atividade do MEI.', 'Nada a fazer para a atividade do MEI. Se exerce outra atividade pelo CPF, refaça o diagnóstico para ela.');
    case 'pj': return R('ok', 'Não precisa do CNPJ Técnico', 'Quem atende só por meio de uma empresa já usa o CNPJ dela.', 'Nada a fazer. Se também atende direto no CPF com frequência, essa parte pode exigir o cadastro, e sócio de empresa não pode ser nanoempreendedor.');
    case 'invest': return R('ok', 'Pelas regras publicadas, não precisa', 'O cadastro é para quem vende bens ou presta serviços com frequência. Investir ou operar na bolsa com dinheiro próprio não aparece entre os casos obrigados e segue no Imposto de Renda.', 'Nada a fazer por causa dos investimentos. Vender curso, mentoria ou outro serviço pelo CPF é outro caso: refaça como "Por conta própria no CPF".', 'A Receita não publicou uma resposta específica para investidores. Esta é a leitura da regra geral.');
    case 'rural': if (!a.ruralFaixa) return 'ruralFaixa';
      return a.ruralFaixa === 'abaixo' ? R('ok', 'Dispensado por enquanto', `O produtor rural pessoa física com receita de até ${brl0(REGRAS.rural)} por ano, que não optou pelo regime regular, está dispensado da inscrição até 31/12/2028.`, 'Nada a fazer agora. Acompanhe as regras antes de 2029.')
        : R('at', 'Precisa se inscrever', `O produtor rural acima de ${brl0(REGRAS.rural)} por ano, ou que optou pelo regime regular, é contribuinte do IBS e da CBS.`, 'A inscrição é feita em cadastro próprio do produtor rural, no Portal de Serviços da Receita Federal. É gratuita.');
    case 'carga': if (!a.cargaOpcao) return 'cargaOpcao';
      return a.cargaOpcao === 'nao' ? R('ok', 'Dispensado por enquanto', 'O transportador autônomo de carga que não optou pelo regime regular está dispensado da inscrição até 31/12/2028.', 'Nada a fazer agora. Acompanhe as regras antes de 2029.')
        : R('at', 'Precisa se inscrever', 'Quem optou pelo regime regular passa a ser contribuinte do IBS e da CBS.', 'A Receita prevê liberar essa categoria no sistema durante o primeiro trimestre de 2027. Confirme no portal antes de pedir.');
    case 'app': { if (a.appBruto == null) return 'appBruto';
      const c = a.appBruto * REGRAS.appFator;
      return c < N ? R('ok', 'Não precisa do CNPJ Técnico', `Para motorista e entregador, só 25% do valor bruto entra na conta. De ${brl0(a.appBruto)}, contam ${brl0(c)}, abaixo do limite de ${brl0(N)} do nanoempreendedor em 2027.`, `Nada a fazer. Dá para receber até cerca de ${brl0(N / REGRAS.appFator)} brutos no ano e continuar dispensado.`)
        : R('at', 'Passa do limite da dispensa', `De ${brl0(a.appBruto)}, contam ${brl0(c)} (25%), o que alcança o limite de ${brl0(N)} do nanoempreendedor em 2027.`, 'Os caminhos são virar MEI, se a atividade e o faturamento permitirem, ou seguir no CPF com o CNPJ Técnico. ' + REG); }
    case 'aluguel': { if (a.imoveis == null) return 'imoveis';
      if (a.imoveis <= 3) return R('ok', 'Pelo critério do aluguel, não precisa', `A obrigação alcança quem aluga mais de 3 imóveis e passa do limite de receita. Com ${a.imoveis} imóvel(is), fica fora desse critério.`, 'Nada a fazer por causa do aluguel.', 'Aluguel por temporada e venda de imóveis têm regras próprias.');
      if (a.aluguelAno == null) return 'aluguelAno';
      if (a.aluguelAno <= REGRAS.aluguelMin) return R('ok', 'Pelo critério do aluguel, não precisa', `Aluga mais de 3 imóveis, mas recebeu ${brl0(a.aluguelAno)} no ano, abaixo do limite de receita.`, 'Nada a fazer agora. Se o aluguel subir, refaça a conta.', 'Aluguel por temporada e venda de imóveis têm regras próprias.');
      if (a.aluguelAno <= REGRAS.aluguelMax) return R('dep', 'Está na faixa que o guia não deixa clara', `Recebeu ${brl0(a.aluguelAno)} com ${a.imoveis} imóveis. O guia oficial cita dois limites: ${brl0(REGRAS.aluguelMin)} em um trecho e ${brl0(REGRAS.aluguelMax)} em outro.`, 'Confirme com um contador ou na Receita Federal antes de decidir. Na dúvida, a inscrição é gratuita.');
      return R('at', 'Precisa se inscrever', `Aluga mais de 3 imóveis e recebeu ${brl0(a.aluguelAno)} no ano, acima dos dois limites citados no guia oficial.`, CAD + ' ' + REG); }
    case 'auto': { if (!a.habitual) return 'habitual';
      if (a.habitual === 'nao') return R('ok', 'Não precisa do CNPJ Técnico', 'Serviço isolado, sem repetição, não obriga à inscrição. A regra é para atividade frequente.', 'Nada a fazer. Se a atividade virar rotina, refaça o diagnóstico.');
      if (!a.conselho) return 'conselho';
      if (a.conselho === 'sim') return R('at', 'Precisa se inscrever', 'Profissões com conselho, como advocacia, medicina e odontologia, não estão entre as ocupações permitidas ao MEI. Por isso não entram na dispensa do nanoempreendedor: a inscrição vale com qualquer faturamento.', CAD + ' No pedido há uma autodeclaração de regularidade no conselho. ' + REG);
      if (!a.socio) return 'socio';
      if (a.socio === 'sim') return R('at', 'Precisa se inscrever', 'Sócio ou administrador de empresa não pode ser nanoempreendedor. Como a atividade no CPF é frequente, ela exige a inscrição.', CAD + ' ' + REG);
      if (!a.lista) return 'lista';
      if (a.lista === 'nao') return R('at', 'Precisa se inscrever', 'A dispensa do nanoempreendedor vale só para ocupações permitidas ao MEI. Fora da lista, a atividade frequente exige a inscrição.', CAD + ' ' + REG);
      if (a.receita == null) return 'receita';
      if (a.receita < N) return a.lista === 'sim'
        ? R('ok', 'Não precisa do CNPJ Técnico', `Com ${brl0(a.receita)} por ano em ocupação permitida ao MEI, é nanoempreendedor em 2027: o limite é de ${brl0(N)}.`, `Nada a fazer. Não precisa de CNPJ nem de nota fiscal dos novos tributos. Se o faturamento passar de ${brl0(N)}, refaça o diagnóstico.`)
        : R('dep', 'Depende de a ocupação poder ser MEI', `Com ${brl0(a.receita)} por ano fica abaixo do limite de ${brl0(N)} do nanoempreendedor, mas a dispensa só vale para ocupações permitidas ao MEI.`, 'Procure a ocupação na lista do Portal do Empreendedor. Se estiver lá, está dispensado. Se não estiver, precisa do CNPJ Técnico.');
      if (a.receita <= MEI) return R('at', 'Passa do limite da dispensa', `Com ${brl0(a.receita)} por ano passa do limite de ${brl0(N)} do nanoempreendedor em 2027.`, (a.lista === 'sim' ? `Há dois caminhos: virar MEI, já que a ocupação permite e o faturamento cabe no limite de ${brl0(MEI)}, ou seguir no CPF com o CNPJ Técnico. ` : 'Se a ocupação puder ser MEI, esse é um caminho. Se não puder, é o CNPJ Técnico. ') + REG);
      return R('at', 'Precisa se inscrever ou abrir empresa', `Com ${brl0(a.receita)} por ano passa do limite do nanoempreendedor e também do limite de ${brl0(MEI)} do MEI em 2027.`, 'Os caminhos são seguir no CPF com o CNPJ Técnico ou abrir uma empresa. ' + CAD + ' ' + REG); }
  }
  return 'perfil';
}
function diagHTML() {
  const d = ui.dg, p = dgProximo(d.resp);
  const pe = `<div class="ch"><h2>Diagnóstico para outra pessoa</h2><span class="lbl">regras de 2027</span></div>`;
  const nav = `<div class="row" style="margin-top:12px">${d.ordem.length ? '<button class="link" data-a="dgVoltar">Voltar uma pergunta</button>' : ''}${p.fim ? '<button class="link" data-a="dgZerar">Começar de novo</button>' : ''}</div>`;
  if (p.fim) return pe + `<div class="note ${p.nivel === 'ok' ? '' : 'at'}"><p style="font:700 17px Sora,sans-serif">${esc(p.titulo)}</p>
    <p style="margin-top:8px"><b>Por quê:</b> ${esc(p.porque)}</p><p style="margin-top:6px"><b>O que fazer:</b> ${esc(p.fazer)}</p>${p.aviso ? `<p class="mut" style="margin-top:6px">${esc(p.aviso)}</p>` : ''}
    <p class="sm mut" style="margin-top:8px">Fonte: ${FONTE} Orientação educacional: cada caso pode ter detalhes que mudam a resposta.</p></div>` + nav;
  const q = DG[p];
  let h = pe + (d.ordem.length ? '' : '<p class="mut sm" style="margin-bottom:10px">Responda pelo caso de um amigo, cliente ou parente e veja se ele precisa do cadastro.</p>')
    + `<p class="lbl">Pergunta ${d.ordem.length + 1}</p><p style="font-weight:600;margin-top:4px">${esc(q.t)}</p>${q.h ? `<p class="sm mut" style="margin-top:2px">${esc(q.h)}</p>` : ''}`;
  if (q.o) h += `<div class="ops c2" style="margin-top:10px">${q.o.map(([v, t]) => `<button class="op" data-a="dgResp" data-k="${p}" data-v="${v}"><span>${esc(t)}</span></button>`).join('')}</div>`;
  else h += `<form data-f="dgValor" data-k="${p}" class="row" style="margin-top:10px;align-items:flex-end"><label class="f" style="flex:1;max-width:260px">${esc(q.v)}<input name="v" inputmode="${q.int ? 'numeric' : 'decimal'}" autocomplete="off" required></label><button class="btn t">Continuar</button></form>`;
  return h + nav;
}

/* ---------- Guia ---------- */
const CHECK = {
  app: ['Lance seus ganhos toda semana para acompanhar o limite da dispensa', 'Guarde os relatórios de ganhos que os aplicativos enviam', 'Anote os km rodados e as horas para saber quanto sobra de verdade', 'Separe uma reserva todo mês para imposto, INSS e imprevistos', 'Se chegar perto do limite, converse com um contador sobre virar MEI'],
  servicos: ['Confira se a sua ocupação está na lista do MEI, no Portal do Empreendedor', 'Lance ganhos e gastos toda semana para acompanhar o limite', 'Guarde comprovantes do que recebeu e do que gastou', 'Separe uma reserva todo mês para imposto, INSS e imprevistos', 'Se chegar perto do limite, converse com um contador sobre os caminhos'],
  liberal: ['Confira se a sua conta gov.br é de nível prata ou ouro', 'Faça a inscrição no aplicativo "CNPJ Pessoa Física com Atividade Econômica"', 'Preencha a autodeclaração de regularidade no conselho', 'Pergunte ao contador como emitir a nota fiscal de serviço com os novos tributos', 'Compare com o contador: seguir no CPF com o CNPJ Técnico ou abrir empresa'],
  aluguel: ['Conte quantos imóveis diferentes você aluga', 'Some o aluguel recebido no ano', 'Confirme o limite de receita com um contador: o guia oficial cita dois valores', 'Se passar de 3 imóveis e do limite, faça a inscrição gratuita', 'Aluguel por temporada tem regra própria: confirme o seu caso']
};
function vGuia() {
  const P = S.prof, per = PERFIS[P.perfil], grp = per.app ? 'app' : P.perfil, itens = CHECK[grp];
  const feitos = itens.filter((_, i) => S.ck[grp + i]).length;
  return band('Guia', `O que fazer agora e como funciona o CNPJ Técnico, para ${esc(per.nome.toLowerCase())}.`) + `<div class="pad">
    <section class="card"><div class="ch"><h2>Seus próximos passos</h2><span class="lbl">${feitos} de ${itens.length}</span></div>
      <ul class="ck">${itens.map((t, i) => `<li class="${S.ck[grp + i] ? 'ok' : ''}"><button data-a="check" data-k="${grp + i}" aria-pressed="${!!S.ck[grp + i]}"><i>${S.ck[grp + i] ? IC.ok : ''}</i><span>${esc(t)}</span></button></li>`).join('')}</ul></section>
    <section class="card"><div class="ch"><h2>O que é o CNPJ Técnico</h2></div>
      <p>É uma inscrição no CNPJ ligada ao seu CPF, exigida a partir de <b>1º de janeiro de 2027</b> de quem vende ou presta serviço com frequência e passa a recolher os novos tributos sobre o consumo (IBS e CBS). O nome oficial é CNPJ de Pessoa Física com Atividade Econômica.</p>
      <ul class="st" style="margin-top:10px"><li>Você <b>continua pessoa física</b>: não vira empresa nem MEI e não perde o CPF.</li><li>A inscrição é <b>gratuita</b>. Desconfie de quem cobrar para "liberar" o cadastro.</li><li>Muita gente está <b>dispensada</b>: o nanoempreendedor, o MEI e quem atende só por empresa.</li></ul></section>
    <section class="card"><div class="ch"><h2>Como fazer o cadastro</h2></div>
      <ol class="st"><li>Tenha uma conta <b>gov.br de nível prata ou ouro</b>.</li><li>No <b>Portal de Serviços da Receita Federal</b>, abra o aplicativo <b>"CNPJ Pessoa Física com Atividade Econômica"</b>.</li><li>Confira os dados que o sistema traz e informe a atividade e o endereço onde trabalha.</li><li>Se a profissão tem conselho, preencha a <b>autodeclaração de regularidade</b>.</li><li>Envie o pedido e acompanhe pelo próprio portal.</li></ol></section>
    <section class="card"><div class="ch"><h2>Limites que valem</h2></div>
      <table><thead><tr><th>Ano</th><th>Nanoempreendedor</th><th>Motorista e entregador</th><th>MEI</th></tr></thead><tbody>${[2026, 2027, 2028].map(a => `<tr><td>${a}</td><td class="num">${brl0(REGRAS.nano[a])}</td><td class="num">${brl0(REGRAS.nano[a] / REGRAS.appFator)}</td><td class="num">${brl0(REGRAS.mei[a])}</td></tr>`).join('')}</tbody></table>
      <p class="sm mut" style="margin-top:8px">Receita bruta por ano. O limite do nanoempreendedor é a metade do limite do MEI. Para motorista e entregador só 25% do bruto conta, por isso o valor recebido pode ser quatro vezes maior.</p></section>
    <section class="card"><div class="ch"><h2>O que ainda não está claro</h2></div>
      <details><summary>Limite de receita do aluguel</summary><p>O guia oficial cita dois valores em trechos diferentes: mais de 3 imóveis e ${brl0(REGRAS.aluguelMin)}; 4 ou mais imóveis e ${brl0(REGRAS.aluguelMax)}.</p></details>
      <details><summary>Prazo final e multa</summary><p>O guia diz que a implantação será em etapas, mas não traz data limite de inscrição nem penalidade.</p></details>
      <details><summary>Investidor e day trader</summary><p>Não aparecem entre os obrigados, mas a Receita não publicou uma resposta específica para eles.</p></details></section>
    <p class="sm mut">Conteúdo educacional, conferido em ${REGRAS.conferido} no guia "CNPJ para Pessoas Físicas" da Receita Federal e nas normas da Reforma Tributária (LC 214/2025, Decretos 12.955/2026 e 13.075/2026, Ato Conjunto RFB/CGIBS nº 8/2026). Não substitui a orientação de um contador nem a consulta à Receita Federal. A Lectnex não presta serviço contábil.</p>
  </div>`;
}

/* ---------- Ajustes ---------- */
function vAjustes() {
  const P = S.prof, per = PERFIS[P.perfil];
  const det = P.perfil === 'servicos' ? (P.jaMei ? 'Já é MEI' : 'Ocupação na lista do MEI: ' + ({sim: 'sim', nao: 'não', ns: 'não sei'}[P.mei] || 'não sei')) : P.perfil === 'aluguel' ? `${P.imoveis || 0} imóvel(is) alugado(s)` : per.sub;
  return band('Ajustes', 'Perfil, metas e os seus dados.') + `<div class="pad">
    <section class="card"><div class="ch"><h2>Perfil</h2><button class="link" data-a="refazer">Refazer perguntas</button></div><p style="font-weight:600">${esc(per.nome)}</p><p class="mut sm">${esc(det)}</p></section>
    <section class="card"><div class="ch"><h2>Metas</h2></div>
      <div class="rw" style="padding:6px 0"><span>Meta de ganho por mês</span><button class="link" data-a="meta">${P.meta > 0 ? brl0(P.meta) : 'Definir'}</button></div>
      <div class="rw" style="padding:6px 0;border-top:1px solid var(--line)"><span>Reserva sobre o lucro</span><button class="link" data-a="reserva">${S.res || 0}%</button></div></section>
    <section class="card"><div class="ch"><h2>Seus dados</h2><span class="lbl">${S.lanc.length} lançamento${S.lanc.length === 1 ? '' : 's'}</span></div>
      <p class="mut sm">Tudo fica guardado só neste aparelho. Faça um backup de vez em quando: se limpar o navegador ou trocar de celular, os lançamentos se perdem.</p>
      <div class="row" style="margin-top:12px"><button class="btn" data-a="csv">Exportar planilha (CSV)</button><button class="btn" data-a="backup">Baixar backup</button><label class="btn" style="display:grid;place-items:center;cursor:pointer">Restaurar backup<input type="file" id="arq" accept="application/json,.json" hidden></label></div>
      <button class="link danger" data-a="apagar" style="margin-top:12px">Apagar todos os dados deste aparelho</button></section>
    <section class="card"><p class="sm mut">Lectnex Business está em teste dentro do Lectnex PRO. Regras conferidas em ${REGRAS.conferido}.</p><a class="btn" href="../" style="display:inline-grid;place-items:center;text-decoration:none;margin-top:10px">Voltar ao Lectnex PRO</a></section>
  </div>`;
}

/* ---------- entrada: perguntas de perfil ---------- */
function vQuiz() {
  const q = ui.q, cab = `<div class="top"><div class="logo">${IC.hex}<span>Lectnex <b>Business</b></span></div><span class="teste">Teste</span></div>`;
  const voltar = q.passo > 0 ? '<button class="btn dk" data-a="qVoltar">Voltar</button>' : '';
  let h;
  if (q.tela === 'perfil') h = `<p class="pass">PERGUNTA 1</p><h1>Como você trabalha?</h1><p class="meta">A resposta ajusta o app ao seu caso: categorias, limites e próximos passos.</p>
    <div class="ops">${Object.entries(PERFIS).map(([k, p]) => `<button class="op" data-a="qPerfil" data-v="${k}">${p.ico}<span><b>${esc(p.nome)}</b><small>${esc(p.sub)}</small></span></button>`).join('')}</div>`;
  else if (q.tela === 'jaMei') h = `<p class="pass">PERGUNTA 2</p><h1>Você já é MEI?</h1><p class="meta">Quem é MEI já tem CNPJ para essa atividade e não precisa do CNPJ Técnico.</p>
    <div class="ops"><button class="op" data-a="qJaMei" data-v="sim"><span><b>Sim, sou MEI</b></span></button><button class="op" data-a="qJaMei" data-v="nao"><span><b>Não, trabalho no CPF</b></span></button></div>`;
  else if (q.tela === 'mei') h = `<p class="pass">PERGUNTA 3</p><h1>Sua ocupação pode ser MEI?</h1><p class="meta">A dispensa do CNPJ Técnico vale só para ocupações da lista do MEI. Diarista, manicure, cabeleireiro, eletricista e pedreiro estão nela.</p>
    <div class="ops"><button class="op" data-a="qMei" data-v="sim"><span><b>Sim, está na lista</b></span></button><button class="op" data-a="qMei" data-v="nao"><span><b>Não está na lista</b></span></button><button class="op" data-a="qMei" data-v="ns"><span><b>Não sei</b><small>Depois você confere no Portal do Empreendedor</small></span></button></div>`;
  else if (q.tela === 'imoveis') h = `<p class="pass">PERGUNTA 2</p><h1>Quantos imóveis você aluga?</h1><p class="meta">A obrigação só alcança quem aluga mais de 3 imóveis e passa do limite de receita.</p>
    <form data-f="qImoveis" class="ops"><label class="f">Número de imóveis alugados<input name="v" inputmode="numeric" autocomplete="off" required></label><button class="pri">Continuar</button></form>`;
  else h = `<p class="pass">ÚLTIMA PERGUNTA</p><h1>Quanto você quer ganhar por mês?</h1><p class="meta">O app mostra quanto falta para a meta e quanto isso dá por dia. Você pode mudar depois.</p>
    <form data-f="qMeta" class="ops"><label class="f">Meta de ganho por mês (R$)<input name="v" inputmode="decimal" autocomplete="off" placeholder="Ex.: 6.000"></label><button class="pri">Entrar no Lectnex Business</button></form>`;
  return `<div class="quiz"><div class="in">${cab}${h}${voltar ? `<div class="row">${voltar}</div>` : ''}</div></div>`;
}
function qIr(tela) { ui.q.hist.push(ui.q.tela); ui.q.tela = tela; ui.q.passo++; render(); }
function qFim() {
  const a = ui.q.ans;
  S.prof = {perfil: a.perfil, jaMei: a.jaMei === 'sim', mei: a.mei || null, imoveis: a.imoveis ?? null, meta: a.meta || 0};
  ui.q = null; ui.tab = 'inicio'; save(); render(); toast('Pronto. Lance o seu primeiro ganho.');
}

/* ---------- folhas (formulários) ---------- */
function sheet(html) { $('#shc').innerHTML = html; $('#sheet').hidden = false; const f = $('#shc').querySelector('input:not([type=hidden]),select'); if (f && matchMedia('(min-width:640px)').matches) f.focus(); }
function close() { $('#sheet').hidden = true; $('#shc').innerHTML = ''; ui.form = null; }
function formLanc() {
  const f = ui.form, per = PERFIS[S.prof.perfil], cats = f.t === 'g' ? per.ganhos : per.gastos;
  const lista = cats.includes(f.c) || !f.c ? cats : [f.c, ...cats];
  sheet(`<h2>${f.id ? 'Editar lançamento' : 'Novo lançamento'}</h2>
    <form data-f="lanc" style="display:grid;gap:12px">
      <div class="seg" role="group" aria-label="Tipo"><button type="button" class="${f.t === 'g' ? 'on g' : ''}" data-a="tipo" data-v="g">Ganho</button><button type="button" class="${f.t === 'd' ? 'on d' : ''}" data-a="tipo" data-v="d">Gasto</button></div>
      <label class="f">Valor (R$)<input name="v" inputmode="decimal" autocomplete="off" required value="${esc(f.v)}" placeholder="0,00"></label>
      <div class="g2" style="grid-template-columns:1fr 1fr"><label class="f">Data<input name="d" type="date" required max="${hoje()}" value="${esc(f.d)}"></label>
      <label class="f">${f.t === 'g' ? 'De onde veio' : 'Com o quê'}<select name="c">${lista.map(c => `<option${c === f.c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label></div>
      ${per.km && f.t === 'g' ? `<div class="g2" style="grid-template-columns:1fr 1fr"><label class="f">Km rodados<input name="km" inputmode="decimal" autocomplete="off" value="${esc(f.km)}" placeholder="opcional"></label><label class="f">Horas trabalhadas<input name="h" inputmode="decimal" autocomplete="off" value="${esc(f.h)}" placeholder="opcional"></label></div>` : ''}
      <label class="f">Anotação<input name="n" maxlength="60" autocomplete="off" value="${esc(f.n)}" placeholder="opcional"></label>
      <button class="pri">${f.id ? 'Salvar' : 'Lançar'}</button>
      <div class="row" style="justify-content:space-between"><button type="button" class="link" data-a="close">Cancelar</button>${f.id ? '<button type="button" class="link danger" data-a="excluir">Apagar lançamento</button>' : ''}</div>
    </form>`);
}
function lerForm() { const fm = $('#shc form'); if (!fm || !ui.form) return; for (const k of ['v', 'd', 'c', 'km', 'h', 'n']) if (fm.elements[k]) ui.form[k] = fm.elements[k].value; }

/* ---------- ações ---------- */
const A = {
  tab: el => { ui.tab = el.dataset.t; render(); $('#view').scrollTop = 0; },
  mes: el => { const n = mesSoma(ui.mes, +el.dataset.k); if (n <= hoje().slice(0, 7)) { ui.mes = n; render(); } },
  novo: () => { ui.form = {id: null, t: 'g', v: '', d: ui.mes === hoje().slice(0, 7) ? hoje() : ui.mes + '-01', c: '', km: '', h: '', n: ''}; formLanc(); },
  editar: el => { const x = S.lanc.find(l => l.id === el.dataset.id); if (!x) return; ui.form = {id: x.id, t: x.t, v: String(x.v).replace('.', ','), d: x.d, c: x.c, km: x.km ? String(x.km).replace('.', ',') : '', h: x.h ? String(x.h).replace('.', ',') : '', n: x.n || ''}; formLanc(); },
  tipo: el => { lerForm(); ui.form.t = el.dataset.v; ui.form.c = ''; formLanc(); },
  excluir: () => { S.lanc = S.lanc.filter(l => l.id !== ui.form.id); save(); close(); render(); toast('Lançamento apagado'); },
  close: (el, ev) => { if (el.id === 'sheet' && ev.target !== el) return; close(); },
  meta: () => sheet(`<h2>Meta de ganho por mês</h2><form data-f="meta" style="display:grid;gap:12px"><label class="f">Quanto você quer ganhar por mês (R$)<input name="v" inputmode="decimal" autocomplete="off" value="${S.prof.meta ? String(S.prof.meta).replace('.', ',') : ''}" placeholder="Deixe vazio para tirar a meta"></label><button class="pri">Salvar</button><button type="button" class="link" data-a="close">Cancelar</button></form>`),
  reserva: () => sheet(`<h2>Reserva sobre o lucro</h2><p class="mut sm">Percentual do lucro do mês para separar para imposto, INSS e imprevistos. A escolha é sua: ajuste com um contador.</p><form data-f="reserva" style="display:grid;gap:12px"><label class="f">Percentual (%)<input name="v" inputmode="numeric" autocomplete="off" required value="${S.res || 0}"></label><button class="pri">Salvar</button><button type="button" class="link" data-a="close">Cancelar</button></form>`),
  check: el => { const k = el.dataset.k; if (S.ck[k]) delete S.ck[k]; else S.ck[k] = 1; save(); render(); },
  dgResp: el => { ui.dg.resp[el.dataset.k] = el.dataset.v; ui.dg.ordem.push(el.dataset.k); render(); },
  dgVoltar: () => { const k = ui.dg.ordem.pop(); if (k) delete ui.dg.resp[k]; render(); },
  dgZerar: () => { ui.dg = {resp: {}, ordem: []}; render(); },
  qPerfil: el => { const v = el.dataset.v; ui.q.ans = {perfil: v}; qIr(v === 'servicos' ? 'jaMei' : v === 'aluguel' ? 'imoveis' : 'meta'); },
  qJaMei: el => { ui.q.ans.jaMei = el.dataset.v; if (el.dataset.v === 'sim') delete ui.q.ans.mei; qIr(el.dataset.v === 'sim' ? 'meta' : 'mei'); },
  qMei: el => { ui.q.ans.mei = el.dataset.v; qIr('meta'); },
  qVoltar: () => { ui.q.tela = ui.q.hist.pop() || 'perfil'; ui.q.passo = Math.max(0, ui.q.passo - 1); render(); },
  refazer: () => { ui.q = {tela: 'perfil', passo: 0, hist: [], ans: {}}; render(); },
  csv: () => {
    const linhas = [['data', 'tipo', 'categoria', 'valor', 'km', 'horas', 'anotacao']].concat(S.lanc.slice().sort((a, b) => a.d.localeCompare(b.d)).map(x => [x.d, x.t === 'g' ? 'ganho' : 'gasto', x.c, x.v.toFixed(2).replace('.', ','), x.km ? String(x.km).replace('.', ',') : '', x.h ? String(x.h).replace('.', ',') : '', x.n || '']));
    // texto que começa com = + - @ ganha um apóstrofo, para a planilha não ler como fórmula
    baixar('lectnex-business.csv', '\ufeff' + linhas.map(l => l.map(c => { let s = String(c); if (/^[=+\-@\t\r]/.test(s) && isNaN(parseFloat(s.replace(',', '.')))) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  },
  backup: () => baixar(`lectnex-business-backup-${hoje()}.json`, JSON.stringify(S), 'application/json'),
  apagar: () => sheet(`<h2>Apagar todos os dados?</h2><p class="mut">Os ${S.lanc.length} lançamentos, o perfil e as metas saem deste aparelho. Isso não pode ser desfeito. Se quiser guardar, baixe um backup antes.</p><button class="pri" style="background:var(--neg)" data-a="apagarSim">Apagar tudo</button><button class="link" data-a="close">Cancelar</button>`),
  apagarSim: () => { S = {v: 1, prof: null, lanc: [], res: 10, ck: {}, upd: 0}; try { localStorage.removeItem(KEY); } catch (e) {} close(); ui.q = null; ui.dg = {resp: {}, ordem: []}; render(); },
  retry: () => location.reload()
};
function baixar(nome, texto, tipo) { const u = URL.createObjectURL(new Blob([texto], {type: tipo})), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('Arquivo baixado'); }

const F = {
  lanc: fm => {
    lerForm(); const f = ui.form, v = parseVal(f.v);
    if (!(v > 0)) return toast('Informe um valor maior que zero');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.d) || f.d > hoje()) return toast('Confira a data');
    const km = parseVal(f.km), h = parseVal(f.h);
    const x = {id: f.id || uid(), t: f.t, v: Math.round(v * 100) / 100, d: f.d, c: fm.elements.c.value, n: (f.n || '').trim().slice(0, 60)};
    if (f.t === 'g' && km > 0) x.km = km; if (f.t === 'g' && h > 0) x.h = h;
    const i = S.lanc.findIndex(l => l.id === x.id); if (i >= 0) S.lanc[i] = x; else S.lanc.push(x);
    ui.mes = x.d.slice(0, 7); save(); close(); render(); toast(f.id ? 'Lançamento salvo' : (x.t === 'g' ? 'Ganho lançado' : 'Gasto lançado'));
  },
  meta: fm => { const v = parseVal(fm.elements.v.value); S.prof.meta = v > 0 ? v : 0; save(); close(); render(); },
  reserva: fm => { const v = parseVal(fm.elements.v.value); if (!(v >= 0 && v <= 100)) return toast('Use um percentual de 0 a 100'); S.res = Math.round(v); save(); close(); render(); },
  dgValor: fm => { const q = DG[fm.dataset.k], v = parseVal(fm.elements.v.value); if (!(v >= 0)) return toast('Informe um número'); ui.dg.resp[fm.dataset.k] = q.int ? Math.floor(v) : v; ui.dg.ordem.push(fm.dataset.k); render(); },
  qImoveis: fm => { const v = parseVal(fm.elements.v.value); if (!(v >= 0)) return toast('Informe um número'); ui.q.ans.imoveis = Math.floor(v); qFim(); },
  qMeta: fm => { const v = parseVal(fm.elements.v.value); ui.q.ans.meta = v > 0 ? v : 0; qFim(); }
};

function restaurar(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      const o = JSON.parse(r.result);
      if (!o || o.v !== 1 || !Array.isArray(o.lanc) || !o.prof || !PERFIS[o.prof.perfil]) throw 0;
      const lanc = o.lanc.filter(x => x && (x.t === 'g' || x.t === 'd') && typeof x.v === 'number' && x.v > 0 && /^\d{4}-\d{2}-\d{2}$/.test(x.d || '')).map(x => ({id: String(x.id || uid()), t: x.t, v: x.v, d: x.d, c: String(x.c || 'Outro').slice(0, 60), n: String(x.n || '').slice(0, 60), ...(x.km > 0 ? {km: +x.km} : {}), ...(x.h > 0 ? {h: +x.h} : {})}));
      S = {v: 1, prof: {perfil: o.prof.perfil, jaMei: !!o.prof.jaMei, mei: ['sim', 'nao', 'ns'].includes(o.prof.mei) ? o.prof.mei : null, imoveis: +o.prof.imoveis || null, meta: +o.prof.meta || 0}, lanc, res: Math.min(100, Math.max(0, +o.res || 0)), ck: o.ck && typeof o.ck === 'object' ? o.ck : {}, upd: 0};
      save(); render(); toast(`Backup restaurado: ${lanc.length} lançamentos`);
    } catch (e) { toast('Este arquivo não é um backup do Lectnex Business'); }
  };
  r.readAsText(file);
}

/* ---------- desenho ---------- */
function render() {
  const quiz = !!ui.q || !S.prof;
  if (quiz && !ui.q) ui.q = {tela: 'perfil', passo: 0, hist: [], ans: {}};
  $('#tabs').hidden = quiz;
  $('#view').innerHTML = quiz ? vQuiz() : ({inicio: vInicio, caixa: vCaixa, limite: vLimite, guia: vGuia, ajustes: vAjustes}[ui.tab] || vInicio)();
  document.querySelectorAll('#tabs button').forEach(b => { const on = b.dataset.t === ui.tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return; const fn = A[el.dataset.a]; if (fn) fn(el, ev); });
document.addEventListener('submit', ev => { const fm = ev.target.closest('form[data-f]'); if (!fm) return; ev.preventDefault(); const fn = F[fm.dataset.f]; if (fn) fn(fm); });
document.addEventListener('change', ev => { if (ev.target.id === 'arq' && ev.target.files[0]) restaurar(ev.target.files[0]); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#sheet').hidden) close(); });

/* ---------- acesso: mesmo login privado do Lectnex PRO ---------- */
function gate(kind) {
  const M = {
    login: ['Entre no Lectnex PRO', 'O Lectnex Business usa o mesmo login privado do PRO. Entre lá e volte para cá.'],
    mfa: ['Confirme o código de 6 dígitos', 'Abra o Lectnex PRO e confirme o código do autenticador. Depois volte para cá.'],
    negado: ['Acesso negado', 'Esta conta não está autorizada a usar o Lectnex Business. A tentativa foi registrada.'],
    offline: ['Sem internet', 'O Lectnex Business precisa de internet para confirmar o acesso neste aparelho.'],
    erro: ['Não consegui confirmar o acesso', 'Confira a internet e tente de novo em um minuto.']
  }[kind];
  $('#tabs').hidden = true;
  $('#view').innerHTML = `<div class="quiz"><div class="in"><div class="top"><div class="logo">${IC.hex}<span>Lectnex <b>Business</b></span></div></div><h1>${M[0]}</h1><p class="meta">${M[1]}</p>
    <a class="pri" style="display:grid;place-items:center;text-decoration:none" href="../">Abrir o Lectnex PRO</a>${kind === 'erro' || kind === 'offline' ? '<button class="btn dk" data-a="retry">Tentar de novo</button>' : ''}</div></div>`;
  return false;
}
const T = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
async function verify(sb) {
  const {data: {session}} = await T(sb.auth.getSession(), 9000);
  if (!session) return 'login';
  const aal = await T(sb.auth.mfa.getAuthenticatorAssuranceLevel(), 9000);
  if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') return 'mfa';
  const {data: ok, error} = await T(sb.rpc('lx_registrar_acesso', {p_evento: 'business', p_navegador: navigator.userAgent.slice(0, 300)}), 9000);
  if (error) return 'erro';
  return ok === true ? 'ok' : 'negado';
}
async function access() {
  const recent = Date.now() - (+(lsGet(OKK) || 0)) < 30 * 864e5 && !!lsGet('lx-pro-auth');
  const cfg = window.LX_PRO_CONFIG || {};
  let sb = null;
  try { if (cfg.supabaseUrl && window.supabase?.createClient) sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'lx-pro-auth'}}); } catch (e) {}
  const run = async () => { if (!sb) return 'erro'; try { return await verify(sb); } catch (e) { return 'erro'; } };
  const marca = () => { try { localStorage.setItem(OKK, String(Date.now())); } catch (e) {} };
  if (recent) {
    // já confirmado neste aparelho: abre na hora e confere em segundo plano
    if (navigator.onLine) run().then(r => { if (r === 'ok') marca(); else if (r !== 'erro') { try { localStorage.removeItem(OKK); } catch (e) {} close(); gate(r); } });
    return true;
  }
  if (!navigator.onLine) return gate('offline');
  $('#view').innerHTML = `<div class="quiz"><div class="in"><div class="logo">${IC.hex}<span>Lectnex <b>Business</b></span></div><p class="meta">Confirmando o acesso…</p></div></div>`;
  const r = await run();
  if (r === 'ok') { marca(); return true; }
  return gate(r);
}

(async function start() {
  load();
  if (!(await access())) return;
  render();
})();
})();

/* Lectnex Business · Valeu a pena?: no fim da obra ou da encomenda, quanto sobrou e quanto deu por hora de trabalho.
   O valor e os gastos já estão no aplicativo; a pessoa só diz o tempo. No pedreiro, um toque por dia trabalhado conta sozinho.
   Quem disser quanto quer ganhar por hora vê se valeu e que preço daria esse ganho. Na próxima vez, o número aparece na hora do preço.
   Os números são guardados como eram no dia (preço, custo): se o ingrediente subir depois, a conta antiga não muda.
   É antes do imposto e das contas fixas, e só olha o que já aconteceu.
   Registros: 'valeu' (valeu-<obra ou encomenda>) {ref, dias: [dias tocados], d: dias, hd: horas por dia, h: horas, ent, cus, out, dia, tit, its}
              'fer' (vlp-<profissão>) {alvo: centavos por hora, hd: horas por dia} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, ehData, deISO} = U, {campo, so, apagarBloco, doProf, ESTADOS, ddmm} = L.mods.receber.u;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; }, redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const PROF = {
  pedreiro: {dias: true, um: 'a obra', esta: 'esta obra', uns: 'obras', uma: 'obra', aba: 0,
    dados: (f, id) => { const o = itens.pega(id), M = L.mods.obra; if (!o || !Array.isArray(o.etapas) || !M) return null; const c = M.u.conta(f, o), pg = o.etapas.filter(M.u.paga).reduce((t, e) => t + (e.v || 0), 0); return {tit: o.titulo, ent: c.tot, cus: c.g, falta: c.tot - pg, its: null}; }},
  confeitaria: {um: 'a encomenda', esta: 'esta encomenda', uns: 'encomendas', uma: 'encomenda', aba: 0,
    dados: (f, id) => { const p = itens.pega(id), M = L.mods.encomendas; if (!p || !Array.isArray(p.itens) || !M) return null; const c = p.cob && itens.pega(p.cob); return {tit: M.u.itensTxt(f, p.itens) + ' · ' + String(p.nome || '').split(' ')[0], ent: p.total || 0, cus: M.u.custoDe(f, p.itens), falta: c && !c.pago ? c.valor : 0, its: p.itens.filter(i => i[1] > 0)}; }}
};
const tem = f => !!f && !!PROF[f.id] && !L.VER, W = f => PROF[f.id];
const st = () => ui.vlp || (ui.vlp = {tela: '', ref: '', form: null, apagar: false, de: ''});
ESTADOS.vlp = () => ui.vlp;
const cfg = f => itens.pega('vlp-' + f.id) || {}, poeCfg = (f, m) => itens.poe('vlp-' + f.id, 'fer', Object.assign({id: 'vlp-' + f.id, prof: f.id}, cfg(f), m));
const reg = id => itens.pega('valeu-' + id), poe = (f, id, m) => itens.poe('valeu-' + id, 'valeu', Object.assign({id: 'valeu-' + id, prof: f.id, ref: id, dias: []}, reg(id), m));
const medido = r => !!r && r.h > 0 && ehData(r.dia || ''), sobra = r => r.ent - r.cus - (r.out || 0), ph = r => sobra(r) / r.h;
const todos = f => doProf('valeu', f).filter(r => medido(r) && itens.pega(r.ref));
// "3", "3,5", "3h30", "40 min" viram horas; vazio é 0; o que não der para ler é null
function lerH(t) { t = String(t || '').trim().toLowerCase().replace(',', '.'); if (!t) return 0; let m;
  if ((m = /^(\d{1,3}(?:\.\d{1,2})?)\s*(?:h|horas?)?$/.exec(t))) return +m[1]; if ((m = /^(\d{1,3})\s*h\s*(?:e\s*)?([0-5]?\d)\s*(?:m|min|minutos)?$/.exec(t))) return +m[1] + m[2] / 60; if ((m = /^(\d{1,3})\s*(?:m|min|minutos)$/.exec(t))) return m[1] / 60; return null; }
const nv = n => String(Math.round(n * 10) / 10).replace('.', ','), ht = h => { let m = Math.round(h * 60); const x = Math.floor(m / 60); m %= 60; return x ? x + 'h' + (m ? String(m).padStart(2, '0') : '') : m + ' min'; }, dt = n => nv(n) + (n === 1 ? ' dia' : ' dias');
const real = v => fmt(Math.round(v / 100) * 100), sobe = v => Math.ceil(v / 500) * 500;   // por hora, sem centavos; o preço sugerido sobe de 5 em 5 reais
const tempo = r => r.d ? dt(r.d) + ' de ' + ht(r.hd) : ht(r.h);

/* ---------- os cartões dentro das telas ---------- */
// na obra em andamento: um toque por dia; no fim: a pergunta ou o resultado
function cartao(f, id, fim) {
  if (!tem(f)) return ''; const r = reg(id), w = W(f), a = `data-id="${esc(id)}"`;
  if (medido(r)) { const s = sobra(r); return `<section class="cartao" aria-label="Valeu a pena?"><h2>Valeu a pena?</h2><button class="lin dia" data-a="vlpVer" ${a}><span><b>${s < 0 ? 'Prejuízo de ' + fmt(-s) : 'Sobrou ' + fmt(s)}</b><small>${tempo(r)} de trabalho</small></span><span class="v">${real(ph(r))}/h ›</span></button></section>`; }
  if (fim) return `<section class="cartao" aria-label="Valeu a pena?"><h2>Valeu a pena?</h2><p class="peq">Diga quanto tempo ${w.um} levou. Eu mostro quanto sobrou e quanto deu por hora.</p><button class="sec larga" data-a="vlpAbre" ${a}>Ver se valeu</button></section>`;
  if (!w.dias) return ''; const ds = r && r.dias || [], h = ds.includes(hoje());
  return `<section class="cartao" aria-label="Dias trabalhados"><h2>Dias trabalhados nesta obra</h2><div class="lin"><span><b>${dt(ds.length)}</b><small>${ds.length ? 'no fim, mostro quanto deu por dia' : 'um toque em cada dia que for'}</small></span><button class="sec" data-a="vlpHoje" ${a} aria-pressed="${h}">${h ? '✓ Hoje' : '+ Hoje'}</button></div></section>`;
}
const atalho = f => { if (!tem(f)) return ''; const n = todos(f).length; return n ? `<button class="link" data-a="vlpLista">Valeu a pena? ${n} ${n === 1 ? W(f).uma + ' medida' : W(f).uns + ' medidas'}</button>` : ''; };
// quantas horas cada receita leva, pelas encomendas de uma receita só
function horasPor(f) { const m = {}; todos(f).filter(r => r.its && r.its.length === 1).forEach(r => { const [id, q] = r.its[0], x = m[id] || (m[id] = {h: 0, q: 0, s: 0, n: 0}); x.h += r.h; x.q += q; x.s += sobra(r); x.n++; }); return m; }
// na hora de dar o preço
function lembra(f, its) {
  if (!tem(f)) return ''; const c = cfg(f), l = todos(f); if (!l.length) return '';
  if (its) { const m = horasPor(f); its = its.filter(i => i[1] > 0); if (!its.length || its.some(i => !m[i[0]])) return '';
    const h = its.reduce((t, i) => t + m[i[0]].h / m[i[0]].q * i[1], 0), cus = L.mods.encomendas.u.custoDe(f, its), alvo = c.alvo ? sobe(cus + c.alvo * h) : 0;
    return `<section class="cartao" aria-label="Das outras vezes"><h2>Das outras vezes</h2><p class="peq">${its.length === 1 && its[0][1] === 1 ? 'Levou' : 'Este pedido leva'} uns ${ht(h)}.${its.length === 1 ? ' Deu ' + real(m[its[0][0]].s / m[its[0][0]].h) + ' por hora.' : ''}</p>${alvo ? `<div class="lin"><span><b>Para dar ${real(c.alvo)} por hora</b><small>material de ${fmt(cus)} e o seu tempo</small></span><span class="v">${fmt(alvo)}</span></div><button class="sec larga" data-a="vlpUsa" data-v="${alvo}">Usar ${fmt(alvo)}</button>` : ''}</section>`; }
  return `<section class="cartao" aria-label="Das outras obras"><h2>Quanto deram as outras obras</h2>${l.sort((a, b) => a.dia < b.dia ? 1 : -1).slice(0, 3).map(r => `<div class="lin"><span><b>${esc(r.tit)}</b><small>${fmt(r.ent)} · ${tempo(r)}</small></span><span class="v">${real(ph(r))}/h</span></div>`).join('')}<p class="peq nota">Compare o tamanho e os dias antes de dizer o preço.</p></section>`;
}
// só lembra quem já usou uma vez
function paraHoje(f) {
  if (!tem(f) || !todos(f).length) return []; const h = hoje(), perto = d => ehData(d || '') && d <= h && (deISO(h) - deISO(d)) / 864e5 <= 7;
  const l = f.id === 'confeitaria' ? doProf('ped', f).filter(p => perto(p.ent)) : doProf('obra', f).filter(o => Array.isArray(o.etapas) && o.etapas.length && o.etapas.every(L.mods.obra.u.paga) && perto(o.etapas.map(e => (itens.pega(e.cob) || {}).pagoDia || '').sort().pop()));
  const x = l.find(p => !medido(reg(p.id))), d = x && W(f).dados(f, x.id); return d ? [{g: 'Conferir', t: 'Valeu a pena?', s: d.tit, rot: 'Ver', a: 'vlpAbre', id: x.id}] : [];
}

/* ---------- telas ---------- */
const volta = f => { const s = st(); return s.de === 'lista' ? '<button class="volta" data-a="vlpLista">‹ Valeu a pena?</button>' : `<button class="volta" data-a="vlpSai">‹ ${esc(f.menu[ui.tab][0])}</button>`; };
const lido = f => { const fo = st().form, w = W(f), d = w.dias ? lerH(fo.d) : 0, hd = w.dias ? lerH(fo.hd) : 0, h = w.dias ? d && hd ? d * hd : d === null || hd === null ? null : 0 : lerH(fo.h), dd = w.dados(f, st().ref), cus = w.dias ? dd.cus : lerDin(fo.cus), out = lerDin(fo.out); return {d, hd, h, cus, out, ent: dd.ent, dd}; };
const viva = (f, x) => x.h > 0 && x.cus !== null && x.out !== null ? (y => y < 0 ? `Prejuízo de ${fmt(-y)}` : `Sobra ${fmt(y)}: ${real(y / x.h)} por hora`)(x.ent - x.cus - x.out) + '.' : '';
function form(f) {
  const s = st(), fo = s.form, w = W(f), x = lido(f), v = viva(f, x);
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Valeu a pena?</p><p class="num txt">Quanto tempo levou?</p><p class="sub">${esc(x.dd.tit)} · ${fmt(x.ent)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O seu tempo"><h2>O seu tempo</h2>${w.dias ? campo('vlp', 'd', 'Dias trabalhados', fo.d, {modo: 'decimal', ex: '12', dica: 'Meio dia conta: 6,5'}) + campo('vlp', 'hd', 'Horas por dia', fo.hd, {ex: '8', fim: 1})
        : `<div class="seg n4" role="group" aria-label="Horas">${[2, 3, 4, 6].map(n => `<button data-a="vlpH" data-v="${n}"${x.h === n ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n}h</button>`).join('')}</div>` + campo('vlp', 'h', 'Ou escreva', fo.h, {txt: 1, ex: '3h30', dica: 'Conte tudo: compra, preparo, decoração e entrega.'})}</section>
      <section class="cartao" aria-label="O que gastou"><h2>O que gastou</h2>${w.dias ? `<div class="lin"><span><b>Gastos anotados na obra</b><small>ajudante, passagem e material do seu bolso</small></span><span class="v">${fmt(x.dd.cus)}</span></div>` : campo('vlp', 'cus', 'Material', fo.cus, {modo: 'decimal', ex: '0', dica: x.dd.cus ? 'Já veio das suas receitas.' : 'Ingredientes, embalagem e gás.'})}${campo('vlp', 'out', 'Outro gasto que não anotou', fo.out, {modo: 'decimal', ex: '0', fim: 1})}
        <p class="estado" id="vlp-vivo"${v ? '' : ' hidden'}>${v}</p></section></div><div class="acoes"><button class="pri" data-a="vlpSalva">Ver se valeu</button></div>`};
}
function ver(f) {
  const s = st(), w = W(f), r = reg(s.ref); if (!medido(r)) return lista(f); const so1 = sobra(r), p = ph(r), c = cfg(f), al = c.alvo || 0, precisa = al ? sobe(al * r.h + r.cus + (r.out || 0)) : 0, d = w.dados(f, s.ref), ok = al && Math.round(p / 100) >= Math.round(al / 100);
  const outras = todos(f).filter(x => x.id !== r.id), med = outras.length ? outras.reduce((t, x) => t + sobra(x), 0) / outras.reduce((t, x) => t + x.h, 0) : 0;
  const frase = so1 < 0 ? `Você pagou para trabalhar: os gastos passaram do preço em ${fmt(-so1)}.` : al ? ok ? `Valeu. Deu ${real(p)} por hora, e você quer pelo menos ${real(al)}.` : `Ficou abaixo dos ${real(al)} por hora que você quer.` : outras.length ? `As suas outras ${w.uns} deram ${real(med)} por hora, em média.` : 'Diga abaixo quanto quer ganhar por hora, e eu digo se valeu.';
  return {compacta: true, faixa: `${volta(f)}<p class="rot">${esc(r.tit)}</p><p class="num">${fmt(Math.abs(so1))}</p><p class="sub">${so1 < 0 ? 'de prejuízo' : 'sobraram'} em ${tempo(r)} de trabalho</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O resultado"><h2>O resultado</h2><div class="kpis"><div class="kpi"><b>${real(p)}</b><small>por hora</small></div>${r.d ? `<div class="kpi"><b>${real(so1 / r.d)}</b><small>por dia</small></div>` : ''}<div class="kpi"><b>${r.ent ? Math.round(so1 / r.ent * 100) : 0}%</b><small>do preço ficou com você</small></div></div><p class="estado sep2" id="vlp-frase">${frase}</p>
        ${al && !ok ? `<div class="lin"><span><b>Preço que daria ${real(al)} por hora</b><small>com o mesmo tempo e os mesmos gastos</small></span><span class="v">${fmt(precisa)}</span></div>` : ''}</section>
      <section class="cartao" aria-label="A conta"><h2>A conta</h2><div class="lin"><span><b>Preço d${w.um}</b>${d && d.falta > 0 ? `<small>ainda falta receber ${fmt(d.falta)}</small>` : ''}</span><span class="v">${fmt(r.ent)}</span></div><div class="lin"><span><b>${w.dias ? 'Gastos da obra' : 'Material'}</b></span><span class="v">− ${fmt(r.cus)}</span></div>${r.out ? `<div class="lin"><span><b>Outros gastos</b></span><span class="v">− ${fmt(r.out)}</span></div>` : ''}<div class="lin tot${so1 < 0 ? ' neg' : ''}"><span>${so1 < 0 ? 'Faltou' : 'Sobrou'}</span><span class="v">${fmt(Math.abs(so1))}</span></div>
        <p class="peq nota">Antes do imposto e das contas do mês, como aluguel e INSS.</p><button class="link" data-a="vlpAbre" data-id="${esc(s.ref)}">Corrigir o tempo ou os gastos</button></section>
      <section class="cartao" aria-label="Quanto quero ganhar"><h2>Quanto quero ganhar por hora</h2>${campo('vlp', 'alvo', 'No mínimo', s.form ? s.form.alvo : txtDin(al), {modo: 'decimal', ex: '30', fim: 1})}<button class="sec larga" data-a="vlpAlvo">Guardar</button></section>
      <section class="cartao" aria-label="Apagar">${apagarBloco(s, 'esta conta', 'vlpApagar')}</section></div>
      <div class="acoes"><button class="pri" data-a="${s.de === 'lista' ? 'vlpLista' : 'vlpSai'}">Pronto</button></div>`};
}
function lista(f) {
  const w = W(f), l = todos(f).sort((a, b) => ph(b) - ph(a)), al = cfg(f).alvo || 0, h = l.reduce((t, r) => t + r.h, 0), med = h ? l.reduce((t, r) => t + sobra(r), 0) / h : 0, m = w.dias ? {} : horasPor(f), rec = Object.keys(m).map(id => ({id, n: m[id].n, v: m[id].s / m[id].h, h: m[id].h / m[id].q, nome: L.mods.encomendas ? L.mods.encomendas.u.nomeRec(f, id) : ''})).filter(x => x.nome).sort((a, b) => b.v - a.v);
  const chip = v => al ? `<span class="chip ${v >= al ? 'ok">' : 'al">'}${real(v)}/h</span>` : `<span class="v">${real(v)}/h</span>`;
  return {compacta: true, faixa: `<button class="volta" data-a="vlpSai">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">Valeu a pena?</p><p class="num">${real(med)}</p><p class="sub">por hora, em média, em ${l.length} ${l.length === 1 ? w.uma : w.uns}</p>`,
    corpo: `<div class="lado">${rec.length > 1 ? `<section class="cartao" aria-label="Qual receita paga melhor"><h2>Qual receita paga melhor</h2>${rec.map(x => `<div class="lin"><span><b>${esc(x.nome)}</b><small>leva uns ${ht(x.h)}</small></span>${chip(x.v)}</div>`).join('')}</section>` : ''}
      <section class="cartao" aria-label="Medidas"><h2>Da que pagou melhor para a pior</h2>${l.map(r => `<button class="lin dia" data-a="vlpVer" data-de="lista" data-id="${esc(r.ref)}"><span><b>${esc(r.tit)}</b><small>sobrou ${fmt(sobra(r))} · ${tempo(r)} · ${ddmm(r.dia)}</small></span>${chip(ph(r))}</button>`).join('') || '<p class="peq">Nenhuma medida ainda.</p>'}${al ? `<p class="peq nota">Verde: pelo menos os ${real(al)} por hora que você quer.</p>` : ''}</section></div><div class="acoes"><button class="pri" data-a="vlpSai">Voltar</button></div>`};
}

/* ---------- ações ---------- */
const abre = (tela, ref, de) => { ui.vlp = {tela, ref: ref || '', form: null, apagar: false, de: de || ''}; ui.hj = null; ui.ocupado = false; if (tela === 'ver') ui.vlp.form = {alvo: txtDin(cfg(L.ficha()).alvo || 0)}; };
const sai = msg => { ui.vlp = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
Object.assign(A, {
  vlpHoje: el => { const f = L.ficha(), id = el.dataset.id, ds = (reg(id) || {}).dias || [], h = hoje(), tinha = ds.includes(h); poe(f, id, {dias: tinha ? ds.filter(x => x !== h) : ds.concat([h]).slice(-400)}); redesenha(); L.aviso(tinha ? 'Hoje saiu da conta' : 'Hoje entrou nos dias desta obra'); },
  vlpAbre: el => { const f = L.ficha(), id = el.dataset.id, w = tem(f) && W(f), d = w && w.dados(f, id), r = reg(id), m = medido(r), de = ui.vlp ? ui.vlp.de : ''; if (!d) return; abre('form', id, de); const s = st(), n = r && r.dias ? r.dias.length : 0;
    s.form = {d: m && r.d ? nv(r.d) : n ? String(n) : '', hd: ht(m && r.hd || cfg(f).hd || 8), h: m && !r.d ? ht(r.h) : '', cus: txtDin(m ? r.cus : d.cus), out: m ? txtDin(r.out || 0) : ''}; ui.ocupado = true; L.render(); topo(); },
  vlpH: el => { const fo = st().form; if (fo) { fo.h = el.dataset.v + 'h'; redesenha(); } },
  vlpSalva: () => { const f = L.ficha(), s = st(), w = W(f), d0 = s.form && w.dados(f, s.ref); if (!d0) return sai(); const x = lido(f), foco = id => { const e = L.$('#vlp-' + id); if (e) e.focus(); };
    if (w.dias && !(x.d > 0 && x.d <= 999)) { foco('d'); return L.aviso('Diga quantos dias trabalhou.'); } if (w.dias && !(x.hd > 0 && x.hd <= 24)) { foco('hd'); return L.aviso('Horas por dia: até 24.'); } if (!w.dias && !(x.h > 0)) { foco('h'); return L.aviso(x.h === null ? 'Escreva o tempo assim: 3h30.' : 'Diga quanto tempo levou.'); }
    if (x.cus === null || x.out === null) { foco(x.cus === null ? 'cus' : 'out'); return L.aviso('Confira o valor: só números e vírgula.'); }
    poe(f, s.ref, {h: x.h, d: x.d || 0, hd: x.hd || 0, ent: x.ent, cus: x.cus || 0, out: x.out || 0, tit: so(d0.tit, 80), its: d0.its, dia: (reg(s.ref) || {}).dia || hoje()}); if (w.dias) poeCfg(f, {hd: x.hd}); abre('ver', s.ref, s.de); L.render(); topo(); },
  vlpVer: el => { abre('ver', el.dataset.id, el.dataset.de); L.render(); topo(); }, vlpLista: () => { abre('lista'); L.render(); topo(); }, vlpSai: () => sai(),
  vlpAlvo: () => { const f = L.ficha(), e = L.$('#vlp-alvo'), v = lerDin(e ? e.value : ''); if (!(v > 0)) { if (e) e.focus(); return L.aviso('Diga quanto quer ganhar por hora.'); } poeCfg(f, {alvo: v}); ui.ocupado = false; st().form = {alvo: txtDin(v)}; L.render(); topo(); L.aviso('Guardado: ' + real(v).replace('R$ ', 'R$\u00A0') + ' por hora'); },
  vlpUsa: el => { const fo = ui.enc && ui.enc.form; if (!fo) return; fo.valor = txtDin(+el.dataset.v); fo.vMeu = true; if (!fo.sMeu) fo.sinal = txtDin(Math.round(+el.dataset.v / 200) * 100); redesenha(); L.aviso('Valor trocado para ' + fmt(+el.dataset.v).replace('R$ ', 'R$\u00A0')); },
  vlpApagar: () => { st().apagar = true; redesenha(); }, vlpApagarNao: () => { st().apagar = false; redesenha(); }, vlpApagarSim: () => { apaga(st().ref); sai('Conta apagada'); }
});
const apaga = id => { if (reg(id)) itens.tira('valeu-' + id); };
document.addEventListener('input', () => { const s = ui.vlp, e = L.$('#vlp-vivo'); if (!s || s.tela !== 'form' || !e) return; setTimeout(() => { if (ui.vlp !== s || !s.form) return; const t = viva(L.ficha(), lido(L.ficha())); e.hidden = !t; e.textContent = t.replace(/R\$ /g, 'R$\u00A0'); }, 0); });
return {nome: 'valeu', sobre: () => { const s = ui.vlp, f = L.ficha(); return !!(s && s.tela && tem(f) && (s.tela === 'lista' || W(f).dados(f, s.ref))); }, entrar: () => { ui.vlp = null; }, tela: f => { const s = st(); return s.tela === 'form' && s.form ? form(f) : s.tela === 'ver' ? ver(f) : lista(f); }, u: {cartao, atalho, lembra, paraHoje, apaga}};
});

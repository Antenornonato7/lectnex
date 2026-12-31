/* Lectnex Business · motorista · Volta vazia: onde ficou sem passageiro e quantos km voltou.
   Só se marca quando voltou vazio, com o carro parado. Mostra o ganho por km do dia com e sem as voltas e, quando a pessoa diz
   quanto a corrida pagou, quanto ela rendeu já contando a volta. Não lê GPS nem os aplicativos e não diz se vale a próxima corrida.
   Os km da volta já estão no hodômetro do dia: aqui eles não somam de novo.
   Fica no registro do dia ('jor'), em voltas: [{id, b: bairro, km, v: quanto a corrida pagou, ki: km da corrida}] */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, {fmt, lerDin, txtDin} = L.mods.dinheiro.u, {campo, apagarBloco, so, ESTADOS, ddmm} = L.mods.receber.u, J = L.mods.jornada.u, {fmtKm, milhar, lerNum, numTxt} = J;
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const st = () => ui.vlt || (ui.vlt = {tela: '', jid: '', id: '', form: null, apagar: false});
ESTADOS.vlt = () => ui.vlt;
const chave = n => (n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(), voltas = j => Array.isArray(j.voltas) ? j.voltas : [], vazios = j => voltas(j).reduce((s, x) => s + x.km, 0);
const kmt = n => String(Math.round(n * 10) / 10).replace('.', ',') + ' km', nv = n => n + (n === 1 ? ' volta vazia' : ' voltas vazias');
const rende = x => x.v > 0 && x.ki > 0 ? {so: x.v / x.ki, com: x.v / (x.ki + x.km)} : null;
// por bairro, nos últimos 60 dias
function bairros(f) {
  const lim = Date.now() - 60 * 864e5, m = {}; J.jors(f).filter(j => j.ini >= lim).forEach(j => voltas(j).forEach(x => { const k = chave(x.b), y = m[k] || (m[k] = {b: x.b, n: 0, km: 0, v: 0, kt: 0}); y.n++; y.km += x.km; if (x.v > 0 && x.ki > 0) { y.v += x.v; y.kt += x.ki + x.km; } }));
  return Object.values(m).sort((a, b) => b.km - a.km);
}
const comb = f => { const m = J.minimo(f); return m ? m.comb : 0; };
// no dia aberto: as voltas de hoje e o que elas fizeram com o ganho por km
function cartaoDia(f, j) {
  if (L.VER) return ''; const l = voltas(j), vz = vazios(j), km = j.km || 0, ent = J.entrou(j), c = comb(f);
  return `<section class="cartao" aria-label="Voltei vazio"><h2>${l.length ? nv(l.length) + ' hoje · ' + kmt(vz) : 'Voltou sem passageiro?'}</h2>${l.map(x => { const r = rende(x); return `<button class="lin dia" data-a="vltAbre" data-id="${esc(x.id)}"><span><b>${esc(x.b)}</b><small>${kmt(x.km)} vazio${r ? ' · a corrida rendeu ' + fmtKm(r.com) + ' por km com a volta' : ''}</small></span><span class="v">›</span></button>`; }).join('') || '<p class="peq">Só marque quando voltar vazio de um bairro. Assim você descobre onde a corrida parece boa e a volta come o ganho.</p>'}
    ${l.length ? `<div class="kpis">${km > vz && ent ? `<div class="kpi"><b>${fmtKm(ent / km)}</b><small>por km, com a volta</small></div><div class="kpi"><b>${fmtKm(ent / (km - vz))}</b><small>se não voltasse vazio</small></div>` : ''}${c ? `<div class="kpi"><b>${fmt(Math.round(vz * c / 100) * 100)}</b><small>de combustível nas voltas</small></div>` : ''}</div>${!km ? '<p class="peq nota">Diga os km rodados hoje para ver o ganho por km com a volta.</p>' : km <= vz ? '<p class="peq nota">Os km de hoje estão menores que os da volta. Confira os km rodados.</p>' : ''}` : ''}
    <button class="sec larga" data-a="vltNova">Voltei vazio</button></section>`;
}
// com o dia fechado: onde costuma voltar vazio
function cartaoBairros(f) {
  if (L.VER) return ''; const l = bairros(f); if (!l.length) return ''; const c = comb(f), m = J.minimo(f), tot = l.reduce((s, x) => s + x.km, 0);
  return `<section class="cartao" aria-label="Onde você volta vazio"><h2>Onde você volta vazio</h2>${l.slice(0, 6).map(x => { const p = x.kt ? x.v / x.kt : 0; return `<div class="lin"><span><b>${esc(x.b)}</b><small>${nv(x.n)} · ${kmt(x.km / x.n)} em média${p ? ' · rendeu ' + fmtKm(p) + ' por km com a volta' : ''}</small></span>${p && m ? `<span class="chip ${p >= m.min ? 'ok">acima' : 'neg">abaixo'}</span>` : `<span class="v">${kmt(x.km)}</span>`}</div>`; }).join('')}
    ${c ? `<p class="estado sep2">${kmt(tot)} vazios em 60 dias: uns ${fmt(Math.round(tot * c / 100) * 100)} de combustível.</p>` : ''}<p class="peq nota">É o que já aconteceu com você.${m ? ' “Acima” e “abaixo” comparam com o seu mínimo por km.' : ''} Não prevê a próxima corrida.</p></section>`;
}
function form(f) {
  const s = st(), fo = s.form, l = bairros(f), v = lerDin(fo.v), ki = lerNum(fo.ki, 999), km = lerNum(fo.km, 500), r = v && ki && km ? rende({v, ki, km}) : null;
  return {compacta: true, faixa: `<button class="volta" data-a="vltSai">‹ Meu dia</button><p class="rot">Com o carro parado</p><p class="num txt">${s.id ? 'Acertar a volta' : 'Voltei vazio'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="A volta">${l.length && !s.id ? `<p class="sub2">Voltou de onde?</p><div class="seg n2" role="group" aria-label="Bairros que você já marcou">${l.slice().sort((a, b) => b.n - a.n).slice(0, 4).map(x => `<button data-a="vltB" data-b="${esc(x.b)}"${chave(fo.b) === chave(x.b) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(x.b)}</button>`).join('')}</div>` : ''}
        ${campo('vlt', 'b', l.length && !s.id ? 'Ou escreva o bairro' : 'Em que bairro ficou sem passageiro', fo.b, {txt: 1, ex: 'Cidade Tiradentes'})}${campo('vlt', 'km', 'Quantos km voltou vazio', fo.km, {modo: 'decimal', ex: '12'})}</section>
      <section class="cartao" aria-label="A corrida que levou até lá"><h2>A corrida que levou até lá</h2><p class="peq">Se quiser. Serve para ver quanto ela rendeu de verdade, já com a volta.</p>${campo('vlt', 'v', 'Quanto pagou', fo.v, {modo: 'decimal', ex: '0'})}${campo('vlt', 'ki', 'Km da corrida', fo.ki, {modo: 'decimal', ex: '0', fim: 1})}<p class="estado" id="vlt-vivo"${r ? '' : ' hidden'}>${r ? viva(r) : ''}</p>${s.id ? apagarBloco(s, 'esta volta', 'vltApagar') : ''}</section></div>
      <div class="acoes"><button class="pri" data-a="vltSalva">Guardar a volta</button></div>`};
}
const viva = r => `Só a corrida: ${fmtKm(r.so)} por km. Com a volta: ${fmtKm(r.com)} por km.`;
const sai = msg => { ui.vlt = null; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const abre = (j, x) => { ui.vlt = {tela: 'form', jid: j.id, id: x ? x.id : '', form: x ? {b: x.b, km: numTxt(x.km), v: txtDin(x.v || 0), ki: numTxt(x.ki)} : {b: '', km: '', v: '', ki: ''}, apagar: false}; ui.ocupado = true; L.render(); topo(); };
Object.assign(A, {
  vltNova: () => { const j = J.aberto(L.ficha()); if (!j) return; if (voltas(j).length >= 30) return L.aviso('Cabem até 30 voltas por dia.'); abre(j); },
  vltAbre: el => { const j = J.aberto(L.ficha()), x = j && voltas(j).find(y => y.id === el.dataset.id); if (x) abre(j, x); },
  vltB: el => { const fo = st().form; if (fo) { fo.b = el.dataset.b; redesenha(); } }, vltSai: () => sai(),
  vltSalva: () => { const s = st(), fo = s.form, j = itens.pega(s.jid); if (!fo || !j) return sai(); const b = so(fo.b, 40), km = lerNum(fo.km, 500), v = lerDin(fo.v), ki = lerNum(fo.ki, 999), foco = id => { const e = L.$('#vlt-' + id); if (e) e.focus(); };
    if (!b) { foco('b'); return L.aviso('Diga o bairro onde ficou sem passageiro.'); } if (!(km > 0)) { foco('km'); return L.aviso('Diga quantos km voltou vazio.'); } if (v === null || ki === null) { foco(v === null ? 'v' : 'ki'); return L.aviso('Confira os números: use só algarismos e vírgula.'); }
    const x = {id: s.id || 'v' + Date.now().toString(36), b, km, v: v || 0, ki: ki || 0}, l = voltas(j); itens.poe(j.id, 'jor', Object.assign({}, j, {voltas: s.id ? l.map(y => y.id === s.id ? x : y) : l.concat([x])})); sai(b + ': ' + kmt(km) + ' vazio'); },
  vltApagar: () => { st().apagar = true; redesenha(); }, vltApagarNao: () => { st().apagar = false; redesenha(); },
  vltApagarSim: () => { const s = st(), j = itens.pega(s.jid); if (j) itens.poe(j.id, 'jor', Object.assign({}, j, {voltas: voltas(j).filter(x => x.id !== s.id)})); sai('Volta apagada'); }
});
document.addEventListener('input', () => { const s = ui.vlt, e = L.$('#vlt-vivo'); if (!s || !s.form || !e) return; setTimeout(() => { const v = lerDin(s.form.v), ki = lerNum(s.form.ki, 999), km = lerNum(s.form.km, 500), r = v && ki && km ? rende({v, ki, km}) : null; e.hidden = !r; e.textContent = r ? viva(r).replace(/R\$ /g, 'R$\u00A0') : ''; }, 0); });
return {nome: 'volta', sobre: () => !!(ui.vlt && ui.vlt.tela && ui.vlt.form), entrar: () => { ui.vlt = null; }, tela: form, u: {cartaoDia, cartaoBairros}};
});

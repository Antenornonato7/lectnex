/* Lectnex Business · barbeiro · Está na hora do corte: cada cliente tem o seu ritmo, e quem passou dele aparece em "Para hoje".
   O ritmo é o intervalo do meio (mediana) entre as últimas visitas: a fila, a agenda e os cortes anotados. Precisa de 3 visitas;
   antes disso vale a regra geral (hoje.js). Dá para combinar o ritmo na mão. Nada é mandado sozinho: a pessoa toca e o WhatsApp abre.
   Para não incomodar: 14 dias entre um aviso e outro, no máximo 2 sem o cliente voltar, e "não chamar mais" para quem pediu.
   Registro: 'fer' (rit-<profissão>) {nao: {nome: 1}, fixo: {nome: dias}, cham: {nome: [dias em que chamei]}} */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {hoje, ehData, deISO, iso} = U, {campo, zap, novoId, doProf, ESTADOS, lerTel, telTxt, ddmm} = L.mods.receber.u;
const PROF = {barbeiro: {titulo: 'Hora do corte', oque: 'o corte'}}, PAUSA = 14, MAXC = 2, FIXOS = [15, 30, 45];
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; }, redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const chave = n => (n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(), primeiro = n => (n || '').trim().split(' ')[0];
const dias = (a, b) => Math.round((deISO(b) - deISO(a)) / 864e5), mais = (d, n) => { const x = deISO(d); x.setDate(x.getDate() + n); return iso(x); }, nd = n => n + (n === 1 ? ' dia' : ' dias');
const tem = f => !!PROF[f.id], st = () => ui.rit || (ui.rit = {tela: '', k: '', form: null});
ESTADOS.rit = () => ui.rit;
const cfg = f => Object.assign({nao: {}, fixo: {}, cham: {}}, itens.pega('rit-' + f.id)), poe = (f, muda) => itens.poe('rit-' + f.id, 'fer', Object.assign({id: 'rit-' + f.id, prof: f.id}, cfg(f), muda));
const temNome = n => !!n && !/^cliente \d+$/i.test(n.trim());
const meio = l => { const o = l.slice().sort((a, b) => a - b), i = o.length >> 1; return o.length % 2 ? o[i] : Math.round((o[i - 1] + o[i]) / 2); };

/* todos os clientes com visita: última vez, ritmo e se já passou dele */
function gente(f) {
  const h = hoje(), g = {}, c = cfg(f), aqui = {}, pega = n => { const k = chave(n); return g[k] || (g[k] = {k, nome: n.trim(), d: new Set(), dois: false, tel: '', cli: null, cor: false}); };
  itens.lista('fila').filter(x => x.prof === f.id && temNome(x.nome) && ehData(x.dia || '')).forEach(x => { const p = pega(x.nome); if (x.dia === h && x.st !== 'saiu') aqui[p.k] = 1; if (x.st !== 'feito' || x.dia > h) return; if (p.d.has(x.dia)) p.dois = true; p.d.add(x.dia); });
  doProf('marc', f).filter(m => temNome(m.nome) && ehData(m.dia || '')).forEach(m => { const p = pega(m.nome); if (m.tel) p.tel = m.tel; if (!m.st && m.dia >= h) aqui[p.k] = 1; if (m.st === 'feito' && m.dia <= h) p.d.add(m.dia); });
  doProf('corte', f).filter(x => temNome(x.nome)).forEach(x => { const p = pega(x.nome); p.nome = x.nome; p.cor = true; (x.hist || []).forEach(y => { if (ehData(y.dia || '') && y.dia <= h) p.d.add(y.dia); }); });
  doProf('cli', f).forEach(x => { const p = g[chave(x.nome)]; if (p) { p.cli = x; p.nome = x.nome; if (x.tel) p.tel = x.tel; } });
  return Object.values(g).filter(p => p.d.size).map(p => {
    const v = [...p.d].sort(), vis = v.filter((d, i) => !i || dias(v[i - 1], d) >= 5).slice(-8), ult = v[v.length - 1], iv = vis.slice(1).map((d, i) => dias(vis[i], d)), auto = !p.dois && iv.length >= 2 ? meio(iv) : 0, fixo = +c.fixo[p.k] || 0, r = fixo || auto, n = dias(ult, h);
    const ch = (c.cham[p.k] || []).filter(d => ehData(d)), semVoltar = ch.filter(d => d >= ult);   // avisos desde a última visita
    return {k: p.k, nome: p.nome, tel: p.tel, cli: p.cli, cor: p.cor, dois: p.dois && !fixo, vis: v, ult, n, r, fixo, auto, falta: r ? r - n : null, ch, semVoltar, nao: !!c.nao[p.k], aqui: !!aqui[p.k]}; });
}
const ativo = p => p.r && !p.nao && !p.aqui, parado = p => p.semVoltar.length >= MAXC || p.n > p.r + 60;
const passou = p => ativo(p) && !parado(p) && p.falta <= 0 && !(p.semVoltar.length && dias(p.semVoltar[p.semVoltar.length - 1], hoje()) < PAUSA);
const naHora = f => tem(f) && !L.VER ? gente(f).filter(passou).sort((a, b) => b.falta - a.falta || (a.nome < b.nome ? -1 : 1)) : [];   // quem acabou de passar vem primeiro: é quem volta mais fácil
const msg = (f, p) => `Oi, ${primeiro(p.nome)}! Tudo bem?${L.S.assina ? ' Aqui é ' + L.S.assina + '.' : ''} Está chegando a hora d${PROF[f.id].oque}. Quer passar aqui esta semana?${p.cor ? ' Já tenho anotado como você gosta.' : ''}`;
const conta = p => `vem a cada ${nd(p.r)} · hoje faz\u00A0${p.n}`;
const ligacao = (f, p) => `<a class="sec" data-a="ritChamou" data-k="${esc(p.k)}" href="${esc(zap(p.tel, msg(f, p)))}" target="_blank" rel="noopener" aria-label="Chamar ${esc(p.nome)} no WhatsApp">Chamar</a>`;

/* o que vai para "Para hoje": os dois primeiros pelo nome e o resto em uma linha só */
function paraHoje(f) {
  const l = naHora(f), r = l.slice(0, l.length === 3 ? 3 : 2).map(p => ({g: 'Chamar', t: 'Está na hora do corte · ' + primeiro(p.nome), s: conta(p), rot: 'Chamar', href: zap(p.tel, msg(f, p)), a: 'ritChamou', id: p.k}));
  if (l.length > r.length) r.push({g: 'Chamar', t: 'Mais ' + (l.length - r.length) + ' na hora do corte', s: l.slice(r.length, r.length + 3).map(p => primeiro(p.nome)).join(', ') + (l.length - r.length > 3 ? ' e outros' : ''), rot: 'Ver', a: 'ritAbre'});
  return r;
}
const cuida = (f, nome) => { if (!tem(f)) return false; const p = gente(f).find(x => x.k === chave(nome)); return !!p && (!!p.r || p.nao || p.dois); };   // destes a regra geral não fala
const atalho = f => { if (!tem(f) || L.VER || !gente(f).length) return ''; const n = naHora(f).length; return `<button class="link" data-a="ritAbre">${PROF[f.id].titulo}${n ? ': ' + n + (n === 1 ? ' cliente' : ' clientes') : ''}</button>`; };

function lista(f) {
  const t = gente(f), h = hoje(), ag = naHora(f), perto = t.filter(p => ativo(p) && !parado(p) && p.falta > 0 && p.falta <= 7).sort((a, b) => a.falta - b.falta), esp = t.filter(p => ativo(p) && !parado(p) && p.falta <= 0 && !passou(p)), par = t.filter(p => ativo(p) && p.falta <= 0 && parado(p)), semr = t.filter(p => !p.r && !p.nao), nao = t.filter(p => p.nao);
  const cha = t.filter(p => p.ch.some(d => dias(d, h) <= 60)), volt = cha.filter(p => p.ult > p.ch.filter(d => dias(d, h) <= 60)[0]).length;
  const nome = (p, s, v) => `<button class="lin dia" data-a="ritVer" data-k="${esc(p.k)}"><span><b>${esc(p.nome)}</b><small>${esc(s)}</small></span><span class="v">${v || ''} ›</span></button>`;
  const bloco = (tit, l, fn, dica) => l.length ? `<section class="cartao" aria-label="${tit}"><h2>${tit}</h2>${dica ? `<p class="peq">${dica}</p>` : ''}${l.slice(0, 30).map(fn).join('')}</section>` : '';
  return {compacta: true, faixa: `<button class="volta" data-a="ritSai">‹ ${esc(f.menu[0][0])}</button><p class="rot">Está na hora do corte</p><p class="num${ag.length ? '' : ' txt'}">${ag.length || 'Ninguém atrasado'}</p><p class="sub">${ag.length ? (ag.length === 1 ? 'cliente passou do ritmo dele' : 'clientes passaram do ritmo deles') : perto.length ? 'o próximo é ' + esc(primeiro(perto[0].nome)) + ', em ' + nd(perto[0].falta) : 'quando alguém passar do ritmo dele, aparece aqui'}</p>`,
    corpo: `<div class="lado">${ag.length ? `<section class="cartao" aria-label="Para chamar"><h2>Para chamar</h2>${ag.map(p => `<div class="lin"><button class="toca" data-a="ritVer" data-k="${esc(p.k)}"><b>${esc(p.nome)} ›</b><small>${conta(p)}${p.semVoltar.length ? ' · já chamei 1 vez' : ''}</small></button>${ligacao(f, p)}</div>`).join('')}</section>` : ''}
      ${bloco('Chegando a hora', perto, p => nome(p, 'vem a cada ' + nd(p.r), p.falta === 1 ? 'amanhã' : 'em ' + nd(p.falta)))}
      ${bloco('Já chamei, esperando', esp, p => nome(p, 'chamei em ' + ddmm(p.semVoltar[p.semVoltar.length - 1])))}
      ${cha.length ? `<section class="cartao" aria-label="Quem voltou"><h2>Quem voltou</h2><div class="kpis"><div class="kpi"><b>${cha.length}</b><small>chamei em 60 dias</small></div><div class="kpi"><b>${volt}</b><small>${volt === 1 ? 'voltou depois' : 'voltaram depois'}</small></div></div><p class="peq nota">Podem ter voltado por conta própria também.</p></section>` : ''}
      ${bloco('Ainda conhecendo', semr, p => nome(p, p.dois ? 'parece mais de uma pessoa com esse nome' : p.vis.length + (p.vis.length === 1 ? ' visita' : ' visitas'), ''), 'Com 3 visitas eu descubro o ritmo. Se já sabe, toque no nome e diga.')}
      ${bloco('Não chamo mais', par.concat(nao), p => nome(p, p.nao ? 'você pediu para não chamar' : p.semVoltar.length >= MAXC ? 'chamei 2 vezes e não voltou' : 'sem vir há ' + nd(p.n)))}
      ${t.length ? '' : '<section class="cartao"><p>Ponha o nome de quem chega na fila. Com 3 visitas, eu já sei de quanto em quanto tempo a pessoa volta.</p></section>'}</div>
      <div class="acoes"><button class="pri" data-a="ritSai">Voltar</button></div>`};
}
function ver(f) {
  const s = st(), p = gente(f).find(x => x.k === s.k); if (!p) return lista(f); const po = primeiro(p.nome);
  return {compacta: true, faixa: `<button class="volta" data-a="ritLista">‹ ${PROF[f.id].titulo}</button><p class="rot">${esc(p.nome)}</p><p class="num txt">${p.r ? 'A cada ' + nd(p.r) : 'Sem ritmo ainda'}</p><p class="sub">última vez: ${ddmm(p.ult)}, ${p.n === 0 ? 'hoje' : p.n === 1 ? 'ontem' : 'há ' + p.n + ' dias'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="O ritmo"><h2>De quanto em quanto tempo volta</h2><div class="seg n2" role="group" aria-label="Ritmo"><button data-a="ritFixo" data-v="0"${p.fixo ? ' aria-pressed="false"' : ' class="on" aria-pressed="true"'}>${p.auto ? 'Pelas visitas: ' + p.auto : 'Descobrir sozinho'}</button>${FIXOS.map(n => `<button data-a="ritFixo" data-v="${n}"${p.fixo === n ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${n} dias</button>`).join('')}</div>
        <p class="peq nota">${p.dois ? 'Este nome apareceu duas vezes no mesmo dia: pode ser mais de uma pessoa. Ponha o sobrenome na fila para eu separar.' : 'Visitas: ' + p.vis.slice(-5).map(ddmm).join(', ') + '.'}</p></section>
      <section class="cartao" aria-label="WhatsApp"><h2>WhatsApp de ${esc(po)}</h2>${campo('rit', 'tel', 'Número com DDD', s.form.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999', fim: 1})}<button class="sec larga" data-a="ritTel">Guardar o número</button><p class="peq nota">${p.tel ? 'A conversa abre direto com ' + esc(po) + '.' : 'Sem o número, o WhatsApp abre e você escolhe a pessoa.'}</p></section>
      <section class="cartao" aria-label="A mensagem"><h2>A mensagem que vai</h2><p class="msg">${esc(msg(f, p))}</p></section>
      <section class="cartao" aria-label="Não chamar"><button class="lin ckb${p.nao ? ' f' : ''}" data-a="ritNao" aria-pressed="${p.nao ? 'true' : 'false'}"><span><b>Não chamar mais ${esc(po)}</b><small>Marque se a pessoa pediu</small></span></button></section></div>
      <div class="acoes">${p.nao ? '<button class="pri" data-a="ritLista">Voltar</button>' : `<a class="pri" data-a="ritChamou" data-k="${esc(p.k)}" href="${esc(zap(p.tel, msg(f, p)))}" target="_blank" rel="noopener">Chamar no WhatsApp</a>`}</div>`};
}
const vai = (tela, k) => { ui.rit = {tela, k: k || '', form: null}; ui.hj = null; ui.ocupado = false; if (k) { const p = gente(L.ficha()).find(x => x.k === k); ui.rit.form = {tel: p && p.tel ? telTxt(p.tel) : ''}; } L.render(); topo(); };
const troca = (f, c, k, v) => { const o = Object.assign({}, cfg(f)[c]); if (v) o[k] = v; else delete o[k]; poe(f, {[c]: o}); };
Object.assign(A, {
  ritAbre: () => vai('lista'), ritLista: () => vai('lista'), ritVer: el => vai('ver', el.dataset.k), ritSai: () => { ui.rit = null; ui.ocupado = false; L.render(); topo(); },
  // o próprio link abre o WhatsApp; aqui só anota que chamou hoje
  ritChamou: el => { const f = L.ficha(), k = el.dataset.k || el.dataset.id, p = gente(f).find(x => x.k === k); if (!p) return; const h = hoje(); if (!p.ch.includes(h)) troca(f, 'cham', k, p.ch.concat([h]).slice(-4)); setTimeout(() => { if (ui.rit && ui.rit.tela === 'ver') vai('lista'); else redesenha(); L.aviso('Anotei que você chamou ' + primeiro(p.nome)); }, 300); },
  ritFixo: el => { troca(L.ficha(), 'fixo', st().k, +el.dataset.v || 0); redesenha(); },
  ritNao: () => { const f = L.ficha(), k = st().k; troca(f, 'nao', k, cfg(f).nao[k] ? 0 : 1); redesenha(); },
  ritTel: () => { const f = L.ficha(), s = st(), p = gente(f).find(x => x.k === s.k), tel = p && lerTel(s.form.tel); if (!p) return; if (!tel) { const e = L.$('#rit-tel'); if (e) e.focus(); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    const id = p.cli ? p.cli.id : novoId('cli', f); itens.poe(id, 'cli', Object.assign({id, prof: f.id, nome: p.nome, obs: ''}, p.cli, {tel})); ui.ocupado = false; s.form.tel = telTxt(tel); redesenha(); L.aviso('Número de ' + primeiro(p.nome) + ' guardado'); }
});
return {nome: 'ritmo', sobre: () => !!(ui.rit && ui.rit.tela), entrar: () => { ui.rit = null; }, tela: f => { const s = st(); return s.tela === 'ver' && s.form ? ver(f) : lista(f); }, u: {paraHoje, cuida, atalho}};
});

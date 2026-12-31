/* Lectnex Business · Link de marcação: o cliente abre o link, escolhe um horário livre e pede pelo WhatsApp.
   Só entra em quem atende com hora marcada (cabeleireiro, manicure, esteticista, professor) ou por dia (diarista).
   O que vai para o link é uma vitrine: nome de quem atende, serviços, preço e os buracos livres da agenda. Nunca o nome
   de quem está marcado. O pedido do cliente (nome, WhatsApp, serviço, dia e hora) chega aqui e o profissional aceita ou não:
   nada entra na agenda sozinho. O sinal é um Pix copia e cola; quem confere se caiu é a pessoa.
   Registro 'fer' lk-<profissão>: {on, link, de, tel, sinal, dias, srv: [[nome, minutos, centavos]]}. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, iso, deISO, diaCurto, p2} = U, R = L.mods.receber;
const {campo, copiar, zap, telTxt, lerTel, so, novoId, doProf, ESTADOS, pixCola} = R.u;
const PAL = {
  cabeleireiro: {um: 'horário', o: 'o seu horário', ex: 'Corte'}, manicure: {um: 'horário', o: 'o seu horário', ex: 'Pé e mão'},
  esteticista: {um: 'sessão', o: 'a sua sessão', ex: 'Limpeza de pele'}, professor: {um: 'aula', o: 'a sua aula', ex: 'Aula de matemática'},
  diarista: {um: 'dia', o: 'o seu dia', ex: 'Diária completa', dia: 1}
};
const tem = f => !!(f && f.ag && PAL[f.id]);
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const mais = (dia, n) => { const d = deISO(dia); d.setDate(d.getDate() + n); return iso(d); };
const hm = m => Math.floor(m / 60) + ':' + p2(m % 60), hh = m => p2(Math.floor(m / 60)) + ':' + p2(m % 60), emMin = h => +h.slice(0, 2) * 60 + +h.slice(3);
const dur = m => m >= 480 ? 'dia todo' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : '') : m + ' min';
const st = () => ui.lk || (ui.lk = {tela: '', id: null, form: null, feito: null, indo: false, trocar: false});
ESTADOS.lk = () => ui.lk;
const cfg = f => itens.pega('lk-' + f.id) || null;
const grava = (f, muda) => itens.poe('lk-' + f.id, 'fer', Object.assign({id: 'lk-' + f.id, prof: f.id, on: false, link: '', de: '', tel: '', sinal: 0, dias: 14, srv: []}, cfg(f), muda));
const pix = () => { const p = L.S.pix; return p && p.chave && p.nome && p.cidade ? p : null; };
const endereco = c => new URL('marcar/#l=' + c.link, location.origin + location.pathname).href;   // depois do #: o código não vai para o servidor do site
const semTabela = e => /business_vitrines|business_pedidos|schema cache|does not exist|PGRST20[25]|42P01/i.test((e && (e.message || '') + ' ' + (e.code || '')) || '');
const quando = p => diaCurto(p.dia) + (p.min >= 480 ? '' : ' às ' + hm(p.ini));

/* ---------- a vitrine: só o que o cliente pode ver ---------- */
function vitrine(f, c) {
  const ag = L.mods.agenda.u, dias = {}, h = ag.hor(f), total = emMin(h.fim) - emMin(h.ini), p = pix();
  for (let i = 0; i < (c.dias || 14); i++) { const dia = mais(hoje(), i), l = ag.buracos(f, dia); if (l.length) dias[dia] = l; }
  const srv = (c.srv.length ? c.srv : [[PAL[f.id].ex, f.ag.dur, 0]]).map(s => [s[0], PAL[f.id].dia ? Math.min(s[1], total) : s[1], s[2] || 0]);
  return {v: 1, prof: f.id, de: c.de, tel: c.tel, um: PAL[f.id].um, modo: PAL[f.id].dia ? 'dia' : 'hora', srv, dias, passo: 30, antes: 120,
    sinal: p ? c.sinal || 0 : 0, pix: p && c.sinal ? pixCola(p, c.sinal) : '', regras: so((f.comb.regras || '').split('\n').slice(0, 3).join('\n'), 400)};
}
const PUB = {};   // o que já foi publicado, por profissão: só manda de novo quando muda
async function publica(f, forca) {
  const c = cfg(f), b = L.banco(); if (!c || !c.link || !b || !navigator.onLine) return false;
  const dados = vitrine(f, c), chave = JSON.stringify([dados, c.on]); if (!forca && PUB[f.id] === chave) return true;
  try { const {error} = await b.sb.from('business_vitrines').update({dados, ativo: !!c.on, atualizado_em: new Date().toISOString()}).eq('id', c.link).eq('user_id', b.uid); if (error) return false; PUB[f.id] = chave; return true; } catch (e) { return false; }
}

/* ---------- os pedidos que chegaram ---------- */
let PEDS = [], lido = 0, lendo = false;
const pedidos = f => { const c = tem(f) && cfg(f); return c && c.link ? PEDS.filter(p => p.vitrine === c.link && p.estado === 'pedido' && p.dia >= hoje()).sort((a, b) => a.dia + hh(a.ini) < b.dia + hh(b.ini) ? -1 : 1) : []; };
async function confere(avisa) {
  const f = L.ficha(), c = tem(f) && cfg(f), b = L.banco(); if (!c || !c.link || !b || !navigator.onLine || lendo) return;
  lendo = true;
  try {
    const {data, error} = await b.sb.from('business_pedidos').select('id,vitrine,dia,ini,min,servico,valor,nome,tel,estado,criado_em').eq('user_id', b.uid).eq('estado', 'pedido');
    if (!error && data) { const antes = pedidos(f).length; PEDS = data; lido = Date.now(); const n = pedidos(f).length;
      if (n !== antes && !ui.ocupado) { L.render(); if (n > antes) L.aviso(n - antes === 1 ? 'Chegou um pedido de ' + PAL[f.id].um + '.' : 'Chegaram ' + (n - antes) + ' pedidos.'); } else if (avisa) L.aviso(n ? 'Nada novo.' : 'Nenhum pedido esperando.'); }
    else if (avisa) L.aviso('Não consegui falar com a conta agora.');
  } catch (e) { if (avisa) L.aviso('Não consegui falar com a conta agora.'); }
  lendo = false; publica(f);
}
setInterval(() => { if (!document.hidden && Date.now() - lido > 55000) confere(false); }, 20000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(false); });
const bate = (f, p) => doProf('marc', f).find(m => m.dia === p.dia && m.st !== 'faltou' && emMin(m.hora) < p.ini + p.min && p.ini < emMin(m.hora) + (m.min || f.ag.dur));

/* ---------- telas ---------- */
const volta = f => `<button class="volta" data-a="lkSair">‹ ${esc(f.menu[f.ag.tab][0])}</button>`;
function painel(f) {
  const s = st(), c = cfg(f), w = PAL[f.id], l = pedidos(f), url = endereco(c), srv = c.srv.length ? c.srv : [[w.ex, f.ag.dur, 0]];
  const faixa = `${volta(f)}<p class="rot">Link para marcar ${c.on ? '· no ar' : '· pausado'}</p><p class="num${l.length ? '' : ' txt'}">${l.length || (c.on ? 'No ar' : 'Pausado')}</p><p class="sub">${l.length ? (l.length === 1 ? 'pedido esperando' : 'pedidos esperando') + ' a sua resposta' : c.on ? 'Nenhum pedido esperando' : 'Ninguém consegue pedir agora'}</p>`;
  const corpo = `<div class="lado">${l.length ? `<section class="cartao" aria-label="Pedidos"><h2>Pedidos · você aceita ou não</h2>${l.map(p => `<button class="lin dia" data-a="lkPedido" data-id="${esc(p.id)}"><span><b>${esc(p.nome)} · ${esc(quando(p))}</b><small>${esc([p.servico, dur(p.min), p.valor ? fmt(p.valor) : ''].filter(Boolean).join(' · '))}</small></span><span class="v">${bate(f, p) ? '<span class="chip neg">bate</span>' : '›'}</span></button>`).join('')}</section>` : ''}
    <section class="cartao" aria-label="Seu link"><h2>Seu link · mande pelo WhatsApp</h2><p class="msg" id="lk-url">${esc(url)}</p>
      <a class="sec larga" id="lk-zap" href="${esc(zap('', 'Oi! Para marcar ' + w.o + ' comigo, escolha aqui: ' + url))}" target="_blank" rel="noopener">Mandar no WhatsApp</a>
      <button class="sec larga" data-a="lkCopiar">Copiar o link</button><button class="link" data-a="lkSaud">Copiar o texto para a saudação do WhatsApp Business</button>
      <p class="peq nota">Quem abre vê só os horários livres. Nunca o nome de quem está marcado.</p></section>
    <section class="cartao" aria-label="O que o cliente pode marcar"><h2>O que o cliente pode marcar</h2>${srv.map(x => `<div class="lin"><span><b>${esc(x[0])}</b><small>${dur(x[1])}</small></span><span class="v">${x[2] ? fmt(x[2]) : 'a combinar'}</span></div>`).join('')}
      <div class="lin"><span><b>Sinal para reservar</b><small>${c.sinal ? (pix() ? 'Pix copia e cola na hora do pedido' : 'cadastre o seu Pix em ' + esc(f.cob.titulo) + ' para valer') : 'sem sinal'}</small></span><span class="v">${c.sinal ? fmt(c.sinal) : '—'}</span></div>
      <button class="sec larga" data-a="lkMudar">Mudar</button></section>
    <section class="cartao" aria-label="Controle"><a class="link" id="lk-ver" href="${esc(url)}" target="_blank" rel="noopener">Ver como o cliente vê</a><button class="link" data-a="lkConfere">Ver se chegou pedido</button><button class="link" data-a="lkPausa">${c.on ? 'Pausar o link' : 'Ligar o link de novo'}</button>
      ${s.trocar ? `<p class="estado">Trocar o link? O antigo para de funcionar e os pedidos que estão esperando somem.</p><button class="sec larga perigo" data-a="lkTrocarSim">Trocar o link</button><button class="link" data-a="lkTrocarNao">Não trocar</button>` : '<button class="link perigo" data-a="lkTrocar">Trocar o link (se caiu em mão errada)</button>'}</section></div>
    <div class="acoes"><button class="pri" data-a="lkSair">Voltar para ${esc(f.menu[f.ag.tab][0])}</button></div>`;
  return {compacta: true, faixa, corpo};
}
// serviços que a agenda já conhece: o que mais se repete, com o tempo e o valor mais usados
function daAgenda(f, ja) {
  const m = {}; doProf('marc', f).forEach(x => { const n = so(x.oque, 40); if (!n || x.rep) return; const k = n.toLowerCase(), e = m[k] || (m[k] = {n, q: 0, min: {}, v: {}}); e.q++; e.min[x.min || f.ag.dur] = (e.min[x.min || f.ag.dur] || 0) + 1; if (x.valor) e.v[x.valor] = (e.v[x.valor] || 0) + 1; });
  const top = o => +Object.keys(o).sort((a, b) => o[b] - o[a])[0] || 0;
  return Object.values(m).filter(e => !ja.some(s => s[0].toLowerCase() === e.n.toLowerCase())).sort((a, b) => b.q - a.q).slice(0, 4).map(e => [e.n, top(e.min) || f.ag.dur, top(e.v)]);
}
function form(f) {
  const s = st(), fo = s.form, c = cfg(f), w = PAL[f.id], sug = daAgenda(f, fo.srv);
  const faixa = `${c && c.link ? `<button class="volta" data-a="lkVoltar">‹ Link para marcar</button>` : volta(f)}<p class="rot">Link para marcar</p><p class="num txt">${c && c.link ? 'Mudar' : 'O cliente escolhe a hora'}</p><p class="sub">${c && c.link ? 'Vale na hora para quem abrir o link' : 'e pede pelo WhatsApp. Você aceita ou não.'}</p>`;
  const corpo = `<div class="lado"><section class="cartao" aria-label="O que o cliente pode marcar"><h2>O que o cliente pode marcar</h2>
      ${fo.srv.map((x, i) => `<div class="lin"><span><b>${esc(x[0])}</b><small>${dur(x[1])}${x[2] ? ' · ' + fmt(x[2]) : ' · preço a combinar'}</small></span><button class="sec" data-a="lkSrvTira" data-i="${i}" aria-label="Tirar ${esc(x[0])}">Tirar</button></div>`).join('') || `<p class="peq">Ainda nada. Sem serviço, o link oferece só “${esc(w.ex)}”, de ${dur(f.ag.dur)}.</p>`}
      ${sug.length ? `<p class="peq nota">Da sua agenda, com um toque:</p><div class="rapido col">${sug.map((x, i) => `<button data-a="lkSrvSug" data-i="${i}">${esc(x[0])} · ${dur(x[1])}${x[2] ? ' · ' + fmt(x[2]) : ''}</button>`).join('')}</div>` : ''}
      ${fo.srv.length < 8 ? `${campo('lk', 'sn', 'Outro serviço', fo.sn, {txt: 1, ex: w.ex})}${campo('lk', 'sv', 'Preço', fo.sv, {modo: 'decimal', ex: '0'})}
      <div class="seg" role="group" aria-label="Quanto tempo leva">${f.ag.durs.slice(0, 3).map(m => `<button data-a="lkSrvMin" data-m="${m}"${fo.sm === m ? ' class="on" aria-pressed="true"' : ''}>${dur(m)}</button>`).join('')}</div>
      <button class="sec larga" data-a="lkSrvPoe">Pôr na lista</button>` : ''}</section>
    <section class="cartao" aria-label="Como o cliente te acha">${campo('lk', 'de', 'Seu nome ou o do seu espaço', fo.de, {txt: 1, ex: 'Studio da Ana'})}${campo('lk', 'tel', 'Seu WhatsApp, com DDD', fo.tel, {modo: 'tel', ex: '(11) 91234-5678', dica: 'É para ele que o pedido do cliente vai.'})}
      ${campo('lk', 'sinal', 'Sinal para reservar', fo.sinal, {modo: 'decimal', ex: '0', fim: 1, dica: pix() ? 'O cliente recebe o seu Pix copia e cola com este valor.' : 'Para pedir sinal, cadastre antes o seu Pix em ' + f.cob.titulo + '.'})}
      <p class="peq nota">Mostrar os horários livres dos próximos:</p><div class="seg" role="group" aria-label="Quantos dias à frente">${[7, 14, 30].map(d => `<button data-a="lkDias" data-d="${d}"${fo.dias === d ? ' class="on" aria-pressed="true"' : ''}>${d} dias</button>`).join('')}</div></section></div>
    <div class="acoes"><button class="pri" data-a="lkGuardar"${s.indo ? ' disabled' : ''}>${s.indo ? 'Um instante…' : c && c.link ? 'Guardar' : 'Criar o meu link'}</button></div>`;
  return {compacta: true, faixa, corpo};
}
function pedido(f) {
  const s = st(), p = PEDS.find(x => x.id === s.id), c = cfg(f); if (!p) { s.tela = 'painel'; return painel(f); }
  const b = bate(f, p);
  return {compacta: true, faixa: `<button class="volta" data-a="lkVoltar">‹ Link para marcar</button><p class="rot">Pedido · ${esc(quando(p))}</p><p class="num txt">${esc(p.nome)}</p><p class="sub">${esc([p.servico, dur(p.min), p.valor ? fmt(p.valor) : ''].filter(Boolean).join(' · '))}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Pedido">${b ? `<p class="estado" id="lk-bate">Atenção: nesse horário você já marcou ${esc(b.nome)}, às ${hm(emMin(b.hora))}.</p>` : `<p class="estado">O horário continua livre na sua agenda.</p>`}
      <div class="lin"><span><b>WhatsApp</b><small>${esc(telTxt(p.tel))}</small></span><a class="sec" href="${esc(zap(p.tel, ''))}" target="_blank" rel="noopener">Abrir</a></div>
      ${c.sinal && pix() ? `<p class="peq nota">Pediu sinal de ${fmt(c.sinal)}. Confira no seu banco se o Pix caiu antes de aceitar com sinal.</p><button class="sec larga" data-a="lkAceitar" data-s="1">Aceitar: já recebi o sinal de ${fmt(c.sinal)}</button>` : ''}
      <button class="link perigo" data-a="lkRecusar">Não dá: avisar ${esc(p.nome.split(' ')[0])}</button></section></div>
      <div class="acoes"><button class="pri" data-a="lkAceitar" data-s="0"${s.indo ? ' disabled' : ''}>Aceitar e pôr na ${esc(f.menu[f.ag.tab][0].toLowerCase())}</button></div>`};
}
function feito(f) {
  const s = st(), x = s.feito; if (!x) { s.tela = 'painel'; return painel(f); }
  return {compacta: true, faixa: `<button class="volta" data-a="lkVoltar">‹ Link para marcar</button><p class="rot">${x.ok ? 'Marcado' : 'Recusado'}</p><p class="num txt">${esc(x.nome)}</p><p class="sub">${esc(x.sub)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta</h2><p class="msg" id="lk-msg">${esc(x.msg)}</p><button class="sec larga" data-a="lkMsgCopia">Copiar a mensagem</button>${x.ok || !L.mods.vaga ? '' : x.esp ? '<p class="estado" id="lk-esp">Está na sua lista de espera. Se vagar, eu mostro quem chamar.</p>' : `<button class="sec larga" data-a="lkEspera">Pôr ${esc(x.nome.split(' ')[0])} na lista de espera</button>`}</section></div>
      <div class="acoes"><a class="pri" href="${esc(zap(x.tel, x.msg))}" target="_blank" rel="noopener">${x.ok ? 'Confirmar no WhatsApp' : 'Avisar no WhatsApp'}</a></div>`};
}
const abreForm = f => { const s = st(), c = cfg(f) || {}; s.tela = 'form'; s.trocar = false; s.form = {srv: (c.srv || []).map(x => x.slice()), sn: '', sv: '', sm: f.ag.dur, de: c.de || L.S.assina || (pix() ? pix().nome : ''), tel: telTxt(c.tel || ''), sinal: txtDin(c.sinal || 0), dias: c.dias || 14}; ui.ocupado = true; L.render(); topo(); };
const vaiPainel = msg => { const s = st(); s.tela = 'painel'; s.id = null; s.feito = null; s.indo = false; s.trocar = false; ui.ocupado = false; L.render(); topo(); if (msg) L.aviso(msg); };
const estado = async (id, estado) => { const b = L.banco(); if (!b || !navigator.onLine) return false; try { const {error} = await b.sb.from('business_pedidos').update({estado}).eq('id', id).eq('user_id', b.uid); return !error; } catch (e) { return false; } };

Object.assign(A, {
  lkAbrir: () => { const f = L.ficha(); if (!tem(f)) return; if (L.VER) return L.aviso('Você está só olhando esta profissão.'); const c = cfg(f); ui.tab = f.ag.tab; if (c && c.link) { vaiPainel(); confere(false); } else abreForm(f); },
  lkSair: () => { ui.lk = null; ui.ocupado = false; L.render(); topo(); },
  lkVoltar: () => vaiPainel(),
  lkMudar: () => abreForm(L.ficha()),
  lkDias: el => { st().form.dias = +el.dataset.d; redesenha(); },
  lkSrvMin: el => { st().form.sm = +el.dataset.m; redesenha(); },
  lkSrvTira: el => { st().form.srv.splice(+el.dataset.i, 1); redesenha(); },
  lkSrvSug: el => { const f = L.ficha(), fo = st().form, x = daAgenda(f, fo.srv)[+el.dataset.i]; if (x && fo.srv.length < 8) fo.srv.push(x); redesenha(); },
  lkSrvPoe: () => { const fo = st().form, n = so(fo.sn, 40), v = lerDin(fo.sv); if (!n) { const e = L.$('#lk-sn'); if (e) e.focus(); return L.aviso('Diga o nome do serviço.'); } if (v === null) return L.aviso('Confira o preço: só números e vírgula.');
    if (fo.srv.some(x => x[0].toLowerCase() === n.toLowerCase())) return L.aviso('Esse já está na lista.'); fo.srv.push([n, fo.sm, v]); fo.sn = fo.sv = ''; redesenha(); },
  lkGuardar: async () => {
    const f = L.ficha(), s = st(), fo = s.form, b = L.banco(), de = so(fo.de, 40), tel = lerTel(fo.tel), sinal = lerDin(fo.sinal), ja = cfg(f);
    if (so(fo.sn, 40)) return L.aviso('Toque em “Pôr na lista” para guardar o serviço que você escreveu.');
    if (!de) { const e = L.$('#lk-de'); if (e) e.focus(); return L.aviso('Diga o seu nome ou o do seu espaço.'); }
    if (!tel) { const e = L.$('#lk-tel'); if (e) e.focus(); return L.aviso('WhatsApp com DDD: 10 ou 11 números.'); }
    if (sinal === null) return L.aviso('Confira o sinal: só números e vírgula.');
    if (!b || !navigator.onLine) return L.aviso('Para o link funcionar é preciso internet.');
    s.indo = true; redesenha();
    grava(f, {de, tel, sinal: sinal || 0, dias: fo.dias, srv: fo.srv, on: ja && ja.link ? ja.on : true});
    if (!(ja && ja.link)) {
      try { const {data, error} = await b.sb.from('business_vitrines').insert({prof: f.id, dados: vitrine(f, cfg(f))}).select('id').single();
        if (error || !data || !data.id) { s.indo = false; redesenha(); return L.aviso(semTabela(error) ? 'O link ainda não foi ligado na conta (migração 0032). O que você escreveu ficou guardado.' : 'Não consegui criar o link agora. O que você escreveu ficou guardado.'); }
        grava(f, {link: data.id, on: true});
      } catch (e) { s.indo = false; redesenha(); return L.aviso('Não consegui criar o link agora. O que você escreveu ficou guardado.'); }
    }
    const ok = await publica(f, true); vaiPainel(ok ? (ja && ja.link ? 'Guardado. Já vale no link.' : 'Link criado. Mande para os clientes.') : 'Guardado aqui. O link atualiza quando a internet voltar.');
  },
  lkCopiar: () => copiar(endereco(cfg(L.ficha())), 'Link copiado'),
  lkSaud: () => { const f = L.ficha(); copiar('Oi! Que bom que você chamou. Para marcar ' + PAL[f.id].o + ', escolha aqui o melhor dia e hora: ' + endereco(cfg(f)) + '\nAssim que eu puder, confirmo por aqui.', 'Texto copiado. Cole em Ferramentas comerciais > Mensagem de saudação.'); },
  lkConfere: () => confere(true),
  lkPausa: async () => { const f = L.ficha(), c = cfg(f); grava(f, {on: !c.on}); redesenha(); const ok = await publica(f, true); L.aviso(ok ? (c.on ? 'Link pausado' : 'Link no ar de novo') : 'Sem internet: a mudança vale quando ela voltar.'); },
  lkTrocar: () => { st().trocar = true; redesenha(); }, lkTrocarNao: () => { st().trocar = false; redesenha(); },
  lkTrocarSim: async () => { const f = L.ficha(), c = cfg(f), b = L.banco(); if (!b || !navigator.onLine) return L.aviso('Para trocar o link é preciso internet.');
    try { await b.sb.from('business_vitrines').delete().eq('id', c.link).eq('user_id', b.uid); const {data, error} = await b.sb.from('business_vitrines').insert({prof: f.id, dados: vitrine(f, c)}).select('id').single(); if (error || !data) return L.aviso('Não consegui trocar agora.');
      PEDS = PEDS.filter(p => p.vitrine !== c.link); grava(f, {link: data.id}); delete PUB[f.id]; await publica(f, true); vaiPainel('Link trocado. O antigo não funciona mais.'); } catch (e) { L.aviso('Não consegui trocar agora.'); } },
  lkPedido: el => { const s = st(); if (!PEDS.some(p => p.id === el.dataset.id)) return; s.tela = 'pedido'; s.id = el.dataset.id; L.render(); topo(); },
  lkAceitar: async el => {
    const f = L.ficha(), s = st(), p = PEDS.find(x => x.id === s.id), c = cfg(f), comSinal = el.dataset.s === '1' && c.sinal > 0; if (!p || s.indo) return;
    s.indo = true; if (!await estado(p.id, 'aceito')) { s.indo = false; return L.aviso('Sem internet agora. Tente de novo em instantes.'); }
    const q = R.conhece(f, so(p.nome, 60), p.tel), id = novoId('marc', f), resto = Math.max(0, (p.valor || 0) - (comSinal ? c.sinal : 0));
    let cob = ''; if (comSinal) { cob = R.criar(f, {nome: q.nome, tel: q.tel, valor: c.sinal, motivo: 'Sinal: ' + p.servico, dia: hoje()}); itens.poe(cob, 'cob', Object.assign({}, itens.pega(cob), {pago: true, pagoDia: hoje()})); }
    itens.poe(id, 'marc', {id, prof: f.id, dia: p.dia, hora: hh(p.ini), min: p.min, nome: q.nome, tel: q.tel, oque: so(p.servico, 80), local: '', valor: resto, st: '', pago: false, cob: '', lk: p.id, sinal: comSinal ? c.sinal : 0});
    PEDS = PEDS.filter(x => x.id !== p.id); publica(f, true);
    s.feito = {ok: true, nome: q.nome, tel: q.tel, sub: quando(p) + ' · ' + p.servico, msg: 'Oi, ' + q.nome.split(' ')[0] + '! Confirmado: ' + p.servico + ', ' + quando(p) + '.' + (comSinal ? ' Recebi o sinal de ' + fmt(c.sinal) + '.' + (resto ? ' Falta ' + fmt(resto) + ' no dia.' : '') : p.valor ? ' Valor: ' + fmt(p.valor) + '.' : '') + ' Até lá!'};
    s.tela = 'feito'; s.indo = false; L.render(); topo(); L.aviso('Está na ' + f.menu[f.ag.tab][0].toLowerCase() + (comSinal ? '. O sinal entra no fechar o dia de hoje.' : '.'));
  },
  lkRecusar: async () => {
    const f = L.ficha(), s = st(), p = PEDS.find(x => x.id === s.id); if (!p) return; if (!await estado(p.id, 'recusado')) return L.aviso('Sem internet agora. Tente de novo em instantes.');
    PEDS = PEDS.filter(x => x.id !== p.id); const livres = L.mods.agenda.u.livresTxt(f).replace(/^Oi! /, '');
    s.feito = {ok: false, nome: p.nome, tel: p.tel, oque: p.servico, sub: quando(p) + ' · ' + p.servico, msg: 'Oi, ' + p.nome.split(' ')[0] + '! Esse horário (' + quando(p) + ') não vai dar, desculpe. ' + (livres || 'Me chama aqui que a gente acha outro.')};
    s.tela = 'feito'; L.render(); topo();
  },
  lkMsgCopia: () => { const x = st().feito; if (x) copiar(x.msg, 'Mensagem copiada'); },
  lkEspera: () => { const f = L.ficha(), x = st().feito; if (!x || x.ok || x.esp || !L.mods.vaga) return; L.mods.vaga.u.poe(f, {nome: x.nome, tel: x.tel, oque: x.oque}); x.esp = true;
    x.msg += (/\n/.test(x.msg) ? '\n\n' : ' ') + 'Se nenhum servir, você fica na minha lista de espera: se vagar, eu aviso.'; redesenha(); L.aviso(x.nome.split(' ')[0] + ' entrou na lista de espera'); }
});

return {nome: 'link', sobre: () => !!(ui.lk && ui.lk.tela) && tem(L.ficha()), entrar: () => { ui.lk = null; setTimeout(() => confere(false), 600); },
  tela: f => { const s = st(), c = cfg(f); return s.tela === 'form' && s.form ? form(f) : !(c && c.link) ? (s.tela = '', L.mods.agenda.tela(f)) : s.tela === 'pedido' ? pedido(f) : s.tela === 'feito' ? feito(f) : painel(f); },
  u: {tem, cfg, pedidos, quando, confere, endereco}};
});

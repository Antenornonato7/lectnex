/* Lectnex Business · a página que o cliente abre pelo link de marcação. Sem cadastro e sem login.
   Mostra o que o profissional escolheu mostrar: o nome dele, os serviços, o preço e os horários livres. Nunca o nome de
   quem está marcado. O cliente escolhe serviço, dia e hora, diz o nome e o WhatsApp e manda o pedido: o horário só vale
   depois que o profissional aceitar. No fim, abre o WhatsApp com a mensagem pronta (e o Pix do sinal, se houver).
   O link traz um código sorteado; sem ele, o banco não mostra nada. */
(function () {
'use strict';
const $ = s => document.querySelector(s), view = $('#view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = c => 'R$\u00A0' + (Math.round(c) / 100).toLocaleString('pt-BR', {minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2});
const p2 = n => String(n).padStart(2, '0'), hm = m => Math.floor(m / 60) + ':' + p2(m % 60);
const dur = m => m >= 480 ? 'dia todo' : m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? p2(m % 60) : '') : m + ' min';
const deISO = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8)), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], SEML = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaTxt = s => { const d = deISO(s); return SEML[d.getDay()] + ', ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1); };
const H = new URLSearchParams(location.hash.slice(1)), id = window.LX_CODIGO.lido('l');   // o código vem depois do #: não vai para o servidor do site
const AQUI = location.pathname + location.search + '#' + location.hash.slice(1).split('&')[0];   // o endereço que o cliente abriu, curto ou antigo: por inteiro, porque a página curta tem <base>
let pid = (H.get('p') || '').toLowerCase();
addEventListener('hashchange', () => { if (window.LX_CODIGO.lido('l') !== id) location.reload(); });
const cheia = (t, m) => { view.innerHTML = `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><h1>${esc(t)}</h1><p class="meta">${esc(m)}</p></div></div>`; };
const C = window.LX_PRO_CONFIG || {};
const sb = window.supabase && C.supabaseUrl ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}}) : null;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
let R = null, P = null, indo = false, passo = 'srv', E = {srv: -1, dia: '', ini: -1, nome: '', tel: ''};

function tema(prof) {
  const f = (window.LX_FICHAS || []).find(x => x.id === prof), r = document.documentElement; if (!f) return;
  ['cor', 'tinta', 'num', 'forte', 'fundo', 'cartao', 'ink', 'mut', 'line', 'btn', 'btnTinta'].forEach(k => { const v = f.tema[k] || (k === 'num' ? f.tema.tinta : null); if (v) r.style.setProperty('--' + k, v); });
  r.style.setProperty('--perigo', f.tema.ink && f.tema.ink !== '#0C1A2A' ? '#FF9C94' : '#B3261E');
  const m = $('meta[name=theme-color]'); if (m) m.content = f.tema.cor; if (f.tema.serifa) document.body.classList.add('serifa');
}
// horários que cabem: os buracos da agenda, menos os pedidos que já esperam resposta, menos o que já passou
function horas(dia, min) {
  const d = R.dados, agora = new Date(), hoje = iso(agora), piso = dia === hoje ? agora.getHours() * 60 + agora.getMinutes() + (d.antes || 0) : dia < hoje ? 1e9 : 0, r = [];
  const ocup = (R.ocupados || []).filter(o => o[0] === dia);
  (d.dias[dia] || []).forEach(([a, b]) => { if (d.modo === 'dia') { if (!ocup.length && a >= piso) r.push(a); return; }
    for (let t = Math.ceil(a / d.passo) * d.passo; t + min <= b; t += d.passo) if (t >= piso && !ocup.some(o => o[1] < t + min && t < o[1] + o[2])) r.push(t); });
  return r;
}
const diasCom = min => Object.keys(R.dados.dias || {}).sort().filter(dia => horas(dia, min).length);
const zapDe = (tel, txt) => 'https://wa.me/55' + tel + '?text=' + encodeURIComponent(txt);

function tela() {
  const d = R.dados, um = d.um || 'horário', srv = d.srv || [], s = srv[E.srv], serifa = document.body.classList.contains('serifa') ? ' serifa' : '';
  document.title = 'Marcar ' + um + (d.de ? ' · ' + d.de : '');
  const topo = (rot, num, sub, volta) => `<header class="faixa compacta">${volta ? `<button class="volta" data-p="${volta}">‹ Voltar</button>` : `<div class="topo"><span class="marca"><span>Marque pelo link</span></span></div>`}<p class="rot">${esc(rot)}</p><p class="num txt">${esc(num)}</p><p class="sub">${esc(sub)}</p></header>`;
  let cab, corpo, pri = '';
  if (P) {   // o pedido já foi mandado: o que falta é avisar no WhatsApp e, se houver, pagar o sinal
    const aceito = P.estado === 'aceito', nao = P.estado === 'recusado', quando = diaTxt(P.dia) + (d.modo === 'dia' ? '' : ' às ' + hm(P.ini));
    const msg = 'Oi! Pedi pelo link: ' + P.servico + ', ' + quando + '. Meu nome é ' + (P.nome || E.nome) + '.' + (d.sinal && d.pix ? ' Vou mandar aqui o comprovante do sinal de ' + fmt(d.sinal).replace('\u00A0', ' ') + '.' : '') + ' Pode confirmar?';
    cab = topo(aceito ? 'Confirmado' : nao ? 'Não deu' : 'Pedido enviado', aceito ? 'Está marcado' : nao ? 'Esse horário saiu' : 'Falta confirmar', P.servico + ' · ' + quando);
    corpo = `<section class="cartao" aria-label="Situação"><p class="estado" id="situacao">${aceito ? esc(d.de) + ' confirmou. Até lá!' : nao ? esc(d.de) + ' não pôde nesse horário. Escolha outro ou chame no WhatsApp.' : 'O horário só vale quando ' + esc(d.de) + ' confirmar. Avise no WhatsApp para ser mais rápido.'}</p>
        ${nao ? '<button class="sec larga" id="outro">Escolher outro horário</button>' : aceito ? '' : '<button class="link" id="ver">Ver se já confirmou</button>'}</section>
      ${d.sinal && d.pix && P.estado === 'pedido' ? `<section class="cartao" aria-label="Sinal"><h2>Sinal para reservar</h2><div class="lin tot"><span>Sinal</span><span class="v">${fmt(d.sinal)}</span></div><p class="peq nota">Pix copia e cola, já com o valor. Depois de pagar, mande o comprovante no WhatsApp.</p><p class="msg" id="pix">${esc(d.pix)}</p><button class="sec larga" id="copiar">Copiar o Pix</button></section>` : ''}`;
    pri = aceito ? '' : `<a class="pri" id="zap" href="${esc(zapDe(d.tel, msg))}" target="_blank" rel="noopener">${nao ? 'Chamar no WhatsApp' : 'Avisar no WhatsApp'}</a>`;
  } else if (passo === 'srv') {
    cab = topo(d.modo === 'dia' ? 'Peça o seu dia com' : 'Marque ' + (um === 'horário' ? 'o seu horário' : 'a sua ' + um) + ' com', d.de || 'quem enviou', 'Escolha o que você quer');
    corpo = `<section class="cartao" aria-label="O que você quer"><h2>O que você quer</h2>${srv.map((x, i) => `<button class="lin dia" data-srv="${i}"><span><b>${esc(x[0])}</b><small>${dur(x[1])}</small></span><span class="v">${x[2] ? fmt(x[2]) : 'a combinar'} ›</span></button>`).join('')}</section>
      ${d.regras ? `<section class="cartao" aria-label="Regras"><h2>Regras</h2><p class="regras">${esc(d.regras)}</p></section>` : ''}`;
  } else if (passo === 'hora') {
    const ds = diasCom(s[1]); if (!ds.includes(E.dia)) E.dia = ds[0] || ''; const hs = E.dia ? horas(E.dia, s[1]) : [];
    cab = topo(s[0] + ' · ' + dur(s[1]), d.modo === 'dia' ? 'Qual dia?' : 'Que dia e hora?', s[2] ? fmt(s[2]) : 'preço a combinar', 'srv');
    corpo = ds.length ? `<section class="cartao" aria-label="Dia"><h2>Dia</h2><div class="semana" role="group" aria-label="Dias livres">${ds.slice(0, 14).map(x => { const dd = deISO(x); return `<button data-dia="${x}"${x === E.dia ? ' class="on" aria-pressed="true"' : ''} aria-label="${diaTxt(x)}"><small>${SEM[dd.getDay()]}</small><b>${dd.getDate()}</b></button>`; }).join('')}</div></section>
      ${d.modo === 'dia' ? '' : `<section class="cartao" aria-label="Hora"><h2>Horários livres de ${diaTxt(E.dia)}</h2><div class="horas" role="group" aria-label="Horários livres">${hs.map(t => `<button data-ini="${t}"${t === E.ini ? ' class="on" aria-pressed="true"' : ''}>${hm(t)}</button>`).join('')}</div></section>`}
      <section class="cartao" aria-label="Lista de espera"><a class="link" id="espera" href="${esc(zapDe(d.tel, 'Oi! Não achei ' + (d.modo === 'dia' ? 'um dia bom' : 'um horário bom') + ' no link. Pode me pôr na lista de espera para ' + s[0] + '?'))}" target="_blank" rel="noopener">Nenhum serve? Peça para entrar na lista de espera</a></section>`
      : `<section class="cartao"><p class="estado" id="semvaga">Não há ${d.modo === 'dia' ? 'dia livre' : 'horário livre'} para isto nos próximos dias. Peça no WhatsApp para entrar na lista de espera: se vagar, você é avisado.</p></section>`;
    const pronto = d.modo === 'dia' ? !!E.dia : E.ini >= 0 && hs.includes(E.ini);
    pri = ds.length ? `<button class="pri" id="seguir"${pronto ? '' : ' disabled'}>${pronto ? 'Continuar: ' + diaTxt(E.dia).split(',')[0] + (d.modo === 'dia' ? '' : ' às ' + hm(E.ini)) : d.modo === 'dia' ? 'Escolha o dia' : 'Escolha a hora'}</button>` : `<a class="pri" href="${esc(zapDe(d.tel, 'Oi! Queria marcar ' + s[0] + ', mas não achei horário no link. Pode me pôr na lista de espera?'))}" target="_blank" rel="noopener">Entrar na lista de espera</a>`;
  } else {
    const quando = diaTxt(E.dia) + (d.modo === 'dia' ? '' : ' às ' + hm(E.ini));
    cab = topo(s[0] + ' · ' + quando, 'Quem é você?', 'Só o nome e o WhatsApp', 'hora');
    corpo = `<section class="cartao" aria-label="Seus dados"><label class="campo g t">Seu nome<input id="nome" autocomplete="name" enterkeyhint="next" maxlength="60" value="${esc(E.nome)}"></label>
        <label class="campo g t">Seu WhatsApp, com DDD<input id="tel" inputmode="tel" autocomplete="tel" enterkeyhint="done" maxlength="20" placeholder="(11) 91234-5678" value="${esc(E.tel)}"></label>
        <p class="peq nota">Servem só para ${esc(d.de || 'quem atende')} confirmar com você. ${d.sinal && d.pix ? 'O sinal de ' + fmt(d.sinal) + ' aparece no próximo passo.' : ''}</p></section>`;
    pri = `<button class="pri" id="pedir"${indo ? ' disabled' : ''}>${indo ? 'Enviando…' : 'Pedir ' + (d.modo === 'dia' ? 'este dia' : um === 'horário' ? 'este horário' : 'esta ' + um)}</button>`;
  }
  view.innerHTML = `<div class="app sozinho${serifa}"><main>${cab}<div class="corpo"><div class="lado">${corpo}<p class="peq nota fora">Feito com Lectnex Business. Esta página não pede cadastro nem guarda nada no seu aparelho.</p></div>${pri ? `<div class="acoes">${pri}</div>` : ''}</div></main></div>`;
  const m = $('main'); if (m) m.scrollTop = 0;
}
function aviso(t) { document.querySelectorAll('.aviso').forEach(x => x.remove()); const a = document.createElement('div'); a.className = 'aviso'; a.setAttribute('role', 'status'); a.innerHTML = `<span>${esc(t)}</span>`; document.body.appendChild(a); setTimeout(() => a.remove(), 5000); }
const MOTIVO = {ocupado: 'Esse horário acabou de sair. Escolha outro.', cheio: 'Há muitos pedidos esperando resposta. Chame no WhatsApp.', repetido: 'Você já tem pedidos esperando resposta. Aguarde a confirmação ou chame no WhatsApp.', fora: 'Esse horário não está mais livre. Escolha outro.', pausado: 'Este link está pausado. Chame no WhatsApp.', dados: 'Confira o nome e o WhatsApp.'};
async function carrega() { const {data, error} = await sb.rpc('lx_marcar_ver', {p_id: id}); if (error) throw error; return data; }
async function pedir() {
  const n = $('#nome'), t = $('#tel'); E.nome = (n ? n.value : '').replace(/\s+/g, ' ').trim(); E.tel = t ? t.value : '';
  let tel = E.tel.replace(/\D/g, ''); if (tel.length > 11 && tel.startsWith('55')) tel = tel.slice(2);
  if (E.nome.length < 2) { if (n) n.focus(); return aviso('Escreva o seu nome.'); }
  if (tel.length !== 10 && tel.length !== 11) { if (t) t.focus(); return aviso('WhatsApp com DDD: 10 ou 11 números.'); }
  if (indo) return; indo = true; tela();
  try {
    const {data, error} = await sb.rpc('lx_marcar_pedir', {p_id: id, p_dia: E.dia, p_ini: E.ini, p_srv: E.srv, p_nome: E.nome, p_tel: tel});
    if (error || !data) throw error || new Error('vazio');
    if (data.erro) { indo = false; if (data.erro === 'ocupado' || data.erro === 'fora') { try { const x = await carrega(); if (x && x.dados) R = x; } catch (e) {} E.ini = -1; passo = 'hora'; } tela(); return aviso(MOTIVO[data.erro] || 'Não deu para pedir agora.'); }
    P = data; pid = data.id; history.replaceState(null, '', AQUI + '&p=' + pid);
  } catch (err) { aviso('Não consegui enviar agora. Confira a internet e tente de novo.'); }
  indo = false; tela();
}
async function situacao(avisa) { if (!UUID.test(pid)) return; try { const {data} = await sb.rpc('lx_marcar_estado', {p_pedido: pid}); if (data && data.estado) { const mudou = !P || P.estado !== data.estado; P = Object.assign(P || {}, data); if (mudou) tela(); else if (avisa) aviso('Ainda não confirmou.'); } } catch (e) { if (avisa) aviso('Sem internet agora.'); } }
document.addEventListener('click', async ev => {
  const e = ev.target.closest('[data-srv],[data-dia],[data-ini],[data-p],#seguir,#pedir,#copiar,#ver,#outro'); if (!e || e.disabled) return;
  if (e.dataset.srv != null) { E.srv = +e.dataset.srv; E.ini = -1; passo = 'hora'; if (R.dados.modo === 'dia') E.ini = -1; return tela(); }
  if (e.dataset.dia) { E.dia = e.dataset.dia; E.ini = -1; return tela(); }
  if (e.dataset.ini != null) { E.ini = +e.dataset.ini; return tela(); }
  if (e.dataset.p) { passo = e.dataset.p; return tela(); }
  if (e.id === 'seguir') { if (R.dados.modo === 'dia') E.ini = horas(E.dia, R.dados.srv[E.srv][1])[0]; passo = 'quem'; tela(); const n = $('#nome'); if (n) n.focus(); return; }
  if (e.id === 'pedir') return pedir();
  if (e.id === 'ver') return situacao(true);
  if (e.id === 'outro') { P = null; pid = ''; history.replaceState(null, '', AQUI); try { const x = await carrega(); if (x && x.dados) R = x; } catch (err) {} passo = 'srv'; E.ini = -1; return tela(); }
  if (e.id === 'copiar') { const t = $('#pix').textContent; try { await navigator.clipboard.writeText(t); } catch (err) { const r = document.createRange(); r.selectNodeContents($('#pix')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (_) {} } aviso('Pix copiado. Cole no app do seu banco.'); }
});
document.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; if (ev.target.id === 'nome') { ev.preventDefault(); const t = $('#tel'); if (t) t.focus(); } else if (ev.target.id === 'tel') { ev.preventDefault(); pedir(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && P && P.estado === 'pedido') situacao(false); });

(async function () {
  if (!UUID.test(id)) return cheia('Link incompleto', 'Volte ao WhatsApp e toque no endereço escrito na mensagem. Se não abrir, peça outro link.');
  if (!sb) return cheia('Não abriu', 'Confira a internet e abra o link de novo.');
  try { const data = await carrega(); if (!data || !data.dados) return cheia('Este link não vale mais', 'Ele foi trocado ou desligado. Peça o link novo para quem enviou.'); R = data; }
  catch (e) { return cheia('Não abriu', 'Confira a internet e abra o link de novo.'); }
  tema(R.dados.prof);
  if (R.ativo === false) return cheia('Link pausado', (R.dados.de || 'Quem enviou') + ' não está recebendo pedidos por aqui agora. Chame no WhatsApp.');
  if (UUID.test(pid)) await situacao(false);
  if (!P && (R.dados.srv || []).length === 1) { E.srv = 0; passo = 'hora'; }
  tela();
})();
})();

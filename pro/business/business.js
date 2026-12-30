/* Lectnex Business · área privada dentro do Lectnex PRO (/pro/business/).
   Entrega 1 (fundação): entrada só de quem o banco libera (lx_business), escolha da profissão com busca por apelido,
   a tela inicial de cada uma das 13 primeiras profissões, troca de profissão, uso sem internet e as preferências
   guardadas no aparelho e na conta (tabela business_dados, uma linha por pessoa).
   As ferramentas ainda mostram DADOS DE EXEMPLO, marcados na tela: cada uma ganha os dados de verdade na sua entrega.
   Nunca guarda senha, número de documento nem dado de saúde. */
(function () {
'use strict';
const F = window.LX_FICHAS, IC = window.LX_ICONES, BREVE = window.LX_EM_BREVE, ENT = window.LX_ENTREGAS;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const svg = (k, cls) => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${IC[k] || ''}</svg>`;
const sem = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const KEY = 'lectnexbusiness.v2', OKK = 'lectnexbusiness.ok2', MAX_PROFS = 4;
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } };
const Q = new URLSearchParams(location.search);
const VER = F.find(f => f.id === Q.get('p')) || null;      // ?p=barbeiro: só olhar uma profissão, sem gravar nada
const TAPADO = Q.get('tapado') === '1';                    // ?tapado=1: cobre o nome da profissão (prova do desenho)
const view = $('#view');

/* ---------- o que fica guardado ---------- */
let S = {v: 2, upd: 0, profs: [], ativa: null};
const ui = {tab: 0, escolher: false, busca: '', folha: false, sinc: 'aparelho', pedeApagar: false};
let sb = null, uid = null;
function load() {
  try { const o = JSON.parse(lsGet(KEY) || 'null'); if (o && o.v === 2) aplicar(o); } catch (e) {}
}
function aplicar(o) {
  const profs = (Array.isArray(o.profs) ? o.profs : []).filter(id => F.some(f => f.id === id)).slice(0, MAX_PROFS);
  S = {v: 2, upd: +o.upd || 0, profs, ativa: profs.includes(o.ativa) ? o.ativa : profs[0] || null};
}
function save() { S.upd = Date.now(); if (!lsSet(KEY, JSON.stringify(S))) aviso('Não consegui guardar neste aparelho'); agendaSinc(); }
const ficha = () => VER || F.find(f => f.id === S.ativa) || null;

/* ---------- busca da profissão: nome ou apelido ("uber", "faxineira", "salão") ---------- */
function buscar(texto) {
  const n = sem(texto); if (n.length < 2) return {achou: F, breve: []};
  const partes = n.split(/\s+/).filter(p => p.length >= 3);
  const pontos = f => { const nome = sem(f.nome), ap = ' ' + sem(f.apelidos) + ' ';
    if (nome.startsWith(n)) return 4; if (nome.includes(n)) return 3; if (ap.includes(' ' + n)) return 2;
    return partes.some(p => nome.includes(p) || ap.includes(' ' + p)) ? 1 : 0; };
  return {achou: F.map(f => [pontos(f), f]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]), breve: BREVE.filter(b => sem(b).includes(n) || partes.some(p => sem(b).includes(p))).slice(0, 6)};
}

/* ---------- telas ---------- */
function tema(f) {
  const r = document.documentElement, t = f ? f.tema : {};
  ['cor', 'tinta', 'num', 'forte', 'fundo', 'cartao', 'ink', 'mut', 'line', 'btn', 'btnTinta'].forEach(k => { const v = t[k] || (k === 'num' ? t.tinta : null); if (v) r.style.setProperty('--' + k, v); else r.style.removeProperty('--' + k); });
  const m = $('meta[name=theme-color]'); if (m) m.content = f ? f.tema.cor : '#0C1A2A';
}
function vEscolher() {
  const primeira = !S.profs.length, r = buscar(ui.busca);
  const lista = r.achou.map(f => { const tem = S.profs.includes(f.id);
    return `<button class="op${tem ? ' on' : ''}" data-a="escolhe" data-id="${f.id}"><i style="background:${f.tema.btn}"></i>${esc(f.nome)}${tem ? '<small>já é sua</small>' : ''}</button>`; }).join('');
  const breve = r.breve.map(n => `<button class="op" disabled><i style="background:var(--line)"></i>${esc(n)}<small>em breve</small></button>`).join('');
  const nada = !r.achou.length && !r.breve.length ? `<p class="meta">Não achei "${esc(ui.busca.trim())}". Tente outro nome. As demais ocupações entram pela lista oficial do MEI em uma próxima entrega.</p>` : '';
  return `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p>
    <h1>${primeira ? 'O que você faz?' : 'Outra profissão'}</h1>
    <p class="meta">${primeira ? 'Escolha a sua profissão. A tela inteira muda para ela: menu, palavras e ferramenta principal.' : 'Você pode ter até ' + MAX_PROFS + ' profissões na mesma conta e trocar com um toque.'}</p>
    <label class="campo">Procure pelo nome ou pelo apelido<input id="busca" type="search" autocomplete="off" enterkeyhint="search" placeholder="uber, faxineira, salão…" value="${esc(ui.busca)}"></label>
    <div class="ops" id="res">${lista}${breve}${nada}</div>
    ${primeira ? '' : '<button class="link" data-a="voltar">Voltar</button>'}</div></div>`;
}
function vInicio(f) {
  const topo = `<div class="topo"><span class="marca"><span>Lectnex <b>Business</b></span><span class="ex">exemplo</span></span><button class="prof" data-a="conta" aria-label="${TAPADO ? 'Conta e profissões' : esc(f.nome) + ': conta e profissões'}">${esc(f.nome)}${svg('seta')}</button></div>`;
  const tabs = `<nav class="tabs" aria-label="Menu"><p class="lat">Lectnex <b>Business</b></p>${f.menu.map(([nome, ic], i) => `<button data-a="tab" data-i="${i}"${i === ui.tab ? ' class="on" aria-current="page"' : ''}>${svg(ic)}<span>${esc(nome)}</span></button>`).join('')}</nav>`;
  let faixa, corpo;
  if (ui.tab === 0) {
    faixa = `${topo}<p class="rot">${esc(f.rot)}</p><p class="num${f.txt ? ' txt' : ''}">${esc(f.num)}</p><p class="sub">${esc(f.sub)}</p>${svg(f.menu[0][1], 'motivo')}${f.listra ? '<i class="listra"></i>' : ''}`;
    corpo = `<section class="cartao" aria-label="${esc(f.menu[0][0])}">${f.ferramenta}</section>
      <div class="acoes"><button class="pri" data-a="exemplo">${esc(f.acao)}</button><button class="hoje" data-a="exemplo"><span>${esc(f.hoje[0])}</span><b>${esc(f.hoje[1])} ›</b></button></div>`;
  } else {
    const [nome, ic, desc, ent] = f.menu[ui.tab];
    faixa = `${topo}<p class="rot">${esc(f.menu[0][0])} ›</p><p class="num txt">${esc(nome)}</p>${svg(ic, 'motivo')}${f.listra ? '<i class="listra"></i>' : ''}`;
    corpo = `<section class="cartao breve"><p>${esc(desc)}</p><div class="quando">${svg('relogio', 'ic24')}<span>Chega na <b>Entrega ${ent}</b>: ${esc(ENT[ent])}.</span></div></section>
      <div class="acoes"><button class="pri" data-a="tab" data-i="0">Voltar para ${esc(f.menu[0][0])}</button></div>`;
  }
  return `<div class="app${TAPADO ? ' tapado' : ''}${f.tema.serifa ? ' serifa' : ''}"><main><header class="faixa">${faixa}</header><div class="corpo">${corpo}</div></main>${tabs}</div>`;
}
const SINC = {aparelho: 'Guardado neste aparelho. Entra na conta quando houver internet.', indo: 'Guardando na conta…', ok: 'Guardado neste aparelho e na conta.',
  semtabela: 'Guardado neste aparelho. O banco do Business ainda não foi ligado na conta (migração 0030).', erro: 'Guardado neste aparelho. Não consegui falar com a conta agora; tento de novo sozinho.', ver: 'Você está só olhando esta profissão. Nada foi gravado.'};
function vConta() {
  const at = ficha();
  const minhas = S.profs.map(id => F.find(f => f.id === id)).filter(Boolean).map(f => `<button class="op${f.id === S.ativa ? ' on' : ''}" data-a="ativa" data-id="${f.id}"><i style="background:${f.tema.btn}"></i>${esc(f.nome)}${f.id === S.ativa ? '<small>aberta agora</small>' : S.profs.length > 1 ? '' : ''}</button>`).join('');
  const apagar = ui.pedeApagar
    ? `<p class="estado">Isso apaga as suas profissões e tudo o que o Business guardou, neste aparelho e na conta. Não dá para desfazer.</p><button class="nav" style="background:#B3261E;color:#fff" data-a="apagarSim">Apagar tudo agora</button><button class="link" data-a="apagarNao">Não apagar</button>`
    : `<button class="link perigo" data-a="apagar">Apagar todos os meus dados</button>`;
  return `<div class="folha" data-a="fechaFolha"><div class="cx" role="dialog" aria-modal="true" aria-label="Conta e profissões">
    <h2>Suas profissões</h2><div class="ops">${minhas}</div>
    ${S.profs.length < MAX_PROFS ? '<button class="sec" data-a="outra">+ Outra profissão</button>' : ''}
    ${S.profs.length > 1 && at ? `<button class="link" data-a="tirar">Tirar ${esc(at.nome)} da minha conta</button>` : ''}
    <h3>Seus dados</h3><p class="estado" id="estado">${esc(SINC[VER ? 'ver' : ui.sinc])}</p>
    <button class="sec" data-a="baixar">Baixar todos os meus dados</button>${apagar}
    <h3>Lectnex</h3><a class="sec" style="display:grid;place-items:center;text-decoration:none" href="../">Voltar ao Lectnex PRO</a>
    <button class="link" data-a="fecha">Fechar</button></div></div>`;
}
function render() {
  const f = ficha(), escolher = !f || ui.escolher;
  tema(escolher ? null : f);
  document.title = 'Lectnex Business' + (!escolher && !TAPADO ? ' · ' + f.nome : '');
  // "R$ 495" nunca quebra no meio
  view.innerHTML = (escolher ? vEscolher() : vInicio(f) + (ui.folha ? vConta() : '')).replace(/R\$ /g, () => 'R$\u00A0');
}
let tAviso = 0;
function aviso(txt, botao, acao) {
  document.querySelectorAll('.aviso').forEach(x => x.remove());
  const d = document.createElement('div'); d.className = 'aviso'; d.setAttribute('role', 'status');
  d.innerHTML = `<span>${esc(txt)}</span>${botao ? `<button data-a="${acao}">${esc(botao)}</button>` : ''}`; document.body.appendChild(d);
  clearTimeout(tAviso); if (!botao) tAviso = setTimeout(() => d.remove(), 3200);
}

/* ---------- ações ---------- */
const A = {
  tab: el => { ui.tab = +el.dataset.i || 0; render(); const m = $('main'); if (m) m.scrollTop = 0; },
  conta: () => { document.querySelectorAll('.aviso').forEach(x => x.remove()); ui.folha = true; ui.pedeApagar = false; render(); },
  fecha: () => { ui.folha = false; render(); },
  fechaFolha: (el, ev) => { if (ev.target === el) A.fecha(); },
  outra: () => { ui.folha = false; ui.escolher = true; ui.busca = ''; render(); },
  voltar: () => { ui.escolher = false; render(); },
  escolhe: el => {
    const id = el.dataset.id; if (!F.some(f => f.id === id)) return;
    if (VER) { location.search = '?p=' + id; return; }
    if (!S.profs.includes(id)) { if (S.profs.length >= MAX_PROFS) return aviso('Você já tem ' + MAX_PROFS + ' profissões. Tire uma para pôr outra.'); S.profs.push(id); }
    S.ativa = id; ui.escolher = false; ui.tab = 0; ui.busca = ''; save(); render();
  },
  ativa: el => { if (VER) return; S.ativa = el.dataset.id; ui.folha = false; ui.tab = 0; save(); render(); },
  tirar: () => { if (VER || S.profs.length < 2) return; S.profs = S.profs.filter(id => id !== S.ativa); S.ativa = S.profs[0]; ui.tab = 0; save(); render(); },
  exemplo: () => aviso('Isto ainda é um exemplo. A ferramenta de verdade chega na sua entrega.'),
  baixar: () => {
    const o = {app: 'Lectnex Business', baixado_em: new Date().toISOString(), profissoes: S.profs, profissao_aberta: S.ativa, registros: [], observacao: 'Nesta versão o Business guarda só as profissões escolhidas. Lançamentos, clientes e combinados entram neste arquivo conforme forem chegando.'};
    const u = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], {type: 'application/json'})), a = document.createElement('a');
    a.href = u; a.download = 'lectnex-business-meus-dados.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); aviso('Arquivo baixado');
  },
  apagar: () => { ui.pedeApagar = true; render(); },
  apagarNao: () => { ui.pedeApagar = false; render(); },
  apagarSim: async () => {
    if (VER) return;
    if (!navigator.onLine || !sb) return aviso('Para apagar também da conta, é preciso estar com internet.');
    let error = null; try { error = (await T(sb.rpc('lx_business_apagar_tudo'), 12000)).error; } catch (e) { error = e; }
    if (error && !semFuncao(error)) return aviso('Não consegui apagar da conta. Tente de novo em um minuto.');
    S = {v: 2, upd: 0, profs: [], ativa: null}; try { localStorage.removeItem(KEY); } catch (e) {}
    ui.folha = false; ui.pedeApagar = false; ui.tab = 0; ui.sinc = 'aparelho'; render(); aviso('Tudo apagado');
  },
  atualizar: () => { navigator.serviceWorker.getRegistration().then(r => { if (r && r.waiting) r.waiting.postMessage('ATUALIZAR'); else location.reload(); }); },
  retry: () => location.reload()
};
document.addEventListener('click', ev => { const el = ev.target.closest('[data-a]'); if (!el || el.disabled) return; const fn = A[el.dataset.a]; if (fn) fn(el, ev); });
document.addEventListener('input', ev => { if (ev.target.id !== 'busca') return; ui.busca = ev.target.value; const fora = document.createElement('div'); fora.innerHTML = vEscolher(); $('#res').innerHTML = fora.querySelector('#res').innerHTML; });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && ui.folha) A.fecha(); });

/* ---------- conta: preferências guardadas também no banco (a gravação mais nova vence) ---------- */
const semFuncao = e => !!e && (e.code === 'PGRST202' || e.code === 'PGRST205' || e.code === '42P01' || e.code === '42883' || /business_dados|lx_business|schema cache/i.test(e.message || ''));
function setSinc(s) { ui.sinc = s; const e = $('#estado'); if (e && !VER) e.textContent = SINC[s]; }
let tSinc = 0, sincando = false;
function agendaSinc() { clearTimeout(tSinc); tSinc = setTimeout(sinc, 2500); }
async function sinc() {
  if (VER || !sb || !uid || sincando) return;
  if (!navigator.onLine) return setSinc('aparelho');
  sincando = true; setSinc('indo');
  try {
    const {data, error} = await T(sb.from('business_dados').select('dados').eq('user_id', uid).maybeSingle(), 12000);
    if (error) { setSinc(semFuncao(error) ? 'semtabela' : 'erro'); return; }
    const rem = data && data.dados && data.dados.v === 2 ? data.dados : null;
    if (rem && (+rem.upd || 0) > S.upd) { aplicar(rem); lsSet(KEY, JSON.stringify(S)); ui.tab = 0; render(); }
    else if (S.profs.length && (!rem || S.upd > (+rem.upd || 0))) {
      const r = await T(sb.from('business_dados').upsert({user_id: uid, dados: {v: 2, upd: S.upd, profs: S.profs, ativa: S.ativa}}, {onConflict: 'user_id'}), 12000);
      if (r.error) { setSinc(semFuncao(r.error) ? 'semtabela' : 'erro'); return; }
    }
    setSinc('ok');
  } catch (e) { setSinc('erro'); clearTimeout(tSinc); tSinc = setTimeout(sinc, 60000); } finally { sincando = false; }
}
addEventListener('online', () => sinc());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendaSinc(); });

/* ---------- acesso: o login privado do PRO e, além dele, a liberação do Business ---------- */
function porta(tipo) {
  const M = {
    login: ['Entre no Lectnex PRO', 'O Lectnex Business usa o mesmo login privado do PRO. Entre lá e volte para cá.'],
    mfa: ['Confirme o código de 6 dígitos', 'Abra o Lectnex PRO e confirme o código do autenticador. Depois volte para cá.'],
    negado: ['Acesso negado', 'Esta conta não está autorizada. A tentativa foi registrada.'],
    fechado: ['O Business ainda não abriu para esta conta', 'Por enquanto o Lectnex Business está em construção e aberto só para o dono do PRO.'],
    pendente: ['Falta ligar o banco do Business', 'A migração 0030 ainda não foi aplicada no Supabase. Depois dela, esta tela abre sozinha.'],
    offline: ['Sem internet', 'Na primeira vez neste aparelho, o Business precisa de internet para confirmar o acesso. Depois ele abre sem internet.'],
    erro: ['Não consegui confirmar o acesso', 'Confira a internet e tente de novo em um minuto.']
  }[tipo];
  tema(null);
  view.innerHTML = `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><h1>${M[0]}</h1><p class="meta">${M[1]}</p>
    <a class="nav" href="../">Abrir o Lectnex PRO</a>${tipo === 'erro' || tipo === 'offline' || tipo === 'pendente' ? '<button class="link" data-a="retry">Tentar de novo</button>' : ''}</div></div>`;
  return false;
}
const T = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error('tempo')), ms))]);
async function confere() {
  const {data: {session}} = await T(sb.auth.getSession(), 9000);
  if (!session) return 'login';
  uid = session.user.id;
  const aal = await T(sb.auth.mfa.getAuthenticatorAssuranceLevel(), 9000);
  if (aal.data && aal.data.nextLevel === 'aal2' && aal.data.currentLevel !== 'aal2') return 'mfa';
  const pro = await T(sb.rpc('lx_registrar_acesso', {p_evento: 'business', p_navegador: navigator.userAgent.slice(0, 300)}), 9000);
  if (pro.error) return 'erro';
  if (pro.data !== true) return 'negado';
  const biz = await T(sb.rpc('lx_business'), 9000);
  if (biz.error) return semFuncao(biz.error) ? 'pendente' : 'erro';
  return biz.data === true ? 'ok' : 'fechado';
}
async function acesso() {
  const recente = Date.now() - (+(lsGet(OKK) || 0)) < 30 * 864e5 && !!lsGet('lx-pro-auth');
  const cfg = window.LX_PRO_CONFIG || {};
  try { if (cfg.supabaseUrl && window.supabase && window.supabase.createClient) sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {auth: {flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'lx-pro-auth'}}); } catch (e) {}
  const roda = async () => { if (!sb) return 'erro'; try { return await confere(); } catch (e) { return 'erro'; } };
  if (recente) {
    // já confirmado neste aparelho nos últimos 30 dias: abre na hora (mesmo sem internet) e confere em segundo plano
    if (navigator.onLine) roda().then(r => { if (r === 'ok') { lsSet(OKK, String(Date.now())); sinc(); } else if (r !== 'erro') { try { localStorage.removeItem(OKK); } catch (e) {} porta(r); } });
    return true;
  }
  if (!navigator.onLine) return porta('offline');
  view.innerHTML = '<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><p class="meta">Confirmando o acesso…</p></div></div>';
  const r = await roda();
  if (r === 'ok') { lsSet(OKK, String(Date.now())); sinc(); return true; }
  return porta(r);
}

/* ---------- sem internet: o aparelho guarda os arquivos do app (não os dados da conta) ---------- */
if ('serviceWorker' in navigator && window.isSecureContext) addEventListener('load', () => {
  const tinha = !!navigator.serviceWorker.controller; let recarregou = false;
  navigator.serviceWorker.register('sw.js', {scope: './'}).then(reg => {
    const nova = () => aviso('Tem versão nova do Business.', 'Atualizar', 'atualizar');
    if (reg.waiting && navigator.serviceWorker.controller) nova();
    reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) nova(); }); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recarregou || !tinha) return; recarregou = true; location.reload(); });
});

(async function start() {
  load();
  if (!(await acesso())) return;
  render();
})();
})();

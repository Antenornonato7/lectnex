/* Lectnex Business · a página que o cliente abre para aprovar o preço. Sem cadastro, sem login e sem cobrança.
   Mecânico: uma resposta por peça. Encanador, pintor, técnico e costureira: uma resposta para tudo.
   O código do link é sorteado e vem depois do #, então não vai para o servidor do site. Vale 15 dias e pode ser cancelado (migração 0033).
   Mostra só figuras do app, nunca foto do cliente. Nada fica guardado no aparelho dele. */
(function () {
'use strict';
const $ = s => document.querySelector(s), view = $('#view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = c => 'R$\u00A0' + (Math.round(c) / 100).toLocaleString('pt-BR', {minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2});
const p2 = n => String(n).padStart(2, '0'), iso = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), HOJE = iso(new Date()), AMANHA = (() => { const d = new Date(); d.setDate(d.getDate() + 1); return iso(d); })();
const ehDia = d => /^\d{4}-\d{2}-\d{2}$/.test(d || ''), ddmm = d => d.slice(8) + '/' + d.slice(5, 7);
const dia = d => d === HOJE ? 'hoje' : d === AMANHA ? 'amanhã' : ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).getDay()] + ', ' + ddmm(d);
const quando = t => { const d = new Date(t), i = iso(d); return (i === HOJE ? 'hoje' : 'em ' + ddmm(i)) + ', às ' + d.getHours() + ':' + p2(d.getMinutes()); }, mai = t => t.charAt(0).toUpperCase() + t.slice(1);
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {sim: svg('<path d="m4.500 12.800 5 5L19.500 7"/>'), nao: svg('<path d="M6 6l12 12M18 6 6 18"/>'), relogio: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>'), fala: svg('<path d="M12 4c5 0 9 3.200 9 7.300s-4 7.300-9 7.300c-1 0-2-.1-2.900-.4L4.500 20.500l1.200-4C4 15.200 3 13.300 3 11.300 3 7.200 7 4 12 4z"/><path d="M8.500 11.500h.01M12 11.500h.01M15.500 11.500h.01"/>'),
  cal: svg('<rect x="4" y="5.500" width="16" height="14.500" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>'), local: svg('<path d="M12 21c5-5.500 7-9 7-12a7 7 0 0 0-14 0c0 3 2 6.500 7 12z"/><circle cx="12" cy="9" r="2.400"/>'), urgente: svg('<path d="M6 19v-6a6 6 0 0 1 12 0v6M4 19h16M12 3v1.500M4.500 6l1.200 1.200M19.500 6l-1.200 1.200"/>'), ferramenta: svg('<path d="M14.500 6.500a4 4 0 0 1 5-3.800l-2.600 2.600.4 2 2 .4 2.600-2.600a4 4 0 0 1-5.300 4.700L8 18.400A2.300 2.300 0 1 1 4.800 15.200L13.500 7z"/>'),
  engrenagem: svg('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>'), rolo: svg('<rect x="4" y="4" width="14" height="5" rx="1.500"/><path d="M18 6.500h2.500V12H12v3M10.500 15h3v6h-3z"/>'), laco: svg('<path d="M12 9C9 4 4 4 4 8s5 3 8 1zM12 9c3-5 8-5 8-1s-5 3-8 1zM12 9l-4 9M12 9l4 9"/>')};
// a figura de cada profissão: sempre do app
const FIG = {mecanico: () => 'mecanico-carro-no-elevador', encanador: () => 'encanador-sifao-pingando', pintor: () => 'pintor-parede-sendo-pintada', costureira: () => 'costureira-vestido-no-manequim', tecnico: d => /note|comput|pc\b|lapt/i.test(d.oque || '') ? 'tecnico-notebook' : 'tecnico-celular-trincado'};
const PROF = {mecanico: 'Mecânico', encanador: 'Encanador', pintor: 'Pintor', tecnico: 'Assistência técnica', costureira: 'Costureira'}, MOT = ['O preço ficou alto', 'Vou esperar um pouco', 'Já resolvi de outro jeito'];
// dois jeitos de código: #c=uuid (links de antes de 01/2027, em aprovar/) e #22 letras e números (ok/<profissão>/), que é o mesmo uuid em base 62
const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', longo = t => { let n = 0n; for (const c of t) n = n * 62n + BigInt(AZ.indexOf(c)); const h = n.toString(16).padStart(32, '0'); return h.length > 32 ? '' : h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5'); };
const resto = location.hash.slice(1), id = /^[0-9A-Za-z]{22}$/.test(resto) ? longo(resto) : (new URLSearchParams(resto).get('c') || '').toLowerCase();
addEventListener('hashchange', () => location.reload());
const C = window.LX_PRO_CONFIG || {}, sb = window.supabase && C.supabaseUrl ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}}) : null;
let R = null, D = {}, esc1 = [], fase = '', motivo = 0, indo = false;   // esc1 = o que o cliente marcou em cada linha

const de = () => D.de || PROF[D.prof] || 'Lectnex Business', quem = () => (D.nome ? (D.art === 'o' || D.art === 'a' ? D.art + ' ' : '') + D.nome : D.de ? D.de : 'quem mandou'), nome = () => D.para || '';
const falar = () => /^\d{10,11}$/.test(D.fone || '') ? `<a class="bt pri" href="https://wa.me/55${D.fone}" target="_blank" rel="noopener">${IC.fala}<span>Falar com ${esc(quem())}</span></a>` : '';
const cab = () => `<p class="de"><span>${esc(de())}</span></p>`, pe = x => `<p class="pe">${x ? '<b>Nada é cobrado por aqui</b>' : ''}<small>Feito com Lectnex Business</small></p>`;
const foto = () => `<div class="foto"><img src="../img/${(FIG[D.prof] || FIG.mecanico)(D)}.webp" alt="" decoding="async"></div>`, laco = D => D.prof === 'costureira' ? `<i class="laco" aria-hidden="true">${IC.laco}</i>` : '';
const soma = q => D.linhas.reduce((s, l, i) => s + (q(i) ? l[1] : 0), 0);
const fig = l => /^[a-z-]{3,24}$/.test(l[2] || '') ? `<img class="fig f-${l[2]}" src="../img/mecanico-${l[2]}.webp" alt="" decoding="async">` : `<i class="fig">${IC.engrenagem}</i>`;
const linhas = () => `<section class="linhas" aria-label="Preços">${D.linhas.map(l => `<div>${D.prof === 'costureira' ? '' : IC[D.prof === 'encanador' && IC[l[2]] ? l[2] : D.prof === 'pintor' ? 'rolo' : 'ferramenta']}<span>${esc(l[0])}</span><b>${fmt(l[1])}</b></div>`).join('')}</section>`;
const total = (r, v) => `<div class="total"><span>${r}</span><b>${fmt(v)}</b></div>`, ja = () => D.ja ? `<p class="nota">Fora o que você já tinha aprovado: ${fmt(D.ja)}</p>` : '';
const pinta = (cl, a, b, t) => { document.title = t; view.className = D.prof + ' ' + cl; view.innerHTML = `<div class="a">${a}</div><div class="b">${b}</div>`; };
// o dia e a hora, com o jeito de cada profissão
function datas(depois) {
  if (D.prof === 'encanador' && D.hora && ehDia(D.dia) && D.dia >= HOJE) return `<div class="chego${depois ? ' so' : ''}">${IC.relogio}${depois ? '' : `<span>Chego ${esc(dia(D.dia))} às</span>`}<b>${esc(D.hora.replace(/^0/, ''))}</b></div>`;
  if (D.prof === 'costureira') { const p = ehDia(D.prova) && D.prova >= HOJE, e = ehDia(D.entrega);
    return depois ? (p ? `<div class="prova">${IC.cal}<span><small>Sua prova</small><b>${dia(D.prova)}</b></span></div>` : '') + (e ? `<div class="entrega"><span>Entrega</span><b>${dia(D.entrega)}</b></div>` : '') : p || e ? `<div class="datas">${p ? `<div>${IC.cal}<b>Prova</b><span>${dia(D.prova)}</span></div>` : ''}${e ? `<div>${IC.cal}<b>Entrega</b><span>${dia(D.entrega)}</span></div>` : ''}</div>` : ''; }
  if (D.prof === 'pintor' && D.m2) return `<div class="medida"><i style="background:${/^#[0-9A-Fa-f]{6}$/.test(D.cor || '') ? D.cor : '#00704A'}"></i><span><b>${esc(D.m2)} m²</b><small>${esc(D.dem)} ${D.dem === 1 ? 'demão' : 'demãos'}${D.litros ? ` · cerca de ${esc(D.litros)} litros de tinta, por sua conta` : ''}</small></span></div>`;
  if (D.prof === 'tecnico' && ehDia(D.entrega) && D.entrega >= HOJE) return `<div class="chego">${IC.relogio}<span>Fica pronto</span><b class="txt">${dia(D.entrega)}</b></div>`;
  return '';
}
const titulo = () => D.modo === 'peca' || D.prof === 'costureira' ? `<h1>${esc(D.tit)}</h1>` : `<h1>${nome() ? 'Oi, ' + esc(nome()) + '!' : 'Oi!'}</h1><p class="sub">${esc(D.oque)}</p>`;
function aberta() {
  const t = 'Aprovar · ' + de();
  if (D.modo !== 'peca') return pinta('abre', `${cab()}${titulo()}${laco(D)}${foto()}`, `${D.prof === 'costureira' ? '' : datas()}${linhas()}${ja()}${total('Total', soma(() => 1))}${D.prof === 'costureira' ? datas() : ''}<button class="bt sim" data-v="1">${IC.sim}<span>${indo ? 'Enviando…' : 'Aprovo'}</span></button><button class="bt nao" data-v="2">Não quero</button>${pe(1)}`, t);
  const falta = D.linhas.filter((_, i) => !esc1[i]).map(l => l[0]);
  pinta('abre', `${cab()}${titulo()}${foto()}`, `<h2>O que precisa trocar</h2>${D.linhas.map((l, i) => `<section class="peca" aria-label="${esc(l[0])}"><div>${fig(l)}<span><b>${esc(l[0])}</b><strong>${fmt(l[1])}</strong></span></div><div class="dois">${[[1, 'sim', 'Aprovo'], [2, 'nao', 'Não quero']].map(x => `<button class="${x[1]}" data-i="${i}" data-v="${x[0]}" aria-pressed="${esc1[i] === x[0]}">${esc1[i] === x[0] ? IC[x[1]] : ''}${x[2]}</button>`).join('')}</div></section>`).join('')}${ja()}${total('Você aprova', soma(i => esc1[i] === 1))}
    <button class="bt env" id="enviar"${indo ? ' disabled' : ''}>${indo ? 'Enviando…' : 'Enviar resposta'}</button><p class="nota" id="falta">${falta.length ? 'Falta responder: ' + esc(falta.slice(0, 3).join(', ')) + (falta.length > 3 ? ' e mais ' + (falta.length - 3) : '') : ''}</p>${pe(1)}`, t);
}
// tocou em "Não quero": confirma antes de mandar, e pode dizer o motivo
function confirma() {
  pinta('naoq', `${cab()}<i class="bola x">${IC.nao}</i><h1>Não quer fazer agora?</h1><p class="sub">${esc(D.modo === 'peca' || D.prof === 'costureira' ? D.tit : D.oque)}, ${fmt(soma(() => 1))}</p>`,
    `<h2>Quer dizer o motivo?</h2><div class="mot" role="group" aria-label="Motivo">${MOT.map((m, i) => `<button data-m="${i + 1}" aria-pressed="${motivo === i + 1}">${esc(m)}${motivo === i + 1 ? IC.sim : ''}</button>`).join('')}</div><p class="nota">Só se quiser. Ajuda ${esc(quem())} a te responder melhor.</p>
    <button class="bt env" id="recusar"${indo ? ' disabled' : ''}>${indo ? 'Enviando…' : 'Enviar: não quero'}</button><button class="bt nao" id="voltar">Voltar para os preços</button>${pe(1)}`, 'Não quero · ' + de());
}
function respondida() {
  const r = R.resposta || [], v = soma(i => r[i] === 1), q = quando(R.respondido_em), novo = R.novo ? `<p class="aviso2">${esc(mai(quem()))} já mandou um preço novo em outro link. Esta resposta continua guardada.</p>` : '', hora = `<p class="quando">Resposta enviada ${q}</p>`;
  const pecas = () => `<section class="resp" aria-label="Sua resposta">${D.linhas.map((l, i) => `<div>${fig(l)}<span><b>${esc(l[0])}</b><strong>${fmt(l[1])}</strong></span><em class="${r[i] === 1 ? 'ok' : ''}">${r[i] === 1 ? 'Aprovado' : 'Não quero'}</em></div>`).join('')}</section>`, t = (v ? 'Aprovado' : 'Resposta enviada') + ' · ' + de();
  if (!v) return pinta('fimnao', `${cab()}<i class="bola x">${IC.nao}</i><h1>Tudo bem${nome() ? ', ' + esc(nome()) : ''}</h1><p class="sub">${esc(mai(quem()))} já sabe que você não quer</p>`,
    `${D.modo === 'peca' ? pecas() : linhas()}<div class="nada"><b>Nada foi aprovado</b><span>Nenhum serviço vai ser feito nem cobrado.</span></div>${R.motivo ? `<p class="nota">Motivo: ${esc((MOT[R.motivo - 1] || '').toLowerCase())}</p>` : ''}${hora}${novo}${falar() ? '<p class="mudou">Mudou de ideia?</p>' + falar() : ''}${pe()}`, t);
  if (D.modo === 'peca') return pinta('feito', `${cab()}<i class="bola">${IC.sim}</i><h1>Resposta enviada</h1><p class="sub">${D.art === 'a' ? 'Obrigada' : 'Obrigado'}${nome() ? ', ' + esc(nome()) : ''}!</p>${foto()}`, `${pecas()}${total('Você aprovou', v)}<p class="quando">${IC.relogio}${mai(q)}</p>${novo}${falar()}${pe()}`, t);
  const ola = `<h1>Aprovado${nome() ? ', ' + esc(nome()) : ''}!</h1>`;
  if (D.prof === 'costureira') return pinta('feito', `${cab()}<i class="bola">${IC.sim}</i>${ola}${laco(D)}<div class="lado">${foto()}<p><span>Você aprovou</span><b>${fmt(v)}</b></p></div>`, `${datas(1)}${hora}${novo}${falar()}${pe()}`, t);
  const vem = D.prof === 'encanador' && D.hora && ehDia(D.dia) && D.dia >= HOJE ? mai(quem()) + ' chega ' + dia(D.dia) : mai(quem()) + ' já pode ' + ({pintor: 'pintar', tecnico: 'consertar'}[D.prof] || 'fazer');
  pinta('feito sem', `${cab()}<i class="bola">${IC.sim}</i>${ola}<p class="sub">${esc(vem)}</p>`, `${datas(1)}${linhas()}${total('Você aprovou', v)}${hora}${novo}${falar()}${pe()}`, t);
}
const FECHADO = {vencido: ['Este link venceu', 'O preço valia por 15 dias. Peça um link novo.'], cancelado: ['Este link foi cancelado', 'Não precisa responder por aqui.'], trocado: ['Este preço mudou', 'Já existe um link mais novo. Responda por ele.']};
function tela() { const f = R && FECHADO[R.estado]; if (f) return pinta('fim', `${cab()}<i class="bola x">${IC.relogio}</i><h1>${f[0]}</h1><p class="sub">${f[1]}</p>`, falar() + pe(), f[0]); if (R.estado === 'respondido') return respondida(); fase === 'nao' ? confirma() : aberta(); }
const cheia = (t, m) => { document.title = t; view.className = ''; view.innerHTML = `<section class="fim"><h1>${esc(t)}</h1><p class="sub">${esc(m)}</p></section>`; };
const sobe = () => { scrollTo(0, 0); const h = $('h1'); if (h) { h.tabIndex = -1; h.focus({preventScroll: true}); } };
function aviso(t) { document.querySelectorAll('.aviso').forEach(x => x.remove()); const a = document.createElement('div'); a.className = 'aviso'; a.setAttribute('role', 'status'); a.textContent = t; document.body.appendChild(a); setTimeout(() => a.remove(), 4500); }
async function envia(r, m) {
  if (indo) return; indo = true; tela();
  try { const {data, error} = await sb.rpc('lx_aprovacao_responder', {p_id: id, p_resp: r, p_motivo: m || null}); if (error || !data) throw error || new Error('vazio'); R = data; D = data.dados; indo = false; tela(); sobe(); }
  catch (e) { indo = false; tela(); aviso('Não consegui enviar agora. Confira a internet e toque de novo.'); }
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !R || indo) return; const d = b.dataset, y = scrollY, foca = s => { scrollTo(0, y); const e = $(s); if (e) e.focus({preventScroll: true}); };
  if (d.m) { motivo = motivo === +d.m ? 0 : +d.m; tela(); return foca(`[data-m="${d.m}"]`); }
  if (b.id === 'voltar') { fase = ''; motivo = 0; tela(); return sobe(); }
  if (b.id === 'recusar') return envia(D.linhas.map(() => 2), motivo);
  if (b.id === 'enviar') { const k = D.linhas.findIndex((_, i) => !esc1[i]); if (k >= 0) { const e = document.querySelectorAll('.peca')[k]; e.scrollIntoView({block: 'center'}); e.querySelector('button').focus({preventScroll: true}); return aviso('Escolha: ' + D.linhas[k][0] + '.'); } if (esc1.every(x => x === 2)) { fase = 'nao'; tela(); return sobe(); } return envia(esc1); }
  if (d.i) { esc1[+d.i] = +d.v; tela(); return foca(`[data-i="${d.i}"][data-v="${d.v}"]`); }
  if (d.v === '1') return envia(D.linhas.map(() => 1));
  if (d.v === '2') { fase = 'nao'; tela(); sobe(); }
});
(async function () {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return cheia('Link incompleto', 'Volte ao WhatsApp e toque no endereço escrito na mensagem. Se não abrir, peça outro link.');
  if (!sb) return cheia('Não abriu', 'Confira a internet e abra o link de novo.');
  try { const {data, error} = await sb.rpc('lx_aprovacao_ver', {p_id: id}); if (error) throw error; if (!data || !data.dados) return cheia('Este link não vale mais', 'Peça um link novo para quem enviou.'); R = data; D = data.dados; }
  catch (e) { return cheia('Não abriu', 'Confira a internet e abra o link de novo.'); }
  tela(); const m = $('meta[name=theme-color]'); if (m) m.content = getComputedStyle(view).getPropertyValue('--fundo').trim() || '#FFFFFF';
})();
})();

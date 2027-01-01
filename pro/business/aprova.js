/* Lectnex Business · link de aprovação: mecânico, encanador, pintor, técnico e costureira.
   O profissional manda os preços por um link; o cliente abre ok/<profissão>/ (a tela de aprovar/, com o cartão do WhatsApp), sem cadastro, e toca em "Aprovo" ou "Não quero".
   A resposta aparece no topo da tela do trabalho. O link vale 15 dias, mostra só aquele trabalho e pode ser cancelado.
   Mudou preço, peça ou dia depois de mandar: o link antigo para de valer e sai outro. A resposta que já veio fica guardada em t.aps.
   No trabalho: apr = o link aberto {v, id, env, k}; apv = última versão; aps = respostas [{v, em, l: [[nome, centavos, 1 sim | 2 não]], m}].
   No banco: business_aprovacoes (migração 0033). Sem ela, ou sem internet, sai a mensagem de sempre, que pede o SIM na conversa. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, hoje} = U, {so, lerTel, telTxt, zap} = L.mods.receber.u, K = L.mods.caras.u.kit, {pri, primeiro} = K;
const N = L.nova, T = L.mods.trabalho.u, {W, esp, sim, muda, fig, pedeTxt} = T, {st, c, T1, TEL, seg, dentro, salvar, sec, vai, doId, manda, abre, volta, falta, msgBloco, limpo} = N;
const DIAS = 15, MOT = ['o preço ficou alto', 'vai esperar um pouco', 'já resolveu de outro jeito'];
const eu = f => itens.pega('eu-' + f.id), pend = t => t.linhas.filter(x => !x.s), ddmm = d => d.slice(8, 10) + '/' + d.slice(5, 7), p2 = n => String(n).padStart(2, '0');
const quandoFoi = t => { const d = new Date(t), i = U.iso(d); return (i === hoje() ? 'Hoje' : p2(d.getDate()) + '/' + p2(d.getMonth() + 1)) + ', às ' + d.getHours() + ':' + p2(d.getMinutes()); };
const vence = a => { const d = new Date(a.env); d.setDate(d.getDate() + DIAS); return d; }, endereco = (f, a) => new URL('../../ok/' + f.id + '/#' + curto(a.id), location.origin + location.pathname).href;   // depois do #: o código não vai para o servidor do site
// o mesmo código sorteado, em 22 letras e números (base 62). Sem _ nem -, que o WhatsApp pode ler como itálico ou cortar no fim. Quem desfaz é o aprovar.js
const AZ = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'; function curto(id) { let n = BigInt('0x' + id.replace(/-/g, '')), s = ''; for (let i = 0; i < 22; i++) { s = AZ[Number(n % 62n)] + s; n /= 62n; } return s; }
// o que o cliente vê: só este trabalho, só o primeiro nome, só o que espera resposta. Nenhuma foto e nenhum telefone dele
function dados(f, t) { const d = {v: 1, prof: f.id, modo: f.id === 'mecanico' ? 'peca' : 'tudo', para: primeiro(t.nome), tit: W[f.id].tit(t), oque: t.oque, ja: sim(t), linhas: pend(t).slice(0, 30).map(x => [x.n, x.v, fig(f, x.n)])};
  if (f.id === 'encanador') { d.dia = t.dia || ''; d.hora = t.hora || ''; } if (f.id === 'costureira') { d.prova = t.prova || ''; d.entrega = t.para || ''; } if (f.id === 'tecnico') d.entrega = t.para || '';
  if (f.id === 'pintor') { d.oque = 'Pintura: ' + t.oque.toLowerCase(); d.m2 = N.br(t.m2); d.dem = t.dem; d.cor = t.cor; d.litros = N.br(T.litros(t)); } return d; }
const chave = (f, t) => { const s = JSON.stringify(dados(f, t)); let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; };
const aberto = (f, t) => !!(t.apr && t.st !== 'e' && esp(t) && vence(t.apr) > new Date() && t.apr.k === chave(f, t)), ult = t => (t.aps || []).slice(-1)[0] || null;
const texto = (f, t) => pedeTxt(f, t, aberto(f, t) ? '\nAbra, confira e toque em "Aprovo" ou "Não quero":\n' + endereco(f, t.apr) + '\nO link vale até ' + ddmm(U.iso(vence(t.apr))) + '.' : '');

/* ---------- a resposta no topo da tela ---------- */
const ganho = (r, q) => r.l.filter(x => x[2] === q).reduce((s, x) => s + x[1], 0), frase = (t, r) => primeiro(t.nome) + (!r.l.some(x => x[2] === 2) ? ' aprovou' : !r.l.some(x => x[2] === 1) ? ' não quis' : ' respondeu');
const mostra = t => { const r = ult(t); return r && !esp(t) && t.st !== 'e' && t.st !== 'p' ? r : null; };
const banda = t => { const r = mostra(t), nao = r && !r.l.some(x => x[2] === 1); return r ? `<button class="nv-resp${nao ? ' nao' : ''}" data-a="nvVai" data-t="trab"${doId(t.id)}><svg class="cx-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${nao ? 'M6 6l12 12M18 6 6 18' : 'm4.500 12.800 5 5L19.500 7'}"/></svg><span><b>${esc(frase(t, r))}</b><small>${quandoFoi(r.em)}${r.m ? '<br>Motivo: ' + MOT[r.m - 1] : ''}</small></span></button>` : ''; };
const guardadas = t => (t.aps || []).slice().reverse().map(r => `<div class="nv-guard"><b>${quandoFoi(r.em)}</b>${r.l.map(x => `<p><span>${esc(x[0])}</span><span>${fmt(x[1])} · ${x[2] === 1 ? 'aprovado' : 'não quis'}</span></p>`).join('')}${r.m ? `<small>Motivo: ${MOT[r.m - 1]}</small>` : ''}</div>`).join('');

/* ---------- a conta ---------- */
const pronta = () => { const b = L.banco(); return b && navigator.onLine && !L.VER ? b : null; }, tab = b => b.sb.from('business_aprovacoes');
let indo = '';
async function gerar(f, id) {
  const b = pronta(), t = itens.pega(id), e = eu(f), s = st(); if (s.tela !== 'pedir' || s.id !== id || !b || !t || !e || indo || !esp(t) || aberto(f, t)) return; indo = id; let ok = false;
  try { const env = new Date().toISOString(), k = chave(f, t), d = Object.assign(dados(f, t), {de: e.de, nome: e.nome, art: e.art, fone: e.tel}); let v = (t.apv || 0) + 1, r = await tab(b).insert({ref: t.id, versao: v, dados: d}).select('id').single();
    if (r.error && r.error.code === '23505') { const x = await tab(b).select('versao').eq('ref', t.id).eq('user_id', b.uid); v = Math.max(v, ...(x.data || []).map(y => y.versao)) + 1; r = await tab(b).insert({ref: t.id, versao: v, dados: d}).select('id').single(); }
    if (!r.error && r.data && r.data.id && itens.pega(id)) { muda(t, {apr: {v, id: r.data.id, env, k}, apv: v}); ok = true; }
  } catch (_) {}
  indo = ''; if (s.tela === 'pedir' && s.id === id) { s.sem = !ok; K.redesenha(); }
}
const fecha = (b, t) => tab(b).update({cancelado_em: new Date().toISOString()}).eq('id', t.apr.id).eq('user_id', b.uid);
let lendo = false;
async function confere(avisa) {
  const b = pronta(), com = itens.lista('trab').filter(t => t.apr); if (!b) { if (avisa) L.aviso('Sem internet agora.'); return; } if (!com.length || lendo) return; lendo = true; let novas = [], erro = false;
  try { const {data, error} = await tab(b).select('id,ref,versao,dados,resposta,motivo,respondido_em').eq('user_id', b.uid).in('ref', com.map(t => t.id)); if (error || !data) throw error || new Error('vazio');
    data.filter(r => r.respondido_em && r.resposta).sort((x, y) => x.versao - y.versao).forEach(r => { const t = itens.pega(r.ref); if (!t || !t.apr || (t.aps || []).some(x => x.v === r.versao)) return;
      const l = r.dados.linhas.map((x, i) => [x[0], x[1], r.resposta[i]]), sobra = l.slice();   // só vale para a linha com o mesmo nome e o mesmo preço
      const linhas = t.linhas.map(x => { const k = x.s ? -1 : sobra.findIndex(y => y[0] === x.n && y[1] === x.v); return k < 0 ? x : Object.assign({}, x, {s: sobra.splice(k, 1)[0][2]}); });
      muda(t, {linhas, aps: (t.aps || []).concat([{v: r.versao, em: r.respondido_em, l, m: r.motivo || 0}]).slice(-10), apr: t.apr.v === r.versao ? null : t.apr}); novas.push(t.id); });
    // mudou depois de mandar, ou já foi entregue: o link antigo para de valer
    for (const x of com) { const t = itens.pega(x.id), f = t && L.F.find(y => y.id === t.prof); if (t && t.apr && f && !aberto(f, t)) { const r = vence(t.apr) <= new Date() ? {} : await fecha(b, t); if (!r.error) muda(itens.pega(t.id), {apr: null}); } }
  } catch (_) { erro = true; }
  lendo = false; if (!novas.length) { if (avisa) L.aviso(erro ? 'Não consegui falar com a conta agora.' : 'Ainda não respondeu.'); return; }
  const t = itens.pega(novas[novas.length - 1]), r = ult(t), f = L.ficha(), s = st(), v = ganho(r, 1); novas.forEach(id => { const y = itens.pega(id); s.sel[y.prof] = id; });
  if (!ui.ocupado && !ui.folha) { if (f && f.id === t.prof && ui.tab === 0 && (!s.tela || (s.tela === 'pedir' && s.id === t.id))) volta(); else K.redesenha(); }
  L.aviso(frase(t, r) + (v ? ': ' + fmt(v) + (ganho(r, 2) ? ' aprovado' : '') : '') + '.');
}
[2500, 9000].forEach(ms => setTimeout(() => confere(false), ms)); setInterval(() => { if (!document.hidden) confere(false); }, 12000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(false); }); addEventListener('online', () => confere(false));

/* ---------- mandar ---------- */
const euForm = f => { const e = eu(f) || {}, a = L.S.assina || (L.S.pix ? L.S.pix.nome : '') || ''; return {de: e.de || a, nome: e.nome || '', art: e.art || '', tel: e.tel ? telTxt(e.tel) : ''}; };
const euTela = (f, s, t) => { const o = s.form, n = so(o.nome, 20) || 'Beto'; return dentro(f, {va: 'nvVai', vx: vai('trab', doId(t.id)), vt: W[f.id].tit(t), rot: 'O link de aprovação', num: 'Como você aparece?', sub: 'Só na primeira vez.', corpo: `<section class="cartao" aria-label="Como você aparece">${c('de', 'Nome do seu negócio', o.de, {txt: 1, ex: {mecanico: 'Oficina do Beto', costureira: 'Ateliê da Rosa', encanador: 'Paulo Encanador', pintor: 'Davi Pinturas', tecnico: 'Ivo Celulares'}[f.id]})}${c('nome', 'Como o cliente te chama', o.nome, T1)}<p class="rotulo">Falar com…</p>${seg('art', [['o', 'o ' + n], ['a', 'a ' + n], ['', n]], o.art)}${c('tel', 'Seu WhatsApp, para o botão Falar', o.tel, Object.assign({}, TEL, {fim: 1, dica: 'O cliente vê este número no link. Deixe vazio para não ter o botão.'}))}</section>`, pri: salvar('Continuar')}); };
const euSalva = (f, s, o, t) => { const de = so(o.de, 40), nome = so(o.nome, 20), tel = lerTel(o.tel); if (!de) return falta('de', 'Diga o nome do seu negócio, ou o seu.'); if (tel === null) return falta('tel', 'WhatsApp com DDD: 10 ou 11 números.'); itens.poe('eu-' + f.id, 'eu', {id: 'eu-' + f.id, prof: f.id, de, nome, art: nome ? o.art : '', tel: tel || ''}); if (t.apr) muda(t, {apr: Object.assign({}, t.apr, {k: ''})}); abre('pedir', t.id, null); };
N.T.eu = {form: euForm, tela: (f, s) => euTela(f, s, itens.pega(s.id))}; N.SALVA.eu = N.SALVA.pedir = euSalva;
const fotoBloco = T.fotoAntes;
N.T.pedir = {form: f => (st().sem = st().canc = false, 0) || eu(f) || !pronta() ? null : euForm(f), tela: (f, s) => { const t = itens.pega(s.id); if (s.form) return euTela(f, s, t);
  const ab = aberto(f, t), b = pronta(), faz = !ab && b && !s.sem && esp(t); if (faz && indo !== t.id) setTimeout(() => gerar(f, t.id), 0);
  const m = texto(f, t), cab = {va: 'nvVai', vx: vai('trab', doId(t.id)), vt: W[f.id].tit(t), rot: 'Pedir o sim', num: fmt(esp(t))};
  if (faz) return dentro(f, Object.assign(cab, {sub: 'Preparando o link…', corpo: fotoBloco(f, t), pri: '<button class="pri" disabled>Preparando o link…</button>'}));
  const link = ab ? `<section class="cartao" aria-label="Link"><h2>O link</h2><p>Vale até ${ddmm(U.iso(vence(t.apr)))}. A resposta aparece aqui sozinha.</p>${sec('apConfere', 'Ver se já respondeu')}${s.canc ? `<p class="peq nota">Quem abrir vai ver que o link não vale mais.</p>${sec('apCancelaSim', 'Sim, cancelar o link')}${sec('apCancelaNao', 'Não cancelar')}` : sec('apCancela', 'Cancelar o link')}${sec('nvVai', 'Mudar como você aparece', vai('eu', doId(t.id)))}</section>` : `<section class="cartao" aria-label="Sem link"><p>${navigator.onLine ? 'O link não saiu agora.' : 'Sem internet, o link não sai.'} A mensagem vai do jeito antigo: o cliente responde SIM na conversa.</p>${b ? sec('apDeNovo', 'Tentar o link de novo') : ''}</section>`;
  return dentro(f, Object.assign(cab, {sub: ab ? 'O cliente abre o link e responde com um toque.' : 'Confira e mande. O sim chega no seu WhatsApp.', corpo: `${msgBloco(m)}${link}${fotoBloco(f, t)}`, pri: manda(t.tel, m, 'Mandar no WhatsApp')})); }};
Object.assign(A, {
  apConfere: () => confere(true), apDeNovo: () => { st().sem = false; K.redesenha(); },
  apCancela: () => { st().canc = true; K.redesenha(); }, apCancelaNao: () => { st().canc = false; K.redesenha(); },
  apCancelaSim: async () => { const b = pronta(), t = itens.pega(st().id); if (!t || !t.apr) return; if (!b) return L.aviso('Para cancelar o link é preciso internet.'); await confere(false); const x = itens.pega(t.id); if (!x.apr) return;   // pode ter respondido neste minuto
    try { const r = await fecha(b, x); if (r.error) throw r.error; st().canc = false; abre('trab', t.id, {ln: '', lv: ''}); muda(itens.pega(t.id), {apr: null}); L.aviso('Link cancelado. Quem abrir vê que não vale mais.'); } catch (_) { L.aviso('Não consegui cancelar agora. Tente de novo.'); } }
});
/* ---------- mudar o preço de uma linha: a resposta antiga fica guardada e o preço novo pede outra ---------- */
N.T.linha = {form: (f, t, d) => ({i: +d.i, n: t.linhas[+d.i].n, v: U.txtDin(t.linhas[+d.i].v)}), tela: (f, s) => { const t = itens.pega(s.id), x = t.linhas[s.form.i]; return dentro(f, {va: 'nvVai', vx: vai('trab', doId(t.id)), vt: W[f.id].tit(t), rot: 'Mudar o preço', num: x.n, sub: 'hoje está ' + fmt(x.v), corpo: `<section class="cartao" aria-label="Preço">${c('n', W[f.id].linha, s.form.n, T1)}${c('v', 'Preço novo', s.form.v, Object.assign({fim: 1}, N.DIN))}${x.s === 1 ? '<p class="peq nota">O cliente já aprovou o preço de antes. Ele fica guardado, e o preço novo precisa de outro sim.</p>' : ''}</section>`, pri: salvar('Guardar o preço')}); }};
N.SALVA.linha = (f, s, o, t) => { const n = so(o.n, 50), v = U.lerDin(o.v), x = t.linhas[o.i]; if (!n) return falta('n', 'Diga o que é.'); if (!v) return falta('v', 'Diga o preço.'); const mudou = x.v !== v || x.n !== n; if (mudou) muda(t, {linhas: t.linhas.map((y, k) => k === o.i ? {n, v, s: 0} : y)}); abre('trab', t.id, {ln: '', lv: ''}); if (mudou) { L.aviso('Preço guardado. Falta mandar para o cliente.'); confere(false); } };
async function apaga(t) { const b = pronta(); if (b && t.apv) try { await tab(b).delete().eq('ref', t.id).eq('user_id', b.uid); } catch (_) {} }
N.apr = {aberto, banda, mostra, guardadas, texto, apaga, frase, falar: (f, t) => t.tel ? `<a class="sec larga" href="${esc(zap(t.tel, limpo('Oi, ' + primeiro(t.nome) + '! Vi a sua resposta sobre ' + (t.oque || '').toLowerCase() + '. Podemos conversar?')))}" target="_blank" rel="noopener">Falar com ${esc(primeiro(t.nome))}</a>` : ''};
return {nome: 'aprova', u: {confere}};
});

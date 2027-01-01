/* Lectnex Business · Extrato do banco: a pessoa baixa o extrato (OFX ou CSV) no app do banco e escolhe o arquivo aqui.
   Nunca pede senha de banco nem do gov.br. O arquivo é lido neste aparelho e não é guardado nem enviado: para a conta vão
   só os totais de cada dia que a pessoa confirmar (os mesmos três campos do Fechar o dia).
   "Casa ou trabalho?": o que o app não reconhece, pergunta uma vez; a resposta fica neste aparelho e, da próxima vez, separa sozinho.
   Neste aparelho (localStorage 'lectnexbusiness.banco'): {v: 1, r: {descrição sem números: 't' trabalho | 'c' casa}}. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, hoje, ehData, diaCurto, idDia, deISO, iso} = U, {so} = L.mods.receber.u;
const CHAVE = 'lectnexbusiness.banco';
const st = () => ui.ext || (ui.ext = {tela: '', l: [], i: 0, dia: null, fora: {}, nome: ''});
const topo = () => { const m = L.$('main'); if (m) m.scrollTop = 0; };
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const regras = () => { try { const x = JSON.parse(localStorage.getItem(CHAVE) || '{}'); return x && x.r && typeof x.r === 'object' ? x.r : {}; } catch (e) { return {}; } };
const aprende = (k, v) => { if (!k || L.VER) return; const r = regras(); r[k] = v; const ks = Object.keys(r); if (ks.length > 600) delete r[ks[0]]; try { localStorage.setItem(CHAVE, JSON.stringify({v: 1, r})); } catch (e) {} };

/* ---------- ler o arquivo ---------- */
const sem = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// a descrição sem números de documento, conta ou cartão: nada disso aparece nem é guardado
const limpa = t => so(String(t || '').replace(/[*•xX]{2,}[\d.\-\/*•xX]*/g, ' ').replace(/[•*]+/g, ' ').replace(/\d[\d.\-\/]{3,}\d/g, ' ').replace(/\d{4,}/g, ' ').replace(/(\s[\-.:])+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-:.]+|[\s\-:.]+$/g, ''), 60);
const chave = t => sem(t).replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
function numero(t) { t = String(t == null ? '' : t).replace(/[R$\s"]/g, ''); if (!t) return null; let neg = /^-|-$|^\(.*\)$|D$/i.test(t); t = t.replace(/[()\-+]|[CD]$/gi, '');
  if (t.includes(',') && t.includes('.')) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (t.includes(',')) t = t.replace(',', '.'); else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return null; const c = Math.round(parseFloat(t) * 100); return neg ? -c : c; }
function data(t) { t = String(t || '').trim(); let m = t.match(/^(\d{2})[\/.\-](\d{2})[\/.\-](\d{4})/); if (m) return m[3] + '-' + m[2] + '-' + m[1]; m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = t.match(/^(\d{2})[\/.\-](\d{2})[\/.\-](\d{2})$/); return m ? '20' + m[3] + '-' + m[2] + '-' + m[1] : ''; }
function ofx(t) { const out = [];
  t.split(/<STMTTRN>/i).slice(1).forEach(b => { b = b.split(/<\/STMTTRN>/i)[0]; const g = tag => { const m = b.match(new RegExp('<' + tag + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
    out.push({dia: data(g('DTPOSTED')), v: numero(g('TRNAMT')), txt: [g('MEMO'), g('NAME')].filter(Boolean).join(' ')}); });
  return out; }
function csv(t) {
  const linhas = t.split(/\r?\n/).filter(l => l.trim()), sep = [';', '\t', ','].map(s => [s, linhas.slice(0, 8).reduce((n, l) => n + l.split(s).length - 1, 0)]).sort((a, b) => b[1] - a[1])[0][0];
  const corta = l => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { c += '"'; i++; } else q = !q; } else if (ch === sep && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map(x => x.trim()); };
  const tab = linhas.map(corta), hi = tab.findIndex(r => r.some(c => /^data/.test(sem(c))) && r.some(c => /valor|credito|debito|entrada|saida/.test(sem(c)))), out = [];
  let cd = -1, cv = -1, cc = -1, cb = -1, ct = [], cs = -1;
  if (hi >= 0) { const h = tab[hi].map(sem); cd = h.findIndex(c => /^data/.test(c)); cv = h.findIndex(c => /^valor/.test(c)); cc = h.findIndex(c => /credito|entrada/.test(c) && !/deb/.test(c)); cb = h.findIndex(c => /debito|saida/.test(c) && !/cred/.test(c));
    cs = h.findIndex(c => /^tipo|natureza|d\/c|deb\.?\/cred|cred\.?\/deb/.test(c)); ct = h.map((c, i) => /historico|descri|lancamento|detalhe|estabelecimento|memo|titulo|favorecido|nome/.test(c) && !/^data/.test(c) ? i : -1).filter(i => i >= 0); }
  else { const r = tab.find(x => x.some(c => data(c))) || []; cd = r.findIndex(c => data(c)); cv = r.map((c, i) => i !== cd && numero(c) !== null && /[.,]\d{2}\D*$/.test(c) ? i : -1).filter(i => i >= 0)[0]; if (cv == null) cv = -1; ct = r.map((c, i) => i !== cd && i !== cv && /[a-zA-Z]{3}/.test(c) ? i : -1).filter(i => i >= 0); }
  tab.slice(hi + 1).forEach(r => { const dia = data(r[cd]); if (!dia) return; let v = cv >= 0 ? numero(r[cv]) : null;
    if (v === null && (cc >= 0 || cb >= 0)) { const e = cc >= 0 ? numero(r[cc]) : null, s = cb >= 0 ? numero(r[cb]) : null; v = e ? Math.abs(e) : s ? -Math.abs(s) : null; }
    if (v !== null && cs >= 0 && /^d/i.test(r[cs] || '')) v = -Math.abs(v);
    out.push({dia, v, txt: ct.map(i => r[i]).filter(Boolean).join(' ')}); });
  return out; }
function ler(buf, nome) { let t; try { t = new TextDecoder('utf-8', {fatal: true}).decode(buf); } catch (e) { t = new TextDecoder('windows-1252').decode(buf); }
  const cedo = iso(new Date(Date.now() - 400 * 864e5)), l = (/<OFX>|<STMTTRN>/i.test(t) ? ofx(t) : csv(t));
  return l.filter(x => ehData(x.dia) && x.dia <= hoje() && x.dia >= cedo && x.v && Math.abs(x.v) < 1e9 && !/^saldo|s a l d o|saldo (anterior|do dia|final|disponivel)/.test(sem(x.txt))).slice(0, 1500).map((x, i) => ({i, dia: x.dia, v: x.v, txt: limpa(x.txt) || (x.v > 0 ? 'Entrada' : 'Saída'), k: chave(limpa(x.txt))})); }

/* ---------- separar sozinho ---------- */
const CASA = /supermerc|mercado(?! ?pago)|farmac|drogar|netflix|spotify|aluguel|condomin|energia|enel|cpfl|cemig|light |sabesp|copasa|saneamento|internet|vivo|claro|tim |oi |escola|faculdade|fatura|cartao de credito|saque|padaria|restaurante|lanch|burger|pizza|cinema|academia|plano de saude|unimed|emprestimo|financiamento imob|poupanca|aplicacao|resgate|rendimento|investiment|cdb|tesouro|salario|estorno|iof|tarifa|anuidade/;
const IMPOSTO = /\bdas\b|simples nacional|\binss\b|\bmei\b|darf|receita federal|\bgps\b|\biss\b/;
const ENTRA = /pix receb|receb.* pix|cred(ito)? pix|pix cred|pix rem|\brem[:.]|transf.* receb|ted receb|doc receb|credito em conta|deposito|uber|\b99\b|ifood|rappi|loggi|lalamove|stone|pagseguro|pagbank|mercado ?pago|cielo|sumup|infinitepay|\bton\b|getnet|rede |venda|recebimento/;
const GRUPO = {mecanico: 'obra', pintor: 'obra', encanador: 'obra', ar: 'obra', tecnico: 'obra', sobrancelha: 'beleza', costureira: 'loja', cosmeticos: 'loja', cuidador: 'limpa', personal: 'aula', motorista: 'roda', entregador: 'roda', frete: 'roda', pedreiro: 'obra', eletricista: 'obra', marmita: 'cozinha', confeitaria: 'cozinha', salgados: 'cozinha', lanches: 'cozinha', cabeleireiro: 'beleza', barbeiro: 'beleza', manicure: 'beleza', esteticista: 'beleza', diarista: 'limpa', roupas: 'loja', professor: 'aula'};
const TRAB = {roda: /posto|combust|gasolin|etanol|ipiranga|shell|petrobras|\bbr\b|ale |pedagio|sem parar|veloe|conectcar|estacion|oficina|auto ?pecas|pneu|borrach|lava ?(jato|rapido)|lavagem|mecanic|oleo|moto ?pecas|seguro auto|ipva|licenciamento|detran/,
  obra: /leroy|telhanorte|c&c|material|constru|eletric|ferrag|ferrament|tintas|madeir|hidraul|deposito de|casa do construtor|loja do mecanico/,
  cozinha: /atacad|assai|makro|hortifrut|sacolao|acougue|embalag|descartav|gas |ultragaz|liquigas|distribuidora|ceasa/,
  beleza: /cosmetic|beleza|ikesaki|perfumar|salao|barbear|esmalt|estetic|dermo/, limpa: /limpeza|produtos de limp|onibus|metro|bilhete|top |sptrans/, loja: /confec|atacado|bras|tecido|fornecedor|sacola|embalag|correios|frete|transportadora/, aula: /livrar|papelar|apostila|zoom|google|canva|material didat/};
// 't' trabalho, 'c' casa, 'i' imposto (já está no que se guarda por dia), '' não sei: perguntar
function palpite(f, x, r) { if (r[x.k]) return r[x.k]; const d = sem(x.txt);
  if (IMPOSTO.test(d) && x.v < 0) return 'i';
  if (x.v > 0) return /rendimento|resgate|estorno|salario|devolu|aplicacao|poupanca/.test(d) ? 'c' : ENTRA.test(d) ? 't' : '';
  const g = TRAB[GRUPO[f.id]]; if (g && g.test(d)) return 't'; return CASA.test(d) ? 'c' : ''; }
const porDia = (f, l) => { const m = {}; l.filter(x => x.q === 't').forEach(x => { const d = m[x.dia] || (m[x.dia] = {dia: x.dia, ent: 0, gas: 0, n: 0}); if (x.v > 0) d.ent += x.v; else d.gas -= x.v; d.n++; });
  return Object.values(m).sort((a, b) => a.dia < b.dia ? 1 : -1).map(d => Object.assign(d, {ja: !!itens.pega(idDia(f, d.dia))})); };
const sinal = v => (v > 0 ? '+ ' : '− ') + fmt(Math.abs(v));

/* ---------- telas ---------- */
const volta = f => `<button class="volta" data-a="extSair">‹ ${esc(f.menu[f.din.tab][0])}</button>`;
function aviso(f) { const s = st();
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Extrato do banco</p><p class="num txt">Sem senha</p><p class="sub">Você baixa o extrato no app do seu banco e escolhe o arquivo aqui.</p>`,
    corpo: `<div class="lado">${s.erro ? `<section class="cartao" aria-label="Não deu certo"><p class="estado">${esc(s.erro)}</p></section>` : ''}<section class="cartao seguro" aria-label="Segurança"><h2>${svg('cadeado', 'ic24')} O Lectnex nunca pede a senha do banco</h2><p>Nem a do gov.br. Se alguma tela pedir, não é o Lectnex.</p>
        <p class="peq nota">O arquivo é lido neste aparelho e não sai dele. Para a sua conta vão só os totais de cada dia que você confirmar.</p></section>
      <section class="cartao" aria-label="Como fazer"><h2>Como fazer</h2><ol class="passos"><li>No app do banco, abra o <b>Extrato</b> e toque em <b>Exportar</b> ou <b>Compartilhar</b>. Escolha OFX ou CSV.</li><li>Volte aqui e escolha o arquivo.</li><li>Diga o que é de casa e o que é do trabalho. Da próxima vez, ele separa sozinho.</li></ol></section></div>
      <div class="acoes"><label class="pri arq">Escolher o arquivo do extrato<input type="file" class="ext-arq" accept=".ofx,.csv,.txt,text/csv,text/plain,application/x-ofx,application/vnd.ms-excel" hidden></label></div>`};
}
function pergunta(f) { const s = st(), falta = s.l.filter(x => !x.q), x = falta[0], n = s.l.length, feitos = n - falta.length; if (!x) { s.tela = 'dias'; return diasTela(f); }
  const iguais = falta.filter(y => y.k && y.k === x.k).length;
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Casa ou trabalho? · ${diaCurto(x.dia)}</p><p class="num">${sinal(x.v)}</p><p class="sub">${esc(x.txt)}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Casa ou trabalho?"><div class="prog" role="img" aria-label="${feitos} de ${n} separados"><i style="width:${(feitos / n * 100).toFixed(1)}%"></i></div>
        <p class="peq nota">${feitos} de ${n} já separados${iguais > 1 ? ' · a resposta vale para os ' + iguais + ' iguais a este' : ''}</p>
        <div class="links"><button class="link" data-a="extDiz" data-q="p">Não sei: deixar de fora</button><button class="link" data-a="extPular">Pular o resto</button></div></section></div>
      <div class="acoes"><button class="sec larga alta" data-a="extDiz" data-q="c">${svg('casa', 'ic24')}É de casa</button><button class="pri" data-a="extDiz" data-q="t">É do trabalho</button></div>`};
}
function diasTela(f) { const s = st(), ds = porDia(f, s.l), novos = ds.filter(d => !d.ja && !s.fora[d.dia]), ent = novos.reduce((t, d) => t + d.ent, 0), gas = novos.reduce((t, d) => t + d.gas, 0), casa = s.l.filter(x => x.q === 'c'), imp = s.l.filter(x => x.q === 'i');
  return {compacta: true, faixa: `${volta(f)}<p class="rot">Do trabalho, neste extrato</p><p class="num">${fmt(ent - gas)}</p><p class="sub">${novos.length ? 'entrou ' + fmt(ent) + ' · gastou ' + fmt(gas) + ' · ' + novos.length + (novos.length === 1 ? ' dia' : ' dias') : ds.length ? 'os dias deste extrato já estão fechados' : 'nada do trabalho neste extrato'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Dias do extrato"><h2>Dias do extrato</h2>${ds.map(d => `<div class="lin ext${d.ja || s.fora[d.dia] ? ' apagado' : ''}"><button class="ckx" data-a="extDia" data-d="${d.dia}" ${d.ja ? 'disabled' : ''} role="checkbox" aria-checked="${!d.ja && !s.fora[d.dia]}" aria-label="Fechar ${diaCurto(d.dia)}"></button>
          <button class="meio" data-a="extVer" data-d="${d.dia}"><b>${diaCurto(d.dia)}</b><small>entrou ${fmt(d.ent)} · gastou ${fmt(d.gas)}${d.ja ? ' · já fechado: fica como está' : ''}</small></button><span class="v">${fmt(d.ent - d.gas)} ›</span></div>`).join('') || '<p class="peq">Nenhum lançamento do trabalho. Toque em “Ver tudo” para conferir.</p>'}
        <button class="link" data-a="extVer" data-d="">Ver tudo e trocar o que estiver errado</button></section>
      <section class="cartao" aria-label="Ficou de fora"><h2>Ficou de fora da conta</h2><div class="lin"><span><b>De casa</b><small>${casa.length} ${casa.length === 1 ? 'lançamento' : 'lançamentos'}</small></span><span class="v">${fmt(casa.reduce((t, x) => t + Math.abs(x.v), 0))}</span></div>
        ${imp.length ? `<div class="lin"><span><b>Imposto e INSS</b><small>já está no que você guarda por dia</small></span><span class="v">${fmt(imp.reduce((t, x) => t + Math.abs(x.v), 0))}</span></div>` : ''}
        <p class="peq nota">Nada do extrato é guardado. Sobem para a sua conta só os totais dos dias marcados.</p></section></div>
      <div class="acoes"><button class="pri" data-a="extFechar"${novos.length ? '' : ' disabled'}>${novos.length ? 'Fechar ' + novos.length + (novos.length === 1 ? ' dia' : ' dias') + ' com estes números' : 'Nada novo para fechar'}</button></div>`};
}
function lista(f) { const s = st(), l = s.l.filter(x => !s.dia || x.dia === s.dia), Q = {t: 'Trabalho', c: 'Casa', i: 'Imposto', p: 'De fora'};
  return {compacta: true, faixa: `<button class="volta" data-a="extDias">‹ Dias do extrato</button><p class="rot">${s.dia ? diaCurto(s.dia) : 'O extrato inteiro'}</p><p class="num txt">${l.length} ${l.length === 1 ? 'lançamento' : 'lançamentos'}</p><p class="sub">Toque para trocar: trabalho, casa ou de fora.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Lançamentos">${l.map(x => `<button class="lin dia" data-a="extTroca" data-i="${x.i}"><span><b>${esc(x.txt)}</b><small>${s.dia ? '' : diaCurto(x.dia) + ' · '}${sinal(x.v)}</small></span><span class="chip ${x.q === 't' ? 'ok' : x.q === 'c' ? 'al' : ''}">${Q[x.q] || 'De fora'}</span></button>`).join('')}</section></div>
      <div class="acoes"><button class="pri" data-a="extDias">Pronto</button></div>`};
}

async function arquivo(arq) { const f = L.ficha(), s = st(); s.erro = '';
  if (!arq) return; if (arq.size > 3e6) { s.erro = 'Este arquivo é grande demais. Baixe o extrato de um período menor (um mês, por exemplo).'; return redesenha(); }
  let l = []; try { l = ler(await arq.arrayBuffer(), arq.name); } catch (e) { l = []; }
  if (!l.length) { s.erro = 'Não achei lançamentos neste arquivo. No app do banco, exporte o extrato em OFX ou CSV (PDF e foto não servem).'; L.render(); return topo(); }
  const r = regras(); l.forEach(x => { x.q = palpite(f, x, r); }); s.l = l; s.fora = {}; s.dia = null; s.sozinho = l.filter(x => x.q).length; s.tela = l.some(x => !x.q) ? 'pergunta' : 'dias'; L.render(); topo();
  L.aviso(l.length + (l.length === 1 ? ' lançamento lido' : ' lançamentos lidos') + (s.sozinho ? ': ' + s.sozinho + (s.sozinho === 1 ? ' separado sozinho' : ' separados sozinhos') : '') + '.'); }
document.addEventListener('change', ev => { const e = ev.target; if (e && e.classList && e.classList.contains('ext-arq')) { const a = e.files && e.files[0]; e.value = ''; arquivo(a); } });

Object.assign(A, {
  extAbrir: () => { const f = L.ficha(); ui.tab = f.din.tab; ui.ext = null; st().tela = 'aviso'; ui.ocupado = true; L.render(); topo(); },
  extSair: () => { ui.ext = null; ui.ocupado = false; L.render(); topo(); },
  extDiz: el => { const s = st(), x = s.l.find(y => !y.q), q = el.dataset.q; if (!x) return; s.l.forEach(y => { if (!y.q && (y === x || (y.k && y.k === x.k))) y.q = q; }); if (q !== 'p' && x.k) aprende(x.k, q); L.render(); topo(); },
  extPular: () => { const s = st(); s.l.forEach(y => { if (!y.q) y.q = 'p'; }); s.tela = 'dias'; L.render(); topo(); },
  extDias: () => { const s = st(); s.tela = s.l.some(x => !x.q) ? 'pergunta' : 'dias'; s.dia = null; L.render(); topo(); },
  extDia: el => { const s = st(), d = el.dataset.d; if (s.fora[d]) delete s.fora[d]; else s.fora[d] = 1; redesenha(); },
  extVer: el => { const s = st(); s.tela = 'lista'; s.dia = el.dataset.d || null; L.render(); topo(); },
  extTroca: el => { const s = st(), x = s.l.find(y => y.i === +el.dataset.i); if (!x) return; x.q = x.q === 't' ? 'c' : x.q === 'c' ? 'p' : 't'; if (x.q !== 'p' && x.k) aprende(x.k, x.q); redesenha(); },
  extFechar: () => { const f = L.ficha(), s = st(), ds = porDia(f, s.l).filter(d => !d.ja && !s.fora[d.dia]); if (!ds.length) return;
    ds.forEach(d => itens.poe(idDia(f, d.dia), 'dia', {prof: f.id, dia: d.dia, qtd: 0, ent: d.ent, gas: d.gas, gua: U.guarda(f), sabe: U.sabe(f, d.dia).ent, ext: 1}));
    ui.ext = null; ui.ocupado = false; ui.din = null; L.render(); topo(); L.aviso(ds.length + (ds.length === 1 ? ' dia fechado' : ' dias fechados') + ' pelo extrato. O arquivo não foi guardado.'); }
});
return {nome: 'extrato', ativo: () => !!(ui.ext && ui.ext.tela), entrar: () => { ui.ext = null; }, apagarTudo: () => { try { localStorage.removeItem(CHAVE); } catch (e) {} },
  tela: f => ({aviso, pergunta, dias: diasTela, lista}[st().tela] || aviso)(f), u: {ler, palpite, limpa, numero, data}};
});

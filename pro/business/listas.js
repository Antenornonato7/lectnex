/* Lectnex Business · clientes, serviços e preços, e cobrança (Entrega 3, primeira parte).
   Três listas simples sobre os mesmos registros da casca (business_itens), cada uma com as palavras da profissão:
   - 'cli'  quem a pessoa atende: nome, WhatsApp e uma anotação. Nunca documento nem dado de saúde.
   - 'srv'  serviços com preço e duração (hoje no barbeiro: Cortes e Preços).
   - 'cob'  quem deve: nome, WhatsApp, valor, do quê e desde quando. Cobrar é um toque: abre o WhatsApp com a mensagem
            pronta e a chave Pix. O Pix copia e cola, já com o valor, é gerado aqui no aparelho e vai em mensagem separada
            (nenhum serviço pago, nada sai sem a pessoa tocar).
   A chave Pix fica nas preferências; CPF e CNPJ são recusados como chave, porque o Business não guarda número de documento. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, itens, ui, A} = L, U = L.mods.dinheiro.u, {fmt, lerDin, txtDin, hoje, diaCurto, ehData, deISO} = U;
const novoId = (p, f) => p + '-' + f.id + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const doProf = (tipo, f) => itens.lista(tipo).filter(x => x.prof === f.id);
const so = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
const digitos = s => String(s || '').replace(/\D/g, '');
const lerTel = t => { let d = digitos(t); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return !d ? '' : d.length === 10 || d.length === 11 ? d : null; };
const telTxt = d => !d ? '' : '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4);
const zap = (tel, txt) => 'https://wa.me/' + (tel ? '55' + tel : '') + (txt ? '?text=' + encodeURIComponent(txt) : '');
const campo = (pre, id, rot, val, o = {}) => `<label class="campo g${o.txt ? ' t' : ''}">${esc(rot)}${o.dica ? `<small>${esc(o.dica)}</small>` : ''}${o.area ? `<textarea id="${pre}-${id}" data-f="${id}" rows="3" maxlength="300">${esc(val)}</textarea>`
  : `<input id="${pre}-${id}" data-f="${id}" ${o.tipo ? `type="${o.tipo}"` : ''} inputmode="${o.modo || 'text'}" autocomplete="off" enterkeyhint="${o.fim ? 'done' : 'next'}" value="${esc(val)}" placeholder="${esc(o.ex || '')}"${o.max ? ` max="${o.max}"` : ''}${o.lista ? ` list="${o.lista}"` : ''}>`}</label>`;
const apagarBloco = (st, oque, a) => st.apagar ? `<p class="estado">Apagar ${esc(oque)}? Não dá para desfazer.</p><button class="sec larga perigo" data-a="${a}Sim">Apagar</button><button class="link" data-a="${a}Nao">Não apagar</button>` : `<button class="link perigo" data-a="${a}">Apagar</button>`;
async function copiar(txt, ok) { try { await navigator.clipboard.writeText(txt); } catch (e) { const t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (_) {} t.remove(); } L.aviso(ok); }
// formulários: o que a pessoa digita fica no estado, a tela não é refeita
const ESTADOS = {cli: () => ui.cli, srv: () => ui.srv, cob: () => ui.cob, pix: () => ui.cob};   // prefixo do campo -> onde o formulário guarda o que foi digitado
const guarda = ev => { const e = ev.target, g = e.id && ESTADOS[e.id.split('-')[0]], st = g && g(); if (st && st.form && e.dataset.f) st.form[e.dataset.f] = e.value; };
document.addEventListener('input', guarda); document.addEventListener('change', guarda);
// Enter passa para o próximo campo; no último, guarda
document.addEventListener('keydown', ev => {
  const e = ev.target; if (ev.key !== 'Enter' || !(e.dataset && e.dataset.f) || e.tagName === 'TEXTAREA') return; ev.preventDefault();
  const campos = [...document.querySelectorAll('input[data-f]')], i = campos.indexOf(e);
  if (campos[i + 1]) campos[i + 1].focus(); else { e.blur(); const b = L.$('.acoes .pri'); if (b) b.click(); }
});

/* ================= clientes ================= */
const cli = () => ui.cli || (ui.cli = {tela: 'lista', id: null, form: null, apagar: false, busca: ''});
function cliLista(f) {
  const st = cli(), w = f.cli, todos = doProf('cli', f).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')), q = st.busca.trim().toLowerCase(), vis = q ? todos.filter(c => (c.nome + ' ' + (c.obs || '')).toLowerCase().includes(q)) : todos;
  const linhas = vis.map(c => `<button class="lin dia" data-a="cliEditar" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>${esc(c.obs ? c.obs.slice(0, 60) : c.tel ? telTxt(c.tel) : 'sem anotação')}</small></span><span class="v">›</span></button>`).join('');
  return {faixa: `<p class="rot">${esc(f.menu[w.tab][0])}</p><p class="num">${todos.length}</p><p class="sub">${todos.length ? (todos.length === 1 ? w.um : w.uns) + ' · toque para ver, corrigir ou chamar' : 'Comece pela primeira. Leva dez segundos.'}</p>${svg(f.menu[w.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(f.menu[w.tab][0])}">${todos.length > 8 ? `<label class="campo">Procurar<input id="cli-busca" type="search" autocomplete="off" value="${esc(st.busca)}"></label>` : ''}<div id="cli-res">${linhas || `<p class="peq">${todos.length ? 'Nada com esse nome.' : 'Só nome, WhatsApp e uma anotação. Nada de documento nem dado de saúde.'}</p>`}</div></section></div>
      <div class="acoes"><button class="pri" data-a="cliNovo">${esc(w.novo)}</button></div>`};
}
function cliForm(f) {
  const st = cli(), w = f.cli, c = st.id ? itens.pega(st.id) : null;
  return {compacta: true, faixa: `<button class="volta" data-a="cliVoltar">‹ ${esc(f.menu[w.tab][0])}</button><p class="rot">${c ? 'Corrigindo' : esc(w.novo)}</p><p class="num txt">${esc(c ? c.nome : 'Quem é?')}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(w.novo)}">
      ${campo('cli', 'nome', 'Nome', st.form.nome, {txt: 1})}${campo('cli', 'tel', 'WhatsApp, com DDD', st.form.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}${campo('cli', 'obs', w.obs, st.form.obs, {txt: 1, area: 1, dica: w.dica})}
      ${c && c.tel ? `<a class="sec larga centro" href="${zap(c.tel)}" target="_blank" rel="noopener">Chamar no WhatsApp</a>` : ''}${c ? apagarBloco(st, c.nome, 'cliApagar') : ''}
    </section></div><div class="acoes"><button class="pri" data-a="cliSalvar">Guardar</button></div>`};
}
Object.assign(A, {
  cliNovo: () => { const st = cli(); st.tela = 'form'; st.id = null; st.apagar = false; st.form = {nome: '', tel: '', obs: ''}; ui.ocupado = true; L.render(); const e = L.$('#cli-nome'); if (e) e.focus(); },
  cliEditar: el => { const st = cli(), c = itens.pega(el.dataset.id); if (!c) return; st.tela = 'form'; st.id = c.id; st.apagar = false; st.form = {nome: c.nome, tel: telTxt(c.tel), obs: c.obs || ''}; ui.ocupado = true; L.render(); },
  cliVoltar: () => { const st = cli(); st.tela = 'lista'; ui.ocupado = false; L.render(); },
  cliSalvar: () => {
    const f = L.ficha(), st = cli(), nome = so(st.form.nome, 60), tel = lerTel(st.form.tel), obs = String(st.form.obs || '').trim().slice(0, 300);
    if (!nome) { const e = L.$('#cli-nome'); if (e) e.focus(); return L.aviso('Diga o nome.'); }
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    const id = st.id || novoId('cli', f); itens.poe(id, 'cli', {id, prof: f.id, nome, tel, obs}); st.tela = 'lista'; ui.ocupado = false; L.render(); L.aviso('Guardado');
  },
  cliApagar: () => { cli().apagar = true; L.render(); }, cliApagarNao: () => { cli().apagar = false; L.render(); },
  cliApagarSim: () => { const st = cli(); itens.tira(st.id); st.tela = 'lista'; st.apagar = false; ui.ocupado = false; L.render(); L.aviso('Apagado'); }
});
document.addEventListener('input', ev => { if (ev.target.id !== 'cli-busca') return; cli().busca = ev.target.value; const d = document.createElement('div'); d.innerHTML = cliLista(L.ficha()).corpo; const r = L.$('#cli-res'), n = d.querySelector('#cli-res'); if (r && n) r.innerHTML = n.innerHTML; });

/* ================= serviços e preços ================= */
const srv = () => ui.srv || (ui.srv = {tela: 'lista', id: null, form: null, apagar: false});
const servicos = f => doProf('srv', f).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
function srvLista(f) {
  const todos = servicos(f), nome = f.menu[ui.tab][0];
  const linhas = todos.map(s => `<button class="lin dia" data-a="srvEditar" data-id="${esc(s.id)}"><span><b>${esc(s.nome)}</b><small>${s.min ? s.min + ' min' : 'sem tempo marcado'}</small></span><span class="v">${fmt(s.preco)} ›</span></button>`).join('');
  return {faixa: `<p class="rot">${esc(nome)}</p><p class="num">${todos.length}</p><p class="sub">${todos.length ? (todos.length === 1 ? 'serviço' : 'serviços') + ' · com preço e tempo de cada um' : 'Cadastre o que você faz, com preço e tempo.'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(nome)}">${linhas || `<p class="peq">${f.fila ? 'O tempo de cada serviço vai servir para calcular a espera da fila.' : 'O preço que você guardar aqui já vem pronto na hora de anotar o serviço.'}</p>`}</section></div><div class="acoes"><button class="pri" data-a="srvNovo">Novo serviço</button></div>`};
}
function srvForm(f) {
  const st = srv(), s = st.id ? itens.pega(st.id) : null;
  return {compacta: true, faixa: `<button class="volta" data-a="srvVoltar">‹ ${esc(f.menu[ui.tab][0])}</button><p class="rot">${s ? 'Corrigindo' : 'Novo serviço'}</p><p class="num txt">${esc(s ? s.nome : 'O que você faz?')}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Serviço">${campo('srv', 'nome', 'Nome do serviço', st.form.nome, {txt: 1, ex: f.fila ? 'Corte e barba' : f.comb.exItem})}${campo('srv', 'preco', 'Preço', st.form.preco, {modo: 'decimal', ex: '0'})}${campo('srv', 'min', 'Quanto tempo leva, em minutos', st.form.min, {modo: 'numeric', ex: '30', fim: 1})}
      ${s ? apagarBloco(st, s.nome, 'srvApagar') : ''}</section></div><div class="acoes"><button class="pri" data-a="srvSalvar">Guardar</button></div>`};
}
const tabelaTxt = f => 'Tabela de preços\n' + servicos(f).map(s => s.nome + ': ' + fmt(s.preco)).join('\n');
function precos(f) {
  const todos = servicos(f);
  return {faixa: `<p class="rot">${esc(f.menu[ui.tab][0])}</p><p class="num txt">Sua tabela</p><p class="sub">${todos.length ? 'pronta para mostrar na tela ou mandar' : 'aparece aqui assim que você cadastrar os serviços'}</p>${svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao tabela" aria-label="Tabela de preços">${todos.map(s => `<div class="lin"><span><b>${esc(s.nome)}</b></span><span class="v">${fmt(s.preco)}</span></div>`).join('') || '<p class="peq">Nenhum serviço ainda.</p>'}</section></div>
      <div class="acoes"><button class="pri" data-a="${todos.length ? 'srvMandar' : 'srvIr'}">${todos.length ? 'Mandar a tabela' : 'Cadastrar os serviços'}</button></div>`};
}
Object.assign(A, {
  srvNovo: () => { const st = srv(); st.tela = 'form'; st.id = null; st.apagar = false; st.form = {nome: '', preco: '', min: ''}; ui.ocupado = true; L.render(); const e = L.$('#srv-nome'); if (e) e.focus(); },
  srvEditar: el => { const st = srv(), s = itens.pega(el.dataset.id); if (!s) return; st.tela = 'form'; st.id = s.id; st.apagar = false; st.form = {nome: s.nome, preco: txtDin(s.preco), min: s.min ? String(s.min) : ''}; ui.ocupado = true; L.render(); },
  srvVoltar: () => { srv().tela = 'lista'; ui.ocupado = false; L.render(); },
  srvSalvar: () => {
    const f = L.ficha(), st = srv(), nome = so(st.form.nome, 60), preco = lerDin(st.form.preco), m = String(st.form.min || '').trim(), min = !m ? 0 : /^\d{1,3}$/.test(m) ? +m : null;
    if (!nome) { const e = L.$('#srv-nome'); if (e) e.focus(); return L.aviso('Diga o nome do serviço.'); }
    if (preco === null || min === null) return L.aviso('Confira o preço e os minutos.');
    const id = st.id || novoId('srv', f); itens.poe(id, 'srv', {id, prof: f.id, nome, preco, min}); st.tela = 'lista'; ui.ocupado = false; L.render(); L.aviso('Guardado');
  },
  srvApagar: () => { srv().apagar = true; L.render(); }, srvApagarNao: () => { srv().apagar = false; L.render(); },
  srvApagarSim: () => { const st = srv(); itens.tira(st.id); st.tela = 'lista'; st.apagar = false; ui.ocupado = false; L.render(); L.aviso('Apagado'); },
  srvIr: () => { const f = L.ficha(); ui.tab = f.menu.findIndex(m => m[4] === 'servicos'); ui.srv = null; A.srvNovo(); },
  srvMandar: () => { const t = tabelaTxt(L.ficha()).replace(/\u00A0/g, ' '); if (navigator.share) navigator.share({text: t}).catch(() => {}); else copiar(t, 'Tabela copiada. É só colar na conversa.'); }
});

/* ================= cobrança ================= */
const cob = () => ui.cob || (ui.cob = {tela: 'lista', id: null, form: null, apagar: false, emDin: false});
const dias = desde => Math.max(0, Math.round((deISO(hoje()) - deISO(desde)) / 864e5));
const ha = n => n === 0 ? 'hoje' : n === 1 ? 'ontem' : 'há ' + n + ' dias';
const ddmm = s => s.slice(8) + '/' + s.slice(5, 7);
const abertas = f => doProf('cob', f).filter(c => !c.pago).sort((a, b) => a.dia < b.dia ? -1 : 1);
// Pix copia e cola (BR Code estático do Banco Central): campos "id + tamanho + valor" e, no fim, o CRC16 de tudo
const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
const ascii = (s, n) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 .-]/g, '').trim().slice(0, n);
function crc16(s) { let c = 0xFFFF; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; } return c.toString(16).toUpperCase().padStart(4, '0'); }
function pixCola(p, centavos) {
  const s = tlv('00', '01') + tlv('26', tlv('00', 'br.gov.bcb.pix') + tlv('01', p.chave)) + tlv('52', '0000') + tlv('53', '986') + (centavos ? tlv('54', (centavos / 100).toFixed(2)) : '') + tlv('58', 'BR') + tlv('59', ascii(p.nome, 25)) + tlv('60', ascii(p.cidade, 15)) + tlv('62', tlv('05', '***')) + '6304';
  return s + crc16(s);
}
// chave aceita: e-mail, celular com +55 ou chave aleatória. CPF e CNPJ não: o Business não guarda número de documento.
function lerChave(t) {
  t = String(t || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) && t.length <= 77) return {chave: t.toLowerCase()};
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return {chave: t.toLowerCase()};
  if (/^\+55[\d\s().-]+$/.test(t) && /^55\d{10,11}$/.test(digitos(t))) return {chave: '+' + digitos(t)};
  if (/^\d{11}$|^\d{14}$/.test(digitos(t)) && !t.includes('@')) return {erro: 'Parece CPF, CNPJ ou celular sem +55. O Business não guarda CPF nem CNPJ: use a chave aleatória, o e-mail ou o celular começando com +55.'};
  return {erro: 'Use a chave aleatória, o e-mail ou o celular começando com +55.'};
}
const pix = () => { const p = L.S.pix; return p && p.chave && p.nome && p.cidade ? p : null; };
const mensagem = (c, p) => `Oi, ${c.nome.split(' ')[0]}! Tudo bem?\nPassando para lembrar do valor de ${fmt(c.valor)}${c.motivo ? ' (' + c.motivo + ', de ' + ddmm(c.dia) + ')' : ', de ' + ddmm(c.dia)}.` +
  (p ? `\n\nMeu Pix: ${p.chave}\n(${p.nome})` : '') + '\n\nQualquer dúvida, me chama. Agradeço!';   // a chave vai na mensagem; o copia e cola vai separado, para quem recebe copiar só ele
const voltaCob = (f, st) => st.emDin ? `<button class="volta" data-a="cobSair">‹ ${esc(f.menu[f.din.tab][0])}</button>` : '';
function cobLista(f) {
  const st = cob(), w = f.cob, ab = abertas(f), total = ab.reduce((s, c) => s + c.valor, 0), pagas = doProf('cob', f).filter(c => c.pago).sort((a, b) => (a.pagoDia || '') < (b.pagoDia || '') ? 1 : -1).slice(0, 5), p = pix();
  const linha = c => `<button class="lin dia" data-a="cobVer" data-id="${esc(c.id)}"><span><b>${esc(c.nome)}</b><small>${c.pago ? 'pago em ' + ddmm(c.pagoDia || c.dia) : (c.motivo ? esc(c.motivo) + ' · ' : '') + (c.para ? 'paga ' + (c.para === hoje() ? 'hoje' : 'dia ' + ddmm(c.para)) : ha(dias(c.dia)))}</small></span><span class="v">${fmt(c.valor)} ›</span></button>`;
  return {faixa: `${voltaCob(f, st)}<p class="rot">${esc(w.titulo)}${w.titulo === 'A receber' ? '' : ' a receber'}</p><p class="num">${fmt(total)}</p><p class="sub">${ab.length ? 'de ' + ab.length + (ab.length === 1 ? ' pessoa' : ' pessoas') + ' · a mais antiga, ' + ha(dias(ab[0].dia)) : 'Ninguém te deve nada agora.'}</p>${st.emDin ? '' : svg(f.menu[ui.tab][1], 'motivo')}`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Quem deve"><h2>Quem deve</h2>${ab.map(linha).join('') || '<p class="peq">Anote aqui quem ficou de pagar depois. Cobrar vira um toque.</p>'}</section>
      ${pagas.length ? `<section class="cartao" aria-label="Pagas"><h2>Pagas por último</h2>${pagas.map(linha).join('')}</section>` : ''}
      <section class="cartao" aria-label="Meu Pix">${p ? `<div class="lin"><span><b>Seu Pix</b><small>${esc(p.chave.length > 14 ? p.chave.slice(0, 6) + '…' + p.chave.slice(-4) : p.chave)} · ${esc(p.nome)}</small></span><button class="sec" data-a="cobPix">Trocar</button></div>` : `<p>Cadastre o seu Pix e a cobrança já vai com o código de copiar e colar.</p><button class="sec larga" data-a="cobPix">Cadastrar meu Pix</button>`}</section></div>
      <div class="acoes"><button class="pri" data-a="cobNovo">${esc(w.novo)}</button></div>`};
}
function cobVer(f) {
  const st = cob(), c = itens.pega(st.id), p = pix(); if (!c) { st.tela = 'lista'; return cobLista(f); }
  const m = mensagem(c, p), tit = f.cob.titulo;
  return {compacta: true, faixa: `<button class="volta" data-a="cobVoltar">‹ ${esc(tit)}</button><p class="rot">${esc(c.nome)} ${c.pago ? 'pagou' : 'deve'}</p><p class="num">${fmt(c.valor)}</p><p class="sub">${c.motivo ? esc(c.motivo) + ' · ' : ''}${c.pago ? 'pago em ' + ddmm(c.pagoDia || c.dia) : 'desde ' + ddmm(c.dia) + ' (' + ha(dias(c.dia)) + ')' + (c.para ? ' · ficou de pagar dia ' + ddmm(c.para) : '')}</p>`,
    corpo: c.pago ? `<div class="lado"><section class="cartao"><p>Esta cobrança está paga.</p><button class="sec larga" data-a="cobDesfazer">Desfazer: ainda não pagou</button>${apagarBloco(st, 'esta cobrança', 'cobApagar')}</section></div><div class="acoes"><button class="pri" data-a="cobVoltar">Voltar</button></div>`
      : `<div class="lado"><section class="cartao" aria-label="Mensagem pronta"><h2>Mensagem pronta${p ? ', com o seu Pix' : ''}</h2><p class="msg" id="cob-msg">${esc(m)}</p>
        <button class="sec larga" data-a="cobCopiar">Copiar a mensagem</button>${p ? `<h2 class="outro">Pix copia e cola, já com o valor</h2><p class="msg" id="cob-cola">${esc(pixCola(p, c.valor))}</p><button class="sec larga" data-a="cobCopiarPix">Copiar o Pix copia e cola</button><p class="peq nota">Mande em uma mensagem só dele: quem recebe copia e cola no app do banco.</p>` : '<button class="sec larga" data-a="cobPix">Cadastrar meu Pix</button>'}
        <button class="sec larga" data-a="cobPago">Marcar como pago</button><button class="link" data-a="cobEditar">Corrigir</button>${apagarBloco(st, 'esta cobrança', 'cobApagar')}</section></div>
        <div class="acoes"><a class="pri" href="${esc(zap(c.tel, m.replace(/\u00A0/g, ' ')))}" target="_blank" rel="noopener">Cobrar no WhatsApp</a></div>`};
}
function cobForm(f) {
  const st = cob(), w = f.cob, c = st.id ? itens.pega(st.id) : null, nomes = [...new Set(doProf('cli', f).map(x => x.nome).concat(doProf('cob', f).map(x => x.nome)))].slice(0, 80);
  return {compacta: true, faixa: `<button class="volta" data-a="cobVoltar">‹ ${esc(w.titulo)}</button><p class="rot">${c ? 'Corrigindo' : esc(w.novo)}</p><p class="num txt">${c ? esc(c.nome) : 'Quem deve?'}</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="${esc(w.novo)}"><datalist id="cob-nomes">${nomes.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
      ${campo('cob', 'nome', 'Nome', st.form.nome, {txt: 1, lista: 'cob-nomes'})}${campo('cob', 'valor', 'Quanto', st.form.valor, {modo: 'decimal', ex: '0'})}${campo('cob', 'motivo', w.motivo, st.form.motivo, {txt: 1, ex: w.ex})}
      ${campo('cob', 'tel', 'WhatsApp, com DDD', st.form.tel, {modo: 'tel', txt: 1, ex: '(11) 99999-9999'})}${campo('cob', 'dia', 'Desde quando', st.form.dia, {tipo: 'date', max: hoje()})}${campo('cob', 'para', 'Vai pagar quando, se combinou', st.form.para || '', {tipo: 'date', fim: 1})}
    </section></div><div class="acoes"><button class="pri" data-a="cobSalvar">Guardar</button></div>`};
}
function pixForm(f) {
  const st = cob();
  return {compacta: true, faixa: `<button class="volta" data-a="cobVoltar">‹ ${esc(f.cob.titulo)}</button><p class="rot">Meu Pix</p><p class="num txt">Para receber</p><p class="sub">O código de copiar e colar é montado aqui, no seu aparelho.</p>`,
    corpo: `<div class="lado"><section class="cartao" aria-label="Meu Pix">${campo('pix', 'chave', 'Chave Pix', st.form.chave, {txt: 1, dica: 'Chave aleatória, e-mail ou celular começando com +55. CPF e CNPJ não: o Business não guarda número de documento.'})}
      ${campo('pix', 'nome', 'Seu nome ou o nome do negócio', st.form.nome, {txt: 1, dica: 'Como aparece para quem paga. Até 25 letras.'})}${campo('pix', 'cidade', 'Cidade', st.form.cidade, {txt: 1, fim: 1})}
      ${pix() ? '<button class="link perigo" data-a="pixTirar">Tirar o meu Pix daqui</button>' : ''}</section></div><div class="acoes"><button class="pri" data-a="pixSalvar">Guardar o Pix</button></div>`};
}
const abrirLista = () => { const st = cob(); st.tela = 'lista'; st.apagar = false; ui.ocupado = false; L.render(); };
Object.assign(A, {
  cobAbrir: () => { const f = L.ficha(); ui.cob = null; if (f.cob.tab != null) ui.tab = f.cob.tab; else cob().emDin = true; L.render(); const m = L.$('main'); if (m) m.scrollTop = 0; },
  cobSair: () => { ui.cob = null; ui.ocupado = false; L.render(); },
  cobVoltar: () => { const st = cob(); if (st.tela === 'form' && st.id) { st.tela = 'ver'; ui.ocupado = false; L.render(); } else abrirLista(); },
  cobNovo: () => { const st = cob(); st.tela = 'form'; st.id = null; st.form = {nome: '', valor: '', motivo: '', tel: '', dia: hoje()}; ui.ocupado = true; L.render(); const e = L.$('#cob-nome'); if (e) e.focus(); },
  cobVer: el => { const st = cob(); if (!itens.pega(el.dataset.id)) return; st.tela = 'ver'; st.id = el.dataset.id; st.apagar = false; L.render(); const m = L.$('main'); if (m) m.scrollTop = 0; },
  cobEditar: () => { const st = cob(), c = itens.pega(st.id); if (!c) return; st.tela = 'form'; st.form = {nome: c.nome, valor: txtDin(c.valor), motivo: c.motivo || '', tel: telTxt(c.tel), dia: c.dia, para: c.para || ''}; ui.ocupado = true; L.render(); },
  cobSalvar: () => {
    const f = L.ficha(), st = cob(), nome = so(st.form.nome, 60), valor = lerDin(st.form.valor), motivo = so(st.form.motivo, 80), dia = st.form.dia, ant = st.id ? itens.pega(st.id) : null;
    let tel = lerTel(st.form.tel);
    if (!nome) { const e = L.$('#cob-nome'); if (e) e.focus(); return L.aviso('Diga quem deve.'); }
    if (!valor) return L.aviso('Diga quanto, só com números e vírgula.');
    if (tel === null) return L.aviso('WhatsApp com DDD: 10 ou 11 números.');
    if (!ehData(dia) || dia > hoje()) return L.aviso('Escolha um dia que já passou.');
    if (!tel) { const conhecido = doProf('cli', f).find(x => x.nome.toLowerCase() === nome.toLowerCase() && x.tel); if (conhecido) tel = conhecido.tel; }   // cliente já cadastrada: o WhatsApp vem sozinho
    const id = st.id || novoId('cob', f); itens.poe(id, 'cob', {id, prof: f.id, nome, tel, valor, motivo, dia, para: ehData(st.form.para || '') ? st.form.para : '', pago: ant ? !!ant.pago : false, pagoDia: ant ? ant.pagoDia || '' : ''});
    st.id = id; st.tela = 'ver'; ui.ocupado = false; L.render(); L.aviso('Anotado');
  },
  cobPago: () => { const st = cob(), c = itens.pega(st.id); if (!c) return; itens.poe(c.id, 'cob', Object.assign({}, c, {pago: true, pagoDia: hoje()})); abrirLista(); L.aviso('Pago. Entra como sugestão no fechar o dia de hoje.'); },
  cobDesfazer: () => { const st = cob(), c = itens.pega(st.id); if (!c) return; itens.poe(c.id, 'cob', Object.assign({}, c, {pago: false, pagoDia: ''})); abrirLista(); L.aviso('Voltou para quem deve'); },
  cobCopiar: () => { const c = itens.pega(cob().id); if (c) copiar(mensagem(c, pix()).replace(/\u00A0/g, ' '), 'Mensagem copiada'); },
  cobCopiarPix: () => { const c = itens.pega(cob().id), p = pix(); if (c && p) copiar(pixCola(p, c.valor), 'Pix copiado. Cole em uma mensagem só dele.'); },
  cobApagar: () => { cob().apagar = true; L.render(); }, cobApagarNao: () => { cob().apagar = false; L.render(); },
  cobApagarSim: () => { const st = cob(); itens.tira(st.id); abrirLista(); L.aviso('Apagado'); },
  cobPix: () => { const st = cob(), p = L.S.pix || {}; st.volta = st.tela; st.tela = 'pix'; st.form = {chave: p.chave || '', nome: p.nome || '', cidade: p.cidade || ''}; ui.ocupado = true; L.render(); },
  pixSalvar: () => {
    const st = cob(), k = lerChave(st.form.chave), nome = ascii(st.form.nome, 25), cidade = ascii(st.form.cidade, 15);
    if (k.erro) return L.aviso(k.erro);
    if (!nome || !cidade) return L.aviso('Diga o nome que aparece para quem paga e a cidade.');
    L.S.pix = {chave: k.chave, nome, cidade}; L.save(); st.tela = st.id && st.volta === 'ver' ? 'ver' : 'lista'; ui.ocupado = false; L.render(); L.aviso('Pix guardado');
  },
  pixTirar: () => { L.S.pix = null; L.save(); abrirLista(); L.aviso('Pix tirado') }
});
const telaCob = f => ({lista: cobLista, ver: cobVer, form: cobForm, pix: pixForm}[cob().tela] || cobLista)(f);

return [
  {nome: 'clientes', entrar: () => { ui.cli = null; }, tela: f => (cli().tela === 'form' ? cliForm : cliLista)(f)},
  {nome: 'servicos', entrar: () => { ui.srv = null; }, tela: f => (srv().tela === 'form' ? srvForm : srvLista)(f)},
  {nome: 'precos', tela: precos},
  {nome: 'receber', entrar: () => { ui.cob = null; }, tela: telaCob,
    // para o Dinheiro: quanto falta receber, e quanto foi pago em um dia (vira sugestão no fechar o dia)
    resumo: f => { const ab = abertas(f); return {total: ab.reduce((s, c) => s + c.valor, 0), n: ab.length}; },
    doDia: (f, dia) => { const p = doProf('cob', f).filter(c => c.pago && c.pagoDia === dia), ent = p.reduce((s, c) => s + c.valor, 0); return {ent, qtd: 0, txt: p.length + (p.length === 1 ? ' cobrança paga (' : ' cobranças pagas (') + fmt(ent) + ')'}; },
    // a agenda usa: "concluído, paga depois" vira uma cobrança sozinha; e quem é marcado entra na lista de clientes
    criar: (f, c) => { const id = novoId('cob', f); itens.poe(id, 'cob', {id, prof: f.id, nome: c.nome, tel: c.tel || '', valor: c.valor, motivo: so(c.motivo, 80), dia: c.dia, para: ehData(c.para || '') ? c.para : '', pago: false, pagoDia: ''}); return id; },
    conhece: (f, nome, tel) => { const ja = doProf('cli', f).find(x => x.nome.toLowerCase() === nome.toLowerCase()); if (!ja) { const id = novoId('cli', f); itens.poe(id, 'cli', {id, prof: f.id, nome, tel: tel || '', obs: ''}); } else if (tel && !ja.tel) itens.poe(ja.id, 'cli', Object.assign({}, ja, {tel})); return {nome: ja ? ja.nome : nome, tel: ja && ja.tel || tel || ''}; },
    u: {mensagem: c => mensagem(c, pix()), pixCola, lerChave, crc16, campo, apagarBloco, copiar, zap, telTxt, lerTel, so, novoId, doProf, servicos, ESTADOS, ddmm}}
];
});

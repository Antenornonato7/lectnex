/* Lectnex Business · a página que o cliente abre pelo link do combinado. Sem cadastro e sem login.
   Mostra o que o profissional escreveu (itens, preço, quando, sinal por Pix e regras) e grava o aceite: data e o nome digitado.
   O link traz um código sorteado; sem ele, o banco não mostra nada. Nada fica guardado no aparelho do cliente. */
(function () {
'use strict';
const $ = s => document.querySelector(s), view = $('#view');
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const fmt = c => 'R$\u00A0' + (Math.round(c) / 100).toLocaleString('pt-BR', {minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2});
const p2 = n => String(n).padStart(2, '0');
const quando = iso => { const d = new Date(iso); return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + d.getHours() + ':' + p2(d.getMinutes()); };
const id = (new URLSearchParams(location.hash.slice(1)).get('c') || '').toLowerCase();   // o código vem depois do #: não vai para o servidor do site
addEventListener('hashchange', () => location.reload());
const cheia = (t, m) => { view.innerHTML = `<div class="cheia"><div class="in"><p class="logo">Lectnex <b>Business</b></p><h1>${esc(t)}</h1><p class="meta">${esc(m)}</p></div></div>`; };
const C = window.LX_PRO_CONFIG || {};
const sb = window.supabase && C.supabaseUrl ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false}}) : null;
let R = null, indo = false, nome = '';

function tema(prof) {
  const f = (window.LX_FICHAS || []).find(x => x.id === prof), r = document.documentElement; if (!f) return;
  ['cor', 'tinta', 'num', 'forte', 'fundo', 'cartao', 'ink', 'mut', 'line', 'btn', 'btnTinta'].forEach(k => { const v = f.tema[k] || (k === 'num' ? f.tema.tinta : null); if (v) r.style.setProperty('--' + k, v); });
  r.style.setProperty('--perigo', f.tema.ink && f.tema.ink !== '#0C1A2A' ? '#FF9C94' : '#B3261E');
  const m = $('meta[name=theme-color]'); if (m) m.content = f.tema.cor; if (f.tema.serifa) document.body.classList.add('serifa');
}
function tela() {
  const d = R.dados || {}, aceito = !!R.aceito_em, velho = R.atual === false, um = d.um === 'orçamento' ? 'orçamento' : 'combinado', itens = Array.isArray(d.itens) ? d.itens : [];
  document.title = (um === 'orçamento' ? 'Orçamento' : 'Combinado') + (d.de ? ' · ' + d.de : '');
  view.innerHTML = `<div class="app sozinho${document.body.classList.contains('serifa') ? ' serifa' : ''}"><main><header class="faixa compacta"><div class="topo"><span class="marca"><span>${esc(d.de || 'Combinado')}</span></span></div>
      <p class="rot">${um === 'orçamento' ? 'Orçamento' : 'Combinado'} para ${esc(d.para || 'você')}${R.versao > 1 ? ' · versão ' + R.versao : ''}</p><p class="num">${d.total ? fmt(d.total) : esc(d.titulo || 'Regras')}</p><p class="sub">${esc(d.total ? d.titulo || '' : '')}</p></header>
    <div class="corpo"><div class="lado">
      ${velho ? `<section class="cartao" aria-label="Versão antiga"><p class="estado" id="velho">Este link é de uma versão antiga${aceito ? ', aceita em ' + quando(R.aceito_em) : ''}. Já existe uma versão mais nova: peça o link novo para ${esc(d.de || 'quem enviou')}.</p></section>` : ''}
      ${itens.length ? `<section class="cartao" aria-label="O que entra"><h2>O que entra</h2>${itens.map(i => `<div class="lin"><span><b>${esc(i[0])}</b>${i[2] ? '<small>extra</small>' : ''}</span><span class="v">${fmt(i[1] || 0)}</span></div>`).join('')}<div class="lin tot"><span>Total</span><span class="v">${fmt(d.total || 0)}</span></div></section>` : ''}
      ${d.quando ? `<section class="cartao" aria-label="Quando"><h2>Quando</h2><p>${esc(d.quando)}</p></section>` : ''}
      ${d.sinal ? `<section class="cartao" aria-label="Sinal"><h2>Sinal para reservar</h2><div class="lin tot"><span>Sinal</span><span class="v">${fmt(d.sinal)}</span></div>${d.pix ? `<p class="peq nota">Pix copia e cola, já com o valor. Chave: ${esc(d.chave)}</p><p class="msg" id="pix">${esc(d.pix)}</p><button class="sec larga" id="copiar">Copiar o Pix</button>` : '<p class="peq nota">Combine a forma de pagar com quem enviou.</p>'}</section>` : ''}
      ${d.regras ? `<section class="cartao" aria-label="Regras"><h2>Regras</h2><p class="regras">${esc(d.regras)}</p></section>` : ''}
      ${velho && !aceito ? '' : `<section class="cartao" aria-label="Aceite">${aceito ? `<h2>Aceito</h2><p class="estado" id="feito">Aceito por ${esc(R.aceito_por)} em ${quando(R.aceito_em)}. ${esc(d.de || 'Quem enviou')} já vê o seu aceite.</p>`
        : `<label class="campo g t">Seu nome<input id="nome" autocomplete="name" enterkeyhint="done" maxlength="60" value="${esc(nome)}"></label><p class="peq nota">Ao tocar em “Li e aceito”, ficam gravados o seu nome, a data e a hora. Mudar o que está aqui pede um novo aceite.</p>`}</section>`}
      <p class="peq nota fora">Feito com Lectnex Business. Esta página não pede cadastro nem guarda nada no seu aparelho.</p></div>
      ${aceito || velho ? '' : `<div class="acoes"><button class="pri" id="aceitar"${indo ? ' disabled' : ''}>${indo ? 'Gravando…' : 'Li e aceito'}</button></div>`}</div></main></div>`;
}
async function aceitar() {
  const e = $('#nome'); nome = (e ? e.value : '').replace(/\s+/g, ' ').trim();
  if (nome.length < 2) { if (e) e.focus(); return aviso('Escreva o seu nome para aceitar.'); }
  if (indo) return; indo = true; tela();
  try { const {data, error} = await sb.rpc('lx_combinado_aceitar', {p_id: id, p_nome: nome}); if (error || !data || !data.aceito_em) throw error || new Error('vazio'); R.aceito_em = data.aceito_em; R.aceito_por = data.aceito_por; }
  catch (err) { aviso('Não consegui gravar agora. Confira a internet e tente de novo.'); }
  indo = false; tela();
}
function aviso(t) { document.querySelectorAll('.aviso').forEach(x => x.remove()); const a = document.createElement('div'); a.className = 'aviso'; a.setAttribute('role', 'status'); a.innerHTML = `<span>${esc(t)}</span>`; document.body.appendChild(a); setTimeout(() => a.remove(), 4500); }
document.addEventListener('click', async ev => {
  if (ev.target.closest('#aceitar')) return aceitar();
  if (ev.target.closest('#copiar')) { const t = $('#pix').textContent; try { await navigator.clipboard.writeText(t); } catch (e) { const r = document.createRange(); r.selectNodeContents($('#pix')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); } catch (_) {} } aviso('Pix copiado. Cole no app do seu banco.'); }
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'nome') { ev.preventDefault(); aceitar(); } });

(async function () {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id)) return cheia('Link incompleto', 'Peça para quem enviou mandar o link de novo.');
  if (!sb) return cheia('Não abriu', 'Confira a internet e abra o link de novo.');
  try { const {data, error} = await sb.rpc('lx_combinado_ver', {p_id: id}); if (error) throw error; if (!data || !data.dados) return cheia('Este link não vale mais', 'O combinado foi apagado ou trocado por outro. Peça o link novo para quem enviou.'); R = data; }
  catch (e) { return cheia('Não abriu', 'Confira a internet e abra o link de novo.'); }
  tema(R.dados.prof); tela();
})();
})();

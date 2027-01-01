/* Lectnex Business · minha foto: a pessoa troca a foto de enfeite da tela inicial por uma do próprio trabalho.
   A foto fica só neste aparelho (o mesmo banco das fotos das obras): não sobe para a conta nem entra no "baixar meus dados".
   Antes de entrar, a tela pergunta se aparece alguém: sem o sim da pessoa, a foto não é guardada. Dá para apagar a qualquer hora.
   Só entra onde a figura é enfeite. Onde ela conta alguma coisa (o baú do frete, a planta da casa, a marmita de cada prato), não. */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, svg, ui, A} = L, OB = () => L.mods.obra && L.mods.obra.u, redesenha = () => L.mods.camera.u.redesenha();
// por profissão: o título, a dica do encaixe e a proporção do lugar da foto (largura ÷ altura)
const ONDE = {
  mecanico: ['A sua oficina aqui', 'O carro no elevador ou a fachada. Evite mostrar a placa.', 1.5], pintor: ['A parede que você pintou', 'De frente e com luz, a cor aparece melhor.', 1.5],
  encanador: ['O seu serviço aqui', 'A pia, o registro ou a bancada de ferramentas.', 1.5], personal: ['O seu treino aqui', 'Você ou o espaço. Aluno só aparece se deixou.', 1],
  cabeleireiro: ['O seu trabalho aqui', 'Mostre o cabelo. De costas, sem rosto, já fica bonito.', 0.8],
  manicure: ['A unha que você fez aqui', 'Deixe só a mão no quadro.', 0.92],
  esteticista: ['O seu espaço aqui', 'Mostre a sala ou os produtos, não a cliente.', 0.86],
  diarista: ['A casa que você deixou brilhando', 'Sem endereço, conta ou retrato de família no quadro.', 1.9],
  motorista: ['O seu carro aqui', 'Deixe a placa fora do quadro.', 1.7],
  entregador: ['A sua moto aqui', 'Deixe a placa fora do quadro.', 1.55],
  barbeiro: ['O corte que você fez aqui', 'De lado ou de costas, sem rosto, já fica bonito.', 0.87],
  pedreiro: ['A obra que você fez aqui', 'Sem placa de rua nem número da casa no quadro.', 1.7],
  confeitaria: ['O seu bolo aqui', 'Deixe o bolo inteiro dentro do quadro.', 1.25],
  lanches: ['O seu lanche aqui', 'Deixe o lanche inteiro dentro do quadro.', 1.4]
};
const TEM = {}, LIDO = new Set(), chave = (f, k) => 'mf-' + f.id + (k ? '-' + k : '');
const guarda = x => { if (TEM[x.obra]) URL.revokeObjectURL(TEM[x.obra].url); TEM[x.obra] = {x, url: URL.createObjectURL(new Blob([x.buf], {type: x.tipo}))}; };
function le(c) {   // lê uma vez; se houver foto, refaz a tela
  if (LIDO.has(c) || !OB()) return; LIDO.add(c);
  OB().banco('readonly', b => b.get(c)).then(x => { if (!x || TEM[c]) return; guarda(x); if (!ui.ocupado && !ui.folha) redesenha(); }).catch(() => {});
}
// html é o bloco que já tem a foto da Lectnex: a primeira imagem dele é a que troca
function poe(f, html, k) {
  if (L.VER || !ONDE[f.cara] || !OB()) return html;
  const c = chave(f, k); le(c); const t = TEM[c];
  return `<div class="mf mf-${f.cara}${t ? ' tem' : ''}">${t ? html.replace(/<img class="([^"]*)"[^>]*>/, (m, cl) => `<img class="${cl} mf-i" src="${t.url}" alt="">`) : html}<button class="mf-b" data-a="mfAbre" data-k="${esc(k || '')}" aria-label="${t ? 'Trocar a minha foto' : 'Pôr a minha foto aqui'}">${svg('camera')}<span>Pôr a minha</span></button></div>`;
}

/* ---------- a janela: de onde vem, aparece alguém?, encaixe ---------- */
let M = null;
const dedo = () => matchMedia('(pointer:coarse)').matches, cx = () => document.querySelector('.mf-d');
function pinta() {
  let d = cx(); if (!d) { d = document.createElement('dialog'); d.className = 'mf-d'; document.querySelector('.app').appendChild(d); d.addEventListener('cancel', ev => { ev.preventDefault(); fecha(); }); d.addEventListener('click', ev => { if (ev.target === d && M && M.passo !== 'encaixe') fecha(); }); d.showModal(); }
  const o = ONDE[M.f.cara], b = (a, t, cl = 'sec', x = '') => `<button class="${cl}" data-a="${a}"${x}>${t}</button>`;
  d.classList.toggle('cheio', M.passo === 'encaixe'); d.setAttribute('aria-labelledby', 'mf-t');
  d.innerHTML = '<div class="mf-in">' + (M.passo === 'origem' ? `<h2 id="mf-t" tabindex="-1">${o[0]}</h2><p>A foto aparece só na sua tela inicial e fica só neste aparelho.</p>${dedo() ? b('mfPega', 'Tirar foto agora', 'pri', ' data-v="1"') + b('mfPega', 'Escolher da galeria') : b('mfPega', 'Escolher uma foto', 'pri')}${TEM[M.c] ? b('mfApaga', 'Apagar a minha foto', 'sec perigo') : ''}${b('mfFecha', TEM[M.c] ? 'Deixar como está' : 'Ficar com a foto da Lectnex')}`
    : M.passo === 'alguem' ? `<h2 id="mf-t" tabindex="-1">Aparece alguém na foto?</h2><p>Vale para cliente, colega ou a casa de alguém.</p>${b('mfQuem', 'Não aparece ninguém', 'pri', ' data-v="n"')}${b('mfQuem', 'Aparece, e a pessoa deixou', 'sec', ' data-v="s"')}${b('mfQuem', 'Aparece, mas não perguntei', 'sec', ' data-v="x"')}`
    : M.passo === 'naopode' ? `<h2 id="mf-t" tabindex="-1">Então esta não entra</h2><p>A foto não foi guardada. Peça primeiro: com o sim da pessoa, é só voltar aqui.</p>${b('mfVolta', 'Escolher outra', 'pri')}${b('mfFecha', 'Fechar')}`
    : `<h2 id="mf-t" tabindex="-1">Encaixe a foto</h2><p>${dedo() ? 'Arraste com o dedo' : 'Arraste'} até ficar bom.</p><div class="mf-p" tabindex="0" role="group" aria-label="Foto: arraste ou use as setas do teclado"><img alt="" draggable="false" src="${M.url}"><i style="aspect-ratio:${o[2]}"></i></div><label class="mf-z"><span class="mf-so">Tamanho da foto</span><b aria-hidden="true">−</b><input type="range" min="1" max="3" step="0.02" value="${M.z}"><b aria-hidden="true">+</b></label><p class="mf-dica">${o[1]}</p>${b('mfUsa', 'Usar esta foto', 'pri')}${b('mfVolta', 'Escolher outra')}`) + '</div>';
  const t = d.querySelector('#mf-t'); if (t) t.focus({preventScroll: true});
  if (M.passo === 'encaixe') encaixe(d);
}
function limpa() { if (M && M.url) URL.revokeObjectURL(M.url); if (M) M.url = ''; }
function fecha() { const d = cx(); limpa(); const k = M ? M.k : ''; M = null; ui.ocupado = false; if (d) { d.close(); d.remove(); } redesenha(); const e = [...document.querySelectorAll('.mf-b')].find(x => x.dataset.k === k); if (e) e.focus({preventScroll: true}); }
function encaixe(d) {
  const p = d.querySelector('.mf-p'), im = p.querySelector('img'), q = p.querySelector('i'), z = d.querySelector('input'), pts = new Map(); let dist = 0;
  const mede = () => { const fw = q.offsetWidth, fh = q.offsetHeight, s = Math.max(fw / M.w, fh / M.h) * M.z, lx = Math.max(0, (M.w * s - fw) / 2), ly = Math.max(0, (M.h * s - fh) / 2);
    M.x = Math.max(-lx, Math.min(lx, M.x)); M.y = Math.max(-ly, Math.min(ly, M.y)); Object.assign(M, {fw, fh, s}); im.style.width = M.w * s + 'px'; im.style.height = M.h * s + 'px'; im.style.transform = `translate(calc(-50% + ${M.x}px),calc(-50% + ${M.y}px))`; };
  const zoom = n => { n = Math.max(1, Math.min(3, n)); M.x *= n / M.z; M.y *= n / M.z; M.z = n; z.value = n; mede(); };
  const vao = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  p.addEventListener('pointerdown', ev => { p.setPointerCapture(ev.pointerId); pts.set(ev.pointerId, [ev.clientX, ev.clientY]); if (pts.size === 2) dist = vao(); });
  p.addEventListener('pointermove', ev => { const a = pts.get(ev.pointerId); if (!a || !M) return; pts.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (pts.size === 2) { const n = vao(); if (dist > 0) zoom(M.z * n / dist); dist = n; } else if (pts.size === 1) { M.x += ev.clientX - a[0]; M.y += ev.clientY - a[1]; mede(); } });
  ['pointerup', 'pointercancel'].forEach(n => p.addEventListener(n, ev => { pts.delete(ev.pointerId); dist = 0; }));
  p.addEventListener('keydown', ev => { const t = {ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12]}[ev.key]; if (!t) return; ev.preventDefault(); M.x += t[0]; M.y += t[1]; mede(); });
  z.addEventListener('input', () => zoom(+z.value)); new ResizeObserver(() => { if (M && p.isConnected) mede(); }).observe(p); mede();
}
// os avisos comuns ficam atrás da janela: aqui o recado aparece dentro dela
function diz(t) { const d = cx(); if (!d) return L.aviso(t); let e = d.querySelector('.mf-erro'); if (!e) { e = document.createElement('p'); e.className = 'mf-erro'; e.setAttribute('role', 'alert'); d.querySelector('.mf-in').appendChild(e); } e.textContent = t; }
async function recebe(arq) {
  const m = M; if (!m || !arq) return;
  if (!/^image\//.test(arq.type || '')) return diz('Escolha uma foto.');
  const blob = await OB().reduz(arq); if (M !== m) return; if (!blob) return diz('Não consegui ler esta foto. Tente outra.');
  limpa(); const url = URL.createObjectURL(blob), im = new Image(); im.src = url;
  try { await im.decode(); } catch (e) { URL.revokeObjectURL(url); return diz('Não consegui ler esta foto. Tente outra.'); }
  if (M !== m) return URL.revokeObjectURL(url);
  Object.assign(m, {url, im, w: im.naturalWidth, h: im.naturalHeight, z: 1, x: 0, y: 0, passo: 'alguem'}); pinta();
}
async function grava(x) { await OB().banco('readwrite', b => b.put(x)); LIDO.add(x.obra); guarda(x); }
let volta = null;
Object.assign(A, {
  mfAbre: el => { const f = L.ficha(); if (!f || L.VER || !ONDE[f.cara]) return; const k = el.dataset.k || ''; M = {f, k, c: chave(f, k), passo: 'origem', url: ''}; ui.ocupado = true; pinta(); },
  mfFecha: fecha,
  mfVolta: () => { if (!M) return; limpa(); M.passo = 'origem'; pinta(); },
  mfPega: el => { const e = document.createElement('input'); e.type = 'file'; e.accept = 'image/*'; e.className = 'mf-arq'; e.hidden = true; if (el.dataset.v) e.setAttribute('capture', 'environment'); document.querySelectorAll('.mf-arq').forEach(x => x.remove()); cx().appendChild(e); e.addEventListener('change', () => recebe(e.files && e.files[0])); e.click(); },
  mfQuem: el => { if (!M) return; if (el.dataset.v === 'x') { limpa(); M.im = null; M.passo = 'naopode'; } else { M.aut = el.dataset.v === 's' ? 1 : 0; M.passo = 'encaixe'; } pinta(); },
  mfUsa: async el => { const m = M; if (!m || !m.im || el.disabled) return; el.disabled = true;
    const r = ONDE[m.f.cara][2], c = document.createElement('canvas'), lw = m.fw / m.s, lh = m.fh / m.s; c.width = Math.round(Math.min(1170, Math.max(480, lw))); c.height = Math.round(c.width / r);
    c.getContext('2d').drawImage(m.im, (m.w - lw) / 2 - m.x / m.s, (m.h - lh) / 2 - m.y / m.s, lw, lh, 0, 0, c.width, c.height);
    try { const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.86)); await grava({id: m.c, obra: m.c, etapa: '', dia: L.mods.dinheiro.u.hoje(), aut: m.aut, tipo: 'image/jpeg', buf: await b.arrayBuffer()}); } catch (e) { el.disabled = false; return diz('Não consegui guardar a foto neste aparelho.'); }
    if (M === m) fecha(); L.aviso('Pronto: a sua foto está na tela inicial.'); },
  mfApaga: async () => { const m = M, t = m && TEM[m.c]; if (!t) return; try { await OB().banco('readwrite', b => b.delete(m.c)); } catch (e) { return diz('Não consegui apagar a foto. Tente de novo.'); }
    URL.revokeObjectURL(t.url); delete TEM[m.c]; volta = t.x; fecha(); L.aviso('Foto apagada.', 'Desfazer', 'mfDesfaz', 8000); setTimeout(() => { if (volta === t.x) volta = null; }, 8500); },
  mfDesfaz: async () => { const x = volta; volta = null; document.querySelectorAll('.aviso').forEach(e => e.remove()); if (!x) return; try { await grava(x); } catch (e) { return L.aviso('Não consegui trazer a foto de volta.'); } redesenha(); }
});
return {nome: 'minhafoto', u: {poe}, apagarTudo: () => { Object.keys(TEM).forEach(c => { URL.revokeObjectURL(TEM[c].url); delete TEM[c]; }); LIDO.clear(); volta = null; }};
});

/* Lectnex Business · câmera: as fotos que ficam só neste aparelho, para as ferramentas que precisam delas
   (barbeiro: o corte que o cliente autorizou; eletricista: a parede aberta). Usa o mesmo banco de fotos das obras
   (L.mods.obra.u): nada sobe para a conta, nada entra no "baixar meus dados" e tudo pode ser apagado.
   Cada foto pertence a uma chave (o cliente ou a planta) e, se precisar, a uma parte dela (o cômodo). */
(window.LX_MODULOS = window.LX_MODULOS || []).push(function (L) {
'use strict';
const {esc, ui} = L, {hoje} = L.mods.dinheiro.u, {ddmm} = L.mods.receber.u, OB = () => L.mods.obra && L.mods.obra.u;
const FT = {}, LIDO = new Set();
const redesenha = () => { const m = L.$('main'), y = m ? m.scrollTop : 0; L.render(); const n = L.$('main'); if (n) n.scrollTop = y; };
const lista = (k, parte) => (FT[k] || []).filter(x => parte === undefined || x.parte === parte);
function carrega(k) {   // lê uma vez e refaz a tela quando as fotos chegam
  if (LIDO.has(k) || L.VER || !OB()) return; LIDO.add(k);
  OB().banco('readonly', b => b.index('obra').getAll(k)).then(l => { const ja = FT[k] || [], ids = ja.map(x => x.id);
    FT[k] = (l || []).filter(x => !ids.includes(x.id)).map(x => ({id: x.id, parte: x.etapa || '', dia: x.dia, url: URL.createObjectURL(new Blob([x.buf], {type: x.tipo || 'image/jpeg'}))})).concat(ja).sort((a, b) => a.id < b.id ? -1 : 1);
    if (FT[k].length && !ui.ocupado) redesenha(); }).catch(() => { FT[k] = FT[k] || []; });
}
async function poe(k, parte, arq, max) {
  if (L.VER) { L.aviso('Só olhando: a foto não é guardada.'); return false; } if (!OB()) { L.aviso('Este aparelho não guarda fotos.'); return false; }
  if (!/^image\//.test(arq.type || '')) { L.aviso('Escolha uma foto.'); return false; }
  if (lista(k, parte).length >= max) { L.aviso('Cabem até ' + max + ' fotos aqui. Apague uma para pôr outra.'); return false; }
  const blob = await OB().reduz(arq); if (!blob) { L.aviso('Não consegui ler esta foto. Tente outra.'); return false; }
  const x = {id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), obra: k, etapa: parte || '', dia: hoje(), tipo: blob.type || 'image/jpeg', buf: null};
  try { x.buf = await blob.arrayBuffer(); await OB().banco('readwrite', b => b.put(x)); } catch (e) { L.aviso('Não consegui guardar a foto neste aparelho.'); return false; }
  (FT[k] = FT[k] || []).push({id: x.id, parte: x.etapa, dia: x.dia, url: URL.createObjectURL(blob)}); return true;
}
// apaga pelo banco, e não só pelo que está na tela: vale também para as que ainda não foram lidas
async function tira(k, quais) {
  const sai = x => !quais || quais(x);
  try { const l = await OB().banco('readonly', b => b.index('obra').getAll(k)), ids = (l || []).filter(x => sai({id: x.id, parte: x.etapa || ''})).map(x => x.id); await OB().banco('readwrite', b => { ids.forEach(i => b.delete(i)); }); } catch (e) { L.aviso('Não consegui apagar a foto. Tente de novo.'); return false; }
  (FT[k] || []).filter(sai).forEach(x => URL.revokeObjectURL(x.url)); FT[k] = (FT[k] || []).filter(x => !sai(x)); return true;
}
// a grade de fotos: toque abre; o botão "+ Foto" só aparece quando pode fotografar
const grade = (fs, a, cls, mais) => fs.length || mais ? `<div class="fotos">${fs.map(x => `<button class="ft" data-a="${a}" data-id="${esc(x.id)}" style="background-image:url(${x.url})" aria-label="Foto de ${ddmm(x.dia)}: abrir"><span>${x.dia === hoje() ? 'Hoje' : ddmm(x.dia)}</span></button>`).join('')}${mais ? `<label class="ft mais">+ Foto<input type="file" accept="image/*" class="${cls}" hidden></label>` : ''}</div>` : '';
// as fotos em JPEG, para o PDF
async function bytes(k) { const l = ((await OB().banco('readonly', b => b.index('obra').getAll(k))) || []).sort((a, b) => a.id < b.id ? -1 : 1), r = []; for (const x of l) { const b = await OB().paraJpeg(x); if (b) r.push({parte: x.etapa || '', dia: x.dia, b}); } return r; }
// manda o arquivo pelo celular ou, se não der, baixa. Volta: 'foi', 'baixou' ou 'desistiu'
async function manda(pdf, nome, titulo) {
  const arq = new File([pdf], nome, {type: 'application/pdf'});
  try { if (navigator.canShare && navigator.share && navigator.canShare({files: [arq]})) { await navigator.share({files: [arq], title: titulo}); return 'foi'; } } catch (e) { if (e && e.name === 'AbortError') return 'desistiu'; }
  const u = URL.createObjectURL(arq), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return 'baixou';
}
return {nome: 'camera', u: {lista, carrega, poe, tira, grade, bytes, manda, redesenha}, apagarTudo: () => { Object.keys(FT).forEach(k => { FT[k].forEach(x => URL.revokeObjectURL(x.url)); delete FT[k]; }); LIDO.clear(); }};
});

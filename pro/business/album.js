/* Lectnex Business · o álbum em PDF: um arquivo só, feito no próprio aparelho, com as fotos e o que foi feito em cada parte.
   Não usa biblioteca nem internet: monta o PDF na mão (páginas A4, letra Helvetica, fotos em JPEG do jeito que estão guardadas).
   window.LX_PDF.album({titulo, linhas: [texto], partes: [{titulo, textos: [texto], fotos: [Uint8Array JPEG]}], rodape}) → Uint8Array */
(function () {
'use strict';
const W = 595, H = 842, M = 42, LARG = W - 2 * M;
const WIN = {'€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151};
const byte = ch => { const c = ch.charCodeAt(0); return c < 256 && (c >= 160 || (c >= 32 && c < 127)) ? c : WIN[ch] || 63; };
const hex = t => '<' + [...String(t)].map(ch => byte(ch).toString(16).padStart(2, '0')).join('') + '>';
// largura aproximada na Helvetica (o bastante para quebrar linha com folga)
const larg = (t, tam, forte) => [...String(t)].reduce((s, ch) => s + (/[ijl.,;:!'|]/.test(ch) ? 0.25 : /[ftrI ()\-]/.test(ch) ? 0.34 : /[mwMW]/.test(ch) ? 0.86 : /[A-ZÀ-Ý]/.test(ch) ? 0.69 : 0.56), 0) * tam * (forte ? 1.06 : 1);
function quebra(t, tam, forte, max) { const out = []; let lin = '';
  String(t).split(/\s+/).filter(Boolean).forEach(p => { while (larg(p, tam, forte) > max) { const n = Math.max(1, Math.floor(p.length * max / larg(p, tam, forte)) - 1); out.push(...(lin ? [lin] : []), p.slice(0, n)); lin = ''; p = p.slice(n); }
    const c = lin ? lin + ' ' + p : p; if (larg(c, tam, forte) > max) { out.push(lin); lin = p; } else lin = c; });
  if (lin) out.push(lin); return out; }
// tamanho de um JPEG, lido do cabeçalho (ou null se não for um JPEG que o PDF aceite)
function jpeg(b) { if (!b || b.length < 12 || b[0] !== 0xFF || b[1] !== 0xD8) return null;
  for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xFF) return null; const m = b[i + 1]; if (m === 0xFF) { i++; continue; }
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) { const n = b[i + 9]; return n === 1 || n === 3 ? {h: b[i + 5] << 8 | b[i + 6], w: b[i + 7] << 8 | b[i + 8], n} : null; }
    i += 2 + (b[i + 2] << 8 | b[i + 3]); }
  return null; }

function album(d) {
  const pags = [], imgs = []; let ops = [], y = H - M;
  const nova = () => { if (ops.length) pags.push(ops); ops = []; ops.im = []; y = H - M; };
  ops.im = [];
  const cabe = alt => { if (y - alt < M + 26) nova(); };
  const txt = (t, tam, forte, cor, x = M) => { ops.push(`BT /F${forte ? 2 : 1} ${tam} Tf ${cor} rg ${x.toFixed(1)} ${y.toFixed(1)} Td ${hex(t)} Tj ET`); };
  const par = (t, tam, forte, cor, antes = 0, depois = 0) => { const ls = quebra(t, tam, forte, LARG); y -= antes; ls.forEach(l => { cabe(tam * 1.35); y -= tam; txt(l, tam, forte, cor); y -= tam * 0.35; }); y -= depois; };
  const PRETO = '0.09 0.11 0.13', CINZA = '0.36 0.39 0.43';
  par(d.capa || 'Álbum da obra', 11, true, CINZA, 0, 4); par(d.titulo || 'Obra', 24, true, PRETO, 0, 4); (d.linhas || []).forEach(l => par(l, 11.5, false, CINZA, 0, 1));
  y -= 8; ops.push(`0.8 0.82 0.85 RG 0.8 w ${M} ${y.toFixed(1)} m ${W - M} ${y.toFixed(1)} l S`); y -= 6;
  (d.partes || []).forEach(p => {
    cabe(p.fotos && p.fotos.length ? 240 : 60); par(p.titulo, 15, true, PRETO, 14, 3); (p.textos || []).forEach(l => par(l, 11.5, false, CINZA, 0, 1)); y -= 6;
    const fs = (p.fotos || []).map(b => ({b, j: jpeg(b)})).filter(x => x.j && x.j.w > 0 && x.j.h > 0), col = (LARG - 12) / 2, alt = 250;
    for (let i = 0; i < fs.length; i += 2) {   // duas por linha, alinhadas pelo alto; a linha tem a altura da foto mais alta
      const par2 = fs.slice(i, i + 2).map(x => { const e = Math.min(col / x.j.w, alt / x.j.h); return {x, w: x.j.w * e, h: x.j.h * e}; }), ah = Math.max(...par2.map(q => q.h)); cabe(ah + 12);
      par2.forEach((q, k) => { imgs.push(q.x); ops.im.push(imgs.length); ops.push(`q ${q.w.toFixed(2)} 0 0 ${q.h.toFixed(2)} ${(M + k * (col + 12)).toFixed(2)} ${(y - q.h).toFixed(2)} cm /Im${imgs.length} Do Q`); });
      y -= ah + 12; }
  });
  nova();
  pags.forEach((o, i) => { const t = (d.rodape ? d.rodape + ' · ' : '') + 'página ' + (i + 1) + ' de ' + pags.length; o.push(`BT /F1 9 Tf ${CINZA} rg ${M} ${M - 14} Td ${hex(t)} Tj ET`); });

  // os objetos: 1 catálogo, 2 páginas, 3 e 4 letras, depois as fotos, depois cada página e o seu conteúdo
  const enc = new TextEncoder(), partes = [], pos = []; let tam = 0;
  const poe = x => { const b = typeof x === 'string' ? enc.encode(x) : x; partes.push(b); tam += b.length; };
  const obj = (n, corpo, fluxo) => { pos[n] = tam; poe(`${n} 0 obj\n${corpo}\n`); if (fluxo) { poe('stream\n'); poe(fluxo); poe('\nendstream\n'); } poe('endobj\n'); };
  const nImg = imgs.length, pri = 5 + nImg, total = 4 + nImg + 2 * pags.length;
  poe('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${pags.length} /Kids [${pags.map((_, i) => (pri + 2 * i) + ' 0 R').join(' ')}] >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  imgs.forEach((x, i) => obj(5 + i, `<< /Type /XObject /Subtype /Image /Width ${x.j.w} /Height ${x.j.h} /ColorSpace /${x.j.n === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${x.b.length} >>`, x.b));
  pags.forEach((o, i) => { const c = enc.encode(o.join('\n')), xo = o.im.length ? ` /XObject << ${o.im.map(k => `/Im${k} ${4 + k} 0 R`).join(' ')} >>` : '';
    obj(pri + 2 * i, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xo} >> /Contents ${pri + 2 * i + 1} 0 R >>`);
    obj(pri + 2 * i + 1, `<< /Length ${c.length} >>`, c); });
  const ini = tam; poe(`xref\n0 ${total + 1}\n0000000000 65535 f \n`); for (let n = 1; n <= total; n++) poe(String(pos[n]).padStart(10, '0') + ' 00000 n \n');
  poe(`trailer\n<< /Size ${total + 1} /Root 1 0 R >>\nstartxref\n${ini}\n%%EOF\n`);
  const out = new Uint8Array(tam); let p = 0; partes.forEach(b => { out.set(b, p); p += b.length; });
  return {pdf: out, paginas: pags.length, fotos: nImg};
}
window.LX_PDF = {album, jpeg};
})();

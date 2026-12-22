// Capa da série (mesmo estilo de scripts/capas_reel/gerar.py), desenhada em canvas no navegador.
(() => {
const L = window.LEX = window.LEX || { clips: {} };
const F = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/main/scripts/capas_reel/';
L.capa = async ({ clip, t, n, linhas, brush, tema }) => {
  for (const [fam, f] of [['CA', 'anton-latin-400-normal.woff2'], ['CPM', 'permanent-marker-latin-400-normal.woff2'], ['CM', 'jetbrains-mono-latin-wght-normal.woff2']]) {
    const ff = new FontFace(fam, `url(${F}fontes/${f})`, fam === 'CM' ? { weight: '100 800' } : {}); await ff.load(); document.fonts.add(ff);
  }
  const logo = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = F + 'lectnex-logo-92.png'; });
  const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(L.clips[clip]);
  await new Promise(r => v.onloadeddata = r); v.currentTime = t; await new Promise(r => v.onseeked = r);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');
  x.fillStyle = '#0B1626'; x.fillRect(0, 0, 1080, 1920);
  const s = Math.max(1080 / v.videoWidth, 1920 / v.videoHeight), w = v.videoWidth * s, h = v.videoHeight * s;
  x.filter = 'saturate(1.05) contrast(1.08)'; x.drawImage(v, (1080 - w) / 2, (1920 - h) / 2, w, h); x.filter = 'none';
  x.save(); x.globalCompositeOperation = 'color'; x.globalAlpha = 0.28; x.fillStyle = '#0B3A4A'; x.fillRect(0, 0, 1080, 1920); x.restore();
  const g = x.createLinearGradient(0, 0, 0, 1920);
  [[0, 'rgba(11,22,38,.85)'], [.22, 'rgba(11,22,38,0)'], [.40, 'rgba(11,22,38,0)'], [.58, 'rgba(11,22,38,.78)'], [.78, 'rgba(11,22,38,.96)'], [1, '#0B1626']].forEach(([o, cl]) => g.addColorStop(o, cl));
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  // filete do topo
  x.font = '600 26px CM'; x.letterSpacing = '3.64px'; x.fillStyle = '#F3EDE1'; x.textBaseline = 'middle';
  const a = 'Nº ' + n, b = 'LEX E TIO BETO', wa = x.measureText(a).width, wb = x.measureText(b).width, yT = 270 + 17;
  x.fillText(a, 90, yT); x.fillText(b, 990 - wb, yT);
  x.fillStyle = 'rgba(243,237,225,.55)'; x.fillRect(90 + wa + 22, yT - 1, (990 - wb - 22) - (90 + wa + 22), 2);
  // título
  const up = linhas.map(l => l.toUpperCase()), mx = Math.max(...up.map(l => l.length));
  let tam = mx <= 9 ? 200 : (mx <= 11 ? 180 : 165); const btam = brush.length <= 8 ? 150 : (brush.length <= 11 ? 120 : 100);
  x.letterSpacing = '0px'; x.textBaseline = 'alphabetic';
  const larg = () => { x.font = `400 ${tam}px CA`; x.letterSpacing = (-0.005 * tam) + 'px'; return Math.max(...up.map(l => x.measureText(l).width)); };
  while (larg() > 924 && tam > 100) tam -= 4;
  const lh = tam * 1.04, bh = btam * 1.15, bottom = 1920 - 330, topo = bottom - (up.length * lh + 6 + bh);
  x.fillStyle = '#F3EDE1';
  up.forEach((l, i) => x.fillText(l, 86, topo + i * lh + lh / 2 + tam * 0.36));
  x.save(); const by = topo + up.length * lh + 6; x.translate(90, by + bh / 2); x.rotate(-4 * Math.PI / 180);
  x.font = `400 ${btam}px CPM`; x.letterSpacing = '0px'; x.fillStyle = '#00B4A2'; x.textBaseline = 'middle'; x.fillText(brush, 0, 0); x.restore();
  // rodapé
  const yR = 1920 - 250 - 32; x.drawImage(logo, 90, yR - 32, 64 * logo.width / logo.height, 64);
  x.font = '400 40px CA'; x.letterSpacing = '2.4px'; x.fillStyle = '#F3EDE1'; x.textBaseline = 'middle';
  x.fillText('LECTNEX', 90 + 64 * logo.width / logo.height + 16, yR + 2);
  x.font = '600 24px CM'; x.letterSpacing = '3.36px'; x.fillStyle = 'rgba(243,237,225,.75)';
  const tt = tema.toUpperCase(); x.fillText(tt, 990 - x.measureText(tt).width, yR);
  L.capaBlob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92));
  c.style.cssText = 'position:fixed;left:0;top:0;height:100vh;z-index:99998'; c.id = '__capa'; document.querySelectorAll('#__capa').forEach(e => e.remove()); document.body.appendChild(c);
  return L.capaBlob.size;
};
})();

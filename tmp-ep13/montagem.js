// Montagem do Lex Nº 12 dentro do navegador (canvas + MediaRecorder). Rascunho de trabalho.
(() => {
const BASE = 'https://raw.githubusercontent.com/Antenornonato7/lectnex/lex/ep12-bruto/tmp-ep12/';
const L = window.LEX = window.LEX || { clips: {} };
if (!L.ouvindo) {
  window.addEventListener('message', e => {
    if (e.data && e.data.lexclip) { L.clips[e.data.lexclip] = new Blob([e.data.buf], { type: 'video/mp4' }); L.ultimo = e.data.lexclip; }
  });
  L.ouvindo = true;
}
const get = async n => URL.createObjectURL(await (await fetch(BASE + n)).blob());
const vid = url => new Promise((res, rej) => { const v = document.createElement('video'); v.src = url; v.muted = false; v.volume = 1; v.playsInline = true; v.preload = 'auto';
  v.oncanplaythrough = () => res(v); v.onerror = () => rej(new Error('video ' + url)); v.load(); });
L.fontes = async () => {
  for (const [fam, file, w] of [['LInter', 'Inter-800.ttf', '800'], ['LMono', 'JetBrainsMono-600.ttf', '600']]) {
    const f = new FontFace(fam, `url(${BASE + file})`, { weight: w }); await f.load(); document.fonts.add(f);
  }
};
function caixa(ctx, lines, a) {
  ctx.save(); ctx.globalAlpha = a; ctx.font = '800 70px LInter'; ctx.textBaseline = 'middle';
  let y = 1400;
  for (const segs of lines) {
    const gap = 16, W = segs.reduce((s, [t]) => s + ctx.measureText(t).width, 0) + gap * (segs.length - 1);
    let x = (1080 - W) / 2;
    ctx.fillStyle = 'rgba(255,255,255,0.84)'; ctx.beginPath(); ctx.roundRect(x - 26, y - 54, W + 52, 108, 22); ctx.fill();
    for (const [t, hl] of segs) {
      const w = ctx.measureText(t).width;
      if (hl) { ctx.fillStyle = '#F39200'; ctx.beginPath(); ctx.roundRect(x - 10, y - 44, w + 20, 88, 14); ctx.fill(); ctx.fillStyle = '#FFFFFF'; }
      else ctx.fillStyle = '#0C1626';
      ctx.fillText(t, x, y + 3); x += w + gap;
    }
    y += 132;
  }
  ctx.restore();
}
function rodape(ctx) {
  ctx.save(); ctx.font = '600 24px LMono'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 6;
  ctx.fillText('exemplo ilustrativo · educacional, não é recomendação', 540, 1868); ctx.restore();
}
L.montar = async (plano) => {
  await L.fontes();
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const ctx = c.getContext('2d');
  c.style.cssText = 'position:fixed;left:0;top:0;height:100vh;z-index:99999;background:#000'; document.body.appendChild(c);
  const itens = [];
  for (const p of plano) {
    const url = p.tipo === 'cena' ? URL.createObjectURL(L.clips[p.nome]) : await get(p.nome);
    const v = await vid(url); const it = { ...p, v, dur: Math.min(p.dur || v.duration, v.duration) };
    // voz do Lex lida por cima de um cartão: só o som de outra cena do Gemini
    if (p.voz && L.clips[p.voz]) it.va = await vid(URL.createObjectURL(L.clips[p.voz]));
    itens.push(it);
  }
  const ac = new AudioContext(); await ac.resume();
  const buf = await ac.decodeAudioData(await (await fetch(BASE + 'trilha.m4a')).arrayBuffer());
  const dest = ac.createMediaStreamDestination();
  // trilha baixa por baixo das falas; o som de cada cena (vozes do Gemini) entra cheio
  const src = ac.createBufferSource(); src.buffer = buf; const gT = ac.createGain(); gT.gain.value = plano.trilha ?? 0.22; src.connect(gT).connect(dest);
  for (const it of itens) { const s = ac.createMediaElementSource(it.v); const g = ac.createGain(); g.gain.value = it.vol ?? (it.tipo === 'cena' ? 1 : 0); s.connect(g).connect(dest); }
  for (const it of itens) if (it.va) { const s = ac.createMediaElementSource(it.va); const g = ac.createGain(); g.gain.value = 1; s.connect(g).connect(dest); }
  const st = c.captureStream(30); st.addTrack(dest.stream.getAudioTracks()[0]);
  const rec = new MediaRecorder(st, { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', videoBitsPerSecond: plano.vbps || 1.6e6, audioBitsPerSecond: 128000 });
  const partes = []; rec.ondataavailable = e => e.data.size && partes.push(e.data);
  const fim = new Promise(r => rec.onstop = r);
  rec.start(1000); src.start(); const T0 = performance.now();
  for (const it of itens) {
    it.v.currentTime = it.de || 0; await it.v.play(); if (it.va) { it.va.currentTime = it.vozDe || 0; setTimeout(() => it.va.play(), (it.vozEm || 0.4) * 1000); } const s = performance.now();
    await new Promise(res => {
      const f = () => {
        const t = (performance.now() - s) / 1000;
        ctx.drawImage(it.v, 0, 0, 1080, 1920);
        if (it.tipo === 'cena') {
          for (const cp of (it.legendas || [])) if (t >= cp.t0 && t < cp.t1) caixa(ctx, cp.linhas, Math.max(0, Math.min(1, (t - cp.t0) / 0.25, (cp.t1 - t) / 0.25)));
          rodape(ctx);
        }
        if (t >= it.dur - 0.03 || it.v.ended) return res();
        requestAnimationFrame(f);
      };
      f();
    });
    it.v.pause(); if (it.va) it.va.pause();
  }
  rec.stop(); src.stop(); await fim; c.remove();
  L.final = new Blob(partes, { type: 'video/mp4' });
  return { bytes: L.final.size, segundos: (performance.now() - T0) / 1000 };
};
})();

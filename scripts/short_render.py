"""Shorts didáticos da Lectnex (1080×1920, 30 fps): infográfico animado + narração + legenda palavra por palavra.
Roteiro em shorts/<nome>.json (falas com "texto", "fala" para a voz e "cena"); áudio de cada fala em <pasta>/NN.wav
(scripts/short_tts.py). Cenas: titulo, conta, cartao, barras, alerta, lista, fecho.
Uso: python3 scripts/short_render.py shorts/pl.json pasta_audio saida.mp4"""
import json
import math
import os
import subprocess
import sys
import wave

from PIL import Image, ImageDraw, ImageFont

AQUI = os.path.dirname(os.path.abspath(__file__))
FD = os.path.join(AQUI, 'fonts')
W, H, FPS, M = 1080, 1920, 30, 84
PAPEL, TINTA, MUDO, LINHA = (244, 239, 229), (12, 26, 42), (98, 110, 126), (219, 211, 196)
TEAL, TEAL_D, LARANJA, VERM = (0, 153, 136), (0, 117, 108), (243, 146, 0), (196, 64, 52)
CACHE = {}


def f(nome, tam):
    k = (nome, tam)
    if k not in CACHE:
        CACHE[k] = ImageFont.truetype(os.path.join(FD, nome), tam)
    return CACHE[k]


SERIF, BOLD, MED, MONO = 'DMSerifDisplay-Regular.ttf', 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
ease = lambda x: 1 - (1 - max(0, min(1, x))) ** 3
eback = lambda x: 1 + 2.2 * (max(0, min(1, x)) - 1) ** 3 + 1.2 * (max(0, min(1, x)) - 1) ** 2


def quebra(d, txt, fo, larg):
    out, l = [], ''
    for p in txt.split():
        t = (l + ' ' + p).strip()
        if d.textlength(t, font=fo) <= larg: l = t
        else: out.append(l); l = p
    if l: out.append(l)
    return out


def texto_destaque(d, xy, txt, fo, cor, destaques, cor_d, alpha=255):
    """Escreve uma linha com as palavras de destaque em outra cor."""
    x, y = xy
    for p in txt.split(' '):
        limpo = p.strip('.,:;?!()').lower()
        c = cor_d if any(limpo == q.lower() or q.lower() in p.lower() and len(q) > 3 for q in destaques) else cor
        d.text((x, y), p, font=fo, fill=c + (alpha,))
        x += d.textlength(p + ' ', font=fo)


def base(t, n, idx, prog, serie):
    im = Image.new('RGB', (W, H), PAPEL); d = ImageDraw.Draw(im, 'RGBA')
    for gx in range(0, W, 54): d.line([(gx, 0), (gx, H)], fill=(0, 0, 0, 10))
    for gy in range(0, H, 54): d.line([(0, gy), (W, gy)], fill=(0, 0, 0, 10))
    # topo: marca, série e barra de progresso por fala
    d.text((M, 96), 'Lect', font=f(BOLD, 46), fill=TINTA); d.text((M + d.textlength('Lect', font=f(BOLD, 46)), 96), 'nex', font=f(BOLD, 46), fill=TEAL_D)
    tw = d.textlength(serie, font=f(MONO, 24)) + 40
    d.rounded_rectangle([W - M - tw, 100, W - M, 148], 24, outline=TINTA + (90,), width=2)
    d.text((W - M - tw + 20, 110), serie, font=f(MONO, 24), fill=TINTA)
    seg = (W - 2 * M - (n - 1) * 10) / n
    for i in range(n):
        x0 = M + i * (seg + 10)
        d.rounded_rectangle([x0, 186, x0 + seg, 194], 4, fill=(0, 0, 0, 30))
        fr = 1 if i < idx else prog if i == idx else 0
        if fr > 0: d.rounded_rectangle([x0, 186, x0 + seg * fr, 194], 4, fill=TEAL_D)
    d.text((M, H - 118), 'lectnex.com.br · conteúdo educacional, não é recomendação', font=f(MONO, 24), fill=MUDO)
    return im, d


def rotulo(d, txt, y, a):
    tw = d.textlength(txt, font=f(MONO, 24)) + 36
    d.rounded_rectangle([M, y, M + tw, y + 46], 23, fill=LARANJA + (int(40 * a),), outline=LARANJA + (int(255 * a),), width=2)
    d.text((M + 18, y + 9), txt, font=f(MONO, 24), fill=(150, 80, 0, int(255 * a)))


def cena(im, d, c, t, dest):
    """Desenha a cena c no instante t (s desde o início da fala)."""
    a = ease(t / 0.45); dy = int(40 * (1 - a)); A = int(255 * a)
    tipo, top = c['tipo'], 470
    if c.get('rotulo'): rotulo(d, c['rotulo'], top, a); top += 80
    if tipo == 'titulo':
        y = 560 + dy
        for l in quebra(d, c['titulo'], f(SERIF, 160), W - 2 * M):
            texto_destaque(d, (M, y), l, f(SERIF, 160), TINTA, [], TEAL_D, A); y += 172
        a2 = ease((t - 0.5) / 0.4)
        if c.get('sub') and a2 > 0:
            tw = d.textlength(c['sub'], font=f(BOLD, 44)) + 60
            d.rounded_rectangle([M, y + 50, M + tw, y + 130], 40, fill=TINTA + (int(255 * a2),))
            d.text((M + 30, y + 66), c['sub'], font=f(BOLD, 44), fill=(244, 239, 229, int(255 * a2)))
    elif tipo == 'conta':
        y = top + 140
        for li in c['linhas']:
            toks = li.split(' '); x = M
            tam = 124
            while tam > 60 and d.textlength(li, font=f(SERIF, tam)) > W - 2 * M - 40: tam -= 4
            fo = f(SERIF, tam)
            larg = sum(d.textlength(tk + ' ', font=fo) for tk in toks); x = (W - larg) / 2
            for k, tk in enumerate(toks):
                ak = ease((t - 0.18 * k) / 0.35)
                if ak <= 0: break
                destq = any(q == tk.strip('.,') for q in dest)
                if destq:
                    tw = d.textlength(tk, font=fo)
                    d.rounded_rectangle([x - 14, y - 6, x + tw + 14, y + fo.size + 18], 18, fill=TEAL + (int(46 * ak),))
                d.text((x, y + int(20 * (1 - ak))), tk, font=fo, fill=(TEAL_D if destq else TINTA) + (int(255 * ak),))
                x += d.textlength(tk + ' ', font=fo)
            y += fo.size + 60
    elif tipo in ('cartao', 'alerta'):
        cor = LARANJA if tipo == 'alerta' else TEAL_D
        s = 0.9 + 0.1 * eback(t / 0.5)
        cw, ch = int((W - 2 * M) * s), int(520 * s); x0, y0 = (W - cw) // 2, top + 60 + dy
        d.rounded_rectangle([x0 + 10, y0 + 14, x0 + cw + 10, y0 + ch + 14], 36, fill=(0, 0, 0, int(28 * a)))
        d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], 36, fill=(255, 255, 255, A), outline=cor + (A,), width=4)
        if tipo == 'alerta':
            cx, cy = x0 + 90, y0 + 110
            d.polygon([(cx, cy - 46), (cx + 52, cy + 40), (cx - 52, cy + 40)], fill=LARANJA + (A,))
            d.text((cx - 7, cy - 18), '!', font=f(BOLD, 56), fill=(255, 255, 255, A))
        fo = f(SERIF, 136 if len(c['valor']) < 10 else 104)
        d.text((x0 + 60, y0 + 170), c['valor'], font=fo, fill=cor + (A,))
        a2 = ease((t - 0.45) / 0.4); yy = y0 + 200 + fo.size
        for l in quebra(d, c['legenda'], f(MED, 46), cw - 120):
            d.text((x0 + 60, yy), l, font=f(MED, 46), fill=MUDO + (int(255 * a2),)); yy += 60
    elif tipo == 'barras':
        mx = max(v for _, v in c['itens']); y = top + 120
        for k, (nome, v) in enumerate(c['itens']):
            ak = ease((t - 0.35 * k) / 0.9)
            d.text((M, y), nome, font=f(BOLD, 50), fill=TINTA + (int(255 * min(1, ak * 3)),))
            bw = (W - 2 * M - 160) * v / mx * ak
            cor = TEAL_D if k == 0 else LARANJA
            d.rounded_rectangle([M, y + 76, M + max(8, bw), y + 176], 20, fill=cor + (230,))
            d.text((M + max(8, bw) + 24, y + 86), f'{v * min(1, ak):.0f}' if ak < 1 else f'{v}', font=f(SERIF, 84), fill=TINTA)
            d.text((M + 20, y + 112), 'P/L', font=f(MONO, 28), fill=(255, 255, 255, int(255 * ak))) if bw > 120 else None
            y += 300
    elif tipo == 'lista':
        y = top + 120
        for k, it in enumerate(c['itens']):
            ak = ease((t - 0.45 * k) / 0.45)
            if ak <= 0: break
            x = M + int(60 * (1 - ak))
            d.rounded_rectangle([x, y, W - M, y + 150], 30, fill=(255, 255, 255, int(255 * ak)), outline=LINHA + (int(255 * ak),), width=3)
            d.ellipse([x + 36, y + 41, x + 104, y + 109], fill=TEAL_D + (int(255 * ak),))
            d.line([(x + 52, y + 76), (x + 66, y + 92), (x + 90, y + 60)], fill=(255, 255, 255, int(255 * ak)), width=8)
            d.text((x + 140, y + 44), it, font=f(BOLD, 56), fill=TINTA + (int(255 * ak),))
            y += 190
    elif tipo == 'fecho':
        try:
            lg = Image.open(os.path.join(AQUI, '..', 'assets', 'brand', 'logo-transparente.png')).convert('RGBA')
            s = int(300 * (0.85 + 0.15 * eback(t / 0.6))); lg = lg.resize((s, s))
            lg.putalpha(lg.getchannel('A').point(lambda v: int(v * a)))
            im.paste(lg, ((W - s) // 2, 560 - s // 2), lg)
        except Exception:
            pass
        for k, (txt, fo, cor) in enumerate([('Siga a Lectnex', f(SERIF, 120), TINTA), ('um indicador por dia,', f(MED, 50), MUDO), ('explicado do zero', f(MED, 50), MUDO)]):
            ak = ease((t - 0.3 - 0.2 * k) / 0.4); tw = d.textlength(txt, font=fo)
            d.text(((W - tw) / 2, 800 + k * 110 + (0 if k == 0 else 50)), txt, font=fo, fill=cor + (int(255 * ak),))


def legenda(d, palavras, t):
    """Legenda estilo karaokê: janela de ~6 palavras, a palavra falada agora em destaque."""
    atual = max((i for i, (_, t0, _) in enumerate(palavras) if t0 <= t), default=0)
    ini = (atual // 6) * 6; jan = palavras[ini:ini + 6]
    fo = f(BOLD, 64); linhas, l = [], []
    for w in jan:
        if l and d.textlength(' '.join(x[0] for x in l + [w]), font=fo) > W - 2 * M - 80: linhas.append(l); l = []
        l.append(w)
    if l: linhas.append(l)
    alt = len(linhas) * 84 + 56; y0 = 1500 - alt // 2
    d.rounded_rectangle([M - 10, y0, W - M + 10, y0 + alt], 30, fill=TINTA + (240,))
    y = y0 + 28
    for ln in linhas:
        larg = d.textlength(' '.join(x[0] for x in ln), font=fo); x = (W - larg) / 2
        for w, t0, t1 in ln:
            on = palavras.index((w, t0, t1)) == atual
            cor = (255, 196, 64) if on else ((244, 239, 229) if t0 <= t else (150, 160, 175))
            d.text((x, y), w, font=fo, fill=cor)
            x += d.textlength(w + ' ', font=fo)
        y += 84


def dur_wav(p):
    with wave.open(p) as w:
        return w.getnframes() / w.getframerate()


def main():
    R = json.load(open(sys.argv[1], encoding='utf-8')); pasta, saida = sys.argv[2], sys.argv[3]
    falas = R['falas']; n = len(falas)
    durs = [dur_wav(os.path.join(pasta, f'{i:02d}.wav')) for i in range(n)]
    gap = 0.12; inicios = []
    acc = 0.3
    for dd in durs: inicios.append(acc); acc += dd + gap
    total = acc + 0.6
    # tempos de cada palavra: proporcionais ao tamanho, dentro da duração da fala
    pal = []
    for i, fl in enumerate(falas):
        ws = fl['texto'].split(); pesos = [len(w) + 2 for w in ws]; s = sum(pesos); t = inicios[i]; ef = durs[i] - 0.2
        L = []
        for w, p in zip(ws, pesos):
            dt_ = ef * p / s; L.append((w, t, t + dt_)); t += dt_
        pal.append(L)
    # áudio: falas nos seus inícios + trilha baixinha da vinheta (se existir)
    tmp = saida + '.wav'
    filt, ins = [], []
    for i in range(n):
        ins += ['-i', os.path.join(pasta, f'{i:02d}.wav')]
        filt.append(f'[{i}:a]aresample=44100,adelay={int(inicios[i] * 1000)}|{int(inicios[i] * 1000)}[a{i}]')
    vin = os.path.join(AQUI, '..', 'assets', 'social', 'vinheta.mp4'); extra = ''
    if os.path.exists(vin):
        ins += ['-stream_loop', '-1', '-i', vin]
        filt.append(f'[{n}:a]aresample=44100,volume=0.10,atrim=0:{total:.2f},afade=t=out:st={total - 1:.2f}:d=1[bg]'); extra = '[bg]'
    filt.append(''.join(f'[a{i}]' for i in range(n)) + extra + f'amix=inputs={n + (1 if extra else 0)}:normalize=0,atrim=0:{total:.2f}[out]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(filt), '-map', '[out]', '-ac', '2', tmp], check=True)
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', tmp,
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest',
                          '-movflags', '+faststart', saida], stdin=subprocess.PIPE)
    for k in range(int(total * FPS)):
        t = k / FPS
        i = max((j for j in range(n) if inicios[j] - 0.15 <= t), default=0)
        tl = t - inicios[i]; prog = max(0, min(1, tl / (durs[i] + gap)))
        im, d = base(t, n, i, prog, R.get('serie', 'LECTNEX'))
        c = falas[i]['cena']; cena(im, d, c, tl, c.get('destaque', []))
        legenda(d, pal[i], t)
        p.stdin.write(im.tobytes())
    p.stdin.close(); p.wait(); os.remove(tmp)
    print(saida, f'{total:.1f}s')


if __name__ == '__main__':
    main()

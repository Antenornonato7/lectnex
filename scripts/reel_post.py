"""Reel/TikTok do post do dia (1080×1920, ~18-24 s) a partir do texto do X do pacote social da semana.
Abertura: 3 s da vinheta (assets/social/vinheta.mp4) com o gancho por cima → 2 a 3 cartões com o conteúdo
(tempo de tela acompanha o tamanho do texto) → fecho com o logo (assets/social/fecho.mp4).
Uso: python3 scripts/reel_post.py texto.txt saida.mp4 [rotulo]   (rotulo: ex. "QUA 16/12")"""
import os
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, ORANGE, TEAL_L, WHITE, fonte, quebrar  # noqa: E402

RAIZ = os.path.join(os.path.dirname(__file__), '..')
W, H, M = 1080, 1920, 84
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
VIN, FEC = os.path.join(RAIZ, 'assets/social/vinheta.mp4'), os.path.join(RAIZ, 'assets/social/fecho.mp4')
INTRO = 3.0


def blocos(texto):
    ps = [p.strip() for p in texto.strip().split('\n\n') if p.strip()]
    gancho, resto = ps[0], ps[1:]
    cards, atual = [], []
    for p in resto:  # junta parágrafos curtos no mesmo cartão (até ~170 caracteres)
        if atual and sum(len(x) for x in atual) + len(p) > 170:
            cards.append(atual); atual = []
        atual.append(p)
    if atual: cards.append(atual)
    return gancho, cards[:3]


def png_gancho(txt, rot, arq):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = fonte(B, 92); ls = quebrar(d, txt, f, W - 2 * M, 5)
    alt = len(ls) * 104 + 150; y0 = 560
    d.rounded_rectangle([M - 30, y0 - 40, W - M + 30, y0 + alt], 28, fill=(6, 13, 23, 215))
    d.text((M, y0), rot, font=fonte(MO, 34), fill=ORANGE); y = y0 + 70
    for l in ls: d.text((M, y), l, font=f, fill=WHITE); y += 104
    d.rectangle([0, 0, W, 12], fill=TEAL_L)
    im.save(arq)


def png_card(paras, i, n, rot, arq):
    im = Image.new('RGB', (W, H), BG); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 12], fill=TEAL_L)
    d.text((M, 120), 'Lect', font=fonte(B, 48), fill=WHITE); d.text((M + d.textlength('Lect', font=fonte(B, 48)), 120), 'nex', font=fonte(B, 48), fill=TEAL_L)
    tag = f'{rot} · {i}/{n}'; d.text((W - M - d.textlength(tag, font=fonte(MO, 30)), 136), tag, font=fonte(MO, 30), fill=MUTED)
    linhas = []
    for p in paras:
        for l in p.split('\n'):
            l = l.strip()
            if l: linhas.append(l)
        linhas.append('')
    f, fb = fonte(B, 72), fonte(B, 72)
    blocos_txt = []
    for l in linhas[:-1]:
        if not l: blocos_txt.append(('', None)); continue
        bullet = l[:1] in '•-' or (l[:2].rstrip('.').isdigit() and l[1:3].startswith('.'))
        fonte_l = fb if bullet else f
        for q in quebrar(d, l.lstrip('•- ').strip() if l[:1] in '•-' else l, fonte_l, W - 2 * M - (50 if bullet else 0), 6):
            blocos_txt.append((q, bullet)); bullet = None if bullet else bullet
    alt = sum(44 if not t else 96 for t, _ in blocos_txt); y = max(330, (H - alt) // 2 - 60)
    d.rounded_rectangle([M - 36, y - 56, W - M + 36, y + alt + 40], 30, fill=CARD, outline=LINE, width=3)
    for t, bl in blocos_txt:
        if not t: y += 44; continue
        if bl: d.ellipse([M, y + 26, M + 18, y + 44], fill=ORANGE); d.text((M + 50, y), t, font=fb, fill=WHITE)
        else: d.text((M + (50 if bl is None and False else 0), y), t, font=f, fill=WHITE)
        y += 96
    d.text((M, H - 170), 'lectnex.com.br · conteúdo educacional, não é recomendação', font=fonte(MO, 28), fill=MUTED)
    im.save(arq)


def rodar(*a):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *a], check=True)


def main():
    texto, saida = open(sys.argv[1], encoding='utf-8').read(), sys.argv[2]
    rot = (sys.argv[3] if len(sys.argv) > 3 else '').upper() or 'LECTNEX'
    gancho, cards = blocos(texto)
    tmp = tempfile.mkdtemp()
    png_gancho(gancho, rot, f'{tmp}/g.png')
    segs = []
    rodar('-t', str(INTRO), '-i', VIN, '-loop', '1', '-t', str(INTRO), '-i', f'{tmp}/g.png', '-filter_complex',
          "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30[v];[1:v]format=rgba,fade=t=in:st=0.25:d=0.35:alpha=1[g];[v][g]overlay=0:0,format=yuv420p",
          '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', f'{tmp}/s0.mp4'); segs.append(f'{tmp}/s0.mp4')
    for i, c in enumerate(cards, 1):
        png_card(c, i, len(cards), rot, f'{tmp}/c{i}.png')
        dur = max(3.2, min(6.5, sum(len(x) for x in c) / 15))
        rodar('-loop', '1', '-t', f'{dur:.2f}', '-i', f'{tmp}/c{i}.png', '-vf', 'fps=30,format=yuv420p,fade=t=in:d=0.3',
              '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', f'{tmp}/s{i}.mp4'); segs.append(f'{tmp}/s{i}.mp4')
    rodar('-i', FEC, '-vf', 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p',
          '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', f'{tmp}/sf.mp4'); segs.append(f'{tmp}/sf.mp4')
    open(f'{tmp}/lista.txt', 'w').write(''.join(f"file '{s}'\n" for s in segs))
    rodar('-f', 'concat', '-safe', '0', '-i', f'{tmp}/lista.txt', '-c', 'copy', f'{tmp}/v.mp4')
    tot = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f'{tmp}/v.mp4'], capture_output=True, text=True).stdout)
    fim = 4.5; meio = tot - fim
    # trilha: som da vinheta até o fecho (com fade), depois o som do fecho
    rodar('-i', f'{tmp}/v.mp4', '-i', VIN, '-i', FEC, '-filter_complex',
          f"[1:a]aloop=loop=-1:size=2e9,atrim=0:{meio:.2f},afade=t=out:st={meio - 0.6:.2f}:d=0.6,volume=0.8[a1];[2:a]atrim=0:{fim}[a2];[a1][a2]concat=n=2:v=0:a=1[a]",
          '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', saida)
    print(f'{saida} {tot:.1f}s')


if __name__ == '__main__':
    main()

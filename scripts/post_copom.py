"""Carrossel do Copom (Instagram 1080×1350, 4 lâminas) na identidade Lectnex, inspirado no formato "um número grande + a escada das
decisões" (referência: posts de política monetária de bancos centrais), sem copiar arte de ninguém.

Fonte das decisões: LX.copom2026 em assets/lectnex-core.js (preenchido pela rotina da noite com o comunicado oficial do BCB).
Uso: python3 scripts/post_copom.py pasta_saida [AAAA-MM-DD]   → lamina-1..4.png e legenda.txt
"""
import datetime as dt
import os
import re
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, ORANGE, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402

W, H, M = 1080, 1350, 84
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
br = lambda v: f'{v:.2f}'.replace('.', ',')


def decisoes():
    js = open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'lectnex-core.js'), encoding='utf-8').read()
    bloco = re.search(r'LX\.copom2026\s*=\s*\[(.*?)\];', js, re.S).group(1)
    out = []
    for d, txt in re.findall(r"\['(\d{4}-\d{2}-\d{2})',\s*'([^']*)'\]", bloco):
        m = re.match(r'([\d,]+)%\s*\((.*)\)', txt)
        if m:
            out.append((dt.date.fromisoformat(d), float(m.group(1).replace(',', '.')), m.group(2)))
    return out


def fundo(n, total):
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    for x in range(0, W, 54):
        d.line([(x, 0), (x, H)], fill='#0A1422')
    for y in range(0, H, 54):
        d.line([(0, y), (W, y)], fill='#0A1422')
    # moldura com canto cortado (marca da série)
    c = 70
    d.line([(40, 40), (W - 40, 40), (W - 40, H - 40 - c), (W - 40 - c, H - 40), (40, H - 40), (40, 40)], fill='#123047', width=3)
    fb = fonte(B, 40)
    d.text((M, 86), 'Lect', font=fb, fill=WHITE)
    d.text((M + d.textlength('Lect', font=fb), 86), 'nex', font=fb, fill=TEAL_L)
    tag = f'{n}/{total}'
    d.rounded_rectangle([W - M - 96, 82, W - M, 132], radius=25, fill=CARD)
    d.text((W - M - 48 - d.textlength(tag, font=fonte(MO, 26)) / 2, 92), tag, font=fonte(MO, 26), fill=MUTED)
    d.text((M, H - 92), 'lectnex.com.br · educacional, não é recomendação', font=fonte(MO, 22), fill=MUTED)
    return im, d


def escada(d, dec, x0, y0, x1, y1, destaque=True, fs=26):
    vs = [v for _, v, _ in dec]
    lo, hi = min(vs) - 0.25, max(vs) + 0.25
    Y = lambda v: y1 - (v - lo) / (hi - lo) * (y1 - y0)
    X = lambda i: x0 + i * (x1 - x0) / max(1, len(dec) - 1)
    d.line([(x0 - 20, y1 + 30), (x1 + 20, y1 + 30)], fill=LINE, width=2)
    pts = []
    for i, (data, v, _) in enumerate(dec):
        if pts:
            pts.append((X(i), pts[-1][1]))
        pts.append((X(i), Y(v)))
    d.line(pts, fill=TEAL_L, width=6, joint='curve')
    usados = set()
    for i, (data, v, mov) in enumerate(dec):
        ult = i == len(dec) - 1
        r = 16 if ult else 10
        d.ellipse([X(i) - r, Y(v) - r, X(i) + r, Y(v) + r], fill=ORANGE if ult and destaque else TEAL_L)
        rot = f'{data.day}/{data.month}'
        d.text((X(i) - d.textlength(rot, font=fonte(MO, fs - 4)) / 2, y1 + 44), rot, font=fonte(MO, fs - 4), fill=ORANGE if ult else MUTED)
        if v not in usados:
            usados.add(v)
            d.text((x0 - 20 - d.textlength(br(v) + '%', font=fonte(MO, fs)) - 14, Y(v) - fs / 2 - 2), br(v) + '%', font=fonte(MO, fs), fill=WHITE if ult else MUTED)


def lamina1(dec, saida):
    data, v, mov = dec[-1]
    ant = dec[-2][1] if len(dec) > 1 else v
    verbo = 'MANTEVE' if abs(v - ant) < 1e-9 else ('CORTOU' if v < ant else 'SUBIU')
    im, d = fundo(1, 4)
    d.text((M, 210), 'META SELIC', font=fonte(B, 74), fill=WHITE)
    d.text((M, 300), f'COPOM · {data:%d/%m/%Y}', font=fonte(MO, 32), fill=MUTED)
    cor = TEAL_L if verbo == 'MANTEVE' else (VERDE if verbo == 'CORTOU' else VERMELHO)
    d.rounded_rectangle([M, 370, M + d.textlength(verbo, font=fonte(MO, 34)) + 44, 430], radius=12, fill=CARD, outline=cor, width=3)
    d.text((M + 22, 380), verbo, font=fonte(MO, 34), fill=cor)
    escada(d, dec[-5:], M + 150, 520, W - M - 40, 820)
    fn = fonte(B, 260)
    num = br(v)
    d.text((M - 8, 930), num, font=fn, fill=ORANGE)
    d.text((M + d.textlength(num, font=fn) + 6, 1080), '%', font=fonte(B, 110), fill=ORANGE)
    d.text((M, 1205), 'ao ano', font=fonte(R, 40), fill=MUTED)
    im.save(saida)
    return verbo


def lamina2(dec, saida):
    im, d = fundo(2, 4)
    ano = dec[-1][0].year
    ini, fim = dec[0][1], dec[-1][1]
    d.text((M, 200), f'{ano} em uma escada', font=fonte(B, 76), fill=WHITE)
    cortes = sum(1 for _, _, m in dec if m.startswith('−') or m.startswith('-'))
    sub = f'De {br(ini)}% para {br(fim)}%: {cortes} cortes de 0,25 e {len(dec) - cortes} manutenções em {len(dec)} reuniões.'
    for i, l in enumerate(quebrar(d, sub, fonte(R, 40), W - 2 * M, 3)):
        d.text((M, 300 + i * 52), l, font=fonte(R, 40), fill=MUTED)
    escada(d, dec, M + 150, 520, W - M - 30, 1060, fs=24)
    dif = fim - ini
    pp = ('−' if dif < 0 else '+' if dif > 0 else '') + br(abs(dif))
    d.text((M, 1150), f'No ano: {pp} ponto percentual', font=fonte(MO, 30), fill=TEAL_L)
    im.save(saida)


def lamina3(saida, verbo):
    im, d = fundo(3, 4)
    d.text((M, 200), 'Como o mercado', font=fonte(B, 76), fill=WHITE)
    d.text((M, 290), 'costuma reagir', font=fonte(B, 76), fill=TEAL_L)
    d.rounded_rectangle([M, 400, M + 300, 450], radius=10, fill=CARD)
    d.text((M + 18, 408), 'REAÇÃO TÍPICA', font=fonte(MO, 28), fill=ORANGE)
    txt = 'Decisão esperada mexe pouco na hora: o que conta é o tom do comunicado.' if verbo == 'MANTEVE' else 'Decisão fora do esperado costuma mexer forte já na abertura seguinte.'
    for i, l in enumerate(quebrar(d, txt, fonte(R, 38), W - 2 * M, 3)):
        d.text((M, 490 + i * 50), l, font=fonte(R, 38), fill=WHITE)
    itens = [('DI', 'Tom mais duro (juro alto por mais tempo): taxas futuras sobem. Tom mais brando: caem.'),
             ('WDO', 'Juro alto atrai capital e costuma segurar o dólar; sinal de corte tende a pressionar para cima.'),
             ('WIN', 'Juro alto pesa na bolsa (renda fixa compete com ações); alívio nos juros costuma ajudar o índice.')]
    y = 660
    for k, t in itens:
        d.rounded_rectangle([M, y, W - M, y + 170], radius=18, fill=CARD, outline='#123047', width=2)
        d.text((M + 30, y + 30), k, font=fonte(MO, 44), fill=TEAL_L)
        for i, l in enumerate(quebrar(d, t, fonte(R, 32), W - 2 * M - 210, 3)):
            d.text((M + 180, y + 28 + i * 42), l, font=fonte(R, 32), fill=WHITE)
        y += 190
    im.save(saida)


def lamina4(saida):
    im, d = fundo(4, 4)
    d.text((M, 260), 'Quer ver isso', font=fonte(B, 84), fill=WHITE)
    d.text((M, 360), 'no dia a dia?', font=fonte(B, 84), fill=TEAL_L)
    lis = ['Ciclo do Copom e curva de juros', 'Agenda com horário de Brasília', 'O que observar no WIN e no WDO', 'Leitura do Dia toda manhã']
    for i, t in enumerate(lis):
        y = 540 + i * 100
        d.ellipse([M, y + 8, M + 26, y + 34], fill=TEAL_L)
        d.text((M + 52, y), t, font=fonte(R, 42), fill=WHITE)
    d.rounded_rectangle([M, 1000, W - M, 1110], radius=20, fill=TEAL_L)
    tx = 'lectnex.com.br'
    d.text(((W - d.textlength(tx, font=fonte(B, 56))) / 2, 1020), tx, font=fonte(B, 56), fill=BG)
    d.text((M, 1150), 'Salve para consultar na próxima reunião', font=fonte(R, 34), fill=MUTED)
    im.save(saida)


def legenda(dec, verbo):
    data, v, _ = dec[-1]
    ini = dec[0][1]
    acao = {'MANTEVE': 'manteve', 'CORTOU': 'cortou', 'SUBIU': 'subiu'}[verbo]
    return (f'O Copom {acao} a Selic em {br(v)}% ao ano ({data:%d/%m}). 🏦\n\n'
            f'Em {data.year}, a taxa saiu de {br(ini)}% e chegou a {br(v)}% em {len(dec)} reuniões. Arraste para ver a escada do ano '
            'e como DI, dólar e mini índice costumam reagir.\n\n'
            'Fonte: comunicado do Copom (Banco Central do Brasil). Conteúdo educacional, não é recomendação.\n\n'
            '#copom #selic #juros #miniindice #minidolar #daytrade #B3 #lectnex')


def main():
    pasta = sys.argv[1] if len(sys.argv) > 1 else 'post-copom'
    os.makedirs(pasta, exist_ok=True)
    dec = decisoes()
    if len(sys.argv) > 2:
        dec = [x for x in dec if x[0] <= dt.date.fromisoformat(sys.argv[2])]
    verbo = lamina1(dec, f'{pasta}/lamina-1.png')
    lamina2(dec, f'{pasta}/lamina-2.png')
    lamina3(f'{pasta}/lamina-3.png', verbo)
    lamina4(f'{pasta}/lamina-4.png')
    open(f'{pasta}/legenda.txt', 'w', encoding='utf-8').write(legenda(dec, verbo))
    print(f'Carrossel do Copom em {pasta}/ ({verbo}, {br(dec[-1][1])}%)')


if __name__ == '__main__':
    main()

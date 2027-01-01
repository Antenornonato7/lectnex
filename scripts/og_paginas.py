"""Imagens de compartilhamento (Open Graph, 1200×630) das páginas principais: texto à esquerda + ilustração da série 3D à direita.
As ilustrações são as mesmas do site (geradas no Gemini no estilo da marca, em assets/academia e assets/hero).
Uso: python3 scripts/og_paginas.py   → reescreve assets/brand/og-*.jpg
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, MUTED, ORANGE, TEAL_L, WHITE, fonte, quebrar  # noqa: E402

RAIZ = os.path.join(os.path.dirname(__file__), '..')
W, H, M = 1200, 630, 64
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'

PAGINAS = [
    ('og-mercado', 'PAINEL DO DIA', 'Mercado Hoje', 'Selic, câmbio, agenda que move o mercado, mercados globais e notícias, em segundos.',
     ['SELIC · CDI · IPCA', 'AGENDA COPOM/FOMC', 'CÂMBIO'], 'assets/academia/B3-1200.webp'),
    ('og-macro', 'AGENDA ECONÔMICA', 'Agenda & Juros', 'Próximos dados, Copom, Boletim Focus, curva DI e o mapa "E se…?": como cada notícia chega ao WIN e ao WDO.',
     ['COPOM & FOCUS', 'CURVA DI1', 'E SE…?'], 'assets/hero/macro-1200.webp'),
    ('og-futuros', 'MINI ÍNDICE E MINI DÓLAR', 'WIN & WDO', 'Gráfico de 5 minutos, contrato vigente, plano do dia, calculadora de risco e diário com DARF.',
     ['GRÁFICO', 'GESTÃO DE RISCO', 'IR DAY TRADE'], 'assets/academia/tC-1200.webp'),
    ('og-acoes', 'RENDA VARIÁVEL', 'Ações B3', 'Cotação, gráfico, fundos donos de cada ação (dados CVM), mapa da bolsa e laboratório de opções.',
     ['FUNDOS DONOS', 'MAPA DA BOLSA', 'OPÇÕES'], 'assets/academia/tB-1200.webp'),
    ('og-ferramentas', 'CALCULADORAS, DATAS E AGENDA', 'Ferramentas do trader', 'Risco, IR do day trade, valor do ponto, vencimentos, renda fixa, dividendos e preço teto.',
     ['WIN E WDO', 'INVESTIMENTOS', 'GRÁTIS'], 'assets/hero/laboratorio-1200.webp', 0.30),
    ('og-glossario', 'GLOSSÁRIO DO TRADER', 'Os termos do mercado, explicados', 'Juros, futuros, ações, risco e impostos em português simples, com exemplo em reais.',
     ['67 TERMOS', 'COM EXEMPLO'], 'assets/hero/glossario-1200.webp'),
]


def logo(im, d, x, y):
    try:   # ícone da marca (mesmo do site)
        ic = Image.open(os.path.join(RAIZ, 'assets', 'brand', 'logo-transparente.png')).convert('RGBA').resize((52, 52), Image.LANCZOS)
        im.paste(ic, (x, y - 6), ic)
        x += 66
    except Exception:
        pass
    fb = fonte(B, 40)
    d.text((x, y), 'Lect', font=fb, fill=WHITE)
    d.text((x + d.textlength('Lect', font=fb), y), 'nex', font=fb, fill=TEAL_L)


def gerar(nome, tag, titulo, sub, chips, ilus, desloc=0.18):
    im = Image.new('RGB', (W, H), BG)
    # ilustração à direita, com transição suave para o fundo
    il = Image.open(os.path.join(RAIZ, ilus)).convert('RGB')
    ih = H
    iw = int(il.width * ih / il.height)
    il = il.resize((iw, ih), Image.LANCZOS)
    x0 = W - iw + int(iw * desloc)
    mask = Image.new('L', (iw, ih), 255)
    md = ImageDraw.Draw(mask)
    fade = int(iw * 0.45)
    for i in range(fade):
        md.line([(i, 0), (i, ih)], fill=int(255 * (i / fade) ** 1.6))
    im.paste(il, (x0, 0), mask)
    # leve escurecimento atrás do texto
    sombra = Image.new('L', (W, H), 0)
    ImageDraw.Draw(sombra).rectangle([0, 0, 640, H], fill=150)
    im = Image.composite(Image.new('RGB', (W, H), BG), im, sombra.filter(ImageFilter.GaussianBlur(90)))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 8, H], fill=ORANGE)
    logo(im, d, M, 52)
    d.text((M, 168), tag, font=fonte(MO, 22), fill=ORANGE)
    ft = fonte(B, 66 if len(titulo) < 20 else 54)
    ls = quebrar(d, titulo, ft, 620, 2)
    y = 206
    for l in ls:
        d.text((M, y), l, font=ft, fill=WHITE)
        y += ft.size + 8
    y += 10
    for l in quebrar(d, sub, fonte(R, 26), 600, 3):
        d.text((M, y), l, font=fonte(R, 26), fill='#C9D3E0')
        y += 36
    y += 22
    x = M
    for i, c in enumerate(chips):
        f = fonte(MO, 18)
        w = d.textlength(c, font=f) + 28
        d.rectangle([x, y, x + w, y + 38], fill=CARD, outline=TEAL_L if i == 0 else '#1E3A5F', width=2)
        d.text((x + 14, y + 9), c, font=f, fill=TEAL_L if i == 0 else WHITE)
        x += w + 10
    d.text((M, H - 50), 'lectnex.com.br · educação e mercado', font=fonte(MO, 18), fill=MUTED)
    saida = os.path.join(RAIZ, 'assets', 'brand', nome + '.jpg')
    im.save(saida, 'JPEG', quality=86, optimize=True, progressive=True)
    return saida


if __name__ == '__main__':
    for p in PAGINAS:
        print(gerar(*p))

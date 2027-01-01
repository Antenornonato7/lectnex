"""Marca da Lectnex "Livro conectado" (aprovada em 01/01/2027): hexágono cheio, livro aberto e o ponto laranja.
Um desenho só, aqui, para o site, os ícones do aplicativo e os robôs que fazem imagem.
O Lectnex PRO usa o "Livro com barras" (escolhido no mesmo dia): o mesmo hexágono, com três barras subindo do livro no lugar do ponto.
Uso: python3 scripts/marca.py   → reescreve assets/brand/{favicon.svg,favicon-32,icon-*,apple-touch-icon,logo-transparente}.png
     o lectnex-logo-92.png dos robôs e pro/icons/. O logo do topo do site é o mesmo desenho, em assets/lectnex-core.js (LOGO);
     o do PRO está em pro/index.html (.brand-logo).
"""
import math
import os

from PIL import Image, ImageDraw

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NOITE, PAPEL, TEAL, LARANJA = '#0B1626', '#F3EDE1', '#00B4A2', '#F39200'
SITE = (TEAL, PAPEL, LARANJA)                    # hexágono, páginas, ponto
PRO, PRETO = (TEAL, PAPEL, None), '#06090E'         # sem ponto = livro com barras
CX = CY = 60.0
R = 56.0          # raio do hexágono na caixa de 120
K = R / 372       # o desenho original foi feito numa caixa de 1000, com raio 372


def _p(x, y):
    return CX + (x - 500) * K, CY + (y - 500) * K


def _formas(cores):
    """(pontos, raio do canto, cor) e o círculo; sem cor do ponto, o livro fica mais baixo e leva as três barras"""
    hx, pag, ponto = cores
    hexa = [(500 + 372 * math.sin(math.radians(60 * i)), 500 - 372 * math.cos(math.radians(60 * i))) for i in range(6)]
    w, h, q, g, y = (206, 236, 98, 13, 447) if ponto else (206, 142, 98, 13, 560)
    esq = [(500 - g, y + q), (500 - g - w, y), (500 - g - w, y + h), (500 - g, y + q + h)]
    dir_ = [(500 + g, y + q), (500 + g + w, y), (500 + g + w, y + h), (500 + g, y + q + h)]
    formas = [([_p(*a) for a in hexa], 46 * K, hx), ([_p(*a) for a in esq], 16 * K, pag), ([_p(*a) for a in dir_], 16 * K, pag)]
    if ponto:
        return formas, (*_p(500, 356), 70 * K, ponto)
    for x, topo, base in ((352, 452, 558), (500, 372, 612), (648, 292, 558)):
        formas.append(([_p(*a) for a in ((x - 46, topo), (x + 46, topo), (x + 46, base), (x - 46, base))], 14 * K, pag))
    return formas, None


def _cantos(pts, r):
    for i, b in enumerate(pts):
        a, c = pts[i - 1], pts[(i + 1) % len(pts)]
        la, lc = math.dist(a, b), math.dist(b, c)
        k = min(r, la / 2, lc / 2)
        yield (b[0] + (a[0] - b[0]) * k / la, b[1] + (a[1] - b[1]) * k / la), b, (b[0] + (c[0] - b[0]) * k / lc, b[1] + (c[1] - b[1]) * k / lc)


def miolo_svg(cores=SITE):
    poligonos, circulo = _formas(cores)
    n = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')
    s = ''
    for pts, raio, c in poligonos:
        d = ''
        for p0, b, p1 in _cantos(pts, raio):
            d += f'{"L" if d else "M"}{n(p0[0])} {n(p0[1])}Q{n(b[0])} {n(b[1])} {n(p1[0])} {n(p1[1])}'
        s += f'<path d="{d}Z" fill="{c}"/>'
    if not circulo:
        return s
    x, y, r, cor = circulo
    return s + f'<circle cx="{n(x)}" cy="{n(y)}" r="{n(r)}" fill="{cor}"/>'


def desenhar(tam, fundo=None, ocupa=1.0, cores=SITE, ss=8):
    """ocupa = quanto da imagem o quadro de 120 preenche (1 = até a borda)"""
    T = tam * (ss if tam < 600 else 4)
    im = Image.new('RGBA', (T, T), fundo or (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    k = T * ocupa / 120
    o = T * (1 - ocupa) / 2
    poligonos, circulo = _formas(cores)
    for pts, raio, c in poligonos:
        t = []
        for p0, b, p1 in _cantos(pts, raio):
            for j in range(13):
                u = j / 12
                t.append(tuple(((1 - u) ** 2 * p0[i] + 2 * u * (1 - u) * b[i] + u * u * p1[i]) * k + o for i in (0, 1)))
        d.polygon(t, fill=c)
    if circulo:
        x, y, r, cor = circulo
        d.ellipse([(x - r) * k + o, (y - r) * k + o, (x + r) * k + o, (y + r) * k + o], fill=cor)
    im = im.resize((tam, tam), Image.LANCZOS)
    return im if fundo is None else im.convert('RGB')


if __name__ == '__main__':
    B = os.path.join(RAIZ, 'assets', 'brand')
    with open(os.path.join(B, 'favicon.svg'), 'w', encoding='utf-8') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{miolo_svg()}</svg>')
    for t in (1024, 512, 192):   # o de 512 também é o "maskable" do Android: o desenho cabe no círculo de 80% do centro
        desenhar(t, NOITE, .78).save(os.path.join(B, f'icon-{t}.png'), optimize=True)
    desenhar(180, NOITE, .80).save(os.path.join(B, 'apple-touch-icon.png'), optimize=True)
    desenhar(32).save(os.path.join(B, 'favicon-32.png'), optimize=True)
    desenhar(512).save(os.path.join(B, 'logo-transparente.png'), optimize=True)
    for p in ('fonts', 'capas_reel'):
        desenhar(92).save(os.path.join(RAIZ, 'scripts', p, 'lectnex-logo-92.png'), optimize=True)
    P = os.path.join(RAIZ, 'pro', 'icons')
    with open(os.path.join(P, 'favicon.svg'), 'w', encoding='utf-8') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">{miolo_svg(PRO)}</svg>')
    for nome, t, ocupa in (('icon-180', 180, .80), ('icon-192', 192, .82), ('icon-512', 512, .82), ('maskable-512', 512, .68)):
        desenhar(t, PRETO, ocupa, PRO).save(os.path.join(P, nome + '.png'), optimize=True)

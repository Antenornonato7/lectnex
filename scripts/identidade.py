"""Identidade visual do Instagram da Lectnex (guia "Lectnex Social", 18/12/2026), para os robôs que desenham com PIL.

Cores: noite #0B1626 (navy do logo), papel #F3EDE1, teal #00B4A2 (só sobre noite), teal-escuro #00756C (sobre papel),
laranja #F39200 (só o ponto-assinatura). Fontes (scripts/fonts): Anton nos títulos, Instrument Serif itálico no fecho,
Inter no texto, JetBrains Mono nos rótulos.

O título é sempre em três linhas: linha normal · a palavra-chave numa caixa reta · o fecho em itálico.
Ex.: titulo(dr, 'Rolagem é', 'trocar de trem', 'sem parar.', estilo='noite').

Moldura: faixa do topo (Nº + linha fina + tema) e rodapé (logo + LECTNEX à esquerda, "Deslize →" à direita), margem 72 px.
Formatos: feed 1080×1350; story e capa de reel 1080×1920 (o Instagram cobre ~250 px em cima e embaixo: use y0/y1).
"""
import os

from PIL import Image, ImageDraw, ImageFilter, ImageFont

F = os.path.join(os.path.dirname(__file__), 'fonts')
NOITE, PAPEL, TEAL, TEAL_X, LARANJA = '#0B1626', '#F3EDE1', '#00B4A2', '#00756C', '#F39200'
BRANCO, NEVOA, CINZA, TINTA, TEXTO_SLIDE = '#FFFFFF', '#9FB3C8', '#5B6B80', '#0B1626', '#22344B'
POS, NEG = '#2FD08A', '#FF6B81'          # alta e baixa sobre noite (contraste > 4,5:1)
POS_P, NEG_P = '#0A7A4B', '#B42C47'      # alta e baixa sobre papel
M = 72
FEED, STORY = (1080, 1350), (1080, 1920)

COR = {
    'noite': {'fundo': NOITE, 'texto': BRANCO, 'caixa': TEAL, 'na_caixa': NOITE, 'italico': TEAL, 'rotulo': NEVOA, 'corpo': '#C9D6E3', 'pos': POS, 'neg': NEG},
    'papel': {'fundo': PAPEL, 'texto': TINTA, 'caixa': NOITE, 'na_caixa': PAPEL, 'italico': TEAL_X, 'rotulo': CINZA, 'corpo': TEXTO_SLIDE, 'pos': POS_P, 'neg': NEG_P},
}
_cache = {}


def fonte(nome, tam):
    k = (nome, tam)
    if k not in _cache:
        _cache[k] = ImageFont.truetype(os.path.join(F, nome), tam)
    return _cache[k]


def anton(t): return fonte('Anton-Regular.ttf', t)
def italico(t): return fonte('InstrumentSerif-Italic.ttf', t)
def inter(t, peso=400): return fonte(f'Inter-{peso}.ttf', t)
def mono(t): return fonte('JetBrainsMono-600.ttf', t)


def pct(v, casas=2):
    return ('+' if v > 0 else '−' if v < 0 else '') + f'{abs(v):.{casas}f}%'.replace('.', ',')


def cor_var(v, estilo='noite'):
    c = COR[estilo]
    return c['pos'] if v > 0 else c['neg'] if v < 0 else c['rotulo']


def quebrar(dr, texto, f, largura, max_linhas=99):
    palavras, linhas, atual = texto.split(), [], ''
    for p in palavras:
        teste = (atual + ' ' + p).strip()
        if dr.textlength(teste, font=f) <= largura or not atual:
            atual = teste
        else:
            linhas.append(atual)
            atual = p
    if atual:
        linhas.append(atual)
    if len(linhas) > max_linhas:
        linhas = linhas[:max_linhas]
        while linhas[-1] and dr.textlength(linhas[-1] + '…', font=f) > largura:
            linhas[-1] = linhas[-1][:-1]
        linhas[-1] = linhas[-1].rstrip(' ,.;:') + '…'
    return linhas


def nova(formato=FEED, estilo='noite'):
    im = Image.new('RGB', formato, COR[estilo]['fundo'])
    return im, ImageDraw.Draw(im)


def imagem_fundo(im, caminho, veu=True):
    """Imagem em tela cheia (cobre o quadro, alinhada embaixo) com o véu noite no terço de cima para o título."""
    W, H = im.size
    try:
        f = Image.open(caminho).convert('RGB')
    except Exception:
        return False
    esc = max(W / f.width, H / f.height)
    f = f.resize((round(f.width * esc), round(f.height * esc)), Image.LANCZOS)
    im.paste(f, ((W - f.width) // 2, H - f.height))
    if veu:
        g = Image.new('L', (1, 256))
        for y in range(256):
            t = y / 255
            a = 245 if t < .02 else 245 - (t - .02) / .28 * 45 if t < .30 else 200 - (t - .30) / .28 * 162 if t < .58 else max(0, 38 - (t - .58) / .14 * 38) if t < .72 else (t - .72) / .28 * 140
            g.putpixel((0, y), int(max(0, min(255, a))))
        im.paste(Image.new('RGB', (W, H), NOITE), (0, 0), g.resize((W, H)))
    return True


def topo(dr, esquerda, direita, estilo='noite', y=58, largura=1080):
    c, f = COR[estilo], mono(22)
    esq, dir_ = esquerda.upper(), direita.upper()
    we, wd = dr.textlength(esq, font=f), dr.textlength(dir_, font=f)
    dr.text((M, y), esq, font=f, fill=c['rotulo'])
    dr.text((largura - M - wd, y), dir_, font=f, fill=c['rotulo'])
    dr.line([(M + we + 22, y + 11), (largura - M - wd - 22, y + 11)], fill=c['rotulo'], width=2)


def titulo(dr, l1, caixa, it, estilo='noite', y=150, tam=150, largura=1080 - 2 * M, ponto=False):
    """Título em três linhas. Diminui a fonte até a caixa caber numa linha (mínimo 96 px). Devolve o y do fim.
    As linhas em Anton são alinhadas pela altura das maiúsculas (a fonte tem um respiro interno grande no topo)."""
    c = COR[estilo]
    while tam > 96 and max(dr.textlength(caixa.upper(), font=anton(tam)) + 44, dr.textlength((l1 or '').upper(), font=anton(tam))) > largura:
        tam -= 4
    fa = anton(tam)
    bb = dr.textbbox((0, 0), 'ÉHÇ', font=fa)
    topo_cap = dr.textbbox((0, 0), 'H', font=fa)[1]
    alt_cap = dr.textbbox((0, 0), 'H', font=fa)[3] - topo_cap
    passo = round(alt_cap * 1.18)
    pad = round(tam * .07)
    if l1:
        dr.text((M, y - topo_cap), l1.upper(), font=fa, fill=c['texto'])
        y += passo
    if caixa:
        wc = dr.textlength(caixa.upper(), font=fa)
        y += pad
        dr.rectangle([M - 4, y - pad, M + wc + 36, y + alt_cap + pad], fill=c['caixa'])
        dr.text((M + 16, y - topo_cap), caixa.upper(), font=fa, fill=c['na_caixa'])
        if ponto:
            r = round(tam * .06)
            cx = M + wc + 36 + r + 12
            dr.ellipse([cx - r, y + alt_cap * .5 - r, cx + r, y + alt_cap * .5 + r], fill=LARANJA)
        y += alt_cap + pad + round(tam * .14)
    if it:
        fi = italico(round(tam * .88))
        it_top = dr.textbbox((0, 0), 'd', font=fi)[1]
        for linha in quebrar(dr, it, fi, largura, 2):
            dr.text((M, y - it_top + 4), linha, font=fi, fill=c['italico'])
            y += round(tam * .82)
    del bb
    return y


def logo(im, x, y, tam=46):
    try:
        lg = Image.open(os.path.join(F, 'lectnex-logo-92.png')).convert('RGBA').resize((tam, tam), Image.LANCZOS)
        im.paste(lg, (x, y), lg)
    except Exception:
        pass


def rodape(im, dr, estilo='noite', direita='Deslize →', y=None, direita_mono=False):
    W, H = im.size
    c = COR[estilo]
    y = H - 58 - 46 if y is None else y
    logo(im, M, y)
    f = inter(26, 800)
    x = M + 60
    for ch in 'LECTNEX':
        dr.text((x, y + 9), ch, font=f, fill=c['texto'])
        x += dr.textlength(ch, font=f) + 6
    if direita:
        fd = mono(22) if direita_mono else italico(34)
        seta = '' if direita_mono or not direita.endswith('→') else '→'
        txt = direita[:-1].rstrip() + ' ' if seta else direita
        fs = fonte('Inter-Medium.otf', 30)   # fonte completa (o recorte latino das fontes novas não tem →)
        ws = dr.textlength(seta, font=fs) if seta else 0
        x0 = W - M - ws - dr.textlength(txt, font=fd)
        dr.text((x0, y + (12 if direita_mono else 4)), txt, font=fd, fill=c['rotulo'] if direita_mono else c['texto'])
        if seta:   # a seta sai em Inter: o recorte do Instrument Serif não tem →
            dr.text((W - M - ws, y + 6), seta, font=fs, fill=c['texto'])


def faixa_site(dr, caixa, estilo='noite', texto='lectnex.com.br'):
    """No lugar do sticker de link (a API não aceita sticker): endereço do site numa faixa da marca."""
    x0, y0, x1, y1 = caixa
    c = COR[estilo]
    dr.rectangle(caixa, outline=c['caixa'], width=3)
    f1, f2 = mono(24), anton(64)
    t1 = 'ACESSE O SITE'
    dr.text(((x0 + x1 - dr.textlength(t1, font=f1)) / 2, y0 + 24), t1, font=f1, fill=c['italico'])
    dr.text(((x0 + x1 - dr.textlength(texto.upper(), font=f2)) / 2, y0 + 58), texto.upper(), font=f2, fill=c['texto'])


def salvar(im, saida):
    im.save(saida, 'PNG')
    return saida

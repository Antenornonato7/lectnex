"""Carrossel "Mapa do ano" (Instagram 1080×1350, 3 lâminas): o Ibovespa (ou o IFIX) mês a mês num mapa de calor de 6 anos,
as barras do ano e os números para guardar. Formato novo de janeiro/2027.

Ideia do formato (não da arte): os "Data Insights" do Our World in Data (título que já é a conclusão + um gráfico só + texto curto)
e os mapas de calor de retornos que contas de dados usam porque viram material de consulta (salvamento). Pede para salvar e
faz uma pergunta no fim (pedir salvamento/comentário rende mais que pedir curtida, estudo Metricool 2026).

Moldura da série de janeiro: régua de marcações no topo (eixo de gráfico), rótulo em JetBrains Mono com o ponto laranja,
título em InterDisplay com a conclusão, números em mono. Fonte: data/indices-mensais.json (fechamento do último dia do mês,
estatística pública de índices). Conteúdo educacional: mostra o passado, não recomenda nada.

Uso: python3 scripts/carrossel_mapa.py pasta_saida [--indice IBOV|IFIX] [--ate AAAA-MM]
     → lamina-1..3.png e legenda.txt  (sem --ate: último mês com dado; em dezembro vira o "ano fechado")
"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, ORANGE, TEAL, TEAL_L, VERDE, VERMELHO, WHITE, fonte, quebrar  # noqa: E402

W, H, M = 1080, 1350, 72
B, R, MO = 'InterDisplay-Bold.otf', 'Inter-Medium.otf', 'JetBrainsMono-Bold.ttf'
MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ']
MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
NOMES = {'IBOV': 'Ibovespa', 'IFIX': 'IFIX'}
AQUI = os.path.dirname(os.path.abspath(__file__))


def pct(v, casas=1):
    return ('+' if v > 0 else '−' if v < 0 else '') + f'{abs(v):.{casas}f}%'.replace('.', ',')


def mistura(a, b, t):
    a, b = [int(a[i:i + 2], 16) for i in (1, 3, 5)], [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def cor_celula(v):
    """Escala divergente: verde para alta, vermelho para baixa, intensidade até 10% (acima disso satura)."""
    t = min(1.0, abs(v) / 10) * 0.85 + 0.15
    return mistura(CARD, VERDE if v > 0 else VERMELHO, t)


def dados(indice, ate=None):
    serie = json.load(open(os.path.join(AQUI, '..', 'data', 'indices-mensais.json'), encoding='utf-8'))['indices'][indice]
    ks = sorted(k for k in serie if not ate or k <= ate)
    ret = {ks[i]: (serie[ks[i]] / serie[ks[i - 1]] - 1) * 100 for i in range(1, len(ks))}
    ultimo = ks[-1]
    ano = int(ultimo[:4])
    anos = list(range(ano - 5, ano + 1))
    base = serie.get(f'{ano - 1}-12')
    acum = (serie[ultimo] / base - 1) * 100 if base else None
    return ret, ultimo, ano, anos, acum, serie[ultimo]


def moldura(n, total, rotulo):
    im = Image.new('RGB', (W, H), BG)
    d = ImageDraw.Draw(im)
    # régua do topo: marcações de eixo (a marca da série de janeiro)
    y = 54
    d.line([(M, y), (W - M, y)], fill=LINE, width=2)
    for i in range(0, 25):
        x = M + i * (W - 2 * M) / 24
        d.line([(x, y), (x, y + (14 if i % 6 == 0 else 7))], fill=TEAL if i % 6 == 0 else LINE, width=2)
    fm = fonte(MO, 24)
    d.ellipse([M, 96, M + 16, 112], fill=ORANGE)
    d.text((M + 30, 90), rotulo.upper(), font=fm, fill=TEAL_L)
    tag = f'{n}/{total}'
    d.text((W - M - d.textlength(tag, font=fm), 90), tag, font=fm, fill=MUTED)
    # rodapé
    fb = fonte(B, 34)
    yb = H - 78
    d.text((M, yb - 6), 'Lect', font=fb, fill=WHITE)
    d.text((M + d.textlength('Lect', font=fb), yb - 6), 'nex', font=fb, fill=TEAL_L)
    dir_ = 'educacional · não é recomendação'
    fr = fonte(MO, 20)
    d.text((W - M - d.textlength(dir_, font=fr), yb + 6), dir_, font=fr, fill=MUTED)
    return im, d


def titulo(d, texto, destaque, y=150, tam=70, largura=W - 2 * M, linhas=3):
    """Título-conclusão em InterDisplay; a expressão `destaque` sai em teal. Diminui a fonte até caber em `linhas`."""
    while tam > 48:
        f = fonte(B, tam)
        ls = quebrar(d, texto, f, largura, 99)
        if len(ls) <= linhas:
            break
        tam -= 4
    f = fonte(B, tam)
    ls = quebrar(d, texto, f, largura, linhas)
    alvo = {w.strip(',.;:()') for w in destaque.split()} if destaque else set()
    for ln in ls:
        x = M
        for p in ln.split(' '):
            d.text((x, y), p, font=f, fill=TEAL_L if p.strip(',.;:()') in alvo else WHITE)
            x += d.textlength(p + ' ', font=f)
        y += round(tam * 1.12)
    return y


def lamina1(ret, ano, anos, acum, nome, rotulo_per):
    im, d = moldura(1, 3, f'Mapa do ano · {nome}')
    altas = sum(1 for m in range(1, 13) if ret.get(f'{ano}-{m:02d}', 0) > 0)
    meses = sum(1 for m in range(1, 13) if f'{ano}-{m:02d}' in ret)
    if acum is not None:
        txt = f'{nome} {rotulo_per}: {pct(acum)}, com {altas} de {meses} meses de alta'
        y = titulo(d, txt, pct(acum) + ' ' + f'{altas}', tam=66)
    else:
        y = titulo(d, f'{nome} mês a mês: {altas} de {meses} meses de alta', f'{altas}', tam=66)
    # mapa: 12 linhas (meses) × 6 colunas (anos)
    x0, lab = M, 86
    cw = (W - 2 * M - lab) / len(anos)
    y0 = max(y + 40, 430)
    rh = 58
    fa, fv, fl = fonte(MO, 26), fonte(MO, 28), fonte(MO, 24)
    for j, a in enumerate(anos):
        cx = x0 + lab + j * cw + cw / 2
        s = str(a)
        d.text((cx - d.textlength(s, font=fa) / 2, y0 - 40), s, font=fa, fill=WHITE if a == ano else MUTED)
    for i in range(12):
        yy = y0 + i * rh
        d.text((x0, yy + 15), MESES[i], font=fl, fill=MUTED)
        for j, a in enumerate(anos):
            k = f'{a}-{i + 1:02d}'
            cx0 = x0 + lab + j * cw + 3
            box = [cx0, yy + 3, cx0 + cw - 6, yy + rh - 3]
            if k not in ret:
                d.rectangle(box, outline=LINE, width=2)
                continue
            v = ret[k]
            d.rectangle(box, fill=cor_celula(v))
            s = pct(v).replace('%', '')
            d.text(((box[0] + box[2]) / 2 - d.textlength(s, font=fv) / 2, yy + 13), s, font=fv, fill=WHITE)
    # contorno do ano em destaque
    jx = x0 + lab + anos.index(ano) * cw
    d.rectangle([jx - 1, y0 - 1, jx + cw + 1, y0 + 12 * rh + 1], outline=ORANGE, width=3)
    yl = y0 + 12 * rh + 20
    fs = fonte(R, 24)
    d.text((M, yl), 'Variação de cada mês, em %  ·  fechamento mensal', font=fs, fill=MUTED)
    return im


def lamina2(ret, ano, nome):
    im, d = moldura(2, 3, f'{ano} mês a mês')
    vals = [(m, ret[f'{ano}-{m:02d}']) for m in range(1, 13) if f'{ano}-{m:02d}' in ret]
    pior = min(vals, key=lambda x: x[1])
    melhor = max(vals, key=lambda x: x[1])
    y = titulo(d, f'O melhor mês foi {MESES_LONGOS[melhor[0] - 1]} ({pct(melhor[1])}); o pior, {MESES_LONGOS[pior[0] - 1]} ({pct(pior[1])})',
               f'{MESES_LONGOS[melhor[0] - 1]} {MESES_LONGOS[pior[0] - 1]},', tam=60)
    y0, rh = max(y + 40, 420), 62
    zero = W / 2 + 40
    esc = (W - M - 150 - zero) / max(abs(v) for _, v in vals)
    fl, fv = fonte(MO, 26), fonte(MO, 28)
    d.line([(zero, y0 - 10), (zero, y0 + 12 * rh)], fill=LINE, width=2)
    for i, (m, v) in enumerate(vals):
        yy = y0 + (m - 1) * rh
        d.text((M, yy + 16), MESES[m - 1], font=fl, fill=MUTED)
        w = v * esc
        cor = VERDE if v > 0 else VERMELHO
        d.rectangle([min(zero, zero + w), yy + 10, max(zero, zero + w), yy + rh - 10], fill=cor)
        s = pct(v)
        tx = zero + w + 14 if v > 0 else zero + w - 14 - d.textlength(s, font=fv)
        d.text((tx, yy + 14), s, font=fv, fill=WHITE)
    return im


def lamina3(ret, ano, acum, ultimo_valor, nome, indice):
    im, d = moldura(3, 3, 'Para guardar')
    y = titulo(d, f'Salve este mapa: em dezembro a gente compara com {ano + 1}', 'Salve', tam=64)
    vals = [ret[f'{ano}-{m:02d}'] for m in range(1, 13) if f'{ano}-{m:02d}' in ret]
    seq = mx = 0
    for v in vals:
        seq = seq + 1 if v > 0 else 0
        mx = max(mx, seq)
    todos = list(ret.values())
    media_abs = sum(abs(v) for v in vals) / len(vals)
    cards = [(pct(acum) if acum is not None else '—', f'no acumulado de {ano}'),
             (f'{mx} {"mês" if mx == 1 else "meses"}', 'maior sequência de alta seguida'),
             (pct(media_abs).lstrip('+'), 'de variação média por mês, para cima ou para baixo'),
             (f'{sum(1 for v in todos if v > 0)} de {len(todos)}', f'meses de alta desde {min(ret)[:4]}')]
    y0 = max(y + 40, 420)
    ch = 150
    fn, ft = fonte(MO, 60), fonte(R, 28)
    for i, (num, txt) in enumerate(cards):
        yy = y0 + i * (ch + 18)
        d.rectangle([M, yy, W - M, yy + ch], fill=CARD)
        d.rectangle([M, yy, M + 8, yy + ch], fill=TEAL)
        d.text((M + 40, yy + 38), num, font=fn, fill=WHITE)
        wn = d.textlength(num, font=fn)
        linhas = quebrar(d, txt, ft, W - 2 * M - wn - 110, 2)
        ty = yy + ch / 2 - len(linhas) * 18
        for ln in linhas:
            d.text((M + 80 + wn, ty), ln, font=ft, fill=MUTED)
            ty += 36
    yq = y0 + 4 * (ch + 18) + 20
    fq = fonte(B, 38)
    for ln in quebrar(d, 'E você: qual mês do ano foi o mais difícil de operar? Conta nos comentários.', fq, W - 2 * M, 2):
        d.text((M, yq), ln, font=fq, fill=ORANGE if ln.startswith('E você') else WHITE)
        yq += 48
    return im


def main():
    args = sys.argv[1:]
    val = lambda k, p=None: args[args.index(k) + 1] if k in args else p
    pasta = args[0] if args and not args[0].startswith('--') else '.'
    indice = val('--indice', 'IBOV')
    ret, ultimo, ano, anos, acum, ultimo_valor = dados(indice, val('--ate'))
    nome = NOMES.get(indice, indice)
    fechado = ultimo.endswith('-12')
    rotulo_per = f'em {ano}' if fechado else f'em {ano} até {MESES_LONGOS[int(ultimo[5:]) - 1]}'
    os.makedirs(pasta, exist_ok=True)
    for i, im in enumerate([lamina1(ret, ano, anos, acum, nome, rotulo_per), lamina2(ret, ano, nome),
                            lamina3(ret, ano, acum, ultimo_valor, nome, indice)], 1):
        im.save(os.path.join(pasta, f'lamina-{i}.png'), 'PNG')
    vals = [(m, ret[f'{ano}-{m:02d}']) for m in range(1, 13) if f'{ano}-{m:02d}' in ret]
    melhor, pior = max(vals, key=lambda x: x[1]), min(vals, key=lambda x: x[1])
    altas = sum(1 for _, v in vals if v > 0)
    leg = (f'🗺️ Mapa do ano: o {nome} mês a mês desde {anos[0]}.\n\n'
           f'{ano} {"fechou" if fechado else "vai"} em {pct(acum) if acum is not None else "—"}, com {altas} de {len(vals)} meses de alta. '
           f'O melhor mês foi {MESES_LONGOS[melhor[0] - 1]} ({pct(melhor[1])}) e o pior, {MESES_LONGOS[pior[0] - 1]} ({pct(pior[1])}).\n\n'
           'Como ler: cada quadrado é a variação do índice no mês (fechamento do último pregão contra o do mês anterior). '
           'Verde é alta, vermelho é baixa; quanto mais forte a cor, maior o movimento.\n\n'
           '💾 Salve para comparar no fim do ano. E conta aqui: qual mês foi o mais difícil de operar?\n\n'
           'Dados: fechamento mensal do índice (estatística pública). Conteúdo educacional, não é recomendação de compra ou venda. '
           'Resultado passado não garante resultado futuro.\n\nlectnex.com.br')
    open(os.path.join(pasta, 'legenda.txt'), 'w', encoding='utf-8').write(leg)
    print(f'Mapa do ano {nome} {ultimo}: 3 lâminas em {pasta}')


if __name__ == '__main__':
    main()

"""Carrossel educacional do vencimento do mini índice (1080×1350), padrão visual dos posts da semana.
Uso: python3 scripts/carrossel_vencimento.py pasta_saida [capa.jpg]  → 5 imagens + legenda.txt
Fatos: regra da B3 (WIN vence nos meses pares, na quarta-feira mais próxima do dia 15); WINZ26 vence em 16/12/2026; WDO vence no 1º dia útil do mês."""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))
from posts_semana import B, F, H, M, MO, R, W, base, rodape, titulo  # noqa: E402
from og_leitura import CARD, LINE, MUTED, ORANGE, TEAL_L, WHITE  # noqa: E402

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
CAPA = sys.argv[2] if len(sys.argv) > 2 else None
FONTE = 'Fonte: B3 (regras de vencimento dos contratos futuros)'
arqs = []


def salvar(im, n):
    p = os.path.join(OUT, f'{n}.jpg'); im.save(p, 'JPEG', quality=92); arqs.append(p)


def texto(d, txt, y, tam=38, cor=MUTED, fonte=R, larg=W - 2 * M):
    from og_leitura import quebrar
    f = F(fonte, tam)
    for l in quebrar(d, txt, f, larg, 8): d.text((M, y), l, font=f, fill=cor); y += int(tam * 1.35)
    return y


# 1) capa
im, d = base('VENCIMENTO · WIN')
if CAPA and os.path.exists(CAPA):
    ilu = Image.open(CAPA).convert('RGB'); ilu = ilu.resize((W, int(ilu.height * W / ilu.width)))
    top = 470; im.paste(ilu.crop((0, 0, W, H - 140 - top)), (0, top))
    sombra = Image.new('L', (W, 260)); ImageDraw.Draw(sombra).rectangle([0, 0, W, 260], fill=255)
    grad = Image.linear_gradient('L').resize((W, 260)).point(lambda v: 255 - v)
    im.paste(Image.new('RGB', (W, 260), '#060D17'), (0, top), grad)
    d = ImageDraw.Draw(im)
else:
    # ilustração vetorial: contrato que vence (apagado) → contrato novo (aceso), seta laranja e calendário
    from PIL import ImageFilter as IF
    lay = Image.new('RGB', (W, H), '#060D17'); g = ImageDraw.Draw(lay)
    g.rounded_rectangle([620, 640, 970, 960], 26, outline='#00B4A2', width=10)
    from PIL import ImageChops
    im = ImageChops.lighter(im, lay.filter(IF.GaussianBlur(28)))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([130, 620, 480, 940], 26, fill='#0B1626', outline='#1E293B', width=4)
    d.rounded_rectangle([600, 620, 950, 940], 26, fill='#0E1E33', outline='#00B4A2', width=6)
    for (x0, y0), nome, cor in (((160, 650), 'WINZ26', '#475569'), ((630, 650), 'WING27', '#FFFFFF')):
        d.text((x0 + 26, y0 + 30), nome, font=F(B, 54), fill=cor)
        d.rounded_rectangle([x0 + 26, y0 + 130, x0 + 230, y0 + 150], 8, fill='#1E293B')
        d.rounded_rectangle([x0 + 26, y0 + 175, x0 + 170, y0 + 195], 8, fill='#1E293B')
    d.text((186, 870), 'VENCE 16/12', font=F(MO, 30), fill='#64748B'); d.text((656, 870), 'VIGENTE', font=F(MO, 30), fill='#00B4A2')
    d.arc([400, 520, 680, 760], 200, 340, fill=ORANGE, width=12)
    d.polygon([(664, 600), (630, 640), (688, 650)], fill=ORANGE)
    d.rounded_rectangle([130, 1000, 320, 1170], 18, fill='#0B1626', outline='#1E293B', width=3)
    d.rectangle([130, 1000, 320, 1045], fill=ORANGE); d.text((160, 1004), 'DEZ', font=F(MO, 30), fill='#060D17')
    d.text((175, 1060), '16', font=F(B, 80), fill=WHITE)
d.text((M, 190), 'QUARTA, 16/12', font=F(MO, 32), fill=ORANGE)
y = titulo(d, 'WINZ26 → WING27', 245, 96, WHITE)
titulo(d, 'O que muda no vencimento do mini índice', y + 6, 52, TEAL_L)
rodape(d, FONTE, '1/5')
salvar(im, 1)

# 2) a regra
im, d = base('A REGRA')
y = titulo(d, 'Quando o WIN vence?', 220, 78)
y += 30
d.rounded_rectangle([M, y, W - M, y + 300], 16, fill=CARD, outline=LINE, width=2)
d.text((M + 40, y + 40), 'Meses pares', font=F(B, 56), fill=WHITE)
d.text((M + 40, y + 120), 'fev · abr · jun · ago · out · dez', font=F(MO, 34), fill=TEAL_L)
d.text((M + 40, y + 190), 'na quarta-feira mais próxima do dia 15', font=F(R, 38), fill=MUTED)
y += 360
y = texto(d, 'Em dezembro de 2026, o dia 15 cai numa terça. A quarta mais próxima é o dia 16: é quando o WINZ26 vence.', y, 40, WHITE)
y = texto(d, 'Se a data não for dia útil, vale o calendário oficial publicado pela B3.', y + 20, 34)
rodape(d, FONTE, '2/5')
salvar(im, 2)

# 3) o que muda para você
im, d = base('NA PRÁTICA')
y = titulo(d, 'O que muda para quem opera', 220, 74)
y += 20
for n, (t, s) in enumerate([
        ('Troque o código no gráfico', 'O WINZ26 deixa de existir. O vigente passa a ser o WING27.'),
        ('O preço é outro', 'O contrato mais longo costuma ter outro preço por causa dos juros até o novo vencimento.'),
        ('A liquidez já migrou', 'Nos dias antes do vencimento, o volume passa para o próximo contrato (a rolagem).'),
        ('Revise stops e alertas', 'Ordens e alertas no código antigo não valem para o novo.')], 1):
    d.text((M, y), f'0{n}', font=F(MO, 40), fill=ORANGE)
    d.text((M + 90, y), t, font=F(B, 44), fill=WHITE)
    y = texto(d, s, y + 60, 32, MUTED) + 26
    d.text((M + 90, y - 30), '', font=F(R, 10))
rodape(d, FONTE, '3/5')
salvar(im, 3)

# 4) letras dos meses
im, d = base('CÓDIGOS')
y = titulo(d, 'A letra no código é o mês', 220, 74)
y = texto(d, 'WIN + letra do mês + ano. No mini índice só aparecem os meses pares (em laranja).', y + 24, 36) + 30
L = [('F', 'jan'), ('G', 'fev'), ('H', 'mar'), ('J', 'abr'), ('K', 'mai'), ('M', 'jun'), ('N', 'jul'), ('Q', 'ago'), ('U', 'set'), ('V', 'out'), ('X', 'nov'), ('Z', 'dez')]
cw, ch = (W - 2 * M - 3 * 20) // 4, 150
for i, (l, m) in enumerate(L):
    cx, cy = M + (i % 4) * (cw + 20), y + (i // 4) * (ch + 20); par = i % 2 == 1
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], 14, fill=CARD, outline=ORANGE if par else LINE, width=3 if par else 2)
    d.text((cx + 26, cy + 18), l, font=F(B, 68), fill=ORANGE if par else WHITE)
    d.text((cx + 28, cy + 100), m, font=F(MO, 30), fill=MUTED)
y += 3 * (ch + 20) + 20
texto(d, 'WING27 = mini índice de fevereiro de 2027.', y, 40, WHITE, B)
rodape(d, FONTE, '4/5')
salvar(im, 4)

# 5) chamada
im, d = base('GUARDE')
y = titulo(d, 'WIN e WDO vencem em datas diferentes', 220, 72)
y += 30
for a, regra, pt in (('WIN', 'meses pares, na quarta mais próxima do dia 15', 'R$ 0,20 por ponto'), ('WDO', 'todo mês, no 1º dia útil', 'R$ 10 por ponto')):
    d.rounded_rectangle([M, y, W - M, y + 210], 16, fill=CARD, outline=LINE, width=2)
    d.text((M + 40, y + 30), a, font=F(B, 60), fill=TEAL_L)
    d.text((M + 40, y + 108), regra, font=F(R, 34), fill=WHITE)
    d.text((M + 40, y + 154), pt, font=F(MO, 28), fill=MUTED)
    y += 240
y = texto(d, 'Calendário de vencimentos, valor do ponto e calculadora de risco grátis em lectnex.com.br/ferramentas', y + 20, 36, WHITE)
texto(d, 'Salve este post para a próxima rolagem.', y + 10, 36, ORANGE, B)
rodape(d, 'Fonte: B3 · conteúdo educacional', '5/5')
salvar(im, 5)

open(os.path.join(OUT, 'legenda.txt'), 'w', encoding='utf-8').write(
    'Quarta (16/12) vence o WINZ26 e o mini índice vigente passa a ser o WING27.\n\n'
    'A regra da B3: o WIN vence nos meses pares, na quarta-feira mais próxima do dia 15. O WDO vence todo mês, no 1º dia útil.\n\n'
    'Na prática: troque o código no gráfico, confira o preço do novo contrato e revise stops e alertas.\n\n'
    'Salve para a próxima rolagem. Calculadora de risco e calendário grátis em lectnex.com.br/futuros\n\n'
    'Conteúdo educacional, não é recomendação.\n\n#miniindice #daytrade #B3 #WIN #mercadofinanceiro')
print(' '.join(arqs))

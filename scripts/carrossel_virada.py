"""Carrossel educacional da virada do ano na B3 (1080×1350), padrão visual dos posts da semana.
Uso: python3 scripts/carrossel_virada.py pasta_saida  → 5 imagens + legenda.txt
Fatos (conferidos em 21/12/2026): B3 sem pregão em 31/12/2026 e 1º/1/2027, pregão normal de 28 a 30/12 e volta em 4/1/2027
(B3 e imprensa); WDO vence no 1º dia útil do mês → WDOF27 vence em 4/1/2027; ata do Fed (reunião de 8 e 9/12) em 30/12, 14h ET;
JOLTS (5/1, 10h ET) e payroll de dezembro (8/1, 8h30 ET) no calendário do BLS; Copom e Fed decidem em 27/1/2027."""
import os
import sys

from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(__file__))
from posts_semana import B, F, H, M, MO, R, W, base, rodape, titulo  # noqa: E402
from og_leitura import CARD, LINE, MUTED, ORANGE, TEAL_L, WHITE, quebrar  # noqa: E402

RAIZ = os.path.join(os.path.dirname(__file__), '..')
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
FONTE = 'Fonte: B3 (calendário de negociação 2026/2027)'
arqs = []


def salvar(im, n):
    p = os.path.join(OUT, f'{n}.jpg'); im.convert('RGB').save(p, 'JPEG', quality=92); arqs.append(p)


def texto(d, txt, y, tam=38, cor=MUTED, fonte=R, larg=W - 2 * M):
    f = F(fonte, tam)
    for l in quebrar(d, txt, f, larg, 8): d.text((M, y), l, font=f, fill=cor); y += int(tam * 1.35)
    return y


def lex(im, pose, caixa):
    x0, y0, lado = caixa
    try:
        o = Image.open(os.path.join(RAIZ, 'assets', 'lex', f'lex-{pose}.webp')).convert('RGBA').resize((lado, lado), Image.LANCZOS)
    except Exception:
        return
    im.paste(o, (x0, y0), o)


# 1) capa: Lex apresentando um calendário com os dias sem pregão
im, d = base('VIRADA DO ANO · B3')
glow = Image.new('RGB', (W, H), '#060D17'); g = ImageDraw.Draw(glow)
g.ellipse([520, 640, 1060, 1180], fill='#00B4A2')
im = ImageChops.lighter(im, glow.filter(ImageFilter.GaussianBlur(110)).point(lambda v: int(v * .35)))
d = ImageDraw.Draw(im)
dias = [('28', 'SEG', True), ('29', 'TER', True), ('30', 'QUA', True), ('31', 'QUI', False), ('1º', 'SEX', False), ('4', 'SEG', True)]
cx, cy, cw, ch = M, 640, 128, 150
for i, (n, s, ab) in enumerate(dias):
    x = cx + (i % 3) * (cw + 18); y = cy + (i // 3) * (ch + 22)
    d.rounded_rectangle([x, y, x + cw, y + ch], 14, fill=CARD if ab else '#0A121E', outline=TEAL_L if ab else '#3A2A14', width=3)
    d.rectangle([x + 3, y + 3, x + cw - 3, y + 40], fill=TEAL_L if ab else ORANGE)
    d.text((x + (cw - d.textlength(s, font=F(MO, 24))) / 2, y + 6), s, font=F(MO, 24), fill='#060D17')
    d.text((x + (cw - d.textlength(n, font=F(B, 64))) / 2, y + 56), n, font=F(B, 64), fill=WHITE if ab else '#5B6B80')
    if not ab:
        d.line([(x + 22, y + 128), (x + cw - 22, y + 62)], fill=ORANGE, width=6)
d.text((M, cy + 2 * (ch + 22) + 10), 'teal = pregão · laranja = fechada', font=F(MO, 24), fill=MUTED)
lex(im, 'apresentando', (530, 600, 560))
d = ImageDraw.Draw(im)
d.text((M, 190), 'SEMANA DE 28/12 A 1º/1', font=F(MO, 32), fill=ORANGE)
y = titulo(d, 'Só 3 pregões até 2027', 245, 92, WHITE)
titulo(d, 'O que muda para quem opera WIN e WDO', y + 6, 50, TEAL_L)
rodape(d, FONTE, '1/5')
salvar(im, 1)

# 2) o calendário
im, d = base('CALENDÁRIO')
y = titulo(d, 'Quando tem pregão na virada?', 220, 74)
y += 24
for dia, st, ok in (('Seg 28/12', 'pregão normal', True), ('Ter 29/12', 'pregão normal', True), ('Qua 30/12', 'último pregão de 2026', True),
                    ('Qui 31/12', 'sem pregão', False), ('Sex 1º/1', 'feriado, sem pregão', False), ('Seg 4/1', 'primeiro pregão de 2027', True)):
    d.rounded_rectangle([M, y, W - M, y + 112], 14, fill=CARD, outline=LINE, width=2)
    d.ellipse([M + 34, y + 42, M + 62, y + 70], fill=TEAL_L if ok else ORANGE)
    d.text((M + 90, y + 30), dia, font=F(B, 44), fill=WHITE)
    d.text((W - M - 36 - d.textlength(st, font=F(R, 34)), y + 38), st, font=F(R, 34), fill=TEAL_L if ok else ORANGE)
    y += 122
texto(d, 'Sábado (2/1) e domingo (3/1) também não têm pregão.', y + 10, 34)
rodape(d, FONTE, '2/5')
salvar(im, 2)

# 3) posição carregada
im, d = base('PONTOS DE ATENÇÃO')
y = titulo(d, 'Carregar posição de 30/12 para 4/1', 220, 70)
y += 44
for n, (t, s) in enumerate([
        ('4 dias sem pregão', 'De quarta à noite até segunda, as notícias acontecem e o preço não anda. Tudo aparece de uma vez na abertura de 4/1.'),
        ('Ajuste diário só no próximo pregão', 'Sem pregão, não há ajuste. A diferença acumulada entra no ajuste de 4/1.'),
        ('Margem e tamanho da posição', 'Uma abertura com salto (gap) pode consumir margem rápido. Saiba quanto vale cada ponto antes.'),
        ('Liquidez de fim de ano', 'Com menos gente operando, o livro pode ficar mais fino e o preço, mais "pulado".')], 1):
    d.text((M, y), f'0{n}', font=F(MO, 40), fill=ORANGE)
    d.text((M + 90, y), t, font=F(B, 42), fill=WHITE)
    y = texto(d, s, y + 58, 31, MUTED, larg=W - 2 * M - 90) + 22
rodape(d, 'Fonte: B3 (calendário e regras de ajuste diário)', '3/5')
salvar(im, 3)

# 4) WDO vence no 1º pregão
im, d = base('VENCIMENTO · WDO')
y = titulo(d, 'O 1º pregão de 2027 já é dia de vencimento', 220, 70)
y += 30
d.rounded_rectangle([M, y, W - M, y + 300], 16, fill=CARD, outline=LINE, width=2)
d.text((M + 40, y + 40), 'WDOF27 → WDOG27', font=F(B, 60), fill=WHITE)
d.text((M + 40, y + 125), 'vence segunda, 4/1/2027', font=F(MO, 34), fill=TEAL_L)
d.text((M + 40, y + 190), 'o mini dólar vence todo mês, no 1º dia útil', font=F(R, 34), fill=MUTED)
y += 350
y = texto(d, '1º de janeiro é feriado, e 2 e 3 caem no fim de semana. Por isso o vencimento fica para o dia 4.', y, 38, WHITE)
y = texto(d, 'G = fevereiro. Troque o código no gráfico e revise stops e alertas no código antigo.', y + 20, 34)
rodape(d, 'Fonte: B3 (regras de vencimento dos contratos futuros)', '4/5')
salvar(im, 4)

# 5) agenda + chamada
im, d = base('GUARDE')
y = titulo(d, 'Primeiras datas de 2027', 220, 74)
d.text((M, y + 6), 'horário de Brasília', font=F(MO, 28), fill=MUTED)
y += 70
for dt_, ev in (('4/1', 'vence o WDOF27'), ('5/1 · 12h', 'JOLTS (vagas de emprego nos EUA)'), ('8/1 · 10h30', 'payroll de dezembro (EUA)'),
                ('27/1', 'decisões de Copom e Fed no mesmo dia')):
    d.rounded_rectangle([M, y, W - M, y + 120], 14, fill=CARD, outline=LINE, width=2)
    d.text((M + 36, y + 22), dt_, font=F(MO, 34), fill=TEAL_L)
    d.text((M + 36, y + 66), ev, font=F(R, 34), fill=WHITE)
    y += 136
y = texto(d, 'Valor do ponto: WIN R$ 0,20 · WDO R$ 10 por contrato.', y + 10, 34, WHITE)
y = texto(d, 'Calendário de vencimentos e calculadora de risco grátis em lectnex.com.br/futuros', y + 6, 34, MUTED)
texto(d, 'Salve para a virada do ano.', y + 6, 38, ORANGE, B)
rodape(d, 'Fontes: B3, BLS, Federal Reserve, BCB', '5/5')
salvar(im, 5)

open(os.path.join(OUT, 'legenda.txt'), 'w', encoding='utf-8').write(
    'Semana curta na B3: só 3 pregões até 2027.\n\n'
    'Segunda (28), terça (29) e quarta (30) têm pregão normal. Quinta (31) e sexta (1º) não têm. A bolsa volta na segunda, 4/1.\n\n'
    'Quem carrega posição de 30/12 para 4/1 fica quatro dias exposto a notícias sem pregão. E o 1º pregão de 2027 já é dia de vencimento do mini dólar: o WDOF27 vence em 4/1 e o vigente passa a ser o WDOG27.\n\n'
    'Salve para a virada. Calendário de vencimentos e calculadora de risco grátis em lectnex.com.br/futuros\n\n'
    'Conteúdo educacional, não é recomendação.\n\n#minidolar #miniindice #daytrade #B3 #mercadofinanceiro')
print(' '.join(arqs))

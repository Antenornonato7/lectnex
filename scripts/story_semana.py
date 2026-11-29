"""Story "A semana que vem" (1080×1920), domingo à noite, enviado no Telegram PRIVADO do dono para postar no Instagram.

Os eventos mais fortes da semana seguinte (data/calendario.json), até 5, em ordem de data, no mesmo visual do final do
Reel da semana. Áreas de segurança do Instagram respeitadas e faixa com o endereço do site.
Uso: python3 scripts/story_semana.py [saida.png] [--data AAAA-MM-DD]   (a data é o domingo; padrão: hoje em Brasília)
Com TELEGRAM_BOT_TOKEN e TELEGRAM_ADMIN_CHAT_ID no ambiente, envia a imagem.
"""
import datetime as dt
import json
import re
import sys
import os

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(__file__))
from og_leitura import BG, CARD, LINE, MUTED, ORANGE, TEAL_L, WHITE, fonte, quebrar  # noqa: E402
from story_leitura import H, M, W, enviar, faixa_link  # noqa: E402

SIG = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM']
PAIS = {'BR': 'BRASIL', 'US': 'EUA', 'CN': 'CHINA', 'EU': 'EUROPA', 'JP': 'JAPÃO', 'UK': 'REINO UNIDO'}
MAX_EV = 5


def eventos(dom):
    ini, fim = (dom + dt.timedelta(days=1)).isoformat(), (dom + dt.timedelta(days=5)).isoformat()
    try:
        cal = json.load(open('data/calendario.json', encoding='utf-8'))
    except Exception:
        return []
    evs = [e for e in cal.get('eventos', []) if ini <= e.get('data', '') <= fim and (e.get('importancia') or 0) >= 2]
    evs = sorted(evs, key=lambda e: (-(e.get('importancia') or 0), e['data'], e.get('hora') or ''))[:MAX_EV]
    return sorted(evs, key=lambda e: (e['data'], e.get('hora') or ''))


def gerar(dom, evs, saida):
    im = Image.new('RGB', (W, H), BG)
    dr = ImageDraw.Draw(im)
    for x in range(0, W, 48):
        dr.line([(x, 0), (x, H)], fill='#0A1422')
    for y in range(0, H, 48):
        dr.line([(0, y), (W, y)], fill='#0A1422')
    dr.rectangle([0, 0, 14, H], fill=ORANGE)
    y = 250
    try:
        logo = Image.open('assets/brand/icon-192.png').convert('RGBA').resize((76, 76))
        im.paste(logo, (M, y), logo)
    except Exception:
        pass
    fb = fonte('InterDisplay-Bold.otf', 50)
    dr.text((M + 96, y + 8), 'Lect', font=fb, fill=WHITE)
    dr.text((M + 96 + dr.textlength('Lect', font=fb), y + 8), 'nex', font=fb, fill=TEAL_L)
    seg, sex = dom + dt.timedelta(days=1), dom + dt.timedelta(days=5)
    y += 130
    dr.text((M, y), f'A SEMANA QUE VEM · {seg:%d/%m} A {sex:%d/%m}', font=fonte('JetBrainsMono-Bold.ttf', 32), fill=ORANGE)
    y += 60
    ft = fonte('InterDisplay-Bold.otf', 72)
    for linha in ('O que pode mexer', 'no WIN e no WDO'):
        dr.text((M, y), linha, font=ft, fill=WHITE)
        y += 86
    y += 30
    fq, ftag, fn = fonte('JetBrainsMono-Bold.ttf', 30), fonte('JetBrainsMono-Bold.ttf', 24), fonte('Inter-Medium.otf', 36)
    limite = H - 420   # faixa do site + área de segurança de baixo
    for ev in evs:
        d = dt.date.fromisoformat(ev['data'])
        nome = re.sub(r'\s*\([^)]*\)', '', ev['evento']).strip()
        linhas = quebrar(dr, nome, fn, W - 2 * M - 60, 2)
        alt = 92 + 44 * len(linhas)
        if y + alt > limite:
            break
        forte = (ev.get('importancia') or 0) >= 3
        dr.rectangle([M, y, W - M, y + alt], fill=CARD, outline=ORANGE if forte else LINE, width=3 if forte else 2)
        quando = f'{SIG[d.weekday()]} {d:%d/%m}' + (f' · {ev["hora"]}' if ev.get('hora') else '')
        dr.text((M + 30, y + 22), quando, font=fq, fill=ORANGE if forte else TEAL_L)
        tag = PAIS.get(ev.get('pais'), ev.get('pais') or '')
        dr.text((W - M - 30 - dr.textlength(tag, font=ftag), y + 28), tag, font=ftag, fill=MUTED)
        for i, l in enumerate(linhas):
            dr.text((M + 30, y + 70 + i * 44), l, font=fn, fill=WHITE)
        y += alt + 18
    dr.text((M, y + 6), 'Borda laranja = impacto alto. Horários de Brasília. Conteúdo educacional.', font=fonte('Inter-Medium.otf', 24), fill=MUTED)
    faixa_link(dr, (M, H - 400, W - M, H - 270), 'lectnex.com.br')
    im.save(saida)
    return saida


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--data' in sys.argv:
        dom = dt.date.fromisoformat(sys.argv[sys.argv.index('--data') + 1])
        args = [a for a in args if a != sys.argv[sys.argv.index('--data') + 1]]
    else:
        dom = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
    saida = args[0] if args else 'story-semana.png'
    evs = eventos(dom)
    if not evs:
        print('Sem eventos fortes na semana que vem no calendário: story não gerado.')
        return
    gerar(dom, evs, saida)
    seg = dom + dt.timedelta(days=1)
    legenda = (f'📲 <b>Story de domingo pronto</b> · semana de {seg:%d/%m}\n'
               f'{len(evs)} eventos fortes da semana que vem. Pode pôr uma enquete: "Qual dado mais te preocupa?"')
    enviar(saida, legenda)


if __name__ == '__main__':
    main()

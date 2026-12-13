"""Pacote social da semana montado pelo Claude (com Grok, ChatGPT e Gemini) e entregue no Telegram privado do dono.
Pasta social/AAAA-MM-DD/: x.json ({"seg 14/12 · 8h40": "texto", ...}) e, se houver, carrossel/*.jpg + carrossel/legenda.txt.
Uso: python3 scripts/pacote_social.py social/2026-12-14"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'coletor'))
import instagram as ig  # noqa: E402

pasta = sys.argv[1]
car = sorted(glob.glob(os.path.join(pasta, 'carrossel', '*.jpg')))
if car:
    ig.propor('carrossel', os.path.join(pasta, 'carrossel', 'legenda.txt'), car)
xs = os.path.join(pasta, 'x.json')
if os.path.exists(xs):
    P = json.load(open(xs, encoding='utf-8'))
    ig.tg('sendMessage', chat_id=ig.admin(), text=f'🐦 Posts da semana para o X ({len(P)}): um por mensagem, com o dia e o horário sugeridos. Números conferidos no BCB, IBGE e B3.')
    for quando, texto in P.items():
        ig.tg('sendMessage', chat_id=ig.admin(), text=f'⏰ {quando}')
        ig.tg('sendMessage', chat_id=ig.admin(), text=texto, disable_web_page_preview=True)
print('ok', len(car), 'imagens')

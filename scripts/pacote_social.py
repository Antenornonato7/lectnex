"""Pacote social da semana montado pelo Claude (com Grok, ChatGPT e Gemini) e entregue no Telegram privado do dono.
Pasta social/AAAA-MM-DD/: discord.json ({"canal": "texto markdown"}), x.json ({"seg 14/12 · 8h40": "texto", ...}) e, se houver, carrossel/*.jpg + carrossel/legenda.txt.
Uso: python3 scripts/pacote_social.py social/2026-12-14"""
import glob
import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'coletor'))
import instagram as ig  # noqa: E402

pasta = sys.argv[1]
partes = (sys.argv[2] if len(sys.argv) > 2 else 'tudo').strip() or 'tudo'


def tg(*a, **k):
    # a rede do runner às vezes derruba a conexão com o Telegram: tenta de novo antes de desistir
    import time
    for i in range(4):
        try:
            return ig.tg(*a, **k)
        except Exception:
            if i == 3: raise
            time.sleep(3 * (i + 1))


car = sorted(glob.glob(os.path.join(pasta, 'carrossel', '*.jpg')))
if car and partes in ('tudo', 'carrossel'):
    ig.propor('carrossel', os.path.join(pasta, 'carrossel', 'legenda.txt'), car)
xs = os.path.join(pasta, 'x.json')
if os.path.exists(xs) and partes in ('tudo', 'x'):
    P = json.load(open(xs, encoding='utf-8'))
    tg('sendMessage', chat_id=ig.admin(), text=f'🐦 Posts da semana para o X ({len(P)}): um por mensagem, com o dia e o horário sugeridos. Números conferidos no BCB, IBGE e B3.')
    for quando, texto in P.items():
        tg('sendMessage', chat_id=ig.admin(), text=f'⏰ {quando}')
        tg('sendMessage', chat_id=ig.admin(), text=texto, disable_web_page_preview=True)
dcs = os.path.join(pasta, 'discord.json')
if os.path.exists(dcs) and partes in ('tudo', 'discord'):
    import discord_post as dc
    for canal, texto in json.load(open(dcs, encoding='utf-8')).items():
        if canal.startswith('forum:'):  # canal de fórum: cria um tópico com título (primeira linha) e o resto como mensagem
            titulo, _, corpo = texto.partition('\n')
            try:
                cid = dc.canal(canal[6:])
                dc._req('POST', f'/channels/{cid}/threads', {'name': titulo.replace('*', '').strip()[:95], 'message': {'content': corpo.strip()[:1990]}})
                print(f'::notice::Discord: tópico criado em #{canal[6:]}')
            except Exception as e:
                print(f'::warning::Discord: falha no fórum #{canal[6:]}: {e}')
        else:
            dc.postar(canal, md=texto)
print('ok', len(car), 'imagens')

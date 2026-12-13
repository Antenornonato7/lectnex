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
if pasta in ('auto', 'social/auto'):  # pasta da semana corrente (segunda-feira, horário de Brasília)
    import datetime as _dt
    _h = _dt.datetime.now(ig.BRT).date()
    pasta = f'social/{_h - _dt.timedelta(days=_h.weekday())}'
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
if os.path.exists(xs) and partes in ('reel',):
    # Reel/TikTok do post do dia: vídeo do texto do X de hoje, guardado no kit e proposto no Telegram com o botão de publicar
    import datetime as _dt
    import subprocess
    sys.path.insert(0, os.path.dirname(__file__))
    import kit
    hoje = _dt.datetime.now(ig.BRT)
    P = json.load(open(xs, encoding='utf-8'))
    chave = next((k for k in P if f'{hoje:%d/%m}' in k), None)
    if not chave:
        print(f'::notice::Sem post do X para {hoje:%d/%m} em {pasta}: sem Reel hoje.')
    else:
        txt = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'post.txt'); open(txt, 'w', encoding='utf-8').write(P[chave])
        mp4 = os.path.join(os.environ.get('RUNNER_TEMP', '/tmp'), 'reel-post.mp4')
        subprocess.run([sys.executable, os.path.join(os.path.dirname(__file__), 'reel_post.py'), txt, mp4, chave.split('·')[0].strip()], check=True)
        legenda = P[chave].strip() + '\n\nSiga @lectnex.oficial e salve para revisar.\nConteúdo educacional, não é recomendação.\n\n#daytrade #miniindice #minidolar #B3 #mercadofinanceiro'
        kit.registrar_video(mp4, legenda=legenda, chave='reel-post', nome='Reel do post do dia', x=P[chave])
        ig.kit_instagram(so=['reel-post'])
print('ok', len(car), 'imagens')

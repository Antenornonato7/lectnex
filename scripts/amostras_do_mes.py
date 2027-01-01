"""Amostras dos formatos novos do mês → Telegram privado do dono (só para aprovação; nada vai para as redes).
Janeiro/2027: carrossel "Mapa do ano" (carrossel_mapa.py) e Reel "O número" (reel_numero.py, tipos ano e selic),
com a trilha do mês (trilha.py, estilo 'marimba'). Rodado pelo "Reel agora" com tipo=amostras na branch redes/formatos-AAAA-MM.
"""
import io
import os
import subprocess
import sys

sys.path.insert(0, os.path.dirname(__file__))
from kit import tg_album, tg_texto, tg_video  # noqa: E402
from PIL import Image  # noqa: E402

tmp = os.environ.get('RUNNER_TEMP', '.')
ok = []

tg_texto('🧪 <b>Amostras dos formatos de janeiro</b> (para aprovar; nada foi publicado). Trilha do mês: <b>marimba, 96 BPM</b>.')

pasta = os.path.join(tmp, 'mapa')
subprocess.run(['python3', 'scripts/carrossel_mapa.py', pasta], check=True)
fotos = []
for i in range(1, 4):
    b = io.BytesIO()
    Image.open(os.path.join(pasta, f'lamina-{i}.png')).convert('RGB').save(b, 'JPEG', quality=92)
    fotos.append(b.getvalue())
tg_album(fotos, '🗺️ <b>Formato novo 1: carrossel "Mapa do ano"</b> (3 lâminas, nesta ordem). Legenda na próxima mensagem.')
tg_texto(open(os.path.join(pasta, 'legenda.txt'), encoding='utf-8').read(), html=False)
ok.append('mapa')

for tipo, nome in (('ano', 'Ibovespa no ano'), ('selic', 'Selic')):
    mp4, capa, leg = (os.path.join(tmp, f'numero-{tipo}.{x}') for x in ('mp4', 'png', 'txt'))
    subprocess.run(['python3', 'scripts/reel_numero.py', mp4, '--tipo', tipo, '--capa', capa, '--legenda', leg], check=True)
    tg_video(open(mp4, 'rb').read(), f'🔢 <b>Formato novo 2: Reel "O número"</b> · {nome} (com a trilha marimba). Capa e legenda abaixo.')
    b = io.BytesIO()
    Image.open(capa).convert('RGB').save(b, 'JPEG', quality=90)
    tg_album([b.getvalue()], f'🖼️ Capa do Reel "O número" · {nome}')
    tg_texto(open(leg, encoding='utf-8').read(), html=False)
    ok.append(f'numero-{tipo}')

print('Amostras enviadas:', ', '.join(ok))

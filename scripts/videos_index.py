"""Índice dos episódios publicados da série Lex e Tio Beto (social/AAAA-MM-DD-lex-*/reel.mp4) → data/videos.json.

Gera a capa de cada episódio (capa.jpg, um quadro do próprio vídeo) com o ffmpeg quando ainda não existe.
Só entra episódio já publicado: dias anteriores e, no dia de hoje, depois das 18h40 (os horários da série são 12h10 e 18h30).
Uso: python3 scripts/videos_index.py   (roda no workflow "Arquivo da Leitura")
"""
import datetime as dt
import glob
import json
import os
import re
import subprocess

R = os.path.join(os.path.dirname(__file__), '..')
BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)


def main():
    eps = []
    for d in sorted(glob.glob(os.path.join(R, 'social', '????-??-??-lex-*')), reverse=True):
        nome = os.path.basename(d)
        dia = dt.date.fromisoformat(nome[:10])
        if dia > AGORA.date() or (dia == AGORA.date() and AGORA.hour * 60 + AGORA.minute < 18 * 60 + 40):
            continue
        mp4, meta = os.path.join(d, 'reel.mp4'), os.path.join(d, 'reel.json')
        if not os.path.exists(mp4):
            continue
        try:
            j = json.load(open(meta, encoding='utf-8'))
        except Exception:
            j = {}
        capa = os.path.join(d, 'capa.jpg')
        if not os.path.exists(capa):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '2', '-i', mp4, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', capa], check=False)
        titulo = re.sub(r'\s*#\w+', '', j.get('titulo') or '').strip() or 'Lex explica'
        dur = None
        try:
            out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], capture_output=True, text=True).stdout.strip()
            dur = round(float(out)) if out else None
        except Exception:
            pass
        eps.append({'data': dia.isoformat(), 'titulo': titulo, 'video': f'social/{nome}/reel.mp4',
                    'capa': f'social/{nome}/capa.jpg' if os.path.exists(capa) else None, 'duracao_s': dur})
        if len(eps) >= 12:
            break
    out = {'serie': 'Lex e Tio Beto', 'atualizado_em': AGORA.isoformat(timespec='minutes'), 'episodios': eps}
    arq = os.path.join(R, 'data', 'videos.json')
    velho = open(arq, encoding='utf-8').read() if os.path.exists(arq) else ''
    novo = json.dumps(out, ensure_ascii=False, indent=1)
    if re.sub(r'"atualizado_em": "[^"]*"', '', velho) != re.sub(r'"atualizado_em": "[^"]*"', '', novo):
        open(arq, 'w', encoding='utf-8').write(novo + '\n')
        print(f'::notice::data/videos.json: {len(eps)} episódio(s)')
    else:
        print('data/videos.json sem mudança')


if __name__ == '__main__':
    main()

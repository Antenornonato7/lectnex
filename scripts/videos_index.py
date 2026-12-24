"""Índice dos episódios publicados da série Lex e Tio Beto → data/videos.json (seção do episódio na home).

Duas fontes, porque a série mudou de caminho:
- até 19/12/2026 o vídeo ficava no repositório (social/AAAA-MM-DD-lex-*/reel.mp4);
- desde o Nº 12 (22/12/2026) ele é montado fora daqui e publicado direto no YouTube, e o arquivo não passa pela main.
  Por isso a home parou no episódio de 19/12: o robô só olhava a pasta. Agora ele lê também a lista pública de vídeos do
  canal (feed do YouTube, sem chave; quando o feed cai, e ele cai, a página de Shorts do canal). Vídeo agendado não aparece
  lá e vídeo apagado sai: a home segue o canal.
A capa vem do YouTube e fica em data/videos/<id>.jpg: a home só chama o YouTube quando a pessoa toca no vídeo.
Se as duas falharem, ficam os episódios que já estavam no índice.

Uso: python3 scripts/videos_index.py   (roda no workflow "Episódios da home")
"""
import datetime as dt
import glob
import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
import xml.etree.ElementTree as ET

R = os.path.join(os.path.dirname(__file__), '..')
BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
CANAL = 'UCRY2BZOm0vHjCX5mE3yVKYg'   # canal Lectnex
FEED = f'https://www.youtube.com/feeds/videos.xml?channel_id={CANAL}'
CAPAS = os.path.join('data', 'videos')
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015', 'm': 'http://search.yahoo.com/mrss/'}
SHORTS = f'https://www.youtube.com/channel/{CANAL}/shorts'
SERIE = re.compile(r'\bLex\b|\bTio Beto\b')
MAX = 12


def limpo(titulo):
    return re.sub(r'\s*#\w+', '', html.unescape(titulo or '')).strip()


def chave(titulo):
    """Título sem emoji, acento de estilo e pontuação: reconhece o mesmo episódio nas duas fontes."""
    return re.sub(r'\W+', '', limpo(titulo)).lower()


def baixar(url, esperas=()):
    for espera in (*esperas, None):   # uma tentativa, mais uma depois de cada espera (segundos)
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'pt-BR'})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.read()
        except Exception as e:
            erro = e
            if espera:
                time.sleep(espera)
    print(f'::warning::Sem resposta de {url.split("?")[0]}: {erro}')
    return None


def do_repositorio():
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
            ffmpeg('-ss', '2', '-i', mp4, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', capa)
        dur = None
        try:
            out = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4], capture_output=True, text=True).stdout.strip()
            dur = round(float(out)) if out else None
        except Exception:
            pass
        eps.append({'data': dia.isoformat(), 'titulo': limpo(j.get('titulo')) or 'Lex explica', 'video': f'social/{nome}/reel.mp4',
                    'capa': f'social/{nome}/capa.jpg' if os.path.exists(capa) else None, 'duracao_s': dur})
        if len(eps) >= MAX:
            break
    return eps


def ffmpeg(*args):
    try:
        subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], check=False)
    except FileNotFoundError:
        pass


def ler_feed(xml):
    """Episódios da série no feed do canal, do mais novo para o mais antigo. Vídeo do canal que não é da série fica de fora."""
    eps = []
    for e in ET.fromstring(xml).findall('a:entry', NS):
        vid, titulo = e.findtext('yt:videoId', '', NS), e.findtext('a:title', '', NS)
        descr = e.findtext('m:group/m:description', '', NS) or ''
        if not re.fullmatch(r'[\w-]{11}', vid) or not SERIE.search(titulo + ' ' + descr):
            continue
        quando = dt.datetime.fromisoformat(e.findtext('a:published', '', NS)).astimezone(BRT)
        if quando > AGORA:
            continue
        eps.append({'data': quando.date().isoformat(), 'titulo': limpo(titulo), 'youtube': vid, 'publicado_em': quando.isoformat(timespec='minutes')})
    return sorted(eps, key=lambda v: v['publicado_em'], reverse=True)


def ler_video(vid):
    """Título, data e duração na página pública do vídeo. Só vale se o vídeo for do canal da Lectnex."""
    pg = baixar(f'https://www.youtube.com/shorts/{vid}')
    if not pg:
        return None
    t = pg.decode('utf-8', 'replace')
    pega = lambda r: (re.search(r, t) or [None, None])[1]
    if f'"externalChannelId":"{CANAL}"' not in t:
        return None
    return {'titulo': html.unescape(pega(r'<meta property="og:title" content="([^"]*)"') or ''), 'descr': html.unescape(pega(r'<meta property="og:description" content="([^"]*)"') or ''),
            'publicado': pega(r'"publishDate":"([^"]+)"'), 'duracao_s': int(pega(r'"lengthSeconds":"(\d+)"') or 0) or None}


def ler_pagina(pg, guardados, limite=8):
    """Reserva do feed: os Shorts mais novos na página do canal. Só abre a página de vídeo que ainda não está no índice."""
    ids, eps = [], []
    for m in re.finditer(r'"videoId":"([\w-]{11})"', pg.decode('utf-8', 'replace')):
        if m.group(1) not in ids:
            ids.append(m.group(1))
    antes = {v['youtube']: v for v in guardados}
    for vid in ids[:limite]:
        if vid in antes:
            eps.append(dict(antes[vid]))
            continue
        v = ler_video(vid)
        if not v or not v['publicado'] or not SERIE.search(v['titulo'] + ' ' + v['descr']):
            continue
        quando = dt.datetime.fromisoformat(v['publicado']).astimezone(BRT)
        eps.append({'data': quando.date().isoformat(), 'titulo': limpo(v['titulo']), 'youtube': vid, 'publicado_em': quando.isoformat(timespec='minutes'), 'duracao_s': v['duracao_s']})
    # além do limite, mantém o que o índice já tinha e a página ainda mostra
    eps += [dict(antes[v]) for v in ids[limite:] if v in antes]
    return sorted(eps, key=lambda v: v['publicado_em'], reverse=True)


def do_canal(guardados):
    xml = baixar(FEED, (5, 15, 30))
    if xml:
        try:
            eps = ler_feed(xml)
            if eps:
                return eps
        except Exception as e:
            print(f'::warning::Feed do YouTube em formato inesperado: {e}')
    print('Sem o feed: lendo a página de Shorts do canal.')
    pg = baixar(SHORTS, (5, 15))
    return ler_pagina(pg, guardados) if pg else []


def completar(ep, antes):
    """Capa (recortada no formato do vídeo) e duração. O que já foi buscado uma vez não é buscado de novo."""
    rel = f'{CAPAS}/{ep["youtube"]}.jpg'.replace(os.sep, '/')
    arq = os.path.join(R, rel)
    if not os.path.exists(arq):
        os.makedirs(os.path.dirname(arq), exist_ok=True)
        for nome in ('maxresdefault', 'hqdefault'):   # imagem larga com a capa no centro
            img = baixar(f'https://i.ytimg.com/vi/{ep["youtube"]}/{nome}.jpg')
            if img:
                tmp = arq + '.tmp.jpg'
                open(tmp, 'wb').write(img)
                ffmpeg('-i', tmp, '-vf', 'crop=trunc(ih*9/16/2)*2:ih,scale=480:-2', '-q:v', '5', arq)
                os.remove(tmp)
            if os.path.exists(arq):
                break
    ep['capa'] = rel if os.path.exists(arq) else None
    ep['duracao_s'] = ep.get('duracao_s') or (antes.get(ep['youtube']) or {}).get('duracao_s')
    if not ep['duracao_s']:
        ep['duracao_s'] = (ler_video(ep['youtube']) or {}).get('duracao_s')
    return ep


def juntar(repo, canal):
    """Uma lista só. Episódio que está nas duas fontes fica com o vídeo do repositório (toca sem sair do site)."""
    ja = {chave(v['titulo']) for v in repo}
    novos = [v for v in canal if chave(v['titulo']) not in ja and (not repo or v['data'] > repo[0]['data'])]
    return (novos + repo)[:MAX]


def main():
    arq = os.path.join(R, 'data', 'videos.json')
    velho = open(arq, encoding='utf-8').read() if os.path.exists(arq) else ''
    try:
        guardados = [v for v in json.loads(velho)['episodios'] if v.get('youtube')]
    except Exception:
        guardados = []
    canal = do_canal(guardados)
    ok = bool(canal)   # vazio não faz sentido num canal com episódios: fica o que já estava no índice
    canal = canal or guardados
    eps = juntar(do_repositorio(), canal)
    if ok:
        antes = {v['youtube']: v for v in guardados}
        for v in eps:
            if v.get('youtube'):
                completar(v, antes)
        usados = {os.path.basename(v['capa']) for v in eps if v.get('youtube') and v.get('capa')}
        for f in glob.glob(os.path.join(R, CAPAS, '*.jpg')):   # capa de episódio que saiu da lista
            if os.path.basename(f) not in usados:
                os.remove(f)
    out = {'serie': 'Lex e Tio Beto', 'atualizado_em': AGORA.isoformat(timespec='minutes'), 'episodios': eps}
    novo = json.dumps(out, ensure_ascii=False, indent=1)
    if re.sub(r'"atualizado_em": "[^"]*"', '', velho).strip() != re.sub(r'"atualizado_em": "[^"]*"', '', novo).strip():
        open(arq, 'w', encoding='utf-8').write(novo + '\n')
        print(f'::notice::data/videos.json: {len(eps)} episódio(s), o mais novo de {eps[0]["data"] if eps else "—"}')
    else:
        print('data/videos.json sem mudança')
    # robô cego: sem fonte e com o último episódio velho, a home estaria parada sem ninguém saber
    if not ok and eps and (AGORA.date() - dt.date.fromisoformat(eps[0]['data'])).days > 3:
        print('::error::O YouTube não respondeu e o episódio da home tem mais de 3 dias.')
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())

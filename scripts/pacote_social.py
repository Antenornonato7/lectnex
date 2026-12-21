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
rs = os.path.join(pasta, 'reel.json')
if os.path.exists(rs) and partes == 'video-telegram':
    # o MP4 em si no Telegram do dono, para postar à mão pelo celular (TikTok ou onde quiser)
    R = json.load(open(rs, encoding='utf-8'))
    mp4 = os.path.join(pasta, 'reel.mp4')
    if os.path.exists(mp4):
        video = open(mp4, 'rb').read()
    else:   # reel publicado fora do GitHub (Meta Business Suite): baixa o vídeo do próprio post no Instagram
        import urllib.request
        inicio = R['legenda'][:40]
        posts = ig.ig('GET', f'{ig.ig_user()}/media', fields='id,caption,media_type,media_url,timestamp', limit=10).get('data', [])
        post = next((m for m in posts if m.get('media_type') == 'VIDEO' and (m.get('caption') or '').startswith(inicio)), None)
        if not post or not post.get('media_url'):
            raise SystemExit('Reel ainda não está no Instagram (ou sem media_url).')
        video = urllib.request.urlopen(post['media_url'], timeout=120).read()
        print(f"::notice::Vídeo baixado do Instagram ({post['id']}, {len(video)} bytes).")
    ig.tg_arquivo('sendVideo', 'video', 'lectnex.mp4', video, chat_id=ig.admin(),
                  caption='🎵 Vídeo pronto para o TikTok: salve no celular (⋯ → Salvar na galeria) e publique pelo app. Legenda na próxima mensagem.')
    tg('sendMessage', chat_id=ig.admin(), text=R.get('tiktok') or R['legenda'])
    if os.path.exists(os.path.join(pasta, 'capa-reel.jpg')):   # capa da série para o TikTok (Editar → Capa → da galeria)
        ig.tg_arquivo('sendPhoto', 'photo', 'capa.jpg', open(os.path.join(pasta, 'capa-reel.jpg'), 'rb').read(), chat_id=ig.admin(),
                      caption='🖼️ Capa deste reel para o TikTok: salve na galeria e use em Capa → Adicionar da galeria.')
    print('::notice::Vídeo e legenda enviados ao Telegram.')
if os.path.exists(rs) and partes in ('publicar', 'tiktok'):
    # Reel aprovado pelo dono no chat: publica direto no Instagram e no Facebook e manda para o TikTok (rascunho na caixa de entrada)
    R = json.load(open(rs, encoding='utf-8'))
    sha = os.environ.get('GITHUB_SHA', 'main')
    url = R.get('video_url') or f"https://raw.githubusercontent.com/{os.environ.get('GITHUB_REPOSITORY', 'Antenornonato7/lectnex')}/{sha}/{pasta}/reel.mp4"
    p = {'video': url, 'legenda': R['legenda'], 'tipo': 'reel'}
    if os.path.exists(os.path.join(pasta, 'capa-reel.jpg')):   # capa no estilo da série (Nº, título, pincel)
        p['capa'] = f"https://raw.githubusercontent.com/{os.environ.get('GITHUB_REPOSITORY', 'Antenornonato7/lectnex')}/{sha}/{pasta}/capa-reel.jpg"
    msgs = []
    if partes == 'publicar':
        link = ig.publicar(p); msgs.append(f'✅ Instagram: {link}'); print(f'::notice::Instagram publicado: {link}')
        try:
            msgs.append(f'✅ Facebook: {ig.publicar_facebook(p)}')
        except Exception as e:
            msgs.append(f'⚠️ Facebook: {str(e)[:150]}')
    if os.environ.get('TIKTOK_CLIENT_KEY'):
        try:
            import tiktok
            pid = tiktok.rascunho(url); print(f'::notice::TikTok rascunho enviado: {pid}'); msgs.append('🎵 TikTok: rascunho na caixa de entrada do app (abra o TikTok e toque em publicar; a legenda vem na próxima mensagem)')
            tg('sendMessage', chat_id=ig.admin(), text='\n'.join(msgs), disable_web_page_preview=True)
            if R.get('tiktok'):
                tg('sendMessage', chat_id=ig.admin(), text=R['tiktok'])
            else:
                tiktok.enviar_legenda(R['legenda'])
            msgs = []
        except Exception as e:
            msgs.append(f'⚠️ TikTok: {(str(e) or e.__class__.__name__)[:150]}')
            print(f'::error::TikTok: {(str(e) or e.__class__.__name__)[:200]}')
    if msgs:
        tg('sendMessage', chat_id=ig.admin(), text='\n'.join(msgs), disable_web_page_preview=True)
print('ok', len(car), 'imagens')

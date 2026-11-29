"""Texto para o X na véspera de evento forte (importância 3 em data/calendario.json), no Telegram PRIVADO do dono.

Roda todo dia às 20h13 (Relógio). Se amanhã (Brasília) tiver evento forte, monta um post curto: horário, anterior e
consenso (quando o calendário traz), a nota do calendário e o link da agenda. Até 280 caracteres (link conta 23).
Postado à mão, sem pagar a API do X. Conteúdo educacional, sem recomendação.
Uso: python3 scripts/x_vespera.py [--data AAAA-MM-DD]   (a data é "hoje"; o post fala de amanhã)
"""
import datetime as dt
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from story_semana import LINK, SIG, enviar_x  # noqa: E402

BRT = dt.timezone(dt.timedelta(hours=-3))
BANDEIRA = {'BR': '🇧🇷', 'US': '🇺🇸', 'CN': '🇨🇳', 'EU': '🇪🇺', 'JP': '🇯🇵', 'UK': '🇬🇧'}
NOME_DIA = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo']


def texto(amanha, evs):
    cab = f'⏰ Amanhã ({NOME_DIA[amanha.weekday()]}, {amanha:%d/%m}) no radar do WIN e do WDO:'
    blocos = []
    for e in evs:
        nome = re.sub(r'\s*\([^)]*\)', '', e['evento']).strip()
        num = ' · '.join(x for x in ((f'anterior {e["anterior"]}' if e.get('anterior') else ''), (f'consenso {e["consenso"]}' if e.get('consenso') else '')) if x)
        blocos.append({'linha': f'{BANDEIRA.get(e.get("pais"), "")} {e.get("hora") or "dia todo"} · {nome}'.strip() + (f'\n{num}' if num else ''),
                       'nota': (e.get('nota') or '').split('. ')[0].rstrip('.') + '.' if e.get('nota') else ''})
    def monta(com_nota):
        corpo = '\n\n'.join(b['linha'] + (f'\n{b["nota"]}' if com_nota and b['nota'] else '') for b in blocos)
        return f'{cab}\n\n{corpo}\n\nAgenda completa: {LINK}'
    for com_nota in (True, False):
        t = monta(com_nota)
        if len(t) - len(LINK) + 23 <= 280:
            return t
    while len(blocos) > 1 and len(monta(False)) - len(LINK) + 23 > 280:
        blocos.pop()
    return monta(False)


def main():
    hoje = dt.date.fromisoformat(sys.argv[sys.argv.index('--data') + 1]) if '--data' in sys.argv else dt.datetime.now(BRT).date()
    amanha = hoje + dt.timedelta(days=1)
    try:
        cal = json.load(open('data/calendario.json', encoding='utf-8'))
    except Exception:
        print('Sem calendário.'); return
    evs = sorted([e for e in cal.get('eventos', []) if e.get('data') == amanha.isoformat() and (e.get('importancia') or 0) >= 3],
                 key=lambda e: e.get('hora') or '')
    if not evs:
        print(f'Sem evento forte em {amanha:%d/%m}: nada a postar.'); return
    enviar_x(texto(amanha, evs))


if __name__ == '__main__':
    main()

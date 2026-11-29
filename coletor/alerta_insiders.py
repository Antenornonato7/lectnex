"""Alerta de compra grande de insiders no canal do Telegram (@lectnex) e no Discord (#agenda-e-alertas).

Dispara quando uma empresa da carteira do Ibovespa tem, num dos 2 meses mais recentes de data/insiders.json:
  - diretoria e conselhos com saldo comprador de R$ 1 milhão ou mais; ou
  - controlador com saldo comprador de R$ 10 milhões ou mais.
Cada empresa/mês/grupo é avisado uma vez só (data/insiders-avisados.json). Na primeira execução, só registra o que
já existe, sem postar (para não despejar o histórico no canal). No máximo 3 avisos por execução.
Roda no workflow "Insiders da CVM", depois que as páginas insiders/ foram publicadas. Venda não gera alerta:
tem muitos motivos que nada dizem sobre a empresa. Conteúdo educacional, sem recomendação.
SIMULAR=1 só imprime as mensagens.
"""
import json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'scripts'))
import telegram as tg  # noqa: E402
import discord_post as dc  # noqa: E402
from insiders_paginas import mes_ano, nome, reais, url  # noqa: E402

ESTADO = 'data/insiders-avisados.json'
LIMITES = {'adm': 1e6, 'ctrl': 1e7}
GRUPO = {'adm': ('Diretoria e conselhos', 'compraram'), 'ctrl': ('O controlador', 'comprou')}
MAX_AVISOS = 3
SIMULAR = os.environ.get('SIMULAR') == '1'


def candidatos(d, ibov):
    for tk, info in d['empresas'].items():
        if not set(info['tickers']) & ibov:
            continue
        for m in info['meses']:
            if m['mes'] not in d['meses'][:2]:
                continue
            for g, lim in LIMITES.items():
                if m[g] >= lim:
                    yield f'{tk}:{m["mes"]}:{g}', tk, info, m, g


def mensagem(tk, info, m, g):
    link = tg.SITE + url(tk)
    return (f'🔎 <b>Insiders · {tg.e(nome(info))} ({tk})</b>\n\n'
            f'{GRUPO[g][0]} da empresa {GRUPO[g][1]}, em termos líquidos, <b>{reais(m[g])}</b> em ações da própria companhia em {mes_ano(m["mes"])}, '
            f'segundo a declaração entregue à CVM.\n\n'
            f'Compra de quem conhece a empresa por dentro costuma chamar atenção, mas tem vários motivos e não é recomendação.\n\n'
            f'Mês a mês e o documento original: {link}'), link


def main():
    d = json.load(open('data/insiders.json', encoding='utf-8'))
    try:
        ibov = set(json.load(open('data/amplitude.json', encoding='utf-8'))['carteira'])
    except Exception:
        print('::warning::sem carteira do Ibovespa (data/amplitude.json); nada a avisar'); return
    primeira = not os.path.exists(ESTADO)
    feitos = set() if primeira else set(json.load(open(ESTADO, encoding='utf-8')).get('avisados', []))
    novos = [c for c in candidatos(d, ibov) if c[0] not in feitos]
    if primeira:
        feitos |= {c[0] for c in novos}
        print(f'::notice::Primeira execução: {len(novos)} compra(s) registradas sem postar.')
        for _, tk, info, m, g in novos:
            print('  (registrado)', tk, m['mes'], g, reais(m[g]))
    else:
        novos.sort(key=lambda c: -c[3][c[4]])
        for chave, tk, info, m, g in novos[:MAX_AVISOS]:
            texto, link = mensagem(tk, info, m, g)
            if SIMULAR:
                print(texto, '\n---'); continue
            ok_tg = tg.enviar(texto) if tg.TOKEN else False
            ok_dc = dc.postar('agenda-e-alertas', html=texto)
            if ok_tg or ok_dc:
                feitos.add(chave)
        if len(novos) > MAX_AVISOS:
            print(f'::notice::{len(novos) - MAX_AVISOS} aviso(s) ficam para a próxima execução.')
    if not SIMULAR:
        json.dump({'avisados': sorted(feitos)}, open(ESTADO, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)


if __name__ == '__main__':
    main()

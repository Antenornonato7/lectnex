"""Reação do Ibovespa e do dólar aos dados que saíram HOJE, medida assim que os preços chegam (cerca de 45 min depois de cada dado).

coletor/noticias.py chama medir() a cada 2,5 min com as séries de 5 min que já baixou: não há pedido a mais a nenhuma fonte. O resultado
vai em mercado.dados no noticias-agora.json (branch 'ao-vivo') e aparece na agenda, no plantão da home e em "Quando sai o dado".
O registro oficial, com o resultado do dado, segue em data/reacoes.json (coletor/reacao.py), com a mesma conta: reacao.var().
Por que 45 min: a conta olha 30 min depois do dado e o Ibovespa chega com 15 min de atraso.
"""
import datetime as dt
import json

import reacao

ABRE_DOLAR = dt.time(9, 5)   # antes disso não há barra do dia anterior à notícia na série que o site usa


def completas(pts):
    """Só barras de 5 min que já terminaram: o último ponto do Yahoo é o preço do momento, no meio da barra."""
    if not pts:
        return []
    fim = pts[-1][0].timestamp()
    return [(int(t.timestamp()), c) for t, c in pts if int(t.timestamp()) % reacao.BARRA == 0 and t.timestamp() + reacao.BARRA <= fim]


def medir(eventos, series, dia):
    """eventos: lista do calendário · series: {'ibov'|'dolar': {'pts': [(datetime, preço)], 'anterior': fechamento}} · dia: 'AAAA-MM-DD'.
    Devolve [{hora, tipo, pais, evento, win, wdo, abertura?}] só com o que já dá para medir."""
    barras = {k: completas(s['pts']) for k, s in series.items()}
    vespera = dt.datetime.combine(dt.date.fromisoformat(dia), dt.time(0), tzinfo=reacao.BRT).timestamp() - 7 * 3600 - reacao.BARRA
    out = []
    for ev in eventos:
        if ev.get('data') != dia or (ev.get('importancia') or 1) < 2:
            continue
        t0 = reacao.hora_ev(ev)
        if not t0:
            continue
        r = {'hora': ev['hora'], 'tipo': ev.get('tipo'), 'pais': ev.get('pais'), 'evento': ev.get('evento')}
        ib, ant = barras.get('ibov') or [], (series.get('ibov') or {}).get('anterior')
        if ib:
            v, fechado = reacao.var(([(vespera, ant)] if ant else []) + ib, t0)
            if v is not None:
                r['win'] = round(v, 2)
                if fechado:
                    r['abertura'] = True   # a bolsa estava fechada na hora: inclui o salto da abertura
        if dt.datetime.fromtimestamp(t0, reacao.BRT).time() >= ABRE_DOLAR:
            v, fechado = reacao.var(barras.get('dolar') or [], t0)
            if v is not None and not fechado:
                r['wdo'] = round(v, 2)
        if 'win' in r or 'wdo' in r:
            out.append(r)
    return out


def do_calendario(series, dia, arq='data/calendario.json'):
    return medir(json.load(open(arq, encoding='utf-8')).get('eventos') or [], series, dia)

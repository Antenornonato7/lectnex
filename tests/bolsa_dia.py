"""Teste do robô da aba Bolsa (coletor/bolsa_dia.py): barras do Yahoo, resumo por ação e proventos, sem rede."""
import os
import sys
from datetime import datetime, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'coletor'))
import bolsa_dia as b  # noqa: E402

t0 = datetime(2026, 11, 2, 10, tzinfo=b.BRT)
ts = [int((t0 + timedelta(days=i)).timestamp()) for i in range(30)]
c = [10 + i * .1 for i in range(30)]


def res(ult=None, meta=None, div=None):
    q = {'close': list(c), 'high': [x + .5 for x in c], 'low': [x - .5 for x in c], 'volume': [1000] * 29 + [3000]}
    if ult == 'vazia':
        q['close'][-1] = q['high'][-1] = q['low'][-1] = None
        q['volume'][-1] = 0
    return {'timestamp': ts, 'indicators': {'quote': [q]}, 'meta': meta or {}, 'events': {'dividends': div or {}}}


r = b.resumir(b.barras(res()), 1.2)
assert r['p'] == 12.9 and r['v'] == 3000 and r['vm'] == 1000 and r['div'] == 1.2 and r['x'] == 13.4 and r['n'] == 9.5, r
assert r['d'] == round((12.9 / 12.8 - 1) * 100, 2) and r['s'] == round((12.9 / 12.4 - 1) * 100, 2) and r['m'] == round((12.9 / 10.8 - 1) * 100, 2), r
# de madrugada: barra do último pregão vazia, com o preço só no meta. O preço vale; o volume fica sem número, nunca zero
r = b.resumir(b.barras(res('vazia', {'regularMarketPrice': 14.0, 'regularMarketTime': ts[-1] + 3600, 'regularMarketVolume': 0, 'regularMarketDayLow': 0.0})))
assert r['p'] == 14.0 and r['v'] is None and r['n'] == 9.5 and r['h'] == datetime.fromtimestamp(ts[-1], b.BRT).date().isoformat(), r
assert r['d'] == round((14 / 12.8 - 1) * 100, 2), r
assert b.resumir(b.barras({'timestamp': [], 'indicators': {'quote': [{'close': []}]}, 'meta': {}})) is None
D = {'a': {'date': ts[0], 'amount': .5}, 'b': {'date': ts[10], 'amount': .25}}
assert b.proventos(res(div=D), datetime.fromtimestamp(ts[5], b.BRT).date().isoformat()) == .25
assert b.setor('VALE3', 'Emp. Adm. Part. - Extração Mineral', {}) == 'Mineração e siderurgia' and b.setor('ALOS3', 'Comércio (Atacado e Varejo)', {}) == 'Construção e shoppings'
assert len(b.catalogo()) > 35, 'catálogo de acoes.html não foi lido'
print('Robô da Bolsa: tudo certo.')

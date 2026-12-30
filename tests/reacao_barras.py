"""A reação em 30 min parte do último preço ANTES da notícia (coletor/reacao.py). Uso: python3 tests/reacao_barras.py

As barras são de 5 min e a hora de cada uma é o começo dela: a barra das 10h30 já traz o preço das 10h35. Até 30/12/2026
ela era usada como "antes" de um dado das 10h30, e o começo da reação sumia da conta. Caso real: payroll de 04/12/2026.
"""
import datetime as dt
import json
import os
import sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(RAIZ, 'coletor'))
sys.path.insert(1, os.path.join(RAIZ, 'scripts'))
import divulgacao_paginas  # noqa: E402
import fechamento  # noqa: E402  (só para garantir que usam a mesma medida)
import noticias  # noqa: E402
import reacao as R  # noqa: E402

falhas = []


def confere(nome, veio, esperado, tolera=0.0):
    ok = veio == esperado or (isinstance(veio, float) and isinstance(esperado, (int, float)) and abs(veio - esperado) <= tolera)
    print(('ok  ' if ok else 'ERRO'), nome, '' if ok else f': veio {veio}, esperado {esperado}')
    if not ok:
        falhas.append(nome)


def epoch(dia, hm):
    return int(dt.datetime.fromisoformat(f'{dia}T{hm}:00').replace(tzinfo=R.BRT).timestamp())


def barras(dia, precos):
    return [(epoch(dia, hm), v) for hm, v in precos]


# 1) payroll de 04/12/2026, com os preços que o site guardou naquele dia (data/dias/2026-12-04.json)
PAYROLL = json.load(open(os.path.join(RAIZ, 'data/dias/2026-12-04.json'), encoding='utf-8'))
dolar, ibov = (barras('2026-12-04', PAYROLL[k]['pontos']) for k in ('dolar', 'ibov'))
t0 = R.hora_ev({'data': '2026-12-04', 'hora': '10h30'})
confere('payroll: o "antes" é o preço das 10h30 (barra 10h25)', R.preco_antes(dolar, t0), (t0, 5.7026))
confere('payroll: dólar em 5 min', R.var(dolar, t0, 5), (-0.437, False))
confere('payroll: dólar em 30 min', R.var(dolar, t0), (-0.025, False))
confere('payroll: Ibovespa em 30 min', R.var(ibov, t0), (0.19, False))
gravado = next(r for r in json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros'] if r['id'] == '2026-12-04|10h30|payroll')
confere('payroll: o que está gravado no site bate com a conta', (gravado['win'], gravado['wdo']), (0.19, -0.025))

# 2) o salto dos primeiros 5 min conta, mesmo que o preço fique parado depois
salto = barras('2026-12-01', [('10:20', 100.0), ('10:25', 100.0)] + [(f'10:{m}', 101.0) for m in range(30, 60, 5)] + [('11:00', 101.0)])
confere('salto nos primeiros 5 min aparece', R.var(salto, epoch('2026-12-01', '10:30')), (1.0, False))

# 3) manchete em horário quebrado: 10h32 parte da barra que terminou às 10h30, não da que ainda estava aberta
m32 = epoch('2026-12-01', '10:32')
confere('manchete das 10h32, antes de fechar 30 min', R.var_30(salto[:-1], m32), None)  # falta a barra das 11h00, a primeira que passa das 11h02
confere('manchete das 10h32, com 30 min completos', R.var_30(salto, m32), 1.0)
pts = [(dt.datetime.fromtimestamp(t, R.BRT), c) for t, c in salto]
confere('mesma conta com horários em datetime', R.var_manchete(pts, dt.datetime.fromtimestamp(epoch('2026-12-01', '10:30'), R.BRT)), 1.0)

# 4) nos primeiros 5 min do dia não há preço de antes: fica sem número, em vez de um número errado
confere('manchete das 10h02, sem preço antes', R.var_30(barras('2026-12-01', [('10:00', 100.0), ('10:30', 101.0)]), epoch('2026-12-01', '10:02')), None)

# 5) mercado fechado na hora do dado: do fechamento anterior à abertura, e marcado como tal
noite = barras('2026-12-01', [('16:50', 100.0), ('16:55', 100.0)]) + barras('2026-12-02', [('10:00', 98.0), ('10:05', 97.0)])
confere('dado às 9h, bolsa fechada', R.var(noite, epoch('2026-12-02', '09:00')), (-2.0, True))
confere('dado às 18h30, depois do fechamento', R.var(noite, epoch('2026-12-01', '18:30')), (-2.0, True))
confere('dado na abertura (10h00) inclui o gap', R.var(noite + barras('2026-12-02', [('10:25', 99.0)]), epoch('2026-12-02', '10:00')), (-1.0, True))

# 6) o gráfico "O preço em volta do dado" mostra a queda DEPOIS da hora do dado
no_grafico = dict(divulgacao_paginas.precos(PAYROLL['dolar']))
confere('gráfico: preço das 10h30 e das 10h35', (no_grafico[630], no_grafico[635]), (5.7026, 5.6777))

# 7) manchetes, fechamento e dados usam a mesma função
confere('noticias.py usa a medida comum', noticias.reacao.var_manchete is R.var_manchete, True)
confere('fechamento.py usa a medida comum', fechamento.reacao.var is R.var, True)

if falhas:
    print(f'::error::Reação em 30 min: {len(falhas)} conferência(s) falharam')
    sys.exit(1)
print('Reação em 30 min: tudo certo')

"""Ritmo dos dados: trava dos 15 minutos (coletor/ao_vivo.py), brapi de reserva só uma vez por hora e a reação aos dados do dia
(coletor/reacao_dia.py). Sem internet. Uso: python3 tests/dados_frescos.py"""
import datetime as dt
import os
import sys

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(R, 'coletor'))
import ao_vivo  # noqa: E402
import cotacoes  # noqa: E402
import reacao_dia  # noqa: E402

erros = []


def conf(nome, ok):
    print(('ok  ' if ok else 'ERRO ') + nome)
    if not ok:
        erros.append(nome)


BRT = reacao_dia.reacao.BRT
h = lambda s, dia=30: dt.datetime(2026, 12, dia, int(s[:2]), int(s[3:5]), tzinfo=BRT)

# trava dos 15 minutos
q = lambda s: {'itens': [{'hora': '2026-12-29T20:00:00.000Z'}], 'mapa': [{'hora': s}], 'outras': []}
agora = dt.datetime(2026, 12, 30, 15, 0, tzinfo=dt.timezone.utc).timestamp()
conf('cotação de 14 min espera 1 min', ao_vivo.falta(q('2026-12-30T14:46:00.000Z'), agora) == 60)
conf('cotação de 15 min pode sair', ao_vivo.falta(q('2026-12-30T14:45:00.000Z'), agora) == 0)
conf('arquivo sem horário não segura', ao_vivo.falta({'acoes': {}}, agora) == 0)
saiu = []
ao_vivo.publicar = lambda a: saiu.append(a)
ao_vivo.time.sleep = lambda s: None
os.environ.update(GITHUB_TOKEN='x', GITHUB_REPOSITORY='x/y')
import json, tempfile  # noqa: E401,E402
with tempfile.TemporaryDirectory() as t:
    arq = os.path.join(t, 'cotacoes.json')
    json.dump(q(dt.datetime.now(dt.timezone.utc).isoformat()), open(arq, 'w'))
    ao_vivo.main([arq])
    conf('fonte em tempo real: não publica', not saiu)
    json.dump(q((dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=16)).isoformat()), open(arq, 'w'))
    ao_vivo.main([arq])
    conf('cotação de 16 min: publica', saiu == [arq])

# brapi de reserva
cotacoes.TOKEN = 'x'
conf('brapi só na primeira rodada da hora', [cotacoes.reserva_liberada(h(x)) for x in ('11:10', '11:25', '11:40', '11:55')] == [True, False, False, False])
conf('horário mostrado é o da cotação, em Brasília', cotacoes.cotado_em([{'hora': '2026-12-30T14:45:10.000Z'}, {'hora': '2026-12-30T14:44:00.000Z'}, {}]) == '2026-12-30T11:45-03:00')


# reação do dia: preço plano em 100 até o dado, 101 depois
def serie(ate, antes=100.0, depois=101.0, vira='10:30', ini='10:00'):
    t, out = h(ini), []
    while t < h(ate):
        out.append((t, antes if t + dt.timedelta(minutes=5) <= h(vira) else depois)); t += dt.timedelta(minutes=5)
    return out + [(h(ate) + dt.timedelta(seconds=37), depois)]


ev = lambda hora, imp=2, **k: dict({'data': '2026-12-30', 'hora': hora, 'tipo': 'caged', 'pais': 'BR', 'evento': 'Caged', 'importancia': imp}, **k)
S = lambda ib, us=None: {'ibov': {'pts': ib, 'anterior': 99.0}, 'dolar': {'pts': us or serie('11:10', 5.0, 4.95, ini='09:00'), 'anterior': 5.0}}
m = lambda evs, s: reacao_dia.medir(evs, s, '2026-12-30')
r = m([ev('10h30')], S(serie('11:05')))
conf('30 min depois do dado: Ibovespa +1% e dólar −1%', r and r[0].get('win') == 1.0 and r[0].get('wdo') == -1.0 and not r[0].get('abertura'))
r = m([ev('10h30')], S(serie('10:55')))
conf('antes de completar 30 min o Ibovespa não aparece, o dólar sim', r and 'win' not in r[0] and r[0].get('wdo') == -1.0)
r = m([ev('08h30')], S(serie('10:20', 100.0, 101.0, vira='10:00')))
conf('dado antes da abertura: Ibovespa contra o fechamento anterior, marcado como abertura, sem dólar', r and r[0]['abertura'] and r[0]['win'] == round((101 / 99 - 1) * 100, 2) and 'wdo' not in r[0])
conf('impacto baixo, outro dia e "dia todo" ficam de fora', not m([ev('10h30', 1), ev('10h30', data='2026-12-29'), ev('dia todo')], S(serie('12:00'))))
conf('dado que ainda não saiu fica de fora', not m([ev('16h')], S(serie('12:00'))))
conf('barra pela metade não conta', reacao_dia.completas(serie('10:20'))[-1][0] == int(h('10:15').timestamp()))
# alerta no celular: preço do pregão anterior (a fonte ainda manda logo depois da abertura) não vira "hoje"
import alerta_acoes, tempfile, os, json as js
agora = dt.datetime.now(alerta_acoes.BRT); env = []
alerta_acoes.push.APP, alerta_acoes.push.KEY = 'x', 'os_v2_x'; alerta_acoes.push.enviar_filtro = lambda f, tit, *a: env.append(tit) or 1
volta = os.getcwd()
with tempfile.TemporaryDirectory() as d:
    os.chdir(d); os.mkdir('data'); js.dump({'atualizado_em': agora.isoformat(), 'mapa': [{'ticker': 'MGLU3', 'var_pct': -20.0, 'preco': 8.0, 'hora': (agora - dt.timedelta(days=1)).isoformat()}],
                                         'itens': [{'ticker': 'PETR4', 'var_pct': 4.0, 'preco': 42.0, 'hora': agora.astimezone(dt.timezone.utc).isoformat().replace('+00:00', 'Z')}]}, open('data/cotacoes.json', 'w')); alerta_acoes.main(); os.chdir(volta)
conf('alerta só com preço do pregão de hoje', env and all('PETR4' in x for x in env))
sys.exit(1 if erros else 0)

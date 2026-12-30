"""Teste do fechamento do dólar à vista (coletor/cambio.py) e do filtro de manchete velha (coletor/noticias.py).

Casos reais de dezembro de 2026:
- 18/12: o site mostrou R$ 5,6782 (+0,21%), valor das 18h26 contra o fechamento do Yahoo; o dólar à vista fechou a
  R$ 5,6592 (−0,31%). Com o corte às 17h e o fechamento anterior arquivado, a conta fica a menos de 0,05 p.p.
- 20/12 (domingo): o fechamento de quinta voltou como "publicado às 4h28" com selo de alto impacto.
Uso: python3 tests/cambio_noticias.py
"""
import datetime as dt
import os
import sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(RAIZ, 'coletor'))
os.chdir(RAIZ)
import cambio  # noqa: E402
import noticias as N  # noqa: E402

falhas = []


def confere(cond, msg):
    print(('ok   ' if cond else 'FALHA ') + msg)
    if not cond:
        falhas.append(msg)


# 1) corte às 17h e fechamento anterior
import json  # noqa: E402
import shutil  # noqa: E402
import tempfile  # noqa: E402

# sem Leitura do Dia (pasta vazia): vale a série do Yahoo cortada às 17h
vazio = tempfile.mkdtemp()
os.makedirs(os.path.join(vazio, 'data/dias'))
shutil.copy('data/dias/2026-12-17.json', os.path.join(vazio, 'data/dias/'))
s = {'data': '2026-12-18', 'dolar': {'anterior': 5.6664, 'pontos': [['16:50', 5.6582], ['16:55', 5.6565], ['17:00', 5.6585], ['18:26', 5.6782]]}}
cambio.normalizar(s, vazio, corta=True)
confere(s['dolar']['pontos'][-1] == ['16:55', 5.6565] and 'oficial' not in s['dolar'], 'sem Leitura: dólar cortado na barra de 16h55 (fecha às 17h)')
confere(s['dolar']['anterior'] != 5.6664, f"sem Leitura: anterior vem do arquivo de 17/12, não do Yahoo ({s['dolar']['anterior']})")

# 1b) com a Leitura do Dia: vale o fechamento oficial (o da imprensa)
s = {'data': '2026-12-18', 'dolar': {'anterior': 5.6664, 'pontos': [['16:50', 5.6582], ['16:55', 5.6565], ['17:00', 5.6585], ['18:26', 5.6782]]}}
cambio.normalizar(s, corta=True)
confere(s['dolar']['pontos'][-2:] == [['16:55', 5.6565], ['17:00', 5.6592]], 'com Leitura: último ponto é o fechamento oficial (R$ 5,6592 às 17h)')
var = (s['dolar']['pontos'][-1][1] / s['dolar']['anterior'] - 1) * 100
confere(round(var, 2) == -0.31, f'com Leitura: variação de 18/12 igual à oficial (−0,31%): {var:.2f}%')
antes = json.dumps(s)
cambio.normalizar(s, corta=True)
confere(json.dumps(s) == antes, 'regra idempotente (rodar de novo não muda nada)')
confere(cambio.fechamento_anterior('2026-12-21') == 5.6592, 'pregão de segunda parte do fechamento oficial de sexta (R$ 5,6592)')

# 1c) leitura das edições: frase do resumo, campo novo e casos que não podem virar número
ed = lambda resumo, **k: dict({'data': '2026-12-19', 'resumo': [resumo]}, **k)
o = cambio.da_leitura(ed('O Ibovespa ficou estável e o dólar à vista caiu 0,31%, a R$ 5,6592, acumulando −1,58% na semana.'), '2026-12-18')
confere(o and (o['valor'], o['variacao'], o['pregao']) == (5.6592, -0.31, '2026-12-18'), f'frase "caiu 0,31%, a R$ 5,6592" lida ({o})')
o = cambio.da_leitura(ed('o dólar à vista fechou estável, a R$ 5,771 (−0,03%), segundo o InfoMoney'), '2026-12-18')
confere(o and (o['valor'], o['variacao']) == (5.771, -0.03), f'frase "fechou estável, a R$ 5,771 (−0,03%)" lida ({o})')
for txt in ['o dólar à vista ficou praticamente estável, perto de R$ 5,77', 'o dólar à vista subiu 1,68%, a R$ 5,78, maior cotação']:
    confere(cambio.da_leitura(ed(txt), '2026-12-18') is None, f'sem número exato não vira fechamento: "{txt[:45]}"')
confere(cambio.da_leitura(ed('o dólar à vista caiu 0,31%, a R$ 5,6592'), '2026-12-17') is None, 'frase ignorada se o último pregão arquivado não é o dia útil anterior')
o = cambio.da_leitura(ed('', fechamento={'pregao': '2026-12-18', 'dolar': {'valor': 5.6592, 'variacao': -0.31, 'fonte': 'InfoMoney'}}), None)
confere(o and (o['valor'], o['variacao'], o['fonte']) == (5.6592, -0.31, 'InfoMoney'), f'campo "fechamento.dolar" da Leitura lido ({o})')
longe = {'data': '2026-12-18', 'dolar': {'pontos': [['16:55', 5.80]]}}
confere(cambio.conferido({'valor': 5.6592, 'variacao': -0.31}, longe) is None, 'valor a mais de 1% da série do Yahoo é descartado')
vivo = {'data': '2026-12-18', 'dolar': {'anterior': 5.6664, 'pontos': [['16:55', 5.6565], ['18:26', 5.6782]]}}
cambio.normalizar(vivo, corta=False)
confere(len(vivo['dolar']['pontos']) == 2, 'gráfico ao vivo mantém a série inteira')

# 2) manchete velha
BRT = dt.timezone(dt.timedelta(hours=-3))
quando = lambda s: dt.datetime.fromisoformat(s).replace(tzinfo=BRT)
casos = [
    ('Ibovespa fecha em alta de quase 1% com blue chips e otimismo em NY; dólar recua 1,7% e vai a R$ 5,67', '2026-12-20T04:28', True),
    ('Tesouro Direto hoje: taxas têm leve correção em dia de liquidez reduzida', '2026-12-20T04:37', True),
    ('Ibovespa e dólar fecham semana em queda; veja os destaques da Bolsa', '2026-12-20T09:20', False),
    ('Dólar fecha em queda de 0,31%; saiba o que mexeu com o câmbio hoje', '2026-12-18T17:54', False),
    ('Ibovespa fica estável e dólar fecha a R$ 5,65 hoje na sexta', '2026-12-19T08:00', False),
    ('Dólar fecha em queda de 0,31%; saiba o que mexeu com o câmbio hoje', '2026-12-19T08:00', True),  # já guardada na sexta
    ('Bancos pesam e Ibovespa fecha em queda com novo pacote fiscal do governo', '2026-12-10T10:37', True),
    ('Ata do Copom fecha porta para corte no curto prazo e adia alívio na Selic', '2026-12-15T11:21', False),
    ('Ouro fecha em alta com dólar mais fraco apesar das incertezas sobre Fed', '2026-12-17T16:22', False),
    ('Dólar abre em queda, acompanhando movimento no exterior', '2026-12-17T09:53', False),
    # 25/12: fechamento de outro pregão dentro do horário aceito (o caso visto na home em 24/12)
    ('Ibovespa hoje fecha em baixa de 0,86%, aos 165,9 mil pontos, com Vale e bancos sob pressão', '2026-12-23T08:34', False),
    ('Ibovespa hoje fecha em baixa de 0,86%, aos 165,9 mil pontos, com Vale e bancos sob pressão', '2026-12-24T07:13', True),
    ('Ibovespa fecha em alta de quase 1% com blue chips; dólar recua 1,7% e vai a R$ 5,67', '2026-12-18T20:41', True),
    ('Por que o Ibovespa fechou em queda após subir 1,7% com notícia sobre PEC?', '2026-11-24T18:48', False),
    ('Dólar cai mais de 1% e fecha em R$ 5,82; Ibovespa sobe com ações de bancos em alta de até 6%', '2026-11-25T18:29', False),
    ('Ibovespa cai pelo 6º pregão seguido e perde quase 6%; dólar fecha a R$ 5,72', '2026-12-08T19:21', False),
    # "fecha a semana" só no fim da semana
    ('Ibovespa e dólar fecham semana em queda; veja os destaques da Bolsa', '2026-12-18T18:27', False),
    ('Tempo real: Ibovespa encerra a semana com decisão de juros do Japão em foco', '2026-12-18T06:00', False),
    ('Ibovespa e dólar fecham semana em queda; veja os destaques da Bolsa', '2026-12-22T22:39', True),
]
for tit, hora, esperado in casos:
    m = N.velha(tit, quando(hora))
    confere(bool(m) == esperado, f'{"velha" if esperado else "em dia"} · {hora} · {tit[:60]}' + (f' ({m})' if m else ''))

# 2b) memória: o mesmo título com horário novo, mais de 6 h depois, é a mesma matéria
tit = 'Banco de teste vê Ibovespa a 190 mil pontos e prefere renda fixa em 2027'
N.VISTAS.clear()
N.lembrar(tit, quando('2026-12-23T19:00'))
confere(N.velha(tit, quando('2026-12-23T19:10')) is None, 'mesma manchete minutos depois continua valendo')
confere('já tinha saído em 23/12 19h00' == N.velha(tit, quando('2026-12-24T12:57')), 'mesma manchete no dia seguinte é barrada')
N.lembrar(tit, quando('2026-12-24T12:57'))
confere(N.velha(tit, quando('2026-12-24T20:00')) is not None, 'a primeira data é a que fica guardada')
N.lembrar('Dólar abre em queda', quando('2026-12-22T09:05'))
confere(N.velha('Dólar abre em queda', quando('2026-12-23T09:05')) is None, 'título curto, que se repete todo dia, não entra na memória')
N.VISTAS.clear()

# 3) publieditorial e assunto fora do mercado não pontuam
for tit in ['Descubra como buscar renda semanal em dólar sem precisar sair do Brasil',
            "Critics panned 'Avengers: Doomsday.' The real test comes after opening weekend",
            'Prêmio da Mega da Virada cresceu 590% desde 2009, mais que CDI, dólar e Ibovespa']:
    confere(N.pontuar(tit)[0] == 0, f'fora do noticiário: {tit[:60]}')
# dólar de antes das 9h: guardado em 'antes', fora do gráfico do dia (30/12/2026: é o preço de antes do IPCA, que sai às 9h em ponto)
import datetime as _dt
_h = lambda hm: _dt.datetime(2026, 12, 29, int(hm[:2]), int(hm[3:]), tzinfo=N.BRT)
_antiga, _agora = N.serie_yahoo, N.AGORA
N.serie_yahoo = lambda sym: ([(_h('07:55'), 5.61), (_h('08:55'), 5.62), (_h('09:00'), 5.63), (_h('10:00'), 5.64)], 5.6)
N.AGORA = _h('11:00')
N.atualizar_mercado()
confere(N.MERCADO.get('dolar', {}).get('antes') == [['08:55', 5.62]] and N.MERCADO['dolar']['pontos'][0][0] == '09:00', f"dólar das 8h às 9h vai em 'antes', e o gráfico do dia segue começando às 9h ({N.MERCADO.get('dolar', {}).get('antes')})")
confere('antes' not in N.MERCADO.get('ibov', {}), "o Ibovespa não ganha 'antes'")
N.serie_yahoo, N.AGORA = _antiga, _agora
confere(N.pontuar('Dólar sobe ante o real com aprovação do Orçamento')[0] >= 4, 'manchete de câmbio continua pontuando')

print(f'\n{len(falhas)} falha(s)' if falhas else '\nTudo certo')
sys.exit(1 if falhas else 0)

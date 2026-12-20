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
s = {'data': '2026-12-18', 'dolar': {'anterior': 5.6664, 'pontos': [['16:50', 5.6582], ['16:55', 5.6565], ['17:00', 5.6585], ['18:26', 5.6782]]}}
cambio.normalizar(s, corta=True)
confere(s['dolar']['pontos'][-1] == ['16:55', 5.6565], 'dólar cortado na barra de 16h55 (fecha às 17h)')
ant = s['dolar']['anterior']
confere(ant != 5.6664, f'fechamento anterior vem do arquivo de 17/12, não do Yahoo ({ant})')
var = (5.6565 / ant - 1) * 100
confere(abs(var - (-0.31)) <= 0.05, f'variação de 18/12 perto da oficial (−0,31%): {var:.2f}%')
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
]
for tit, hora, esperado in casos:
    m = N.velha(tit, quando(hora))
    confere(bool(m) == esperado, f'{"velha" if esperado else "em dia"} · {hora} · {tit[:60]}' + (f' ({m})' if m else ''))

# 3) publieditorial e assunto fora do mercado não pontuam
for tit in ['Descubra como buscar renda semanal em dólar sem precisar sair do Brasil',
            "Critics panned 'Avengers: Doomsday.' The real test comes after opening weekend",
            'Prêmio da Mega da Virada cresceu 590% desde 2009, mais que CDI, dólar e Ibovespa']:
    confere(N.pontuar(tit)[0] == 0, f'fora do noticiário: {tit[:60]}')
confere(N.pontuar('Dólar sobe ante o real com aprovação do Orçamento')[0] >= 4, 'manchete de câmbio continua pontuando')

print(f'\n{len(falhas)} falha(s)' if falhas else '\nTudo certo')
sys.exit(1 if falhas else 0)

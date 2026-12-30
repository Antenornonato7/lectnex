"""Contas de coletor/medidas.py com séries feitas à mão: provento no dia, JCP sem o imposto, volume, faixa do ano e IFR."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'coletor'))
from datetime import date, timedelta
import medidas as M

erros = []
def confere(nome, veio, quer):
    print(('ok   ' if veio == quer else 'ERRO ') + f'{nome}: {veio}' + ('' if veio == quer else f' (esperado {quer})'))
    if veio != quer:
        erros.append(nome)

D = [(date(2026, 1, 1) + timedelta(days=i)).isoformat() for i in range(260)]
serie = lambda precos, vol=100: [(D[i], p, p + 1, p - 1, p, vol) for i, p in enumerate(precos)]

plana = serie([20.0] * 260)
m = M.medir(plana)
confere('parada: dia, semana, mês', (m['d1'], m['s1'], m['m1']), (0.0, 0.0, 0.0))
confere('parada: faixa do ano', (m['mn'], m['mx']), (19.0, 21.0))
confere('parada: volume na média', m['vr'], 1.0)

# cai 1,00 no dia seguinte à data-com de um dividendo de 1,00: não é queda
ex = serie([20.0] * 259 + [19.0])
div = [{'com': D[258], 'valor': 1.0, 'tipo': 'dividendo'}]
confere('sem saber do provento, -5%', M.medir(ex)['d1'], -5.0)
confere('dividendo no dia: 0%', M.medir(ex, div)['d1'], 0.0)
confere('dividendo também some da semana e do mês', (M.medir(ex, div)['s1'], M.medir(ex, div)['m1']), (0.0, 0.0))
confere('preço de tela não muda', M.medir(ex, div)['p'], 19.0)
confere('data-com de hoje ainda não desconta', M.medir(plana, [{'com': D[259], 'valor': 1.0, 'tipo': 'dividendo'}])['d1'], 0.0)
# JCP: desconta 82,5%. BBDC4 em 29/12/2026: 14,34 -> 14,01 com JCP de 0,365953982 é -0,20%, igual ao fechamento ajustado do Yahoo
bb = serie([14.34] * 259 + [14.01])
confere('JCP da BBDC4 em 29/12/2026', M.medir(bb, [{'com': D[258], 'valor': 0.365953982, 'tipo': 'jcp'}])['d1'], -0.2)
confere('dois proventos no mesmo dia somam', M.medir(serie([20.0] * 259 + [18.0]), div * 2)['d1'], 0.0)

confere('IFR só sobe', M.ifr([float(i) for i in range(1, 40)]), 100)
confere('IFR só cai', M.ifr([float(50 - i) for i in range(40)]), 0)
confere('IFR alterna igual', M.ifr([10.0 + (i % 2) for i in range(400)]) in (48, 49, 50, 51, 52), True)
v = serie([20.0] * 260); v[-1] = v[-1][:5] + (300,)
confere('volume 3x', M.medir(v)['vr'], 3.0)
v[-1] = v[-1][:5] + (0,)
confere('sem volume do dia: vazio, não zero', (M.medir(v)['vol'], M.medir(v)['vr']), (None, None))
curta = M.medir(serie([20.0] * 40))
confere('ação nova: sem média de 200 e sem 1 ano', (curta['mm200'], curta['a1'], curta['m3']), (None, None, None))
mn = M.manchetes([{'d': '1', 't': 'Antiga da Vale com um texto bem comprido aqui', 'tk': ['VALE3']}, {'d': '2', 't': 'Embraer vende', 'tk': ['EMBR3']}, {'d': '3', 't': 'Vale sobe', 'tk': ['VALE3', 'BRAP4']}, {'d': '4', 't': 'Vale sobe', 'tk': ['VALE3']}])
confere('manchetes: mais nova primeiro, sem repetir, código novo da Embraer', ([x['d'] for x in mn['VALE3']], 'EMBJ3' in mn, 'EMBR3' in mn), (['4', '1'], True, False))
sys.exit(1 if erros else 0)

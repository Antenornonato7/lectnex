"""Robô do IPCA (coletor/ipca.py): só devolve o número quando o mês e a conta do número-índice batem. Sem internet.
Números copiados da tabela 1737 do SIDRA (IBGE). Uso: python3 tests/ipca.py"""
import copy
import datetime as dt
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import ipca  # noqa: E402
import resultados  # noqa: E402

erros = []


def conf(nome, ok):
    print(('ok  ' if ok else 'ERRO ') + nome)
    if not ok:
        erros.append(nome)


with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dados', 'ipca-sidra.json'), encoding='utf-8') as f:
    BRUTO = json.load(f)       # resposta da API em 30/12/2026, com os 13 meses até novembro de 2026
T, NOV = ipca.tabela(BRUTO), (2026, 11)
conf('lê a resposta do IBGE: 13 meses', len(T) == 13 and max(T) == NOV)
conf('novembro de 2026: 0,36% no mês e 4,82% em 12 meses', ipca.conferir(T, NOV) == {'mes': 0.36, 'doze': 4.82})


def muda(ref, var, valor):
    t = copy.deepcopy(T)
    if valor is None:
        t[ref].pop(var, None)
    else:
        t[ref][var] = valor
    return t


conf('taxa do mês que não fecha com o índice não serve', ipca.conferir(muda(NOV, ipca.MES, 0.37), NOV) is None)
conf('taxa de 12 meses que não fecha não serve', ipca.conferir(muda(NOV, ipca.DOZE, 4.28), NOV) is None)
conf('sinal trocado não serve', ipca.conferir(muda(NOV, ipca.MES, -0.36), NOV) is None)
conf('sem o índice do mês, do anterior ou do ano anterior não serve', all(ipca.conferir(muda(r, ipca.INDICE, None), NOV) is None for r in (NOV, (2026, 10), (2025, 11))))
conf('traço ou reticências no lugar do número não entram', [ipca.numero(x) for x in ('-', '...', '..', 'X', '', None, '0.36', '-0.32')] == [None] * 6 + [0.36, -0.32])
conf('o mês esperado ainda não está na tabela: aguarda', ipca.buscar((2026, 12), lambda: T) is None)
conf('tabela vazia: aguarda', ipca.buscar(NOV, dict) is None)
conf('tabela com o mês esperado: vale', ipca.buscar(NOV, lambda: T) == {'mes': 0.36, 'doze': 4.82})

ev = lambda nome, data='2027-01-12', **k: dict({'data': data, 'hora': '09h', 'pais': 'BR', 'tipo': 'ipca', 'evento': nome, 'consenso': '+0,50% no mês', 'resultado': None}, **k)
conf('mês do dado: sempre o anterior ao da divulgação', [ipca.referencia(ev(n, d)) for n, d in (('IPCA (dez, IBGE)', '2027-01-12'), ('IPCA de novembro (IBGE)', '2026-12-11'),
     ('IPCA de março (IBGE)', '2026-04-10'), ('IPCA', '2027-02-11'))] == [(2026, 12), (2026, 11), (2026, 3), (2027, 1)])
conf('nome com outro mês ou de outro índice: não adivinha', [ipca.referencia(ev(n)) for n in ('IPCA (nov, IBGE)', 'IPCA-15 de dezembro (IBGE)', 'Inflação ao produtor')] == [None] * 3)

conf('texto no jeito da agenda', [ipca.item({'mes': m, 'doze': d}, {})['resultado'] for m, d in ((0.36, 4.82), (-0.32, 4.1), (0.0, 4.0))]
     == ['+0,36% no mês (4,82% em 12 meses)', '−0,32% no mês (4,10% em 12 meses)', '0,00% no mês (4,00% em 12 meses)'])
conf('contra a projeção', [ipca.direcao(*x) for x in ((0.36, '+0,37% no mês'), (0.14, '0,25%'), (0.82, '0,76% (mediana)'), (-0.32, '−0,29%'), (0.3, None), (0.3, '0,30% a 0,40%'), (0.3, '4,78% em 12 meses'), (0.53, '0,5%'))]
     == [None, 'abaixo', 'acima', 'abaixo', None, None, None, 'acima'])

h = lambda s, dia=12: dt.datetime(2027, 1, dia, int(s[:2]), int(s[3:5]), tzinfo=resultados.BRT)
with tempfile.TemporaryDirectory() as tmp:
    arq, pedidos = os.path.join(tmp, 'c.json'), []

    def roda(e, agora, saiu=True, antes=None, limpa=True):
        if limpa:
            resultados._ultima.clear()
        json.dump({'eventos': [e]}, open(arq, 'w'))
        return resultados.rodar(antes or {}, ipca, arq, agora, lambda ref: pedidos.append(ref) or ({'mes': 0.41, 'doze': 4.55} if saiu else None))
    E = ev('IPCA (dez, IBGE)')
    r = roda(E, h('09:02'))
    conf('saiu: número com a fonte', pedidos == [(2026, 12)] and r == {'data': '2027-01-12', 'itens': [{'tipo': 'ipca', 'pais': 'BR', 'resultado': '+0,41% no mês (4,55% em 12 meses)', 'fonte': 'IBGE', 'visto': '09h02', 'surpresa': {'direcao': 'abaixo'}}]})
    pedidos.clear()
    conf('já no ar: não pergunta de novo', roda(E, h('09:05'), antes=r) == r and not pedidos)
    conf('no dia seguinte começa vazio', roda(E, h('09:05', 13), antes=r) == {} and not pedidos)
    conf('antes das 9h não olha, nem se o IBGE adiantar por engano', roda(E, h('08:59')) == {} and not pedidos)
    conf('agenda sem hora: não olha', roda(dict(E, hora=None), h('09:05')) == {} and not pedidos)
    conf('resultado já no calendário: não pergunta', roda(dict(E, resultado='+0,41% no mês'), h('09:05')) == {} and not pedidos)
    conf('dia só de IPCA-15 ou de outro país: não pergunta', roda(dict(E, tipo='ipca-15'), h('09:05')) == {} and roda(dict(E, pais='PT'), h('09:05')) == {} and not pedidos)
    roda(E, h('09:01'), saiu=False); roda(E, h('09:03'), saiu=False, limpa=False)
    conf('ainda não saiu: segue aguardando e olha em toda rodada', len(pedidos) == 2)
    conf('saiu com 1h45 de atraso, como em 2021: entra quando sai', roda(E, h('10:47'), limpa=False).get('itens'))
sys.exit(1 if erros else 0)

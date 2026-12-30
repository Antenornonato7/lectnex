"""Robô do Caged (coletor/caged.py): só devolve o número quando o mês, o PDF e a conta batem. Sem internet.
Textos copiados dos Sumários Executivos de nov/2026, out/2026 e dez/2025 (Ministério do Trabalho e Emprego). Uso: python3 tests/caged.py"""
import datetime as dt
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import caged  # noqa: E402
import resultados  # noqa: E402

erros = []


def conf(nome, ok):
    print(('ok  ' if ok else 'ERRO ') + nome)
    if not ok:
        erros.append(nome)


frase = lambda s, a, d: f'registrando saldo de {s} postos de trabalho. Esse resultado decor-\nreu de {a} admissões e de {d} desligamentos. '
tab = lambda per, s, a, d: f'Período: {per} \nGrupamento de Atividades Econômicas Admitidos Desligados Saldo \nServiços 1.000 900 100 \nTotal {a} {d} {s} \n'
REGIAO = 'Período: : {} \nGrupamento Região Total Norte Nordeste \nTotal 7.886 25.138 138.027 36.745 20.230 182 228.208 \n'
mes = lambda per, s, a, d, f=None, tabs=2: f'REFERÊNCIA: {per.upper()}\n' + (f or frase(s, a, d)) + tab(per, s, a, d) * tabs + REGIAO.format(per)
nov = ('novembro de 2026', '-12.751', '1.909.758', '1.922.509')
NOV = mes(*nov) + 'Período: Acumulado do Ano 2026 \nAdmitidos Desligados Saldo \nTotal 24.998.801 23.750.417 1.248.384 \n'
DEZ = mes('janeiro a dezembro de 2025', '+1.279.498', '26.599.698', '25.320.179') + mes('dezembro de 2025', '-618.164', '1.523.309', '2.141.473')

ler = lambda t, ref: (caged.ler_sumario(t, ref) or {}).get('saldo')
conf('novembro de 2026: −12.751', ler(NOV, (2026, 11)) == -12751)
conf('dezembro: pega o relatório do mês, não o do ano', ler(DEZ, (2025, 12)) == -618164)
conf('número quebrado no fim da linha', ler(mes('maio de 2026', '72.960', '2.207.303', '2. 134.343'), (2026, 5)) == 72960)
conf('frase com erro do próprio Ministério (março de 2026): valem as tabelas', ler(mes('março de 2026', '228.208', '2.526.660', '2.298.452', frase('+288.208', '2.526.660', '2.298.452')), (2026, 3)) == 228208)
conf('só a frase não basta', ler(mes(*nov, tabs=0), (2026, 11)) is None)
conf('PDF de outro mês não serve', ler(NOV, (2026, 12)) is None)
conf('conta que não fecha não serve', ler(NOV.replace('1.922.509', '1.922.508'), (2026, 11)) is None)
conf('sinal trocado não serve', ler(NOV.replace('-12.751', '+12.751'), (2026, 11)) is None)
conf('frase e tabelas com números diferentes não servem', ler(mes(*nov, frase('+10', '1.000.010', '1.000.000')), (2026, 11)) is None)

ev = lambda nome, data='2026-12-30', **k: dict({'data': data, 'hora': '10h30', 'pais': 'BR', 'tipo': 'caged', 'evento': nome, 'consenso': '+27,5 mil vagas (mediana Projeções Broadcast)', 'resultado': None}, **k)
conf('mês no nome do evento', [caged.referencia(ev(n, d)) for n, d in (('Novo Caged — emprego formal (nov)', '2026-12-30'), ('Caged — emprego formal (out, MTE)', '2026-11-30'),
     ('CAGED — saldo de empregos formais (set)', '2026-11-04'), ('Novo Caged — emprego formal (dez)', '2027-01-28'))] == [(2026, 11), (2026, 10), (2026, 9), (2026, 12)])
conf('nome sem o mês: não adivinha', caged.referencia(ev('Novo Caged')) is None)

P = caged.PAGINA + '/2026/novembro/'
PAG = f'<h2>Novo Caged - Novembro de 2026</h2><a href="{P}apresentacao-novembro-de-2026.pdf">x</a><a href="{P}sumario_executivo_novembro_2026.pdf">Sumário</a>'
conf('título da página', caged.mes_da_pagina(PAG) == (2026, 11) and caged.mes_da_pagina('<h2>Novo Caged</h2>') is None)
conf('PDF do mês, mesmo com outro nome', caged.link_sumario(PAG, P, (2026, 11)) == P + 'sumario_executivo_novembro_2026.pdf' and caged.link_sumario(PAG.replace('sumario_executivo_novembro_2026', 'Sum%C3%A1rio-Executivo'), P, (2026, 11)))
conf('PDF de outra pasta, de outro site ou repetido não serve', caged.link_sumario(PAG, P, (2026, 12)) is None and caged.link_sumario(PAG.replace(caged.RAIZ, 'https://exemplo.com/'), P, (2026, 11)) is None
     and caged.link_sumario(PAG + f'<a href="{P}sumario2.pdf">', P, (2026, 11)) is None)

conf('contra a projeção', [caged.direcao(*x) for x in ((-12751, '+27,5 mil vagas (mediana Projeções Broadcast)'), (121300, '100 mil'), (100400, '100 mil'), (3271, '+3.271 vagas'), (5, None), (5, 'entre 10 e 20 mil'))]
     == ['abaixo', 'acima', None, None, None, None])

# a rodada: só em dia de Caged, sem resultado no calendário, e uma vez só
h = lambda s, dia=30: dt.datetime(2026, 12, dia, int(s[:2]), int(s[3:5]), tzinfo=caged.BRT)
with tempfile.TemporaryDirectory() as tmp:
    arq, pedidos = os.path.join(tmp, 'c.json'), []

    def roda(e, agora, saiu=True, antes=None, limpa=True):
        if limpa:
            resultados._ultima.clear()
        json.dump({'eventos': [e]}, open(arq, 'w'))
        return resultados.rodar(antes or {}, caged, arq, agora, lambda ref: pedidos.append(ref) or ({'saldo': -12751, 'admissoes': 1, 'desligamentos': 1} if saiu else None))
    E = ev('Novo Caged — emprego formal (nov)')
    r = roda(E, h('10:45'))
    conf('saiu: número no jeito do calendário, com a fonte', r == {'data': '2026-12-30', 'itens': [{'tipo': 'caged', 'pais': 'BR', 'resultado': '−12.751 vagas', 'fonte': 'Ministério do Trabalho e Emprego', 'visto': '10h45', 'surpresa': {'direcao': 'abaixo'}}]})
    pedidos.clear()
    conf('já no ar: não pergunta de novo', roda(E, h('10:48'), antes=r) == r and not pedidos)
    conf('no dia seguinte começa vazio', roda(E, h('10:45', 31), antes=r) == {} and not pedidos)
    conf('resultado já no calendário: não pergunta', roda(dict(E, resultado='−12.751 vagas'), h('10:45')) == {} and not pedidos)
    conf('dia sem Caged: não pergunta', roda(dict(E, tipo='ipca'), h('10:45')) == {} and not pedidos)
    outro = {'data': '2026-12-30', 'itens': [{'tipo': 'ipca', 'pais': 'BR', 'resultado': '+0,36% no mês'}]}
    conf('outro dado já no ar no mesmo dia: entra ao lado, sem apagar', [i['tipo'] for i in roda(E, h('10:45'), antes=outro)['itens']] == ['ipca', 'caged'] and len(pedidos) == 1)
    pedidos.clear()
    conf('ainda não saiu: segue aguardando', roda(E, h('10:35'), saiu=False) == {} and len(pedidos) == 1)
    roda(E, h('10:37'), saiu=False, limpa=False)
    conf('depois da hora marcada olha em toda rodada', len(pedidos) == 2)
    pedidos.clear(); roda(E, h('09:00'), saiu=False); roda(E, h('09:03'), saiu=False, limpa=False); roda(E, h('09:11'), saiu=False, limpa=False)
    conf('antes da hora marcada olha só a cada 10 min', len(pedidos) == 2)
    conf('agenda com hora errada (14h30): o número entra quando sai', roda(dict(E, hora='14h30'), h('10:45')).get('itens'))
    pedidos.clear(); roda(E, h('22:00'))
    conf('de noite não olha', not pedidos)
sys.exit(1 if erros else 0)

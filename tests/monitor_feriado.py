"""Monitor do site em feriado: o último pregão é o certo mesmo quando o calendário econômico já não traz o feriado que passou.
Uso: python3 tests/monitor_feriado.py"""
import datetime as dt
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
import monitor as m

falhas = 0


def confere(ok, msg):
    global falhas
    print(('ok   ' if ok else 'ERRO ') + msg)
    falhas += not ok


def dados(agora, pregao):
    m.AGORA = dt.datetime.fromisoformat(agora + '-03:00')
    base = {'calendario.json': {'eventos': []}, 'dias/indice.json': {'dias': [pregao]},
            'cotacoes.json': {'mapa_em': pregao + 'T18:10-03:00', 'itens': [{'ticker': t, 'hora': pregao + 'T18:05-03:00'} for t in ('IBOV', 'PETR4')]}}
    return [k for k, (ok, _) in m.checar_dados(lambda a: base[a]).items() if ok is False]


for agora, pregao, oq in [('2026-12-24T12:50', '2026-12-23', 'véspera de Natal'), ('2026-12-25T12:50', '2026-12-23', 'Natal'), ('2026-12-28T09:00', '2026-12-23', 'segunda depois do Natal'),
                          ('2027-01-04T09:00', '2026-12-30', 'segunda depois do Ano Novo'), ('2027-02-10T10:00', '2027-02-05', 'Quarta-feira de Cinzas'), ('2027-01-13T20:00', '2027-01-13', 'dia comum')]:
    confere(dados(agora, pregao) == [], f'{oq}: dados do último pregão ({pregao}) não aparecem como parados')
confere(len(dados('2026-12-28T20:00', '2026-12-23')) == 4, 'dado parado de verdade continua avisando')
for agora, sim in [('2027-02-10T10:50', True), ('2027-02-17T10:50', False), ('2026-04-22T10:50', False)]:
    m.AGORA = dt.datetime.fromisoformat(agora + '-03:00')
    confere(m.abre_mais_tarde() is sim, f'{agora[:10]}: abre {"13h" if sim else "10h"}')
sys.exit(1 if falhas else 0)

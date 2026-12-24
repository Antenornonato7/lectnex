"""Boletim Focus semanal para Agenda & Juros: grava data/focus.json logo depois da publicação do BCB.

O Banco Central publica o Focus às segundas (8h25; na terça quando segunda é feriado). Este robô roda na manhã
de segunda e terça e grava as medianas anuais (IPCA, Selic, PIB, câmbio, IGP-M) e a Selic esperada por reunião,
com a mesma consulta do robô "Página do Copom" (que também atualiza o arquivo às 7h33 e às 21h13).
A API do BCB recusa muitos navegadores fora do Brasil; por isso a página lê o arquivo.
Uso: python3 scripts/focus_semanal.py   (imprime MUDOU=1 se gravou)
"""
import datetime as dt
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import copom_pagina as cp  # noqa: E402


def main():
    antes = cp.ler('data/focus.json', {}) or {}
    cal = cp.ler('data/copom-calendario.json', {'reunioes': []}) or {'reunioes': []}
    reun = cal.get('reunioes', [])
    for r in reun:
        r['decisao_d'] = dt.date.fromisoformat(r['decisao'])
    fx = cp.focus(reun)
    cp.focus_anual(fx, reun)
    depois = cp.ler('data/focus.json', {}) or {}
    ind = depois.get('indicadores') or {}
    for k, v in ind.items():
        print(f"{k}: pesquisa {v.get('date')} · " + ', '.join(f'{a}={m}' for a, m in sorted((v.get('byYear') or {}).items())))
    if json.dumps(antes, sort_keys=True) != json.dumps(depois, sort_keys=True):
        print('MUDOU=1')


if __name__ == '__main__':
    main()

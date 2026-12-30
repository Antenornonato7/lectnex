"""Dias parecidos (futuros.html): o arquivo compacto dos pregões guardados no site, data/pregoes.json.

Cada pregão vira uma linha: variação do Ibovespa sobre o fechamento anterior, de 5 em 5 min das 10h às 16h55, em centésimos de % (null onde
não há barra), a variação no fechamento e o assunto do dia (título da Leitura do Dia daquela manhã, quando existe).
Fontes: data/dias/ (um arquivo por pregão, gravado no fechamento) e, até 03/11/2026, data/sim/ (não ganha pregões novos).
O que já está em pregoes.json continua, mesmo que o arquivo do dia saia de data/dias. Guarda os últimos 260 pregões.
A comparação em si é feita no navegador (assets/lectnex-winwdo.js). Roda no fechamento: python3 coletor/pregoes.py
"""
import datetime as dt
import glob
import json
import os

SAIDA, MAX = 'data/pregoes.json', 260
BARRAS = [600 + 5 * i for i in range(84)]  # 10h00 a 16h55
BRT = dt.timezone(dt.timedelta(hours=-3))


def ler(p, padrao=None):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return padrao


def linha(d):
    ib = d.get('ibov') or {}
    ant, pts = ib.get('anterior'), ib.get('pontos') or []
    if not ant or len(pts) < 75:  # pregão com falha na coleta não serve de comparação
        return None
    mn = {int(h[:2]) * 60 + int(h[3:]): round((v / ant - 1) * 1e4) for h, v in pts}
    p = [mn.get(m) for m in BARRAS]
    if sum(x is None for x in p) > 9:
        return None
    return {'d': d['data'], 'p': p, 'f': round((pts[-1][1] / ant - 1) * 1e4)}


def main():
    dias = {x['d']: x for x in (ler(SAIDA, {}) or {}).get('dias', [])}
    for arq in sorted(glob.glob('data/sim/2*.json') + glob.glob('data/dias/2*.json')):
        d = ler(arq) or {}
        x = linha(d) if d.get('data') else None
        if x:
            dias[x['d']] = x
    for k, x in dias.items():
        t = (ler(f'data/leitura/{k}.json') or {}).get('titulo')
        if t:
            x['a'] = t
        x['l'] = 1 if os.path.exists(f'leitura/{k}.html') else 0
    lista = [dias[k] for k in sorted(dias)][-MAX:]
    novo = {'leia': 'coletor/pregoes.py', 'dias': lista}
    if (ler(SAIDA) or {}).get('dias') == lista:
        print('Pregões: nada novo.')
        return
    json.dump(novo, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'Pregões guardados: {len(lista)}, de {lista[0]["d"]} a {lista[-1]["d"]}.')


if __name__ == '__main__':
    main()

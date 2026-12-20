"""Dados do Banco Central para o site → data/bcb.json.

Selic meta (SGS 432), CDI (SGS 4389), IPCA 12 meses (SGS 13522), IPCA do mês (SGS 433) e fluxo estrangeiro em
ações (SGS 22927, últimos 20 meses).

Por quê: a API do BCB recusa muitos navegadores fora do Brasil, e aí os cartões de Selic, CDI e IPCA ficavam nos
valores de referência fixos do código e o gráfico de capital estrangeiro em Ações ficava vazio. O robô busca aqui
(GitHub Actions) e as páginas leem o arquivo; o BCB direto no navegador fica só como reserva quando o arquivo está
velho (assets/lectnex-core.js, LX.loadMacro; acoes.html).
A PTAX tem robô próprio (scripts/ptax.py → data/ptax.json) e o Focus também (scripts/focus_semanal.py e
scripts/copom_pagina.py → data/focus.json).

Fontes abertas e gratuitas. Se uma série não responde, mantém o valor anterior do arquivo.
Sai com erro (o Relógio tenta de novo e avisa) só quando nenhuma fonte respondeu.
Uso: python3 coletor/bcb.py   (SAIDA=/outro/caminho.json para testar sem mexer em data/)
"""
import datetime as dt
import json
import os
import sys
import time
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SAIDA = os.environ.get('SAIDA') or os.path.join(R, 'data', 'bcb.json')
UA = {'User-Agent': 'lectnex-bot (+https://lectnex.com.br)', 'Accept': 'application/json'}

# chave: (série SGS, quantos valores, faixa plausível)
SGS = {
    'selic': (432, 1, (1, 40)),
    'cdi': (4389, 1, (1, 40)),
    'ipca12m': (13522, 1, (-5, 30)),
    'ipcaMes': (433, 1, (-3, 5)),
}


def http_json(url, tentativas=3):
    for i in range(tentativas):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read())
        except Exception as ex:
            erro = ex
            time.sleep(3 * (i + 1))
    print(f'::warning::Sem resposta de {url.split("?")[0]}: {erro}')
    return None


def num(v):
    return float(str(v).replace(',', '.'))


def sgs(codigo, n):
    j = http_json(f'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{codigo}/dados/ultimos/{n}?formato=json')
    if not isinstance(j, list) or not j:
        return None
    try:
        return [{'data': r['data'], 'valor': num(r['valor'])} for r in j]
    except Exception:
        return None


def main():
    try:
        antigo = json.load(open(SAIDA, encoding='utf-8'))
    except Exception:
        antigo = {}
    novo = {'fonte': 'Banco Central do Brasil (SGS), dados abertos'}
    respondeu = 0
    for chave, (cod, n, (lo, hi)) in SGS.items():
        r = sgs(cod, n)
        if r and lo <= r[-1]['valor'] <= hi:
            data = r[-1]['data']
            # a série 432 (meta Selic) já traz a taxa vigente com data até a próxima reunião (ex.: 27/01/2027): mostra hoje
            if dt.datetime.strptime(data, '%d/%m/%Y').date() > AGORA.date():
                data = AGORA.strftime('%d/%m/%Y')
            novo[chave] = {'valor': r[-1]['valor'], 'data': data, 'serie': cod}
            respondeu += 1
        elif chave in antigo:
            novo[chave] = antigo[chave]
            print(f'::warning::{chave} (SGS {cod}) sem dado novo; mantido o anterior')
    fl = sgs(22927, 20)
    if fl and len(fl) >= 6:
        novo['fluxo_estrangeiro'] = {'serie': 22927, 'unidade': 'US$ milhões', 'meses': fl}
        respondeu += 1
    elif 'fluxo_estrangeiro' in antigo:
        novo['fluxo_estrangeiro'] = antigo['fluxo_estrangeiro']

    if not respondeu:
        print('::error::Nenhuma fonte do Banco Central respondeu; data/bcb.json mantido.')
        sys.exit(1)
    corpo = dict(novo)
    velho = {k: v for k, v in antigo.items() if k != 'gerado_em'}
    if corpo == velho:
        print('bcb.json sem mudança')
        return
    novo['gerado_em'] = AGORA.strftime('%Y-%m-%dT%H:%M:%S-03:00')
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(novo, f, ensure_ascii=False, indent=1)
    print(f"bcb.json atualizado: Selic {novo.get('selic', {}).get('valor')} · CDI {novo.get('cdi', {}).get('valor')} · IPCA 12m {novo.get('ipca12m', {}).get('valor')}")


if __name__ == '__main__':
    main()

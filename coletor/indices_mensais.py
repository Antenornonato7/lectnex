"""Fechamento mensal do Ibovespa e do IFIX (estatísticas históricas públicas da B3, página "Estatísticas de Índices").

Grava data/indices-mensais.json, usado pelo Lectnex PRO para comparar a carteira com o mercado na evolução patrimonial.
O arquivo não tem nada do usuário. Fechamento do mês = último dia com valor no mês (o mês corrente fica com o último dia
disponível). Ibovespa e IFIX são índices de retorno total (reinvestem proventos). Só biblioteca padrão do Python.
"""
import base64, json, os, sys, urllib.request
from datetime import datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))
SAIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'indices-mensais.json')
URL = 'https://sistemaswebb3-listados.b3.com.br/indexStatisticsProxy/IndexCall/GetPortfolioDay/'
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
INDICES = ['IBOV', 'IFIX']
ANOS = 6


def b64(o):
    return base64.b64encode(json.dumps(o, separators=(',', ':')).encode()).decode()


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.load(r)


def num(s):
    try:
        return float(str(s).replace('.', '').replace(',', '.'))
    except Exception:
        return None


def fechamentos(indice, ano):
    j = get(URL + b64({'index': indice, 'language': 'pt-br', 'year': str(ano)}))
    out = {}
    for linha in sorted(j.get('results') or [], key=lambda r: r.get('day') or 0):
        for m in range(1, 13):
            v = num(linha.get(f'rateValue{m}'))
            if v:
                out[f'{ano}-{m:02d}'] = v  # dias em ordem: fica o último com valor
    return out


def main():
    hoje = datetime.now(BRT)
    antigo = {}
    try:
        antigo = json.load(open(SAIDA, encoding='utf-8')).get('indices', {})
    except Exception:
        pass
    indices = {}
    for ind in INDICES:
        serie = dict(antigo.get(ind, {}))
        for ano in range(hoje.year - ANOS + 1, hoje.year + 1):
            try:
                serie.update(fechamentos(ind, ano))
            except Exception as e:
                print(f'::warning::{ind} {ano}: {e}')
        meses = sorted(serie)[-ANOS * 12:]
        indices[ind] = {k: round(serie[k], 2) for k in meses}
        print(ind, len(meses), 'meses;', meses[-1] if meses else '-', indices[ind].get(meses[-1]) if meses else '')
    if any(len(v) < 12 for v in indices.values()):
        print('::error::série curta, arquivo não gravado'); sys.exit(1)
    novo = {'fonte': 'B3 · Estatísticas de Índices (fechamento do último dia do mês)', 'indices': indices}
    try:
        velho = json.load(open(SAIDA, encoding='utf-8'))
        if velho.get('indices') == indices:
            print('Sem mudança.'); return
    except Exception:
        pass
    novo = {'atualizado_em': hoje.isoformat(timespec='minutes'), **novo}
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, 'w', encoding='utf-8') as f:
        json.dump(novo, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()

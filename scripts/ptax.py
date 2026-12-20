"""PTAX do dólar (Banco Central) para o cartão "PTAX (venda)" da home.

O site não consegue buscar a PTAX direto no navegador (o Banco Central recusa chamadas de navegadores), então este
robô busca no servidor e grava data/ptax.json, que a home lê.

Fonte: BCB Olinda, serviço PTAX, CotacaoMoedaPeriodo (moeda USD), com os boletins do dia (abertura, intermediários
e fechamento) e a hora de cada um.
Sem rede ou sem resposta, mantém o arquivo anterior (o cartão continua mostrando o último valor, com a data dele).
Uso: python3 scripts/ptax.py   (imprime MUDOU=1 se o arquivo mudou)
"""
import datetime as dt
import json
import os
import urllib.request

BRT = dt.timezone(dt.timedelta(hours=-3))
AGORA = dt.datetime.now(BRT)
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ARQ = os.path.join(R, 'data', 'ptax.json')
URL = ("https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/"
       "CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)"
       "?@moeda='USD'&@dataInicial='{ini}'&@dataFinalCotacao='{fim}'&$format=json"
       "&$select=cotacaoCompra,cotacaoVenda,dataHoraCotacao,tipoBoletim")


def buscar():
    ini = (AGORA.date() - dt.timedelta(days=12)).strftime('%m-%d-%Y')
    fim = AGORA.date().strftime('%m-%d-%Y')
    url = URL.format(ini=ini, fim=fim).replace("'", '%27')
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'lectnex-bot (+https://lectnex.com.br)'})
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read()).get('value') or []
    except Exception as ex:
        print(f'::warning::Sem resposta do Banco Central (PTAX): {ex}')
        return None


def boletim(v):
    """Registro do BCB -> {data, hora, tipo, compra, venda}."""
    quando = str(v['dataHoraCotacao'])[:16]  # 'AAAA-MM-DD HH:MM'
    tipo = str(v.get('tipoBoletim') or '')
    return {'data': quando[:10], 'hora': quando[11:16], 'tipo': 'Fechamento' if 'Fechamento' in tipo else tipo or 'Boletim',
            'compra': round(float(v['cotacaoCompra']), 4), 'venda': round(float(v['cotacaoVenda']), 4)}


def montar(linhas):
    bs = sorted((boletim(v) for v in linhas), key=lambda b: (b['data'], b['hora']))
    if not bs:
        return None
    fech = [b for b in bs if b['tipo'] == 'Fechamento']
    ultimo = bs[-1]
    # fechamento anterior ao último boletim, para a variação do dia
    anterior = next((b for b in reversed(fech) if b['data'] < ultimo['data']), None)
    out = {
        'fonte': 'Banco Central do Brasil, PTAX (boletins do dia)',
        'atualizado': AGORA.strftime('%Y-%m-%dT%H:%M:%S-03:00'),
        'ultimo': ultimo,
        'anterior': {'data': anterior['data'], 'venda': anterior['venda']} if anterior else None,
    }
    if anterior:
        out['variacao_pct'] = round((ultimo['venda'] / anterior['venda'] - 1) * 100, 2)
    return out


def main():
    linhas = buscar()
    novo = montar(linhas) if linhas else None
    if not novo:
        print('PTAX sem dados novos; arquivo mantido.')
        return
    try:
        velho = json.load(open(ARQ, encoding='utf-8'))
    except Exception:
        velho = {}
    if {k: v for k, v in velho.items() if k != 'atualizado'} == {k: v for k, v in novo.items() if k != 'atualizado'}:
        print('PTAX igual à anterior; arquivo mantido.')
        return
    with open(ARQ, 'w', encoding='utf-8') as f:
        json.dump(novo, f, ensure_ascii=False, indent=1)
        f.write('\n')
    u = novo['ultimo']
    print(f"PTAX {u['tipo']} {u['data']} {u['hora']}: venda {u['venda']}")
    print('MUDOU=1')


if __name__ == '__main__':
    main()

"""Quando sai o dado (futuros.html): puxa as datas do IPCA do calendário do IBGE para data/proximos-dados.json.

O IBGE confirma o IPCA com poucos meses de antecedência, então a lista cresce sozinha. Payroll, CPI, Fed e Copom têm o ano inteiro
publicado e são refeitos à mão uma vez por ano (ver "leia" no arquivo). O IPCA sai às 9h de Brasília. Roda no repor-dias.yml.
"""
import datetime as dt
import json
import urllib.request

ARQ, IBGE = 'data/proximos-dados.json', 'https://servicodados.ibge.gov.br/api/v3/calendario/9256?qtd=24'  # 9256 = IPCA


def main():
    with urllib.request.urlopen(urllib.request.Request(IBGE, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as r:
        itens = json.loads(r.read()).get('items') or []
    hoje = dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
    datas = sorted({dt.datetime.strptime(x['data_divulgacao'][:10], '%d/%m/%Y').date() for x in itens if x.get('titulo') == 'Índice Nacional de Preços ao Consumidor Amplo'})
    novas = [f'{d.isoformat()}T09:00-03:00' for d in datas if d >= hoje]
    d = json.load(open(ARQ, encoding='utf-8'))
    if not novas or novas == d['datas'].get('ipca'):
        print('IPCA: nenhuma data nova no calendário do IBGE.')
        return
    d['datas']['ipca'] = novas
    json.dump(d, open(ARQ, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('IPCA, próximas datas:', ', '.join(novas))


if __name__ == '__main__':
    main()

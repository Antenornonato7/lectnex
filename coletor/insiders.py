"""Insiders da CVM: compras e vendas de ações por diretores, conselheiros e controladores.

Fonte: dados abertos da CVM, "Valores Mobiliários Negociados e Detidos" (art. 11 da Resolução CVM 44), arquivo
consolidado por companhia e mês (licença ODbL, republicação permitida citando a fonte). Os tickers vêm do
Formulário Cadastral (FCA, valores mobiliários negociados). As empresas entregam até o dia 10 do mês seguinte.

Grava data/insiders.json, lido pela seção "Diretores e controladores" da página Ações B3.
Conta só compra e venda à vista de ações e units da própria companhia (ignora planos de remuneração,
empréstimo de ações, subscrição, herança etc.). Só biblioteca padrão do Python.
"""
import csv, io, json, os, sys, urllib.request, zipfile
from collections import defaultdict
from datetime import date, datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'data', 'insiders.json')
UA = {'User-Agent': 'Lectnex-coletor/1.0 (site educacional; dados abertos CVM)'}
URL_VLMO = 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/VLMO/DADOS/vlmo_cia_aberta_{a}.zip'
URL_FCA = 'https://dados.cvm.gov.br/dados/CIA_ABERTA/DOC/FCA/DADOS/fca_cia_aberta_{a}.zip'
MESES = 6
TOP = 10
MOV = {'Compra à vista': 1, 'Venda à vista': -1}
ATIVOS = {'Ações', 'Units'}
GRUPO = {'Controlador ou Vinculado': 'ctrl', 'Diretor ou Vinculado': 'adm', 'Conselho de Administração ou Vinculado': 'adm',
         'Conselho Fiscal ou Vinculado': 'adm', 'Órgão Estatutário ou Vinculado': 'adm'}
csv.field_size_limit(10_000_000)


def baixar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
        return zipfile.ZipFile(io.BytesIO(r.read()))


def ler(z, parte):
    nome = next((n for n in z.namelist() if parte in n), None)
    if not nome:
        return []
    return list(csv.DictReader(io.TextIOWrapper(z.open(nome), encoding='latin1'), delimiter=';'))


def num(s):
    try:
        return float((s or '').replace(',', '.'))
    except ValueError:
        return 0.0


def tickers(anos):
    """{cnpj: [tickers]} a partir do FCA (valores mobiliários negociados em bolsa, ainda ativos)."""
    out = defaultdict(set)
    for a in anos:
        try:
            z = baixar(URL_FCA.format(a=a))
        except Exception as e:
            print(f'::warning title=FCA {a}::{e}')
            continue
        for r in ler(z, 'valor_mobiliario'):
            cod = (r.get('Codigo_Negociacao') or '').strip().upper()
            fim = (r.get('Data_Fim_Negociacao') or '').strip()
            mercado = (r.get('Mercado') or '') + (r.get('Segmento') or '')
            if not cod or len(cod) < 5 or not cod[:4].isalpha() or (fim and fim < date.today().isoformat()):
                continue
            if mercado and 'Bolsa' not in mercado and 'bolsa' not in mercado:
                continue
            out[r['CNPJ_Companhia']].add(cod)
    # ordem de preferência para o ticker principal: unit, PN, ON (no Brasil a PN costuma ser a mais negociada), depois o resto
    pref = lambda t: (0 if t.endswith('11') else 1 if t.endswith('4') else 2 if t.endswith('3') else 3, t)
    return {k: sorted(v, key=pref) for k, v in out.items()}


def main():
    hoje = date.today()
    anos = sorted({hoje.year, (hoje.replace(day=1) - timedelta(days=200)).year})
    linhas, docs = [], {}
    for a in anos:
        try:
            z = baixar(URL_VLMO.format(a=a))
            linhas += ler(z, '_con_')
            for d in ler(z, f'vlmo_cia_aberta_{a}.csv'):  # link do documento entregue (para conferir na fonte)
                docs[(d['CNPJ_Companhia'], d['Data_Referencia'], d.get('Versao'))] = d.get('Link_Download')
        except Exception as e:
            print(f'::warning title=VLMO {a}::{e}')
    if not linhas:
        print('::error::nenhum dado da CVM'); sys.exit(1)
    # só a versão mais recente de cada entrega (companhia + mês)
    versao = defaultdict(int)
    for r in linhas:
        k = (r['CNPJ_Companhia'], r['Data_Referencia'])
        versao[k] = max(versao[k], int(r.get('Versao') or 1))
    agg = defaultdict(lambda: {'compras': 0.0, 'vendas': 0.0, 'adm': 0.0, 'ctrl': 0.0, 'n': 0, 'doc': None})
    nomes, entregas = {}, defaultdict(set)
    for r in linhas:
        k = (r['CNPJ_Companhia'], r['Data_Referencia'])
        if int(r.get('Versao') or 1) != versao[k]:
            continue
        entregas[r['Data_Referencia'][:7]].add(r['CNPJ_Companhia'])
        sinal, grupo = MOV.get(r.get('Tipo_Movimentacao')), GRUPO.get(r.get('Tipo_Cargo'))
        if not sinal or not grupo or r.get('Tipo_Empresa') != 'Companhia' or r.get('Tipo_Ativo') not in ATIVOS:
            continue
        qtd, preco, vol = num(r.get('Quantidade')), num(r.get('Preco_Unitario')), num(r.get('Volume'))
        vol = vol or qtd * preco
        if vol <= 0 or (qtd and vol / qtd > 5000):  # preço por ação absurdo = erro de digitação na entrega
            continue
        a = agg[(r['CNPJ_Companhia'], r['Data_Referencia'][:7])]
        a['compras' if sinal > 0 else 'vendas'] += vol
        a[grupo] += sinal * vol
        a['n'] += 1
        a['doc'] = a['doc'] or docs.get((k[0], k[1], r.get('Versao')))
        nomes[r['CNPJ_Companhia']] = r['Nome_Companhia'].strip()
    # meses fechados: o prazo de entrega (dia 10 do mês seguinte) já passou e há entregas
    def prazo(m):
        y, mm = map(int, m.split('-'))
        return date(y + (mm == 12), mm % 12 + 1, 10)
    meses = sorted((m for m in entregas if prazo(m) < hoje and len(entregas[m]) > 50), reverse=True)[:MESES]
    if not meses:
        print('::error::nenhum mês fechado'); sys.exit(1)
    tks = tickers(anos)
    r2 = lambda v: round(v, 0)
    por_ticker, empresas, ranking = {}, {}, []
    for cnpj in {c for c, m in agg if m in meses}:
        lista = tks.get(cnpj)
        if not lista:
            continue
        hist = [{'mes': m, 'compras': r2(agg[(cnpj, m)]['compras']), 'vendas': r2(agg[(cnpj, m)]['vendas']),
                 'adm': r2(agg[(cnpj, m)]['adm']), 'ctrl': r2(agg[(cnpj, m)]['ctrl']), 'doc': agg[(cnpj, m)]['doc']}
                for m in meses if (cnpj, m) in agg]
        empresas[lista[0]] = {'empresa': nomes[cnpj], 'tickers': lista, 'meses': hist}
        for t in lista:
            por_ticker[t] = lista[0]
        u = agg.get((cnpj, meses[0]))
        if u:
            ranking.append({'empresa': nomes[cnpj], 'ticker': lista[0], 'liquido': r2(u['compras'] - u['vendas']),
                            'compras': r2(u['compras']), 'vendas': r2(u['vendas']), 'adm': r2(u['adm']), 'ctrl': r2(u['ctrl']), 'doc': u['doc']})
    ranking.sort(key=lambda x: x['liquido'])
    out = {'gerado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'mes': meses[0], 'meses': meses,
           'fonte': 'CVM · Valores Mobiliários Negociados e Detidos (art. 11 da Resolução CVM 44)',
           'fonte_url': 'https://dados.cvm.gov.br/dataset/cia_aberta-doc-vlmo',
           'empresas_mes': len(entregas[meses[0]]),
           'compras': [x for x in reversed(ranking) if x['liquido'] > 0][:TOP],
           'vendas': [x for x in ranking if x['liquido'] < 0][:TOP],
           'empresas': dict(sorted(empresas.items())), 'por_ticker': dict(sorted(por_ticker.items()))}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"mês {meses[0]}: {len(out['compras'])} compras líquidas, {len(out['vendas'])} vendas líquidas, {len(empresas)} empresas")
    for x in out['compras'][:5] + out['vendas'][:5]:
        print(f"  {x['ticker']:7s} {x['empresa'][:30]:30s} líquido R$ {x['liquido']:>15,.0f}")


if __name__ == '__main__':
    main()

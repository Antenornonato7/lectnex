"""Indicadores dos FIIs do IFIX a partir dos informes da CVM (mensal e trimestral) + cotação e liquidez do Yahoo.

Grava data/fundamentos/fiis.json, usado pela Análise de FIIs do Lectnex PRO.
  - patrimônio, valor patrimonial da cota, cotistas, taxa de administração e DY do mês: informe mensal (último entregue);
  - vacância: média ponderada pela área dos imóveis no último informe trimestral (só fundos de tijolo);
  - rendimentos 12 meses por cota: data/fii-proventos.json (B3); preço e liquidez média de 21 pregões: Yahoo.
Ticker pelo código ISIN (BRXXXXCTF... → XXXX11). Só biblioteca padrão do Python.
"""
import csv, io, json, os, sys, time, urllib.request, zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

BRT = timezone(timedelta(hours=-3))
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'data', 'fundamentos', 'fiis.json')
PROV = os.path.join(RAIZ, 'data', 'fii-proventos.json')
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
FII = 'https://dados.cvm.gov.br/dados/FII/DOC'
csv.field_size_limit(50_000_000)


def zipar(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r:
        return zipfile.ZipFile(io.BytesIO(r.read()))


def linhas(z, parte):
    nome = next((n for n in z.namelist() if parte in n.lower()), None)
    return list(csv.DictReader(io.TextIOWrapper(z.open(nome), encoding='latin1'), delimiter=';')) if nome else []


def cnpj(r):
    k = next((c for c in r if c and c.upper().startswith('CNPJ')), None)
    return (r.get(k) or '').strip() if k else ''


def campo(r, *nomes):
    for n in nomes:
        for c in r:
            if c and c.lower() == n.lower():
                return r[c]
    for n in nomes:
        for c in r:
            if c and n.lower() in c.lower():
                return r[c]
    return None


def num(s):
    try:
        return float((s or '').replace(',', '.'))
    except ValueError:
        return None


def yahoo(tk):
    try:
        with urllib.request.urlopen(urllib.request.Request(f'https://query2.finance.yahoo.com/v8/finance/chart/{tk}.SA?interval=1d&range=1mo', headers=UA), timeout=20) as r:
            j = json.load(r)['chart']['result'][0]
        q = j['indicators']['quote'][0]; vol = [x for x in q.get('volume') or [] if x]; p = j['meta'].get('regularMarketPrice')
        return {'preco': p, 'liq': sum(vol[-21:]) / len(vol[-21:]) * p if vol and p else None} if p else None
    except Exception:
        return None


def main():
    hoje = date.today()
    prov = json.load(open(PROV, encoding='utf-8')).get('fundos', {})
    alvo = set(prov)
    geral, comp = {}, {}
    for a in (hoje.year, hoje.year - 1, hoje.year - 2):
        try:
            z = zipar(f'{FII}/INF_MENSAL/DADOS/inf_mensal_fii_{a}.zip')
        except Exception as e:
            print(f'::warning title=mensal {a}::{e}'); continue
        # o ano mais antigo só completa os 12 meses de rendimento: em janeiro o arquivo do ano novo ainda não saiu
        G = linhas(z, 'geral') if a > hoje.year - 2 else []; C = linhas(z, 'complemento')
        if G: print('colunas geral:', list(G[0].keys())[:30])
        if C: print('colunas complemento:', list(C[0].keys())[:40])
        for r in G:
            isin = (campo(r, 'Codigo_ISIN', 'ISIN') or '').strip().upper()
            tk = isin[2:6] + '11' if len(isin) >= 9 and isin.startswith('BR') else None   # há fundo que entrega o código cortado (BRFATNCTF)
            c = cnpj(r); r['Data_Referencia'] = campo(r, 'Data_Referencia') or ''
            if tk in alvo and (c not in geral or r['Data_Referencia'] > geral[c]['Data_Referencia']):
                geral[c] = dict(r, tk=tk)
        for r in C:
            r['Data_Referencia'] = campo(r, 'Data_Referencia') or ''
            comp.setdefault(cnpj(r), []).append(r)
        print('mensal', a, 'ok')
    vac = defaultdict(lambda: [0.0, 0.0])
    for a in (hoje.year, hoje.year - 1):
        try:
            z = zipar(f'{FII}/INF_TRIMESTRAL/DADOS/inf_trimestral_fii_{a}.zip')
        except Exception as e:
            print(f'::warning title=trimestral {a}::{e}'); continue
        imv = linhas(z, 'imovel')
        if not imv:
            continue
        ult = {}
        print('colunas imóvel:', list(imv[0].keys())[:30])
        for r in imv:
            c = cnpj(r); d = campo(r, 'Data_Referencia') or ''
            if c and d > ult.get(c, ''):
                ult[c] = d
        for r in imv:
            c = cnpj(r)
            if c in vac and vac[c][0] and a != hoje.year:
                continue
            if (campo(r, 'Data_Referencia') or '') != ult.get(c):
                continue
            area, pv = num(campo(r, 'Area')) or 0, num(campo(r, 'Percentual_Vacancia', 'Vacancia'))
            if pv is not None and area > 0:
                vac[c][0] += area; vac[c][1] += area * (pv * 100 if pv <= 1 else pv)
        print('trimestral', a, 'ok')
    out = []
    for c, g in geral.items():
        tk = g['tk']; hist = sorted(comp.get(c, []), key=lambda r: r['Data_Referencia'])
        if not hist:
            continue
        u = hist[-1]; y = yahoo(tk); time.sleep(0.15)
        evs = prov.get(tk, []); lim = (hoje - timedelta(days=365)).isoformat()
        r12 = sum(e['valor'] for e in evs if (e.get('com') or '') >= lim)
        vpa = num(campo(u, 'Valor_Patrimonial_Cotas'))
        preco = y['preco'] if y else None
        dym = [num(campo(r, 'Percentual_Dividend_Yield_Mes')) for r in hist[-12:]]
        out.append({
            'tk': tk, 'nome': (campo(g, 'Nome_Fundo') or '').strip().title()[:70], 'segmento': (campo(g, 'Segmento_Atuacao') or '').strip(), 'mandato': (campo(g, 'Mandato') or '').strip(),
            'gestao': (campo(g, 'Tipo_Gestao') or '').strip(), 'ref': u['Data_Referencia'], 'pl': num(campo(u, 'Patrimonio_Liquido')), 'vpa': vpa, 'cotistas': num(campo(u, 'Total_Numero_Cotistas')),
            'taxa_adm_mes': num(campo(u, 'Percentual_Despesas_Taxa_Administracao')), 'dy_mes_cvm': num(campo(u, 'Percentual_Dividend_Yield_Mes')),
            'rent_mes': num(campo(u, 'Percentual_Rentabilidade_Efetiva_Mes')),
            'preco': preco, 'liq': round(y['liq']) if y and y['liq'] else None,
            'pvp': round(preco / vpa, 3) if preco and vpa else None, 'rend12': round(r12, 4) if r12 else None, 'dy12': round(r12 / preco, 4) if r12 and preco else None,
            'vacancia': round(vac[c][1] / vac[c][0], 2) if vac[c][0] else None,
            'dy_hist': [{'ref': r['Data_Referencia'][:7], 'dy': num(campo(r, 'Percentual_Dividend_Yield_Mes'))} for r in hist[-12:]],
        })
    if len(out) < 40:
        print(f'::error::poucos FIIs ({len(out)})'); sys.exit(1)
    os.makedirs(os.path.dirname(SAIDA), exist_ok=True)
    with open(SAIDA, 'w', encoding='utf-8') as fh:
        json.dump({'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'CVM (informes mensal e trimestral de FII) · B3 (rendimentos) · Yahoo (preço)',
                   'fiis': sorted(out, key=lambda x: -(x['pl'] or 0))}, fh, ensure_ascii=False, separators=(',', ':'))
    print('gravado', len(out), 'FIIs')


if __name__ == '__main__':
    main()

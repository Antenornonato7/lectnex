"""Rendimentos anunciados pelos FIIs do IFIX (informação pública de eventos corporativos da B3, por fundo).

Grava data/fii-proventos.json, usado pelo Lectnex PRO para SUGERIR o rendimento de cada FII que o usuário tem
(cotas na data com × valor por cota). O arquivo não tem nada do usuário: é a lista pública de rendimentos por fundo.
Fonte: B3, página de fundos listados (composição do IFIX + rendimentos de cada fundo). Só biblioteca padrão do Python.
"""
import base64, json, os, sys, time, urllib.request
from datetime import datetime, timezone, timedelta

BRT = timezone(timedelta(hours=-3))
SAIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'fii-proventos.json')
B3 = 'https://sistemaswebb3-listados.b3.com.br'
UA = {'User-Agent': 'Mozilla/5.0 (lectnex-coletor; site educacional)'}
MAX = 18  # últimos anúncios por fundo


def b64(o):
    return base64.b64encode(json.dumps(o, separators=(',', ':')).encode()).decode()


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.load(r)


def data_iso(s):
    try:
        return datetime.strptime(s.strip(), '%d/%m/%Y').date().isoformat()
    except Exception:
        return None


def main():
    antigo = {}
    try:
        antigo = json.load(open(SAIDA, encoding='utf-8')).get('fundos', {})
    except Exception:
        pass
    cart = get(f"{B3}/indexProxy/indexCall/GetPortfolioDay/{b64({'language': 'pt-br', 'pageNumber': 1, 'pageSize': 200, 'index': 'IFIX', 'segment': '1'})}")
    codigos = sorted({r['cod'].strip() for r in cart.get('results', []) if r.get('cod')})
    if len(codigos) < 50:
        print(f'::error::carteira do IFIX curta ({len(codigos)})'); sys.exit(1)
    fundos, falhas = {}, []
    for cod in codigos:
        try:
            j = get(f"{B3}/fundsProxy/fundsCall/GetListedSupplementFunds/{b64({'typeFund': 7, 'identifierFund': cod[:4], 'language': 'pt-br'})}")
            evs = []
            for d in j.get('cashDividends') or []:
                # só as cotas do fundo (ISIN ...CTF...); recibos de subscrição e outros títulos ficam de fora
                if 'CTF' not in (d.get('isinCode') or d.get('assetIssued') or ''):
                    continue
                com, pag = data_iso(d.get('lastDatePrior') or ''), data_iso(d.get('paymentDate') or '')
                try:
                    val = float((d.get('rate') or '').replace('.', '').replace(',', '.'))
                except ValueError:
                    continue
                if com and val > 0:
                    evs.append({'com': com, 'pag': pag, 'valor': round(val, 8), 'ref': (d.get('relatedTo') or '').strip(), 'tipo': (d.get('label') or '').strip().lower()})
            evs.sort(key=lambda e: e['com'], reverse=True)
            fundos[cod] = evs[:MAX]
        except Exception as e:
            falhas.append(f'{cod}: {e}')
            if cod in antigo:
                fundos[cod] = antigo[cod]
        time.sleep(0.25)
    for f in falhas:
        print(f'::warning title=FII::{f}')
    if len(fundos) < 0.8 * len(codigos):
        print('::error::muitas falhas; mantendo o arquivo anterior'); sys.exit(1)
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'B3 · fundos listados (rendimentos anunciados) · fundos do IFIX',
           'fundos': dict(sorted(fundos.items()))}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f'{len(fundos)} FIIs, {sum(len(v) for v in fundos.values())} anúncios, {len(falhas)} falhas')


if __name__ == '__main__':
    main()

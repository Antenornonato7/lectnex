"""Dividendos e JCP anunciados pelas ações do IBrA, Índice Brasil Amplo (informação pública de eventos corporativos da B3).

Grava data/acoes-proventos.json, usado pelo Lectnex PRO para calcular e lançar os proventos de cada ação que o usuário tem
(ações na data com × valor por ação). O arquivo não tem nada do usuário: é a lista pública de proventos por empresa.
Fonte: B3, página de empresas listadas (a mesma família de consultas do robô dos FIIs, coletor/fii_proventos.py).
Só biblioteca padrão do Python.

Como a B3 publica (conferido em 24/12/2026):
- o valor por ação é BRUTO; no JCP o imposto na fonte (17,5% desde 01/01/2026, LC 224/2025) é descontado no PRO;
- o evento entra na lista depois que a data com passa, sempre antes do pagamento;
- pagamento "31/12/9999" quer dizer que a empresa ainda não marcou o dia: aqui vira null;
- algumas empresas (ex.: KLBN) vêm com a lista vazia: ficam em "sem_lista" para o PRO avisar que é preciso lançar à mão.
"""
import json, os, re, sys, time
from datetime import datetime, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fii_proventos import B3, BRT, Manutencao, b64, data_iso, get, rodar

SAIDA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'acoes-proventos.json')
DIAS = 400           # guarda os eventos com data com nos últimos ~13 meses e os que ainda vão pagar
CLASSE = {'ACNOR': '3', 'ACNPR': '4', 'ACNPA': '5', 'ACNPB': '6', 'CDAM': '11', 'UNT': '11'}   # pedaço do ISIN → final do código na B3
TIPO = {'DIVIDENDO': 'dividendo', 'JRS CAP PROPRIO': 'jcp'}                                    # o resto entra como "outro" (o PRO não lança sozinho)


def numero(s):
    try:
        return float((s or '').strip().replace('.', '').replace(',', '.'))
    except ValueError:
        return 0.0


def codigo(empresa, isin):
    """('TAEE', 'BRTAEECDAM10') → 'TAEE11'. ISIN de outra empresa ou de recibo/direito → None."""
    m = re.fullmatch(r'BR([A-Z0-9]{4})(ACNOR|ACNPR|ACNPA|ACNPB|CDAM|UNT)[A-Z0-9]*', (isin or '').strip().upper())
    return empresa + CLASSE[m.group(2)] if m and m.group(1) == empresa else None


def eventos(empresa, linhas, hoje):
    """Linhas da B3 → {código: [evento]}. Linhas com mesma data com, pagamento e tipo são a mesma parcela: somam o valor por ação."""
    lim, por = (hoje - timedelta(days=DIAS)).isoformat(), {}
    for d in linhas or []:
        cod = codigo(empresa, d.get('isinCode'))
        com, pag, val = data_iso(d.get('lastDatePrior') or ''), data_iso(d.get('paymentDate') or ''), numero(d.get('rate'))
        if pag and pag >= '9000':
            pag = None
        if not cod or not com or val <= 0 or not (com >= lim or (pag and pag >= hoje.isoformat())):
            continue
        rot = (d.get('label') or '').strip().upper()
        tipo = TIPO.get(rot, 'outro')
        k = (com, pag, tipo, '' if tipo != 'outro' else rot)
        ev = por.setdefault(cod, {}).setdefault(k, {'com': com, 'pag': pag, 'valor': 0.0, 'tipo': tipo})
        ev['valor'] = round(ev['valor'] + val, 11)
        if tipo == 'outro':
            ev['nome'] = rot.lower()
    return {c: sorted(e.values(), key=lambda x: (x['com'], x['pag'] or '9'), reverse=True) for c, e in por.items()}


def main():
    try:
        antigo = json.load(open(SAIDA, encoding='utf-8'))
    except Exception:
        antigo = {}
    cart = get(f"{B3}/indexProxy/indexCall/GetPortfolioDay/{b64({'language': 'pt-br', 'pageNumber': 1, 'pageSize': 300, 'index': 'IBRA', 'segment': '1'})}")
    codigos = sorted({r['cod'].strip() for r in cart.get('results', []) if r.get('cod')})
    if len(codigos) < 100:
        print(f'::error::carteira do IBrA curta ({len(codigos)})'); sys.exit(1)
    hoje, acoes, sem, falhas = datetime.now(BRT).date(), {}, [], []
    empresas = sorted({c[:4] for c in codigos})
    for emp in empresas:
        try:
            j = get(f"{B3}/listedCompaniesProxy/CompanyCall/GetListedSupplementCompany/{b64({'issuingCompany': emp, 'language': 'pt-br'})}")
            j = (j[0] if j else {}) if isinstance(j, list) else (j or {})
            linhas = j.get('cashDividends') or []
            if not linhas:
                sem += [c for c in codigos if c[:4] == emp]
            acoes.update(eventos(emp, linhas, hoje))
        except Manutencao:
            raise
        except Exception as e:
            falhas.append(f'{emp}: {e}')
            acoes.update({c: v for c, v in antigo.get('acoes', {}).items() if c[:4] == emp})
            sem += [c for c in antigo.get('sem_lista', []) if c[:4] == emp]
        time.sleep(0.2)
    for f in falhas:
        print(f'::warning title=Ações::{f}')
    if len(falhas) > 0.2 * len(empresas):
        print('::error::muitas falhas; mantendo o arquivo anterior'); sys.exit(1)
    out = {'atualizado_em': datetime.now(BRT).isoformat(timespec='minutes'), 'fonte': 'B3 · empresas listadas (proventos em dinheiro, valor bruto por ação) · ações do IBrA',
           'sem_lista': sorted(sem), 'acoes': dict(sorted(acoes.items()))}
    json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(f"{len(empresas)} empresas, {len(acoes)} códigos, {sum(len(v) for v in acoes.values())} eventos, {len(sem)} sem lista ({' '.join(sorted(sem))}), {len(falhas)} falhas")


if __name__ == '__main__':
    rodar(main, SAIDA)

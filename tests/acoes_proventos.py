"""Teste do coletor de proventos das ações (sem rede): uso: python3 tests/acoes_proventos.py"""
import os, sys
from datetime import date
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'coletor'))
from acoes_proventos import codigo, eventos

L = lambda isin, pag, rate, label, com: {'isinCode': isin, 'paymentDate': pag, 'rate': rate, 'label': label, 'lastDatePrior': com}
assert codigo('TAEE', 'BRTAEECDAM10') == 'TAEE11' and codigo('ITSA', 'BRITSAACNPR7') == 'ITSA4' and codigo('VIVT', 'BRVIVTACNOR0') == 'VIVT3' and codigo('BPAC', 'BRBPACUNT006') == 'BPAC11'
assert codigo('ITSA', 'BRITSAR14OR8') is None and codigo('ITUB', 'BRXPARACNOR9') is None and codigo('ITUB', None) is None
r = eventos('TAEE', [
    L('BRTAEECDAM10', '27/05/2026', '0,15348614817', 'DIVIDENDO', '29/04/2026'), L('BRTAEECDAM10', '27/05/2026', '0,75537413646', 'DIVIDENDO', '29/04/2026'),
    L('BRTAEECDAM10', '26/11/2026', '0,24076375464', 'DIVIDENDO', '14/08/2026'), L('BRTAEECDAM10', '26/11/2026', '0,35947457988', 'JRS CAP PROPRIO', '14/08/2026'),
    L('BRTAEECDAM10', '31/12/9999', '1.000,5', 'JRS CAP PROPRIO', '16/11/2026'), L('BRTAEECDAM10', '20/05/2026', '0,01649', 'RENDIMENTO', '22/04/2026'),
    L('BRTAEECDAM10', '20/05/2020', '1', 'DIVIDENDO', '22/04/2020'), L('BRTAEECDAM10', '20/05/2026', '0', 'DIVIDENDO', '22/04/2026'), L('BRTAEEACNOR9', '27/05/2026', '0,05116204939', 'DIVIDENDO', '29/04/2026')], date(2026, 12, 24))
t = r['TAEE11']
assert set(r) == {'TAEE11', 'TAEE3'} and len(t) == 5, r
assert next(e for e in t if e['com'] == '2026-04-29')['valor'] == 0.90886028463          # duas linhas da mesma parcela somam
assert next(e for e in t if e['com'] == '2026-11-16') == {'com': '2026-11-16', 'pag': None, 'valor': 1000.5, 'tipo': 'jcp'}   # pagamento 31/12/9999 = sem data
assert sorted(e['tipo'] for e in t if e['com'] == '2026-08-14') == ['dividendo', 'jcp']
assert next(e for e in t if e['tipo'] == 'outro')['nome'] == 'rendimento'
print('PROVENTOS DAS AÇÕES OK')

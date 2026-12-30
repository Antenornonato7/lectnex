"""Índice da busca do topo (data/busca.json): toda ação com página no site e todo termo do glossário.

O navegador baixa este arquivo pequeno só quando a pessoa abre a busca (assets/lectnex-core.js). Roda depois de scripts/acoes_paginas.py
(coletor CVM, mensal) e de scripts/glossario.py. Uso: python3 scripts/busca_indice.py"""
import glob, json, os, sys, unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from acoes_paginas import CLASSE, NOMES

CURTO = {'AXIA': 'Axia (ex-Eletrobras)', 'VIVT': 'Vivo'}   # nome que cabe numa linha do celular
EXTRAS = ['B3SA3']                                          # cotada no site, sem página de fundos


def nome(tk):
    raiz, cl = tk[:4], tk[4:]
    n = CURTO.get(raiz) or NOMES.get(raiz)
    return f'{n} {CLASSE.get(cl, "")}'.strip() if n else tk


def slug(s):
    import re
    return re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).strip('-')


def main():
    tks = sorted({os.path.basename(f)[:-5].upper() for f in glob.glob('acoes/*.html')} - {'INDEX'} | set(EXTRAS))
    termos = [[t['t'], slug(t['t'])] for t in json.load(open('data/glossario.json', encoding='utf-8'))['termos']]
    termos = sorted((t for t in termos if os.path.exists(f'glossario/{t[1]}.html')), key=lambda t: t[1])
    novo = json.dumps({'acoes': [[t, nome(t)] for t in tks], 'glossario': termos}, ensure_ascii=False, separators=(',', ':'))
    arq = 'data/busca.json'
    if not os.path.exists(arq) or open(arq, encoding='utf-8').read() != novo:
        open(arq, 'w', encoding='utf-8').write(novo)
    print(f'::notice::Busca: {len(tks)} ações e {len(termos)} termos no índice.')


if __name__ == '__main__':
    main()

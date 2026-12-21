"""Grava o fechamento oficial do dólar à vista (o da Leitura do Dia) nos pregões arquivados em data/dias.

Regra em coletor/cambio.py: quando uma edição da Leitura trouxe o fechamento do dólar de um pregão, a sessão daquele dia
ganha `dolar.oficial`, um último ponto às 17h com esse valor e o "anterior" que a variação oficial implica. Assim a home,
"O que mexeu" e o PRO mostram o mesmo número da imprensa. Dias sem o dado ficam como estão.
Roda no workflow "Arquivo da Leitura", logo depois de guardar a edição.
Uso: python3 scripts/dolar_oficial.py  (imprime os dias atualizados)
"""
import glob
import json
import os
import sys

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(R, 'coletor'))
import cambio  # noqa: E402


def main():
    mudou = []
    for arq in sorted(glob.glob(os.path.join(R, 'data/dias/????-??-??.json'))):
        dia = os.path.basename(arq)[:10]
        try:
            texto = open(arq, encoding='utf-8').read()
            s = json.loads(texto)
        except Exception:
            continue
        if not s.get('dolar') or not cambio.conferido(cambio.oficial(dia, R), s):
            continue
        cambio.normalizar(s, R)
        novo = json.dumps(s, ensure_ascii=False, separators=(',', ':'))
        if novo != texto:
            open(arq, 'w', encoding='utf-8').write(novo)
            o = s['dolar']['oficial']
            mudou.append(f"{dia}: R$ {o['valor']:.4f} ({o['variacao']:+.2f}%)" if o.get('variacao') is not None else f"{dia}: R$ {o['valor']:.4f}")
    print('\n'.join(mudou) if mudou else 'data/dias sem mudança')


if __name__ == '__main__':
    main()

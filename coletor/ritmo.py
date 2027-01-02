"""Ritmo do dia (PRO, Visão do mercado): quanto o Ibovespa e o dólar costumam ter andado a cada hora, data/ritmo.json.

"Andar" é a distância entre o maior e o menor preço do dia até aquela hora, pelos fechamentos das barras de 5 min, em centésimos de % do
fechamento anterior (assim um pregão de meses atrás se compara com o de hoje). Para cada barra: a mediana (p50) e a metade do meio dos dias
(p25 a p75). 'feito' é a mediana, em %, de quanto do que o dia andou já tinha sido feito àquela hora.
Ibovespa: últimos 60 pregões de data/pregoes.json, 10h às 16h55. Dólar à vista: até 60 pregões de data/dias, 9h às 17h.
Descreve o que já aconteceu; não prevê o dia. Roda no fechamento, depois de coletor/pregoes.py: python3 coletor/ritmo.py
"""
import datetime as dt
import glob
import json
import os

SAIDA, DIAS, MINIMO = 'data/ritmo.json', 60, 20
BRT = dt.timezone(dt.timedelta(hours=-3))


def ler(p, padrao=None):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return padrao


def quantil(v, p):
    v = sorted(v)
    k = (len(v) - 1) * p
    a = int(k)
    return v[a] + (v[min(a + 1, len(v) - 1)] - v[a]) * (k - a)


def andou(valores):
    """Distância entre o maior e o menor até cada barra; None enquanto não houver preço. Barra sem preço repete a anterior."""
    out, hi, lo = [], None, None
    for v in valores:
        if v is not None:
            hi, lo = v if hi is None else max(hi, v), v if lo is None else min(lo, v)
        out.append(None if hi is None else hi - lo)
    return out


def resumo(dias, inicio, barras):
    """dias: [(data, [valor por barra])] em centésimos de %."""
    dias = dias[-DIAS:]
    if len(dias) < MINIMO:
        return None
    F = [andou(v) for _, v in dias]
    col = lambda i: [f[i] for f in F if f[i] is not None]
    q = lambda i, p: round(quantil(col(i), p), 1) if col(i) else None
    feito = lambda i: [f[i] / f[-1] for f in F if f[i] is not None and f[-1]]
    return {'n': len(dias), 'de': dias[0][0], 'ate': dias[-1][0], 'inicio': inicio,
            'p25': [q(i, .25) for i in range(barras)], 'p50': [q(i, .5) for i in range(barras)], 'p75': [q(i, .75) for i in range(barras)],
            'feito': [round(quantil(feito(i), .5) * 100) if feito(i) else None for i in range(barras)]}


def do_dolar(pasta='data/dias'):
    out = []
    for arq in sorted(glob.glob(pasta + '/2*.json')):
        d = ler(arq) or {}
        x = d.get('dolar') or {}
        ant, pts = x.get('anterior'), x.get('pontos') or []
        if not ant or not d.get('data'):
            continue
        m = {int(h[:2]) * 60 + int(h[3:]): (v / ant - 1) * 1e4 for h, v in pts}
        v = [m.get(540 + 5 * i) for i in range(97)]  # 9h00 a 17h00
        if sum(y is None for y in v) <= 12:          # pregão com falha na coleta não serve de comparação
            out.append((d['data'], v))
    return out


def main():
    ib = [(x['d'], x['p']) for x in (ler('data/pregoes.json', {}) or {}).get('dias', [])]
    novo = {'leia': 'coletor/ritmo.py', 'passo': 5, 'ibov': resumo(ib, 600, 84), 'dolar': resumo(do_dolar(), 540, 97)}
    velho = ler(SAIDA, {}) or {}
    for k in ('ibov', 'dolar'):  # sem dias suficientes agora: fica o último resumo bom
        novo[k] = novo[k] or velho.get(k)
    if {k: v for k, v in velho.items() if k != 'atualizado_em'} == novo:
        print('Ritmo do dia: nada novo.')
        return
    novo['atualizado_em'] = dt.datetime.now(BRT).isoformat(timespec='minutes')
    json.dump(novo, open(SAIDA + '.tmp', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    os.replace(SAIDA + '.tmp', SAIDA)
    print('Ritmo do dia:', ', '.join(f"{k} {novo[k]['n']} pregões até {novo[k]['ate']}" for k in ('ibov', 'dolar') if novo[k]))


if __name__ == '__main__':
    main()

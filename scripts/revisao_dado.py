"""Revisão do Pregão → data/revisao-<tipo>.json (páginas revisao-payroll.html e revisao-cpi.html).

As últimas divulgações do dado com o pregão guardado de 5 em 5 min: o caminho do dólar e do Ibovespa de 30 min antes a 2 h depois,
contado do último preço antes do dado, a variação em 5 e em 30 min, o dólar do dia inteiro e as manchetes que citam o dado.
A conta é a de coletor/reacao.py (preco_antes e var). Fontes: data/reacoes.json (saiu, esperado), data/dias/ e, até 03/11/2026, data/sim/.
Roda no workflow "Reação aos dados". O dado do dia entra depois do fechamento, quando o pregão é guardado em data/dias.
Uso: python3 scripts/revisao_dado.py
"""
import datetime as dt
import json
import os
import re
import sys
import unicodedata

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
sys.path.insert(0, os.path.join(RAIZ, 'coletor'))
import reacao as R  # noqa: E402

ANTES, DEPOIS, MAXIMO = 30, 120, 8
# título (sem acento, minúsculo) que fala do dado; o segundo tira o emprego do Brasil
ASSUNTO = {'payroll': (r'payroll|\bemprego|desemprego|mercado de trabalho|\bvagas\b', r'\bcaged\b|\bpnad\b|\bibge\b'),
           'cpi-eua': (r'\bcpi\b|inflacao.*\b(eua|estados unidos|americana)\b|\b(eua|estados unidos)\b.*inflacao', r'\bipca|\bibge\b|\bigp')}


def limpo(s):
    return unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()


def pregao(dia):
    for pasta in ('dias', 'sim'):
        arq = os.path.join(RAIZ, 'data', pasta, f'{dia}.json')
        if os.path.exists(arq):
            return json.load(open(arq, encoding='utf-8'))
    return None


def barras(dia, serie):
    """[(começo da barra, preço no fim dela)], com o fechamento anterior na frente: é ele o preço "de antes" quando o dado sai com o
    mercado fechado. O ponto das 17h com fechamento oficial do dólar não é barra."""
    hora = lambda h: int(dt.datetime.fromisoformat(f'{dia}T{h}:00').replace(tzinfo=R.BRT).timestamp())
    bs = [(hora(h), v) for h, v in serie.get('pontos') or [] if not (serie.get('oficial') and h >= '17:00')]
    return ([(hora('00:00') - 7 * 3600, serie['anterior'])] if serie.get('anterior') else []) + bs


def caminho(bs, t0):
    """[[minutos depois do dado, variação %]] de ANTES a DEPOIS. O preço vale no fim da barra."""
    ref = R.preco_antes(bs, t0)
    if not ref:
        return []
    return [[(t + R.BARRA - t0) // 60, round((c / ref[1] - 1) * 100, 3) + 0.0] for t, c in bs
            if -ANTES * 60 <= t + R.BARRA - t0 <= DEPOIS * 60]


def manchetes(m, tipo):
    sim, nao = ASSUNTO[tipo]
    vistos, saida = set(), []
    for x in sorted(m.get('marcadores') or [], key=lambda x: x['hora']):
        t = limpo(x['titulo'])
        chave = re.sub(r'[^a-z0-9]+', ' ', t).strip()
        if chave in vistos or not re.search(sim, t) or re.search(nao, t):
            continue
        vistos.add(chave)
        saida.append({k: x.get(k) for k in ('hora', 'titulo', 'fonte', 'url')})
    return saida


def curto(s):
    """O número como cabe na tabela: '−0,1% no mês (núcleo: +0,2%); 12 meses: 3,7%' vira '−0,1% (núcleo +0,2%)'."""
    return re.sub(r'\s+no mês', '', (s or '').split(';')[0]).replace('núcleo: ', 'núcleo ').strip() or None


def vez(r):
    m, t0 = pregao(r['data']), R.hora_ev(r)
    if not m or not t0 or not (m.get('dolar') or {}).get('pontos') or not (m.get('ibov') or {}).get('pontos'):
        return None
    dolar, ibov = barras(r['data'], m['dolar']), barras(r['data'], m['ibov'])
    d30, i30 = R.var(dolar, t0)[0], R.var(ibov, t0)
    of = m['dolar'].get('oficial') or {}
    dia = [[dt.datetime.fromtimestamp(t + R.BARRA, R.BRT).strftime('%H:%M'), v] for t, v in dolar[1 if m['dolar'].get('anterior') else 0:]]
    dia = [p for p in dia if p[0] <= '17:00']  # o dólar à vista fecha às 17h
    if of.get('valor') and dia and dia[-1][0] == '17:00':
        dia[-1][1] = of['valor']
    return {'data': r['data'], 'hora': r['hora'], 'saiu': curto(r.get('resultado')), 'esperado': curto(r.get('consenso')), 'surpresa': r.get('surpresa'),
            'dolar5': R.var(dolar, t0, 5)[0], 'dolar30': d30, 'ibov30': i30[0], 'ibov_abertura': bool(i30[1]),
            'dolar': caminho(dolar, t0), 'ibov': caminho(ibov, t0),
            'dia': {'anterior': m['dolar'].get('anterior'), 'pontos': dia}, 'tem_manchetes': bool(m.get('marcadores')), 'manchetes': manchetes(m, tipo=r['tipo'])}


def montar(tipo):
    regs = json.load(open(os.path.join(RAIZ, 'data/reacoes.json'), encoding='utf-8'))['registros']
    # "1h" é a medida antiga, sem os preços de 5 min
    rs = sorted((r for r in regs if r.get('tipo') == tipo and r.get('janela') != '1h'), key=lambda r: r['data'], reverse=True)
    return {'tipo': tipo, 'vezes': [v for v in map(vez, rs) if v][:MAXIMO]}


def main():
    for tipo in ASSUNTO:
        d = montar(tipo)
        if not d['vezes']:
            print(f'::warning::Revisão ({tipo}): nenhum pregão guardado; o arquivo fica como está.')
            continue
        with open(os.path.join(RAIZ, f'data/revisao-{tipo}.json'), 'w', encoding='utf-8') as f:
            json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
        print(f'::notice::Revisão ({tipo}): {len(d["vezes"])} divulgações, a mais nova de {d["vezes"][0]["data"]}')


if __name__ == '__main__':
    main()

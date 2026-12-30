"""Refaz as reações de 30 min já gravadas, com a conta certa do preço "de antes" (coletor/reacao.py). Roda à mão, uma vez.

Até 30/12/2026 o preço "de antes" vinha da barra de 5 min que COMEÇA na hora do dado e já inclui os primeiros 5 min da
reação. Este script refaz:
  - data/reacoes.json: registros de 5 min (os de janela "1h", antes de set/2026, usam outra conta e já estavam certos);
  - data/dias/*.json: ibov30 e dolar30 de cada manchete.
A cópia do que estava no ar fica em data/arquivo/reacoes-conta-antiga.json. Rodar de novo não muda a cópia.

Preços: Yahoo (barras de 5 min, 60 dias) e o que o próprio site guardou de cada pregão (data/dias e data/sim). Para cada
número, só vale a fonte em que a conta ANTIGA devolve o valor que estava no ar (diferença de até 0,02): assim a única coisa
que muda é a conta, não a cotação. Sem fonte que confira, o número fica como estava e sai na lista "sem_fonte".
"""
import datetime as dt
import glob
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import reacao as R  # noqa: E402

COPIA = 'data/arquivo/reacoes-conta-antiga.json'
CASA = {'win': 'ibov', 'wdo': 'dolar'}
TOLERA = 0.021


def ler(p, padrao=None):
    try:
        return json.load(open(p, encoding='utf-8'))
    except Exception:
        return padrao


def epoch(dia, hm):
    d = dt.date.fromisoformat(dia)
    return int(dt.datetime(d.year, d.month, d.day, int(hm[:2]), int(hm[3:5]), tzinfo=R.BRT).timestamp())


def var_antiga(bs, t0, minutos=30):
    """A conta que estava no ar, só para achar a fonte de preço que confere."""
    antes = [c for t, c in bs if t <= t0]
    depois = [c for t, c in bs if t >= t0 + minutos * 60]
    return (depois[0] / antes[-1] - 1) * 100 if antes and depois else None


def manchete_antiga(bs, t0):
    antes = [c for t, c in bs if t <= t0]
    depois = [c for t, c in bs if t0 + 25 * 60 <= t <= t0 + 35 * 60]
    return (depois[0] / antes[-1] - 1) * 100 if antes and depois else None


def series():
    """[(nome da fonte, {'win': barras, 'wdo': barras})], na ordem de preferência."""
    site = {'win': {}, 'wdo': {}}
    for arq in sorted(glob.glob('data/sim/????-??-??.json')) + sorted(glob.glob('data/dias/????-??-??.json')):
        m = ler(arq, {})
        for k, casa in CASA.items():
            s = m.get(casa) or {}
            for hm, v in s.get('pontos') or []:
                if not (s.get('oficial') and hm >= '17:00'):  # o ponto das 17h com fechamento oficial não é barra de 5 min
                    site[k][epoch(m['data'], hm)] = v
    fontes = [('site', {k: sorted(v.items()) for k, v in site.items()})]
    try:
        fontes.insert(0, ('yahoo', {k: R.barras(s) for k, s in R.ATIVOS.items()}))
    except Exception as e:
        R.note('warning', f'Yahoo indisponível ({type(e).__name__}): só com os preços guardados no site')
    return fontes


def main():
    copia = ler(COPIA) or {'o_que_e': 'Reações de 30 min como estavam no ar até a correção da conta de 30/12/2026 (coletor/refazer_reacoes.py).',
                           'reacoes': {}, 'manchetes': {}}
    fontes, sem, mudancas = series(), [], []

    base = json.load(open(R.SAIDA, encoding='utf-8'))
    for r in base['registros']:
        t0 = R.hora_ev(r)
        if r.get('janela') == '1h' or not t0:
            continue
        velho = copia['reacoes'].setdefault(r['id'], {k: r[k] for k in ('win', 'win_abertura', 'wdo', 'wdo_abertura') if k in r})
        for k in CASA:
            if velho.get(k) is None:
                continue
            for nome, bs in fontes:
                a = var_antiga(bs[k], t0)
                v, fechado = R.var(bs[k], t0)
                if a is None or v is None or abs(a - velho[k]) > TOLERA:
                    continue
                r[k] = v
                if fechado:
                    r[k + '_abertura'] = True
                else:
                    r.pop(k + '_abertura', None)
                mudancas.append({'id': r['id'], 'ativo': k, 'antes': velho[k], 'depois': v, 'abertura': fechado, 'abertura_antes': bool(velho.get(k + '_abertura')), 'fonte': nome})
                break
            else:
                sem.append({'id': r['id'], 'ativo': k, 'valor': velho[k], 'tentou': {n: [var_antiga(b[k], t0), R.var(b[k], t0)] for n, b in fontes}})
    base['metodo'] = base['metodo'].replace('Variação do último preço antes da divulgação até 30 min depois', R.METODO_ANTES)
    json.dump(base, open(R.SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

    manch = []
    for arq in sorted(glob.glob('data/dias/????-??-??.json')):
        m = ler(arq, {})
        mks = m.get('marcadores') or []
        velhos = copia['manchetes'].setdefault(m['data'], [[x['hora'], x.get('ibov30'), x.get('dolar30')] for x in mks])
        ini, fim = epoch(m['data'], '09:00'), epoch(m['data'], '18:30')  # mesmo recorte do dia de coletor/noticias.py
        doDia = [(n, {k: [(t, c) for t, c in b[k] if ini <= t <= fim] for k in CASA}) for n, b in reversed(fontes)]
        for x, v in zip(mks, velhos):
            assert x['hora'] == v[0], (arq, x['hora'], v[0])
            t0 = epoch(m['data'], x['hora'])
            for k, campo, era in (('win', 'ibov30', v[1]), ('wdo', 'dolar30', v[2])):
                if era is None:
                    continue
                for nome, b in doDia:
                    a = manchete_antiga(b[k], t0)
                    if a is None or abs(a - era) > TOLERA:
                        continue
                    x[campo] = R.var_30(b[k], t0)
                    manch.append({'dia': m['data'], 'hora': x['hora'], 'campo': campo, 'antes': era, 'depois': x[campo], 'fonte': nome})
                    break
                else:
                    sem.append({'id': f'{m["data"]} {x["hora"]}', 'ativo': campo, 'valor': era})
        json.dump(m, open(arq, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

    os.makedirs(os.path.dirname(COPIA), exist_ok=True)
    json.dump(copia, open(COPIA, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    if os.environ.get('RELATORIO'):
        json.dump({'reacoes': mudancas, 'manchetes': manch, 'sem_fonte': sem}, open(os.environ['RELATORIO'], 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    R.note('notice', f'Reações refeitas: {len(mudancas)} de dados e {len(manch)} de manchetes; {len(sem)} sem fonte que confira (ficaram como estavam)')
    for x in sem:
        print(x)


if __name__ == '__main__':
    main()

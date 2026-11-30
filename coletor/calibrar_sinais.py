"""Calibração dos pesos do sinal quantitativo da manhã (coletor/sinais.py) com ~2 anos de dados do Yahoo Finance.

Para cada pregão D do Ibovespa:
  - variável da manhã de cada ativo = último preço até 10h30 UTC (7h30 de Brasília, mesma hora do sinal real) ÷ fechamento do
    último pregão americano anterior a D − 1 (barras de 1 hora com pré-mercado; fechamento por barras diárias);
  - alvo WIN = variação do dia do Ibovespa (fechamento D ÷ fechamento anterior); alvo WDO = variação do dólar (BRL=X, fechamento diário).
Estimativa: regressão linear com leve encolhimento (ridge) nos primeiros 70% dos dias; teste nos últimos 30% (fora da amostra).
Avaliação pela regra do placar: alta acerta se subiu, baixa se caiu, neutro se ficou dentro da faixa (±0,7% WIN, ±0,4% WDO).
Compara: pesos atuais × pesos medidos × só o S&P futuro. Grava data/calibracao-sinais.json.
"""
import datetime as dt
import json
import os
import urllib.request

import numpy as np

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36'}
ATIVOS = {'sp': 'ES%3DF', 'ewz': 'EWZ', 'dxy': 'DX-Y.NYB', 'brent': 'BZ%3DF', 'vix': '%5EVIX'}
ALVOS = {'win': '%5EBVSP', 'wdo': 'BRL%3DX'}
ATUAIS = {'win': {'sp': 0.5, 'ewz': 0.3, 'dxy': -0.4, 'brent': 0.1, 'vix': 0.0, 'lim': 0.15},
          'wdo': {'sp': -0.3, 'ewz': -0.3, 'dxy': 0.6, 'brent': 0.0, 'vix': 0.02, 'lim': 0.12}}
FAIXA = {'win': 0.7, 'wdo': 0.4}
CORTE_UTC = 10.5  # 7h30 de Brasília


def chart(sym, intervalo, periodo, pre=False):
    for host in ('query2', 'query1'):
        try:
            url = f'https://{host}.finance.yahoo.com/v8/finance/chart/{sym}?interval={intervalo}&range={periodo}' + ('&includePrePost=true' if pre else '')
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                j = json.load(r)['chart']['result'][0]
            return [(t, c) for t, c in zip(j['timestamp'], j['indicators']['quote'][0]['close']) if c is not None]
        except Exception as e:
            erro = e
    raise RuntimeError(f'{sym}: {erro}')


def diario(sym):
    """{data UTC: fechamento} das barras diárias."""
    return {dt.datetime.utcfromtimestamp(t).date(): c for t, c in chart(sym, '1d', '2y')}


def manha(sym, dias):
    """Para cada dia D: último preço até 10h30 UTC ÷ último preço até 21h UTC do dia anterior com pregão americano − 1.
    Só barras de 1 hora (evita usar o fechamento do próprio dia, que vazaria o resultado)."""
    h = chart(sym, '60m', '730d', pre=True)
    ts = np.array([t for t, _ in h], dtype=float)
    cs = np.array([c for _, c in h])
    fim = ts + 3600
    # dias com sessão americana: há barra terminando entre 15h e 21h UTC
    sess = sorted({dt.datetime.utcfromtimestamp(t).date() for t, f in zip(ts, fim) if 15 <= dt.datetime.utcfromtimestamp(f).hour <= 21})
    out = {}
    for D in dias:
        corte = dt.datetime(D.year, D.month, D.day, 10, 30, tzinfo=dt.timezone.utc).timestamp()
        ant = [x for x in sess if x < D]
        if not ant:
            continue
        P = ant[-1]
        ref_t = dt.datetime(P.year, P.month, P.day, 21, 0, tzinfo=dt.timezone.utc).timestamp()
        a = np.where(fim <= ref_t)[0]
        b = np.where(fim <= corte)[0]
        if not len(a) or not len(b) or b[-1] < a[-1] or corte - fim[b[-1]] > 3 * 86400:
            continue
        out[D] = (cs[b[-1]] / cs[a[-1]] - 1) * 100
    return out


def placar(score, var, lim, faixa):
    lei = np.where(score >= lim, 1, np.where(score <= -lim, -1, 0))
    ok = np.where(lei == 1, var > 0, np.where(lei == -1, var < 0, np.abs(var) <= faixa))
    return float(ok.mean()), int(ok.sum()), len(ok), float((lei == 0).mean())


def main():
    ib = diario(ALVOS['win'])
    dias = sorted(ib)[1:]
    feats = {k: manha(sym, dias) for k, sym in ATIVOS.items()}
    alvos = {}
    for k, sym in ALVOS.items():
        d = diario(sym)
        ds = sorted(d)
        alvos[k] = {ds[i]: (d[ds[i]] / d[ds[i - 1]] - 1) * 100 for i in range(1, len(ds))}
    nomes = list(ATIVOS)
    res = {'gerado_em': dt.datetime.now(dt.timezone.utc).isoformat(timespec='minutes'), 'metodo': __doc__.strip(), 'alvos': {}}
    for alvo in ('win', 'wdo'):
        D = [x for x in dias if x in alvos[alvo] and all(x in feats[k] for k in ('sp', 'dxy'))]
        X = np.array([[feats[k].get(x, 0.0) for k in nomes] for x in D])
        y = np.array([alvos[alvo][x] for x in D])
        # descarta dias anômalos de dado (variação absurda por buraco na série)
        ok = (np.abs(y) < 15) & np.all(np.abs(X) < 15, axis=1)
        X, y, D = X[ok], y[ok], [d for d, o in zip(D, ok) if o]
        n = len(y)
        corte = int(n * 0.7)
        Xt, yt, Xv, yv = X[:corte], y[:corte], X[corte:], y[corte:]
        mu, sd = Xt.mean(0), Xt.std(0) + 1e-9
        Z = (Xt - mu) / sd
        lam = 0.1 * len(yt)
        beta = np.linalg.solve(Z.T @ Z + lam * np.eye(Z.shape[1]), Z.T @ (yt - yt.mean()))
        w = beta / sd  # pesos em % por % (sem intercepto: o sinal é só o efeito do exterior)
        # limiar escolhido no treino (grade pequena) para a regra do placar
        s_t = Xt @ w
        grade = [0.0, 0.05, 0.1, 0.15, 0.2, 0.3]
        lim = max(grade, key=lambda L: placar(s_t, yt, L, FAIXA[alvo])[0])
        # normaliza para a escala do sinal atual (soma dos |pesos| igual à dos atuais), mantendo o limiar proporcional
        esc = sum(abs(ATUAIS[alvo][k]) for k in nomes) / (np.abs(w).sum() or 1)
        w_n, lim_n = w * esc, lim * esc
        at = np.array([ATUAIS[alvo][k] for k in nomes])
        r = {'pregoes': n, 'treino': [str(D[0]), str(D[corte - 1])], 'teste': [str(D[corte]), str(D[-1])],
             'pesos_medidos': {k: round(float(v), 3) for k, v in zip(nomes, w_n)}, 'limiar_medido': round(float(lim_n), 3),
             'pesos_atuais': {k: ATUAIS[alvo][k] for k in nomes}, 'limiar_atual': ATUAIS[alvo]['lim'],
             'correlacao_teste': {}, 'acerto_teste': {}, 'acerto_treino': {}}
        for nome, s_tr, s_te, L in (('atuais', Xt @ at, Xv @ at, ATUAIS[alvo]['lim']), ('medidos', Xt @ w_n, Xv @ w_n, lim_n),
                                    ('so_sp', Xt[:, 0] * (1 if alvo == 'win' else -1), Xv[:, 0] * (1 if alvo == 'win' else -1), 0.1),
                                    ('atuais_sem_neutro', Xt @ at, Xv @ at, 1e-9), ('medidos_limiar_atual', Xt @ w_n, Xv @ w_n, ATUAIS[alvo]['lim'])):
            a, k_, t_, neu = placar(s_te, yv, L, FAIXA[alvo])
            r['acerto_teste'][nome] = {'acerto': round(a * 100, 1), 'acertos': k_, 'dias': t_, 'neutro_pct': round(neu * 100, 1)}
            r['acerto_treino'][nome] = round(placar(s_tr, yt, L, FAIXA[alvo])[0] * 100, 1)
            r['correlacao_teste'][nome] = round(float(np.corrcoef(s_te, yv)[0, 1]), 3)
        r['sobe_teste_pct'] = round(float((yv > 0).mean() * 100), 1)
        res['alvos'][alvo] = r
        print(f'::notice::{alvo.upper()} n={n} · teste {r["teste"]} · acerto atuais {r["acerto_teste"]["atuais"]["acerto"]}% · '
              f'medidos {r["acerto_teste"]["medidos"]["acerto"]}% · só S&P {r["acerto_teste"]["so_sp"]["acerto"]}% · atuais sem neutro {r["acerto_teste"]["atuais_sem_neutro"]["acerto"]}% · medidos c/ limiar atual {r["acerto_teste"]["medidos_limiar_atual"]["acerto"]}% · neutro atuais {r["acerto_teste"]["atuais"]["neutro_pct"]}% · '
              f'corr {r["correlacao_teste"]} · pesos {r["pesos_medidos"]} lim {r["limiar_medido"]}')
    json.dump(res, open('data/calibracao-sinais.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write('```json\n' + json.dumps(res['alvos'], ensure_ascii=False, indent=1) + '\n```\n')


if __name__ == '__main__':
    main()

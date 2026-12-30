# Provisório: prova de que os dados das ideias existem (mesma fonte do PRO, Yahoo Finance) e medidas para os desenhos. Só números calculados, sem a série inteira.
import json, os, time, urllib.request, statistics as st
from concurrent.futures import ThreadPoolExecutor
R = json.load(open('data/fundamentos/resumo.json'))['empresas']; IB = json.load(open('data/amplitude.json'))['carteira']
T = list(dict.fromkeys(IB + [e['tk'] for e in R if (e.get('liq') or 0) >= 1e6]))
PM = ['ES=F','NQ=F','YM=F','^VIX','EWZ','BRL=X','^N225','^HSI','000001.SS','^STOXX50E','^GDAXI','^FTSE','BZ=F','CL=F','GC=F','HG=F','TIO=F','DX-Y.NYB','^TNX','BTC-USD','^BVSP']
PV = json.load(open('data/acoes-proventos.json'))['acoes']; CO = {x['ticker']: x for x in json.load(open('data/cotacoes.json'))['mapa']}; DIA = '2026-12-29'
def ler(s):
    for h in ('query2', 'query1', 'query2'):
        try:
            q = urllib.request.Request(f'https://{h}.finance.yahoo.com/v8/finance/chart/{urllib.request.quote(s)}?interval=1d&range=1y', headers={'User-Agent': 'Mozilla/5.0'})
            return json.load(urllib.request.urlopen(q, timeout=15))['chart']['result'][0]
        except Exception as e: err = e; time.sleep(1)
    return None
def medir(t):
    d = ler(t if t in PM else t + '.SA')
    if not d or 'timestamp' not in d: return t, None
    q = d['indicators']['quote'][0]; m = d['meta']; L = [(a, o, h, l, c, v) for a, o, h, l, c, v in zip(d['timestamp'], q['open'], q['high'], q['low'], q['close'], q['volume']) if c]
    # de madrugada a barra do último pregão vem vazia: vale a cotação do próprio Yahoo, com o dia dela
    dd = lambda a: time.strftime('%Y-%m-%d', time.gmtime(a - 10800)); rt = m.get('regularMarketTime')
    if rt and m.get('regularMarketPrice') and L and dd(rt) > dd(L[-1][0]): x = m['regularMarketPrice']; L.append((rt, m.get('regularMarketOpen') or L[-1][4], m.get('regularMarketDayHigh') or max(x, L[-1][4]), m.get('regularMarketDayLow') or min(x, L[-1][4]), x, m.get('regularMarketVolume') or 0))
    dia = lambda a: time.strftime('%Y-%m-%d', time.gmtime(a - 10800)); k = CO.get(t)
    if k and dia(L[-1][0]) == DIA: a = L[-1]; L[-1] = (a[0], a[1], max(a[2], k['preco']), min(a[3], k['preco']), k['preco'], k['vol'] or a[5])
    c = [x[4] for x in L]; v = [x[5] or 0 for x in L]; p = c[-1]
    if len(c) < 30: return t, None
    # variação sem o degrau do dividendo: no dia seguinte à data-com, o fechamento anterior desconta o provento
    aj = c[:]
    for q3 in PV.get(t, []):
        i = max((j for j, x in enumerate(L) if dia(x[0]) <= q3['com']), default=-1)
        if 0 <= i < len(L) - 1 and dia(L[0][0]) <= q3['com'] and q3['valor'] < c[i]: f = 1 - q3['valor'] * (.825 if q3['tipo'] == 'jcp' else 1) / c[i]; aj = [y * f if j <= i else y for j, y in enumerate(aj)]
    r = lambda n: round((p / aj[-1 - n] - 1) * 100, 2) if len(c) > n else round((p / aj[0] - 1) * 100, 2)
    g = [max(0, c[i] - c[i-1]) for i in range(1, len(c))]; q2 = [max(0, c[i-1] - c[i]) for i in range(1, len(c))]; ag = sum(g[:14]) / 14; ap = sum(q2[:14]) / 14
    for i in range(14, len(g)): ag = (ag * 13 + g[i]) / 14; ap = (ap * 13 + q2[i]) / 14
    mv = st.mean(v[-21:-1]) if len(v) > 21 else 0; hi = max(x[2] or x[4] for x in L); lo = min(x[3] or x[4] for x in L)
    o = dict(p=round(p, 4), dia=time.strftime('%Y-%m-%d', time.gmtime(L[-1][0] - 10800)), d1=r(1), s1=r(5), m1=r(21), m3=r(63), m6=r(126), a1=r(len(c) - 1), max52=round(hi, 2), min52=round(lo, 2), pos52=round((p - lo) / ((hi - lo) or 1) * 100), mm50=round((p / st.mean(c[-50:]) - 1) * 100, 1), mm200=round((p / st.mean(c[-200:]) - 1) * 100, 1) if len(c) >= 200 else None,
        ifr=round(100 - 100 / (1 + ag / ap)) if ap else None, vrel=round(v[-1] / mv, 2) if mv and v[-1] else None, hd=m.get('regularMarketDayHigh'), ld=m.get('regularMarketDayLow'), nome=m.get('longName') or m.get('shortName'), sp=[round(x, 2) for x in c[-64::3]])
    if t in ('PETR4',): o['velas'] = [[time.strftime('%Y-%m-%d', time.gmtime(a - 10800)), round(a1, 2), round(b, 2), round(cc, 2), round(e, 2), vv] for a, a1, b, cc, e, vv in L[-126:]]; o['fech'] = [round(x, 2) for x in c]
    return t, o
with ThreadPoolExecutor(8) as ex: M = dict(ex.map(medir, T + PM))
falta = [t for t in M if not M[t]]
print('pedidos', len(M), 'sem dado', falta); print('Ibovespa com dado', sum(1 for t in IB if M.get(t)), 'de', len(IB)); print('com volume relativo', sum(1 for t in T if M.get(t) and M[t]['vrel']))
print('dias', sorted({M[t]['dia'] for t in IB if M.get(t)})); print('máx/mín do dia nos mercados', [(t, bool(M[t] and M[t]['hd'])) for t in PM])
json.dump(M, open(os.environ['SAIDA'] + '/medidas.json', 'w'), ensure_ascii=False, separators=(',', ':'))

for t in CO:
    if M.get(t) and abs(M[t]['d1'] - CO[t]['var_pct']) > .15: print('difere', t, M[t]['d1'], CO[t]['var_pct'])
print('sobem', sum(1 for t in IB if M[t] and M[t]['d1'] > .05), 'caem', sum(1 for t in IB if M[t] and M[t]['d1'] < -.05))

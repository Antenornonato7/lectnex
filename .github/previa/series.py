# séries de verdade (índices, dólar, Brent, ouro, bitcoin) para as fotos da prévia: a mesma leitura da função cotacoes
import json, sys, urllib.request, datetime as D
H, Q = {}, {}
for s in ['^BVSP', 'EWZ', '^GSPC', '^IXIC', 'DX-Y.NYB', 'BRL=X', '^VIX', '^TNX', 'BZ=F', 'GC=F', 'BTC-USD']:
    u = f'https://query2.finance.yahoo.com/v8/finance/chart/{urllib.request.quote(s)}?interval=1d&range=1y'
    r = json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30))['chart']['result'][0]
    m, off = r['meta'], r['meta'].get('gmtoffset') or 0
    H[s] = {D.datetime.fromtimestamp(t + off, D.timezone.utc).strftime('%Y-%m-%d'): c for t, c in zip(r['timestamp'], r['indicators']['quote'][0]['close']) if c is not None}
    Q[s] = [m['regularMarketPrice'], None, m['regularMarketTime'] * 1000]
    k = sorted(H[s]); print(s, len(k), k[0], k[-1], round(H[s][k[-1]], 2), 'agora', m['regularMarketPrice'], D.datetime.fromtimestamp(m['regularMarketTime'], D.timezone.utc).isoformat())
open(sys.argv[1], 'w').write('window.__DEMO_HIST=' + json.dumps(H) + ';window.__DEMO_Q=' + json.dumps(Q) + ';\n')

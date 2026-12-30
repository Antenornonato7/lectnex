# navegadores: nenhum
python3 - <<'P'
import json,urllib.request
for host in ('query1','query2'):
  for q in ('interval=1d&range=5d','interval=1d&range=1mo','interval=1d&range=1y','interval=1d&range=2y','interval=5m&range=1d','interval=5m&range=5d','interval=1h&range=5d','interval=1d&range=1d','interval=1d&period1=1767052800&period2=1798700000'):
    try:
        r=json.load(urllib.request.urlopen(urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/PETR4.SA?{q}',headers={'User-Agent':'Mozilla/5.0'}),timeout=20))['chart']['result'][0]
        v=r['indicators']['quote'][0]['volume']; t=r['timestamp']; d=[x or 0 for x,k in zip(v,t) if k>=1798549200]; print(host,q,'soma 29/12',sum(d),len(d),'meta',r['meta'].get('regularMarketVolume'),v[-3:])
    except Exception as e: print(host,q,e)
P

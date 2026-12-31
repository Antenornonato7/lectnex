# navegadores: nenhum
python3 - <<'P'
import json,urllib.request,urllib.parse,time
for s in ['ES=F','DX-Y.NYB','BZ=F']:
  for h in ('query1','query2'):
    for q in ['interval=1d&range=1d','interval=1m&range=1d&includePrePost=true','interval=5m&range=2d','interval=5m&range=5d&includePrePost=true','interval=15m&range=5d']:
        try:
            b=json.load(urllib.request.urlopen(urllib.request.Request(f'https://{h}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}?{q}',headers={'User-Agent':'Mozilla/5.0'}),timeout=20))['chart']['result'][0]; n=time.time(); t=b.get('timestamp') or [0]; c=((b.get('indicators') or {}).get('quote') or [{}])[0].get('close') or [None]
            print(time.strftime('%H:%M',time.gmtime(n)),s,h,q,'meta %.1f'%((n-b['meta']['regularMarketTime'])/60),b['meta']['regularMarketPrice'],'barra %.1f'%((n-t[-1])/60),c[-1],flush=True)
        except Exception as e: print(s,h,q,e,flush=True)
P

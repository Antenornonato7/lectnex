# navegadores: nenhum
python3 - <<'P'
import json,urllib.request,urllib.parse,time
for v in range(8):
    for s in ['ES=F','NQ=F','DX-Y.NYB','BZ=F','EWZ','^VIX','^TNX','BRL=X']:
        try:
            u=lambda q:json.load(urllib.request.urlopen(urllib.request.Request(f'https://query2.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}?{q}',headers={'User-Agent':'Mozilla/5.0'}),timeout=20))['chart']['result'][0]
            a=u('interval=1d&range=1d')['meta']; b=u('interval=1m&range=1d'); n=time.time(); t=b.get('timestamp') or [0]
            print(v,time.strftime('%H:%M:%S',time.gmtime(n)),s,'preco',a['regularMarketPrice'],'atraso1d %.1f'%((n-a['regularMarketTime'])/60),'atraso1m_meta %.1f'%((n-b['meta']['regularMarketTime'])/60),'ultima_barra %.1f'%((n-t[-1])/60),'delay',a.get('exchangeDataDelayedBy'),flush=True)
        except Exception as e: print(v,s,e,flush=True)
    time.sleep(45)
P

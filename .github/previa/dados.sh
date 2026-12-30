# navegadores: nenhum
python3 - "$SAIDA" <<'P'
import json,sys,urllib.request,urllib.parse,datetime as dt
def y(s,qs):
    for h in ('query2','query1'):
        try:
            r=urllib.request.Request(f'https://{h}.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}?{qs}',headers={'User-Agent':'Mozilla/5.0'})
            return json.load(urllib.request.urlopen(r,timeout=20))['chart']['result'][0]
        except Exception as e: print(s,h,e)
Q={};H={}
A=json.load(open('data/amplitude.json')); M=json.load(open('data/medidas.json'))['acoes']
for s in ['ES=F','NQ=F','^VIX','DX-Y.NYB','^TNX','EWZ','BZ=F','GC=F','TIO=F','BRL=X','^BVSP']+[k+'.SA' for k,v in M.items() if v.get('pt')]:
    r=y(s,'interval=1d&range=1d'); m=(r or {}).get('meta') or {}
    if m.get('regularMarketPrice'): Q[s]={'preco':m['regularMarketPrice'],'moeda':m.get('currency'),'nome':m.get('shortName'),'quando':m['regularMarketTime']*1000,'var':(m['regularMarketPrice']/m['chartPreviousClose']-1)*100 if m.get('chartPreviousClose') else None}
for s in ['^BVSP','EWZ','^GSPC','^IXIC','DX-Y.NYB','BRL=X','^VIX','^TNX','BZ=F','GC=F','BTC-USD']:
    r=y(s,'interval=1d&range=6mo'); off=r['meta'].get('gmtoffset',0)
    H[s]={(dt.datetime.fromtimestamp(t+off,dt.timezone.utc)).strftime('%Y-%m-%d'):round(c,4) for t,c in zip(r['timestamp'],r['indicators']['quote'][0]['close']) if c}
json.dump({'lido':dt.datetime.now(dt.timezone.utc).isoformat(),'cotacoes':Q,'historico':H},open(sys.argv[1]+'/fora.json','w'))
for k in list(Q)[:11]: print(k,Q[k])
P

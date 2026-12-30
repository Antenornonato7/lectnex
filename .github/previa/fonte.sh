# navegadores: nenhum
python3 - <<'P'
import json,urllib.request,urllib.parse,datetime as dt
UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Accept':'application/json'}
B=dt.timezone(dt.timedelta(hours=-3))
def g(s,q):
    with urllib.request.urlopen(urllib.request.Request(f'https://query2.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}?{q}',headers=UA),timeout=20) as r: return json.load(r)['chart']['result'][0]
for s in ('^IXIC','^NYA','000001.SS','^N225','^N100','^BVSP','PETR4.SA','BOVA11.SA'):
    for q in ('interval=5m&range=1d','interval=5m&range=5d','interval=1d&range=1y')+(('interval=5m&range=1d&includePrePost=true','interval=1m&range=1d&includePrePost=true') if s in('^BVSP','PETR4.SA','BOVA11.SA') else ()):
        try:
            r=g(s,q);c=r['indicators']['quote'][0].get('close') or [];t=r.get('timestamp') or [];P=[(a,b) for a,b in zip(t,c) if b]
            f=lambda x:dt.datetime.fromtimestamp(x,B).strftime('%d/%m %H:%M')
            m=r['meta'];print(s,q,len(t),len(P),[(f(a),round(b,2)) for a,b in P[:1]+P[-3:]],'ant',m.get('chartPreviousClose'),m.get('previousClose'),'tz',m.get('exchangeTimezoneName'),'reg',m.get('regularMarketPrice'),f(m['regularMarketTime']),{k:(f(v['start']),f(v['end'])) for k,v in (m.get('currentTradingPeriod') or {}).items()} if '1d' in q[-22:] else '',m.get('longName'))
        except Exception as e: print(s,q,'ERRO',e)
P

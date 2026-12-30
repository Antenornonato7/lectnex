"""Prévia (apagar antes do merge): preços de 5 min do Yahoo antes e depois das 9h nos dias de IPCA e IPCA-15 recentes."""
import datetime as dt, json, os, urllib.request
BRT = dt.timezone(dt.timedelta(hours=-3))
UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36', 'Accept': 'application/json'}
saida = {}
for dia in ('2026-11-12', '2026-11-26', '2026-12-11', '2026-12-23', '2026-12-04', '2026-12-10'):
    d = dt.date.fromisoformat(dia); a = int(dt.datetime(d.year, d.month, d.day, tzinfo=BRT).timestamp())
    for nome, sym, ini in (('dolar', 'BRL%3DX', a), ('ibov', '%5EBVSP', a - 4 * 86400)):
        err = None
        for host in ('query2', 'query1'):
            try:
                req = urllib.request.Request(f'https://{host}.finance.yahoo.com/v8/finance/chart/{sym}?interval=5m&period1={ini}&period2={a + 86400}', headers=UA)
                with urllib.request.urlopen(req, timeout=30) as r:
                    res = json.loads(r.read())['chart']['result'][0]
                pts = [(dt.datetime.fromtimestamp(t, BRT), c) for t, c in zip(res['timestamp'], res['indicators']['quote'][0]['close']) if c]
                if nome == 'dolar':
                    pts = [p for p in pts if p[0].time() <= dt.time(10, 30)]
                else:  # fim do pregão anterior e começo deste
                    pts = [p for p in pts if (p[0].date() < d and p[0].time() >= dt.time(16, 30)) or (p[0].date() == d and p[0].time() <= dt.time(10, 40))][-30:]
                saida.setdefault(dia, {})[nome] = {'pontos': [[t.strftime('%Y-%m-%d %H:%M'), round(c, 4)] for t, c in pts], 'meta': {k: res['meta'].get(k) for k in ('chartPreviousClose', 'previousClose', 'regularMarketPrice')}}
                err = None; break
            except Exception as e:
                err = f'{e.__class__.__name__}: {e}'
        if err:
            saida.setdefault(dia, {})[nome] = {'erro': err}; print(f'::warning::{dia} {nome}: {err}')
        else:
            print(dia, nome, len(saida[dia][nome]['pontos']), 'pontos')
json.dump(saida, open(os.path.join(os.environ['SAIDA'], 'yahoo.json'), 'w'), ensure_ascii=False, indent=0)

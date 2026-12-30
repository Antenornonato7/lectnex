# velas de verdade para as fotos da prévia (mesma fonte da função cotacoes)
import json, sys; sys.path.insert(0, 'coletor'); import medidas as M
out = {}
for t in ('PETR4', 'VALE3', 'ITUB4', 'MGLU3', 'B3SA3'):
    b = M.get(f'https://query2.finance.yahoo.com/v8/finance/chart/{t}.SA?interval=1d&range=2y')
    M_get = M.get; M.get = lambda *a, **k: b; out[t + '.SA'] = [[x[0]] + [round(y, 2) for y in x[1:5]] + [x[5]] for x in M.barras(t)]; M.get = M_get
c = {x['ticker']: x.get('vol') for x in json.load(open('data/cotacoes.json'))['mapa']}
for k, l in out.items():
    if l and not l[-1][5]: l[-1][5] = c.get(k[:-3]) or 0
print({k: (len(v), v[-1]) for k, v in out.items()}); open(sys.argv[1], 'w').write('window.__DEMO_VELAS=' + json.dumps(out) + ';')

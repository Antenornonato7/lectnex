# navegadores: nenhum
python3 coletor/ipca.py
python3 coletor/ipca.py --historico || true
cat > "$RUNNER_TEMP/f.py" <<'P'
import json, os, sys, time, urllib.request
UA = {'User-Agent': 'Mozilla/5.0 (compatible; LectnexBot/1.0; +https://lectnex.com.br/)'}
def g(u):
    t = time.time(); r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40); b = r.read()
    print(f'{time.time()-t:.2f}s', {k: v for k, v in r.headers.items() if k.lower() in ('date', 'expires', 'cache-control', 'cf-cache-status', 'age')}); return b
A = 'https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63,2265,2266/p/last%20'
b = g(A + '13'); open(os.environ['SAIDA'] + '/ipca-sidra.json', 'wb').write(b); time.sleep(12); g(A + '13')
S = 'https://servicodados.ibge.gov.br/api/v3/agregados/1737/periodos/-13/variaveis/63?localidades=N1[all]'
g(S); time.sleep(12); g(S)
sys.path.insert(0, 'coletor'); import ipca
t = ipca.tabela(json.loads(g(A + '380'))); ms = sorted(t)[12:]; nao = [m for m in ms if not ipca.conferir(t, m)]
print('longo:', len(ms), ms[0], 'não fecham', nao[:20])
P
python3 "$RUNNER_TEMP/f.py"

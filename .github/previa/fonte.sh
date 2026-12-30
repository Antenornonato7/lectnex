# navegadores: nenhum
cat > "$RUNNER_TEMP/fonte.py" <<'P'
import datetime as dt, json, time, urllib.request, urllib.error
UA={'User-Agent':'Mozilla/5.0 (compatible; LectnexBot/1.0; +https://lectnex.com.br/)'}
def g(u, corpo=700):
    t=time.time()
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40); b=r.read(); h=dict(r.headers); c=r.status
    except urllib.error.HTTPError as e: b=e.read(); h=dict(e.headers); c=e.code
    except Exception as e: print('##',u,'FALHOU',repr(e)); return None
    print('##',u,c,len(b),f'{time.time()-t:.1f}s',{k:v for k,v in h.items() if k.lower() in('date','last-modified','cache-control','etag','age','expires','x-cache','via','server','content-type','content-encoding','x-ratelimit-limit','retry-after')}); print(b[:corpo].decode('utf-8','replace')); return b
B='https://servicodados.ibge.gov.br/api/v3/'
g('https://servicodados.ibge.gov.br/robots.txt'); g('https://apisidra.ibge.gov.br/robots.txt'); g('https://www.ibge.gov.br/robots.txt',2500)
g(B+'agregados/1737/periodos/-3/variaveis/63%7C2265%7C2266?localidades=N1[all]',3000)
g(B+'agregados/1737/periodos/202612/variaveis/63%7C2265%7C2266?localidades=N1[all]')
b=g(B+'agregados/1737/periodos',200); b and print(b[-900:].decode())
b=g(B+'agregados/7060/periodos',200); b and print(b[-900:].decode())
g('https://apisidra.ibge.gov.br/values/t/1737/n1/all/v/63,2265,2266/p/last%202',1500)
g(B+'calendario/9256?qtd=3',1500)
g(B+'noticias/?busca=ipca&qtd=6',4000)
g(B+'noticias/?busca=ipca&qtd=60&tipo=release',200)
b=g(B+'noticias/?busca=IPCA&qtd=100',10)
if b:
    for x in json.loads(b)['items']: print(x['data_publicacao'],x.get('tipo'),x['titulo'])
P
python3 -I "$RUNNER_TEMP/fonte.py"

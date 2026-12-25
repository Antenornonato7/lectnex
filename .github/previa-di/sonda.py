import json, datetime as dt, urllib.request, polars as pl, pyield as yd
from concurrent.futures import ThreadPoolExecutor
def sgs(c):
    try:
        r=urllib.request.urlopen(urllib.request.Request(f'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{c}/dados/ultimos/1?formato=json',headers={'User-Agent':'Mozilla/5.0'}),timeout=15).read()
        return c, json.loads(r)
    except Exception as e: return c, type(e).__name__+' '+str(e)[:50]
with ThreadPoolExecutor(4) as ex:
    for x in ex.map(sgs, range(7800,7832)): print('SGS',*x)
for m in ('2026-11-01','2026-12-01'):
    df=yd.tpf.secundario.mensal(m, extragrupo=True).filter(pl.col('titulo').is_in(['LTN','NTN-F']))
    for r in df.iter_rows(named=True):
        print('CSV',r['data_liquidacao'],r['titulo'],r['data_vencimento'],r['operacoes'],r['quantidade'],r['pu_medio'],r['taxa_media'],r['taxa_minima'],r['taxa_maxima'],r['codigo_selic'],sep=';')

import datetime as dt, traceback, polars as pl, pyield as yd
from pyield.b3 import boletim
pl.Config.set_tbl_rows(60); pl.Config.set_tbl_cols(12); pl.Config.set_tbl_width_chars(170)
def t(n,f):
    try: print('==',n); print(f())
    except Exception as e: print('ERRO',n,type(e).__name__,str(e)[:300])
print(yd.__version__ if hasattr(yd,'__version__') else '', dt.datetime.now(dt.timezone.utc))
# B3: só o tamanho da resposta (nenhum valor é impresso nem gravado)
t('b3 boletim 23/12 (bytes)', lambda: len(boletim.baixar_zip('2026-12-23')))
def bc(ex):
    df=yd.tpf.secundario.mensal('2026-12-01', extragrupo=ex)
    print(sorted(set(df['data_liquidacao'].to_list()))[-6:], df.shape)
    u=df['data_liquidacao'].max()
    return df.filter((pl.col('data_liquidacao')>=u-dt.timedelta(days=2)) & pl.col('titulo').is_in(['LTN','NTN-F'])).select('data_liquidacao','titulo','data_vencimento','operacoes','quantidade','pu_medio','taxa_minima','taxa_media','taxa_maxima','operacoes_corretagem')
t('bcb mensal', lambda: bc(False)); t('bcb extragrupo', lambda: bc(True))
t('benchmarks', lambda: yd.tpf.benchmarks() if hasattr(yd.tpf,'benchmarks') else dir(yd.tpf))

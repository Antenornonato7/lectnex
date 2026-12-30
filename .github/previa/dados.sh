# navegadores: nenhum
python3 coletor/mundo.py; python3 coletor/mundo.py --ano
cp data/mundo.json data/mundo-ano.json "$SAIDA"/; ls -la data/mundo*.json
python3 - <<'P'
# as seis bolsas como estavam às 13h de 29/12, com cotações de verdade, para as fotos com pregão aberto
import sys,json,os,datetime as dt; sys.path.insert(0,'coletor'); import mundo as M
from zoneinfo import ZoneInfo
AG=int(dt.datetime(2026,12,29,13,0,tzinfo=M.BRT).timestamp()); out={}
ano=json.load(open('data/mundo-ano.json'))['bolsas']
for b,(sym,tz,a,f) in M.BOLSAS.items():
    r=M.baixar(sym,'interval=5m&range=5d'); z=ZoneInfo(tz); q=r['indicators']['quote'][0]['close']
    P=[(t,c) for t,c in zip(r['timestamp'],q) if c and t<=AG-300]; d=dt.datetime.fromtimestamp(P[-1][0],z).date(); f=M.b3_fecha(d) if b=='ibov' else f
    A=int(dt.datetime(d.year,d.month,d.day,*a,tzinfo=z).timestamp()); F=int(dt.datetime(d.year,d.month,d.day,*f,tzinfo=z).timestamp()); P=[p for p in P if p[0]>=A]
    ant=[v for k,v in ano[b]['dias'] if k<d.isoformat()][-1]
    out[b]={'dia':d.isoformat(),'abre':A,'fecha':F,'anterior':ant,'preco':round(P[-1][1],2),'pontos':[[round((t-A)/60),round(c,2)] for t,c in P]}
    print(b,d,len(P),ant,P[-1],round((P[-1][1]/ant-1)*100,2),len(ano[b]['dias']),ano[b]['dias'][-3:],len(ano[b]['horas']))
json.dump({'atualizado_em':'2026-12-29T13:00:00-03:00','bolsas':out},open(os.environ['SAIDA']+'/mundo-29-13h.json','w'),separators=(',',':'))
import urllib.request
for u in ('https://servicodados.ibge.gov.br/api/v3/calendario/?qtd=100&de=01-01-2027&ate=12-31-2027','https://servicodados.ibge.gov.br/api/v3/calendario/9256?qtd=100'):
    try:
        with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=30) as r: j=json.loads(r.read())
        print(u,j.get('count')); [print('  ',x.get('data_divulgacao'),x.get('titulo')) for x in j.get('items',[]) if 'pre' in x.get('titulo','').lower() or 'IPCA' in x.get('titulo','')]
    except Exception as e: print(u,'ERRO',e)
P

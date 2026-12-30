# navegadores: nenhum
python3 - <<'P'
import sys,json; sys.path.insert(0,'coletor')
import bolsa_dia as B
r=B.baixar('PETR4'); print(r['timestamp'][-3:],r['indicators']['quote'][0]['close'][-3:],r['indicators']['quote'][0]['volume'][-3:]); m=r['meta']; print({k:v for k,v in m.items() if not isinstance(v,(dict,list))}); print(B.barras(r)[-2:])
P
python3 coletor/amplitude.py
python3 coletor/bolsa_dia.py | cut -c1-200
cp data/bolsa-ibov.json data/bolsa-todas.json data/amplitude.json "$SAIDA/"

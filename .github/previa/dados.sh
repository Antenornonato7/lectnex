# navegadores: nenhum
time python3 coletor/amplitude.py
time python3 coletor/bolsa_dia.py
cp data/bolsa-ibov.json data/bolsa-todas.json data/amplitude.json "$SAIDA/"
python3 - <<'P'
import sys,json; sys.path.insert(0,'coletor')
import bolsa_dia as B
from datetime import date,timedelta
b3=json.load(open('data/acoes-proventos.json'))['acoes']; A=json.load(open('data/bolsa-todas.json'))['acoes']; d=(date.today()-timedelta(days=365)).isoformat()
for t in list(b3)[:40]+['MDNE3','JHSF3','CURY3','PGMN3','ALOS3','PETR4','TGMA3']:
    if t not in A: continue
    y=B.proventos(B.baixar(t),d); print(t,'B3',A[t]['div'],'Yahoo',y,'preço',A[t]['p'], '<<<' if abs(y-A[t]['div'])>.02*A[t]['p'] else '')
P

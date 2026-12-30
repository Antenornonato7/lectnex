# navegadores: nenhum
python3 coletor/juros_eua.py
cp data/juros-eua.json "$SAIDA/" || true
# segunda fonte sozinha, para saber se serve de reserva
python3 - <<'P'
import sys; sys.path.insert(0,'coletor')
import juros_eua as j
j.URLS=j.URLS[1:]; a=j.baixar(2026); print('reserva', len(a), a.get(max(a)) if a else None)
P
for s in %5ETNX %5EFVX %5ETYX; do curl -s -m 20 -A "Mozilla/5.0" "https://query2.finance.yahoo.com/v8/finance/chart/$s?interval=1d&range=5d" | head -c 400; echo; done

# navegadores: nenhum
time python3 coletor/amplitude.py
time python3 coletor/bolsa_dia.py
cp data/bolsa-ibov.json data/bolsa-todas.json data/amplitude.json "$SAIDA/"

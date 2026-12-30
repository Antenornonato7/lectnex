# navegadores: nenhum
python3 coletor/amplitude.py
python3 coletor/bolsa_dia.py | cut -c1-200
cp data/bolsa-ibov.json data/bolsa-todas.json data/amplitude.json "$SAIDA/"

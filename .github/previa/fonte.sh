# navegadores: nenhum
# uma rodada de verdade do robô (Yahoo), sem publicar nada: confere tempo, número de pedidos e o arquivo que sairia
cp data/cotacoes.json antes.json; /usr/bin/time -f 'tempo: %es' python3 coletor/cotacoes.py 2>&1 | tee "$SAIDA/rodada.txt"
python3 - <<'P' | tee -a "$SAIDA/rodada.txt"
import json,sys; sys.path.insert(0,'coletor'); import ao_vivo,time
d=json.load(open('data/cotacoes.json')); print(d['atualizado_em'],'cotado_em',d['cotado_em'],len(d['itens']),len(d['mapa']),len(d['outras']),'sem hora:',[x['ticker'] for x in d['mapa']+d['outras'] if not x.get('hora')],'falta',ao_vivo.falta(d,time.time()))
P
cp data/cotacoes.json "$SAIDA/cotacoes.json"; git checkout data/ ; rm antes.json

# navegadores: nenhum
set -e
RELATORIO="$SAIDA/relatorio.json" python3 coletor/refazer_reacoes.py | tee "$SAIDA/saida.txt"
mkdir -p "$SAIDA/data/dias" "$SAIDA/data/arquivo"
cp data/reacoes.json "$SAIDA/data/"; cp data/dias/*.json "$SAIDA/data/dias/"; cp data/arquivo/reacoes-conta-antiga.json "$SAIDA/data/arquivo/"
# preços do dólar em volta das 9h nos dias de dado às 9h (para decidir o "antes" quando o câmbio ainda não abriu)
python3 - > "$SAIDA/antes-das-9h.txt" <<'P'
import sys, json, datetime as dt
sys.path.insert(0, 'coletor')
import reacao as R
b = {k: R.barras(s) for k, s in R.ATIVOS.items()}
print({k: (len(v), str(dt.datetime.fromtimestamp(v[0][0], R.BRT)), str(dt.datetime.fromtimestamp(v[-1][0], R.BRT))) for k, v in b.items()})
for r in json.load(open('data/reacoes.json'))['registros']:
    t0 = R.hora_ev(r)
    if r.get('janela') == '1h' or not t0 or r['hora'] not in ('00h', '07h', '08h', '09h', '09h00', '18h20', '18h30'):
        continue
    for k in b:
        antes = [(dt.datetime.fromtimestamp(t, R.BRT).strftime('%d %H:%M'), round(c, 4)) for t, c in b[k] if t <= t0][-6:]
        depois = [(dt.datetime.fromtimestamp(t, R.BRT).strftime('%d %H:%M'), round(c, 4)) for t, c in b[k] if t >= t0 + 1500][:2]
        print(r['id'], k, r.get(k), antes, '||', depois)
P

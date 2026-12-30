# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
cp tests/dados/noticias-2026-12-29.json /tmp/ok.json; python3 - <<E
import json
d=json.load(open("data/dias/indice.json")); d["dias"].append("2026-12-30"); json.dump(d,open("data/dias/indice.json","w"))
c=json.load(open("data/cotacoes.json")); s=json.dumps(c).replace("2026-12-29","2026-12-30"); open("data/cotacoes.json","w").write(s)
open("data/noticias-agora.json","w").write("{}")
E
node tests/noticias.cjs http://localhost:8766

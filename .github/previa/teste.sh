# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
R=0; for t in bolsa busca espaco_vazio; do echo "== $t"; node tests/$t.cjs http://localhost:8766 || R=1; done; exit $R

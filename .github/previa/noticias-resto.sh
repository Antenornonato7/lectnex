# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
f=0
node tests/espaco_vazio.cjs http://localhost:8766 & a=$!
node tests/coerencia_home.cjs http://localhost:8766 & b=$!
wait $a || { echo "falhou espaco_vazio"; f=1; }
wait $b || { echo "falhou coerencia_home"; f=1; }
exit $f

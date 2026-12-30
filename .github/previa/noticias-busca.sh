# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
f=0
node tests/busca.cjs http://localhost:8766 || { echo "falhou busca"; f=1; }
node tests/winwdo.cjs http://localhost:8766 || { echo "falhou winwdo"; f=1; }
exit $f

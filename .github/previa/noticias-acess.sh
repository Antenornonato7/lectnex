# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
f=0
node tests/acessibilidade.cjs http://localhost:8766 || { echo "falhou acessibilidade"; f=1; }
exit $f

# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
f=0
node tests/pulo.cjs http://localhost:8766 || { echo "falhou pulo"; f=1; }
node tests/dolar_provisorio.cjs http://localhost:8766 || { echo "falhou dolar_provisorio"; f=1; }
node tests/renda_fixa.cjs http://localhost:8766 || { echo "falhou renda_fixa"; f=1; }
exit $f

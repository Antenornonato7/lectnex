# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
python3 -m http.server 8767 -d "$ANTES" >/dev/null 2>&1 &
sleep 1; echo "== main (deve falhar)"; node tests/grafico_home.cjs http://localhost:8767 || true
echo "== conserto"; r=0; node tests/grafico_home.cjs http://localhost:8766 || r=1; node tests/dados_frescos.cjs http://localhost:8766 | grep -i "erro\|home" || true
exit $r

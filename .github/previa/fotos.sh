python3 scripts/arquivo.py >/dev/null || true
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
cp .github/previa/fotos.cjs ./fotos.cjs
node fotos.cjs

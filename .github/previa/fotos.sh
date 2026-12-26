# navegadores: chromium
(cd "$ANTES" && python3 -m http.server 8801 >/dev/null 2>&1 &)
python3 -m http.server 8802 >/dev/null 2>&1 &
sleep 1
node .github/previa/fotos.cjs

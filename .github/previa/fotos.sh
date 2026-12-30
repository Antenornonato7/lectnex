# navegadores: chromium webkit
python3 -m http.server 8766 >/dev/null 2>&1 &
python3 -m http.server 8767 -d "$ANTES" >/dev/null 2>&1 &
sleep 1; cp .github/previa/fotos.cjs ./_fotos.cjs; node _fotos.cjs

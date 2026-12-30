# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
S=$!; sleep 1; cp .github/previa/fotos.cjs ./_fotos.cjs; node _fotos.cjs; kill $S

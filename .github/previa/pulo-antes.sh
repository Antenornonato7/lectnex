# navegadores: chromium
cp tests/pulo.cjs "$ANTES/tests/pulo.cjs"; cd "$ANTES"
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
PULO_TUDO=1 node tests/pulo.cjs http://localhost:8766 || true

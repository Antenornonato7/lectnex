# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
S=$!; sleep 1; R=0
PULO_PAGINAS=macro.html,acoes.html node tests/pulo.cjs || R=1
node tests/acessibilidade.cjs || R=1
node tests/espaco_vazio.cjs || R=1
kill $S; exit $R

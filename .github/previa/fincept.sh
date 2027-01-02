set -e
bash tests/pro/build-previa.sh /tmp/previa | tail -1
(cd /tmp/previa && python3 -m http.server 8770 >/dev/null 2>&1 &) ; sleep 1
node .github/previa/fincept/fotos.cjs "$SAIDA" | tee "$SAIDA/medidas.txt"

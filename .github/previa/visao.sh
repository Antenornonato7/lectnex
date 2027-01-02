set -e
bash tests/pro/build-previa.sh /tmp/previa | tail -1
(cd /tmp/previa && python3 -m http.server 8770 >/dev/null 2>&1 &) ; sleep 1
node tests/pro/visao.cjs http://localhost:8770 "$SAIDA" 2>&1 | tee "$SAIDA/testes.txt"; R=${PIPESTATUS[0]}
exit $R

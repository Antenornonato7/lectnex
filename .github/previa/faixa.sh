bash tests/pro/build-previa.sh "$RUNNER_TEMP/depois" >/dev/null
(cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/antespro" >/dev/null)
(cd "$RUNNER_TEMP/depois" && python3 -m http.server 8770 >/dev/null 2>&1 &)
(cd "$RUNNER_TEMP/antespro" && python3 -m http.server 8771 >/dev/null 2>&1 &)
sleep 1
R=0
node tests/pro/faixa.cjs http://localhost:8770 || R=1
node .github/previa/fotos.cjs "$SAIDA" || R=1
exit $R

# Fotos e conferência das telas do PRO em cada tipo de dia de pregão, antes (main) e depois, com dados de demonstração.
D=$PWD; bash tests/pro/build-previa.sh "$RUNNER_TEMP/dep" >/dev/null; (cd "$ANTES" && bash "$D/tests/pro/build-previa.sh" "$RUNNER_TEMP/ant" >/dev/null)
(cd "$RUNNER_TEMP/dep" && python3 -m http.server 8771 >/dev/null 2>&1 &) ; (cd "$RUNNER_TEMP/ant" && python3 -m http.server 8772 >/dev/null 2>&1 &) ; sleep 1
node .github/previa/feriados.cjs

bash tests/pro/build-previa.sh "$RUNNER_TEMP/depois" >/dev/null
(cd "$RUNNER_TEMP/depois" && python3 -m http.server 8770 >/dev/null 2>&1 &)
sleep 1
node tests/pro/faixa.cjs http://localhost:8770

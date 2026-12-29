# navegadores: webkit
bash tests/pro/build-previa.sh "$RUNNER_TEMP/novo" >/dev/null
(cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/velho" >/dev/null)
node .github/previa/dt.cjs iphone "$RUNNER_TEMP/novo" "$RUNNER_TEMP/velho"

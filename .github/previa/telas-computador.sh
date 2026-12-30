# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/novo" >/dev/null
node .github/previa/telas.cjs computador "$RUNNER_TEMP/novo"

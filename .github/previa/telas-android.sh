# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/novo" >/dev/null
node .github/previa/telas.cjs android "$RUNNER_TEMP/novo"

# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/novo" >/dev/null
node .github/previa/dt.cjs android "$RUNNER_TEMP/novo"

# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null
node .github/previa/painel.cjs android "$RUNNER_TEMP/p"

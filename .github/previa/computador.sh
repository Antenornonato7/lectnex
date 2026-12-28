# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null
node .github/previa/painel.cjs computador "$RUNNER_TEMP/p"

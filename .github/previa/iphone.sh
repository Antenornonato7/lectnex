# navegadores: webkit
bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null
node .github/previa/painel.cjs iphone "$RUNNER_TEMP/p"

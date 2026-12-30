# navegadores: chromium webkit
bash tests/pro/build-previa.sh "$RUNNER_TEMP/pro-novo" >/dev/null; (cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/pro-antes" >/dev/null)
i=8766; for d in "$PWD" "$ANTES" "$RUNNER_TEMP/pro-novo" "$RUNNER_TEMP/pro-antes"; do python3 -m http.server $i -d "$d" >/dev/null 2>&1 & i=$((i+1)); done
sleep 1; cp .github/previa/fotos.cjs ./_fotos.cjs; node _fotos.cjs

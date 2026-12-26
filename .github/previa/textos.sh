# navegadores: chromium
bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null
(cd "$RUNNER_TEMP/p" && exec python3 -m http.server 8770 >/dev/null 2>&1) &
sleep 1
node tests/pro/textos.cjs http://localhost:8770

bash tests/pro/build-previa.sh "$RUNNER_TEMP/previa-pro" >/dev/null
(cd "$RUNNER_TEMP/previa-pro" && python3 -m http.server 8770 >/dev/null 2>&1 &)
sleep 1
R=0; node tests/pro/noticias.cjs http://localhost:8770 "$SAIDA" || R=1
node .github/previa/fotos.cjs http://localhost:8770 "$SAIDA" || R=1
exit $R

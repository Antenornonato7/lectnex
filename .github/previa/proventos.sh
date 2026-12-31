# navegadores: chromium webkit
# Conferência avulsa (31/12/2026): tests/pro/proventos.cjs existe mas não está na bateria. Passa hoje? Três vezes seguidas, para ver se é estável.
bash tests/pro/build-previa.sh "$RUNNER_TEMP/previa-pro" >/dev/null
(cd "$RUNNER_TEMP/previa-pro" && python3 -m http.server 8770 >/dev/null 2>&1 &)
sleep 1
R=0
for i in 1 2 3; do
  T0=$(date +%s); S=0; node tests/pro/proventos.cjs http://localhost:8770 || S=$?
  echo "=== proventos, rodada $i: saída $S em $(( $(date +%s) - T0 )) s"; [ $S = 0 ] || R=1
done
exit $R

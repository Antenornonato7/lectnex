# navegadores: chromium webkit
# Repete o teste novo da faixa 10 vezes na máquina do CI (Playwright 1.66.1, com WebKit), com o tempo de cada volta, e roda uma vez o
# teste como está na main para comparar o tempo. Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
R="$SAIDA/repete.txt"; : > "$R"; RUIM=0; F=0
for i in $(seq 1 10); do
    T0=$(date +%s); S=0; O=$(node tests/pro/faixa.cjs http://localhost:8770 2>&1) || S=$?
    echo "depois: volta $i, saída $S, $(( $(date +%s) - T0 )) s" | tee -a "$R"
    if [ "$S" != 0 ]; then F=$((F + 1)); printf '%s\n' "$O" | grep -E '^ERRO' | cut -c1-300 | tee -a "$R"; fi
done
echo "depois: faixa falhou $F de 10" | tee -a "$R"; [ "$F" = 0 ] || RUIM=1
T0=$(date +%s); S=0; (cd "$ANTES" && node tests/pro/faixa.cjs http://localhost:8770 >/dev/null 2>&1) || S=$?
echo "antes (main): saída $S, $(( $(date +%s) - T0 )) s" | tee -a "$R"
pkill -f 'http.server 8770' || true
exit $RUIM

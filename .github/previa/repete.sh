# navegadores: chromium webkit
# Repete o tests/pro/faixa.cjs novo na máquina do CI (Playwright 1.66.1, com WebKit) e mede o tempo de cada volta. Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
R="$SAIDA/repete.txt"; : > "$R"; T0=$(date +%s); F=0; N=0
for i in $(seq 1 10); do
    [ $(( $(date +%s) - T0 )) -gt 780 ] && break
    N=$((N + 1)); S=0; A=$(date +%s.%N); O=$(node tests/pro/faixa.cjs http://localhost:8770 2>&1) || S=$?
    echo "depois: volta $i em $(echo "$(date +%s.%N) - $A" | bc | cut -c1-5) s, saída $S, $(printf '%s\n' "$O" | grep -c '^ok ') conferências certas" | tee -a "$R"
    if [ "$S" != 0 ]; then F=$((F + 1)); printf '%s\n' "$O" | grep -E '^ERRO|::error' | cut -c1-200 | tee -a "$R"; fi
done
echo "depois: faixa falhou $F de $N" | tee -a "$R"
pkill -f 'http.server 8770' || true
[ "$F" = 0 ]

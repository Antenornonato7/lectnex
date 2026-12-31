# navegadores: chromium webkit
# Repete os dois testes novos várias vezes na máquina do CI (Playwright 1.66.1, com WebKit) para ver se ainda falham de vez em quando.
# Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
R="$SAIDA/repete.txt"; : > "$R"; T0=$(date +%s); RUIM=0
for A in pregao_vivo noticias; do
    F=0; N=0
    for i in $(seq 1 10); do
        [ $(( $(date +%s) - T0 )) -gt 780 ] && break
        N=$((N + 1)); S=0; O=$(node "tests/pro/$A.cjs" http://localhost:8770 2>&1) || S=$?
        if [ "$S" != 0 ]; then F=$((F + 1)); echo "$A volta $i falhou:" | tee -a "$R"; printf '%s\n' "$O" | grep -E '^ERRO|::error' | cut -c1-200 | tee -a "$R"; fi
    done
    echo "depois: $A falhou $F de $N" | tee -a "$R"; [ "$F" = 0 ] || RUIM=1
done
pkill -f 'http.server 8770' || true
exit $RUIM

mkdir -p "$SAIDA"; bash tests/pro/build-previa.sh "$RUNNER_TEMP/p" >/dev/null; (cd "$RUNNER_TEMP/p" && python3 -m http.server 8770 >/dev/null 2>&1 &) ; sleep 2
for i in $(seq 12); do for v in antigo novo; do node .github/previa/$v.cjs http://localhost:8770 "" iphone > x.txt 2>&1; echo "$v $i: $(grep -c '^ok' x.txt) ok, $(grep -c '^ERRO' x.txt) erro $(grep -m1 '^ERRO' x.txt | cut -c1-200)"; grep AVISO x.txt; done; done | tee "$SAIDA/resultado.txt"
! grep -q "^novo.* [1-9][0-9]* erro" "$SAIDA/resultado.txt"

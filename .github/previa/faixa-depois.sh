# navegadores: chromium webkit
# Depois da correção, no runner do GitHub: a faixa 6 vezes seguidas (tem de passar em todas), o sinal fraco nos dois motores e as fotos de antes e depois.
bash tests/pro/build-previa.sh "$RUNNER_TEMP/previa-depois" >/dev/null
(cd "$RUNNER_TEMP/previa-depois" && python3 -m http.server 8770 >/dev/null 2>&1 &)
(cd "$ANTES" && bash tests/pro/build-previa.sh "$RUNNER_TEMP/previa-antes" >/dev/null)
(cd "$RUNNER_TEMP/previa-antes" && python3 -m http.server 8771 >/dev/null 2>&1 &)
sleep 1
node .github/previa/faixa-fotos.cjs "$SAIDA"
F=0
for i in 1 2 3 4 5 6; do
  T=$(date +%s); R=0; node tests/pro/faixa.cjs http://localhost:8770 > "$SAIDA/faixa-$i.txt" 2>&1 || R=$?
  echo "faixa, rodada $i: saída $R em $(( $(date +%s) - T )) s"; grep '^ERRO' "$SAIDA/faixa-$i.txt" | cut -c1-300 || true
  [ $R = 0 ] || F=$((F + 1))
done
echo "RESUMO depois: $F falha(s) em 6 rodadas da faixa"
for m in chromium webkit; do R=0; node tests/pro/sinal.cjs $m > "$SAIDA/sinal-$m.txt" 2>&1 || R=$?; echo "sinal fraco ($m): saída $R"; grep -E '^ERRO|computador' "$SAIDA/sinal-$m.txt" | cut -c1-400 || true; [ $R = 0 ] || F=$((F + 1)); done
[ $F = 0 ]

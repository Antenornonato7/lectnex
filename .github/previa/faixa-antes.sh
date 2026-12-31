# navegadores: chromium webkit
# Antes da correção (a main), no runner do GitHub: a faixa 6 vezes seguidas, só para contar quantas falham. Informativo: não fica vermelho por isso.
cd "$ANTES"
bash tests/pro/build-previa.sh "$RUNNER_TEMP/previa-antes" >/dev/null
(cd "$RUNNER_TEMP/previa-antes" && python3 -m http.server 8770 >/dev/null 2>&1 &)
sleep 1
F=0
for i in 1 2 3 4 5 6; do
  T=$(date +%s); R=0; node tests/pro/faixa.cjs http://localhost:8770 > "$SAIDA/faixa-$i.txt" 2>&1 || R=$?
  echo "faixa da main, rodada $i: saída $R em $(( $(date +%s) - T )) s"; grep '^ERRO' "$SAIDA/faixa-$i.txt" | cut -c1-300 || true
  [ $R = 0 ] || F=$((F + 1))
done
echo "RESUMO antes: $F falha(s) em 6 rodadas da faixa"

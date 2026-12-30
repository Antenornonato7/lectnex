# navegadores: chromium webkit
N="$RUNNER_TEMP/novo"; bash tests/pro/build-previa.sh "$N" >/dev/null
npx --yes deno test -A --no-check --node-modules-dir=none tests/supabase/cotacoes_test.ts 2>&1 | tail -15 | tee "$SAIDA/deno.txt"; npx --yes deno run -A --no-check --node-modules-dir=none .github/previa/velas.ts "$N/velas.js" 2>&1 | tail -8 | tee -a "$SAIDA/deno.txt"; cat "$N/velas.js" >> "$N/config.js"
sed -i "s/PRÉVIA · DADOS DE DEMONSTRAÇÃO (nada aqui é real)/PRÉVIA · PREÇOS DE 29\/12, SUA CARTEIRA É EXEMPLO/" "$N/demo-supabase.js"
python3 .github/previa/series.py "$N/series.js"; cat "$N/series.js" >> "$N/config.js"
(cd "$N" && python3 -m http.server 8770 >/dev/null 2>&1 &) ; sleep 2
node tests/pro/acao.cjs http://localhost:8770 "$SAIDA"

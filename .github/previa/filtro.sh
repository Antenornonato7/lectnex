# navegadores: chromium webkit
N="$RUNNER_TEMP/novo"; bash tests/pro/build-previa.sh "$N" >/dev/null
sed -i "s/PRÉVIA · DADOS DE DEMONSTRAÇÃO (nada aqui é real)/PRÉVIA · PREÇOS DE 29\/12, SUA CARTEIRA É EXEMPLO/" "$N/demo-supabase.js"
python3 .github/previa/series.py "$N/series.js"; cat "$N/series.js" >> "$N/config.js"
(cd "$N" && python3 -m http.server 8770 >/dev/null 2>&1 &) ; sleep 2
node tests/pro/filtro.cjs http://localhost:8770 "$SAIDA"
node tests/pro/textos.cjs http://localhost:8770

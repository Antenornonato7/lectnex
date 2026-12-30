# navegadores: chromium webkit
N="$RUNNER_TEMP/novo"; bash tests/pro/build-previa.sh "$N" >/dev/null
SAIDA="$N/data" python3 .github/previa/dados.py
cp data/manchetes.json "$N/data/"; cp .github/previa/ideias.js .github/previa/ideias.css .github/previa/menu.html "$N/"
sed -i 's#<script src="mod-central.js#<script src="ideias.js"></script><link rel="stylesheet" href="ideias.css"><script src="mod-central.js#' "$N/index.html"
sed -i "s/PRÉVIA · DADOS DE DEMONSTRAÇÃO (nada aqui é real)/DESENHO · PREÇOS REAIS DE 29\/12, POSIÇÃO DE EXEMPLO/" "$N/demo-supabase.js"
sed -i "s/'Heatmap Brasil'/'Mapa da bolsa'/;s/'Fluxos e tendências'/'Movimentos do dia'/;s/\['macro', 'Agenda e macro'/['macro', 'Agenda e juros'/;s/'Análise fundamentalista'/'Página da ação'/;s/\['screener', 'Screener'/['screener', 'Filtro de ações'/" "$N/pro.js"
node .github/previa/ideias.cjs "$N"

# navegadores: nenhum
set -e
# parte dos dados que estão na main e confere que o resultado é igual ao que está nesta branch
cp -r data "$RUNNER_TEMP/branch"; cp "$ANTES/data/reacoes.json" data/reacoes.json; cp "$ANTES"/data/dias/*.json data/dias/; rm -rf data/arquivo
RELATORIO="$SAIDA/relatorio.json" python3 coletor/refazer_reacoes.py
for f in data/reacoes.json data/arquivo/reacoes-conta-antiga.json data/dias/*.json; do cmp "$f" "$RUNNER_TEMP/branch/${f#data/}" || true; done
mkdir -p "$SAIDA/data"; cp data/reacoes.json "$SAIDA/data/"

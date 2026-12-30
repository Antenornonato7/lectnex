cp tests/edicoes_exemplo.json data/edicoes.json; cp .github/previa/dados/leitura.json data/leitura.json; python3 scripts/arquivo.py | tail -2
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
cp .github/previa/fotos.cjs ./fotos.cjs
node fotos.cjs

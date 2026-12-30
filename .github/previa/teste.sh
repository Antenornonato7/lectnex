# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
bash tests/pro/build-previa.sh "$PWD/../pro-novo" >/dev/null; (cd "$PWD/../pro-novo" && python3 -m http.server 8770 >/dev/null 2>&1 &)
sleep 1; r=0
node tests/dados_frescos.cjs http://localhost:8766 | tee "$SAIDA/site.txt" || r=1
node tests/pro/pregao_vivo.cjs http://localhost:8770 | tee "$SAIDA/pro.txt" || r=1
exit $r

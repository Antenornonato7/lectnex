# navegadores: chromium webkit
# IR de 5% e Copom no PRO: testes. Só dados de demonstração. Apagar .github/previa/ antes do merge.
node tests/pro/calc.test.cjs; node tests/pro/pregao.test.cjs; node tests/pro/revisao.test.cjs; node tests/pro/rf.test.cjs; node tests/pro/proventos.test.cjs; node tests/pro/copom.test.cjs
python3 tests/csp_guarda.py; python3 tests/segredos_guarda.py
python3 -m http.server 8766 >/dev/null 2>&1 &
D="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$D" >/dev/null
(cd "$D" && exec python3 -m http.server 8770 >/dev/null 2>&1) &
sleep 2
node tests/pro/gravacao.cjs http://localhost:8766
node tests/pro/ui.cjs http://localhost:8766
node tests/pro/textos.cjs http://localhost:8770
node tests/pro/blocos.cjs http://localhost:8770

# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node tests/pro/gravacao.cjs http://localhost:8766
for t in calc pregao revisao rf proventos; do node tests/pro/$t.test.cjs; done
node tests/pro/sinal.cjs chromium
node tests/dolar_provisorio.cjs http://localhost:8766

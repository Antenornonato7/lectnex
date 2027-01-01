# navegadores: nenhum
sudo cp -a data "$RUNNER_TEMP/data-antes"
python3 coletor/cvm_fundamentos.py 2>&1 | tail -60 | tee data/fundamentos/_log-empresas.txt & 
python3 coletor/fii_indicadores.py 2>&1 | tail -60 > "$RUNNER_TEMP/fiis.txt"; wait
cp "$RUNNER_TEMP/fiis.txt" data/fundamentos/_log-fiis.txt; tail -5 "$RUNNER_TEMP/fiis.txt"
mkdir -p "$SAIDA/fundamentos"; cp data/fundamentos/* "$SAIDA/fundamentos/"

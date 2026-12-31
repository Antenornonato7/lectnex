# navegadores: nenhum
# A faxina na máquina do CI: o teste do script e a lista de verdade do que ela apagaria hoje (não apaga nada). Temporário: sai antes do merge.
git --version | tee "$SAIDA/faxina.txt"
python3 tests/faxina_branches.py | tee -a "$SAIDA/faxina.txt"
FAXINA_URL="https://github.com/$GITHUB_REPOSITORY" bash scripts/faxina_branches.sh | tee -a "$SAIDA/faxina.txt"

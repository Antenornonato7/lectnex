# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
python3 tests/edicoes.py
node tests/edicoes.cjs http://localhost:8766
node tests/primeira_tela_horarios.cjs http://localhost:8766

# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node tests/dolar_provisorio.cjs; node tests/renda_fixa.cjs; node tests/primeira_tela_horarios.cjs; node tests/espaco_vazio.cjs || true; ls tests/coerencia_home.cjs && node tests/coerencia_home.cjs || true

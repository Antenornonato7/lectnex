# navegadores: chromium
# finge que hoje é domingo, 03/01/2027: "pregão" vira segunda, 04/01, já sem o aviso
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
echo 'const r = Date.now.bind(Date), d = Date.parse("2027-01-03T12:00:00-03:00") - r(); Date.now = () => r() + d;' > "$RUNNER_TEMP/janeiro.cjs"
PULO_TUDO=1 node -r "$RUNNER_TEMP/janeiro.cjs" tests/pulo.cjs http://localhost:8766

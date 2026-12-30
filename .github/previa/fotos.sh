# navegadores: chromium webkit
# Fotos da prévia da Revisão do payroll: computador, Android (Chromium) e iPhone (motor do Safari).
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node .github/previa/fotos.cjs

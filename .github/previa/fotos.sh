# navegadores: chromium webkit
# Fotos da página do CPI dos EUA (fase 2 da Revisão do Pregão): computador, Android (Chromium) e iPhone (motor do Safari).
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node .github/previa/fotos.cjs

# navegadores: chromium webkit
cd "$ANTES"
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node tests/pro/ui.cjs http://localhost:8766

# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1; python3 coletor/proximos_dados.py; git diff --stat
node tests/winwdo.cjs

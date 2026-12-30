# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
node tests/pagina_nova.cjs 

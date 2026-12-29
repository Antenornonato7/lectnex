# navegadores: chromium
python3 -m http.server 8766 >/dev/null 2>&1 &
sleep 1
R=0; for h in 2026-12-29T11:30:00-03:00 2026-12-30T11:30:00-03:00; do echo "== $h"; AXE_HORA=$h AXE_PAGINAS=index.html,futuros.html,acoes.html,macro.html node tests/acessibilidade.cjs http://localhost:8766 || R=1; done; exit $R

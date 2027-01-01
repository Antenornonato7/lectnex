bash tests/pro/build-previa.sh /tmp/pv >/dev/null; (cd /tmp/pv && python3 -m http.server 8799 >/dev/null 2>&1) &
sleep 2
for i in 1 2 3; do node tests/pro/menu.cjs http://localhost:8799 2>&1 | grep -v "^ok" | cut -c1-700; done | tee "$SAIDA/menu.txt"
! grep -q ERRO "$SAIDA/menu.txt"

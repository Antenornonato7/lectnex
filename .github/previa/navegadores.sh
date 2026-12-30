npx playwright install --with-deps firefox >/dev/null 2>&1
for n in chromium webkit firefox; do echo "=== $n: ANTES (site no ar)"; timeout 120 node tests/pagina_nova.cjs $n "$ANTES" || true; done
R=0; for n in chromium webkit firefox; do echo "=== $n: DEPOIS"; timeout 120 node tests/pagina_nova.cjs $n || R=1; done
exit $R

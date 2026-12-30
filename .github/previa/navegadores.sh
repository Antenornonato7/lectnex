# navegadores: webkit
echo "=== ANTES"; timeout 120 node tests/pagina_nova.cjs webkit "$ANTES" || true
echo "=== DEPOIS"; timeout 120 node tests/pagina_nova.cjs webkit

# navegadores: chromium webkit
# o WebKit troca http por https no localhost por causa do CSP: nas cópias das fotos, tira essa regra
grep -rl upgrade-insecure --include=*.html dados manchetes *.html | xargs sed -i 's/ *upgrade-insecure-requests;*//'
(cd "$ANTES" && grep -rl upgrade-insecure --include=*.html dados manchetes *.html | xargs sed -i 's/ *upgrade-insecure-requests;*//')
python3 -m http.server 8766 >/dev/null 2>&1 & A=$!
python3 -m http.server 8767 -d "$ANTES" >/dev/null 2>&1 & B=$!
sleep 1; cp .github/previa/fotos.cjs ./_fotos.cjs; node _fotos.cjs; kill $A $B

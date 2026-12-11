#!/bin/bash
# Monta a PRÉVIA do Lectnex PRO com dados de demonstração (sem login, sem banco) numa pasta à parte.
# Uso: bash tests/pro/build-previa.sh <pasta-destino>
set -e
D="$1"; [ -n "$D" ] || { echo "uso: $0 <pasta>"; exit 1; }
rm -rf "$D"; mkdir -p "$D/data/dias" "$D/data/fundamentos" "$D/icons"
cp pro/*.js pro/*.css pro/offline.html pro/manifest.webmanifest "$D/"; cp pro/icons/* "$D/icons/"
mkdir -p "$D/img"; cp pro/img/* "$D/img/" 2>/dev/null || true
cp tests/pro/demo-supabase.js "$D/demo-supabase.js"
mkdir -p "$D/vendor/pdfjs"; cp pro/vendor/pdfjs/*.mjs "$D/vendor/pdfjs/"
mkdir -p "$D/vendor/tesseract/core" "$D/vendor/tesseract/lang"; cp pro/vendor/tesseract/*.js "$D/vendor/tesseract/"; cp pro/vendor/tesseract/core/* "$D/vendor/tesseract/core/"; cp pro/vendor/tesseract/lang/* "$D/vendor/tesseract/lang/"
rm -f "$D/sw.js" "$D/pwa.js"   # a prévia não instala app nem service worker
printf "window.LX_PRO_CONFIG={supabaseUrl:'https://demo.invalid',supabaseKey:'demo'};\n" > "$D/config.js"
sed -i "s#\.\./data/#data/#g" "$D"/*.js
for f in noticias-agora cotacoes sinais calendario amplitude insiders curva fii-proventos indices-mensais captacao-acoes; do [ -f data/$f.json ] && cp data/$f.json "$D/data/"; done
cp data/dias/indice.json "$D/data/dias/"; ls data/dias/2*.json | tail -2 | xargs -I{} cp {} "$D/data/dias/"
mkdir -p "$D/data/cotas"; cp tests/pro/demo-data/tesouro.json "$D/data/"; cp tests/pro/demo-data/cotas/*.json "$D/data/cotas/"
for f in resumo resultados fiis PETR4 VALE3 ITUB4; do [ -f data/fundamentos/$f.json ] && cp data/fundamentos/$f.json "$D/data/fundamentos/"; done
python3 - "$D" <<'PY'
import sys,re
d=sys.argv[1]; p=d+'/index.html'; s=open('pro/index.html').read()
s=re.sub(r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>','',s)
s=s.replace('<script src="vendor/supabase.js?v=2.45.4"></script>','<script src="demo-supabase.js"></script>')
s=re.sub(r'\s*<script src="pwa\.js[^"]*"></script>','',s)
s=re.sub(r'\s*<link rel="manifest"[^>]*>','',s)
s=s.replace('<title>Lectnex PRO · Private Terminal</title>','<title>Lectnex PRO Prévia</title>')
s=s.replace('</head>','    <style>.demo-faixa{position:fixed;left:50%;transform:translateX(-50%);bottom:12px;z-index:90;background:#D4AF37;color:#15110a;font:700 10px Inter,sans-serif;letter-spacing:.08em;padding:3px 10px;border-radius:6px;opacity:.92;pointer-events:none;white-space:nowrap}@media (max-width:860px){.demo-faixa{bottom:calc(env(safe-area-inset-bottom,0px) + 72px)}}</style>\n</head>')
# a prévia publicada como artifact recebe o esqueleto da página pronto: sem doctype/html/head/body próprios
s=re.sub(r'<!DOCTYPE html>\s*|</?html[^>]*>\s*|</?head>\s*|</?body>\s*','',s)
open(p,'w').write(s)
PY
echo "prévia em $D"; du -sh "$D"

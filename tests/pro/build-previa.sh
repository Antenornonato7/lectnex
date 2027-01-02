#!/bin/bash
# Monta a PRÉVIA do Lectnex PRO com dados de demonstração (sem login, sem banco) numa pasta à parte.
# Uso: bash tests/pro/build-previa.sh <pasta-destino>
set -e
D="$1"; [ -n "$D" ] || { echo "uso: $0 <pasta>"; exit 1; }
rm -rf "$D"; mkdir -p "$D/data/dias" "$D/data/fundamentos" "$D/icons"
cp pro/*.js pro/*.css pro/offline.html pro/manifest.webmanifest "$D/"; cp -r pro/icons/* "$D/icons/"
mkdir -p "$D/img"; cp -r pro/img/* "$D/img/" 2>/dev/null || true
cp tests/pro/demo-supabase.js "$D/demo-supabase.js"; cp tests/pro/demo-fit.js "$D/demo-fit.js"
mkdir -p "$D/fit"; cp pro/fit/fit.js "$D/fit/fit.js"   # a Central lê os nomes dos exercícios daqui
# Lectnex Business: abre na prévia com o login de demonstração (?papel=membro mostra a tela de quem não entra)
mkdir -p "$D/business"; cp -r pro/business/. "$D/business/"
sed -i -e 's#\.\./vendor/supabase\.js?v=[0-9.]*#../demo-supabase.js#' -e '/Content-Security-Policy/d' -e 's#\.\./\.\./assets/fonts#../assets/fonts#' "$D/business/index.html"
sed -i 's#\.\./\.\./assets/fonts#../assets/fonts#g' "$D/business/business.css" "$D/business/cara.css"
sed -i 's#\.\./\.\./\.\./assets/fonts#../../assets/fonts#g' "$D/business/aprovar/aprovar.css"
sed -i -e 's#\.\./\.\./vendor/supabase\.js?v=[0-9.]*#../../demo-supabase.js#' -e '/Content-Security-Policy/d' "$D/business/combinado/index.html"   # a página que o cliente abre pelo link
sed -i -e 's#\.\./\.\./vendor/supabase\.js?v=[0-9.]*#../../demo-supabase.js#' -e '/Content-Security-Policy/d' "$D/business/marcar/index.html"   # a página do link de marcação
sed -i -e 's#\.\./\.\./vendor/supabase\.js?v=[0-9.]*#../../demo-supabase.js#' -e '/Content-Security-Policy/d' "$D/business/aprovar/index.html"   # a página do link de aprovação
# ok/, marcar/, combinado/ e orcamento/<profissão>/: os endereços curtos, com o cartão do WhatsApp (na prévia o Business fica na raiz, sem o pro/)
cp -r ok marcar combinado orcamento "$D/"; mkdir -p "$D/assets/og"; cp -r assets/og/business "$D/assets/og/"
sed -i -e 's#\.\./\.\./pro/business/#../../business/#' -e 's#\.\./\.\./vendor/supabase\.js?v=[0-9.]*#../../demo-supabase.js#' -e '/http-equiv="Content-Security-Policy"/d' "$D"/{ok,marcar,combinado,orcamento}/*/index.html
echo '.demo-faixa{display:none}' >> "$D/business/business.css"   # a faixa de demonstração do PRO não tem estilo aqui (o Business marca os exemplos na própria tela)
mkdir -p "$D/vendor/pdfjs"; cp pro/vendor/pdfjs/*.mjs "$D/vendor/pdfjs/"
mkdir -p "$D/vendor/tesseract/core" "$D/vendor/tesseract/lang"; cp pro/vendor/tesseract/*.js "$D/vendor/tesseract/"; cp pro/vendor/tesseract/core/* "$D/vendor/tesseract/core/"; cp pro/vendor/tesseract/lang/* "$D/vendor/tesseract/lang/"
mkdir -p "$D/assets/fonts"; cp assets/fonts/*.woff2 "$D/assets/fonts/"
rm -f "$D/sw.js" "$D/pwa.js"   # a prévia não instala app nem service worker
printf "window.LX_PRO_CONFIG={supabaseUrl:'https://demo.invalid',supabaseKey:'demo'};\n" > "$D/config.js"
sed -i "s#\.\./data/#data/#g" "$D"/*.js
for f in reacoes copom copom-calendario bcb ptax focus noticias-agora cotacoes sinais calendario amplitude insiders curva fii-proventos acoes-proventos indices-mensais captacao-acoes medidas manchetes-acoes ritmo; do [ -f data/$f.json ] && cp data/$f.json "$D/data/"; done
mkdir -p "$D/data/semana" && cp data/semana/*.json "$D/data/semana/"   # agenda por semana
cp data/dias/indice.json "$D/data/dias/"; ls data/dias/2*.json | tail -2 | xargs -I{} cp {} "$D/data/dias/"
mkdir -p "$D/data/cotas"; cp tests/pro/demo-data/tesouro.json "$D/data/"; cp tests/pro/demo-data/cotas/*.json "$D/data/cotas/"
for f in resumo resultados fiis PETR4 VALE3 ITUB4 MGLU3; do [ -f data/fundamentos/$f.json ] && cp data/fundamentos/$f.json "$D/data/fundamentos/"; done
python3 - "$D" <<'PY'
import sys,re
d=sys.argv[1]; p=d+'/index.html'; s=open('pro/index.html').read()
s=re.sub(r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>','',s)
s=s.replace('<script src="vendor/supabase.js?v=2.45.4"></script>','<script src="demo-supabase.js"></script><script src="demo-fit.js"></script>')
s=re.sub(r'\s*<script src="pwa\.js[^"]*"></script>','',s)
s=re.sub(r'\s*<link rel="manifest"[^>]*>','',s)
s=s.replace('<title>Lectnex PRO · Private Terminal</title>','<title>Lectnex PRO Prévia</title>')
s=s.replace('</head>','    <style>.statusbar .sb-esp{display:flex;justify-content:center;min-width:0}.demo-cel{display:none}.demo-faixa{background:#FDE68A;color:#713F12;font:600 11px/16px Inter,sans-serif;letter-spacing:.06em;padding:2px 10px;border-radius:6px;white-space:nowrap;pointer-events:none}@media (max-width:860px){.demo-cel{display:block;position:fixed;left:0;right:0;bottom:calc(64px + env(safe-area-inset-bottom,0px));z-index:30;border-radius:0;text-align:center;padding:8px;min-height:32px;white-space:normal}html.com-demo .main{padding-bottom:calc(120px + env(safe-area-inset-bottom,0px)) !important}html.com-demo .ia-fab{bottom:calc(100px + env(safe-area-inset-bottom,0px)) !important}html.com-demo body:has(.d-fab) .ia-fab{bottom:calc(164px + env(safe-area-inset-bottom,0px)) !important}html.com-demo .d-fab{bottom:calc(100px + env(safe-area-inset-bottom,0px)) !important}}</style>\n</head>')
# a prévia publicada como artifact recebe o esqueleto da página pronto: sem doctype/html/head/body próprios
s=re.sub(r'<!DOCTYPE html>\s*|</?html[^>]*>\s*|</?head>\s*|</?body>\s*','',s)
open(p,'w').write(s)
PY
echo "prévia em $D"; du -sh "$D"

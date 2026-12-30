URL=$(sed -n "s/.*supabaseUrl: '\([^']*\)'.*/\1/p" pro/config.js); K=$(sed -n "s/.*supabase\(Anon\|Publishable\)\?Key: '\([^']*\)'.*/\2/p" pro/config.js)
[ -n "$K" ] || K=$(grep -oE "eyJ[A-Za-z0-9_.-]+|sb_publishable_[A-Za-z0-9_-]+" pro/config.js | head -1)
F="$URL/functions/v1/cotacoes"
echo "entrada (OPTIONS):"; curl -sS -i -X OPTIONS -H "Origin: https://lectnex.com.br" "$F" | grep -iE "^HTTP|allow-origin|^ok" 
echo "sem chave:"; curl -sS -o /dev/null -w "%{http_code}\n" -X POST "$F" -d '{}'
for b in '{"simbolos":["PETR4.SA"]}' '{"simbolos":["PETR4.SA"],"velas":true}'; do echo "só com a chave pública da página, sem login: $b"; curl -sS -w " %{http_code}\n" -X POST "$F" -H "apikey: $K" -H "Authorization: Bearer $K" -H 'Content-Type: application/json' -d "$b"; done

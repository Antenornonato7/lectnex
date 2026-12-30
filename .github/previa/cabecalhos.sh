set -e
for u in "" macro.html acoes.html sw.js "assets/lectnex-core.js?v=20261230a" data/cotacoes.json; do
  echo "== /$u"; curl -s -o /tmp/c -D - "https://lectnex.com.br/$u" | grep -iE "^(HTTP|cache-control|etag|last-modified|expires|age|x-cache|vary|content-encoding)" 
done
E=$(curl -sI https://lectnex.com.br/macro.html | tr -d '\r' | sed -n 's/^etag: //Ip')
echo "== revalidação de macro.html com $E"
for i in 1 2 3 4 5; do curl -s -o /dev/null -H "If-None-Match: $E" -w "%{http_code} %{size_download} bytes %{time_starttransfer}s (conexão %{time_appconnect}s)\n" https://lectnex.com.br/macro.html; done

set -o pipefail
for i in $(seq 60); do curl -sf https://lectnex.com.br/pro/business/sw.js | grep -q 20270101e && [ "$(curl -so /dev/null -w '%{http_code}' https://lectnex.com.br/ok/tecnico/)" = 200 ] && break; sleep 15; done
mkdir -p "$SAIDA"; node .github/previa/noar.cjs 2>&1 | tee "$SAIDA/resultado.txt"

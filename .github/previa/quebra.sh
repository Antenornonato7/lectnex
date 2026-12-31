# navegadores: chromium webkit
# Prova de que tests/pro/faixa.cjs ainda pega quebra de verdade: passa com a página certa e falha, na conferência esperada, com a página
# quebrada de propósito (numa cópia da prévia; o repositório não muda). Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
cp "$P/pro.js" "$RUNNER_TEMP/pro.bom.js"; cp "$P/mod-mexe.js" "$RUNNER_TEMP/mod-mexe.bom.js"
RUIM=0; R="$SAIDA/quebra.txt"; : > "$R"
desfaz() { cp "$RUNNER_TEMP/pro.bom.js" "$P/pro.js"; cp "$RUNNER_TEMP/mod-mexe.bom.js" "$P/mod-mexe.js"; }
# confere <título> <quantas falhas dessa conferência (+N = pelo menos N)> <texto da conferência que tem de falhar ("" = tem de passar)>
confere() {
    local T="$1" N="$2" Q="$3" S=0 O; O=$(node tests/pro/faixa.cjs http://localhost:8770 2>&1) || S=$?
    local E; E=$(printf '%s\n' "$O" | grep -E '^ERRO' || true)
    if [ -z "$Q" ]; then
        if [ "$S" = 0 ] && [ -z "$E" ]; then echo "CERTO  $T: faixa passou" | tee -a "$R"; else echo "ERRADO $T: faixa devia passar" | tee -a "$R"; printf '%s\n' "$E" | cut -c1-200 | tee -a "$R"; RUIM=1; fi
    else
        local K BOM=0; K=$(printf '%s\n' "$E" | grep -c -F "$Q" || true)
        case "$N" in +*) [ "$K" -ge "${N#+}" ] && BOM=1;; *) [ "$K" = "$N" ] && BOM=1;; esac
        if [ "$S" != 0 ] && [ "$BOM" = 1 ]; then echo "CERTO  $T: faixa falhou em \"$Q\" ($K vez(es))" | tee -a "$R"; else echo "ERRADO $T: faixa devia falhar $N vez(es) em \"$Q\" (saída $S, $K vez(es))" | tee -a "$R"; RUIM=1; fi
        printf '%s\n' "$E" | cut -c1-150 | sed 's/^/         /' | tee -a "$R"
    fi
}
troca() { python3 - "$@" <<'PY'
import sys
p, a, b = sys.argv[1:4]; s = open(p).read(); assert s.count(a) == 1, (s.count(a), a); open(p, 'w').write(s.replace(a, b))
PY
}
confere 'página certa' 0 ''
troca "$P/pro.js" 'setInterval(baterFora, 6e4)' 'setInterval(baterFora, 6e5)'
confere 'faixa consulta a fonte de 10 em 10 min no pregão (era 2 min)' 3 'meia hora numa tela sem o quadro'; desfaz
troca "$P/pro.js" 'X.lerFora(CTX, X.ritmo() - 5e3)' 'X.lerFora(CTX, 0)'
confere 'faixa consulta a fonte a cada minuto, à noite também' 3 'à noite, meia hora'; desfaz
troca "$P/pro.js" "sin: 'sinais'" "sin: 'sinaiz'"
confere 'a página não lê mais a leitura das 7h30 (sinais.json)' 3 'sem resposta: vale a leitura da manhã'; desfaz
troca "$P/mod-mexe.js" 'return m > 20 && m < 600 ?' 'return m > 200 && m < 600 ?'
confere 'preço parado só avisa depois de 200 min (era 20)' 3 'fonte parada: o último preço fica'; desfaz
troca "$P/pro.js" "{ cache: 'no-store' }, 25000)" "{ cache: 'no-store' }, 1000)"
confere 'a página desiste dos arquivos de data/ em 1 s (era 25 s)' +1 'nenhum pedido cancelado pelo prazo da página'; desfaz
confere 'página certa de novo' 0 ''
pkill -f 'http.server 8770' || true
exit $RUIM

# navegadores: chromium webkit
# Prova de que tests/pro/faixa.cjs ainda pega quebra de verdade: passa com a página certa e falha, na conferência esperada, com a página
# quebrada de propósito (numa cópia da prévia; o repositório não muda). Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
cp "$P/mod-mexe.js" "$RUNNER_TEMP/mod-mexe.bom.js"; cp "$P/pro.js" "$RUNNER_TEMP/pro.bom.js"
RUIM=0; R="$SAIDA/quebra.txt"; : > "$R"
desfaz() { cp "$RUNNER_TEMP/mod-mexe.bom.js" "$P/mod-mexe.js"; cp "$RUNNER_TEMP/pro.bom.js" "$P/pro.js"; }
# confere <título> <teste> <quantas falhas dessa conferência> <texto da conferência que tem de falhar ("" = tem de passar)>
confere() {
    local T="$1" A="$2" N="$3" Q="$4" S=0 O; O=$(node "tests/pro/$A.cjs" http://localhost:8770 2>&1) || S=$?
    local E; E=$(printf '%s\n' "$O" | grep -E '^ERRO' || true)
    if [ -z "$Q" ]; then
        if [ "$S" = 0 ] && [ -z "$E" ]; then echo "CERTO  $T: $A passou" | tee -a "$R"; else echo "ERRADO $T: $A devia passar" | tee -a "$R"; printf '%s\n' "$E" | cut -c1-300 | tee -a "$R"; RUIM=1; fi
    else
        local K; K=$(printf '%s\n' "$E" | grep -c -F "$Q" || true)
        if [ "$S" != 0 ] && [ "$K" = "$N" ]; then echo "CERTO  $T: $A falhou em \"$Q\" ($K vez(es))" | tee -a "$R"; else echo "ERRADO $T: $A devia falhar $N vez(es) em \"$Q\" (saída $S, $K vez(es))" | tee -a "$R"; RUIM=1; fi
        printf '%s\n' "$E" | cut -c1-130 | sed 's/^/         /' | tee -a "$R"
    fi
}
troca() { python3 - "$@" <<'PY'
import sys
p, a, b = sys.argv[1:4]; s = open(p).read(); assert s.count(a) == 1, (s.count(a), a); open(p, 'w').write(s.replace(a, b))
PY
}
confere 'página certa' faixa 0 ''
troca "$P/mod-mexe.js" 'h >= 7 && h < 19 ? 2 : 10' 'h >= 7 && h < 19 ? 10 : 10'
confere 'consulta de 10 em 10 min nas horas de mercado (era 2 min)' faixa 3 'meia hora numa tela sem o quadro'; desfaz
troca "$P/pro.js" 'setInterval(baterFora, 6e4)' 'setInterval(baterFora, 6e6)'
confere 'a faixa para de se atualizar sozinha' faixa 3 'preço novo entra na faixa sem trocar de tela'; desfaz
# o próprio teste: com o relógio em passos de 30 s (como era), a conferência nova acusa as leituras cortadas
sed 's/PASSO = 5e3/PASSO = 3e4/' tests/pro/faixa.cjs > tests/pro/faixa-passo30.cjs; grep -q 'PASSO = 3e4' tests/pro/faixa-passo30.cjs
confere 'relógio do teste em passos de 30 s (era 5 s)' faixa-passo30 3 'o relógio do teste não cortou nenhuma leitura da página'; rm tests/pro/faixa-passo30.cjs
confere 'página certa de novo' faixa 0 ''
pkill -f 'http.server 8770' || true
exit $RUIM

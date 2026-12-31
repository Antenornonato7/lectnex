# navegadores: chromium webkit
# Prova de que tests/pro/noticias.cjs e tests/pro/pregao_vivo.cjs ainda pegam quebra de verdade: passam com a página certa e falham,
# na conferência esperada, com a página quebrada de propósito (numa cópia da prévia; o repositório não muda). Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
cp "$P/mod-noticias.js" "$RUNNER_TEMP/mod-noticias.bom.js"; cp "$P/pro.js" "$RUNNER_TEMP/pro.bom.js"
RUIM=0; R="$SAIDA/quebra.txt"; : > "$R"
desfaz() { cp "$RUNNER_TEMP/mod-noticias.bom.js" "$P/mod-noticias.js"; cp "$RUNNER_TEMP/pro.bom.js" "$P/pro.js"; }
# confere <título> <teste> <quantas falhas dessa conferência> <texto da conferência que tem de falhar ("" = tem de passar)>
confere() {
    local T="$1" A="$2" N="$3" Q="$4" S=0 O; O=$(node "tests/pro/$A.cjs" http://localhost:8770 2>&1) || S=$?
    local E; E=$(printf '%s\n' "$O" | grep -E '^ERRO' || true)
    if [ -z "$Q" ]; then
        if [ "$S" = 0 ] && [ -z "$E" ]; then echo "CERTO  $T: $A passou" | tee -a "$R"; else echo "ERRADO $T: $A devia passar" | tee -a "$R"; printf '%s\n' "$E" | tee -a "$R"; RUIM=1; fi
    else
        local K; K=$(printf '%s\n' "$E" | grep -c -F "$Q" || true)
        if [ "$S" != 0 ] && [ "$K" = "$N" ]; then echo "CERTO  $T: $A falhou em \"$Q\" ($K vez(es))" | tee -a "$R"; else echo "ERRADO $T: $A devia falhar $N vez(es) em \"$Q\" (saída $S, $K vez(es))" | tee -a "$R"; RUIM=1; fi
        printf '%s\n' "$E" | cut -c1-160 | sed 's/^/         /' | tee -a "$R"
    fi
}
troca() { python3 - "$@" <<'PY'
import sys
p, a, b = sys.argv[1:4]; s = open(p).read(); assert s.count(a) == 1, (s.count(a), a); open(p, 'w').write(s.replace(a, b))
PY
}
confere 'página certa' noticias 0 ''
confere 'página certa' pregao_vivo 0 ''
troca "$P/mod-noticias.js" 'setInterval(bater, 6e4)' 'setInterval(bater, 6e5)'
confere 'notícias de 10 em 10 min (era 1 min)' noticias 3 'com a voz ligada, segue lendo nas outras telas'; desfaz
troca "$P/mod-noticias.js" "const bater = () => { if (S.voz || (\$('nc') && !document.hidden)) rodada(); };" 'const bater = () => { rodada(); };'
confere 'voz desligada continua buscando fora da Central' noticias 3 'com a voz desligada, para fora da Central'; desfaz
troca "$P/mod-noticias.js" 'setInterval(bater, 6e4)' 'setInterval(bater, 6e5)'; troca "$P/mod-noticias.js" 'if (Date.now() - S.lido > 45e3) rodada(); else lado();' 'if (Date.now() - S.lido > 45e6) rodada(); else lado();'
confere 'nem o relógio nem a Central buscam notícia de novo' noticias 3 'notícia nova de alto impacto entra sozinha'; desfaz
troca "$P/pro.js" "render(); } catch (_) { }
        }, 2 * 6e4);" "render(); } catch (_) { }
        }, 20 * 6e4);"
confere 'tela Mercado de 20 em 20 min (era 2 min)' pregao_vivo 2 'a tela Mercado se refaz sozinha em 2 min'; desfaz
confere 'página certa de novo' noticias 0 ''
confere 'página certa de novo' pregao_vivo 0 ''
pkill -f 'http.server 8770' || true
exit $RUIM

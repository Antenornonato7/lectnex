# navegadores: chromium webkit
# O tests/pro/faixa.cjs como está na main (relógio correndo em blocos de 30 s), com um contador dos pedidos que a página cancelou pelo
# próprio prazo, para comparar tempo e cancelamentos. É só medida: não deixa a prévia vermelha. Temporário: sai antes do merge.
P="$RUNNER_TEMP/previa-pro"; bash tests/pro/build-previa.sh "$P" >/dev/null
(cd "$P" && python3 -m http.server 8770 >/dev/null 2>&1 &); sleep 1
R="$SAIDA/antes.txt"; : > "$R"; cd "$ANTES"
python3 - <<'PY'
s = open('tests/pro/faixa.cjs').read()
def troca(a, b):
    global s
    assert s.count(a) == 1, a; s = s.replace(a, b)
a = "p.on('pageerror', e => v(false, 'erro na página: ' + e.message));"
troca(a, a + """ p.on('console', m => { const t = m.text(); if (t.startsWith('__CANC ')) CANC.push(t.slice(7)); });
        await p.addInitScript(() => { const f = window.fetch; window.fetch = function (u) { const q = f.apply(this, arguments); q.catch(e => { if (e && e.name === 'AbortError') console.log('__CANC ' + String(u && u.url || u).replace(/\\?.*/, '').replace(/^.*\\//, '')); }); return q; }; });""")
troca("const BASE = ", "const CANC = []; const BASE = ")
a = "console.log(falhas.length ? falhas.length + ' falha(s)' : 'tudo certo');"
troca(a, a + " { const c = {}; CANC.forEach(k => { c[k] = (c[k] || 0) + 1; }); console.log('CANCELADOS ' + CANC.length + ' ' + JSON.stringify(c)); }")
open('tests/pro/_antes.cjs', 'w').write(s)
PY
T0=$(date +%s); F=0; N=0
for i in $(seq 1 6); do
    [ $(( $(date +%s) - T0 )) -gt 600 ] && break
    N=$((N + 1)); S=0; A=$(date +%s.%N); O=$(node tests/pro/_antes.cjs http://localhost:8770 2>&1) || S=$?
    echo "antes: volta $i em $(echo "$(date +%s.%N) - $A" | bc | cut -c1-5) s, saída $S, $(printf '%s\n' "$O" | grep '^CANCELADOS' | cut -c1-400)" | tee -a "$R"
    if [ "$S" != 0 ]; then F=$((F + 1)); printf '%s\n' "$O" | grep -E '^ERRO|::error' | cut -c1-200 | tee -a "$R"; fi
done
echo "antes: faixa falhou $F de $N" | tee -a "$R"
pkill -f 'http.server 8770' || true
exit 0

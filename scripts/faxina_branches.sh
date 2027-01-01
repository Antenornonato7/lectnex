#!/usr/bin/env bash
# Faxina das saídas de prévia: as branches previa-saida/<branch>/<parte>, onde o previa.yml guarda fotos e textos, ficavam para
# sempre (123 em 31/12/2026). Este script diz quais já não servem e, com --apagar, apaga.
#
#   scripts/faxina_branches.sh             só lista o que apagaria (não muda nada)
#   scripts/faxina_branches.sh --apagar    apaga
#
# Uma saída sai quando as duas coisas valem:
#   1. a branch que a gerou não existe mais, ou já entrou na main (juntá-la à main não mudaria nenhum arquivo: vale para merge,
#      para commit levado um a um e para branch que só tinha arquivo temporário);
#   2. a saída tem FAXINA_DIAS dias ou mais (2), para ninguém perder a foto que acabou de tirar.
# Só apaga refs/heads/previa-saida/...: nunca a branch de origem nem outra qualquer. Saída que recebeu foto nova enquanto a
# faxina rodava fica. Não mexe na pasta de quem roda: trabalha num repositório temporário, só com o histórico (sem os arquivos).
#
# Saída: 0 certo · 1 alguma branch não pôde ser apagada · 2 uso errado.
# FAXINA_URL = repositório (padrão: o origin daqui) · FAXINA_URL_PUSH = endereço com permissão de apagar (padrão: o mesmo) ·
# FAXINA_MAIN = main · FAXINA_AGORA = "agora" em segundos (só para o teste). Quem roda de verdade: .github/workflows/faxina-branches.yml.
set -euo pipefail

APAGAR=0
case "${1:-}" in
    '') ;;
    --apagar) APAGAR=1 ;;
    *) sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit 2 ;;
esac
URL=${FAXINA_URL:-$(git remote get-url origin)}
URL_PUSH=${FAXINA_URL_PUSH:-$URL}
MAIN=${FAXINA_MAIN:-main}
DIAS=${FAXINA_DIAS:-2}
AGORA=${FAXINA_AGORA:-$(date +%s)}
[[ "$DIAS" =~ ^[0-9]+$ ]] || { echo "faxina: FAXINA_DIAS tem de ser um número de dias, veio \"$DIAS\"." >&2; exit 2; }

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
g() { git -C "$T" "$@"; }
git init -q --bare "$T"
g remote add origem "$URL"
g config remote.origem.promisor true; g config remote.origem.partialclonefilter blob:none   # histórico sem o conteúdo dos arquivos

# o que existe agora: nome -> commit
declare -A PONTA=()
while read -r sha ref; do [ -n "$ref" ] && PONTA["${ref#refs/heads/}"]=$sha; done < <(g ls-remote --heads origem)
[ -n "${PONTA[$MAIN]:-}" ] || { echo "faxina: não achei a branch $MAIN em $URL." >&2; exit 1; }
mapfile -t SAIDAS < <(printf '%s\n' "${!PONTA[@]}" | grep '^previa-saida/' | sort || true)
[ "${#SAIDAS[@]}" -gt 0 ] || { echo "Nenhuma saída de prévia para arrumar."; exit 0; }

# branch de origem de cada saída: previa-saida/<origem>/<parte> (a origem pode ter barras; a parte, não)
origem_de() { local r=${1#previa-saida/}; [[ "$r" == */* && "${r##*/}" =~ ^[a-z0-9-]+$ ]] && printf '%s' "${r%/*}"; }
declare -A VIVA=()
for s in "${SAIDAS[@]}"; do o=$(origem_de "$s") || continue; [ -n "${PONTA[$o]:-}" ] && VIVA["$o"]=1; done

# histórico da main e das origens que ainda existem; das saídas, só o commit (para a data)
BUSCA=("+refs/heads/$MAIN:refs/f/main")
for o in "${!VIVA[@]}"; do [ "$o" = "$MAIN" ] || BUSCA+=("+refs/heads/$o:refs/f/o/$o"); done
g fetch -q --no-tags --filter=blob:none origem "${BUSCA[@]}"
g fetch -q --no-tags --filter=tree:0 origem '+refs/heads/previa-saida/*:refs/f/s/*'
ARVORE=$(g rev-parse 'refs/f/main^{tree}')

# apagada · namain · andamento (uma conta por origem)
declare -A ESTADO=()
estado() {
    local o=$1 r
    [ -n "${ESTADO[$o]:-}" ] && return
    if [ -z "${PONTA[$o]:-}" ]; then ESTADO["$o"]=apagada
    elif [ "$o" = "$MAIN" ] || g merge-base --is-ancestor "refs/f/o/$o" refs/f/main 2>/dev/null; then ESTADO["$o"]=namain
    elif r=$(g merge-tree --write-tree refs/f/main "refs/f/o/$o" 2>/dev/null) && [ "$(head -1 <<<"$r")" = "$ARVORE" ]; then ESTADO["$o"]=namain
    else ESTADO["$o"]=andamento; fi   # traz mudança que a main não tem, ou não deu para saber: fica
}

dia() { date -u -d "@$1" +%d/%m; }
VERBO=$([ "$APAGAR" = 1 ] && echo APAGA || echo APAGARIA)
ALVOS=(); declare -A LIDO=(); N_AND=0; N_REC=0; N_OUT=0
for s in "${SAIDAS[@]}"; do
    if ! o=$(origem_de "$s"); then printf '%-9s %s · nome fora do padrão\n' FICA "$s"; N_OUT=$((N_OUT + 1)); continue; fi
    # a data e o commit são os do que foi baixado: se a saída sumiu ou mudou depois da lista, fica para a próxima
    if ! sha=$(g rev-parse -q --verify "refs/f/s/${s#previa-saida/}^{commit}" 2>/dev/null); then printf '%-9s %s · sumiu durante a faxina\n' FICA "$s"; N_OUT=$((N_OUT + 1)); continue; fi
    quando=$(g log -1 --format=%ct "$sha")
    estado "$o"
    case "${ESTADO[$o]}" in
        andamento) printf '%-9s %s · a branch %s ainda traz mudança que a main não tem\n' FICA "$s" "$o"; N_AND=$((N_AND + 1)); continue ;;
        apagada) porque="a branch $o não existe mais" ;;
        namain) porque="a branch $o já entrou na main" ;;
    esac
    if [ $((AGORA - quando)) -lt $((DIAS * 86400)) ]; then printf '%-9s %s · %s, mas a saída é de %s (espera %s dia(s))\n' FICA "$s" "$porque" "$(dia "$quando")" "$DIAS"; N_REC=$((N_REC + 1)); continue; fi
    printf '%-9s %s · %s · saída de %s\n' "$VERBO" "$s" "$porque" "$(dia "$quando")"
    ALVOS+=("$s"); LIDO["$s"]=$sha
done
echo
echo "${#SAIDAS[@]} saída(s): ${#ALVOS[@]} para apagar, $((N_AND + N_REC + N_OUT)) ficam ($N_AND de branch em andamento, $N_REC recente(s), $N_OUT outra(s))."
[ "$APAGAR" = 1 ] || { echo "Nada foi apagado: esta rodada só lista. Para apagar, rode com --apagar."; exit 0; }
[ "${#ALVOS[@]}" -gt 0 ] || { echo "Nada para apagar."; exit 0; }

# apaga só previa-saida/ e só se a branch ainda está no commit que foi lido
PEDIDO=()
for s in "${ALVOS[@]}"; do
    [[ "$s" =~ ^previa-saida/.+/[a-z0-9-]+$ ]] || { echo "faxina: recusei apagar \"$s\" (não é saída de prévia). Nada foi apagado." >&2; exit 1; }
    PEDIDO+=("--force-with-lease=refs/heads/$s:${LIDO[$s]}" ":refs/heads/$s")
done
g push -q "$URL_PUSH" "${PEDIDO[@]}" 2>"$T/erro" || true   # o que valeu se confere logo abaixo, branch por branch

declare -A DEPOIS=()
while read -r sha ref; do [ -n "$ref" ] && DEPOIS["${ref#refs/heads/}"]=$sha; done < <(g ls-remote --heads origem 'refs/heads/previa-saida/*')
FOI=0; NOVA=0; RUIM=0
for s in "${ALVOS[@]}"; do
    if [ -z "${DEPOIS[$s]:-}" ]; then FOI=$((FOI + 1))
    elif [ "${DEPOIS[$s]}" != "${LIDO[$s]}" ]; then NOVA=$((NOVA + 1)); echo "ficou: $s recebeu saída nova enquanto a faxina rodava"
    else RUIM=$((RUIM + 1)); echo "NÃO APAGOU: $s"; fi
done
echo "Apagadas: $FOI de ${#ALVOS[@]}.$([ "$NOVA" = 0 ] || echo " $NOVA ficaram porque receberam saída nova.")"
if [ "$RUIM" != 0 ]; then
    echo "faxina: $RUIM branch(es) não puderam ser apagadas. O que o git respondeu:" >&2
    sed -e 's#//[^@/]*@#//***@#g' "$T/erro" | head -20 >&2   # sem a credencial do endereço
    exit 1
fi

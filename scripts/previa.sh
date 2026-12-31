#!/usr/bin/env bash
# Prévia num comando só: dispara o workflow na branch em que você está, segue o repasse ao robô do GitHub, espera a execução
# dele e mostra o resultado de cada parte. Diz "NÃO RODOU" quando o repasse não aconteceu, em vez de mostrar resultado antigo.
#
#   scripts/previa.sh testes               bateria do site e do PRO (testes.yml)
#   scripts/previa.sh previa [partes...]   .github/previa/<parte>.sh (previa.yml); sem partes, todas
#   scripts/previa.sh zizmor               revisão dos robôs (zizmor.yml)
#   scripts/previa.sh --resultado testes   não dispara: lê (e espera) a última execução do robô para o commit da branch
#
# Saída: 0 passou · 1 falhou · 2 uso errado ou disparo recusado · 3 não rodou · 4 ainda rodando quando o tempo acabou.
# PREVIA_ESPERA = minutos de espera pelo robô (30). A bateria leva uns 15 min: se o seu terminal corta antes, rode em
# segundo plano ou continue depois com --resultado. Precisa do gh com acesso ao repositório. Como funciona: .claude/CLAUDE.md.
set -euo pipefail

uso() { sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 2; }
api() { gh api "$@"; }
ESC=$'\033'

DISPARAR=1
[ "${1:-}" = --resultado ] && { DISPARAR=0; shift; }
W=${1:-}; [ -n "$W" ] && shift || uso
RAIZ=$(git rev-parse --show-toplevel)
grep -qs 'inputs\[repassado\]' "$RAIZ/.github/workflows/$W.yml" || { echo "previa.sh: $W.yml não existe ou não repassa a prévia ao robô. Use testes, previa ou zizmor." >&2; exit 2; }
PARTES="$*"
[ -z "$PARTES" ] || [ "$W" = previa ] || { echo "previa.sh: só o previa.yml aceita partes." >&2; exit 2; }

R=${PREVIA_REPO:-$(git remote get-url origin | sed -E 's#(\.git)?/*$##; s#.*[:/]([^/]+/[^/]+)$#\1#')}
B=$(git rev-parse --abbrev-ref HEAD)
case "$B" in main|HEAD) echo "previa.sh: é para branch de prévia, não para a main (lá a falha tem de avisar por e-mail)." >&2; exit 2;; esac
PAUSA=${PREVIA_PAUSA:-10}; ESPERA=$(( ${PREVIA_ESPERA:-30} * 60 ))
ROBO_LISTA="repos/$R/actions/workflows/$W.yml/runs?branch=$B&actor=github-actions%5Bbot%5D&per_page=1"

SHA=$(api "repos/$R/git/ref/heads/$B" --jq .object.sha 2>/dev/null) || { echo "previa.sh: a branch $B não está no GitHub. Dê push antes." >&2; exit 2; }
if [ "$SHA" != "$(git rev-parse HEAD)" ]; then
  echo "previa.sh: o GitHub tem ${SHA:0:7} e aqui está $(git rev-parse --short HEAD). O teste roda o que está lá: dê push (ou pull) antes." >&2; exit 2
fi
[ -z "$(git status --porcelain)" ] || echo "Aviso: há mudança sem commit aqui. O teste roda o commit ${SHA:0:7}, sem ela."

estado() { api "repos/$R/actions/runs/$1" --jq '.status+" "+(.conclusion//"")' 2>/dev/null || echo "? "; }
nao_rodou() { echo; echo "NÃO RODOU: $1"; echo "Não há resultado para o commit ${SHA:0:7}. Dispare de novo."; exit 3; }

if [ "$DISPARAR" = 1 ]; then
  CAMPOS=(-f "ref=$B" -F return_run_details=true); [ -z "$PARTES" ] || CAMPOS+=(-f "inputs[partes]=$PARTES")
  MEU=; ERRO=$(mktemp)
  for P in 0 5 15; do   # o GitHub às vezes recusa por um instante (HTTP 500)
    sleep "$(( P * PAUSA / 10 ))"
    MEU=$(api -X POST "repos/$R/actions/workflows/$W.yml/dispatches" "${CAMPOS[@]}" --jq .workflow_run_id 2>"$ERRO") && break
    echo "Disparo recusado: $(head -1 "$ERRO")"; MEU=
  done
  rm -f "$ERRO"
  [ -n "$MEU" ] || { echo "previa.sh: o GitHub recusou o disparo 3 vezes. Nada rodou." >&2; exit 2; }
  echo "Disparado $W.yml em $B (${SHA:0:7}). Passando para o robô..."

  # A minha execução não é resultado: ela repassa ao robô e termina cancelada. O aviso dela diz para onde foi.
  FIM=$(( SECONDS + 420 ))
  until E=$(estado "$MEU"); [ "${E%% *}" = completed ]; do
    [ "$SECONDS" -lt "$FIM" ] || nao_rodou "a execução do disparo não terminou em 7 minutos (https://github.com/$R/actions/runs/$MEU)."
    sleep "$PAUSA"
  done
  J=$(api "repos/$R/actions/runs/$MEU/jobs" --jq '.jobs[]|select(.name=="repassar")|.id' 2>/dev/null || true)
  AVISOS=$([ -z "$J" ] || api "repos/$R/check-runs/$J/annotations" --jq '.[]|select(.annotation_level!="failure")|[.annotation_level,.title,.message]|@tsv' 2>/dev/null || true)
  ROBO=$(grep '^notice' <<<"$AVISOS" | grep -o 'actions/runs/[0-9]*' | head -1 | cut -d/ -f3 || true)
  if [ -z "$ROBO" ]; then   # sem o aviso: vale só uma execução do robô criada depois da minha, para este commit
    ROBO=$(api "$ROBO_LISTA&head_sha=$SHA" --jq '.workflow_runs[0].id // empty' 2>/dev/null || true)
    [ -n "$ROBO" ] && [ "$ROBO" -gt "$MEU" ] || {
      grep '^warning' <<<"$AVISOS" | awk -F'\t' '{print "  " $2 ": " $3}' || true
      nao_rodou "o repasse ao robô não aconteceu (execução do disparo: ${E#* }, https://github.com/$R/actions/runs/$MEU)."
    }
  fi
else
  ROBO=$(api "$ROBO_LISTA&head_sha=$SHA" --jq '.workflow_runs[0].id // empty' 2>/dev/null || true)
  [ -n "$ROBO" ] || nao_rodou "não há execução do robô de $W.yml para este commit em $B."
  echo "Última execução do robô para ${SHA:0:7}, criada em $(api "repos/$R/actions/runs/$ROBO" --jq .created_at)."
fi

URL="https://github.com/$R/actions/runs/$ROBO"
echo "Execução do robô: $URL"
FIM=$(( SECONDS + ESPERA )); ANTES=
until E=$(estado "$ROBO"); [ "${E%% *}" = completed ]; do
  [ "${E%% *}" = "$ANTES" ] || { ANTES=${E%% *}; echo "  $(date +%H:%M) $ANTES"; }
  if [ "$SECONDS" -ge "$FIM" ]; then
    echo; echo "AINDA RODANDO depois de $(( ESPERA / 60 )) min. Continue com: scripts/previa.sh --resultado $W"; exit 4
  fi
  sleep "$PAUSA"
done
C=${E#* }

echo
api "repos/$R/actions/runs/$ROBO/jobs?per_page=100" --jq '.jobs[]|select(.conclusion!="skipped")|[.id,.conclusion,.name,([.steps[]?|select(.conclusion=="failure")|.name]|join(" / "))]|@tsv' |
while IFS=$'\t' read -r ID CJ NOME PASSOS; do
  case "$CJ" in success) M=✅;; failure) M=❌;; *) M=⚪;; esac
  echo "$M $NOME: $CJ${PASSOS:+ (no passo: $PASSOS)}"
  [ "$CJ" = failure ] || continue
  # o que os testes do repositório escrevem ao falhar; se não houver, as linhas logo antes do erro do GitHub
  LOG=$(api "repos/$R/actions/jobs/$ID/logs" 2>/dev/null | sed -E 's/^[0-9-]+T[0-9:.]+Z //' || true)
  ACHADOS=$(grep -E '^(ERRO|FALHOU|❌|Error:|AssertionError|[0-9]+ falha)' <<<"$LOG" | head -20 || true)
  if [ -z "$ACHADOS" ]; then
    N=$(grep -n -m1 '^##\[error\]' <<<"$LOG" | cut -d: -f1 || true)
    [ -z "$N" ] || ACHADOS=$(sed -n "$(( N > 12 ? N - 12 : 1 )),${N}p" <<<"$LOG" | grep -v -e '^##\[group\]' -e '^##\[endgroup\]' -e "^$ESC\[" -e '^env:$' -e '^shell: ' -e '^  [A-Za-z_]*: ' || true)
  fi
  [ -z "$ACHADOS" ] || cut -c1-300 <<<"$ACHADOS" | awk '!v[$0]++' | sed 's/^/     /'
done

echo
case "$C" in
  success) echo "PASSOU: $URL"
    [ "$W" != previa ] || echo "Fotos e saída: branches previa-saida/$B/<parte> (git fetch origin previa-saida/$B/<parte> && git show FETCH_HEAD:saida.txt)"
    exit 0;;
  failure) echo "FALHOU: $URL"
    [ "$W" != previa ] || echo "Fotos e saída do que rodou: branches previa-saida/$B/<parte>"
    exit 1;;
  *) echo "NÃO RODOU até o fim: a execução do robô terminou como \"$C\" (outro disparo na mesma branch cancela o anterior). $URL"
    exit 3;;
esac

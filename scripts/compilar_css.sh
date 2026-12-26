#!/usr/bin/env bash
# Recompila assets/tailwind.css e o recorte de ícones, e grava na branch se algo mudou. Usado pelo workflow "Compilar CSS".
# Uso: bash scripts/compilar_css.sh <programa do tailwind> [branch]   (ATENÇÃO: descarta mudanças locais não gravadas)
#
# Se outro envio entra na branch enquanto compila, o "git push" é recusado (nunca sobrescreve o do outro). Aí recomeça do zero em
# cima da versão mais nova: o CSS gravado sempre corresponde às páginas que estão na branch. Erro ao compilar falha na hora, sem repetir.
set -euo pipefail

TAILWIND=$1
BRANCH=${2:-main}
VEZES=${VEZES:-6}
ESPERA=${ESPERA:-2}

git config user.name "lectnex-bot"
git config user.email "lectnex-bot@users.noreply.github.com"

for ((i = 1; i <= VEZES; i++)); do
  if git fetch -q --depth=1 origin "+refs/heads/$BRANCH:refs/remotes/origin/$BRANCH"; then
    git reset -q --hard "origin/$BRANCH"
    echo "Tentativa $i de $VEZES, em cima de $(git rev-parse --short HEAD)"

    "$TAILWIND" -c tailwind.config.js -i assets/tailwind.src.css -o assets/tailwind.css --minify
    python3 scripts/icones.py
    # As fontes recortadas podem variar em bytes entre ambientes; só atualiza se a lista de ícones mudou
    if git diff --quiet -- assets/icons/phosphor.css; then git checkout -q -- assets/icons/; fi

    git add assets/tailwind.css assets/icons
    if git diff --cached --quiet; then echo "CSS já atualizado."; exit 0; fi
    git commit -q -m "css: recompilação automática (estilos e ícones)"
    if git push -q origin "HEAD:refs/heads/$BRANCH"; then echo "CSS gravado: $(git rev-parse --short HEAD)"; exit 0; fi
    echo "O envio foi recusado (outro entrou na frente?)."
  fi
  if ((i < VEZES)); then sleep $((i * ESPERA)); fi
done
echo "::error::O CSS não foi gravado depois de $VEZES tentativas. Uma página pode estar sem parte do estilo: rode o Compilar CSS de novo."
exit 1

#!/usr/bin/env bash
# Roda testes de tela em modo de desenvolvimento, onde o React avisa de erros que a versão compilada esconde.
# Usa uma cópia do projeto, para não atrapalhar um `npm run dev` aberto. O .env não é copiado.
set -euo pipefail
cd "$(dirname "$0")/.."
copia="$(mktemp -d "$(dirname "$PWD")/.clara-painel-dev-XXXXXX")"
trap 'rm -rf "$copia"' EXIT
tar -c --exclude=./node_modules --exclude=./.next --exclude=./.git --exclude='./.env' --exclude='./.env.local' --exclude=./capturas --exclude='./test-results*' . | tar -x -C "$copia"
cp -al node_modules "$copia/node_modules"
cd "$copia"
EM_DEV=true npx playwright test "${@:-conversas}" --reporter=line

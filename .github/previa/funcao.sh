cp .github/previa/antiga.ts "$RUNNER_TEMP/antiga.ts"
npm install --prefix "$RUNNER_TEMP/deno" --no-audit --no-fund deno@2.9.10 >/dev/null 2>&1
DENO_NO_PACKAGE_JSON=1 "$RUNNER_TEMP/deno/node_modules/.bin/deno" run -A --no-check .github/previa/funcao.ts "$RUNNER_TEMP/antiga.ts"

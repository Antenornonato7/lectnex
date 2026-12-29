# navegadores: nenhum
npm install --prefix "$RUNNER_TEMP/deno" --no-audit --no-fund deno@2.9.10 >/dev/null
DENO_NO_PACKAGE_JSON=1 "$RUNNER_TEMP/deno/node_modules/.bin/deno" test --allow-net --allow-env --allow-read tests/supabase/
ls -d /usr/lib/postgresql/*/bin >/dev/null 2>&1 || { sudo apt-get update -qq && sudo apt-get install -y -qq postgresql >/dev/null; }
bash tests/pro/rls.sh
for f in segunda_conta aviso_membro fit proventos funcoes sessao_google; do bash tests/pro/rls.sh tests/pro/rls_$f.sql; done

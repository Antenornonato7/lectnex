# Lectnex: guia para as sessões do Claude

## Testes de prévia (branches melhoria/ e previa/)

Falha de prévia não pode mandar e-mail ao Antenor: o Gmail dele recebe só falha de verdade (main, vigias, robôs).

- **Jeito curto:** `scripts/previa.sh testes` (ou `previa [partes]`, ou `zizmor`) dispara na branch em que você está, segue o repasse,
  espera o robô e mostra o resultado de cada parte. Saída 0 = passou, 1 = falhou, 3 = não rodou, 4 = ainda rodando. A bateria leva uns
  7 min: rode em segundo plano se o seu terminal corta antes, ou continue depois com `scripts/previa.sh --resultado testes`.
  O resto desta lista é o que o script faz, para quando for preciso fazer na mão.
- **Bateria do site e do PRO:** dispare `testes.yml` na sua branch (`workflow_dispatch`). São quatro partes ao mesmo tempo, `Site público`,
  `Lectnex PRO · acesso e contas`, `Lectnex PRO · telas` e `Lectnex Business`: uma falha de um lado não esconde os outros, e só vale como
  aprovado quando as quatro passam. Resultado de cada uma: `gh api repos/{owner}/{repo}/actions/runs/<id>/jobs --jq '.jobs[]|[.name,.conclusion]|@tsv'`.
- **Teste ou foto específica:** crie `.github/previa/<parte>.sh` na sua branch e dispare `previa.yml` nela. Cada script vira um job.
  - `$ANTES` é a pasta com a main, `$SAIDA` é onde pôr fotos e textos; eles vão para a branch `previa-saida/<branch>/<parte>`.
  - Playwright 1.66.1 e axe já vêm instalados. A linha `# navegadores: nenhum` (ou `chromium`, ou `webkit`) no script acelera.
  - `inputs[partes]` roda só algumas partes. Apague `.github/previa/` antes do merge.
- **Não crie workflow provisório** (`previa-*.yml`, `diag-*.yml` com `on: push`): cada falha, e até um erro de YAML, vira e-mail.
- **Lendo o resultado:** a execução que você dispara termina **cancelada** em segundos, de propósito, e não é resultado. O robô do GitHub
  roda o mesmo teste em outra execução. O link está no aviso da primeira; ou pegue a mais nova da branch com ator `github-actions[bot]`:
  `gh api "repos/{owner}/{repo}/actions/workflows/testes.yml/runs?branch=<branch>&actor=github-actions%5Bbot%5D&per_page=1" --jq '.workflow_runs[0]|{status,conclusion,created_at,head_sha,html_url}'`
  Só `success` nela quer dizer que passou, e só se `created_at` for depois do seu disparo e `head_sha` for o seu commit.
- **Se a do robô for mais antiga que o seu disparo, o teste não rodou:** o GitHub recusou o repasse (o workflow tenta 4 vezes) e a sua
  execução se cancelou com o aviso "NÃO rodou". Cancelada não vira e-mail, mas também não é resultado: dispare de novo. O aviso fica em
  `gh api repos/{owner}/{repo}/check-runs/<id do job repassar>/annotations --jq '.[]|[.title,.message]|@tsv'` (o id vem da lista de jobs acima).
- **Saídas antigas:** as branches `previa-saida/...` são apagadas todo domingo pelo `faxina-branches.yml` (a sessão do Claude não
  consegue apagar branch). Para rodar antes, dispare-o na main: só lista o que apagaria; com `-F "inputs[apagar]=true"`, apaga. Sai a saída com 2 dias ou mais cuja
  branch não existe mais ou já entrou na main (regra em `scripts/faxina_branches.sh`). Não apaga nenhuma outra branch.
- **Alertas que têm de continuar chegando:** falhas na main, `vigia-dominios.yml` e `relogio.yml`. Não ponha este repasse neles.

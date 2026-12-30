# Lectnex: guia para as sessões do Claude

## Testes de prévia (branches melhoria/ e previa/)

Falha de prévia não pode mandar e-mail ao Antenor: o Gmail dele recebe só falha de verdade (main, vigias, robôs).

- **Bateria do site e do PRO:** dispare `testes.yml` na sua branch (`workflow_dispatch`). São duas partes ao mesmo tempo, `Site público` e
  `Lectnex PRO`: uma falha de um lado não esconde o outro. Resultado de cada uma: `gh api repos/{owner}/{repo}/actions/runs/<id>/jobs --jq '.jobs[]|[.name,.conclusion]|@tsv'`.
- **Teste ou foto específica:** crie `.github/previa/<parte>.sh` na sua branch e dispare `previa.yml` nela. Cada script vira um job.
  - `$ANTES` é a pasta com a main, `$SAIDA` é onde pôr fotos e textos; eles vão para a branch `previa-saida/<branch>/<parte>`.
  - Playwright 1.66.1 e axe já vêm instalados. A linha `# navegadores: nenhum` (ou `chromium`, ou `webkit`) no script acelera.
  - `inputs[partes]` roda só algumas partes. Apague `.github/previa/` antes do merge.
- **Não crie workflow provisório** (`previa-*.yml`, `diag-*.yml` com `on: push`): cada falha, e até um erro de YAML, vira e-mail.
- **Lendo o resultado:** a execução que você dispara termina **cancelada** em segundos, de propósito, e não é resultado. O robô do GitHub
  roda o mesmo teste em outra execução. O link está no aviso da primeira; ou pegue a mais nova da branch com ator `github-actions[bot]`:
  `gh api "repos/{owner}/{repo}/actions/workflows/testes.yml/runs?branch=<branch>&actor=github-actions%5Bbot%5D&per_page=1" --jq '.workflow_runs[0]|{status,conclusion,html_url}'`
  Só `success` nela quer dizer que passou.
- **Alertas que têm de continuar chegando:** falhas na main, `vigia-dominios.yml` e `relogio.yml`. Não ponha este repasse neles.

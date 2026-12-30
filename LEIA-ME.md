# Lectnex Terminal — estrutura do site

```
index.html          Mercado Hoje: faixa B3, Leitura do Dia (IA), mapa de calor, indicadores, agenda, câmbio, mercados globais, notícias
macro.html          Agenda & Juros: agenda (hoje primeiro) e juros agora no topo; abas Curva de juros, Copom & Focus e E se…?
futuros.html        WIN & WDO: gráfico de 5 min (TradingView, 15 min de atraso) e contrato vigente, Mundo agora (seis bolsas, coletor/mundo.py), Dias parecidos (data/pregoes.json, coletor/pregoes.py) e Quando sai o dado (data/proximos-dados.json, refazer uma vez por ano)
risco-diario.html   Plano do Dia (checklist, limite de perda, placar), Diário de Trades (curva, calendário, DARF automático), vencimentos, risco, Kelly, IR, dólar justo. Até 30/12/2026 ficava em futuros.html; os endereços antigos são trazidos para cá
acoes.html          Bolsa: as cinco ações de maior peso no Ibovespa no topo (pesos em data/amplitude.json, carteira do dia da B3), a ação escolhida (cotação, gráfico do TradingView) e cinco abas: Todas as ações (setores, mapa e lista), Fundos donos, Diretores, Opções e Fluxo
sobre.html          Sobre o Lectnex: proposta, o que tem no terminal, princípios, newsletter e contato
ferramentas.html    Ferramentas: todas as calculadoras, datas e consultas por assunto; com ?tab=trade|proventos|valuation|rf, a calculadora
assets/
  lectnex-core.js   Núcleo: dados BCB/AwesomeAPI, calendário B3, vencimentos, cabeçalho/rodapé, busca
  lectnex.css       Estilos compartilhados
  tailwind.css      CSS compilado do Tailwind (gerado — não editar à mão)
  tailwind.src.css  Fonte do CSS do Tailwind
tailwind.config.js  Cores e fontes da marca; o workflow "Compilar CSS" recompila sozinho a cada push
```

Mantenha a pasta `assets/` junto dos `.html` ao publicar.

## CSS (Tailwind compilado)

O site não usa mais o Tailwind de testes (Play CDN). O estilo fica em `assets/tailwind.css`, gerado a partir das classes usadas nas páginas.
Ao mudar classes, recompile localmente com o Tailwind CLI 3.4.16:
`./tailwindcss -c tailwind.config.js -i assets/tailwind.src.css -o assets/tailwind.css --minify`
— ou apenas faça o push: o workflow **Compilar CSS** faz isso sozinho.

## Desempenho

- Widgets do TradingView carregam só quando chegam perto da tela.
- Últimos dados (Selic, CDI, IPCA, PTAX, câmbio) ficam guardados no navegador: a página abre preenchida e atualiza em seguida.
- Modo escuro é o padrão; o claro fica salvo para quem escolher.

## Configuração rápida

Em `assets/lectnex-core.js`, bloco `LX.config`:

- Nenhum token de API fica neste arquivo (o repositório é público). O token da brapi vai só no Secret `BRAPI_TOKEN` do GitHub (Settings → Secrets and variables → Actions) e é usado pelos robôs de cotação e fechamento. O teste `tests/segredos_guarda.py` barra a publicação se aparecer um token no código. Dois robôs completam a vigilância, com aviso por e-mail do GitHub: **Gitleaks** (`.github/workflows/gitleaks.yml`) procura chaves nos commits novos de qualquer branch e, toda segunda, no histórico inteiro; **zizmor** (`.github/workflows/zizmor.yml`) revisa os próprios robôs do GitHub Actions a cada mudança neles e toda segunda.
- `fallback` — valores exibidos enquanto as APIs respondem (ou se falharem). Atualize após cada Copom/IPCA.

## Manutenção periódica

- `LX.copom2026`: preencha o resultado de cada reunião (ex.: `'13,50% (−0,25)'`) e acrescente o calendário de 2027 quando o BCB publicar.
- Agenda fixa em `assets/lectnex-core.js` (`LX.agendaFixed`, usada no Mercado Hoje e no Plano do Dia): eventos do mês (IPCA, payroll etc.). Vencimentos e Focus são calculados sozinhos.
- Feriados nacionais são calculados por regra (inclui Páscoa e 20/11). Feriados extraordinários precisam ser adicionados em `LX.b3Holidays`.

## Fontes de dados

| Dado | Fonte | Observação |
|---|---|---|
| Selic, CDI, IPCA | BCB SGS (séries 432, 4389, 13522, 433) | oficial |
| PTAX | BCB Olinda | oficial |
| Boletim Focus | BCB Olinda (ExpectativasMercadoAnuais) | oficial, semanal |
| Câmbio e cripto | AwesomeAPI | atualiza a cada 30 s |
| Ações | Yahoo Finance (brapi.dev de reserva), coletados pelo robô `coletor/cotacoes.py`; P/L e valor de mercado da CVM (`coletor/cvm_fundamentos.py`) | 15 min na fonte, de 15 em 15 min no pregão (docs/atraso-dos-dados.md); o navegador só lê arquivos do site |
| Fundos donos e captação | CVM dados abertos (via coletor) | mensal / diário, licença ODbL |
| Estrangeiro em ações | BCB SGS 22927 | mensal |
| Gráficos, notícias, calendário global | Widgets TradingView | alguns símbolos B3 podem exigir licença no widget |

Taxas DI em tempo real, posições em aberto e fluxo por corretora são dados da B3 cuja republicação exige autorização — por isso o site usa dados abertos da CVM e do Banco Central no lugar (sem curva DI montada pelo usuário nem treinador de tape).

## Dados da CVM (fundos donos de cada ação e captação dos fundos de ações)

Os painéis "Quem é dono da ação" e "Captação líquida dos fundos de ações" leem arquivos gerados pelo coletor
`coletor/coletor_cvm.py`, a partir dos dados abertos da CVM (licença ODbL, que permite republicar citando a fonte).

Para ativar (uma vez só):

1. Crie um repositório no GitHub e envie todo o conteúdo desta pasta, incluindo `.github/` e `coletor/`.
2. Em **Settings → Pages**, publique a partir da branch `main` (pasta raiz). O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.
3. Em **Actions**, abra "Coletor CVM" e clique em **Run workflow** para gerar os dados pela primeira vez (leva alguns minutos).
4. Depois disso ele roda sozinho de terça a sábado às 07h17 (Brasília) e atualiza `data/*.json`.

Teste local: `python coletor/coletor_cvm.py --saida data` (precisa de internet; só biblioteca padrão do Python).

Fluxo estrangeiro em ações vem direto do Banco Central (série SGS 22927), sem coletor.

## Automação de dados

| Workflow | Quando | O que faz |
|---|---|---|
| Cotações B3 | a cada 30 min no pregão, com duas rodadas (de 15 em 15 min) | `coletor/cotacoes.py` → branch `ao-vivo` e `data/cotacoes.json` (Ibovespa e 41 ações) |
| Coletor CVM | ter–sáb 07h17 | fundos donos e captação (`data/*.json`) |
| Compilar CSS | a cada push | Tailwind + recorte de ícones. Se dois envios se cruzam, refaz em cima do mais novo e tenta de novo (até 6 vezes) |
| Lighthouse | a cada push de código e às segundas | notas de velocidade, acessibilidade e SEO |
| Leitura do Dia | tarefa agendada no Claude, todo dia 07h40 | `data/leitura.json` (ver `docs/leitura-do-dia.md`) |

## Newsletter (Buttondown)

- Usuário: `lectnex` (em `LX.config.newsletter`, em `assets/lectnex-core.js`). Formulários: `<div data-lx-news="completo|compacto|chamada">`.
- Envio automático: workflow **Newsletter** (`coletor/newsletter.py`) quando a Leitura de um novo dia é publicada. Segredo `BUTTONDOWN_API_KEY` (ou `SITE_LECTNEX`). Se o Buttondown recusar o envio, cria rascunho para envio manual.

## Telegram (canal @lectnex)

- Workflow **Telegram** (`coletor/telegram.py`): publica a Leitura do Dia (novo dia) e cada nova surpresa do calendário. Ações manuais: teste, `boas-vindas` (publica e fixa a apresentação) e `contar` (seguidores → `data/telegram.json`, também todo dia 08h17).
- Workflow **Fechamento** (`coletor/fechamento.py`): dias úteis 19h05 — IBOV, dólar, maiores altas/baixas, acerto do termômetro e agenda do próximo dia. Registra o placar em `data/placar-termometro.json`.
- Segredo do robô: `LECTNEX_ALERTAS_BOT` (ou `TELEGRAM_BOT_TOKEN`). Canal padrão `@lectnex` (ou segredo `TELEGRAM_CHAT_ID`).

## Curva de juros (Macro)

- Workflow **Curva de juros** (`coletor/curva.py`): dias úteis 10h23/13h23/16h23/18h23 → `data/curva.json` (até 30 dias). Fonte: arquivo oficial PrecoTaxaTesouroDireto.csv do Tesouro Transparente (títulos Prefixado e IPCA+ sem cupom). Mostrado em `macro.html#curva` (hoje × ontem/1 semana/1 mês, com a Selic de referência).

## Glossário do Trader (glossario.html)

- Página estática gerada por `python3 scripts/glossario.py` a partir de `data/glossario.json` (termo, categoria, definição, exemplo com números no campo `x`, link para ferramenta). O mesmo script gera uma página por termo em `glossario/<termo>.html` e atualiza o sitemap. Para incluir ou corrigir termos, edite o JSON e rode o script. JSON-LD DefinedTermSet para o Google.

## Agenda da semana (semana/)

- Workflow **Semana** (`scripts/semana.py`): a cada mudança em `data/calendario.json`, acumula a semana em `data/semana/AAAA-MM-DD.json` e gera `semana/AAAA-MM-DD.html` + `semana/index.html` (estáticos, indexáveis), atualiza o sitemap e avisa o IndexNow. Semanas com menos de 4 eventos não viram página.

## Reação histórica aos dados

- Workflow **Reação aos dados** (`coletor/reacao.py`): dias úteis 12h41 e 19h41 mede a variação do Ibovespa à vista (proxy do WIN) e do dólar à vista (proxy do WDO) nos 30 min após cada dado com resultado → `data/reacoes.json`. O preço "de antes" é o da barra de 5 min que termina até a hora do dado; a barra que começa nessa hora já traz a reação (`preco_antes`, usado também nas manchetes e no fechamento; teste em `tests/reacao_barras.py`). Até 30/12/2026 a conta usava a barra errada: `coletor/refazer_reacoes.py` refez os números, e a cópia dos antigos está em `data/arquivo/reacoes-conta-antiga.json`. Cotações de 5 min do Yahoo Finance (host query2; o query1 bloqueia o GitHub). Guarda só a variação calculada. O agrupamento usa o campo `tipo` do calendário (lista no manual da Leitura).

## Revisão do Pregão (revisao-payroll.html, revisao-cpi.html, revisao-ipca.html e revisao-fed.html, 30/12/2026)

- Fase 1: só o payroll, dentro da aba Notícias. `scripts/revisao_dado.py` (no workflow **Reação aos dados**) grava `data/revisao-payroll.json` com as últimas
  8 divulgações que têm preço de 5 min (`data/dias` e `data/sim`), usando `preco_antes` e `var` de `coletor/reacao.py`. O dado do dia entra depois do fechamento.
- Página: `assets/lectnex-revisao.js` e `.css`, junto de `lectnex-noticias.css`. Testes: `tests/revisao.py` e `tests/revisao.cjs`.
- Ligação com "Quando sai o dado": `futuros.html?dado=payroll#dado` abre o quadro no payroll, e ele leva à página. Sem placar de acerto.
- Fase 2: CPI dos EUA (`revisao-cpi.html`, `data/revisao-cpi-eua.json`). A página é a mesma: o `<main data-tipo="cpi-eua">` diz qual dado, e o nome no texto vem de `N` em `lectnex-revisao.js`.
  Vez que veio "em linha" ganha a cor neutra e entra na frase como "perto do esperado".
- Fase 3: IPCA (`revisao-ipca.html`, `data/revisao-ipca.json`). Ele sai às 9h em ponto, e o dia era guardado só a partir das 9h: o "zero" do dólar
  virava o fechamento da véspera. Conserto: `coletor/noticias.py` guarda também `dolar.antes` (8h às 9h, fora de `pontos`, que é o gráfico do dia) e
  `revisao_dado.py` usa esse preço. Em 12/11 e 11/12 (e nos IPCA-15 de 26/11 e 23/12) o `antes` foi reposto do Yahoo em 30/12; 11/9 e 9/10 não têm mais como:
  ficam sem linha e sem 5 min (`dolar_sem_linha`), com os 30 min medidos no dia (`data/reacoes.json`).
- Fase 4: Fed (`revisao-fed.html`, `data/revisao-fomc.json`). É decisão de juros, não número contra consenso: a cor é pela decisão (subiu, manteve,
  cortou; `decisao()` em `scripts/revisao_dado.py` grava `grupo`), e a coluna "Saiu" vira "Decisão". Quando sai às 16h (horário de inverno dos EUA),
  a linha vai só até o fechamento do dia e a data fica ao lado do fim dela. O Copom (18h30, tudo fechado) pede outro desenho e ficou de fora.
- Ibovespa com a Bolsa fechada na hora do dado: o preço de antes é a última barra da véspera (16h55), como em `reacao.py`, e não o `anterior` do arquivo
  (fechamento oficial, depois do leilão). Com o `anterior` os 30 min não batiam com os já publicados (12/11: −0,52% contra −0,65%).
- Para outro dado: tipo em `ASSUNTO` no script, nome em `N`, cópia da página com `data-tipo`, `ABA_DA_PAGINA` e busca no núcleo, `REV` em `lectnex-winwdo.js`, atalho em `hoje.html`, sitemap, listas dos testes e o `git add` de `reacao.yml`.
- Aviso na véspera: até 36 h antes do payroll, a faixa de dado forte do topo leva à página ("últimas vezes →"), o payroll da lista de eventos da página inicial ganha "Ver as últimas vezes", e o alerta do celular
  "Dado forte em 5 min" abre nela. Os dois mapas ficam em `LX.REVISAO` (`assets/lectnex-core.js`) e `REVISAO` (`coletor/push.py`): dado novo entra nos dois.

## Arquivo da Leitura (leitura/)

- Workflow **Arquivo da Leitura** (`scripts/arquivo.py`): a cada nova `data/leitura.json`, guarda a edição em `data/leitura/AAAA-MM-DD.json` e gera `leitura/AAAA-MM-DD.html` + `leitura/index.html` (estáticos, indexáveis), atualiza o sitemap e avisa o IndexNow. Usa o mesmo grupo de concorrência ("sitemap") do workflow Semana.
- Imagem de compartilhamento de cada edição: `scripts/og_leitura.py` (Pillow, fontes em `scripts/fonts/`, licença OFL) → `assets/og/leitura-AAAA-MM-DD.jpg`, usada no og:image da página da edição. A Leitura vai para o Telegram por este workflow (depois que página e imagem estão no ar), com prévia grande do link.

## Meu painel e alertas de ações

- `assets/lectnex-painel.js`: preferências do visitante no Mercado Hoje (foco WIN/WDO, até 8 ações favoritas, seções escondidas), salvas em `localStorage` (`lectnex-painel-v1`).
- Alerta no celular das 3 primeiras favoritas (etiquetas OneSignal `a1`, `a2`, `a3`; o plano grátis permite 6 etiquetas por pessoa, 3 já usadas por surpresa/agenda/leitura): `coletor/alerta_acoes.py` roda no workflow **Cotações B3** e avisa a ±3% e ±6% no dia, só com cotação do próprio dia.

## Páginas por ação (acoes/)

- `scripts/acoes_paginas.py` gera uma página estática e indexável por ação (`acoes/petr4.html` …) e o índice `acoes/`, a partir de `data/fundos-acoes.json`: 10 maiores fundos donos, quem aumentou e quem reduziu. Roda dentro do workflow **Coletor CVM**, atualiza o sitemap e avisa o IndexNow.
- Só entram ações com pelo menos 10 fundos. As páginas mudam quando o mês de referência da CVM muda (cerca de uma vez por mês).
- O coletor só usa meses já completos na CVM (os mais recentes chegam pela metade por causa do sigilo de até 90 dias).
- Nome da empresa no título: dicionário `NOMES` no script (por prefixo do código). Ação fora da lista aparece só pelo código.
- O Tailwind também lê as classes de `scripts/*.py`, para as páginas geradas nunca ficarem sem estilo.

## Páginas de resposta rápida (uma busca, uma página)

- `scripts/ferramentas.py` gera `vencimento-mini-indice-mini-dolar.html`, `calculadora-ir-day-trade.html` e `valor-do-ponto-mini-indice-mini-dolar.html`. O texto de resposta e as perguntas frequentes (JSON-LD FAQPage) ficam no HTML; a ferramenta usa o núcleo `LX`. Edite os textos no script e rode-o de novo.
- Ao mudar regra de imposto ou especificação de contrato, atualize também estas páginas e o glossário.

## Falhas das automações

- O **Relógio** (`coletor/relogio.py`) tenta de novo, uma vez, toda tarefa que falhar (3 min depois, dentro da janela do horário).
- Se falhar duas vezes seguidas, o workflow **Alerta de falha** avisa no chat privado do Telegram, uma única vez por falha. Tarefas de intervalo (cotações, notícias, monitor) continuam no ritmo normal e avisam uma vez por sequência de falhas.
- As automações que gravam dados no repositório repetem `pull` + `push` até 4 vezes, para não falhar quando dois robôs publicam no mesmo segundo.

## Relatório do Search Console (Telegram privado, toda segunda às 09h12)

`coletor/search_console.py` (workflow **Search Console**) manda cliques, impressões, páginas e buscas da semana, oportunidades (posição 5–20) e uma amostra de indexação das páginas novas. Os dados vão só para o Telegram privado, nunca para o repositório.

Configuração (uma vez):

1. Em https://console.cloud.google.com crie um projeto (ex.: "lectnex").
2. Em **APIs e serviços → Biblioteca**, ative a **Google Search Console API**.
3. Em **IAM e administrador → Contas de serviço**, crie uma conta (ex.: "relatorio-gsc"). Não precisa de papel no projeto.
4. Abra a conta → **Chaves → Adicionar chave → Criar nova chave → JSON**. Um arquivo .json é baixado. Guarde em local seguro.
5. No Search Console, em **Configurações → Usuários e permissões → Adicionar usuário**, cole o e-mail da conta de serviço (termina em `iam.gserviceaccount.com`) com permissão **Restrita**.
6. No GitHub: **Settings → Secrets and variables → Actions → New repository secret**, nome `GSC_SERVICE_ACCOUNT`, valor = todo o conteúdo do .json.
7. Em **Actions → Search Console → Run workflow** (com "teste" marcado) para receber o primeiro relatório.

Opcional: segredo `GSC_SITE` com `sc-domain:lectnex.com.br` ou `https://lectnex.com.br/` se houver mais de uma propriedade.

## Lembrete do Plano do Dia (celular, 8h45)

- `scripts/plano_push.py` (workflow **Plano do Dia (lembrete)**, horário no Relógio, só em dias de pregão) manda pelo OneSignal o contrato vigente de WIN e WDO, aviso de último pregão e os dados fortes do dia, abrindo `risco-diario.html#plano`.
- Para não criar mais uma etiqueta no OneSignal, a escolha vai na tag `leitura`: 0 nada, 1 só Leitura do Dia, 2 Leitura + Plano, 3 só Plano. O push da Leitura usa os valores 1 e 2.
- Quem ativou alertas antes desta mudança precisa abrir o painel de alertas e salvar de novo para receber o Plano.

## Fechamento do dia (Plano do Dia → Diário)

- As operações registradas no placar do Plano do Dia já são as do Diário de Trades e entram no IR do mês automaticamente (mesmo armazenamento, `lectnex-plano-v1`).
- O bloco **Fechamento do dia** (depois do pregão, ou quando há operações) mostra resultado, acerto e três regras: checklist completo, não operou depois de bater o limite de perda, não passou do máximo de operações. O trader dá uma nota de disciplina (1–5) e escreve a lição do dia; fica salvo em `days[data].close`.
- No Diário, **Disciplina do mês** mostra dias no plano, média de resultado nos dias no plano e fora dele, nota média e as últimas lições.

## Nomes das abas e home limpa (24/12/2026)

Mercado Hoje · WIN & WDO (futuros.html) · Agenda & Juros (macro.html) · Bolsa (acoes.html) · Ferramentas (ferramentas.html, desde 30/12/2026, no lugar da Academia).
A ordem e os nomes ficam em `NAV` (`assets/lectnex-core.js`); `cel` é o nome na barra de baixo do celular. O teste A/B "Laboratório × Aprender"
terminou em 01/12 e saiu do código. A home é `index.html` + `assets/lectnex-home.js` + `assets/lectnex-home.css`: o quadro do dia escolhe sozinho
entre pré-mercado, pregão e fechamento, e a Leitura, o último fechamento e a agenda já vêm no HTML (`scripts/home_estatica.py`).

## Resumo semanal do site (Telegram privado, domingo 11h07)

`coletor/resumo_site.py` (workflow "Resumo semanal do site"): visitantes, visitas e páginas mais vistas no Google Analytics,
cliques nos atalhos da página inicial (eventos `atalho_plano`, `atalho_diario`, `atalho_estudo`), inscritos e automações que
falharam na semana. Rodar à mão sem marcar "Enviar" só mostra o resumo no log.
Fora os posts e reels do Instagram, o Telegram privado recebe só: este resumo, o relatório do Google e o do teste do menu
(segundas), o resumo do dono e os alertas de falha. Avisos de entrega não vão para o Telegram.

## Busca, Ferramentas e o que saiu (30/12/2026)

- **Busca** (campo do topo, `/` ou Ctrl/Cmd+K): código em `assets/lectnex-core.js` (bloco BUSCA) e `.lx-b…` em `assets/lectnex.css`. Preços de `data/cotacoes.json`
  (ou do branch `ao-vivo`, a mais nova; o horário da cotação aparece no pé), mini gráfico de `data/acoes-dia.json` e a lista de ações e termos de `data/busca.json`
  (`python3 scripts/busca_indice.py`; roda no Coletor CVM). Página ou ferramenta nova entra em `CMD`.
- **Academia e Simulador de pregão saíram do site.** `laboratorio.html`, `simulador.html` e `fluxo.html` só redirecionam. As lições (`lectnex-academia.js`), o
  simulador e os robôs dele estão inteiros no branch `arquivo/academia-e-simulador`; para trazer algo de volta: `git checkout arquivo/academia-e-simulador -- <arquivo>`.
  Os pregões gravados continuam em `data/sim`.

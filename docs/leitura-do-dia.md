# Leitura do Dia — manual da tarefa automática

A seção "Leitura do Dia" (topo do Mercado Hoje, `index.html#leitura`) lê o arquivo `data/leitura.json`.
Uma tarefa agendada no Claude roda todos os dias às 7h40 (Brasília) — edição completa em dia de pregão e edição sem pregão nos fins de semana e feriados, pesquisa o cenário, escreve esse arquivo e publica na `main`.
Se o arquivo faltar, estiver inválido ou tiver mais de 4 dias, a seção simplesmente não aparece.

## Passo a passo da tarefa

1. **Dia de pregão?** Use a data de hoje em Brasília (America/Sao_Paulo). Veja `LX.agendaFixed` em `assets/lectnex-core.js`
   e a regra de feriados nacionais em `LX.isBusinessDay`.
   - **Dia de pregão** → edição completa: `"tipo": "pregao"`, com `termometro`.
   - **Sábado, domingo ou feriado da B3** → **edição sem pregão**: `"tipo": "sem-pregao"`, **sem** `termometro`, com
     `proximo_pregao` (data e o que esperar). Foque nas notícias das últimas ~24 horas que podem mexer na abertura do
     próximo pregão e na agenda desse dia. Se realmente não houver nada relevante, publique mesmo assim com 3 notícias
     de contexto e diga isso no resumo — nunca invente fato para preencher.
2. **Pesquise** (busca na web, fontes públicas e recentes — sempre do dia ou da noite anterior):
   - Fechamento de ontem e futuros de agora: S&P 500, Nasdaq, Treasury 10 anos, DXY, petróleo Brent, minério de ferro.
   - Ibovespa e dólar no fechamento de ontem.
   - Agenda de hoje no Brasil e nos EUA, com horário de Brasília (Copom, IPCA, payroll, CPI, falas do Fed/BCB, leilões do Tesouro).
   - Notícias que mexem com o Brasil: fiscal, política monetária, commodities, China. Selecione as 5 mais relevantes para `noticias`.
   Também confira `LX.agendaFixed` e os vencimentos (WIN: quarta mais próxima do dia 15 dos meses pares; WDO: 1º dia útil do mês).
   - **Antes do dado:** se `data/antes.json` tiver `"data"` igual a hoje e não tiver `"vazio": true`, é dia de evento forte
     com histórico de reação. Use os números desse arquivo (nunca estime): em um item do `resumo` ou no `por_que` do destaque
     da agenda, diga como o Ibovespa e o dólar reagiram nas últimas divulgações (`passadas`: data, surpresa, `win`/`wdo` em %
     nos 30 min seguintes). Com menos de 3 divulgações, avise que a amostra é pequena. O card completo já aparece no Mercado Hoje.
3. **Escreva `data/leitura.json`** no formato abaixo (UTF-8, JSON válido).
4. **Valide** a leitura: `python3 -c "import json;d=json.load(open('data/leitura.json'));assert d['data'] and d['tipo'] in ('pregao','sem-pregao') and 3<=len(d['resumo'])<=5 and len(d.get('noticias',[]))>=3"`.
5. **Atualize `data/calendario.json`** (formato na seção "Calendário" abaixo): eventos de hoje até os próximos 7 dias corridos que
   mexem com WIN, WDO ou DI. Preencha `resultado` dos eventos que já saíram (só com o número oficial). Remova eventos antigos.
   - **Esperado (`consenso`) dos eventos de hoje e de amanhã:** a aba Agenda & Juros mostra Saiu, Esperado e Anterior lado a lado. Procure a projeção
     antes de o dado sair, nesta ordem: Reuters, Broadcast, Valor ou Bloomberg; se nenhuma trouxer, FXStreet ou Investing. Uma fonte só por dado:
     depois de publicada, a projeção não muda de fonte. Não achou, deixe `null` (a página escreve "sem projeção").
   - **Próximas semanas (`data/agenda-futura.json`), às segundas-feiras:** confira as datas nos calendários oficiais (IBGE, BLS, Census, BEA, Fed, BCB),
     tire o que já passou e complete até 4 semanas à frente, com o mesmo formato e o mesmo `tipo` do calendário. É só para dado com data oficial marcada.
6. **Publique**: commit `leitura: AAAA-MM-DD` com **apenas** `data/leitura.json`, `data/calendario.json` e, às segundas, `data/agenda-futura.json`, na `main`, e push.

## Formato

```json
{
  "tipo": "pregao",
  "data": "2026-11-03",
  "gerado_em": "2026-11-03T07:45:00-03:00",
  "titulo": "Frase curta que resume o dia (até 70 caracteres)",
  "resumo": [
    "3 a 5 frases curtas, cada uma com um fato e o porquê dele importar para WIN/WDO/DI.",
    "..."
  ],
  "pontos": [
    { "titulo": "Petrobras lucra R$ 39,7 bi", "texto": "Maior peso do Ibovespa; teleconferência às 11h30 pode mexer no WIN." }
  ],
  "termometro": {
    "win": { "leitura": "bullish | neutro | bearish", "motivo": "Uma frase com o principal motivo." },
    "wdo": { "leitura": "bullish | neutro | bearish", "motivo": "Uma frase com o principal motivo." }
  },
  "destaques": [
    { "hora": "9h", "evento": "IPCA de outubro (IBGE)", "por_que": "Mexe nos vértices curtos do DI." }
  ],
  "exterior": [
    { "ativo": "S&P 500 fut.", "variacao": "+0,4%" },
    { "ativo": "DXY", "variacao": "−0,2%" }
  ],
  "noticias": [
    {
      "titulo": "Manchete reescrita de forma objetiva",
      "fonte": "Nome do veículo",
      "hora": "07h10",
      "url": "https://...",
      "por_que": "Uma frase: por que isso importa para quem opera WIN/WDO hoje.",
      "impacto": { "win": "alta | baixa | neutro", "wdo": "alta | baixa | neutro", "di": "alta | baixa | neutro" }
    }
  ],
  "fechamento": {
    "pregao": "2026-10-31",
    "dolar": { "valor": 5.3842, "variacao": -0.31, "fonte": "InfoMoney" }
  },
  "proximo_pregao": { "data": "2026-11-03", "o_que_esperar": "Só na edição sem pregão: 1–2 frases sobre o que pode pesar na abertura." },
  "fontes": [
    { "titulo": "Nome do veículo — título da matéria", "url": "https://..." }
  ]
}
```

- `tipo`: `pregao` ou `sem-pregao`.
- `pontos`: **exatamente 3**, os três fatos que mais importam para o pregão de hoje (não recapitule o pregão anterior). Aparecem na primeira tela do site, no bloco "O que importa hoje". `titulo` com até 45 caracteres, só o fato; `texto` com até 110 caracteres, dizendo por que mexe em WIN, WDO ou DI. Sem viés de compra ou venda. Na edição sem pregão, use os três pontos do que esperar no próximo pregão.
- `termometro.*.leitura` é o **viés do dia para o preço** do ativo: no WDO, `bullish` = dólar tende a subir. Não use na edição sem pregão.
- `fechamento`: o fechamento do **último pregão** (`pregao` = data desse pregão, AAAA-MM-DD). `dolar.valor` é o dólar à vista
  com 4 casas (ex.: 5.6592), `dolar.variacao` a variação do dia em % (número com sinal, ex.: -0.31) e `dolar.fonte` o veículo
  (InfoMoney ou Valor; ver "Fontes"). Use exatamente o número que aparece no `resumo`. O site usa esse valor como fechamento
  oficial do dólar no Mercado Hoje, em "O que mexeu" e no PRO (scripts/dolar_oficial.py). Sem número confiável, omita o campo
  (nunca estime): o site segue com a cotação do Yahoo das 16h55.
- `proximo_pregao`: obrigatório na edição sem pregão; omita em dia de pregão.
- `destaques`: na edição sem pregão, use a agenda do próximo pregão (com o dia na `hora`, ex.: `ter 9h`).
- `exterior`: use `+` ou `−` no início da variação; até 6 itens. Pode ficar vazio se não houver dado confiável.
- `destaques`: até 4, em ordem de horário.
- `noticias`: as 5 notícias (máx. 6) das últimas ~18 horas que mais mexem com WIN, WDO e DI. Prefira fatos (decisões, dados, números) a opinião. `impacto` = direção provável do preço do ativo por causa daquela notícia; omita o ativo se não houver efeito claro. A `url` precisa ser o link real da matéria que você abriu.
- `fontes`: 2 a 6 links reais que você abriu.

## Fontes

- **Fechamento do último pregão (uma fonte só, sempre a mesma):** Ibovespa pelo número oficial da B3 (b3.com.br) ou, na falta,
  pelo InfoMoney/Valor citando a B3; dólar à vista pelo fechamento do InfoMoney ou Valor (e a PTAX pelo Banco Central). Se a
  edição anterior já trouxe o fechamento do mesmo pregão, **repita os mesmos números** em vez de buscar de outra fonte.
- **Dados oficiais:** IBGE, Banco Central (BCB), Tesouro Nacional, BLS, BEA, Federal Reserve, ISM. Prefira o comunicado oficial.
- **Notícias, nesta ordem de preferência:** Valor Econômico, InfoMoney, Reuters, Bloomberg Línea, Folha, Estadão, O Globo,
  CNN Brasil, CNBC, Agência Brasil, Broadcast; no exterior, Reuters, Bloomberg, CNBC, AP, Financial Times, WSJ.
- **Evite** veículos com linha política declarada (de qualquer lado) e sites de opinião ou agregadores sem apuração própria.
  Se um fato só aparecer neles, procure a confirmação em um veículo da lista; sem confirmação, deixe de fora.
- Fato relevante com fonte única ou anônima (ex.: "autoridades disseram"): atribua sempre ("segundo a Reuters, …") e não o coloque
  sozinho no título.

## Regras de conteúdo

- Português do Brasil, direto, para quem opera mini índice e mini dólar.
- **Educacional**: descreva cenário e riscos; nunca diga "compre", "venda", preço-alvo ou ponto de entrada.
- Só fatos verificados nas fontes do dia; se não encontrou um dado, deixe de fora em vez de estimar.
- **Termômetro (dia de pregão).** Antes de escrever, leia `data/sinais.json` (gerado às 7h25: S&P 500 futuro, EWZ, DXY, Brent,
  VIX e um sinal quantitativo para WIN e WDO). Use esses números (só se `"data"` for hoje) junto com a agenda e as notícias:
  - **Escolha um lado** (`bullish` ou `bearish`) sempre que houver um vetor dominante. O `motivo` cita os números que sustentam a
    leitura, por exemplo: "S&P futuro +0,6% e DXY −0,3% antes da abertura; agenda local fraca".
  - **`neutro` só em dois casos:** (1) o sinal quantitativo é neutro E não há evento forte antes das 12h; ou (2) há um conflito
    claro e explicado no `motivo` (ex.: "futuros em alta, mas payroll às 10h30 pode inverter"). Neutro acerta só se o ativo fechar
    dentro da faixa: ±0,7% no WIN e ±0,4% no WDO. Em dia de Copom, payroll, CPI ou IPCA o mercado costuma sair dessa faixa.
  - Se a sua leitura **discordar** do sinal quantitativo, diga por quê no `motivo` (ex.: "apesar do exterior positivo, o fiscal pesa").
  - O placar público (lectnex.com.br/placar) confere cada leitura no fechamento, com acertos e erros.

## Calendário (`data/calendario.json`)

Usado pelo painel "Calendário que mexe no WIN e WDO" no Mercado Hoje. Só eventos relevantes para mini índice, mini dólar e DI
(Copom e ata, IPCA/IPCA-15, PIB, varejo, produção industrial, CAGED, fiscal/leilões do Tesouro relevantes; EUA: payroll, CPI, PCE,
FOMC e falas do Fed, ISM, PIB; China: PMIs e dados de atividade; Europa: BCE e inflação). Feriados da B3 e vencimentos também entram.

```json
{
  "atualizado_em": "2026-11-03T07:45:00-03:00",
  "eventos": [
    {
      "data": "2026-11-06",
      "hora": "10h30",
      "pais": "US",
      "evento": "Payroll — criação de vagas (out)",
      "importancia": 3,
      "anterior": "180 mil",
      "consenso": "150 mil",
      "resultado": null,
      "impacto": { "wdo": "volatil", "di": "volatil" },
      "nota": "Emprego forte tende a fortalecer o dólar global.",
      "tipo": "payroll",
      "surpresa": null
    }
  ]
}
```

- `hora` em horário de **Brasília** (atenção ao horário de verão americano). `pais`: BR, US, CN, EU, JP, UK.
- `importancia`: 1 (baixo) a 3 (alto). `impacto` por ativo (`win`, `wdo`, `di`): `alta`, `baixa`, `neutro` ou `volatil` (direção depende do resultado).
- `anterior`, `consenso` e `resultado`: só valores confirmados em fonte; se não souber, `null`. Nunca estime número.
- De 8 a 25 eventos no total; ordem cronológica.
- `surpresa` (só depois que o `resultado` sai): `{"direcao": "acima" | "abaixo", "reacao": "1 frase sobre a reação típica de WIN/WDO/DI"}`
  quando o resultado ficar claramente fora do consenso (ex.: IPCA ≥ 0,1 p.p., payroll ≥ 50 mil, PMI ≥ 1 ponto, decisão de juros diferente do esperado);
  senão `null`. Eventos do dia com surpresa aparecem num alerta no topo do Mercado Hoje. A `reacao` descreve o padrão típico, nunca recomenda operação.

## Meio do pregão e Fechamento (`data/edicoes.json`)

Em dia de pregão a home tem três edições: a Leitura do Dia (manhã), o **Meio do pregão** (13h) e o **Fechamento** (19h40). A mais nova fica
no topo, e os botões voltam às anteriores do mesmo dia. As duas novas são curtas, para ler em um minuto.

- **Quem escreve:** "Resultados do calendário", na rodada das **12h40** (Meio do pregão), e "Resultados da noite", na das **19h20**
  (Fechamento). A das **16h40** não escreve edição. A das **21h20** só escreve o Fechamento se ele não saiu, ou atualiza o que saiu
  quando houve decisão do Copom ou do Fed depois da rodada das 19h20.
- **Só em dia de pregão** (`LX.isBusinessDay`: fora fim de semana, feriado da B3, 24/12 e 31/12). Nos outros dias não toque no arquivo.
- **Sai mesmo sem evento na agenda.** Dia parado também é notícia: diga que o pregão está de lado.
- **`data/leitura.json` continua como está.** Ele é o registro da manhã e dispara e-mail, story e Telegram.

```json
{
  "data": "2026-12-29",
  "meio": {
    "gerado_em": "2026-12-29T12:52:00-03:00",
    "titulo": "Ibovespa sobe 0,6% com Petrobras e bancos; desemprego fica em 5%",
    "pontos": [
      { "titulo": "Desemprego de 5,0%, como o esperado", "texto": "O dado mantém a pressão sobre o BC, e as taxas dos DIs sobem com os juros dos EUA." }
    ],
    "fontes": [ { "titulo": "Folha: Magazine Luiza nega acordo com JD.com", "url": "https://..." } ]
  },
  "fechamento": { "mesmo formato": "..." }
}
```

- `data`: o dia de hoje em Brasília. **Se o arquivo for de outro dia, comece do zero** (só `data` e a sua edição). Se for de hoje, mude só
  a sua edição e mantenha a outra igual. Não crie outros campos.
- `gerado_em`: a hora em que você escreve, com `-03:00`.
- `titulo`: de 15 a 80 letras, o fato principal do dia até ali. `pontos`: **exatamente 3**, com `titulo` até 45 letras (no celular só ele
  aparece) e `texto` até 110. `fontes`: de 2 a 6 páginas que você abriu.
- **Meio do pregão:** dois pontos do que já aconteceu (dado que saiu, ação ou assunto que mexeu) e um do que ainda falta hoje, com a hora.
- **Fechamento:** dois pontos de como o dia terminou e por quê, e um do próximo pregão, com o dia e a hora do que sai.
- **Números iguais aos do quadro ao lado.** Meio do pregão: Ibovespa e dólar de
  `https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/noticias-agora.json` (`mercado`: último ponto contra `anterior`), sem
  casas demais, porque o quadro continua andando ("sobe 0,6%"). Fechamento: `data/dias/AAAA-MM-DD.json` de hoje (o robô grava perto das 19h10),
  `data/amplitude.json` (quantas ações subiram) e
  `https://raw.githubusercontent.com/Antenornonato7/lectnex/ao-vivo/cotacoes.json` (cópia de reserva: `data/cotacoes.json`). **Ação citada no
  Fechamento vai com o preço do leilão de fechamento:** só use a cotação com `hora` a partir das 18h (17h no horário de verão dos EUA) e confirme
  em uma notícia. Em 29/12 a MGLU3 estava em −20,16% às 17h46 e fechou em −19,76%. Se o arquivo do dia ainda não existir, faça `git pull` de novo por
  até 10 minutos; sem ele, use só o que você confirmar e deixe o número de fora. O dólar do quadro é provisório até a Leitura seguinte:
  se citar o valor, use o do arquivo.
- Valem as **Regras de conteúdo** e as **Fontes** deste manual: nada de compra, venda, preço-alvo, nem placar de acerto. A causa vai
  atribuída ("segundo o Valor") quando só um veículo a dá. O termômetro da manhã não é comentado.
- **Antes do commit:** `python3 scripts/valida_edicoes.py meio` (ou `fechamento`). Ele confere data, hora, tamanhos, fontes e se o número
  bate com o quadro. Commit só de `data/edicoes.json`, com a mensagem `edicao: AAAA-MM-DD meio` ou `edicao: AAAA-MM-DD fechamento`.
- **Se não der para escrever:** não publique nada. Às 14h o botão do Meio do pregão some e a Leitura segue no topo; às 20h a home monta
  sozinha um Fechamento só com os números. Se nenhuma edição sair por 6 dias, a home para de anunciar os horários.

O workflow "Arquivo da Leitura" guarda cada dia em `data/edicoes/AAAA-MM-DD.json` e põe as edições na página do dia
(`leitura/AAAA-MM-DD.html#meio` e `#fechamento`). Nada disso manda e-mail, story ou Telegram.

## Rodadas de resultado (dias úteis)

Além da edição das 7h40, a tarefa "Resultados do calendário" roda às 12h40 e às 16h40 (Brasília) nos dias úteis.
A tarefa "Resultados da noite" roda às 19h20 e às 21h20 só para o item 1 (eventos depois das 17h, como Copom e FOMC), e às 21h45
um robô confere se ficou algum evento forte sem resultado e avisa o dono.
Ela faz duas coisas, nesta ordem:

1. **Calendário** — em `data/calendario.json`, preenche `resultado` e `surpresa` dos eventos de hoje que já saíram (número oficial
   da fonte primária ou de veículo confiável) e publica com o commit `calendario: AAAA-MM-DD HHhMM`.
2. **Atualização de notícias** — em `data/leitura.json` (só se a `data` for de hoje), acrescenta um item ao fim da lista
   `atualizacoes` e publica com o commit `leitura: atualização AAAA-MM-DD HHhMM`:

   ```json
   "atualizacoes": [
     { "hora": "12h40", "resumo": "Opcional: 1 frase sobre o que mudou desde a manhã.",
       "noticias": [ { "titulo": "...", "fonte": "...", "hora": "11h50", "url": "https://...", "por_que": "...", "impacto": { "win": "alta" } } ] }
   ]
   ```

   - De 1 a 4 notícias **novas** (publicadas depois da edição da manhã ou da atualização anterior), no mesmo formato e com as mesmas
     regras de fontes de `noticias`. Não repita notícia que já está na edição da manhã ou numa atualização anterior.
   - `resumo` só quando algo realmente mudou o cenário (ex.: dado com surpresa, decisão, fala relevante); senão omita.
   - **Não mexa em mais nada** da Leitura (título, resumo, termômetro, destaques, notícias da manhã): o texto da manhã fica como
     registro do que foi dito antes da abertura. Sem notícia nova relevante, não publique atualização.
   - Essa mudança atualiza só o site e o arquivo: e-mail e Telegram saem uma vez por dia, na edição da manhã.
   - Valide antes de publicar: `python3 -c "import json;d=json.load(open('data/leitura.json'));u=d.get('atualizacoes',[]);assert all(x.get('hora') and 1<=len(x.get('noticias',[]))<=4 for x in u)"`.
- `tipo`: identificador fixo do indicador, igual em todas as edições (alimenta a "reação histórica"). Use estes quando couber:
  `payroll`, `desemprego-eua`, `salario-eua`, `cpi-eua`, `pce-eua`, `pib-eua`, `ism-industrial`, `ism-servicos`, `jolts`, `adp`,
  `seguro-desemprego`, `fomc`, `ipca`, `ipca-15`, `pib-brasil`, `copom`, `ata-copom`, `caged`, `varejo-brasil`, `producao-industrial`,
  `pmi-china`, `cpi-china`, `bce`, `inflacao-zona-euro`, `boe`. Para outros, crie um identificador curto em minúsculas com hífens e repita sempre o mesmo.

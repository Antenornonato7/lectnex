# Formatos de janeiro/2027 (amostras para aprovação)

Tudo aqui é amostra: apague esta pasta `amostras/` antes do merge.

| Formato | Script | Onde entra na semana | Ideia de formato (referência) |
|---|---|---|---|
| Carrossel "Mapa do ano" (3 lâminas 1080×1350) | `scripts/carrossel_mapa.py` | 1ª segunda-feira do mês, no lugar do "Ranking da semana" (em janeiro: o ano de 2026 fechado; nos outros meses, o ano até o mês anterior) | Data Insights do Our World in Data (título-conclusão + um gráfico só) e estudos de carrossel que mostram que carrossel é o formato mais salvo |
| Reel "O número" (1080×1920, 13,6 s) | `scripts/reel_numero.py --tipo ano\|selic\|dia` | quarta-feira (tipo `dia`: o maior movimento do pregão anterior); `selic` na semana do Copom (27/01); `ano` no começo do mês | Legenda embutida no terço central em blocos de 2 a 4 s; linguagem direta do BC Sincero (Banco Central) |

- Moldura de janeiro: régua de marcações no topo (eixo de gráfico); no Reel ela se enche de teal e serve de barra de progresso.
  Rótulo em JetBrains Mono com o ponto laranja, título-conclusão em InterDisplay com a palavra-chave em teal.
- Trilha do mês: `marimba` (96 BPM, pentatônica maior de Ré, chocalho e baixo redondo) em `scripts/trilha.py`, `ESTILO_DO_MES['2027-01']`.
  Dias de movimento forte continuam com `tensao` (estilo_do_dia).
- Amostras no Telegram: "Reel agora" com `tipo=amostras` e `--ref redes/formatos-2027-01` (roda `scripts/amostras_do_mes.py`).

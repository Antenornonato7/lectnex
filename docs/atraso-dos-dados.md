# Atraso dos dados: de onde vem cada preço e por que o ritmo é este

Escrito em 30/12/2026. Horários de Brasília.

| Dado | Fonte | Atraso na fonte | O site busca | Caminho até a tela |
|---|---|---|---|---|
| Ibovespa (barras de 5 min) | Yahoo Finance | 15 min | a cada 2,5 min | `coletor/noticias.py` → branch `ao-vivo` |
| Ibovespa e 41 ações | Yahoo Finance | 15 min | a cada 15 min | `coletor/cotacoes.py` → `coletor/ao_vivo.py` → branch `ao-vivo` (reserva em `data/`) |
| WIN, WDO e DI | gráfico do TradingView | 15 min | sozinho | widget |
| Dólar à vista | Yahoo e AwesomeAPI | até 1 min | 2,5 min e 30 s | branch `ao-vivo` e navegador |
| Reação aos dados do dia | conta do site | 30 min depois do dado + 15 min da fonte | a cada 2,5 min | `coletor/reacao_dia.py` → `mercado.dados` |
| Número do Novo Caged | Ministério do Trabalho e Emprego (gov.br) | 11 a 13 min depois do anúncio (30/11 e 30/12/2026) | a cada 2,5 min, só em dia de Caged | `coletor/caged.py` → `resultados`, até o calendário trazer o resultado |
| Número do IPCA | IBGE (API do SIDRA, tabela 1737) | na hora marcada, 9h; em fev/2021 a API atrasou 1h45 (IPCA-15) | a cada 2,5 min, só em dia de IPCA e a partir das 9h | `coletor/ipca.py` → `resultados`, até o calendário trazer o resultado |
| Termômetro (carteira do Ibovespa) | Yahoo Finance | 15 min | a cada hora | `data/amplitude.json` |

O branch `ao-vivo` é lido por raw.githubusercontent.com, que guarda cada arquivo por até 5 min. Esse tempo soma ao da tabela.

## Regras que definem o ritmo

- **Nada da B3 com menos de 15 min.** Para a B3, preço com menos de 15 min é tempo real, que em página aberta tem outra licença. `coletor/ao_vivo.py`
  confere a cotação mais nova antes de publicar.
- **Ações de 15 em 15 min.** É o intervalo do que a política da B3 chama de "Atraso Snapshot" (foto com atraso, atualizada a cada 15 min ou mais).
  Mais curto que isso é "Atraso Contínuo", outra categoria.
- **brapi:** plano grátis com limite mensal. Só entra de reserva para o preço na primeira rodada de cada hora.

Fontes: Política de Consumo de Market Data B3 V1.2.1 (glossário e item 3.3.2) e Política Comercial de Market Data B3, na página
"Política comercial e contratos" do site da B3. A versão muda todo ano: confira antes de mexer no ritmo.

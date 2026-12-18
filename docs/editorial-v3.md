# Lectnex Editorial v3 — direção criativa (ChatGPT) e validação

Conceito: **"Lectnex · A notícia que move o mercado"** — portal editorial do trader de WIN, WDO e DI primeiro; ferramentas depois.

## Decisões (17/12/2026)
- Tema claro (Daylight, #FFFFFF) padrão no site público; escuro (Midnight) por escolha. PRO intocado.
- Source Serif 4 nas manchetes · Inter nos textos · JetBrains Mono nos dados. Tokens `--ed-*` em `assets/lectnex.css`.
- Grid 12 col. (1280 px, gutter 24): manchete 5 · secundárias 3 · Pregão Hoje 4.
- Manchete por relevância (não só pela variação); fixação manual em `data/destaque.json`.
- Reação = "movimento observado depois da notícia", nunca causa. Ibovespa ≠ WIN, dólar comercial ≠ WDO.
- Nota do Antenor só com texto dele (`data/notas.json`). Plantão sem "AO VIVO" e sem verde/vermelho no dado.
- Mais lidas só com métricas reais. Nada de foto ou texto de terceiros.

## Validação em produção (18/12/2026): aprovada no desktop, nota 8,8/10
Checklist v3.1:
- P0 estado da B3 único em toda a página (topo dizia FECHADO e o bloco dizia Pré-abertura); "Depois na agenda" → "Outros eventos da agenda", importância separada da ordem cronológica.
- P1 curadoria: priorizar manchetes em português (título traduzido e identificado, ou indicação de idioma); reduzir repetição entre regiões (temas priorizam o que ainda não apareceu); secundárias de categorias diferentes; pesos 30% relevância WIN/WDO/DI, 25% importância, 20% atualidade, 15% fonte, 10% diversidade.
- P1 tipografia: secundárias 24/29; temáticas 21/27; terceira secundária opcional 20/25 quando houver espaço e conteúdo.
- P1 gráfico: área 180–200 px (celular 150–180), textos 11–12 px efetivos, linha 2 px, publicação 1,5 px tracejada, marcador r=4, faixa 8%, padding 12, legenda Inter 12/18; eixo com início, publicação e fim da janela; série preferencial pela categoria (Dólar → USD/BRL, Bolsa → Ibovespa…).
- P1 vídeos: capas 16:9 próprias ou vertical 9:16 com largura máx. 260 px (celular 280), título 20/25, ícone de play 48/44.
- P1 alinhar margens do cabeçalho com o conteúdo editorial.
- P2 HTML estático da manchete; histórico das notas; métricas reais; página Sobre com o fundador.

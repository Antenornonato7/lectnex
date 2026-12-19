# Capas dos reels (série Lex e Tio Beto)

Estilo da série (pedido do Antenor em 18/12/2026, inspirado na Aegis): quadro limpo do próprio vídeo, filete no topo
"Nº XX ——— LEX E TIO BETO", título em Anton creme (2 linhas, sem palavra sozinha), palavra final a pincel
(Permanent Marker, teal #00B4A2), rodapé com logo LECTNEX e o tema. Textos dentro da faixa central 1080×1440 (o grid
do Instagram corta 9:16 para 3:4).

Como gerar:
1. Tire um quadro limpo do vídeo (logo após um corte de cena, antes da legenda aparecer) e salve aqui como `<slug>.jpg` (1080×1920).
2. Edite a lista EPS em `gerar.py` (slug, Nº, linhas separadas por `|`, palavra a pincel, tema) e rode `python3 gerar.py`.
3. Renderize: `node rcapa.cjs` (Playwright; cria `out/capa-<slug>.png`). Olhe a imagem.
4. Salve como `social/<pasta>/capa-reel.jpg` (JPEG ~92). O publicador (pacote_social.py → instagram.py) manda a capa
   para o Instagram (cover_url) e o Facebook (miniatura). No YouTube Studio: Miniatura → Enviar arquivo.

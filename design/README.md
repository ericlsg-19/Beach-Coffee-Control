# Design

Arquivos finais entregues, guardados aqui para não depender de uma conversa.

| Pasta | O que tem |
|---|---|
| `print/` | Cartão 10x15 (PDF para gráfica e PNG): Island DAO Coffee Bag 10 USDC, QR para `/pay` (abre pela câmera). |
| `sticker/` | Adesivo do pacote Island DAO Edition, 80x110 mm (PDF com sangria, PNG, mockup). Para o pacote stand-up 17 × 24 cm (+4 cm de base): etiqueta de 105 × 145 mm: arte para a gráfica em `beach-coffee-sticker-island-105x145-bleed.pdf` (111 × 151 mm, 3 mm de sangria; PNG 300 dpi ao lado, gerados por `templates/sticker-print.mjs` e `templates/sticker-pdf-boxes.py` a partir de `templates/sticker-island-105x145.html`; o PDF tem TrimBox marcando o corte) e mockup em `mockup-pacote-17x24.png` (`templates/bag-17x24-mockup.mjs`). Rótulo neutro "Café especial" (sem Island DAO, para a loja da página principal): `beach-coffee-sticker-cafe-especial-80x110.png` e `bag-mockup-neutral-transparent.png`, gerados por `templates/bag-neutral.mjs` (prévia de tela; para a gráfica, gerar o PDF com sangria como o do Island DAO). |
| `shirt/` | Camiseta: frente BEACH COFFEE CO. (SVG bege e marrom), costas Hebrews 6:19 (PNG bege e marrom), mockup. Foto de produto feita em código (`templates/shirt-product.mjs`, sem IA): camiseta escura com estampa bege, frente e costas em manequim invisível, fundo de estúdio, em `product-espresso.png` e `product-verde.png` (16:9) e `product-*-card.png` (4:5; a verde está na loja da página principal). |
| `logo/` | Logo badge (SVG/PNG redondo e quadrado) e o logo original. |
| `social/` | Posts do X: resumo da semana, resumo de 27/10, pedido pelo Telegram, edição especial na Vila; imagem "how to order" do bot. Textos dos posts em `social/posts.md`. |
| `hackathon/` | Formulário **Add your project** da Island DAO V5: respostas de cada campo (`README.md`), logo quadrado e banner 16:9. Gerados por `templates/project-banner.mjs`. |
| `banner/` | Banner "Scan to order" para deixar no notebook: QR para o bot (@BeachCoffeeIslandBot). `order-banner.html` (abrir no navegador em tela cheia, F11; se ajusta a qualquer tela) e `order-banner.png` (3200x1800). Gerado por `templates/order-banner.mjs`. |
| `deck/` | Deck do pitch (6 slides), cópia do artifact https://claude.ai/artifact/RUnS6FtZHQ3U3VDCtxgbKS. As imagens apontam para os arquivos guardados no artifact (`/_blob/…`). |
| `video/` | Vídeo de demo do mini app num celular (1080 × 1920, ~35 s): bebida → leite → confirmar → gorjeta em USDC → aviso de pronto. `beach-coffee-demo.mp4`, gerado por `demo-video.mjs` com o mini app de verdade e a API simulada no navegador. |
| `screenshots/` | Telas do mini app, do painel e do fluxo de gorjeta/pacote (para o deck). |
| `templates/` | HTML editável do cartão, do adesivo e dos resumos do X. Para gerar o PNG: `NODE_PATH=$(npm root -g) node render-x.js` (Playwright), ajustando o nome do arquivo. |

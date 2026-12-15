# Páginas de produtos avulsos da Apogee

A página de exemplo fica em `/produtos/sua-equipe-de-funcionarios-ia` no projeto `make-it-fly-current`. O título foi definido pelo responsável. O curso custa R$ 97,00 em pagamento único, sem Stripe Tax. As inscrições ficam fechadas até o envio das aulas e a validação do acesso.

O curso independente da Apogee usa o [Grok Bot](https://grok.com/product/bot), da [SpaceX Super Intelligence](https://spacexsi.com/). O projeto propõe criar três assistentes para pesquisar a [cápsula Dragon da SpaceX](https://www.spacex.com/vehicles/dragon), escrever um boletim e responder aos leitores. Antes de abrir as vendas, confira os requisitos de acesso no [guia oficial](https://docs.grok.com/grok-bot/get-started).

## Como preparar outra página

1. Em `content/products.ts`, copie a ficha `aiTeam` para uma nova constante do tipo `Product`. Escolha um `slug` exclusivo em letras minúsculas, números e hífens. Acrescente a constante ao array `products`.
2. Revise nome, categoria, tema, descrição, botão e os quatro destaques. O campo `emphasis` indica a segunda parte do título.
3. A capa (`cover`) e a imagem de apoio (`about.illustration`) são opcionais. Se usadas, coloque-as em `public/images/produtos/` e descreva a imagem de apoio em `about.alt`. A capa aparece no compartilhamento e como fundo no tema padrão. Sem imagem de apoio, a apresentação distribui o título e o texto em duas colunas no computador.
4. Preencha a apresentação, os tópicos, as dúvidas e a oferta. Ajuste os totais de módulos também nos destaques e nos itens incluídos. Omita `sample` para esconder a prévia ou inclua um ou mais passos. Cada `example` pode ser copiado pelo visitante.
5. Para exibir referências, preencha `references` com o texto de cada link em `label` e seu endereço HTTPS em `url`. Omita o campo para produtos sem referências.
6. Rode `npm run dev` e confira `/produtos/<slug>` no computador e no celular. Um endereço fora do catálogo retorna 404.

A rota fica fora do sitemap e pede aos buscadores que não a indexem. A página fica acessível a quem tiver o endereço se a versão for publicada. Revise o conteúdo antes de publicar.

## Visual e demonstração

Omitir `theme` e `demo` preserva a apresentação padrão da Apogee. Use `theme: "bot"` para a apresentação clara inspirada nas páginas do [Grok](https://grok.com/product/grok) e do [Grok Bot](https://grok.com/product/bot).

Em `demo.team`, descreva as três funções. Cada bot tem nome (`name`), saudação (`greeting`), pedido (`request`) e resposta (`reply`). As conversas são exemplos locais e não enviam dados ao Grok. Se todos os bots tiverem descrição (`summary`), destaque (`headline`) e complemento (`detail`), a página também mostra cartões que levam à conversa de cada um. Omitir `demo` esconde as conversas e os cartões.

## Compra única

O campo `offer.announcedPriceInCents` permite comunicar o preço com as vendas fechadas. Sem `offer.checkout`, o botão de interesse prepara uma mensagem no aplicativo de e-mail do visitante para `contato@apogee.community`. O visitante decide se vai enviá-la. A página não guarda contatos.

Para vender, informe em `offer.checkout` o valor inteiro em centavos no campo `priceInCents` e o link HTTPS de pagamento único no campo `url`. Confira se o valor, o produto e as condições de entrega correspondem ao checkout. A página encaminha o comprador ao provedor. A confirmação do pagamento e a entrega do produto dependem da operação configurada com o provedor. Não há alteração na assinatura da comunidade nem nos direitos do Radar.

## Validação local em 14/12/2026

Base `69294c58cf4f9e455aed3892d0048d8bd2c5e4bd`. Comandos executados em `make-it-fly-current`.

- `npm ci` com cache em diretório temporário, `npm run typegen`, `npm run typecheck` e `npm run build` concluídos.
- `npm run lint` sem erros. Um aviso preexistente sobre o uso de `img` em `components/gallery/gallery-admin.tsx`.
- `npm test` passou nos 827 testes após incluir a rota na lista esperada em `tests/deployment-isolation.test.mjs`. A cobertura inclui a página de interesse e outro produto com checkout fictício.
- O servidor do pacote standalone foi exercitado em loopback com Playwright e Chromium. A navegação, imagens, seções expansíveis, abertura da prévia, Escape e retorno do foco passaram em 15 larguras de 320 a 1920 pixels. Os três passos da prévia foram conferidos a 320 e 1440 pixels. A rota ausente respondeu com HTTP 404.

### Revisão do Grok Bot sobre a base local `7dd51e4`

- `npm run build` e `node_modules/.bin/eslint components/products content/products.ts tests/product-sales.test.mjs` concluídos sem erros. Os seis casos de `node --test tests/product-sales.test.mjs` passaram, assim como os 829 testes de `npm test`.
- Com Playwright e Chromium, a versão local passou novamente nas 15 larguras. A página avulsa em HTML foi verificada em seis larguras. A seleção por cartão, a troca entre os bots, as referências e a prévia foram conferidas em ambas as versões a 320 e 1440 pixels. A cópia e a alternativa manual foram verificadas com a área de transferência simulada.
- A exportação do modelo editável foi exercitada a 320, 390 e 1340 pixels, com troca de visual, edição dos bots, referências, imagens e pagamento de exemplo. A demonstração usa respostas predefinidas. A execução dos exercícios em uma conta do Grok Bot não foi testada.

### Remoção da imagem sobre a base local `9919eb4`

O exemplo do Grok Bot ficou sem capa de compartilhamento e sem imagem de apoio. Passaram os seis testes de `node --test tests/product-sales.test.mjs`, `npm run typecheck` e `node_modules/.bin/eslint components/products app/produtos content/products.ts tests/product-sales.test.mjs`. Conferimos o HTML em seis larguras de 320 a 1440 pixels e testamos adicionar e retirar imagens no editor a 320, 390 e 1340 pixels. Os dois arquivos HTML exportados não contêm a imagem removida.

Não houve publicação, cobrança, envio de e-mail ou alteração de banco de dados.

### Preço e aviso de abertura

O teste da oferta agora verifica o valor de R$ 97,00, o botão de aviso por e-mail e a ausência de checkout. Os testes locais descritos acima são anteriores a essa mudança. O ambiente de execução ficou indisponível durante a revisão do preço.

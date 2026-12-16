# Páginas de produtos avulsos da Apogee

A página de exemplo fica em `/produtos/sua-equipe-de-funcionarios-ia` no projeto `make-it-fly-current`. O título foi definido pelo responsável. O curso custa R$ 97,00 em pagamento único, sem Stripe Tax. As inscrições permanecem fechadas até uma autorização comercial própria.

O curso independente da Apogee usa o [Grok Bot](https://grok.com/product/bot), da [SpaceX Super Intelligence](https://spacexsi.com/). A oferta de teste inclui três módulos escritos do Capítulo 2, 40 práticas, simulações e 27 agentes. O roteiro de 19 vídeos não é uma entrega disponível. A prévia ensina a testar a triagem de e-mails. As demonstrações ilustram patrocínios, conteúdo e e-mail. A assinatura do Grok é separada. Ao revisar a oferta, confirme o [plano de entrada com Grok Bot](https://docs.grok.com/x-subscription/grok-bot) e o [preço mensal oficial](https://docs.grok.com/x-subscription/pricing). Antes de abrir as vendas, confira os requisitos de acesso no [guia oficial](https://docs.grok.com/grok-bot/get-started).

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

Para outros produtos, `offer.checkout` recebe o preço em centavos em `priceInCents` e o endereço HTTPS de pagamento único em `url`. Cada produto precisa de seu próprio processo de entrega. A integração abaixo atende somente ao curso de Grok Bot.

## Curso de Grok Bot

Consulte o [guia de envio, armazenamento privado, migração e recuperação](curso-avulso-operacao.md). O painel administrativo permite preparar e revisar os arquivos com o checkout desligado. O comprador depende da integração configurada e da comprovação do direito.

Consulte a [validação isolada de compra, e-mail, acesso e reembolso](curso-avulso-sandbox-20261215.md) de 15/12/2026. O pacote fictício só funciona no ensaio local. As inscrições continuam fechadas.

A página pública é `https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia`. A área do aluno fica em `/membros/cursos/sua-equipe-de-funcionarios-ia`. Sem `STRIPE_GROK_PAYMENT_LINK_ID`, a área do curso fica indisponível para alunos e a integração ignora eventos sem consultar a tabela nova. Isso permite publicar a página de interesse separadamente.

### Preparação para a abertura

1. Manter a oferta pública sem checkout até aprovar o escopo do conteúdo e validar a compra. Antes de abrir, incluir o material na área protegida e verificar o direito de acesso no servidor a cada aula e arquivo. Guardar material pago fora de `public/`.
2. Conferir o catálogo Stripe da Apogee antes de cadastrar o produto para evitar duplicatas. Usar “Sua equipe de funcionários IA”, preço único de 9700 centavos em BRL, sem Stripe Tax. O cadastro do produto por si só não abre as vendas.
3. Com autorização para o banco de destino, reconciliar o histórico Drizzle até `0031` e o SQL avulso `0032_member_activity.sql` com a base de destino. A migração do curso da PR #239 foi reservada como `0033_course_purchase.sql` nesta versão, fora do journal, pois o número 0023 já está em uso. Validar sua aplicação separadamente antes de abrir as vendas. O deploy da página não executa migrações.
4. Testar primeiro em ambiente isolado. Configurar `STRIPE_GROK_PRODUCT_ID`, `STRIPE_GROK_PRICE_ID` e `STRIPE_GROK_PAYMENT_LINK_ID` no mesmo modo da chave Stripe. O link deve vender uma unidade pelo valor exato em reais, sem conversão, descontos ou imposto automático. Conferir `BETTER_AUTH_URL` e o envio transacional de membros pelo Resend.
5. Conferir a assinatura do webhook em `https://www.apogee.community/api/stripe/webhook` e os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.created` e `charge.dispute.closed`. Validar uma compra de teste, entrega do e-mail, cadastro, verificação e acesso às aulas.
6. A oferta do curso busca o link pelo ID e confere na Stripe a quantidade, o preço, o produto, o ambiente, o redirecionamento para a sala e a disponibilidade do envio transacional. No modo real, o produto precisa de `metadata.course_slug=sua-equipe-de-funcionarios-ia`. Somente com autorização de abertura usar `STRIPE_GROK_SALES_ENABLED=true` e o link do ambiente correspondente. Para pausar vendas futuras, desligar a variável e desativar o link na Stripe. Manter os identificadores e o webhook para atender compradores e processar estornos.

### Pagamento e acesso

A Stripe confirma o pagamento por webhook assinado. O servidor consulta a sessão, o item e a captura na Stripe antes de registrar a compra. O vínculo exige uma conta sem bloqueio com o mesmo e-mail verificado. O aluno encontra “Meu curso” na página inicial da comunidade e mantém as funcionalidades gratuitas. A compra libera somente os três módulos do Capítulo 2 e seus materiais. Quem já tem uma assinatura ativa conserva os direitos desse plano.

O comprovante segue para o endereço da compra e orienta o aluno conforme a situação da conta. As URLs públicas de acesso não contêm identificadores da Stripe.

- **Conta nova.** O link de cadastro preserva o destino do curso. Ao criar a conta com senha, o aluno recebe o e-mail de verificação e volta ao curso ao confirmar.
- **Conta sem verificação.** O próprio comprovante inclui o link de verificação do Better Auth, válido por uma hora, e o link permanente do curso. Depois da confirmação, o login continua obrigatório. É possível solicitar outro link na página do curso.
- **Conta já verificada.** O comprovante leva à página do curso, com retorno ao mesmo destino depois do login.
- **Conta bloqueada.** O comprovante orienta o comprador a falar com o suporte e não contém link de liberação.

Uma falha de e-mail preserva a compra e devolve erro à Stripe para permitir nova tentativa com a mesma chave de idempotência. A aplicação guarda o comprovante criptografado em `pending_receipt_encrypted` antes do primeiro envio. Se a resposta do Resend se perder, a próxima tentativa usa o mesmo conteúdo e o mesmo link, inclusive se o aluno já tiver confirmado a conta. O prazo do link original permanece o mesmo. A área do curso permite solicitar nova verificação.

O campo `mail_accepted_at` registra a aceitação pelo provedor. A aplicação apaga a cópia pendente quando o Resend confirma o recebimento ou a Stripe informa um estorno integral. Acompanhar falhas de entrega no Resend e webhooks pendentes na Stripe. Verificar envios pendentes antes de trocar o segredo do Better Auth, usado para proteger o conteúdo. O estorno integral ou uma disputa em aberto suspende o acesso. Uma disputa ganha pela Apogee permite o acesso se o pagamento continuar válido.

## Compra avulsa de R$ 97 em 16/12/2026

O ensaio usou o checkout hospedado da Stripe em modo de teste, um PostgreSQL isolado e uma conta fictícia. A aplicação recebeu a confirmação assinada e processou a repetição do evento sem duplicar a compra ou a mensagem de acesso. Os e-mails foram capturados antes do envio externo. A entrega na caixa de entrada ainda precisa ser conferida.

- Com o cartão recusado ou o Pix pendente, a sala continuou bloqueada. Após a aprovação por cartão ou Pix, o navegador voltou ao login do curso. O ensaio de Pix já incluía o botão de download do Grok Bot no módulo 1.
- O cadastro com o e-mail da compra exigiu confirmação. Depois da confirmação, “Começar curso” abriu o módulo 1 sem exigir o questionário do Radar. Uma segunda sessão retomou o módulo 2.
- A conta ficou sem assinatura, com 10 consultas mensais no Radar e outras 10 em Benefícios. Os demais capítulos, a Trilha de Aprendizagem, a aula de Nota Fiscal, o guia de projeto e a Caixa de Ferramentas permaneceram restritos. Outra conta gratuita não obteve o curso.
- O reembolso integral bloqueou a sala, o módulo aberto diretamente e novas gravações de progresso na mesma sessão. Os links temporários de teste foram desativados.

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

Sobre a base `7c9e7db`, passaram os 830 testes de `npm test`, `npm run typegen`, `npm run typecheck`, `npm run build` e os sete testes de `node --test tests/product-sales.test.mjs`. O lint manteve apenas o aviso anterior da galeria. Os testes de integração `npm run test:billing` (23) e `npm run test:community-access` (15) usaram PostgreSQL 17 descartável, Stripe simulada e envio de e-mail interceptado.

No servidor local do build, a página respondeu 200, a rota privada redirecionou ao login com destino preservado e o webhook sem assinatura respondeu 400. No Chromium, o preço e o caminho até o e-mail de interesse passaram em seis larguras entre 320 e 1440 pixels. A prévia e as conversas foram conferidas a 320 e 1440 pixels.

Em 14/12/2026 a página pública ainda retornava 404. O alias SSH da VPS estava indisponível e o cadastro na Stripe aguardava permissão de escrita. Não houve mudança de banco em produção, ativação de checkout, cobrança ou e-mail real.

### Validação da entrega automática

Sobre `05f95a5`, passaram `npm test` (830), `npm run test:billing` (25), `npm run typecheck`, `npm run build` e ESLint nos arquivos alterados. A conta da Apogee já tem o endpoint do webhook ativo com os cinco eventos necessários. A consulta à configuração não comprova a entrega em produção.

No Chromium, três execuções do build local usaram um banco descartável com as migrações até `0023`, webhook assinado com chave sintética, respostas simuladas da Stripe e interceptação local do Resend. Para uma conta nova e duas existentes, com e sem verificação anterior, duas entregas do mesmo evento geraram uma única compra e um comprovante. O teste percorreu os links recebidos, a autenticação e o acesso pelo painel, inclusive depois de recarregar a página. Em todos os casos, o usuário manteve o papel de membro e não recebeu assinatura ou compra do Radar. A área protegida aguarda as aulas.

## Validação de reenvio em 15/12/2026

Comprovamos em ambiente isolado a repetição da entrega depois de uma resposta perdida do provedor. A primeira tentativa gravou a compra. A segunda usou a mesma chave e o mesmo conteúdo, preservando o link original. O teste também cobriu o estorno antes da confirmação do envio. Passaram os 27 testes de cobrança, a checagem de tipos, o lint dos arquivos alterados, o build e a verificação das rotas públicas no pacote standalone.

Em Chromium, as três jornadas usaram dados sintéticos, PostgreSQL descartável, Stripe simulada e e-mail interceptado, com os processadores do curso, do Radar e da Comunidade habilitados simultaneamente. O cadastro novo e as duas contas existentes, com e sem verificação prévia, receberam acesso só ao curso. O novo campo de comprovante pendente faz parte da migração 0023 desta branch. Caso uma base de testes já tenha a versão anterior, conferir a coluna antes de ativar a integração. A migração não foi aplicada em produção.

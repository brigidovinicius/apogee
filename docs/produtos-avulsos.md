# Páginas de produtos avulsos da Apogee

A oferta de R$ 97,00 em pagamento único fica em `/produtos/sua-equipe-de-funcionarios-ia`, no projeto `make-it-fly-current`. A chamada inicial leva a `#oferta`. Com as vendas abertas, há um único botão de compra, que leva ao checkout hospedado da Stripe. A configuração padrão mantém a venda fechada.

O [Capítulo 2 da Trilha de Implementação](trilha-equipe-ia.md) contém três módulos em texto, 40 práticas e 27 exemplos de agentes. A compra libera apenas esse capítulo e mantém os recursos gratuitos do aluno. O assinante anual ativo já tem acesso pela trilha. O conteúdo não depende de gravações. O treinamento não inclui a assinatura do Grok nem implantação de agentes pela Apogee. Os cartões da equipe mostram conversas fictícias. A abertura destaca a equipe de IA sob medida e orienta o visitante até o preço. Com as vendas abertas, o card detalha o conteúdo e o pagamento único por Pix ou cartão. O selo “Compra segura” identifica a Stripe no rodapé.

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

Em `demo.team`, descreva as três funções. Cada bot tem nome (`name`), saudação (`greeting`), pedido (`request`) e resposta (`reply`). As conversas são exemplos locais e não enviam dados ao Grok. Os três cartões com descrição (`summary`) do curso mostram aplicativos, reuniões e mensagens. A seleção de pausa muda o horário da reunião e o rascunho de resposta. Os exemplos de Agenda, Facebook, iFood e Uber usam dados fictícios e nenhuma integração externa. Omitir `demo` esconde as conversas e os cartões.

As fotos públicas de Rosa Maria vieram da apresentação do Out of Office. O relato junto à oferta incorpora a confirmação editorial da Apogee sobre as visitas e os professores. A apresentação documenta uma visita ao Técnico em Lisboa. A página inclui apenas o recorte do e-mail com a confirmação, a data e a hora. O arquivo original com dados pessoais fica fora do site.

A página não pede consentimento para medição na abertura. A medição de comportamento continua condicionada à autorização prévia. O clique para ver o preço e o clique para ir à Stripe são ações distintas.

## Compra única

O campo `offer.announcedPriceInCents` permite comunicar o preço com as vendas fechadas. Se o checkout estiver indisponível, “Ver detalhes do curso” leva à seção com o estado da venda e o endereço de suporte. A página não coleta contatos.

Para outros produtos, `offer.checkout` recebe o preço em centavos em `priceInCents` e o endereço HTTPS de pagamento único em `url`. Cada produto precisa de seu próprio processo de entrega. A integração abaixo atende somente ao curso de Grok Bot.

## Curso de Grok Bot

Consulte o [guia de envio, armazenamento privado, migração e recuperação](curso-avulso-operacao.md). O painel administrativo permite preparar e revisar os arquivos com o checkout desligado. O comprador depende da integração configurada e da comprovação do direito.

Consulte a [validação isolada de compra, e-mail, acesso e reembolso](curso-avulso-sandbox-20261215.md) de 15/12/2026. O pacote fictício só funciona no ensaio local. A disponibilidade atual depende da configuração e da validação do link de pagamento pelo servidor.

A página pública é `https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia`. A área do aluno fica em `/membros/cursos/sua-equipe-de-funcionarios-ia`. Sem `STRIPE_GROK_PAYMENT_LINK_ID`, a área do curso fica indisponível para alunos e a integração ignora eventos sem consultar a tabela nova. A página de apresentação pode ser publicada separadamente da venda.

### Preparação para a abertura

1. Após autorização para abrir a venda, reutilizar o produto da conta Apogee com `metadata.course_slug=sua-equipe-de-funcionarios-ia`. Conferir se já existe preço de 9700 centavos em BRL, ativo e de pagamento único. Se faltar, criar o preço e atualizar a descrição do produto de acordo com os módulos disponíveis. O preço antigo de R$ 137 não serve para esta versão.
2. Preparar um Payment Link exclusivo com uma unidade fixa desse preço, sem assinatura, itens extras, imposto automático, frete ou códigos promocionais. Informar no checkout que o acesso usa o e-mail da compra. Configurar o redirecionamento após pagamento para `https://www.apogee.community/membros/cursos/sua-equipe-de-funcionarios-ia`. Na prévia, usar o caminho idêntico com a origem local `http://127.0.0.1:4381`. O endereço da página de vendas nunca recebe um link manual ou parâmetros de destino.
3. Verificar as tabelas de compras e progresso conforme o [guia de operação](curso-avulso-operacao.md). Definir `STRIPE_GROK_PRODUCT_ID`, `STRIPE_GROK_PRICE_ID` e `STRIPE_GROK_PAYMENT_LINK_ID` no mesmo modo da chave Stripe. Conferir a permissão de leitura do link com a expansão `line_items.data.price.product`. Validar origem, envio de e-mail e webhook antes de aceitar compras. Manter o link inativo até o servidor reconhecer os três identificadores.
4. Testar com `STRIPE_MODE=test`, `APOGEE_LOCAL_PREVIEW=1`, banco local e e-mail interceptado. Para produção, usar `STRIPE_MODE=live`, origem `https://www.apogee.community`, sem prévia nem destinatário de ensaio. Chaves e segredos ficam apenas na configuração privada do servidor.
5. Conferir o webhook em `https://www.apogee.community/api/stripe/webhook` e os eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`, `charge.dispute.created` e `charge.dispute.closed`. O serviço precisa validar a assinatura e conferir sessão, item e captura antes da entrega. A página de retorno por si só não concede o curso.
6. Ativar o link e `STRIPE_GROK_SALES_ENABLED=true` somente na abertura autorizada. A rota consulta o ID do link na Stripe e reutiliza o resultado por até 30 segundos. Uma falha na consulta ou uma divergência bloqueia os botões. Verificar os três links e o resumo de R$ 97,00 em janela privada, sem pagar. Monitorar falhas do webhook e mensagens pendentes.
7. Para pausar, desativar o link na Stripe e definir `STRIPE_GROK_SALES_ENABLED=false`. Manter os três IDs e o webhook, inclusive durante uma reversão, para atender compradores e processar eventuais estornos.

### Pagamento e acesso

A Stripe confirma o pagamento por webhook assinado. O servidor consulta a sessão, o item e a captura na Stripe antes de registrar a compra. O vínculo exige uma conta sem bloqueio com o mesmo e-mail verificado. O aluno abre “Começar curso” na sala de compra e pode retomar o último módulo em “Meu curso”. O acesso avulso não dá direito à assinatura anual nem aos demais capítulos pagos.

O comprovante segue para o endereço da compra e orienta o aluno conforme a situação da conta. As URLs públicas de acesso não contêm identificadores da Stripe.

- **Conta nova.** O link de cadastro preserva o destino do curso. Ao criar a conta com senha, o aluno recebe o e-mail de verificação e volta ao curso ao confirmar.
- **Conta sem verificação.** O próprio comprovante inclui o link de verificação do Better Auth, válido por uma hora, e o link permanente do curso. Depois da confirmação, o login continua obrigatório. É possível solicitar outro link na página do curso.
- **Conta já verificada.** O comprovante leva à página do curso, com retorno ao mesmo destino depois do login.
- **Conta bloqueada.** O comprovante orienta o comprador a falar com o suporte e não contém link de liberação.

Uma falha de e-mail preserva a compra e devolve erro à Stripe para permitir nova tentativa com a mesma chave de idempotência. A aplicação guarda o comprovante criptografado em `pending_receipt_encrypted` antes do primeiro envio. Se a resposta do Resend se perder, a próxima tentativa usa o mesmo conteúdo e o mesmo link, inclusive se o aluno já tiver confirmado a conta. O prazo do link original permanece o mesmo. A área do curso permite solicitar nova verificação.

O campo `mail_accepted_at` registra a aceitação pelo provedor. A aplicação apaga a cópia pendente quando o Resend confirma o recebimento ou a Stripe informa um estorno integral. Acompanhar falhas de entrega no Resend e webhooks pendentes na Stripe. Verificar envios pendentes antes de trocar o segredo do Better Auth, usado para proteger o conteúdo. O estorno integral ou uma disputa em aberto suspende o acesso. Uma disputa ganha pela Apogee permite o acesso se o pagamento continuar válido.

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

## Validação de 16/12/2026

A revisão inclui o download do Grok Bot do primeiro módulo presente na publicação `8fae662`. Nenhuma alteração deste ensaio foi aplicada ao ambiente de produção. A consulta à VPS indicou que a verificação de compras 0033 está em dia e a tabela de progresso 0035 existe. A oferta pública consultada ainda exibia R$ 137,00 e a opção de aviso.

### Testes locais

Os comandos do aplicativo foram executados em série pela fila global do Mac, com PostgreSQL 17 descartável para as integrações.

- `npm run test:billing` passou nos 27 testes de pagamentos.
- `node --test --test-concurrency=1 tests/product-sales.test.mjs tests/course-library.test.mjs tests/course-material.test.mjs tests/member-experience.test.mjs tests/team-progress.integration.mjs tests/behavior.test.mjs tests/deployment-isolation.test.mjs` passou nos 62 testes de catálogo, acesso, conteúdo, progresso, interface e isolamento.
- `APOGEE_LOCAL_PREVIEW=1 npm run build` gerou a versão local de produção. O lint dos arquivos revisados passou. Na raiz, `python3 -B scripts/check-design.py` indicou cinco achados anteriores, nenhum novo e nenhum erro de tokens.
- No Chrome, foram verificadas as larguras de 320, 360, 390, 768, 1024 e 1440 pixels nos temas claro e escuro, com movimento reduzido. Os três links apontaram para o mesmo endereço do checkout. O botão principal ficou visível na primeira tela. Teclado, foco, prévia, fechamento com Escape, módulos e perguntas frequentes funcionaram.

### Ensaio do pagamento

1. Em modo de teste, criar um link de uma compra de R$ 97,00, com retorno à sala local e confirmação pela Stripe CLI. Usar um banco vazio, dados fictícios e uma caixa de e-mail interceptada localmente.
2. Tentar pagar com cartão recusado. Nenhuma compra foi liberada. Concluir com cartão aprovado e, em uma nova sessão de teste, com Pix no celular. Em ambos os casos, a confirmação assinada foi aceita e a repetição do evento preservou uma única compra e um único e-mail de acesso.
3. Abrir a tela de entrada, criar a conta e confirmar o e-mail. A sala liberou os três módulos e permitiu continuar no segundo em outra sessão. Outra conta gratuita permaneceu bloqueada, e uma assinatura anual de controle conservou seus direitos.
4. Estornar integralmente as compras fictícias. Verificar tanto a confirmação final do estorno na Stripe quanto o bloqueio da leitura e do envio de progresso na sessão aberta. Aguardar a conclusão do estorno Pix quando o primeiro retorno for pendente. Desativar os links usados no teste.

A validação externa e a ativação foram concluídas no mesmo dia. Veja o [registro de publicação e abertura](apogee-routine-vps-deploy.md).

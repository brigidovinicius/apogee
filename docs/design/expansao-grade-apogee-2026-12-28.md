# Expansão da grade da Apogee

Revisão local de 28 de dezembro de 2026. O ponto de comparação é `ed82d22`, que já incluía o [piloto da home, do Radar e de um artigo](piloto-home-radar-artigo-2026-12-28.md).

## Parecer da revisão

Os caminhos abaixo são relativos a `make-it-fly-current/`, salvo indicação em contrário. A numeração corresponde à versão revisada.

| Área | O que dificultava a tarefa | Decisão de layout | Referência |
| --- | --- | --- | --- |
| Navegação | O menu, o rodapé e o miolo usavam margens diferentes. | A interface recebe as medidas comuns. A arte das mãos e da estrela continua ocupando a tela na home, com movimento reduzido respeitado. | `components/site/apogee-design-system.tsx` linha 12 e `public/design-system/apogee.css` linha 87 |
| Comunidade e eventos | O título longo disputava espaço com a sequência de fotos. Um formulário de inscrição precisa permanecer visível junto da proposta. | No desktop, sete colunas para a mensagem e cinco para fotos ou inscrição. A comunidade usa Didot e o evento mantém sua identidade escura. | `components/community/community-editorial.module.css` linha 611 e `community-sales-page.module.css` linha 216 |
| Loja e cursos | O destaque e a coleção começavam em alinhamentos diferentes. | Alinhar as duas partes da abertura e as quatro peças por linha na maior largura. Preservar a apresentação do produto e a decisão de compra. | `app/loja/loja.module.css` linha 172 e `components/products/product.module.css` linha 512 |
| Galeria e campanhas | As margens mudavam entre a abertura e o conjunto de fotos. | Manter o mosaico original de 12 colunas e a arte de cada campanha. O formulário de participação recebe espaço próprio. | `components/gallery/gallery.module.css` linha 747 e `app/makeitfly/participar/participar.module.css` linha 273 |
| Blog e guias | O piloto dependia de um único endereço. A manchete do índice está em um contêiner intermediário. | Destinar oito colunas ao contêiner da manchete e quatro às secundárias. Ativar a abertura para artigos públicos com ou sem capa e para guias. Na área de membros, considerar a largura restante. | `app/blog/blog.module.css` linhas 172 e 227, `components/blog/blog-article.tsx` linha 76 e `app/guias/[slug]/page.tsx` linha 60 |
| Termos, privacidade e pesquisas | A largura de um documento não deve determinar a largura de uma linha de leitura. | Conservar o índice e limitar o corpo do texto. Preservar o campo de resposta e o progresso da pesquisa. | `app/privacidade/privacy.module.css` linha 137 e `components/surveys/surveys.module.css` linha 1 |
| Benefícios, calendário e Radar | A largura fixa reduzia o catálogo público a duas colunas. Descrições de tamanhos diferentes desalinhavam as ações da agenda. | Uma, duas ou três ofertas por linha conforme a largura útil. Manter a data e o acesso no fim do cartão. Alinhar o detalhe do Radar com a navegação. | `components/benefits/benefits.module.css` linha 261 e `components/opportunities/calendar.module.css` linhas 2 e 141 |
| Membros | O menu lateral limitava a área real para resumo, trilhas e ferramentas. | Contar o espaço após o menu. Compactar a faixa de título e reorganizar os cartões dentro do espaço disponível. | `components/members/member-workspace.module.css` linha 13, `member-page-hero.module.css` linha 7 e `app/membros/member-home.module.css` linha 4 |
| Conta | A tipografia de apresentação ocupava espaço dos campos. | Conservar formulários de acesso estreitos, campos de 1 rem e títulos que podem quebrar. | `components/members/members.module.css` linha 880 |
| Administração | Cabeçalhos centralizados pelo próprio texto e painéis estreitos ao lado da navegação. | Alinhar títulos, indicadores, filtros e áreas de edição. No Radar independente, manter tabelas com rolagem local e limites menores para login e cadastro de fonte. | `components/admin/admin.module.css` linhas 147 e 166 e `radar-academico/src/app/globals.css` linha 67 na raiz do repositório |

## Como aplicar a grade

- A largura máxima do conteúdo público é 1320 px. Acima de 1100 px há 12 colunas com intervalo de 24 px. De 761 a 1100 px há oito colunas com intervalo de 20 px. Abaixo disso há quatro colunas com intervalo de 16 px, reduzido a 12 px até 359 px.
- A borda do navegador determina a margem externa. Dentro de um painel com menu lateral, usar consultas de contêiner para dimensionar o conteúdo. A faixa de leitura tem limite de 42,5 rem.
- Manter a animação da abertura principal na home. Evitar movimento vinculado à rolagem em listas, tarefas, pesquisas, formulários e documentos. A abertura alternativa do Robonauta continua independente.
- Os atalhos mantêm os redirecionamentos. Os contratos de acesso, dados, consentimento, compra e ações globais são os existentes. A prévia técnica não é uma nova jornada pública.

## Validação local

A comparação usa o HTML e as folhas de estilo de duas renderizações do Next em desenvolvimento, uma por vez na fila do Mac. Para as jornadas autenticadas foram usadas contas fictícias no PostgreSQL temporário do projeto. As primeiras execuções em lote único atingiram o limite de memória do Node. Os dois bancos de ensaio que continuaram abertos foram encerrados com autorização. A revisão prosseguiu com lotes menores, esquema local completo nas áreas que precisavam dele e dados ilustrativos. Os logotipos das ofertas de demonstração usam as iniciais do parceiro fictício.

| Verificação | Resultado |
| --- | --- |
| Navegador interno | 35 telas nas larguras 320, 390, 820, 1024 e 1440 px. As 175 medições finais ficaram sem excesso de largura no documento. |
| Teclado em Benefícios | A partir da busca, Tab levou ao botão Buscar e depois a Categoria e público. Ambos indicaram foco com contorno de 3 px. Enter abriu a seção. |
| Revisão visual | Corrigidos o contêiner estreito da manchete, o limite anterior de 80 rem em Benefícios, o desalinhamento das ações de calendário e a largura dos títulos administrativos. Na amostra de 1440 px, o catálogo público começa em 60 px e os três cabeçalhos administrativos em 288 px. |
| Contrato de navegação | 119 modelos e 379 destinos literais no site. Nove modelos e quatro destinos literais no Radar independente. |
| Código | TypeScript sem erro nas duas aplicações. ESLint sem erros, com dois avisos já existentes sobre os links de folhas de estilo de `apogee-design-system.tsx`. A rodada final da suíte selecionada passou nos 205 testes. |
| Sistema visual | Sincronização das ações e verificação do diff aprovadas. Impeccable sem novos achados ou erros de tokens. |

Na raiz, foram executados `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256`, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check`. Os comandos de projeto foram serializados na fila local.

```sh
# make-it-fly-current
node scripts/navigation-contract.mjs web
node node_modules/eslint/bin/eslint.js components/site/apogee-design-system.tsx components/blog/blog-article.tsx 'app/guias/[slug]/page.tsx' tests/blog-editorial.test.mjs tests/apogee-design-system.test.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
node --test --test-concurrency=1 tests/action-*.test.mjs tests/creation-actions.test.mjs tests/site-shell.test.mjs tests/blog-editorial.test.mjs tests/radar-catalogue.test.mjs tests/home-opportunities.test.mjs tests/site-usability.test.mjs tests/apogee-design-system.test.mjs tests/members-radar-entry.test.mjs tests/blog-reference-links.test.mjs tests/global-navigation.test.mjs tests/opportunities-access.test.mjs tests/seo.test.mjs tests/community-sales-design.test.mjs tests/community-navigation.test.mjs tests/product-sales.test.mjs tests/member-experience.test.mjs tests/member-benefit-discovery.test.mjs tests/calendar-usability.test.mjs tests/calendar-filters.test.mjs tests/legal-documents.test.mjs tests/member-support.test.mjs tests/surveys.test.mjs tests/admin-ui.test.mjs tests/admin-overview.test.mjs tests/admin-access.test.mjs tests/store-motion-preference.test.mjs tests/navigation-return.test.mjs tests/make-it-fly-scroll.test.mjs

# radar-academico
node scripts/navigation-contract.mjs radar
node node_modules/eslint/bin/eslint.js src/app/admin/{_components/nav,descoberta/page,fontes/page,fontes/nova/page,ingestoes/page,login/page,revisao/page}.tsx 'src/app/admin/fontes/[id]/page.tsx'
node node_modules/typescript/bin/tsc --noEmit --incremental false
```

## Limites

O comparador é local, com recursos incorporados, navegação externa e envios desativados. O conteúdo do blog, as contas, as ofertas e os eventos de validação são exemplos. O comparador não carrega os scripts de operação do site, vídeos ou serviços de terceiros. A comparação visual cobre uma amostra dos 128 modelos de rota. As demais páginas foram consideradas por família de componentes ou contrato, sem atestar visualmente cada estado. Não foram validados o checkout real, dados de produção, integrações externas ou um build de produção. Não houve envio da branch nem publicação.

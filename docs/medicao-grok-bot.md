# Medição da página do Grok Bot

## Teste de anúncios E14 e R01

A oferta é `/produtos/sua-equipe-de-funcionarios-ia`. O painel de vendas fica em [Comportamento, Grok Bot](https://www.apogee.community/admin/comportamento?versao=grok&periodo=7). O acesso exige permissão de administrador. Esta seção descreve a versão com a migração 0037. Os registros anteriores continuam com a origem que tinham.

### Como interpretar as vendas

- **Pagas** reúne as compras confirmadas pela Stripe e registradas pela Apogee. Uma sessão paga conta uma vez. Pix pendente, estornos e disputas ficam fora das pagas e da receita. A receita é bruta, antes das taxas.
- **Só pelo link** é uma parte das pagas. Cada peça tem um código público. O servidor só o inclui no link de pagamento se os parâmetros identificarem a campanha, o conjunto e a peça cadastrados. Um link encaminhado continua com o mesmo código. Um acesso direto ou com marcação perdida pode terminar sem atribuição.
- **Aceitas pela Meta** conta os eventos de compra que receberam confirmação da API. A Meta decide se dará crédito a um anúncio. O resultado do Gerenciador pode divergir das vendas por link.
- **Visitas e cliques** abrangem quem autorizou a medição de uso. O quadro de comparação considera tráfego humano provável. Para analisar o uso da demonstração, do menu e das dúvidas por criativo, filtre a coluna Base do CSV por “Recorte de anúncio”. Esses eventos já fazem parte dos totais de uso.
- **Checkouts na Stripe** são sessões por data de abertura. Uma pessoa pode abrir mais de uma. A consulta cobre até 400 sessões e indica quando está parcial ou indisponível. O relatório das compras confirmadas continua disponível se a lista de sessões falhar.

### Escolhas do visitante

Na primeira visita, a pessoa pode aceitar, recusar, ajustar separadamente ou seguir direto para a compra. Uma preferência anterior sobre a medição de uso do site permanece válida. O navegador guarda a escolha de publicidade por até 30 dias. A página de privacidade permite alterá-la. A recusa do navegador (DNT ou GPC) prevalece.

| Situação | Pagamento e anúncio |
| --- | --- |
| Sem decisão, recusa, bloqueio ou falha da atribuição | A oferta identificada usa somente `apogee_r2_E14` ou `apogee_r2_R01` em `client_reference_id`. O código não contém dados do visitante. Não autoriza envio à Meta. |
| Medição de anúncios permitida e parâmetros válidos | Uma referência aleatória substitui o código do link. A venda pode ser agrupada pelo anúncio. Para enviar Purchase, o servidor também exige dados válidos do clique e o pagamento confirmado. |
| Marcação ausente ou inválida | O checkout continua disponível. Sem uma referência reconhecida, o pedido entra nas vendas sem atribuição. |

O Pixel pode enviar PageView, ViewContent e InitiateCheckout após a autorização em uma URL permitida. Purchase sai somente do servidor. O código de oferta nunca concede acesso, seleciona produto ou determina preço.

### Preparação da publicação

1. Conferir a revisão ativa e o backup do banco. O verificador `scripts/course-purchase-migrate.mjs --check` aceita o histórico original da 0033 e indica a pendência da 0037. No procedimento de publicação autorizado, usar `--apply --backup-verified` e repetir `--check` antes de trocar o serviço web. A alteração adiciona apenas `course_purchase.offer_code` com os valores E14, R01 ou nulo em uma instalação com a 0033.
2. Conferir as URLs finais com os IDs de campanha, conjunto e anúncios já substituídos pela plataforma. Se as peças forem duplicadas ou recriadas, verificar o mapeamento em `lib/grok-campaign.ts`. A origem é informada pelo link e pode ser editada por quem o recebe.
3. Comparar o primeiro pagamento elegível na Stripe e no painel. Conferir separadamente se houve autorização e se a API confirmou o evento. A reversão do web pode preservar a coluna opcional, sem apagar dados.

## Relatório anterior de uso da página

O painel fica em `/admin/comportamento#grok-bot`. Ele usa as contagens diárias do site e a autorização de administrador. A oferta medida é exclusivamente `/produtos/sua-equipe-de-funcionarios-ia`. A medição não entra na sala, na conta do aluno nem no pagamento da Stripe.

## Como ler os dados

- Selecione celular ou computador e os últimos 7 ou 30 dias. Os filtros da seção Treinamento Grok Bot se aplicam somente à oferta. O cartão “Visualizações do site” soma as páginas medidas da Apogee nos últimos 30 dias. O dia atual é parcial no horário de Brasília. O dispositivo é a faixa de largura no início da medição, até 800 px para celular. O painel inclui apenas as visualizações com permissão. A mesma pessoa pode carregar a página mais de uma vez.
- Compare o alcance do card de preço com a taxa do botão do card. Se poucas visualizações chegam ao card e a taxa de clique ali é alta, experimente aproximar os itens incluídos da abertura. Se o card aparece muito e recebe poucos cliques, verifique quais dúvidas são mais consultadas antes de mudar a oferta.
- O mapa divide a página em oito seções. A intensidade indica a proporção das visualizações com cada evento. Alcance significa que metade de uma referência curta ficou na tela. As referências são o título da página, a chamada da equipe, o seletor de bot, os títulos de apresentação e conteúdo, o título das dúvidas, o preço no card e o rodapé. Alcance não garante leitura.
- A coluna Ações considera links, botões e resumos expansíveis. Fora mostra cliques em conteúdo sem controle, ignorando seleções de texto. Uma mesma visualização pode aparecer nas duas colunas. Se um trecho receber muitos toques fora dos controles, verifique se o visual sugere uma interação que não existe.
- A taxa de cada posição divide as visualizações com um clique ali pelas exibições do próprio botão. Exibição significa metade do botão visível ou ativação direta. O total de intenção de compra usa uma contagem separada de qualquer botão acionado. O único botão de compra fica no card final, depois das dúvidas. O topo e a abertura aparecem na tabela apenas quando há dados históricos no período. Não some cliques de posições diferentes para calcular a taxa da página. O link de assinante é medido à parte.
- Aberturas de cada módulo e dúvida, marcos de rolagem e de tempo com a página visível em foco contam uma vez por visualização medida. Os marcos são cumulativos. A indicação de indisponibilidade significa que a página veio sem o link de pagamento. Verifique o catálogo se isso acontecer com as vendas abertas.
- Um traço representa denominador ausente ou contadores inconsistentes, por exemplo ao cruzar meia-noite ou perder um envio. Um clique mostra intenção. Consulte a Stripe para confirmar pagamentos. Não há ligação individual entre navegação e compra.

## Limites e ativação

A escolha opcional de medição do site é compartilhada e pode ser alterada na abertura da página. Recusa, retirada, Do Not Track e Global Privacy Control impedem novos envios. A retirada esvazia a fila local. Um envio já iniciado pode terminar. As mensagens para `/api/behavior` levam somente quatro categorias fixas por evento, sem cookies, Referer, URL, campanha, coordenadas, texto, imagens, identidade de conta ou ID de sessão. Não há gravações de tela ou SDK de terceiros. Aplicam-se o limite temporário em memória e a retenção de 90 dias do agregador existente, que remove dias antigos em operações de escrita.

A medição está ativa em produção desde 16/12/2026 às 19h43 de Brasília. Para uma nova ativação, revisar a escolha e o aviso de privacidade, conferir a migração e a revisão de implantação e obter as autorizações de banco, publicação e início de coleta. Não modificar o checkout, os webhooks ou as chaves da Stripe.

1. Conferir backup e esquema de `public.apogee_behavior_daily`, inclusive as restrições anteriores e o papel privado. Após autorização, aplicar somente `make-it-fly-current/sql/behavior-grok-offer.sql`. O SQL preserva as regras de outras páginas e as contagens. Não reexecutar migrações antigas sobre a base existente.
2. Publicar a revisão autorizada conforme o runbook da VPS. A coleta exige `APOGEE_BEHAVIOR_ENABLED=true` e `APOGEE_GROK_BEHAVIOR_ENABLED=true`. O segundo controle começa desligado. Não habilitar a medição global se ela estiver desligada sem conferir o escopo.
3. Confirmar o funcionamento dos botões sem escolha, a recusa, o acesso administrativo e o estado sem dados. Só conferir um envio em produção se houver autorização para essa contagem. Para interromper a medição desta página, desligar apenas `APOGEE_GROK_BEHAVIOR_ENABLED` e atualizar o serviço web. Não apagar os totais ou desativar outras áreas.

## Validação local

Em `make-it-fly-current`, usar a fila de tarefas do projeto em série, com PostgreSQL local, Chrome e o módulo do Playwright disponível.

- `node --test --test-concurrency=1 tests/behavior.test.mjs tests/behavior-insights.test.mjs tests/product-sales.test.mjs`
- `node scripts/test-behavior-postgres.mjs` cria um banco temporário por socket local e verifica a migração duas vezes, as restrições, os totais, concorrência e retenção.
- `APOGEE_LOCAL_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1 npm run build`
- `node scripts/test-grok-behavior-browser.mjs` usa `127.0.0.1:4381`, PostgreSQL temporário e catálogo fictício. O script aceita o caminho para o Playwright em `BEHAVIOR_PLAYWRIGHT_MODULE`. As capturas geradas em `outputs/behavior-validation/` contêm dados sintéticos.

## Registro de validação de 16/12/2026

O build do Next e a conferência de tipos passaram. Os 43 testes focados, o ESLint dos arquivos alterados, a checagem de design sem novos achados e os oito grupos de verificações em PostgreSQL local passaram. Os testes de restrições cobriram as 50 combinações aceitas para a oferta e a rejeição de valores de outras páginas.

No Chrome, as seleções e os toques simulados foram conferidos nas contagens do PostgreSQL e na visão administrativa. Para os cliques de saída foram verificadas as linhas no banco, pois a mudança de página pode impedir o navegador de expor a resposta de envio. A conferência incluiu recusa, retirada com fila pendente, DNT e GPC, visibilidade da demonstração em tela estreita, três posições de compra, link do assinante, sem identificação no corpo, ausência de cookies e Referer nos envios, filtros e proteção da administração. O painel foi examinado em cinco larguras entre 320 e 1440 px. Os números das capturas são exemplos, sem uso de visitantes ou cartões reais. A etapa local antecedeu a autorização para migrar e publicar.

## Conferência em produção de 16/12/2026

O [painel administrativo](https://www.apogee.community/admin/comportamento#grok-bot) e a [oferta](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia) foram conferidos na revisão `ba30be2`. Os 10 lotes do Chrome receberam HTTP 202. A conferência imediata das dimensões no banco encontrou os mesmos 36 incrementos dos testes, sem divergência. Os filtros de 7 e 30 dias, o recorte por dispositivo e as aberturas por módulo e dúvida foram validados com acesso administrativo. A rota sem sessão exigiu entrada.

As ocorrências de teste abaixo foram retiradas do agregado de 16/12/2026 às 20h18 de Brasília. O painel já reflete a correção. Não descontar esses números novamente.

| Base técnica do teste | Celular | Computador |
| --- | ---: | ---: |
| Visualizações | 1 | 1 |
| Visualizações com intenção de compra | 1 | 1 |
| Alcance do preço no card | 1 | 0 |
| Exibições do botão do topo | 1 | 1 |
| Exibições do botão da abertura | 1 | 1 |
| Exibições do botão do card | 1 | 0 |
| Clique no topo | 0 | 1 |
| Clique na abertura | 0 | 1 |
| Clique no card | 1 | 0 |

A sessão de teste móvel percorreu todas as seções, chegou ao rodapé, abriu o segundo módulo e a dúvida sobre custos e passou pelo marco de 15 segundos. Nenhuma compra foi efetuada. Os resultados de teste não demonstram desempenho comercial.

## Conferência após a retirada dos testes

Dos 50 eventos registrados até a correção, foram retirados 36 incrementos documentados no teste, sendo 27 no celular e 9 no computador. Foram preservados 14 eventos, incluindo três visualizações, duas no celular e uma no computador. O painel atualizado e a consulta ao banco confirmaram as três visualizações e zero cliques de compra. A medição agregada não distingue visitantes únicos nem permite atestar que cada visita foi humana.

Para análises anteriores à correção, consultar os totais atualizados no painel. Nas próximas validações, simular os envios em ambiente isolado e conferir produção em modo de leitura sempre que possível.

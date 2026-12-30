# Etapa 4 · Jornada das demais páginas

Implementação local de 30/12/2026, a partir da etapa 3 em `163c3779`. Os números da prévia são fictícios. A etapa não foi ativada em produção.

## Como consultar

Em **Administração → Comportamento → Jornadas das demais páginas**, abra a comparação de 30 dias em `/admin/comportamento?versao=4&pagina=all&dias=30&dispositivo=all#jornada`. Escolha dispositivo e período. Para avaliar uma mudança, use dias completos. O painel indica o dia parcial no horário de Brasília.

1. Comece pelas aberturas e leituras em foco. A tabela ordena por aberturas. As exposições mostram a base real de cada objetivo. Uma página pode ter mais aberturas e menos oportunidades de ação.
2. Abra o nome da página. Observe a origem conhecida, as seções presentes e vistas, os finais com e sem ação, os controles e os destinos. **Comparar páginas** mantém período e dispositivo. As tabelas têm rolagem própria quando o espaço é pequeno.
3. Compare o objetivo da mesma página com o intervalo anterior. Os dois intervalos precisam ter aberturas exibíveis em todos os dias e caber na janela de 90 dias. Uma amostra pequena exige olhar as contagens antes das taxas.
4. Use **Conferir cobertura por endereço** para localizar uma ficha pelo código, nome, caminho ou área. A ficha aponta para a jornada, sua verificação ou a razão de exclusão. **Exportar** respeita o recorte da tela. Na comparação, inclui os cinco indicadores principais. No detalhe, inclui os eventos agregados do modelo.

## Escopo e decisões

O [inventário original](../../make-it-fly-current/contracts/behavior-inventory.json) conserva a etapa de planejamento. O [catálogo de cobertura](../../make-it-fly-current/lib/admin/page-coverage.ts) indica onde consultar cada ficha. As áreas sugeridas para revisão não constituem designação formal de responsáveis.

| Fichas | Decisão |
|---|---|
| 54 previstas na etapa 4 | 12 detalhadas, 8 com abertura, 6 operacionais e 28 de teste restrito |
| 20 modelos remanescentes da etapa 3 | 17 detalhados, 1 com abertura e 2 documentos acessíveis pela Trilha |
| 38 jornadas novas na versão 4 | 29 detalhadas e 9 com abertura. São as 20 telas elegíveis da etapa 4 mais as 18 telas elegíveis remanescentes |
| 139 fichas no inventário completo | 50 modelos com coleta direta prevista nas versões 2, 3 e 4, 2 documentos medidos na origem, 18 operacionais, 57 de teste e 12 atalhos |

A comparação nova cobre apenas as 38 páginas da versão 4. O piloto reúne dez modelos. O Blog mantém dois modelos e o detalhamento por post na [etapa 3](etapa-3.md). As listas pública e de membros do Blog passam a ter suas próprias jornadas. As páginas dinâmicas de guias, oportunidades, calendários, coleções, benefícios e eventos usam o modelo da rota. Não foi criada uma ficha por item. O histórico agrupado das versões anteriores permanece separado, sem redistribuição retroativa.

| Área | Fichas detalhadas e tarefa principal |
|---|---|
| Benefícios | P002 e P029 abrem uma oferta. P030 diferencia consulta gratuita, solicitação de resgate e saída para o parceiro |
| Conteúdo | P003 e P034 abrem um destaque ou outro post. P016 acompanha a ida à Trilha |
| Catálogo e agenda | P005, P006 e P009 medem escolha de calendário, prazo e competição. P019, P020, P054, P055 e P056 diferenciam lista, ficha e recomendação. P052 acompanha a agenda e P063 o acesso |
| Eventos e galeria | P012, P013, P014 e P015 acompanham inscrição, acesso à gravação, ingresso e mural. P046 e P047 cobrem evento, álbum e vídeo |
| Loja | P018 separa vitrine, coleção e solicitação de cadastro na lista de espera |
| Coleções | P037 e P039 distinguem as próprias e as acompanhadas |
| Educação | P066, P067, P068 e P069 cobrem a escolha de trilha, navegação, materiais e pedido de conclusão |

Somente aberturas em Privacidade, Termos, Meus resgates, Benefícios salvos, Detalhes de coleção, Minha atividade, Notificações, Preferências do Radar e Suporte. Os documentos isolados P133 e P134 preservam suas restrições de execução. A ficha P068 mostra separadamente exposições e pedidos de abertura de Nota fiscal e Equipe IA. Não há confirmação de leitura, reprodução ou conclusão nesses documentos.

## Como interpretar

- Uma abertura é uma exibição consentida da tela. A mesma pessoa pode abrir várias vezes. A jornada é agregada, sem sequência por visitante. O dispositivo fica fixo na leitura, com celular até 800 px.
- A origem exige um clique interno compatível seguido pela navegação observada no mesmo documento em até dez segundos. Uma nova aba ou um acesso direto pode aparecer como origem desconhecida. Os destinos representam tentativas de navegação.
- Uma leitura em foco requer página visível e ativa. O painel mostra marcos cumulativos de 15, 30 e 60 segundos e de 25%, 50%, 75% e 100% de rolagem quando há área rolável. Uma seção deve ficar visível por pelo menos 500 ms. Pausa exige cinco segundos na região central.
- A taxa de ação divide leituras com alguma ação reconhecida pelas leituras em foco. A taxa do objetivo divide leituras com acionamento principal pelas leituras com exposição ao objetivo. Uma exposição exige pelo menos metade do controle visível com o centro da parte visível desobstruído, ou uma ativação que permita inferir exposição. Cada posição conta uma vez por leitura. Um acionamento não comprova êxito.
- Um final conhecido é a última seção observada no encerramento recebido. Saída sem ação significa ausência de controle acompanhado naquela leitura. Fechar a aba pode impedir o envio. Finais desconhecidos ficam separados. O dia registrado corresponde ao recebimento do lote.
- Para membros e páginas de abertura simples, o painel e o CSV omitem cada combinação de página, dia e dispositivo com menos de cinco aberturas, antes de somar. Um traço ou recorte protegido não deve ser interpretado como zero. O limite usa aberturas, sem garantia de usuários distintos.
- Os sete resultados de origem têm consulta opcional, somente para todos os dispositivos. São cadastros na Loja, resgates iniciados e confirmados, ofertas ainda salvas, coleções ainda existentes, respostas de pesquisa ainda vigentes e vínculos de voucher. Contam por data operacional, com confirmação de resgate na data da revisão. Somente dias com cinco ou mais registros por indicador entram na soma. Podem incluir outras origens e mudar por expiração ou remoção. Ficam fora do CSV e das taxas da jornada.

## Implantação e acompanhamento

A leitura do painel e o CSV exigem administrador. A coleta v4 exige permissão, respeita DNT e GPC, exclui sessões administrativas e transmite apenas códigos permitidos de página, evento, alvo e dispositivo. Não envia caminho individual, termos pesquisados, dados digitados, arquivos, cookies ou identificadores de conta. O código de coleta não cria contatos. O [contrato](../../make-it-fly-current/lib/page-contract.ts) define os seletores por posição. A API limita o lote a 20 eventos de uma página e dispositivo. A tabela guarda contadores diários. A consulta é limitada a 90 dias e a escrita remove dias anteriores à janela.

1. Com autorização para banco, conferir permissões e aplicar uma vez a [migração aditiva](../../make-it-fly-current/sql/behavior-pages.sql) antes de ativar a coleta. Ela cria `apogee_page_daily`. A consulta de origem requer conferência das tabelas operacionais e permissão específica.
2. A coleta exige `APOGEE_BEHAVIOR_ENABLED=true`, `APOGEE_CTA_ENABLED=true` e `APOGEE_PAGE_JOURNEYS_ENABLED=true`. A versão 4 substitui os eventos de página antigos nesses modelos. Os registros operacionais anteriores permanecem independentes. Para consulta histórica com a coleta desligada, usar `APOGEE_PAGE_JOURNEYS_REPORT=true`. A consulta complementar exige `APOGEE_PAGE_OPERATIONS_ENABLED=true` e pode ficar desligada.
3. Em ambiente de homologação com dados fictícios, conferir uma página por vez nos perfis visitante, membro gratuito, assinante e administrador. Validar recusa, permissão, revogação, abertura, exposição, ação, retorno e recortes pequenos. Conciliar dia, página e dispositivo com o CSV e comparar separadamente os sete indicadores com as respectivas origens. Para interromper a coleta, desativar a chave da versão 4 e preservar a tabela.
4. Na revisão mensal, conferir novas rotas, áreas responsáveis, redirecionamentos, páginas sem registros e objetivos sem exposição. Repetir os testes após alterar botões, formulários ou estrutura de seções. O contrato de navegação verifica as páginas do aplicativo, e `behavior-inventory.test.mjs` liga as rotas desse contrato ao inventário. `page-journeys.test.mjs` exige decisão, área, verificação e cobertura coerente entre versões.

## Validação local

A revisão usou a prévia administrativa isolada com dados fictícios. As 38 fichas foram abertas a 320 px, com conferência do título, nível de detalhe e retorno à comparação. Comparação geral e amostras de detalhes foram verificadas em 320, 390, 768 e 1440 px sem rolagem horizontal do documento. Na Loja, o envio pelo teclado preservou sete dias completos e celular ao voltar à tabela. Em Notificações, o cenário protegido ocultou a exportação sem base. O teste de volume alto e sem eventos incluiu as duas aulas.

### Achados e correções verificadas

- Em celular, parte das colunas fica fora da largura inicial. A comparação agora orienta o administrador a deslizar a tabela em `components/admin/page-panel.tsx:22–29`. A busca em `components/admin/behavior-coverage.tsx:14–34` também aceita o título sem acentos. A busca por “Trilha de implementacao” levou a P068 e a busca por P133 levou aos pedidos de abertura.
- Um carregamento intermediário do Radar público podia ser registrado como abertura. `components/analytics/pilot-observer.ts:108–126` aguarda a marcação da lista real. Um teste com a estrutura genérica sem a marcação verifica a ausência de envio. A leitura de listas considera os cartões que continuam visíveis depois do primeiro.
- A consulta gratuita e a solicitação de resgate dividiam um controle na ficha de benefícios. `lib/page-contract.ts:132–140` separa as posições, ambas visíveis na prévia. Em `app/membros/trilha/primeiro-deploy/progress.tsx:10–12`, reabrir uma atividade não recebe a marca de conclusão. Um teste renderiza as duas situações.

### Evidências e limites

- `node --test --test-concurrency=1 tests/behavior*.test.mjs tests/cta-journey.test.mjs tests/blog-radar-measurement.test.mjs tests/member-toolbox-security.test.mjs tests/community-membership-page.test.mjs tests/community-sales-design.test.mjs tests/course-library.test.mjs tests/presentation-text.test.mjs tests/creation-actions.test.mjs tests/action-*.test.mjs tests/login-*.test.mjs tests/members-google-oauth.test.mjs tests/pilot*.test.mjs tests/seo.test.mjs tests/blog-reference-links.test.mjs tests/calendar-{filters,usability}.test.mjs tests/radar-{calendar,catalogue,detail-access,member-feed,amplitude-consent}.test.mjs tests/opportunities-{access,content}.test.mjs tests/members-radar-entry.test.mjs tests/content-journeys.test.mjs tests/page-journeys.test.mjs` passou com 286 testes. O PostgreSQL em memória via PGlite recebeu a migração e dados sintéticos. Foram verificados os totais por dia, dispositivo e página, as janelas anterior e atual, a proteção de baixo volume, a retenção, o acesso administrativo e a exportação.
- `npm run typecheck -- --types next/image-types/global,node,react,react-dom` e ESLint nos arquivos alterados passaram. `npm run check:navigation` verificou 119 páginas e 390 destinos literais. `npm run check:actions` passou em 21 testes.
- `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256` e `python3 -B scripts/sync_actions.py` passaram. `python3 -B scripts/check-design.py` retornou zero novos achados e zero erros de tokens.

A prévia testa a interface do relatório. Os testes de coleta usam eventos e elementos simulados. A verificação de cada controle nas páginas reais autenticadas e a conciliação dos resultados reais permanecem pendentes. Não houve build completo do Next, CI remota, acesso ao banco de produção, envio da branch ou publicação.

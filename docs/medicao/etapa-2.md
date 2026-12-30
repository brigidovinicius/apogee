# Jornadas por página · Etapa 2

Entrega local de 30/12/2026 na branch `feat/medicao-etapa2-20261230`, a partir de `b947ebf5`. A coleta v2 e as consultas operacionais ficam desligadas por padrão. Os ensaios usaram exclusivamente dados fictícios. Não houve mudança de produção.

## Como usar

Em **Comportamento**, abra **Jornadas por página**. A rota interna é `/admin/comportamento?versao=2&pagina=all&dias=30&dispositivo=all#acoes`. Ela exige autorização administrativa. Na prévia isolada, use **Demonstração** e selecione a página pelo nome. **Todas as jornadas** volta à comparação entre telas e **Ver categoria anterior** recupera a série v1 correspondente.

- **Visão geral.** Compare aberturas, leituras em foco, leituras com ação, exposição ao objetivo e acionamentos por tela. A taxa geral de ação divide leituras com ação pelas leituras em foco das páginas detalhadas. Os objetivos são diferentes. Evite classificar as páginas pela taxa sem considerar a tarefa.
- **Visão individual.** Escolha página, período e dispositivo. Veja o objetivo, quantas leituras tiveram a oportunidade de agir, de onde vieram, o que viram, onde pararam e para onde tentaram ir. Compare botões pela mesma função e posição. Para cada ação, confira o número de exposições antes da taxa.
- **Comparação.** Escolha 7 ou 30 dias completos ou um intervalo encerrado. O período anterior tem a mesma duração e termina na véspera. A ficha exige uma abertura em cada dia dos dois intervalos para exibir a comparação. Com menos de 30 exposições em um deles, a orientação editorial é priorizar contagens. Não há teste de significância. A falta de registros fica separada do zero observado.
- **Conferência.** A soma das aberturas por data, dispositivo ou página deve fechar com o total da mesma consulta. O CSV usa todas as combinações diárias do filtro atual, inclusive as pouco frequentes. Não inclui a janela de comparação nem dados financeiros. A data segue Brasília e o dia atual é parcial.

## Cobertura das 32 fichas

| Chave e página | Objetivo observado | Detalhe útil para decidir |
| --- | --- | --- |
| P001 · Página inicial | Acionar um recurso exposto | Separar atalhos, abertura, recursos, integrações, eventos e rodapé. |
| P026 · Área de membros | Abrir um módulo | Comparar menu, cards e atalhos. Um mesmo módulo pode aparecer em várias posições. |
| P048 · Caixa de Ferramentas | Abrir ou iniciar cópia | Distinguir GitHub, aplicativos, skills, filtros, prévia, lista vazia, erro, cópia confirmada e alternativa manual. Downloads dependem de um link disponível. |
| P010 · Oferta anual | Enviar o formulário de pagamento direto | Separar escolha gratuita, continuação ao resumo, erro, cancelamento e envio válido na própria oferta. |
| P027 · Resumo da assinatura | Enviar o pagamento no resumo | Conferir conta apta, pendência, retorno e erro exibidos. |
| P024 · Oferta do Grok Bot | Acionar a compra avulsa | Ver demonstração, três módulos, seis dúvidas, preço e acesso incluído. O link externo mede intenção. |
| P042 · Curso Grok Bot | Selecionar a primeira aula ou iniciar o primeiro vídeo disponível | Separar início e retomada da trilha, materiais, assistente e reprodução. Sem vídeo, a trilha escrita continua disponível e não se infere reprodução. |
| P036 · Cadastro | Iniciar o cadastro com formulário disponível | Interação, envio por e-mail, ação do Google, falha exibida e conta criada pelo servidor. |
| P043 · Entrada | Tentar entrar com formulário disponível | Separar envio, ação do Google, falha exibida e entrada por e-mail confirmada pelo servidor. |
| P045 · Recuperação | Abertura consentida | Nenhuma interação, resposta, indicação sobre cadastro ou resultado de recuperação. |

As últimas três telas têm medição mínima. As outras 22 fichas, 8 operacionais e 14 de teste, ficam fora da coleta comportamental v2. O [inventário](../../make-it-fly-current/contracts/behavior-inventory.json) define o estágio e a modalidade. A oferta e o curso usam apenas o item autorizado pelo [catálogo do piloto](../../make-it-fly-current/lib/pilot-contract.ts). A divisão de artigos, guias e oportunidades pertence à etapa 3.

## O que as contagens permitem concluir

Uma abertura pode ocorrer sem foco. A leitura começa no primeiro foco elegível e fixa o dispositivo na abertura, celular até 800 px. Uma leitura pode marcar 15, 30 e 60 segundos e várias profundidades entre 25% e 100%. O tempo sem foco fica de fora. A profundidade usa somente leituras em páginas roláveis. Não é possível calcular a duração média a partir desses marcos.

Presença indica que o componente foi encontrado. Alcance exige meio segundo contínuo de visibilidade. Pausa exige cinco segundos seguidos na região central. Uma última seção válida por leitura permite comparar finais conhecidos, finais sem ação medida e leituras sem final recebido. O fechamento de uma aba pode perder o último envio. Uma última seção pode coincidir com um avanço.

Uma posição exige metade do controle visível e o centro desobstruído. Uma ativação rápida ou pelo teclado pode suprir a exposição, identificada na coluna **Via interação**. Cada posição conta uma vez por leitura. Os indicadores globais de ação e de objetivo também contam uma vez por leitura, mesmo quando houve várias posições. Tentativas de checkout usam outra unidade, um envio válido do formulário na origem. Uma repetição válida é outra tentativa. Não se somam clique e envio.

As chegadas internas exigem um clique elegível seguido de troca para o destino esperado no mesmo documento em até dez segundos. Uma tentativa de saída não comprova chegada. Recarregamentos, novas abas e origens sem confirmação ficam sem origem conhecida. A informação transitória contém somente dois códigos e expira. Não há sequência persistente, identificação de visitantes únicos ou reconstrução do caminho de uma pessoa. Os registros usam o dia de recebimento. Viradas de dia, perda de envio e bloqueios podem deixar uma taxa sem base.

O navegador não declara autenticação, pagamento nem liberação de acesso. A ação do Google mede intenção. Os resultados de conta por e-mail exigem resposta do serviço de autenticação. A consulta operacional opcional mostra totais independentes, separados por ambiente. Sessões e vínculos de visitantes usam a criação da tentativa, faturas usam o início do período e incluem renovações, compras de curso usam a data de registro. Pagamento, vínculo, verificação do e-mail, direito de acesso e início de aula são estados diferentes. Os totais não permitem atribuir uma fatura à oferta ou ao resumo.

## Privacidade, ativação e retorno

1. Revisar a autorização de medição existente, o texto de preferências, as exceções de rota e as bases operacionais antes de ativar. A v2 reutiliza a escolha local de medição agregada. Não cria identificação, contato ou autorização para associar dados a uma conta. Sem permissão, após revogação ou com DNT/GPC, o observador não envia novas contagens. O servidor também respeita DNT e GPC. As requisições da API de contagem omitem credenciais e referência. Os formulários normais de autenticação carregam apenas a classe do dispositivo como acréscimo de medição.
2. O [SQL aditivo](../../make-it-fly-current/sql/behavior-pilot.sql) foi exercitado somente em PostgreSQL em memória. A criação da tabela real exige autorização própria, revisão de papéis e plano de retenção. A chave diária contém data, tela, evento, alvo e dispositivo. A consulta limita o histórico a 90 datas e os novos lotes removem linhas mais antigas. Com coleta inativa, a expiração física depende de rotina de manutenção separada.
3. A leitura administrativa pode ser liberada de forma independente com `APOGEE_BEHAVIOR_PILOT_REPORT=true` após preparar o esquema. A coleta exige `APOGEE_BEHAVIOR_ENABLED`, `APOGEE_CTA_ENABLED` e `APOGEE_BEHAVIOR_PILOT_ENABLED` em `true`. A oferta Grok depende também de `APOGEE_GROK_BEHAVIOR_ENABLED=true`. Quando a v2 assume a página, a v1 deixa de receber seus eventos. O histórico não é reclassificado nem somado.
4. A opção `APOGEE_PILOT_OPERATIONS_ENABLED=true` exige autorização adicional para as fontes operacionais e `STRIPE_MODE` definido como `test` ou `live`. Aplica-se somente a todos os dispositivos nas fichas relevantes ou na visão geral. Não faz chamadas à Stripe. Falhas dessa consulta mantêm o painel comportamental utilizável.
5. Antes de publicar, validar a revisão, o build, a autenticação real em homologação, a política de consentimento, os seletores nas páginas finais e a conciliação em ambiente de teste. Desabilitar a opção do piloto interrompe novos lotes v2 e permite que a v1 volte nas páginas que já possuíam cobertura. Para revisar a história, manter somente a opção de relatório v2. Não apagar a tabela na reversão.

## Revisão e evidências locais

Os caminhos a seguir partem de `make-it-fly-current/`. O ensaio ocorreu em 30/12/2026. As tarefas de projeto passaram, uma por vez, pela fila FIFO do Mac.

- Em `components/admin/pilot-panel.tsx:49–76`, uma ficha sem dados ainda podia sugerir zero tentativas. Agora ela explica a ausência de base. Em `:177–218`, os filtros, a série diária e as células de dispositivo distinguem falta de registro de zero. O cenário de volume alto não aumentou a largura do documento a 320 px. As tabelas usam regiões roláveis com foco por teclado.
- Em `components/analytics/pilot-observer.ts:80–101` e `:198–208`, a recuperação de acesso dispensa observador de mudanças, relógio de amostragem e eventos de interação. Em `lib/behavior.ts:49–78`, a atribuição da confirmação de entrada ou criação por e-mail depende da origem no servidor. A API pública recusa uma confirmação enviada pelo cliente.
- Em `lib/admin/pilot.ts:17–50`, os indicadores operacionais ficam separados e a guarda administrativa precede qualquer leitura. Em `components/admin/pilot-panel.tsx:137–160`, eles são identificados por ambiente e unidade. A exportação não carrega os resultados operacionais.
- A prévia local empacotou os componentes do painel e os filtros reais com uma fonte fictícia. Foram verificadas larguras de 320, 390, 768 e 1.440 px, envio pelo teclado, troca de cenário, oferta anual, Grok, Ferramentas, Entrada, Recuperação e ida e volta entre as versões com os filtros preservados. O navegador não apresentou erros ou avisos nos fluxos conferidos.
- `node --test --test-concurrency=1 tests/pilot*.test.mjs` passou em **15 de 15**. Foram usados eventos de navegador simulados, renderização das dez fichas, API, CSV e banco PostgreSQL descartável em memória. Houve testes de recusa, revogação, DNT, GPC, consulta com token, 800 e 801 px, repetição, foco, restauração, navegação, autenticação e resultados sintéticos de pagamento. O ensaio verificou as regras de acesso do curso e da assinatura antes e depois de pagamento, vínculo, verificação de e-mail e reembolso.
- `node --test --test-concurrency=1 tests/behavior*.test.mjs tests/cta-journey.test.mjs tests/blog-radar-measurement.test.mjs tests/member-toolbox-security.test.mjs tests/community-membership-page.test.mjs tests/community-sales-design.test.mjs tests/course-library.test.mjs tests/presentation-text.test.mjs tests/creation-actions.test.mjs tests/action-*.test.mjs tests/login-*.test.mjs tests/members-google-oauth.test.mjs` passou em **130 de 130**. A execução inicial detectou uma chamada do piloto quando a opção estava desligada. O retorno antecipado corrigiu essa regressão.
- `npm run typecheck -- --types next/image-types/global,node,react,react-dom` e ESLint nos arquivos alterados passaram. `npm run check:navigation` conferiu 119 páginas e 387 destinos literais. `npm run check:actions` passou nos 21 testes de ações, com sobreposição à bateria de regressão. Na raiz, `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py` passaram, sem novos achados ou erros de tokens. Também foram verificados os arquivos preparados com `git diff --cached --check`.

A prévia não comprova que todas as variações de controle estão presentes no site publicado. Ainda faltam o build integrado, a validação autenticada de ponta a ponta no Next e a conferência de cobertura após eventual ativação. A [etapa 1](etapa-1.md) registra uma divergência anterior no teste de integridade do CSS do Make It Fly, fora desta alteração e da bateria acima. Não foram usadas credenciais reais nem houve consulta ao banco remoto, cobrança, push, CI ou deploy.

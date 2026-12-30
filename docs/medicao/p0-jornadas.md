# P0 de medição das jornadas

Revisão local de 30/12/2026 sobre a base `b2a572d6`. A migração e o código foram [publicados em 30/12/2026](../apogee-routine-vps-deploy.md) com a revisão `e150f46e`. A amostra pública foi consultada sem executar JavaScript. Os ensaios de interação e escrita ocorreram em ambiente isolado.

A [revisão por endereço](p0-cobertura.csv) apresenta 139 fichas. O [mapa de ações](p0-posicoes.csv) identifica as 411 posições por modelo, incluindo as 181 novas. Filtre os dois arquivos pelo código da página. As colunas de evidência distinguem contrato, HTML da versão pública e componente executado no Chrome.

## O que mudou nos calendários

O acesso à agenda em P006 podia gerar uma intenção de navegação para P063 e terminar classificado como leitura sem ação. A marcação compartilhada de salvar também servia para links de entrada. Na amostra pública de Olimpíadas Científicas, os 11 controles de entrada que ficavam fora das posições anteriores foram reconhecidos como `list.login`. Nenhum deles confirma um salvamento.

| Tela | Antes | P0 | Como interpretar |
| --- | ---: | ---: | --- |
| P005 · Calendários | 3 | 4 | Abrir calendário, agenda, competições ou Radar |
| P006 · Calendário público | 4 | 27 | Consultar prazo ou oportunidade, navegar pelo mês, filtrar, entrar, pedir acesso, salvar ou remover |
| P052 · Meu calendário | 4 | 37 | Distinguir origem, combinações de filtros, Google Agenda, navegação, oportunidades e remoção de itens |
| P019 · Radar público | 6 | 27 | Separar a consulta da ficha, a agenda, os filtros, o cadastro e os planos |
| P020 · Resumo público | 3 | 14 | Separar consulta, compartilhamento e ações do cartão quando presente |
| P054 · Catálogo de membros | 6 | 25 | Diferenciar busca, filtros, visualização, ficha, coleção e agenda |
| P055 · Ficha de membros | 4 | 8 | Pedidos de salvar e remover. Sem confirmação assíncrona nesse formulário |
| P056 · Para você | 3 | 16 | Separar recomendação, dispensa, acesso à ficha, compartilhamento e agenda |

O objetivo principal de P006 continua sendo abrir uma oportunidade. O link de login, o pedido de acesso, a operação solicitada e a resposta têm significados diferentes. Os cartões com resposta assíncrona separam estado confirmado, falha e redirecionamento. A contagem de respostas cobre o componente compartilhado de P006, P019, P020, P052, P054 e P056 quando disponível. Uma confirmação pode corresponder a um estado já existente. A troca de tela antes do retorno ou a retirada de consentimento pode impedir a medição da resposta. A remoção direta da lista em P052, os formulários comuns, a conexão com Google Agenda e a inclusão em coleção registram intenção.

## Como ler os números

- **Abertura** registra a inicialização consentida da jornada. **Leitura** requer uma amostra com a tela visível e em foco. São ocorrências, inclusive em novas visitas de uma mesma pessoa.
- **Ações por posição** considera a primeira ativação de cada posição por leitura. A taxa usa essa contagem sobre as exposições. A exposição pode ser inferida pelo acionamento rápido ou uso do teclado. As ativações seguintes aparecem como repetições, inclusive em cartões diferentes da mesma posição. O volume de ativações corresponde à soma de primeiros acionamentos e repetições. Tentativas de checkout e respostas são outros indicadores e não devem entrar nessa soma.
- **Leituras com ação** conta uma única vez a leitura com pelo menos uma ação monitorada. Um formulário com envio nativo usa o envio como ação e evita somar o clique no botão e o envio. Tocar em uma região sem controle ou tentar enviar um formulário bloqueado pela validação nativa não caracteriza um envio.
- **Outros controles** agrupa links, botões, menus, expansores, downloads, envios e alterações de filtros elegíveis por tipo. Essa categoria não recebe taxa de exposição e não identifica qual link específico foi acionado. A área de mídia P047 só aceita as posições autorizadas. Controles de consentimento estão excluídos.
- **Final sem ação monitorada** identifica uma leitura com última seção conhecida sem uma ação aceita. Isoladamente não demonstra abandono. Uma navegação de saída indica intenção. O carregamento efetivo do destino depende da medição nessa tela.

A cobertura ampliada pode elevar o total de leituras com ação e reduzir finais sem ação. Compare dias completos após a implantação. O histórico fica preservado sem recalcular cliques antigos. Repetições e respostas só têm cobertura a partir da nova versão. Os indicadores históricos da v1 e as jornadas detalhadas podem observar a mesma visita e não devem ser somados.

## Bots e visualizações

A [revisão seguinte de classificação de tráfego](p0-trafego.md) acrescenta a comparação por página. A medição começou às 20h13 de Brasília.

A versão dos calendários documentada aqui não classifica as aberturas, leituras, saídas ou cliques por origem humana ou automatizada. O rastreador depende de execução no navegador e consentimento. A API aplica origem, formato, vocabulário, preferência do navegador e limite de frequência. O observador de jornadas exige eventos confiáveis do navegador para os controles. A automação do Chrome passou por essa verificação nos testes isolados.

No teste local com armazenamento em memória, a API aceitou os mesmos eventos válidos nas versões 1 a 4 para um agente de teste e outro declarado como robô. O sinal de recusa do navegador interrompeu a coleta. O histórico agregado não guarda esse dado. Não é possível estimar retrospectivamente a fração humana a partir dele.

Para uma próxima versão, medir separadamente requisições HTTP e aberturas com consentimento. Classificar em tempo de coleta a automação identificada, o tráfego de testes conhecido e o tráfego sem classificação. Apresentar engajamento observado em coluna separada. A ausência de clique não indica robô. Avaliar falsos positivos antes de filtrar o painel. Não armazenar IP, agente de navegador bruto ou identificadores individuais para essa comparação. Esta proposta não foi ativada.

## Evidências e lacunas

| Verificação | Resultado |
| --- | --- |
| Inventário | 50 modelos diretos, 2 documentos medidos na origem, 18 rotas operacionais, 57 de teste restrito e 12 atalhos |
| Coleta direta | 38 modelos detalhados, 2 formulários com sinais mínimos e 10 com abertura apenas. A versão 2 reúne 117 posições, a versão 3 reúne 18 e a versão 4 reúne 276 |
| Simulação de contrato e API | 732 cenários em celular e computador, 2.154 lotes aceitos, 1.464 recusas por DNT ou GPC e comparação do resumo com o detalhe em 48 modelos v2 e v4 |
| Blog | 159 códigos públicos exercitados nos dois modelos e nos dois dispositivos, totalizando 636 dos 732 cenários. Os demais conteúdos dinâmicos seguem por modelo, sem identificar oportunidades |
| HTML público antes da publicação | 24 respostas, sendo 23 com marcação em 21 modelos, incluindo 3 posts, e um redirecionamento de P013. Foram encontradas 134 posições distintas. As demais dependem de estado, acesso, outra variante ou novos marcadores. A ausência na amostra não prova defeito |
| Chrome isolado | Cartão real com respostas simuladas nas seis configurações de página, mais lista, mês, hoje, anterior, próximo e dia em P006 e P052. Foram 36 posições verificadas com toque a 390 px e Enter a 1.366 px, sem tráfego real para a aplicação |
| Persistência | Banco PostgreSQL temporário via PGlite com histórico anterior à migração. A API, o relatório, a proteção de volume e o CSV foram exercitados com dados fictícios |
| Regressão | 182 testes de jornadas e fluxos relacionados, 21 testes de ações, tipos e ESLint dos arquivos alterados aprovados. Navegação verificada em 119 páginas e 391 destinos. Sincronização de ações e verificação de design aprovadas |

Os testes de contrato verificam códigos aceitos e contagem. Não equivalem a percorrer todas as telas autenticadas. Faltam o fluxo completo com perfis reais nos 28 modelos sem amostra pública, a gravação protegida P013, estados condicionais e a verificação de dados orgânicos depois da publicação. Os testes não cobrem todos os cliques físicos. Não houve nova execução da suíte integral do repositório nesta revisão.

## Reprodução e publicação

Na raiz, executar `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check`. Na aplicação, seguir a fila de tarefas local e executar os comandos abaixo em sequência. Os ensaios adicionais de navegador e HTML usam amostras e componentes isolados, fora da suíte do repositório.

```sh
npm run typecheck -- --types next/image-types/global,node,react,react-dom
npm run check:navigation
npm run check:actions
node --test --test-concurrency=1 tests/behavior*.test.mjs tests/pilot*.test.mjs tests/content-journeys.test.mjs tests/page-journeys.test.mjs tests/journey-actions.test.mjs tests/cta-journey.test.mjs tests/blog-radar-measurement.test.mjs tests/calendar-*.test.mjs tests/google-calendar.test.mjs tests/radar-calendar*.test.mjs tests/radar-dismissal.test.mjs tests/navigation-return.test.mjs tests/members-radar-entry.test.mjs tests/member-experience.test.mjs tests/privacy-policy.test.mjs tests/opportunities-*.test.mjs
```

1. Com autorização específica para banco, verificar as restrições existentes e aplicar uma vez [behavior-interactions.sql](../../make-it-fly-current/sql/behavior-interactions.sql) antes de habilitar o novo cliente. A transação amplia as listas de eventos e restringe respostas. Em caso de falha, interromper a publicação.
2. Com autorização de publicação, validar a revisão, o serviço e os fluxos com perfis de teste em ambiente isolado. Conferir login, acesso sem permissão, membro habilitado, envio, erro, retorno e recusa. Não misturar ensaios com dados orgânicos.
3. Após a publicação, confrontar painel, exportação e totais agregados por página e dispositivo. Verificar separadamente `any_click`, `click`, `repeat`, `goal` e `result`. Registrar a primeira data completa com a nova cobertura. Respeitar as proteções de baixo volume.
4. Em caso de reversão, preservar os contadores novos e usar leitores compatíveis com os novos alvos. Não remover histórico nem reaplicar restrições que rejeitem linhas já presentes.

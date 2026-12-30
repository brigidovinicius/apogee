# Medição de comportamento da Apogee • Etapa 1

Implementação local de 30/12/2026 na branch `feat/medicao-etapa1-20261230`. A leitura da etiqueta OCI da imagem do serviço web indicou `2e449196183aa591ebe8a1d735897ef64cd68956`, com saúde normal, no início desta entrega. Essa revisão foi a base do trabalho. A publicação permanece separada.

## Como usar

1. Abra `/admin/comportamento`. O padrão cobre todas as categorias e todos os dispositivos nas últimas 30 datas, incluindo o dia em curso. O calendário segue Brasília.
2. Use **Páginas e cobertura** para comparar as 34 categorias. Há 29 categorias no contrato de leituras e 5 básicas. Os números contam ocorrências permitidas. Uma mesma pessoa pode aparecer várias vezes.
3. Abra **Conferir cobertura por endereço** e procure `/membros/ferramentas` ou `P048`. O inventário tem 139 fichas. Os links levam à categoria disponível preservando período e dispositivo. O modo previsto e a etapa são informações de planejamento.
4. Para reproduzir a seleção do pedido inicial, use `/admin/comportamento?pagina=grok_offer&dias=30&dispositivo=all#acoes`. Em **Detalhamento das ações**, cada linha mostra página, tipo, alvo, dispositivo e contagem. **Ver seções e botões** abre o mapa de leituras, quando disponível.
5. Em **Buscar e exportar eventos**, escolha um evento ou procure um rótulo ou código, por exemplo `checkout_start`. A busca é local à tabela e à exportação. O restante do painel segue os filtros gerais. Use termos do catálogo, pois o termo de busca fica na URL.
6. O CSV inclui todas as combinações filtradas e as datas, inclusive as linhas fora da página visível. O arquivo contém totais do período por página, evento, alvo e dispositivo. Cada consulta usa os dados disponíveis naquele momento. Um dia parcial pode mudar entre tela e download.

## Regras de leitura

- As opções de 7 e 30 dias com hoje mantêm a comparação semanal entre os dois últimos blocos completos de sete dias. Os períodos completos e personalizados comparam o intervalo com o anterior de mesma duração. O início e o fim entram no cálculo. Datas personalizadas precisam estar encerradas e dentro das 90 datas de retenção, incluindo hoje.
- Cada indicador usa o primeiro registro ainda disponível no recorte de página e dispositivo. Esse marco pode ser posterior à ativação da medição. A coleta contínua não pode ser provada pelos contadores. A ausência de histórico fica separada de zero eventos registrados após o início do histórico.
- Variações percentuais exigem uma base positiva e dois períodos completos depois do primeiro dia registrado do indicador. Com base zero e histórico suficiente, o painel mostra a diferença absoluta.
- A taxa de leituras com clique usa a soma de `reading_action` dividida pela soma de `reading_start`. As visualizações são acompanhadas separadamente. Uma ação pode ser uma tentativa ou uma confirmação. Não equivale automaticamente a venda, pessoa única ou abandono.
- Apenas as 44 fichas com correspondência no contrato atual apontam para as 34 categorias. As demais 95 incluem páginas fora deste painel, superfícies operacionais, testes e atalhos. Ausência de correspondência não prova ausência de atividade. A existência de uma chave histórica também não comprova que uma página continua acessível.
- Os grupos compartilhados, como artigos e guias ou as telas de aprendizagem, mantêm seus totais originais. Os dois artigos com eventos específicos do Radar continuam identificáveis nesses eventos. Separar os demais conteúdos depende da coleta futura.

## Catálogo inicial e exceções

O [inventário por modelo](../../make-it-fly-current/contracts/behavior-inventory.json) fixa as chaves P001 a P139. A distribuição pelas quatro etapas é 18, 32, 35 e 54. A referência [catálogo público v1](catalogo-publico-v1.csv) preserva a ordem e as chaves do levantamento de 29/12/2026. Ela fica fora do aplicativo. São 13 páginas fixas e 1.158 itens com código próprio, incluindo 1.008 oportunidades, 144 artigos, 4 calendários e 2 guias. O teste confere domínio, unicidade, família de cada caminho e integridade da versão congelada. Na individualização, vincular cada item à entidade editorial estável antes de coletar. Não gerar novamente pela ordem do sitemap.

| Fichas | Verificação da etapa 1 |
| --- | --- |
| P017, P089, P090, P091, P097, P139 | Home alternativa, prévias, painel e revisão do design ficam fora da medição pública. |
| P083, P084 | Gravação e login encaminham ao evento e à entrada canônica. |
| P085, P086, P129, P130, P131 | O roteador resolve os atalhos de Make It Fly, Radar e Participar antes da montagem do destino. |
| P087, P088 | A curadoria e a criação de posts exigem autorização antes do encaminhamento. |
| P120, P121 | Os dois atalhos do aplicativo Radar apontam para os destinos previstos na Apogee. |
| P132 | O atalho de aula distingue acesso negado, material indisponível e encaminhamento autorizado. |

## Implementação e limites

O painel e `GET /api/admin/comportamento/exportar` executam a guarda administrativa antes do acesso aos contadores. Há uma leitura por requisição de `apogee_behavior_daily`, limitada à retenção e à seleção de página e dispositivo. A busca é feita em memória. A consulta não precisa de contas, sessões, eventos brutos ou texto digitado. O CSV é privado, sem cache, em UTF-8 e com proteção contra fórmulas. As páginas de resultados têm 50 linhas, com desempate determinístico.

Esta entrega não altera o coletor, consentimento, banco de produção, rotinas de retenção, formulários, checkout ou autenticação. A prévia usa dados sintéticos e substitui a camada de acesso e a navegação do Next. O relatório autenticado e os totais do banco real, inclusive as 26 ações do levantamento anterior, continuam sem reconciliação nesta versão. Medir tempo de resposta e memória com volume representativo antes de aumentar a retenção ou o número de dimensões.

## Revisão da interface

### Achados

| Prioridade | Arquivo e linha da entrega | Observação |
| --- | --- | --- |
| Alta | `app/admin/comportamento/page.tsx:57` | Uma categoria com visualizações podia sugerir zero em indicadores sem histórico. A referência precisa ser individual por métrica. |
| Alta | `components/admin/behavior-events.tsx:51` | O antigo limite de 500 combinações impedia verificar ações pouco frequentes. A busca precisa alcançar o conjunto completo. |
| Baixa | `components/admin/behavior-events.tsx:51` | Na primeira prévia, um único resultado aparecia com plural e intervalo redundante. |
| Baixa | `components/admin/behavior-report.module.css:1` | Na prévia isolada, a distância entre blocos dependia de um token do contêiner externo. |

### Correções conferidas

- A seleção controla cartões, tabela, séries e blocos específicos. O resumo consulta o histórico de cada indicador na categoria. A busca alcança todas as linhas e o caso unitário exibe “1 combinação”. O espaçamento tem um valor de reserva.
- Na demonstração isolada, a busca de cobertura por `/membros/ferramentas` retornou P048. O filtro da oferta Grok, celular e datas personalizadas mostrou somente os relatórios pertinentes. No cenário de volume, a página 21 de 21 exibiu “Iniciar checkout” com uma ocorrência. Buscar o mesmo texto retornou uma linha.
- Testes de largura em 320, 390, 768 e 1.440 pixels sem rolagem horizontal da página. As tabelas largas têm áreas de rolagem próprias. Teclado no seletor de indicador e na barra diária com Home, seta direita e End. A tabela expandida mostrou 30 datas e o cabeçalho. Cenários sem eventos e com uma visualização conferidos em 320 pixels.

## Validação local

Os comandos de projeto passaram pela fila FIFO do Mac, um por vez. Nenhum serviço do usuário foi interrompido.

- Na raiz, `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256` e `python3 -B scripts/sync_actions.py` passaram. O verificador `python3 -B scripts/check-design.py` informou zero achados novos e zero erros de tokens.
- Em `make-it-fly-current`, `npm run typecheck -- --types next/image-types/global,node,react,react-dom` passou. Neste checkout sem `next-env.d.ts` gerado, a chamada sem tipos explícitos não reconheceu três imagens WebP. O gerador de tipos do Next recusou a opção de CSS existente sem Webpack. A configuração do aplicativo foi preservada.
- `node --test --test-concurrency=1 tests/presentation-text.test.mjs tests/deployment-isolation.test.mjs` teve 11 aprovações em 12 testes. A lista de rotas e o texto passaram. O teste de integridade em `tests/deployment-isolation.test.mjs:310` falha no CSS de Make It Fly. Conferido na revisão de origem por `git show 2e449196:make-it-fly-current/components/landing/make-it-fly-v2.module.css | shasum -a 256`. O hash do arquivo original já começa com `c308341c` e o teste espera `0cb0e086`. A entrega preserva ambos.
- `node --test --test-concurrency=1 tests/behavior-report.test.mjs tests/behavior-inventory.test.mjs tests/behavior-insights.test.mjs tests/behavior.test.mjs tests/cta-journey.test.mjs tests/blog-radar-measurement.test.mjs tests/action-*.test.mjs tests/creation-actions.test.mjs` passou em 72 de 72 testes, sem exclusões. O teste do roteador passou a resolver os destinos no ambiente de servidor antes de simular a montagem no navegador.
- A amostra de 1.007 combinações válidas gerou 21 páginas e 1.007 linhas de dados no CSV integral, com 2.013 ocorrências. A ação menos frequente apareceu na última página, na busca e na exportação. Os testes também reconciliam dia, categoria e dispositivo, validam o acesso negado antes da conexão e exercitam a consulta com PostgreSQL em memória e dados fictícios. O ensaio de atalhos verifica uma abertura no destino com permissão e nenhuma sem permissão, com o coletor ligado a uma saída simulada, sem transmissão.
- `npm run check:navigation` validou 119 páginas e 383 destinos literais. O inventário de medição também inclui o Radar independente, exceções, documentos e atalhos. `npm run check:actions` passou nos 21 testes. ESLint nos arquivos TypeScript do painel e nos dois testes novos, `git diff --check` e verificação do conteúdo preparado para commit passaram.
- O teste do navegador utilizou a prévia isolada com os componentes do painel. Os scripts completos com autenticação do Next, build integrado, CI e teste com dados reais não foram executados. Não houve envio para repositório remoto nem publicação.

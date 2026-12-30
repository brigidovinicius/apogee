# Jornada dos posts do Blog · Etapa 3

Entrega local em 30/12/2026 na branch `feat/medicao-etapa3-20261230`, sobre `cbfa7f1e`. Escopo revisto a pedido do usuário. Apenas o post público (P004) e o mesmo post na área de membros (P035) recebem a nova medição. As listagens existentes fornecem a posição do link de entrada só em memória. Nenhuma outra família entra no catálogo desta etapa.

## Consultar e comparar

Em **Comportamento**, abra **Jornadas dos posts**. O endereço administrativo é `/admin/comportamento?versao=3&pagina=all&dias=30&dispositivo=all#acoes`. A consulta e as exportações exigem o perfil de administrador. A coleta vem desligada.

- A visão geral mostra aberturas, leituras em foco, chegadas ao final e leituras com ação. A tabela ordena os títulos por aberturas e desempata pelo código estável. A busca por título ou código afeta a lista e sua exportação. O resumo mantém o período, a área e o dispositivo selecionados.
- Abra o título para ver a jornada do post. Alterne entre as duas áreas e o total combinado. **Voltar à lista** mantém a busca, a página do catálogo e os filtros atuais. As telas usam o mesmo código editorial. Uma leitura em cada tela gera duas aberturas.
- Compare períodos de 7 ou 30 dias completos ou defina datas encerradas dentro das últimas 90 datas de Brasília. A comparação do objetivo usa um período anterior da mesma duração, com pelo menos uma abertura exibível por dia em ambos os períodos. Nos intervalos com hoje, o último dia está em andamento.
- **Exportar lista em CSV** reúne todos os resultados da busca, inclusive os das demais páginas. **Exportar resumo diário em CSV** traz os totais por área, dispositivo, dia e indicador. **Exportar detalhes em CSV** inclui os eventos e posições do post escolhido. Os arquivos usam a janela atual e as mesmas restrições do painel.

## O que cada sinal permite concluir

| Pergunta | Leitura |
| --- | --- |
| O post foi aberto? | Uma abertura por montagem autorizada, inclusive ao retornar pelo cache de navegação. A leitura em foco começa com a tela visível e a aba em foco. Não há contagem de pessoas únicas. |
| De onde veio a leitura? | Destaque, lista ou outro post, quando um clique confiável é seguido de uma abertura compatível no mesmo documento em até dez segundos. Acesso direto, nova aba e origem não observada ficam desconhecidos. |
| Até onde avançou? | Marcos cumulativos de 25%, 50%, 75% e 100% do percurso rolável da página e de 15, 30 e 60 segundos em foco. O meio do texto usa a posição dos blocos editoriais. |
| Que trechos foram vistos? | Abertura, índice, texto, exemplo prático, meio, último trecho, fontes e final, conforme existirem. A visualização exige meio segundo contínuo. A pausa exige cinco segundos seguidos na região central. |
| A leitura chegou ao fim? | O bloco final ficou visível por pelo menos meio segundo. A taxa usa as leituras em foco. É possível saltar até o final sem ler tudo. |
| O que gerou ação? | Voltar, compartilhar, usar o índice, abrir outro post, seguir links e consultar referências. A taxa por controle usa as exposições desse controle. Interação antes da amostragem infere exposição e recebe indicação própria. Um clique em compartilhar não confirma o envio. |
| Onde a leitura parou? | Última seção conhecida e finais conhecidos sem ação. Fechamentos sem sinal ficam fora da contagem de finais conhecidos. Cliques de saída indicam intenção. Não há encadeamento de sessões ou identificação de leitores. |

Cada sinal conta no máximo uma vez por leitura e posição. O dia é o do recebimento. Uma leitura atravessando a meia-noite ou um lote perdido pode separar uma ação da sua base. O painel evita taxas com denominador ausente ou inferior ao numerador. As taxas servem para localizar trechos que merecem revisão. Não demonstram causalidade.

Para priorizar melhorias, escolha um período completo e compare primeiro os posts com mais leituras em foco. Se a chegada ao fim for baixa, confira a última seção e as pausas antes de alterar o texto. Se houver muitas exposições de um controle e poucos acionamentos, revise a posição e o rótulo. Repita a análise no celular e na área de membros. Registre a hipótese e compare depois com outro intervalo equivalente.

## Catálogo e limites

A migração aditiva [behavior-content.sql](../../make-it-fly-current/sql/behavior-content.sql) associa uma única vez os 144 endereços de referência P004 do [inventário inicial](catalogo-publico-v1.csv) encontrados em publicação elegível ao ID editorial. A chave preservada vai de K0001 a K0144. Os demais posts recebem K seguido de 10000 mais o ID editorial. A chave não depende do título nem de mudanças posteriores no endereço. A reutilização de um endereço por outro registro não reaproveita a chave. Um endereço alterado antes da migração pode não coincidir com o inventário e receber a chave nova. Conferir o mapeamento antes de ativar.

A visão de catálogo reflete automaticamente os posts publicados e os agendados a partir da data de liberação. Rascunhos, posts fora de publicação e marcados para não indexar ficam fora da coleta. O histórico de um post retirado permanece consultável pelo código com título genérico, sem divulgar seu título privado. A quantidade real de publicações não foi consultada.

Na ausência de uma chave permitida, a v3 não emite uma abertura nem cria atribuição por aproximação. O resumo confere a soma das aberturas dos itens antes de apresentar o resultado. Um post sem registro exibível pode ter recebido visitas. A categoria antiga mistura artigos e guias e não permite distribuir aberturas passadas por título.

A regra inicial de proteção omite do painel e dos CSVs os recortes com menos de **cinco aberturas por post, área, dia e dispositivo**. Essa escolha é provisória. O mesmo conjunto de recortes é omitido antes de qualquer soma, inclusive em períodos maiores. Isso pode retirar uma parcela relevante do tráfego de posts pouco visitados. Cinco aberturas podem vir de uma só pessoa. A regra não é garantia de anonimato. Verificar o impacto antes de ativar a coleta.

## Preparação para ativação

1. Revisar a política e o aviso de medição para explicitar os contadores por post publicado. A versão atual usa a escolha de medição agregada já existente. Confirmar o tratamento do baixo volume e conferir a carga no ambiente autorizado.
2. Com autorização própria para o banco, validar e aplicar a migração uma vez antes de ligar o recurso. A tabela de contadores é separada e não altera `blog_post`. Conferir códigos, permissões, publicação, agendamento, arquivamento e acesso administrativo.
3. `APOGEE_BEHAVIOR_ENABLED`, `APOGEE_CTA_ENABLED` e `APOGEE_CONTENT_JOURNEYS_ENABLED` devem estar em `true` para coletar. A etapa independe da chave do piloto v2. A opção `APOGEE_CONTENT_JOURNEYS_REPORT=true` permite ler o histórico com a coleta v3 desligada. A publicação e as mudanças no ambiente são decisões separadas.
4. Confirmar a ausência de envios sem permissão, com DNT ou GPC e após revogação. O novo lote contém apenas tela, código editorial, dispositivo, evento e alvo fechado. O envio omite cookies e referência. Abertura e leitura v3 substituem as genéricas nas rotas de post no cliente atualizado. Os dois contadores editoriais de conversão que já existiam permanecem independentes. A série dos guias permanece agrupada. Abas com código anterior ainda podem emitir contagens antigas. Não somar séries.
5. Conferir duas fichas com dados controlados, o detalhe combinado e separado, as três exportações e as datas. Monitorar latência, erros e rejeições. O descarte de contadores com mais de 90 datas ocorre na próxima escrita válida. Se não houver tráfego ou a coleta for suspensa, prever expurgo operacional independente. O painel limita as consultas a 90 datas mesmo assim.
6. Para interromper, desligar `APOGEE_CONTENT_JOURNEYS_ENABLED`. A API descarta novos lotes da versão desligada. Atualizar os clientes para voltar ao comportamento anterior. Preservar a tabela e documentar a janela de transição.
## Revisão local de experiência

- **Administração**. A prévia isolada usa o componente do painel com dados simulados, títulos aproximados dos endereços de referência e navegação local. As larguras de 320, 390, 768 e 1440 px não aumentaram a largura do documento no resumo nem no detalhe. As tabelas têm rolagem própria. Foram testados estados vazio, protegido e de grande volume.
- **Corrigido e retestado** em `components/admin/content-panel.tsx:28–48,65–78`. A busca de um resultado usava o plural. No celular, o link para a ficha rolava até os filtros e cortava o título. A abertura agora posiciona o cabeçalho completo. Em 320 px o título longo de K0099 ficou inteiro, entre 27 e 217 px. O retorno preservou a página 8 de 8. A busca por K0002 via Enter mostrou um resultado.
- **Filtros** em `components/admin/behavior-filters.tsx:14–44`. No exemplo K0002 foram conferidos público e membros juntos, membros separadamente, celular, sete dias completos, comparação com a semana anterior e retorno à busca. No cenário protegido o detalhe ficou sem números exibíveis.
- **Visitante e membro** em `components/blog/blog-article.tsx:66–67,81,111–113,142`. Uma primeira execução detectou marcadores de leitura nos parágrafos mesmo com a coleta desligada. O código agora exige um post resolvido. A renderização isolada conferiu os dois modelos, a exclusão por não indexação e a preservação do texto e das referências.
- **Pendente para publicação**. Conferir o ambiente Next completo, a sessão administrativa real, as páginas públicas e de membros em navegadores reais, zoom de 200%, texto ampliado, movimento reduzido, temas e leitores de tela. O teste de teclado foi parcial. A prévia não testa a autenticação, a entrega dos lotes na rede ou a carga da infraestrutura real.

## Validação técnica local

O banco de teste PostgreSQL em memória (PGlite) recebeu registros sintéticos. A migração resolveu os 144 endereços P004 da referência. A troca de título e de endereço preservou o código, um post diferente que usou o endereço antigo recebeu outro código e o arquivamento retirou os dados editoriais do detalhe. O teste de duas fichas conferiu 18 aberturas exibíveis, 13 públicas mais 5 na área de membros, 6 de celular mais 12 de desktop e 11 mais 7 nos dois posts. Uma célula de 4 aberturas ficou protegida. O clique do primeiro post não apareceu no segundo. A exportação de 146 títulos atravessou as páginas da lista. O cenário ampliado de 1.585 posts e 4.350 células trouxe 30 totais diários e 20 linhas de catálogo na página solicitada.
Verificações executadas individualmente pela fila local, sem iniciar Docker.

- `node --test --test-concurrency=1 tests/behavior*.test.mjs tests/cta-journey.test.mjs tests/blog-radar-measurement.test.mjs tests/member-toolbox-security.test.mjs tests/community-membership-page.test.mjs tests/community-sales-design.test.mjs tests/course-library.test.mjs tests/presentation-text.test.mjs tests/creation-actions.test.mjs tests/action-*.test.mjs tests/login-*.test.mjs tests/members-google-oauth.test.mjs tests/pilot*.test.mjs tests/seo.test.mjs tests/blog-reference-links.test.mjs tests/calendar-{filters,usability}.test.mjs tests/radar-{calendar,catalogue,detail-access,member-feed,amplitude-consent}.test.mjs tests/opportunities-{access,content}.test.mjs tests/members-radar-entry.test.mjs tests/content-journeys.test.mjs` passou em 275 de 275 casos.
- Após restringir o efeito da chave de ativação aos posts e incluir o cenário de perfis, `node --test --test-concurrency=1 tests/content-journeys.test.mjs tests/pilot-observer.test.mjs tests/blog-radar-measurement.test.mjs tests/blog-reference-links.test.mjs` passou em 21 de 21 casos. As duas rodadas têm testes em comum.
- `npm run typecheck -- --types next/image-types/global,node,react,react-dom` e ESLint nos arquivos TypeScript e testes alterados passaram. `npm run check:navigation` validou 119 páginas e 388 destinos literais. `npm run check:actions` passou nos 21 casos.
- `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256` e `python3 -B scripts/sync_actions.py` passaram. `python3 -B scripts/check-design.py` indicou zero novos achados e zero erros de tokens. `git diff --check` e `git diff --cached --check` passaram.

Não foram executados build completo do Next, CI remota, consulta ou migração do banco real, envio ao repositório remoto ou publicação.

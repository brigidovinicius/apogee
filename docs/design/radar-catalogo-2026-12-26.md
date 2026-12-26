# Radar da Apogee · revisão visual de 26 de dezembro

Trabalho local sobre `e77df26`, usando o catálogo anterior às duas rodadas de UX, em `65f46e1`, como referência de comparação. A solicitação mais recente preserva os banners de topo das páginas. Foram mantidos os componentes originais de abertura, as ilustrações e os textos. Os atalhos, controles e resultados abaixo deles usam a paleta, as famílias de fonte e os papéis de botão do produto.

## Diagnóstico e alterações

| Tarefa | Evidência na revisão | Mudança na aplicação |
| --- | --- | --- |
| Procurar uma oportunidade | No celular, o link de atividade, as categorias e os controles ocupavam linhas inteiras antes dos resultados. | `components/opportunities/radar-tabs.tsx` e `opportunities-board.tsx` nas linhas 283 e 537 agrupam os destinos, a busca e os modos de leitura. A faixa de destinos tem rolagem horizontal em telas estreitas. |
| Comparar oportunidades | O cartão antigo repetia a data do contador, limitava o título a três linhas e misturava ações de destaque parecido. | `components/opportunities/opportunities-board.tsx` nas linhas 614, 648 e 654 preserva o nome completo, distingue a inscrição da realização e dá prioridade ao detalhe. A grade e a lista usam os mesmos dados. A escolha de visualização é local à tela. |
| Conferir uma ficha | A ficha de membro repetia o título como H1 e como H3. | `app/membros/oportunidades/[id]/page.tsx` mantém o H1 e exibe resumo, requisitos, datas, procedência e ações. |
| Encontrar as datas salvas | As configurações de sincronização e os filtros apareciam antes da agenda. A falha simulada da fonte também interrompeu a renderização da página. | `app/membros/meu-calendario/page.tsx` nas linhas 34, 41 e 51 separa a configuração da navegação e oferece nova tentativa, preservando os itens salvos. |
| Organizar e personalizar | As telas de preferência e as listas de coleções usavam espaços e tratamentos diferentes. | `components/members/radar-personalization.module.css`, `members.module.css`, `components/opportunities/collections.module.css` e `calendar.module.css` refinam os agrupamentos, títulos, listas e estados de seleção. |

## Verificações locais

- `python3 -IB scripts/verify_ux.py` e `shasum -a 256 -c .agents/skills/ux.sha256`. Conferência das pastas e leitura das versões locais, sem instalar nem atualizar skills.
- `python3 -B scripts/check-design.py` pelo motor local verificado. Impeccable 0.1.32 sem achados ou erros de tokens.
- Compilação por webpack no modo de prévia local, lint direcionado e testes Node em série pela fila. O escopo dos testes inclui Radar, calendários, navegação do Google Agenda, oportunidades, datas e contadores.
- O navegador interno acessou o aplicativo compilado com o mesmo perfil anual de teste em ambas as versões. A simulação usa um banco descartável e respostas locais com 28 exemplos. Os controles de cenário ficam fora do aplicativo.
- Com um item, o contador usou o singular. Sem itens, apareceu a mensagem de catálogo vazio. Com 1.007 itens, foram exibidos 24 na primeira de 42 páginas. Com a fonte indisponível, o catálogo ofereceu nova tentativa. Os nomes extensos quebraram em mais linhas sem corte no cartão. O roteiro incluiu claro e escuro e ampliação da fonte pelo ambiente de teste.

## Limites

A prévia não valida o catálogo real, conversões, sincronização com o Google, cobrança ou envio de mensagens. Ampliação de texto não equivale a zoom integral do navegador. A revisão não inclui comparação com participantes reais, auditoria completa com leitor de tela ou aprovação de publicação.

## Resultado com os banners restaurados

A compilação local terminou com 70 de 70 páginas estáticas geradas, o lint direcionado passou e os 260 testes selecionados passaram. O navegador interno confirmou a linha de ações em 390 px, o texto de ordenação sem a quebra no meio da palavra a 320 px e o retorno da agenda após a falha simulada. Durante a falha, a tela exibiu os títulos salvos, um aviso e a ação de tentar novamente. As páginas de recomendações, preferências, atividade, calendário, coleção e catálogo público carregaram com o cenário normal restaurado. Nenhuma publicação foi executada.

# Usabilidade do Radar, Usuários e Trilha

9 de dezembro de 2026. Primeira etapa da auditoria de usabilidade, sobre a revisão `714ceaa`.

## Decisões de interface

- **Radar público e de membros.** A busca mantém o campo na mesma posição da ordem de foco quando os resultados mudam. As categorias comunicam sua seleção com `aria-pressed`. O link do detalhe volta ao título dos resultados com os filtros e a página de origem. [Apple Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility/) · [Apple Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback/)
- **Admin → Usuários.** A lista se ajusta à largura disponível e quebra identificadores longos. A paginação mantém a busca e o papel selecionados e leva a leitura a Contas encontradas. Escape fecha o menu compacto e devolve o foco a Menu. [Apple Layout](https://developer.apple.com/design/human-interface-guidelines/layout/) · [Apple Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility/)
- **Trilha → Primeiro deploy.** A página usa o título do guia como H1 acessível. O atalho Conclusão da atividade usa o rótulo existente e leva ao bloco de progresso após o guia. [Apple Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility/)

As mudanças usam os componentes, textos e papéis visuais da Apogee. A paginação reaproveita os rótulos Anterior e Próxima.

## Evidência no navegador interno

Os cenários foram executados numa prévia local com contas e dados fictícios.

| Área | Verificação |
| --- | --- |
| Radar de membros | Enter manteve o foco no campo tanto para uma consulta com resultados quanto para uma consulta vazia. A volta do detalhe preservou a página 2 e a âncora `#mural-title`, na mesma posição vertical (371 CSS px no cenário testado). |
| Admin → Usuários | A consulta combinada de busca e papel retornou 50 contas na primeira página e 11 na segunda, com 61 contas distintas. Enter navegou nos dois sentidos mantendo os filtros. Na página 2, o título dos resultados ficou a 104 CSS px do topo da janela e o Tab seguinte alcançou a primeira conta. A largura do documento ficou igual à da janela em 320, 390, 768, 841, 900, 1024 e 1280 CSS px. Um e-mail longo em uma conta expandida também coube a 320 CSS px. |
| Menu compacto do Admin | A 390 CSS px, Escape fechou o menu e devolveu o foco a Menu tanto a partir do acionador quanto de um link interno. |
| Trilha → Primeiro deploy | O atalho recebeu Enter, moveu o foco ao bloco Conclusão da atividade e o Tab seguinte chegou ao botão de conclusão. A atividade foi concluída e reaberta pela conta de teste. A largura do documento foi 390 CSS px em janela de 390 CSS px. |

Lint dos arquivos alterados, geração de tipos do Next e TypeScript passaram. Foram aprovados 55 testes direcionados. O Impeccable apresentou cinco achados da linha de base, zero novos e zero erros de tokens.

A rodada cobriu os percursos descritos acima. VoiceOver, zoom a 200%, comparação visual de ambos os temas e a revisão publicada são validações pendentes. O percurso completo do sumário e da exportação do arquivo da Trilha ficou fora desta rodada.

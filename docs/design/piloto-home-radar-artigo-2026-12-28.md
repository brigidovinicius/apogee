# Piloto de design da Apogee

Revisão local de 28 de dezembro de 2026 sobre a base `b8feb4a`. Sem publicação.

## Parecer

| Jornada | Problema observado | Decisão e referência em `make-it-fly-current` |
| --- | --- | --- |
| Entrar pela home | O título e as mãos disputavam a primeira dobra em faixas separadas. A assinatura também perdia espaço em janelas baixas. | Usar a arte original de ponta a ponta, reservar altura para o cabeçalho e manter título e ações no fluxo. `components/home/journal-home.module.css` linha 168 e `components/home/creation/creation-scene.module.css` linha 126. |
| Explorar o Radar | Calendários e competições ocupavam linhas separadas. A descrição dos filtros quebrava em três linhas em uma coluna estreita de celular. | Agrupar os atalhos, dar a linha inteira ao resumo em telas estreitas e manter busca, categorias e filtros na proporção 8/2/2 quando o catálogo tem pelo menos 66 rem. `components/opportunities/opportunities.module.css` linhas 1426, 1483 e 1703. |
| Ler o artigo | O título repetia a categoria já indicada na navegação. A capa ocupava toda a largura antes do texto. | Usar título e capa em duas metades no desktop, empilhar no celular e centralizar índice, texto e fontes até 42,5 rem. `app/blog/blog.module.css` linha 174. |

A grade de `public/design-system/apogee.css`, linha 88, só vale dentro de `data-ap-layout`. A área de conteúdo tem no máximo 1320 px e usa 12 colunas acima de 1100 px, 8 até 1100 px e 4 até 760 px. A área de membros do Radar compartilha a busca. O cabeçalho de membro e as regras de acesso permanecem os mesmos.

Apenas a home inclui o fundo que ativa o novo parallax. A pesquisa Out of Office compartilha a arte e conserva o movimento anterior. O blog ativa a composição em `components/blog/blog-article.tsx`, linha 77, só para a versão pública de `como-apresentar-uma-ideia-de-negocio-em-um-pitch-curto-2dcec859e40f82f002ae1c4d`. O teste em `tests/blog-editorial.test.mjs`, linha 30, cobre esse artigo, a versão de membro e outro artigo.

## Validação

- Renderização local nas duas revisões com Next, banco isolado e dados de teste. Home, Radar público, artigo selecionado e artigo de controle retornaram HTTP 200. O corpo do artigo de controle permaneceu idêntico após remover scripts de desenvolvimento e normalizar links e recursos para a comparação.
- No navegador interno foram conferidas larguras de 320 a 1920 px na home e de 320 a 1440 px no Radar e no artigo. Sem excesso de largura do documento nas amostras. Verificados foco e expansão por Enter no filtro de categorias e no índice. O segundo link do índice levou a `#secao-2`.
- Na home a 1024 × 768, após 120 px de rolagem, a textura deslocou-se 17,9 px e a camada da estrela 8,6 px. Com movimento reduzido os dois deslocamentos permaneceram zerados. A abertura permaneceu clara com a preferência de tema escuro.
- Verificações do repositório com `git diff --check`, `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py`. Sem novos achados ou erros de tokens.
- Comandos da aplicação em série na fila local. ESLint e TypeScript passaram. O contrato de navegação verificou 119 páginas e 379 destinos literais. Os 99 testes selecionados passaram.

```sh
node node_modules/eslint/bin/eslint.js app/membros/oportunidades/page.tsx app/oportunidades/page.tsx components/blog/blog-article.tsx components/home/creation/creation-scene.tsx components/home/creation/motion.ts components/home/editorial-home.tsx components/opportunities/opportunities-board.tsx tests/blog-editorial.test.mjs
node node_modules/typescript/bin/tsc --noEmit --incremental false
node scripts/navigation-contract.mjs web
node --test --test-concurrency=1 tests/action-*.test.mjs tests/creation-actions.test.mjs tests/site-shell.test.mjs tests/blog-editorial.test.mjs tests/radar-catalogue.test.mjs tests/home-opportunities.test.mjs tests/site-usability.test.mjs tests/apogee-design-system.test.mjs tests/members-radar-entry.test.mjs tests/blog-reference-links.test.mjs tests/global-navigation.test.mjs tests/opportunities-access.test.mjs tests/seo.test.mjs
```

## Limites da comparação

O arquivo local contém as duas renderizações com recursos incorporados e a animação da home. O Radar usa doze eventos de teste. O artigo usa título e endereço do piloto, com texto, autoria, data e fotografia de exemplo. O comparador permite avaliar a apresentação e bloqueia ações externas. Login real, gravações, filtros conectados ao servidor, área autenticada em navegador, aviso de medição com dados reais e build de produção ficaram fora desta revisão.

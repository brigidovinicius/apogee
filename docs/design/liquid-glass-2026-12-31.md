# Janelas da Apogee em Liquid Glass

O modelo aprovado reúne a barra de janela com três controles, o material em azul e bege e as ilustrações de cada entregável. A mudança está isolada em `feat/liquid-glass-popups-20261231`. A revisão e os testes são locais.

## Avaliação e aplicação

| Superfície | Achado | Decisão |
| --- | --- | --- |
| Comunidade | A ficha dos entregáveis usava cabeçalho e fundo opacos. | Os cinco detalhes usam a mesma janela, inclusive quando abertos pela URL. As setas respeitam a lista publicada. A composição mantém o título, os exemplos e a ação de cada plano. |
| Loja, produtos, fotos, Radar, pesquisa e Caixa de Ferramentas | Cada diálogo definia sua própria sombra, rolagem e saída. | A barra fica visível enquanto o conteúdo rola. O vermelho fecha e o verde alterna o tamanho. O amarelo recolhe a janela sem desmontar o formulário. |
| Galeria, imagens de artigos, marcações de fotos e convites | Quatro operações usavam a confirmação nativa do navegador. | A operação depende da confirmação explícita. Fechar, minimizar ou cancelar não executa a ação. |
| Menus e medição | O menu público, a conta e as navegações compactas tinham acabamentos diferentes. | O material acompanha a superfície flutuante. O menu mantém seu expansor e o aviso mantém suas escolhas de consentimento. |
| Equipe IA e apresentação do Out of Office | Os documentos independentes não importam o componente React. | O exportador sincroniza o material e os controles. A política de conteúdo da aula segue restrita a um único script revisado. O documento original da apresentação permanece inalterado. |

## Verificação de experiência

- Comparei as fichas anteriores e atuais em prévia local do Next. No celular de 390 px, os controles têm áreas de toque de 44 px. Ajustei o espaçamento da trilha para melhorar a visibilidade da ação final. Em telas menores, o conteúdo rola sob a barra fixa.
- Exercitei a volta entre entregáveis, o fechamento por Escape e pelo controle vermelho, o tamanho ampliado, a restauração dos módulos expandidos e a persistência do e-mail fictício na loja. A navegação por links internos mantém a âncora de destino.
- Para as áreas restritas, montei os componentes reais numa página local temporária com dados sintéticos. Testei o prompt, a instalação da skill, as prévias de produto e de evento, a foto e o aviso de privacidade. Uma confirmação de teste incrementava um contador local. Cancelar preservava o valor. A página foi retirada antes da compilação.
- Nos dois documentos de aula, os controles abriram, ampliaram, minimizaram, restauraram e fecharam as janelas em 390 e 1440 px. Verifiquei a ocultação do atalho sem código e a abertura com uma figura de teste. A leitura de um QR real ficou fora do ensaio.
- O Chrome local simulou toque e larguras móveis. Nenhum celular físico estava conectado. A avaliação de texto sobre fundo composto foi visual. Os testes não envolvem envio de formulários, alterações de contas, compras ou publicação.

## Resultados

- A prévia local cobriu 320 × 640, 390 × 844, 768 × 900, 1280 × 720 e 1440 × 900 para cada ficha. Conferi a trilha em 812 × 375. A barra e a região interna couberam na largura em todos os casos. Verifiquei também os temas claro e escuro, a preferência por contraste mais alto, a redução de movimento, a animação e o arraste limitado à janela.
- No navegador interno, abri a Caixa por link direto, avancei para o Radar, minimizei e restaurei. Detectei perda do foco ao fechar. Após corrigir, o ensaio de teclado em Chrome confirmou que Enter, minimizar, restaurar e Escape devolvem o foco ao botão da Caixa e a URL a `#comunidade`. A ação do plano anual chegou a `#plano-anual`.
- `python3 -IB scripts/verify_ux.py`, a verificação dos hashes das skills, `python3 -IB scripts/test_check_design.py` e `python3 -B scripts/check-design.py` passaram. Sete testes da checagem, zero achados novos e zero erros de tokens.
- `python3 -B scripts/sync_actions.py --write` atualizou os documentos e o contrato compartilhado. A execução sem escrita confirmou a sincronização. `npm run check:actions` passou nos 22 testes. `npm run check:navigation` verificou 119 páginas e 392 destinos literais.
- `npm run lint --` nos arquivos de código alterados terminou sem erros. Permanece um aviso anterior sobre o uso de `img` em `components/gallery/gallery-admin.tsx`, linha 86.
- A primeira passagem de `npm test` apontou uma asserção de texto que ignorava a ênfase tipográfica e a inclusão de um elemento no layout raiz protegido. Ajustei a comparação do texto visível e passei a criar o suporte das janelas minimizadas sob demanda, preservando o layout original. Os 37 testes de Comunidade, isolamento do layout, Equipe IA e pesquisas passaram na repetição direcionada.
- O roteiro de `tests/browser/rendered-route.mjs` passou em abas novas da Comunidade e da loja a 390 e 1440 px, além da Home a 768 px. Tab e Enter alcançaram o conteúdo principal sem rolagem horizontal. A composição de fundo da Comunidade exigiu conferência visual de contraste.
- `npm run typecheck` e `npm run build` passaram após regenerar os tipos sem a página temporária. A compilação foi feita com configuração local e dados sintéticos, sem deploy.
- A repetição completa de `npm test` passou em 1.232 testes, sem falhas nem testes omitidos. O comparador local das capturas foi conferido em 12 combinações de tela, versão e largura. `git diff --check` passou.

# Educação na área de membros

Abertura a partir de `/membros` na versão `2ff393a`. Em 390 px, o link de Aprendizagem posicionava a página diretamente sobre o título de Implementação. O navegador exibia as duas seções do mesmo documento. O comportamento também foi reproduzido em 1280 px.

## Rotas e acesso

- `/membros/trilha` oferece a escolha da trilha. A compatibilidade com os fragmentos antigos depende do JavaScript do navegador, pois o servidor não recebe o trecho após `#`. Os cartões novos são links diretos.
- `/membros/trilha/aprendizagem` usa o livro e informa que ainda não há aulas. Não consulta atividades de implementação.
- `/membros/trilha/implementacao` usa a chave com engrenagem. Os atalhos levam aos três capítulos. No primeiro, cada linha abre uma parte do guia e a conclusão vale para a atividade inteira. Os três módulos de equipe e o de nota fiscal abrem na própria trilha com o estado de conteúdo pendente e um link de volta ao capítulo. Não registram progresso.
- `/membros/trilha/primeiro-deploy` mantém o endereço anterior e as âncoras do guia. O retorno leva à atividade em Implementação.
- A sessão, a verificação anual e o acesso de administradores usam as funções já existentes. A lista de destinos após a assinatura aceita os dois caminhos exatos, sem liberar parâmetros adicionais. A home e a página da Comunidade identificam o guia como Implementação.

## Verificação local

- Conferência autenticada com dados fictícios no Next.js e PostgreSQL local. Acesso direto, login, links dos cartões, retorno do guia, três fragmentos antigos, teclado, alvos clicáveis, conclusão, reabertura e prévias de conta gratuita.
- Índice, Aprendizagem e Implementação nos temas claro e escuro com movimento reduzido. Larguras de 320, 390, 768, 920, 1060, 1280 e 1440 px. Sem rolagem horizontal e com links de pelo menos 44 px de altura na área verificada.
- Pela fila local, `node --test --test-concurrency=1` nos arquivos de experiência do membro, navegação da comunidade, oferta, entrada do Radar, isolamento de rotas, retornos de login e navegação, integração de entregáveis, design system e sincronização do guia. Passaram 71 testes.
- `tsc --noEmit --incremental false`, ESLint nos arquivos TypeScript e JavaScript alterados, `python3 -B scripts/check-design.py` e `git diff --check` passaram. O detector apontou cinco achados conhecidos, nenhum novo e nenhum erro de tokens. O build de produção ficou fora da validação local por falta de espaço em disco.

A revisão reaproveita melhorias de leitura e interação propostas no PR #236, também presentes no #237. As mudanças de agenda, Radar e nova aula de nota fiscal do #238 ficam fora desta entrega. Conciliar o capítulo de nota fiscal na página de Implementação e validar o acesso anual também nos materiais antes de liberar essa aula.

## Capítulos 2 e 3 navegáveis

- Em cada uma das três páginas, a inspeção no navegador passou em nove larguras de 320 a 1440 px nos temas claro e escuro. Os sete módulos de Implementação ficaram alinhados, com controles de pelo menos 44 px e sem rolagem horizontal. O teclado alcançou o primeiro módulo do capítulo selecionado com foco visível.
- Na prévia anual, abrimos os quatro módulos pendentes e voltamos ao capítulo de origem em 390 e 1280 px. A conta gratuita recebeu a tela de assinatura nas quatro URLs, sem o conteúdo. Os três links do primeiro capítulo continuam apontando para as partes correspondentes do guia.
- A primeira execução geral foi interrompida por falta de espaço no Mac. Após liberar os bundles da prévia encerrada, corrigimos a tipagem dos parâmetros da página e o nome de uma variável do teste. A rodada final passou em TypeScript, no ESLint dos 23 arquivos, no detector visual e nos 969 testes de `node --test --test-reporter=spec --test-concurrency=1 tests/*.test.mjs tests/member-deliverables.integration.mjs`, sem exclusões.

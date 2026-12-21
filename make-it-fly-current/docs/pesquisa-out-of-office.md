# Pesquisa do Out of Office

A rota `/pesquisas/out-of-office` mantém o login com retorno à pesquisa, o texto da autorização, a ordem das perguntas e o contrato da API. O fluxo em quatro etapas exige as dez perguntas na sequência de tipos esperada e apenas as três notas obrigatórias. O formulário padrão continua disponível para outras pesquisas e para alterações de estrutura incompatíveis.

## Comportamento

- A autorização abre em um diálogo de até 384 px sobre a primeira etapa. O resumo traz o prazo da pesquisa. A seção “Como usamos seus dados” expõe o aviso integral antes da decisão. O formulário ao fundo fica inativo. Fechar pelo X ou por Esc preserva a decisão anterior e não concede autorização.
- No computador, a apresentação com a arte da home acompanha o formulário. No celular, a etapa ganha foco após a escolha da autorização.
- A abertura usa apenas “Obrigado pela sua participação!!!” abaixo do título. A pesquisa reutiliza a cena da home e oferece um ciclo de aproximação das mãos a cada 4,6 segundos. O botão permite pausar e retomar o movimento. A preferência de movimento reduzido mantém as mãos paradas até uma escolha explícita.
- A barra mostra a etapa atual. Uma pergunta opcional em branco permite continuar. As respostas permanecem na memória da página ao voltar. Recarregar descarta o preenchimento.
- Recusar antes de começar não cria tentativa. Retirar a autorização após começar descarta o rascunho e reutiliza a operação de retirada do progresso.
- Após a autorização, o PUT de progresso registra etapas. Apenas o envio final inclui as respostas no POST. Uma nova tentativa com o mesmo conteúdo conserva o identificador.

## Validação local de 21/12/2026

Base da compilação `46ea914`. Os comandos de projeto foram executados individualmente na fila local, no diretório da aplicação.

- `next typegen --webpack`, `tsc --noEmit --incremental false` e ESLint nos arquivos alterados passaram.
- `node --test --test-concurrency=1 tests/surveys.test.mjs tests/apogee-design-system.test.mjs tests/action-contrast.test.mjs tests/login-return.test.mjs tests/creation-actions.test.mjs tests/site-shell.test.mjs` passou nos 34 testes.
- `NEXT_TELEMETRY_DISABLED=1 APOGEE_LOCAL_PREVIEW=1 next build --webpack` compilou a aplicação e incluiu a rota dinâmica da pesquisa.
- `python3 -B scripts/check-design.py` na raiz registrou cinco achados da base, nenhum novo e nenhum erro de tokens.

A prévia isolada no Chrome usou os componentes da pesquisa com uma conta fictícia, navegação local e API simulada. Foram testadas larguras de 320, 360, 390, 768, 1024, 1280, 1440 e 1920 px, incluindo temas claro e escuro, teclado, clique e toque emulado. Foram conferidos os alvos de 44 px, foco, validação, nota zero, campos opcionais, retorno, recusa, retirada da autorização, envio completo e repetição após HTTP 429. Nenhuma resposta real foi enviada.

Na revisão do pop-up sobre o commit local `15df747`, verificamos também abertura automática, foco do título, expansão do aviso, fechamento sem autorização, preservação do rascunho ao fechar uma revisão e bloqueio das perguntas enquanto o diálogo está aberto. Conferimos o deslocamento independente das duas mãos, a luz da estrela e o modo de movimento reduzido. Repetimos a compilação local com sucesso.

## Integração sobre a revisão ativa

O candidato de publicação parte de `04ee728`. A área do formulário recebeu o fundo bege da home e as ações usam vidro translúcido com texto preto. A borda delimita os controles sobre o fundo de cor semelhante. A preferência de transparência reduzida substitui o vidro por uma cor sólida. As notas conservam as cores dos temas claro e escuro.

Repetimos os testes da prévia nas oito larguras e medimos uma aproximação, afastamento, nova aproximação, pausa e retomada das mãos. Conferimos o texto de abertura e a navegação pelo teclado. TypeScript e ESLint passaram. Os mesmos seis arquivos de testes tiveram 35 aprovações e o verificador de design não encontrou erros de tokens ou novos achados.

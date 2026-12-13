# Acesso às trilhas de Educação

Em 13 de dezembro de 2026, a revisão local partiu do site em `04699fd`. O painel da Apogee indicava dois administradores.

## Quem pode acessar

- Os cartões de Aprendizagem e Implementação continuam em Minha comunidade. Para contas sem acesso, ambos abrem a mesma prévia com cadeado, link para o plano anual e opção de voltar à comunidade. Os elementos borrados são ilustrativos, inertes e ocultos dos leitores de tela.
- A página de Educação e o guia do primeiro deploy consultam a assinatura anual e o papel atual da conta no servidor antes de ler a atividade. O assinante mantém o acesso até o fim do período pago mesmo que tenha cancelado a renovação. O papel de administrador libera o conteúdo sem criar ou simular uma assinatura.
- O acesso antigo ao Radar, por si só, mantém as trilhas bloqueadas. A página inicial omite o capítulo e a conclusão para quem perdeu o acesso. O progresso existente fica preservado.
- A gravação e a reabertura conferem bloqueio, papel, período pago e publicação da atividade dentro da transação. Um formulário aberto antes da perda de acesso não pode modificar o progresso.

## Verificação local

- `npm test` passou nos 944 testes da aplicação, sem falhas ou testes ignorados.
- `npm run test:member-deliverables` passou nos 13 testes com PostgreSQL isolado. Cobriu duas contas administrativas, perda do papel, bloqueio, reembolso, expiração, revisão da fatura e preservação do progresso.
- A prévia com `scripts/local-offer-review.mjs` e o recorte de trilhas de `scripts/test-member-experience-http.mjs` registraram 44 verificações HTTP com oito perfis sintéticos. Conferimos o redirecionamento de visitantes, a ausência do material nas respostas HTML e de navegação do guia, a conclusão e a reabertura.
- No navegador interno, conferimos as larguras de 320, 390, 768 e 1280 px sem rolagem horizontal, o foco por teclado, os temas claro e escuro e o movimento reduzido. Os dois cartões levaram à prévia. O botão abriu o plano anual com o destino de retorno da trilha.
- `npm run typecheck`, `npm run lint --` com os arquivos alterados e `git diff --check` passaram. `python3 -B scripts/check-design.py` registrou cinco achados conhecidos, nenhum novo e nenhum erro de tokens.
- A validação usou o servidor de desenvolvimento, sem cobrança, migração em produção ou publicação.

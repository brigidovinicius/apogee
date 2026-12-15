# Curso avulso de Grok Bot • validação isolada em 15/12/2026

A versão da VPS consultada foi `611cfae72e908606de05ed26a7a0d806e56b63dd`. A base local `b8258a0` só acrescentava o registro do deploy. A publicação já continha a integração da PR #239 (`ad16e33`), o Out of Office (`fe4e2ec`) e o menu de Implementação (`d88f846`). A branch local do ensaio incorpora também o ajuste de Aprendizagem `76c89e0`. A oferta pública permanece sem checkout.

## Repetir com autorização de teste

1. Conferir a fila global. Usar uma cópia limpa, instalar as dependências do lockfile e rodar o build pela fila. Manter as demais tarefas locais em série. Os testes de cobrança exigem `PG_BIN` apontando para o PostgreSQL nativo.
2. Criar um cluster exclusivo de loopback com `nativeCommunityDatabase`. Aplicar nele o restante do journal após os 17 passos do helper, o SQL de atividade 0032, o de compra 0033 e os SQLs auxiliares de checkout de visitante e editorial. Não reutilizar uma URL de banco externa. Conferir zero usuários e zero compras antes de começar.
3. Usar somente a credencial de teste do perfil da Apogee conforme o script anual. Conferir conta, `livemode=false`, tipo único, BRL 13700, uma unidade, sem cupons, frete ou imposto automático. Associar os três identificadores `STRIPE_GROK_*` ao processo local. Usar Payment Link de teste com aviso explícito. Não editar a oferta pública.
4. Iniciar o Stripe CLI em modo de teste com encaminhamento para `/api/stripe/webhook` em loopback. Restringir o encaminhamento à compra autorizada e ao estorno associado. Passar ao servidor o corpo original e a assinatura. Manter os segredos de Stripe, do webhook, do Better Auth e do provedor somente em memória. Usar a origem local da prévia `http://127.0.0.1:4381` com os cabeçalhos de borda de `previewHeaders`.
5. Definir `APOGEE_LOCAL_PREVIEW=1`, `STRIPE_MODE=test` e `MEMBERS_SANDBOX_RECIPIENT` com o único e-mail aprovado antes de permitir o envio pelo Resend. O processo deve barrar qualquer outro endereço e qualquer lote. Usar um segredo novo para Better Auth. Habilitar o corte de cadastro do Radar para testar um comprador sem perfil preenchido.
6. Para a prova privada, usar `APOGEE_COURSE_FIXTURE=1` e arquivos fictícios em `course-fixture/` fora de `public/`. Os únicos nomes admitidos são `aula.mp4`, `roteiro.txt` e `exercicio.csv`. Essa pasta é excluída do Git e do contexto Docker. Para a trilha, usar a cópia privada aprovada de `invoice-lesson/aula.zip` e publicar o módulo inicial só na base isolada.
7. Abrir o Checkout hospedado, verificar recusa, aprovação e deduplicação. Comparar o PaymentIntent e a Charge com o registro de compra. Conferir a caixa de entrada, abrir os links recebidos, testar a expiração com token local já vencido e verificar a transição de conta não confirmada para confirmada. Validar o cartão do curso, vídeo e arquivos, sair e entrar de novo. Nunca guardar links de verificação ou cookies na evidência.
8. Em sessões separadas, conferir apresentação, páginas HTML e respostas de navegação RSC, guia, aula, legendas, anexos, GET, HEAD, Range, produto alheio e administração. Preencher só as preferências de teste para isolar a autorização da trilha do questionário inicial. Simular os períodos anuais no PostgreSQL. Reembolsar exclusivamente a cobrança pertencente à execução, repetir os pedidos na mesma sessão, desativar o link de teste e fechar os serviços do ensaio.

## O que é protegido

O webhook cria o registro pago a partir da sessão e da captura consultadas na Stripe. A conta com o e-mail confirmado assume o registro na primeira consulta ao curso ou ao painel. O acesso não depende do retorno do navegador no checkout. O administrador pode inspecionar o curso sem assumir compras de terceiros. A página e a rota de arquivos consultam a autorização no servidor. Cada arquivo válido usa resposta privada sem cache. O acesso às duas trilhas e ao guia continua condicionado ao período pago ou ao papel de administrador.

O perfil do Radar não pode bloquear a volta ao curso. Antes de responder ao questionário, um comprador confirmado vê o curso e a opção de completar o perfil. Os outros recursos mantêm seus próprios critérios. Com a matrícula fechada e sem identificadores do curso, a área privada continua inativa.

## Antes de vender

- Substituir a prova fictícia por aulas definitivas revisadas e armazenamento privado com autorização por recurso. A prova local não constitui um catálogo de aulas em produção.
- Reconciliar o histórico Drizzle e os SQLs avulsos, validar backup e reversão, obter autorização própria para migrar. O SQL do curso nesta base é o 0033.
- Revisar e integrar os commits com a revisão vigente. Configurar a origem HTTPS e o envio real sem as variáveis de ensaio. Somente com autorização, configurar o catálogo e o webhook do ambiente de destino e associar a oferta.
- Repetir as verificações de cada arquivo final e dos eventos de pagamento e reembolso. Monitorar entregas pendentes e falhas de webhook. Manter os identificadores ao suspender vendas após o lançamento.


## Evidência de execução

O produto de teste `prod_Vob1xDFfLg8S6U` foi associado ao preço `price_1UmxpdASpZUkiAYGPmOVjgj4` e ao link `plink_1UmxpeASpZUkiAYGJmQLGkDP`. A conferência de encerramento encontrou duas capturas de 13.700 centavos, ambas reembolsadas integralmente, e uma sessão pendente encerrada. O link ficou inativo.

| Rodada | Intenção | Evento de aprovação | Reembolso | Evento de estorno |
| --- | --- | --- | --- | --- |
| Primeira | `pi_3Umy5qASpZUkiAYG3Xbf9N9U` | `evt_1Umy6JASpZUkiAYG2Gjv32SU` | `re_3Umy5qASpZUkiAYG3auWjH2e` | `evt_3Umy5qASpZUkiAYG3hUZoaNq` |
| Após o ajuste do perfil | `pi_3UmyI5ASpZUkiAYG1RVdCF0C` | `evt_1UmyIMASpZUkiAYGEnzYFfsD` | `re_3UmyI5ASpZUkiAYG1QpPDnRm` | `evt_3UmyI5ASpZUkiAYG1YN75HrQ` |

Todos os quatro eventos chegaram com assinatura válida e receberam HTTP 200. O mesmo corpo e a assinatura de cada aprovação foram reenviados localmente e não geraram nova linha nem novo e-mail. A API Stripe confirmou recusa antes de cada aprovação. A intenção `pi_3UmyKgASpZUkiAYG3nzyMJIG` permaneceu em `requires_action` durante o desafio 3DS e não recebeu dinheiro. A liquidação assíncrona posterior é um cenário distinto, coberto por simulação.

O Gmail confirmou na caixa de entrada o comprovante e a verificação de conta das duas rodadas. O link de verificação válido confirmou a conta de aluno. O teste de expiração usou token assinado local com vencimento no passado. Depois do login pelo link do comprovante, a reprodução e os downloads ficaram restritos ao comprador. A primeira rodada revelou um convite de perfil que cobria o curso. A rodada seguinte comprovou o acesso antes de responder ao Radar, mantendo o questionário nas áreas correspondentes.

A matriz final da compra real de teste confirmou 360 combinações de rota, método e estado, com períodos anuais locais. Após os ajustes de contraste e de acesso pela entrada curta da Nota Fiscal, outras 352 verificações com dados fictícios cobriram também um titular apenas de outro produto. A prova de conta bloqueada retornou 401. A entrada de Nota Fiscal encaminhou o assinante para a aula e respondeu 403 para uma conta sem direito. As rotas diretamente solicitadas verificaram a sessão e os direitos a cada requisição. A trilha de Aprendizagem ainda não tinha aulas publicadas. O teste diferenciou o texto privado existente da apresentação bloqueada.

As falhas de envio e de resposta perdida foram injetadas nos testes de integração. Nenhuma indisponibilidade real foi provocada no Resend. A suíte geral passou com 979 testes na revisão final. A suíte de cobrança passou com 27 testes, a de acesso à Comunidade com 16 e a de materiais com 13. O build local, a checagem de tipos, o lint dos arquivos modificados e a verificação de design passaram. O projeto manteve cinco achados anteriores de design.

Referências para repetição com [cartões de teste](https://docs.stripe.com/testing) e [webhooks encaminhados pela Stripe](https://docs.stripe.com/webhooks).

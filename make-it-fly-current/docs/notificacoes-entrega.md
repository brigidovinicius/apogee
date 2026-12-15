# Entrega da central de notificações

Base de revisão na nuvem em 15/12/2026, `brigidovinicius/apogee@fe4e2ec52d7edc6d9667afa09b9a7bc8790d376b` da branch `release/out-of-office-20261215`. A versão de produção precisa ser identificada na sessão local. O código do classificador incorporou partes de `00bbf19dabb07262e91212927f5482cdef41a7f4`. Não mesclar essas branches por inteiro. O serviço `radar-academico` não requer alteração para este pacote.

## Conferência e aplicação

1. Leia `AGENTS.md` na raiz, `make-it-fly-current/AGENTS.md`, o [runbook da VPS](../../docs/apogee-routine-vps-deploy.md) e a [especificação da central](radar-para-voce.md). Use o SHA da imagem e do checkout ativo levantados na VPS. Preserve as mudanças locais e verifique em qual branch de release integrar. A branch padrão pode não conter a versão de membros.
2. Valide o SHA-256 do patch, confira a lista de arquivos e rode `git apply --check --whitespace=error-all /caminho/apogee-notificacoes.patch` na raiz de um checkout limpo da base escolhida. Caso passe, aplique com `git apply --whitespace=error-all /caminho/apogee-notificacoes.patch`. Se a base divergir, compare as dependências e adapte os conflitos num checkout isolado. Preserve as evoluções da versão ativa. Não substitua a árvore ativa por uma cópia da nuvem.
3. Verifique os arquivos novos com `git status --short`. Para o commit local, inclua somente os caminhos do pacote revisado. Confira também `git diff --cached --check` e o conteúdo do diff preparado. Nunca inclua segredos, dados de teste, capturas ou o ZIP.
4. O código requer o esquema de membros, as funções de disponibilidade de Benefícios, as assinaturas e a Caixa existentes nessa família de release. No diretório do app, use o Node e o npm compatíveis com o lockfile e PostgreSQL 17 de teste. A variável `PG_BIN` deve apontar ao diretório com `pg_ctl` e `initdb`. O auxiliar de teste cria seu próprio banco descartável. Evite variáveis de produção.

```sh
npm ci
npm run typegen
npm run typecheck
npm test
node --test --test-concurrency=1 tests/recommendation-*.integration.mjs tests/member-toolbox.integration.mjs tests/member-benefits.integration.mjs tests/monthly-detail.integration.mjs
npm run build
```

Rode ESLint nos arquivos TS, TSX e MJS alterados. Na raiz execute `python3 -B scripts/check-design.py` e `git diff --check`. O teste de rotas inclui apenas as quatro novas rotas previstas. O verificador histórico de migrações de acesso compara as restrições do PostgreSQL 17 e pode divergir no PostgreSQL 19.

## Antes de publicar

- Registre autorização de publicação, revisão e SHA conforme o runbook. Trate a migração do banco de membros e o envio de e-mails como operações separadas. Nunca publique ou dispare para a base de usuários como teste.
- Confirme saúde, imagem, configuração, checkout, locks, agendador e backups atuais. Verifique se as quatro novas rotas são compatíveis com o proxy existente e se os logs omitem a consulta sensível de `/recomendacoes/cancelar`. O link contém um token de descadastro. Evite registrá-lo em logs, histórico de comandos, análises de uso e capturas.
- A versão anterior pode ter o timer `apogee-radar-preference-mail.timer` ativo, com intervalo de 15 minutos. Registre seu estado. Na janela aprovada, pause as rodadas e aguarde o serviço em curso terminar antes da migração. Não crie um segundo agendador. Prepare a imagem web do SHA aprovado antes da janela.
- A ficha usa o JSON de preferências existente para gravar níveis de idioma. A nova consulta de tags do conector usa o escopo opcional `interests:read`. Revise a permissão com a pessoa responsável por OAuth antes de publicar. Mantenha o estado atual do conector e as demais permissões. A ferramenta pode exigir atualização do catálogo do cliente e um novo registro se o registro existente não aceitar esse escopo. Preserve os consentimentos em vigor e nunca amplie permissões em massa.
- No banco de **membros**, valide `radar_preference`, `radar_preference_delivery`, `radar_recommendation_dismissal`, o orçamento do worker e a função de disponibilidade de benefícios. Confira que 0034 não conflita com outra versão e que a tabela `member_notification` e as colunas novas ainda não existem. Se já existirem, confira o esquema real e a origem da mudança antes de prosseguir. Faça backup validado e confira a recuperação em ambiente isolado.
- Com autorização de banco, aplique **uma única vez** o arquivo versionado `make-it-fly-current/drizzle/0034_member_notifications.sql`, como o papel da aplicação no banco de membros. Use `psql -X -v ON_ERROR_STOP=1 --single-transaction -f -` com o arquivo no stdin e a conexão segura já configurada. A migração impõe quatro segundos de espera por lock. Ela adiciona preferências, tokens e referências. Invalida os corpos antigos ainda pendentes, preserva as chaves de entrega e não inscreve ninguém em novos assuntos. Como a 0032, fica fora do diário automático. Não execute todas as migrações. Em caso de erro, confirme a reversão da transação e não ative o novo web.
- Compare a contagem agregada de inscrições por `email_option` com o estado anterior. Confira unicidade dos tokens sem exibi-los, escopo inicial de e-mail restrito ao Radar e acesso de leitura e escrita pelo papel correto. Verifique a compatibilidade do texto público de privacidade e a configuração de retenção com as novas finalidades antes de publicar.

## Ativação e verificação

Siga o runbook vigente e os locks da Apogee. Atualize apenas o serviço `web` com o SHA autorizado e a configuração atual. Preserve as regras de acesso e as variáveis existentes. Não altere DNS, Caddy, outros serviços nem o corte de cadastro. Valide a imagem, saúde, ausência de reinícios e rotas públicas. Nas contas de teste autorizadas:

- Um visitante deve voltar ao login para abrir `/membros/notificacoes` ou `/membros/notificacoes/preferencias`. O POST da contagem sem sessão não entrega dados. GET no link de cancelamento não desativa a inscrição.
- Confirme a central no desktop e no celular, com e sem interesses, conta gratuita e anual. Confira sino, leitura, descarte, persistência, edição de canais e a âncora da ferramenta. A conta gratuita não recebe itens privados da Caixa. Nenhuma prévia ou contagem gasta uma consulta.
- Em uma conta de teste, salve português nativo e inglês B2. Reabra a ficha e compare o resumo da central. Uma oportunidade de teste com exigência B2 deve sumir se o nível cair para B1. Quando todos os idiomas forem removidos, essa oportunidade deve exigir conferência. Descarte uma oportunidade pelo Radar e valide a queda do contador sem recarregar. A ação de leitura em lote de uma aba anterior à troca de conta deve ser recusada.
- Na conta do titular, use a sessão normal do navegador, sem solicitar credenciais. Compare as opções já marcadas em `/membros/perfil/radar` com o painel **Meu perfil e interesses** no sino. Preserve escolhas, leitura, descartes e assinatura da conta real. Para validar o conector, confira se `get_my_interests` exige consentimento adicional, concedido diretamente pelo titular. Depois, chame com `{}` e compare as duas listas com o cadastro. Registre a concordância e as contagens sem gravar dados pessoais no repositório.
- Com provedor simulado, confira o resumo semanal, opt-in por assunto, opt-out sem login e cancelamento do que ainda estiver pendente. O POST interno sem credencial falha com 401 quando habilitado ou 404 se desativado. Só faça teste real com autorização de envio e destinatário de teste aprovado. Não use a fila de pessoas reais como teste.
- Ao retomar os avisos autorizados, restaure o estado aprovado do timer. Preserve desativado o que já estava desativado. Para os clientes de e-mail, confirme que o provedor entrega e assina os cabeçalhos `List-Unsubscribe` e `List-Unsubscribe-Post`. Nunca exponha o segredo da fila. Confira tentativas, falhas e aceites agregados. O aceite pelo provedor não comprova chegada à caixa de entrada.
- Registre SHA, branch, resultados, horários, limitações, imagem e caminho da revisão anterior no runbook.

## Reversão

Pause o agendador de e-mails e reverta apenas o web para a imagem e a revisão anteriores verificadas. Mantenha os campos e registros da migração, inclusive cancelamentos. O worker anterior ignora os novos escopos e links. Não o reative para assinantes de outros assuntos. Preserve o atendimento dos pedidos de cancelamento e priorize uma correção compatível com os links já distribuídos. Qualquer reversão de banco exige planejamento próprio e reconciliação das preferências. Não restaure dados antigos de forma a reinscrever uma pessoa.

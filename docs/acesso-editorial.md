# Área editorial do Radar e do Blog

A área editorial usa a sessão de Membros em `/membros/editorial`. Cada concessão vincula uma conta ativa e verificada a uma editoria.

| Papel | Capacidades |
| --- | --- |
| Radar Editor | `radar.read`, `radar.create` e `radar.edit` |
| Blog Editor | `blog.read`, `blog.create` e `blog.edit` |
| Radar Publicador | `radar.read` e `radar.publish` |
| Blog Publicador | `blog.read` e `blog.publish` |

Editores abrem uma revisão privada de conteúdo existente ou criam um rascunho novo. O Blog também aceita sugestões de pauta. A área registra autor e versão de cada salvamento. Uma revisão de conteúdo existente conserva o identificador e a versão de origem.

O publicador abre a revisão salva e confirma a versão que será aplicada. Uma pauta permanece como proposta editorial. O Blog usa as regras de publicação e de revisão factual já existentes e mantém a capa, o endereço e a data pública durante a atualização de um artigo no ar. O Radar valida a fonte e a versão atual da ficha no catálogo. Em caso de perda de comunicação, a mesma confirmação retoma a tentativa com o identificador original. A revisão fica bloqueada para edição enquanto o Radar confirma e após a aplicação.

## Base e concessões

A migração aditiva está em `make-it-fly-current/sql/editorial-access.sql`. A partir de `make-it-fly-current/`, `npm run editorial:access:migrate -- --execute` aplica a migração na base configurada. A aplicação em produção segue as aprovações de banco e release do repositório.

Administradores com a capacidade `can_manage_admins` podem conceder e revogar cada papel em `/membros/editorial/acessos`. A página exige o e-mail exato de um membro verificado para a concessão. A revogação vale nas próximas requisições da sessão. A tabela `editorial_role_event` registra mudanças de acesso e `editorial_draft_revision` mantém o histórico de revisões.

## Publicação delegada

Aplique `make-it-fly-current/sql/editorial-access.sql` na base de Membros antes da versão Web. Para habilitar o Radar, aplique também `radar-academico/db/migrations/0066_editorial_publication_receipts.sql` e atualize o serviço do Radar. Configure a mesma credencial dedicada `RADAR_ACADEMICO_PUBLICATION_API_TOKEN` nos dois serviços, na rede privada. A credencial precisa ser distinta das demais credenciais do Radar. A interface de publicação do Radar depende dessa configuração.

A tabela `editorial_publication` associa o resultado à revisão e à conta que confirmou a publicação. O recibo do Radar é gravado junto com a alteração no catálogo. Uma tentativa pendente pode ser retomada por um publicador autorizado na página da mesma revisão.

## Validação

O teste `make-it-fly-current/tests/editorial-access.test.mjs` usa PostgreSQL em memória. Ele cobre migração repetida, concessões independentes, conta não verificada, ações diretas sem permissão, repetição de envio, conflito de versão, pauta e invariância do artigo público.

O teste local no navegador usou sessões reais do Better Auth, PostgreSQL 17 isolado e dados sintéticos. O roteiro exercitou a concessão, o bloqueio por editoria, a gravação de revisões em ambas as áreas e a revogação durante a sessão. A verificação incluiu navegação por teclado, o editor com largura de 390 px e a gestão dos acessos em desktop.

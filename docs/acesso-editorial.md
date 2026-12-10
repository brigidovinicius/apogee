# Área editorial do Radar e do Blog

A área editorial usa a sessão de Membros em `/membros/editorial`. Cada concessão vincula uma conta ativa e verificada a uma editoria.

| Papel | Capacidades |
| --- | --- |
| Radar Editor | `radar.read`, `radar.create` e `radar.edit` |
| Blog Editor | `blog.read`, `blog.create` e `blog.edit` |

Editores abrem uma revisão privada de conteúdo existente ou criam um rascunho novo. O Blog também aceita sugestões de pauta. A área registra autor e versão de cada salvamento. Uma revisão de conteúdo existente conserva o identificador e a versão de origem. A publicação e a mídia do artigo em produção seguem pelos fluxos administrativos existentes.

## Base e concessões

A migração aditiva está em `make-it-fly-current/sql/editorial-access.sql`. A partir de `make-it-fly-current/`, `npm run editorial:access:migrate -- --execute` aplica a migração na base configurada. A aplicação em produção segue as aprovações de banco e release do repositório.

Administradores com a capacidade `can_manage_admins` podem conceder e revogar cada papel em `/membros/editorial/acessos`. A página exige o e-mail exato de um membro verificado para a concessão. A revogação vale nas próximas requisições da sessão. A tabela `editorial_role_event` registra mudanças de acesso e `editorial_draft_revision` mantém o histórico de revisões.

## Validação

O teste `make-it-fly-current/tests/editorial-access.test.mjs` usa PostgreSQL em memória. Ele cobre migração repetida, concessões independentes, conta não verificada, ações diretas sem permissão, repetição de envio, conflito de versão, pauta e invariância do artigo público.

O teste local no navegador usou sessões reais do Better Auth, PostgreSQL 17 isolado e dados sintéticos. O roteiro exercitou a concessão, o bloqueio por editoria, a gravação de revisões em ambas as áreas e a revogação durante a sessão. A verificação incluiu navegação por teclado, o editor com largura de 390 px e a gestão dos acessos em desktop.

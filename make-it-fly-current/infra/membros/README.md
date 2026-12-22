# Banco da área de membros (VPS)

Stack Docker **isolado**, que guarda os dados da Apogee (login, fórum e galeria). Ele não compartilha nada com o outro sistema da VPS:

| Recurso | Nome |
|---|---|
| Projeto compose | `apogee-membros` |
| Containers | `apogee-membros-postgres-1`, `-pgbouncer-1`, `-backup-1` |
| Redes | `apogee_membros_internal` (interna, sem internet) e `apogee_membros_edge` |
| Volume | `apogee_membros_pgdata` |
| Banco / role | `apogee_membros` / `apogee_app` (sem superuser) |
| Porta do host | PgBouncer em `127.0.0.1:PGBOUNCER_PORT` (padrão 6543), com TLS obrigatório |

O Postgres não publica porta e o PgBouncer fica limitado ao loopback da VPS. A aplicação Apogee hospedada na mesma VPS alcança o PgBouncer somente pela rede Docker privada `apogee_membros_edge`; não use o IP público da VPS para essa conexão. Uma aplicação externa à VPS exigiria outra conectividade privada explicitamente aprovada.

## 1. Subir na VPS

```sh
sudo mkdir -p /opt/apogee-membros && sudo chown "$USER" /opt/apogee-membros
# copie o conteúdo desta pasta (infra/membros) para /opt/apogee-membros
cd /opt/apogee-membros

# Confira se a porta está livre e não pertence ao outro sistema
ss -tlnp | grep 6543 || echo "6543 livre"
docker ps --format '{{.Names}}\t{{.Ports}}'

umask 077
mkdir -p backups
chmod 700 backups
cp .env.example .env
chmod 600 .env
# preencha POSTGRES_PASSWORD e APP_DB_PASSWORD com:
openssl rand -hex 32

sudo ./certs/gen.sh <IP_PUBLICO_DA_VPS>
docker compose up -d
docker compose ps
```

Firewall: não abra `6543/tcp`. O bind em loopback protege o PgBouncer mesmo em hosts onde portas publicadas pelo Docker não respeitam a cadeia padrão da UFW.

## 2. Variáveis do site Apogee e do `.env.local`

Todas são server-only. **Nunca** use o prefixo `NEXT_PUBLIC_`.

```
# Na VPS, use o DNS privado do serviço; nunca o IP público da VPS.
DATABASE_URL=postgres://apogee_app:<APP_DB_PASSWORD>@pgbouncer:5432/apogee_membros
DATABASE_CA_CERT_FILE=/run/apogee/pgbouncer-ca.crt
BETTER_AUTH_SECRET=<openssl rand -hex 32>
BETTER_AUTH_URL=https://www.apogee.community
```

O Compose do site monta somente o certificado público em `DATABASE_CA_CERT_FILE`; a chave privada do PgBouncer não entra no container da aplicação. Para desenvolvimento fora da VPS, `DATABASE_CA_CERT` continua aceito conforme o ambiente local seguro.

## 3. Criar as tabelas e as categorias

Rode a partir de uma sessão autorizada que alcance o endpoint aprovado. Para uma manutenção local da VPS, use um túnel SSH autorizado e o loopback:

```sh
export DATABASE_URL='postgres://apogee_app:...@127.0.0.1:6543/apogee_membros'
export DATABASE_CA_CERT_FILE=./infra/membros/certs/server.crt   # cópia do cert da VPS
npm run db:migrate
npm run db:seed
```

Para conceder o papel administrativo a uma conta já cadastrada, use somente o
comando estreito empacotado no serviço do site, após autorização específica.
Ele exige ID conferido e e-mail correspondente a exatamente uma conta ativa com
e-mail verificado, altera apenas `role`, é idempotente e imprime somente evidência
sanitizada. Não obtenha o ID de uma entrada não autenticada nem marque o e-mail
como verificado manualmente para satisfazer o comando:

```sh
docker exec -e MEMBERS_ADMIN_EMAIL=voce@exemplo.com -e MEMBERS_ADMIN_USER_ID=ID_CONFERIDO apogee-site-web-1 \
  npm run members:grant-admin
```

`db:seed` cria somente categorias. Se `MEMBERS_ADMIN_EMAIL` ou
`MEMBERS_ADMIN_USER_ID` estiverem definidos, ele recusa a execução antes de
conectar ao banco. Remova essas variáveis da sessão de seed; concessões usam o
comando explícito. Não forneça essas variáveis como configuração permanente.

Para autorizar um administrador já existente a emitir convites administrativos,
o comando `members:grant-invitation-manager` exige também conta ativa/verificada,
`MEMBERS_INVITATION_MANAGER_EMAIL` e `MEMBERS_INVITATION_MANAGER_USER_ID`
correspondentes. Ele não promove membros. Consulte `docs/members-security-sec06.md`
na raiz do repositório. As correções são locais; nenhum privilégio real foi
concedido/revogado e nenhum deploy foi realizado por este lote.

Quando o schema (`lib/members/schema.ts` ou `lib/gallery-schema.ts`) mudar, rode `npm run db:generate`, revise o SQL em `drizzle/` e rode `npm run db:migrate`.

## 4. Backups

O serviço `backup` usa o PostgreSQL 17 para gravar SQL diretamente em gzip no diretório privado `./backups` (0700). O temporário nasce em modo 0600 e só recebe o nome final após saída bem-sucedida de `pg_dump` e validação por `gzip -t`. A retenção de `BACKUP_RETENTION_DAYS` dias completos só roda depois desse sucesso e só atinge os arquivos diários da raiz. Não altere as permissões de outras pastas nem de cópias históricas sem revisão.

Para ensaiar uma restauração, use um PostgreSQL 17 **isolado**, sem rede e com um banco vazio descartável. Confirme a origem do arquivo e o destino antes de executar o SQL. Não conecte o teste ao banco de produção. Exemplo para o contêiner de teste já provisionado:

```sh
set -eo pipefail
arquivo=backups/apogee_membros-AAAAMMDD-HHMMSS.sql.gz
gzip -t "$arquivo"
gzip -dc "$arquivo" | docker exec -i apogee-restore-isolado psql -X -v ON_ERROR_STOP=1 -U postgres -d ensaio
```

Confira o esquema, as contagens e a integridade dos vínculos no ensaio sem imprimir dados pessoais. Pré-configure no ensaio os papéis sem login exigidos pelas permissões do dump. Uma restauração real exige autorização e reconciliação das chaves, sessões e integrações da data da cópia. Mantenha uma segunda cópia cifrada em destino aprovado fora da VPS e teste a recuperação regularmente.

## 5. Rotação de senha do app

```sh
NEW=$(openssl rand -hex 32)
docker compose exec postgres psql -U postgres -c "ALTER ROLE apogee_app PASSWORD '$NEW'"
# atualize APP_DB_PASSWORD no .env e recrie o pgbouncer (o userlist é gerado no start):
docker compose up -d --force-recreate pgbouncer
# atualize DATABASE_URL somente no ambiente que tenha conectividade aprovada e faça redeploy
```

## Quando houver domínio próprio

- Somente se for aprovada uma conectividade remota: troque o cert self-signed por Let's Encrypt, por exemplo `db.seudominio.com.br`, e atualize `DATABASE_CA_CERT` (ou remova-o, se usar uma CA pública).
- Configure o Resend e ative a verificação de e-mail e a recuperação de senha no Better Auth (`lib/members/auth.ts`).
- Mantenha `BETTER_AUTH_URL=https://www.apogee.community` em produção.

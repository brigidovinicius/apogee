# Deploy rotineiro da Apogee na VPS

Este é o procedimento padrão para publicar uma revisão já aprovada da Apogee. O canal normal é **Git + SSH usando o alias `apogee-vps`**. O Web Console da Hostinger é apenas contingência para recuperar acesso SSH; ele não é parte do fluxo de deploy normal.

## Regras

- Só execute este runbook com autorização explícita para o SHA e o deploy.
- A hospedagem da Apogee é exclusiva da VPS. Faça prévias locais. Publicar uma prévia na VPS exige autorização explícita.
- Não use `git pull`, `git reset --hard`, `git clean`, cópia manual de arquivos, nem comandos no checkout de `sistema-de-locacao`.
- O checkout remoto deve estar limpo antes da troca de revisão. Se não estiver, pare e investigue; não descarte arquivos remotos.
- Preserve `.env`, certificados, volumes, redes e backups. Nunca passe valores privados na linha de comando, no Git ou nos logs.
- Uma mudança de código não autoriza migração de banco, DNS, Caddy ou publicação de OAuth para todos os usuários. Cada ação exige autorização própria.
- Para a atualização ordinária do site, reconstrua somente `web` no Compose da Apogee. Não use o profile `public` e não toque nos outros stacks.

## Troca do contêiner web

O Caddy tenta conectar ao web por até 10 segundos quando a conexão inicial falha durante a troca do contêiner. Se a conexão já foi aberta, o Caddy aplica o padrão de repetir somente GET. Assim, um POST de checkout que chegou ao web não é reenviado pelo proxy. Se o web continuar indisponível após a janela, o Caddy devolve o erro ao navegador.

Quando uma revisão autorizada alterar o Caddyfile, valide a nova configuração com o mesmo Caddy em uso, recarregue-a pela API de administração antes de recriar o web e confirme que o contêiner do Caddy preservou o ID. Passe o Caddyfile do checkout Git ao comando de recarga pela entrada padrão. O arquivo montado no contêiner existente pode continuar vinculado ao inode da versão anterior até a próxima criação do contêiner.

## 1. Publicar a revisão local no Git

No worktree aprovado, confirme o diff e envie somente a branch autorizada:

```sh
git status --short
git diff --check
git push origin HEAD:feat/members-google-oauth-reviewed
git rev-parse HEAD
```

O SHA retornado é o único valor que deve ser implantado no próximo passo.

## 2. Preflight remoto via SSH

O alias evita depender de hostname interno ou do Web Console e usa a chave já configurada na máquina autorizada:

```sh
ssh -o BatchMode=yes -o ConnectTimeout=10 apogee-vps \
  'whoami && hostname && cd /opt/apogee-site/repo && git status --short && git rev-parse HEAD'
```

O comando precisa retornar `root`, o hostname esperado, checkout limpo e um SHA. Se falhar por conectividade ou autenticação, pare o deploy; use o Web Console apenas para diagnosticar e restaurar o acesso SSH, nunca para substituir a rotina.

## 3. Trocar para o SHA aprovado e reconstruir apenas o site

Substitua o placeholder pelo SHA completo aprovado. O comando busca a branch remota, confirma que o commit existe e troca o checkout somente quando ele está limpo. Ele não lê nem imprime o conteúdo do `.env`.

```sh
ssh -o BatchMode=yes apogee-vps 'bash -se' <<'REMOTE'
set -euo pipefail

RELEASE_SHA='<sha-aprovado>'
RELEASE_BRANCH='feat/members-google-oauth-reviewed'
REPO='/opt/apogee-site/repo'
SITE_DIR="$REPO/make-it-fly-current/infra/site"
SITE_ENV="$SITE_DIR/.env"

cd "$REPO"
test -z "$(git status --porcelain)"
git fetch --quiet origin "refs/heads/$RELEASE_BRANCH:refs/remotes/origin/$RELEASE_BRANCH"
git cat-file -e "$RELEASE_SHA^{commit}"
git switch --detach "$RELEASE_SHA"
test "$(git rev-parse HEAD)" = "$RELEASE_SHA"

test "$(stat -c '%a' "$SITE_ENV")" = '600'
APOGEE_RELEASE_SHA="$RELEASE_SHA" \
APOGEE_SITE_ENV_FILE="$SITE_ENV" \
  docker compose --env-file "$SITE_ENV" -f "$SITE_DIR/docker-compose.yml" config -q

APOGEE_RELEASE_SHA="$RELEASE_SHA" \
APOGEE_SITE_ENV_FILE="$SITE_ENV" \
  docker compose --env-file "$SITE_ENV" -f "$SITE_DIR/docker-compose.yml" \
  up -d --no-deps --build --force-recreate web
REMOTE
```

`--force-recreate` aplica mudanças de variáveis de execução já presentes no `.env` sem exibir seus valores. Ele não executa migrações.
O refspec explícito atualiza a referência de acompanhamento mesmo quando a VPS
tem `remote.origin.fetch` limitado a outra branch. `--no-deps` restringe a
recriação ao serviço web.

## 4. Verificar saúde e revisão implantada

```sh
ssh -o BatchMode=yes apogee-vps \
  'docker inspect apogee-site-web-1 --format "{{.State.Health.Status}} revision={{index .Config.Labels \"org.opencontainers.image.revision\"}}"'

curl --fail --silent --show-error --location \
  'https://www.apogee.community/membros/entrar?next=%2Fmembros' \
  -o /dev/null
```

Espere o healthcheck retornar `healthy`. A validação HTTP confirma somente a disponibilidade pública da rota; ela não substitui um login OAuth real.

## 5. Rollback de código

Se o novo container não ficar saudável, use a mesma sequência do passo 3 com o SHA anterior conhecido e validado, reconstruindo apenas `web`. Não altere banco, rede, DNS ou variáveis durante o rollback. Registre o SHA que falhou e o SHA restaurado.

## OAuth Google em modo de teste

O Google OAuth do ambiente atual possui criação explícita de conta em `/membros/cadastro` e login em `/membros/entrar`. Enquanto o consentimento OAuth estiver como **Testando**, somente usuários adicionados à audiência de teste no Console Google conseguem concluir a autorização. A inclusão de usuários de teste e a publicação do consentimento são ações administrativas separadas do deploy e exigem confirmação própria.

## Registro de release — modo administrativo (2026-10-08)

- PR: `#6` (`feat(admin): add secure mode switcher and shell`).
- SHA publicado: `b8a2f7658e70481e67c6743725e64f84807ff694`.
- Rollback de código e imagem: `695cb337550d010d9e8fd0a449cccd033eee96ca`.
- Preflight: `root@srv1439756`, checkout limpo, Compose válido, `.env` modo
  `600`, container anterior saudável e imagem/commit de rollback presentes.
- Troca: `git fetch` com refspec explícito de `main`, `git switch --detach`
  para o SHA aprovado e `docker compose up -d --build --force-recreate web`.
  A primeira tentativa de fetch parou antes da troca porque o ref remoto
  `origin/main` não foi criado pelo fetch simples; não houve build ou recreate
  nessa tentativa.
- Resultado: somente `apogee-site-web-1` foi recriado. O container terminou
  `healthy`, com label e imagem no SHA publicado; checkout remoto permaneceu
  limpo. Não houve migração, alteração de DNS, Caddy, credenciais,
  volumes, redes ou stacks vizinhas.
- HTTP público: `/` e `/membros/entrar` responderam `200`; `/membros`,
  `/admin`, `/admin/usuarios`, `/admin/curadoria` e `/gerenciar-galeria`
  redirecionaram visitantes ao login; `/api/gallery/admin` respondeu `404`
  sem sessão.
- Seletor para conta administrativa: `https://www.apogee.community/admin`
  mostra **Modo Administrador** e permite abrir a pré-visualização; em
  `https://www.apogee.community/membros` aparece **Pré-visualização de
  Usuário** com retorno fácil ao modo Administrador.
- Limitação: não foi feito login como o usuário. A presença das rotas e do
  seletor foi verificada no manifesto/bundle publicado e a ausência para
  visitante foi verificada por HTTP. A conta alvo permaneceu com papel
  `admin`; como a sessão de banco lê o usuário atual e não guarda o papel como
  claim no cookie, não é necessário encerrar a sessão para renovar permissões.

## Registro de release — filtros de localização do Radar (2026-10-08)

- PR funcional: `#9` (`feat(radar): add canonical location filters`).
- Commit funcional: `51f096eeff04bdd38320c9eb5e6f02c368709af8`.
- SHA publicado no web Apogee: `230026b85b8672e620d951b2796e9c5278cca719`.
- SHA anterior e rollback de código/imagem:
  `49d4f114ca8bf9b47ce237dbe42aae14dc5cec35`.
- Preflight: `root@srv1439756`, checkout limpo, container anterior saudável,
  aproximadamente 62 GiB livres, `.env` modo `600` e imagem de rollback
  presente. `/opt/sistema-de-locacao` foi somente verificado, sem alterações.
- Troca: `git fetch` com refspec explícito de `main`, confirmação do commit,
  `git switch --detach` para o SHA aprovado, validação do Compose e
  `docker compose up -d --build --force-recreate web`. Somente
  `apogee-site-web-1` foi reconstruído e recriado.
- Validação: site `212/212` testes; Radar `25/25` testes; typecheck e lint dos
  dois projetos; builds standalone Next `16.3.8`; smokes standalone e HTTP.
  A primeira tentativa do build do site encontrou cache `.next` obsoleto; o
  artefato gerado foi isolado e typegen/build limpos passaram. O build do
  Radar passou com Webpack, sem instalar dependências.
- Resultado web: checkout, imagem e label OCI no SHA publicado; container
  `healthy`. `/` e `/oportunidades?uf=SP&cidade=Praia%20Grande` responderam
  `200`; a rota de membros preservou os parâmetros no redirecionamento `307`
  para login. HTML e RSC públicos não continham os campos privados auditados.
- Escopo preservado: não houve crawl real, autopublicação, migração, alteração
  de banco, DNS, Caddy, credenciais, certificados, volumes, redes,
  backups ou serviços vizinhos.
- Gate pendente: a migração estrutural
  `radar-academico/db/migrations/0002_canonical_location.sql` não foi aplicada
  e o serviço externo do Radar não foi implantado. A tela de monitoramento e a
  ingestão canônica estão versionadas, mas sua ativação ponta a ponta requer
  autorização separada para migração e deploy desse serviço. Até lá, a release
  permanece em **Review**, sem alegação de ativação do monitor externo.

## Registro de release web — hardening APG-78 (2026-10-09, card 32ed1)

### Código integrado e evidência reaproveitada

- [PR funcional #11](https://github.com/brigidovinicius/apogee/pull/11), entregue
  pelo e5bad e integrado sem conflitos, force ou push direto para main.
- Head revisado: `1d794a94c5d818c9565cc8a1f5d20839bc4ffed8`.
- Merge e primeira publicação web desta etapa:
  `38b681b7d7634e0f31385b3d8ffe7d97d89c5371`.
- CI oficial [37876043244](https://github.com/brigidovinicius/apogee/actions/runs/37876043244):
  três jobs sequenciais em Node 22, 283 testes aprovados (67 Radar, 212 web,
  4 legado), typegen/typecheck, lint, audit runtime, três builds standalone e
  três smokes com configuração sintética. Um aviso preexistente de `img` no
  lint web; zero erros. Não foram repetidas suítes nem builds no Mac; Docker
  local não foi iniciado.
- O checkout efetivamente testado pelo CI foi o merge sintético
  `f52c4e221aaec3c593e134d3a1b1c49b0f210590`. Sua árvore, a do head e a do merge
  publicado são idênticas: `3318452a94ddc40b3376d7347794ada9b20d37f5`, comprovadas
  por `git show -s --format='%H %T %P'` e `git diff --exit-code`. Por isso não
  foi repetida a suíte para o primeiro deploy.
- Auditoria 3436e e histórico 89dcc relidos; o Done antigo de 89dcc não foi
  usado como evidência. Alterações funcionais vieram exclusivamente do PR #11.

### Preflight e publicação

- `ssh -o BatchMode=yes -o ConnectTimeout=10 apogee-vps`: identidade
  `root@srv1439756`, `/opt/apogee-site/repo` limpo, `.env` modo `600`, web
  saudável, aproximadamente 63 GiB livres e 5,7 GiB de memória disponível.
- SHA anterior e rollback:
  `ee6cbb4c1ebb7ff5f0bd7a52d0a91dad570b3a68`; imagem preservada
  `sha256:8c1be6b5ac488da13e77e254ef6663f9581cc4d6829ce06400da92c6786375ea`.
- O primeiro gate abortou antes de trocar HEAD: fetch simples atualizou
  `FETCH_HEAD`, mas `origin/main` continuou antigo devido ao refspec restrito.
  Nenhum build/recreate ocorreu nessa tentativa. O refspec explícito do
  procedimento acima resolveu a referência sem reescrever histórico/configuração.
- Comandos de publicação: `git fetch --quiet origin
  refs/heads/main:refs/remotes/origin/main`, conferência do SHA, `git switch
  --detach 38b681b7d7634e0f31385b3d8ffe7d97d89c5371`, `docker compose ... config
  -q` e `docker compose ... up -d --no-deps --build --force-recreate web`, com
  `APOGEE_RELEASE_SHA` e `APOGEE_SITE_ENV_FILE` apontando para os alvos do runbook.
- Build VPS Node 24 / Next 16.3.8 / Webpack aprovado; TypeScript e geração de
  páginas concluídos com um worker. Container executa `node server.js` standalone.
- Checkout local da release, `origin/main`, checkout/ref remoto, imagem e label
  do container confirmados no SHA publicado. Container `healthy`, zero restarts,
  aproximadamente 60 GiB livres após o build. Imagem resultante:
  `sha256:596f36b099bafc35b32d70de981c85952dcc7f36f74230b91b27371cd2ec1be8`.
- Comparação de IDs, imagens e horários de início antes/depois: somente
  `apogee-site-web-1` mudou; outros 11 containers permaneceram idênticos,
  incluindo Radar, bancos, Caddy e sistema de locação.

### Validação pública e limites

- GET `/`, `/oportunidades`, `/membros/entrar`, `/membros/cadastro` e asset JS:
  `200`. Headers nosniff, DENY, Referrer-Policy, CSP frame-ancestors e HSTS
  presentes; `X-Powered-By` ausente.
- HTTP apex redireciona `308` para HTTPS; HTTPS apex redireciona `301` para www.
- Sem cookie, `/membros`, `/membros/oportunidades?uf=SP&cidade=Praia%20Grande`,
  `/admin`, `/admin/usuarios` e `/admin/curadoria` respondem `307` para login,
  preservando `next` e os filtros. `/api/gallery/admin` responde `404`.
- Cookie exclusivamente sintético e inválido foi recusado server-side nas
  mesmas páginas. Neste caso Next emite `200` com meta refresh para login e
  digest `NEXT_REDIRECT;replace;...;307;`, sem campos privados. A primeira
  asserção, que esperava apenas status 3xx, foi corrigida conforme o guia
  instalado `next/dist/docs/01-app/03-api-reference/04-functions/redirect.md`;
  não houve alteração no controle de acesso da aplicação.
- HTML e RSC da prévia, inclusive com filtros: três objetos com exatamente
  `id`, `title`, `organization`, `kind`, `level`. Campos de resumo, requisitos,
  benefícios, prazos, URLs, verificação e localização ausentes. O request RSC
  sem `_rsc` é normalizado por `307`; com `RSC: 1` e `&_rsc` retorna
  `200 text/x-component`. Asserções HTTP/DTO executadas sequencialmente por
  `python3 /tmp/apogee-32ed1-public-smoke.py` e checagem específica de HTML/RSC.
- `npm ci` do builder relatou 17 alertas na árvore completa de desenvolvimento.
  Rechecagem atual `npm audit --omit=dev --package-lock-only --json` no app web:
  zero alertas de runtime. Isso não atesta ausência de vulnerabilidades de dev
  ou de vulnerabilidades desconhecidas; não foi aplicado `audit fix`.
- Autorização positiva de usuário real/OAuth não foi exercitada. Foram usadas
  evidências do CI sintético e rejeições públicas, sem sessão de terceiros.
- Não houve migração 0002, alteração de roles, credenciais, DNS, Caddy,
  certificados, redes, volumes ou backups. Não houve deploy do serviço Radar,
  ingestão real nem decisão editorial/autopublicação. Esses gates continuam no
  card 2c812 e exigem autorização específica. O código Radar integrado no Git
  ainda não equivale a hardening implantado naquele serviço.
- Rollback disponível: reaplicar o procedimento somente para web com o SHA
  anterior acima; preservar banco e configuração. Não foi necessário executá-lo.

A consolidação deste registro altera somente documentação. Se seu merge for
publicado para alinhar os SHAs operacionais, a árvore dos aplicativos permanece
igual; registrar o SHA final exato, o PR de documentação e a nova conferência de
imagem/container no resultado do card 32ed1. Não confundir esse SHA documental
com alteração funcional adicional ou ativação do Radar.

## Registro de release web — home com Robonauta (2026-10-09)

### Revisão aprovada e validação

- Publicação na VPS autorizada pelo usuário; [PR #13](https://github.com/brigidovinicius/apogee/pull/13) integrado.
- Release publicada: `6c2eb17540a4c0cc7c10c75bb4dec18f7d4ca386`.
- O merge publicado e o head testado `878aacc` têm a mesma árvore:
  `19a507d41971de2fb3f2854cb2569dd6ab14b397`. A equivalência de árvore mantém
  a rastreabilidade da validação; não confundir head de revisão com SHA publicado.
- [CI 37936242780](https://github.com/brigidovinicius/apogee/actions/runs/37936242780)
  aprovado nos três jobs — Radar, site e legado — incluindo typegen/typecheck,
  lint, auditoria de runtime, build e smoke standalone.
- Validação local: 217/217 testes, typegen, typecheck, lint, build e smoke com
  configuração sintética aprovados. O lint manteve apenas o aviso anterior de
  `no-img-element` em `components/gallery/gallery-admin.tsx:81`.
- A home pública passa a usar a composição de corpo fotográfico e cabeça 3D,
  com acompanhamento contínuo do ponteiro. Não é um modelo 3D completo do corpo
  e não utiliza os vídeos das versões anteriores.

### Preflight, publicação e rollback preservado

- Preflight por SSH confirmou `root@srv1439756`, checkout limpo em
  `/opt/apogee-site/repo` e `.env` com modo `600`, sem expor seu conteúdo.
- Publicação pelo fluxo Git/SSH: fetch com refspec explícito de main
  (`refs/heads/main:refs/remotes/origin/main`), conferência da revisão e
  `git switch --detach 6c2eb17540a4c0cc7c10c75bb4dec18f7d4ca386`.
- Reconstrução restrita ao site: `docker compose ... up -d --no-deps --build
  --force-recreate web`. Apenas `apogee-site-web-1` mudou; os outros 11 containers
  mantiveram IDs, imagens e horários de início.
- Container `healthy`, zero reinícios; label OCI `org.opencontainers.image.revision`
  igual ao SHA completo da release. Imagem publicada:
  `sha256:d4df7d27cb1cbce161c81c13331542e7f36fdae9f9aff67d749956f0cba289d1`.
- Rollback preservado, sem necessidade de execução:
  `af523bfd98800e11ca3d6ba6c8931c159c0413f5`, imagem
  `sha256:236689554ff21e3efeedf71e986c73afe58e4411c1105a361b198577409412ae`.

### Evidência pública e limites

- HTTP `200`: `/`, `/galeria`, `/makeitfly`, `/oportunidades` e `/membros/entrar`.
- Sem autenticação, `/membros`, `/admin` e `/admin/usuarios` respondem `307`
  para login; `/api/gallery/admin` responde `404`.
- A raiz está com `index, follow` e canonical em `https://www.apogee.community/`.
  A rota de comparação `/home-robonauta` permanece com `noindex`.
- Os WebP públicos de poster e corpo têm bytes idênticos aos arquivos locais
  validados. Cabeçalhos de segurança foram conferidos nas respostas públicas.
- Navegador público em 1280×720: canvas pronto, zero elementos de vídeo,
  nenhuma transformação CSS da imagem/canvas e ausência de overflow horizontal.
  Movimento real de mouse confirmou yaw à esquerda de −0,25480 rad e à direita
  de +0,33056 rad; na posição à direita, pitch de +0,10401 rad. `tracking=true`
  e corpo fixo foram observados.
- Console sem erros, com **dois avisos Three.js**: `sigmaRadians=0,06` excede o
  limite de amostras do blur de iluminação. Observação não bloqueante desta
  publicação; a implementação aprovada não foi alterada por causa do aviso.
  Não descrever o console como inteiramente limpo.
- Captura pública: `apogee-home-publicada-vps.png`, na pasta de visualizações
  deste chat. É evidência visual da home publicada, não benchmark de desempenho.
- OAuth real, aparelho físico e benchmark de FPS não foram exercitados.
- Nenhuma alteração em Caddy, DNS, banco, migrações ou infraestrutura de
  outros serviços. A hospedagem permanece exclusivamente na VPS.

Este registro é documentação posterior à release, acrescentada localmente sem
nova publicação. O SHA implantado acima identifica a aplicação publicada.
Um commit documental posterior não altera esse estado nem implica que este
acréscimo já esteja presente no checkout da VPS; nenhuma outra publicação foi
feita por causa deste registro.

## Registro de release — blog editorial (2026-10-12)

- Autorização do usuário: corrigir, implementar e colocar o blog no ar.
  [PR #22](https://github.com/brigidovinicius/apogee/pull/22) integrado;
  [CI 38257384912](https://github.com/brigidovinicius/apogee/actions/runs/38257384912)
  aprovado nos três jobs gerais e no teste com PostgreSQL descartável.
  O head do PR `efd36b3e372b371e5bdef5e90d8b64a07124522f` e o merge
  `4d17ae6f74e5439d2ad23ca3c9ac4f67a2bdc7b9` têm a mesma árvore
  `fb611c1056cd5abbcc4b0d95cb287cad2acfaf84`.
- Preflight via `ssh apogee-vps`: `root@srv1439756`, checkout limpo em
  `7741a7199a0780f8850a1cbeb8c3b4b4f638e4c2`, web saudável, `.env`
  modo `600` e cerca de 73 GiB livres. Banco saudável com duas migrações,
  galeria presente e tabelas do blog ausentes.
- Backup antes da migração:
  `/opt/apogee-membros/backups/blog-20261012T134713Z/apogee_membros.dump`,
  `149852` bytes, arquivo modo `600` em diretório novo modo `700`.
  `pg_restore --list` leu o arquivo com sucesso. Nenhum backup anterior foi
  alterado.
- Checkout: `git fetch --quiet origin
  refs/heads/main:refs/remotes/origin/main`, confirmação exata do SHA,
  `git switch --detach 4d17ae6f74e5439d2ad23ca3c9ac4f67a2bdc7b9` e
  `docker compose ... config -q` aprovado sem exibir configuração.
- Migração: imagem temporária `apogee-site-migrator:<SHA>` construída com
  `docker build --target builder`; execução isolada na rede privada
  `apogee_membros_edge`, usando o `.env` existente e somente o certificado
  público montado para leitura: `npm run blog:migrate` devolveu
  `{"changed":true,"migration":"0002_rapid_queen_noir"}`. Depois,
  `drizzle.__drizzle_migrations` continha três entradas; `blog_post`,
  `blog_post_event` e `blog_media` existiam; `blog_post` tinha zero artigos.
- Deploy: `docker compose ... up -d --no-deps --build --force-recreate web`
  reconstruiu somente o serviço web. `apogee-site-web-1` ficou `healthy`,
  com zero reinícios, label de revisão igual a
  `4d17ae6f74e5439d2ad23ca3c9ac4f67a2bdc7b9` e imagem
  `sha256:832f24aa7801273cab697ff38ca5f17713d407ab1d9513227fffe1eb44866f09`.
  Checkout remoto permaneceu limpo.
- HTTP público via `curl`: `/`, `/blog`, `/galeria` e `/sitemap.xml`
  responderam `200`; o sitemap contém `/blog` e o HTML do blog contém o
  título esperado. `/admin/posts/novo` respondeu `307` para login sem sessão;
  uma imagem inexistente em `/blog/media/` respondeu `404`.
- Safari com sessão administrativa existente abriu `/admin/posts/novo` e exibiu
  título, resumo, artigo, mídia, vídeo, palavra-chave, prévia SEO e ações de
  salvar/publicar/agendar. Texto temporário não salvo atualizou a prévia e as
  verificações de palavra-chave; a aba foi fechada descartando esse texto.
- Limite da verificação: não foi criada publicação, rascunho ou mídia de teste
  no banco de produção. O fluxo autenticado de salvar/publicar no navegador
  de um administrador ainda não teve confirmação positiva; rotas, banco,
  migração, build, CI, health e respostas públicas foram confirmados.
- Rollback de código disponível no SHA anterior
  `7741a7199a0780f8850a1cbeb8c3b4b4f638e4c2`, imagem
  `sha256:d45e4e0d9f85c4f7429d4882d0884950ff6e02eb8b2adb28d28aa228713f6066`.
  A migração aditiva deve permanecer para preservar futuros dados editoriais;
  não executar `DROP` nem restauração ampla por rollback de código.
- Não houve alteração em DNS, Caddy, segredos, certificados, volumes,
  redes ou serviços vizinhos. Este registro documental é posterior à release
  e não muda o SHA implantado.

## Registro de release — nome de usuário e foto de membros (2026-10-13)

- Autorização do usuário para executar as correções após a revisão local.
  [PR #24](https://github.com/brigidovinicius/apogee/pull/24) integrado. O
  head `8b6462b414b63b7bbaaa9445185daf6d5782771e` e o merge implantado
  `130019c7d4f385e328a8ccc88ca140bf5c73af1f` têm a mesma árvore
  `2d62cbc977fd47dba74582979713119d292497aa`.
- [CI do PR 38406180891](https://github.com/brigidovinicius/apogee/actions/runs/38406180891)
  e [CI de main 38407168247](https://github.com/brigidovinicius/apogee/actions/runs/38407168247):
  os quatro jobs passaram, incluindo testes, typecheck, lint, build, smoke e
  PostgreSQL descartável. O workflow de main foi acionado manualmente porque
  este repositório não o dispara em `push`.
- Preflight via `ssh apogee-vps`: `root@srv1439756`, checkout limpo no SHA
  anterior `4d17ae6f74e5439d2ad23ca3c9ac4f67a2bdc7b9`, web saudável,
  `.env` modo `600`, banco saudável e 71 GiB livres. A imagem anterior
  `sha256:832f24aa7801273cab697ff38ca5f17713d407ab1d9513227fffe1eb44866f09`
  permaneceu disponível para rollback. Os três hashes de migração existentes
  correspondiam aos SQL versionados, e a role `apogee_app` tinha as permissões
  necessárias.
- Backup novo antes da migração:
  `/opt/apogee-membros/backups/apogee_membros-20261013-133627-pre-avatar.sql.gz`,
  132651 bytes. `gzip -t` passou antes e depois da implantação.
- Checkout remoto atualizado com `git fetch` de `main` usando refspec explícito,
  confirmação do SHA, `git switch --detach` e `docker compose config -q`.
  `docker compose build web` construiu somente a imagem
  `apogee-site:130019c7d4f385e328a8ccc88ca140bf5c73af1f`.
- Migração executada em container temporário do Compose com `run --rm --no-deps
  web node scripts/members-avatar-migrate.mjs`, antes de recriar o web. O
  resultado foi `{"changed":true,"migration":"0003_bored_logan"}`. O banco
  passou a quatro migrações; `member_avatar` existe com chave estrangeira e
  restrição de tamanho. O comando temporário consumiu o restante do stdin do
  primeiro script remoto; confirmei que o web antigo continuava saudável e
  executei a troca em uma segunda chamada SSH. Não houve troca parcial do web.
- `docker compose up -d --no-deps --no-build --force-recreate web` recriou
  somente `apogee-site-web-1`. O container ficou `healthy`, com zero reinícios,
  label do SHA implantado e imagem
  `sha256:0ba9d71a9c4abd27f0dd907f749987814d0b38a22b5fbafada34a01a857e702d`.
  Checkout remoto limpo, Caddy em execução sem reinícios, Postgres saudável e
  PgBouncer em execução; 69 GiB livres após o build.
- HTTPS público: `/`, `/membros/cadastro` e `/membros/entrar` responderam
  `200`; `/membros/perfil/configurar` e `/membros` sem sessão responderam
  `307` para login. O formulário `/makeitfly/participar` não foi alterado nem
  usado no smoke desta release.
- Limite da verificação: não houve login OAuth real, cadastro de conta de
  teste nem envio de foto em produção. O fluxo autenticado foi validado por
  testes e build, e os controles sem sessão por HTTP. O `npm ci` da imagem
  mostrou 17 alertas na árvore completa; a auditoria de dependências de
  execução exigida pelo CI passou. Não foi aplicado `audit fix` nesta release.
- Rollback de código: imagem e SHA anterior acima, mantendo a migração
  aditiva e os backups. Não houve mudança em DNS, Caddy, segredos,
  certificados, volumes, redes ou outros stacks. Este registro documental é
  posterior ao deploy e não altera o SHA que está em produção.

## Registro de release — prioridade extracurricular do Radar (2026-10-16)

- Deploy do commit explicitamente autorizado pelo usuário:
  `1cacd7dbfd0096cc403d4c89d6d89057706afee9`, branch
  `feat/radar-extracurricular-feed-20261015`. O SHA inclui os commits locais
  `add7bc8` e `c33c861` da mesma entrega. A branch foi publicada no GitHub;
  `main` não foi alterada. A base `1336776` tem árvore idêntica à `main`
  `bb82cafc` consultada nesta execução, e o SHA anterior de produção é ancestral
  do commit autorizado.
- [CI oficial 38979387646](https://github.com/brigidovinicius/apogee/actions/runs/38979387646),
  no SHA exato da release: todos os jobs concluíram com sucesso, incluindo os
  três projetos e a integração de galeria com PostgreSQL descartável. No site:
  **282/282 testes**, zero falhas e zero ignorados, tipos, lint, audit de
  execução, build e smoke standalone aprovados. Nenhum build ou Docker local
  foi iniciado nesta etapa.
- Preflight SSH: a primeira conexão expirou antes da autenticação; a segunda,
  pelo mesmo alias configurado `apogee-vps`, confirmou `root@srv1439756`, checkout
  limpo e web saudável. Compose válido, `.env` modo `600`, cerca de 50 GiB livres
  e 5,4 GiB de memória disponível. Nenhum segredo foi exibido ou alterado.
- SHA anterior e rollback de código:
  `60ce1024c8bde3a5345051dc36f8540c85afa869`. Imagem anterior preservada:
  `sha256:69c46b73715b773e0a0c9642231967ecf7a2db58a531c8751f7afd1ddcaa9928`.
- Publicação: fetch explícito da branch autorizada, verificação do SHA e da
  ancestralidade, `git switch --detach` para o SHA aprovado, Compose `config -q`,
  `docker compose build web` e `up -d --no-deps --no-build --force-recreate web`.
  Apenas `apogee-site-web-1` foi reconstruído e recriado; os IDs de todos os
  demais containers permaneceram iguais, incluindo Radar, banco, proxy e ALU.
- Em `2026-10-16T23:14:04Z`, checkout limpo, SHA e label OCI iguais ao SHA
  publicado, web **healthy**, zero reinícios. Imagem nova:
  `sha256:cfef26c64b97cc0e1e309fb00b4e8db9cddfd2362237405c44ddfa257c6a14e6`.
  HTTPS `/` e `/oportunidades`: `200`; `/membros/oportunidades` sem sessão:
  `307`, preservando a proteção de acesso.
- **Navegador autenticado real**, na sessão existente da aba dedicada do
  navegador integrado, em `/membros/oportunidades`: antes do deploy, IFSC e IFC
  apareciam primeiro. Depois, os sete primeiros cards foram, nesta ordem:
  Hackathon TRT-SC/UDESC, NASA Space Apps Challenge, StartTech NIAVI,
  Startup Weekend Imbituba, Decola ACATE Lages, Peopletech Summit e Decola ACATE
  Rio do Sul. Todos tinham categorias de eventos/competições; bolsas genéricas
  vieram depois. Não havia card de vestibular entre os 24 iniciais.
- Interações em produção: mostrar mais passou de 24 para 48 cards, preservando
  todo o prefixo inicial. Selecionar `uf=SC` manteve os seis eventos locais no
  início. A busca explícita `Instituto Federal` com SC encontrou os processos
  IFSC/IFC e as demais opções correspondentes. Ao terminar, a aba foi restaurada
  à URL de membros sem filtros e aos 24 cards iniciais. Não foram enviados
  formulários de cadastro, inscrição ou avisos por e-mail.
- A conferência acima prova a prioridade na **área de membros**. A rota pública
  `/oportunidades` preserva a seção de vestibulares prevista no escopo aprovado.
  Esta release não fez auditoria nova das fontes nem acrescentou oportunidades.
- Captura visual dos primeiros cards:
  `/Users/viniciusbrigido/.codex/visualizations/2026/10/15/01a14112-6387-7960-acc0-4087d53026c0/radar-deploy-20261016.png`.
  Logs locais: `/private/tmp/apogee-radar-deploy-1cacd7d-20261016.log` e
  `/private/tmp/apogee-radar-ci-site-20261016.log`.
- Sem migração, mudança de banco, DNS, Caddy, credenciais, certificados, volumes,
  redes ou serviços vizinhos. O arquivo local previamente modificado
  `make-it-fly-current/tests/admission-processes.test.mjs` foi preservado e não
  foi enviado no commit publicado. Este registro é posterior à release e não
  altera o SHA implantado.

## Registro de release — prioridade extracurricular na página pública (2026-10-16)

- Publicação autorizada pelo usuário do commit
  `a7357bdedb4b95b9a0ded0d7a65ea28ea570ce0a`, na branch
  `feat/radar-extracurricular-feed-20261015`. A página `/oportunidades` agora
  compartilha a prioridade editorial e a paginação do feed de membros. A
  apresentação administrativa e as autorizações foram preservadas.
- [CI 38982296494](https://github.com/brigidovinicius/apogee/actions/runs/38982296494)
  aprovado no SHA exato: todos os jobs dos três projetos e integração de galeria
  com PostgreSQL descartável passaram. Site: **283/283 testes**, zero falhas e
  ignorados; tipos, lint, auditoria de execução, build e smoke aprovados. Antes
  do CI, passaram 54 regressões locais, lint e tipos, em sequência pela fila.
- Preflight renovado após a retomada: `root@srv1439756`, checkout limpo,
  Compose válido, `.env` modo `600`, web anterior saudável e 50 GiB livres.
  SHA anterior/rollback: `1cacd7dbfd0096cc403d4c89d6d89057706afee9`.
  Imagem anterior preservada:
  `sha256:cfef26c64b97cc0e1e309fb00b4e8db9cddfd2362237405c44ddfa257c6a14e6`.
- Deploy: fetch da branch com refspec explícito, verificação do SHA e da
  ancestralidade, `git switch --detach`, Compose `config -q`, `build web` e
  `up -d --no-deps --no-build --force-recreate web`. Somente
  `apogee-site-web-1` mudou de ID; os demais containers, incluindo Radar, proxy,
  bancos e ALU, mantiveram seus IDs.
- Em `2026-10-16T23:44:32Z`: checkout limpo no SHA publicado, label OCI
  correspondente, web **healthy**, zero reinícios. Imagem nova:
  `sha256:4b529b72868a4ae4207dac1ee086480a077ad6c73f91128565d72c1016608593`.
  `/` retornou `200`; a rota de membros sem sessão continuou retornando `307`.
- Validação HTTPS **sem cookies ou login**, analisando o HTML servido:
  `/oportunidades`, `?uf=SC` e `?uf=SC&busca=Instituto+Federal` retornaram `200`
  com 24 cards iniciais cada. No padrão, os sete primeiros cards foram
  Hackathon TRT-SC/UDESC, NASA Space Apps, StartTech NIAVI, Startup Weekend
  Imbituba, Decola ACATE Lages, Peopletech Summit e Decola ACATE Rio do Sul.
  Com SC, os seis eventos locais vieram primeiro. Nenhum card de vestibular
  apareceu nos 24 iniciais desses dois cenários. Na busca explícita, IFSC e IFC
  continuaram aparecendo, com suas opções agrupadas.
- Navegador real em uma aba pública dedicada: mesma sequência inicial;
  mostrar mais passou de 24 para 48 cards e conservou o prefixo inteiro;
  selecionar SC reiniciou em 24 cards e manteve eventos primeiro; buscar
  Instituto Federal encontrou IFSC/IFC. Ao terminar, a aba foi restaurada à
  página pública sem filtros. A aba de membros já aberta pelo usuário foi
  preservada. Nenhum formulário de inscrição ou e-mail foi enviado.
- Captura visual:
  `/Users/viniciusbrigido/.codex/visualizations/2026/10/15/01a14112-6387-7960-acc0-4087d53026c0/radar-public-priority-20261016.png`.
  Evidências adicionais: `/private/tmp/apogee-public-priority-deploy-20261016.log`,
  `/private/tmp/apogee-public-priority-ci-site-20261016.log` e
  `/private/tmp/apogee-public-priority-anonymous-results-20261016.json`.
- Sem alteração de dados do catálogo, migração, DNS, Caddy, segredos,
  certificados, volumes, redes ou serviços vizinhos. A alteração local
  preexistente em `make-it-fly-current/tests/admission-processes.test.mjs` foi
  preservada e não integrou a revisão publicada. Este registro documental é
  posterior ao deploy e não altera o SHA implantado.

## Registro de release — convites verificados (20/10/2026)

PR [#71](https://github.com/brigidovinicius/apogee/pull/71), revisão publicada
`28747e8f74700f9ce5f33771ceca08bf645720f8`, com CI funcional aprovado. Migração
aditiva, envio de e-mail e permissão adicional da conta principal ativados após
autorização explícita. Backup restaurado em ambiente isolado antes da migração;
web saudável, zero reinícios e 12 containers vizinhos preservados.

Envio, recebimento e revogação foram confirmados em produção para ambos os
perfis de convite. Verificação de e-mail e recusa de acesso antes do aceite
também foram confirmadas. A aceitação administrativa positiva foi exercitada
localmente e no CI; a conta de validação permaneceu membro em produção, e os
convites de teste foram revogados. Administrador principal e remetente de e-mail
são configurações independentes.

Resultados e limites no [resumo público da release](member-invitations-rollout-20261020.md).
As capturas de produção e os snapshots de contas permanecem somente no
ambiente local autorizado.

## Registro de release — botões verdes e fonte Inter (20/10/2026)

PR [#78](https://github.com/brigidovinicius/apogee/pull/78), SHA publicado
`16fa18b1da8c944cf8babfa6b02ca8a06b5757e3`. CI completo aprovado, somente web
recriado, 12 containers vizinhos preservados, estado saudável e zero reinícios.
Fonte Inter, cor, responsividade, animação e navegação conferidas em produção.

Evidências, limites e rollback no [registro da release](apogee-green-arrow-buttons-release-20261020.md).


## Publicação da interface e compartilhamento em 20/10/2026

O usuário autorizou a publicação e exigiu ausência de emojis e travessões e consistência global. A PR [80](https://github.com/brigidovinicius/apogee/pull/80) foi integrada após o [CI completo](https://github.com/brigidovinicius/apogee/actions/runs/39510475442) passar em todos os seis jobs. O site passou nos 425 testes com instalação limpa, tipos, lint, auditoria de dependências, build e smoke standalone. As integrações com PostgreSQL confirmaram papéis do Radar, galeria, convites, sessões, quotas e cobrança. O aviso já existente de imagem em gallery-admin permaneceu sem erros de lint.

- Head validado: `bb201b33945d4ef48bbb45b0a8ac85145291e2a7`.
- SHA publicado: `0fc00e3e7deaf1eeee44bb1e3fd9403dd7d44129`.
- Head e merge têm a mesma árvore, verificada localmente e na VPS antes da troca.
- Rollback: `34eb8fc82422daa7e79c43efedcb4d4567d2cbf0`, imagem `sha256:0cf611b7e9c243b4f1479934d0dededb86ac7bbb925cc20af66b5656780a4eed`.
- Nova imagem: `sha256:426d7fcc533ff5ba0f6943ed28b04ec411b870e97cd9e7b7f68b6fe267c2f0cd`.

O preflight confirmou checkout limpo, web saudável, imagem de rollback, `.env` modo 600 e capacidade disponível. Foram verificados SHA256SUMS do backup de 20/10, gzip do backup diário de membros de 20/10 e os fingerprints registrados de restauração. A troca foi feita por fetch Git e SHA exato. Compose config, build e recriação foram limitados ao serviço `web`, com `--no-deps`. Nenhuma migração foi executada.

O web ficou `healthy`, com zero reinícios, em duas conferências. As oito rotas do smoke HTTP responderam 200: homepage, Radar, galeria, blog, loja, evento, entrada e cadastro. Os 12 containers vizinhos mantiveram IDs e imagens; o hash do `.env` permaneceu idêntico. DNS, Caddy, certificados, redes e volumes não foram alterados.

A revisão pública no navegador conferiu nove rotas em 390 e 1440 px, sem overflow, emojis ou travessões no texto e nos rótulos acessíveis verificados. Mais cinco rotas foram medidas em 320 px, sem overflow. Títulos Apogee usam Instrument Serif e corpo usa Inter; entrada e cadastro têm campos de 16 px, 50 px de altura e raio de 10 px. O Make It Fly continua fora do tema global, com seus estilos e cenas preservados e apenas rótulos/ícones normalizados.

O menu mobile fecha com Escape e devolve o foco. O compartilhamento do Radar copiou somente a URL pública canônica, mesmo com parâmetro de convite na URL de teste. O destino Stripe, verde `rgb(37, 211, 102)`, texto marinho e fonte Inter foram preservados. Nenhum formulário, compra, cadastro, upload ou e-mail foi submetido. Compartilhamento/clipboard foram simulados para evitar envio e alteração da área de transferência real.

Limites: não havia artigo publicado para validar uma página individual em produção; essa integração foi compilada e usa o componente testado. Não foi feito login OAuth real nem jornada administrativa com sessão real. No navegador, os POSTs foram bloqueados de propósito; há erros dessas requisições e de fontes internas do iframe externo Google Forms, além de um aviso de preload. A homepage final não apresentou erros de console, mas não se afirma console limpo para todos os conteúdos externos.

Evidências: [medições e interações](evidence/apple-hig/production-validation.json), [captura da homepage](evidence/apple-hig/home-production.png) e [auditoria de design](design/apple-hig-audit.md). Script e log locais: `/private/tmp/apogee-hig-deploy.sh` e `/private/tmp/apogee-hig-deploy.log`.

Este registro é posterior à publicação e não implica novo deploy por atualização documental.

## 20/10/2026 - Loja com produtos reais e novidades dos drops

Autorização nesta conversa: após o aviso de migração e publicação pendentes, o usuário respondeu "Ok, execute inclua também esse produto". PR #81 integrada e CI completo 39515923117 aprovado. Publicado SHA 1ab3b065211794923ec25548c543c7ef61abd141, de árvore idêntica ao head validado 13f55dfe8c096f791e9d3816e879dc14ac2bd541.

Backup /opt/apogee-backups/loja-drops-20261020/apogee_membros.dump com checksum e restauração isolada das 19 tabelas conferidos. Migração aditiva 0006_store_drop_signups aplicada como apogee_app (changed=true; repetição changed=false). Apenas web recriado, healthy, zero reinícios e 12 containers vizinhos com IDs e imagens preservados. Rollback de código e imagem e2d0899471c19e391d7d915b00e352d17a07a3a2 preservados; a tabela aditiva permanece caso haja rollback.

HTTP 200 da loja e das sete fotos; três produtos verificados no navegador público em desktop e mobile, sem overflow. Cadastro técnico pela página confirmado no banco e somente o contato sintético removido depois. Histórico com sete migrações. Nenhuma mensagem externa, compra ou alteração de dados de visitantes.

Em scripts enviados por stdin ao SSH, executar a migração com `docker compose ... run --rm --no-deps -T --interactive=false web node scripts/store-drops-migrate.mjs`. O run interativo padrão pode consumir as instruções seguintes do shell. A etapa de aplicação foi conferida e a troca concluída em uma continuação explícita antes de declarar a publicação.

Detalhes em [loja-drops-20261020.md](loja-drops-20261020.md) e no runbook remoto /opt/apogee-site/releases/20261020-loja-drops.md. Registros documentais posteriores não implicam novo deploy.

## 20/10/2026 - Administração dos drops e cadastro após Comprar

Publicação autorizada por “Sim” após revisão local. [PR #84](https://github.com/brigidovinicius/apogee/pull/84) integrada com os seis jobs do [CI 39521790590](https://github.com/brigidovinicius/apogee/actions/runs/39521790590) aprovados; 448 testes locais, tipos, lint e build aprovados. SHA publicado `63fb1ae088f88a84bc8d14d447921722516a89a9`, árvore idêntica ao head validado `db7a0a00c6b73d2f24015980ade78437be911541`.

Somente web compilado e recriado, sem migração: saudável, zero reinícios, 12 containers vizinhos e `.env` preservados. Rollback `132597f27799bbd9d694e69f02cd74e3912c4489`, imagem `sha256:74961c741fe88f81394ef146993a9e0ae22e2e5d5f1fd84d7532d2960b487423`. Nenhuma modificação em Make It Fly, fotos ou dados.

Loja pública conferida no navegador: três botões Comprar, formulário ausente inicialmente, mensagem/cadastro após clique, Escape com foco restaurado e mobile de 390 px sem overflow. Página administrativa anônima redireciona ao login; CSV anônimo retorna 401. Com sessão administrativa preexistente, lista real, busca, limpeza e download CSV foram conferidos. Arquivo com BOM, quatro colunas, telefone como texto e quantidade correta de linhas; contatos não foram incluídos nos registros de release.

Detalhes em [loja-drops-admin-20261020.md](loja-drops-admin-20261020.md); runbook remoto `/opt/apogee-site/releases/20261020-loja-admin-drops.md`. Registro documental posterior, sem novo deploy.

## 21/10/2026 — Retornos após login e histórico de navegação

Publicação autorizada após o reteste do preview compilado. PR #87 integrado, CI 39702130219 com seis jobs aprovados e 478 testes do site passando. SHA publicado `41af1db8c6a5e0b88cd0803f4cede326e9049b3a`, mantendo as alterações de produção APG-84 e APG-85. Somente web reconstruído e recriado, healthy e zero reinícios; ambiente e 12 containers vizinhos preservados. Sem migrações.

Quatorze verificações HTTPS e 23 verificações no navegador com sessão real existente passaram. Novo login em produção não foi executado. Rollback `7429096ddadc33bd5d3c7496960f5a8a9234a153` preservado. Detalhes e limites em [navigation-deploy-20261021.md](navigation-deploy-20261021.md). Registro documental posterior, sem novo deploy.

## 21/11/2026 — Voucher OpenAI: marca no card e liberação por participante

Publicação pedida pelo Vitor em nome do proprietário, para o Codex Community Workshop do mesmo dia. Branch `feat/voucher-openai-logo-20261121`, base `aa215dc546a24e0ba1da3731ae4d1085b6d85c43` (`release/home-cards-20261120`), SHA publicado `033219ba09286ff8ac81fcf290a648f12c6ff8c1`. Validação local: 882 testes do site, integração do voucher em PostgreSQL temporário (5), typecheck, lint, build e prévia local com dados sintéticos.

- Acesso: chave SSH dedicada `apogee-deploy-mac-vitor-20261121`, autorizada na VPS pela equipe. Host `srv1439756`.
- Preflight: checkout `/opt/apogee-site/repo` limpo em `4256cde` (ancestral da base), `.env` modo `600`, web `healthy` na revisão `aa215dc`, construído de `/opt/apogee-site/releases/home-cards-aa215dc`. 24 containers em execução.
- Troca: fetch com refspec explícito da branch, `git worktree add --detach /opt/apogee-site/releases/voucher-participants-033219b 033219b` e Compose dessa worktree com `APOGEE_SITE_ENV_FILE` apontando para o `.env` do `repo`. Somente `web` reconstruído e recriado (`--no-deps --build --force-recreate`). O checkout `repo` e a worktree anterior não foram alterados.
- Resultado: `apogee-site-web-1` `healthy`, revisão `033219b`, zero reinícios, 24 containers preservados. HTTP: `/`, `/membros/entrar`, `/beneficios` e `/membros/beneficios/voucher-openai` responderam `200`; `/admin/beneficios/voucher-openai` redirecionou ao login; `/brand/benefits/openai.png` respondeu `200`.
- Banco: sem migração. Conferência somente leitura com `node scripts/workshop-voucher-migrate.mjs` no container: `0025_workshop_voucher` aplicada, lote não liberado, `stock` 0 e `assignments` 0.
- Rollback: recriar `web` a partir de `/opt/apogee-site/releases/home-cards-aa215dc` com `APOGEE_RELEASE_SHA=aa215dc546a24e0ba1da3731ae4d1085b6d85c43`; imagem `apogee-site:aa215dc…` presente.
- Limites: o painel administrativo não foi aberto com sessão real em produção; os 50 links e a lista de participantes são carregados pela equipe no painel. Registro documental posterior, sem novo deploy.

## 21/11/2026 — Transmissão ao vivo após a inscrição online

Publicação pedida pelo Vitor em nome do proprietário. SHA publicado `93e02b7173fb31b50e6ddcb5322ab37df07142e5` (branch `feat/voucher-openai-logo-20261121`), descendente direto de `033219b`. Validação local: 885 testes do site, typecheck, lint, build e prévia local com o fluxo completo de inscrição levando à nova página.

- Mudança: após inscrição concluída em `/evento-openai`, o formulário leva a `/evento-openai/ao-vivo?inscricao=ok`, com a live do YouTube `innSLBAn8g8` via `youtube-nocookie`, confirmação da inscrição e link direto para o YouTube. Página `noindex`.
- Troca: worktree `/opt/apogee-site/releases/evento-ao-vivo-93e02b7`, Compose com o `.env` do `repo`, somente `web` reconstruído e recriado. Sem migração.
- Resultado: `healthy`, revisão `93e02b7`, zero reinícios, 24 containers preservados, checkout `repo` limpo. HTTP: `/`, `/evento-openai`, `/evento-openai/ao-vivo` e `/membros/beneficios/voucher-openai` responderam `200`.
- Limite conhecido: o YouTube informa `playableInEmbed: false` para essa live; até o dono liberar a incorporação, o player mostra "Vídeo indisponível" e o botão "Assistir no YouTube" abre a transmissão.
- Rollback: recriar `web` a partir de `/opt/apogee-site/releases/voucher-participants-033219b` com `APOGEE_RELEASE_SHA=033219ba09286ff8ac81fcf290a648f12c6ff8c1`. Registro documental posterior, sem novo deploy.

## 22/11/2026 — Política de privacidade do piloto do Radar

- O SHA autorizado `6bb2b71591b47474c2c25df6964c743aaa36e7c3` foi enviado à branch `release/radar-privacidade-amplitude-20261122` e implantado via `apogee-vps`. A validação local desse SHA cobriu 888 testes, ESLint dos arquivos alterados, build com TypeScript e Chrome com respostas simuladas.
- Sob o lock `/opt/apogee-site/.deploy.lock`, o checkout remoto passou de `78ceee35c401323e8d756e0b22e4955b112de277` para o SHA autorizado. A VPS executou `docker compose config -q`, `docker compose build web` e `docker compose up -d --no-deps --no-build --force-recreate web`. A única alteração no arquivo de ambiente foi `APOGEE_PRIVACY_APPROVED_VERSION`, de `2026-11-08.1` para `2026-11-22.1`, com permissões e propriedade preservadas.
- O web ficou `healthy`, com zero reinícios, checkout limpo e imagem `sha256:47a5bacdc11bc24c444ae4f1d1476697286d8231987c82ca0ecdc80382420237`. Os IDs dos containers vizinhos permaneceram iguais.
- O Chrome anônimo confirmou a Política de Privacidade com HTTP `200`, versão `2026-11-22.1`, seção do Amplitude, links internos e link no rodapé do Radar. Radar e Termos também responderam `200`. O navegador observou zero requisições de medição. O teste interno de `/api/radar/amplitude` sem dados retornou `404`.
- A integração mantém o aviso condicionado à ativação do piloto. A coleta permaneceu desligada, a publicação não executou a migração `0027_radar_amplitude_consent.sql` e nenhum dado real foi enviado ao Amplitude.
- O rollback usa a imagem anterior `apogee-site:78ceee35c401323e8d756e0b22e4955b112de277` e a versão editorial anterior `2026-11-08.1`. Este registro é local e posterior à publicação.

## 22/11/2026 — Migração 0027 do consentimento do Radar

- A migração autorizada `0027_radar_amplitude_consent.sql` usou o SQL do SHA `6bb2b71591b47474c2c25df6964c743aaa36e7c3`, com SHA-256 `bb4b640cb95f718b30c64cfcad2feebcceda80c856189b9b026b693824396a50`. O banco `apogee_membros` tinha 27 entradas no Drizzle, todas iguais ao manifesto.
- O `pg_dump` protegido em `/opt/apogee-backups/radar-amplitude-0027-20261122T214202Z-ywla3w` passou em `sha256sum -c SHA256SUMS` e `pg_restore` em PostgreSQL temporário sem rede na própria VPS. A restauração conferiu o histórico e as 71 tabelas. O ensaio com uma conta sintética confirmou a validação da versão, o horário padrão e a exclusão em cascata.
- Usando `apogee_app` no container web, a transação bloqueou o histórico, validou seus hashes, executou somente a 0027 e registrou sua entrada. A leitura independente confirmou 28 entradas e a tabela `radar_amplitude_consent` com as quatro colunas esperadas, chave primária, chave estrangeira com exclusão em cascata, validação de versão positiva e zero registros.
- Web e banco permaneceram saudáveis com os mesmos IDs de container. Radar, Política de Privacidade e Termos responderam `200` no Chrome anônimo. A API do piloto retornou `404` e o navegador observou zero requisições de medição. A coleta permaneceu desligada.

## 23/11/2026 — Pesquisa do Codex Community Workshop de Florianópolis

- Revisão publicada `50c7b1779ed052aae2c3935a54ba8813f9afaa0c` da branch `release/pesquisa-florianopolis-20261123`. O build do candidato e os 900 testes passaram localmente. O teste de navegador com contas sintéticas validou o login, o registro nas nove etapas, a conclusão, a revogação e o painel de respostas.
- Sob o lock da VPS, o backup protegido em `/opt/apogee-backups/pesquisa-florianopolis-20261123T102712Z-BsLzcT` passou pela verificação de checksum, restauração sem rede e ensaio das migrações `0028_surveys` e `0029_survey_progress`. A transação executada como `apogee_app` registrou as duas migrações e abriu somente a pesquisa `codex-florianopolis`, versão 1, com retenção de 90 dias.
- Foi habilitada apenas `APOGEE_SURVEYS_ENABLED`. O web foi recriado com os dois arquivos da configuração Compose existente, incluindo o override GeoIP, e ficou saudável, sem reinícios. O PostgreSQL e os serviços vizinhos conservaram seus containers. A coleta do Radar no Amplitude permaneceu desabilitada.
- [Pesquisa em produção](https://www.apogee.community/pesquisas/codex-florianopolis) e [painel de respostas](https://www.apogee.community/admin/pesquisas/4ec8303f-61e3-4230-a5f7-3fe43f427028/respostas). O HTTP externo confirmou redirecionamento para login com retorno à rota original, `X-Robots-Tag: noindex, nofollow` na pesquisa, ausência no sitemap e `401` nas escritas da API sem sessão. A validação autenticada foi local e sintética.
- Rollback de web pela imagem anterior `apogee-site:a918b238818aa8b1a1d8384d679c5dfd7df8140b`, com os mesmos arquivos Compose e reversão da flag de pesquisa. As duas migrações são aditivas.

## 26/11/2026 · Área Eventos e gravação do Codex Community Workshop

- Publicado o SHA `3371dff0c386512fc1c716086e5c6a71c5e0a68a` da branch `feat/fotos-evento-piloto-20261126`, descendente direto de `fa1f16c8af5af903a52ecee0df01a8067a3e557b`. O build na VPS passou em TypeScript e gerou as cinco rotas do recurso.
- Usados SSH no `srv1439756`, lock de deploy, Compose do site e override GeoIP. Apenas o container web foi reconstruído e recriado. O container ficou saudável, com zero reinícios, e a imagem era `sha256:41f89f2f8362d3a17a7e5f08c6b65eddfd5bf7a7294cd4413fde1b6893bacee9`. Os IDs dos containers vizinhos e o hash do arquivo de ambiente foram conferidos.
- O HTTPS retornou 200 para home, página pública do evento e ícone. A área Eventos e a ficha do workshop redirecionaram visitantes ao login com retorno preservado. A rota de gravação redirecionou para a inscrição conforme o fluxo existente, e o YouTube oEmbed respondeu 200.
- O filme e as fotos do evento permanecem sob os controles do álbum. Busca e download sob feature flag responderam 404. A publicação de Eventos ocorreu sem importar arquivos reais, ligar worker ou executar migrações. O rollback do site usa a imagem `apogee-site:fa1f16c8af5af903a52ecee0df01a8067a3e557b` com os mesmos arquivos Compose.

## 26/11/2026 · Galeria real do Workshop e busca por adesão individual

- Revisão publicada `bc4739161595d65b9087e283b69fd42c9cbfe94f`. Web e worker privado ficaram saudáveis e sem reinícios. Imagens `sha256:ef74ea9457d7b6c5cee27062c761dd3730c25fad139f0fef7d007ba33bd68be8` e `sha256:ee89d890f29bbfb19629d710ae9076dcd4fd11307ff606927a2fbca2c9e74684`, respectivamente. Sem migração de PostgreSQL.
- A cópia de entrada veio do Drive diretamente para o staging protegido na VPS. Foram verificados 280 JPEGs e 5.967.030.799 bytes. A importação produziu 280 fotos e miniaturas, com zero erros, zero autorizações e zero vetores no lançamento. A gravação continua vinculada ao fluxo existente.
- A galeria exige login de membro e está disponível para contas Free e Premium sem prazo fixo. A busca é uma opção separada. O voluntário concede o aceite, a equipe delimita os recortes autorizados e a consulta compara apenas as referências dessa conta. Referências e aceite expiram após 30 dias ou na revogação. O fluxo autenticado foi validado em loopback com dados fictícios.
- O worker tem 0,5 vCPU, 768 MiB e rede interna sem porta publicada. O teste sintético de 29 MP importou a imagem sem vetores e mediu 149.159.936 bytes de pico no cgroup. O lote real chegou ao limite de 805.306.368 bytes no cgroup, incluindo cache, e terminou sem falhas. A importação consumiu cerca de 176,9 s de CPU. O volume tinha 25 GiB livres após a carga.
- A integração web–worker confirmou 280 fotos, entrega de miniatura e original JPEG e galeria sem data de expiração. A ficha do workshop redirecionou visitantes ao login. Os endpoints de miniatura, busca e aceite retornaram 403 sem sessão. O site e a página pública do evento responderam 200. O acesso de uma conta real no navegador não foi exercitado.
- Rollback de web para `3371dff0c386512fc1c716086e5c6a71c5e0a68a` com os arquivos Compose do site e GeoIP, retirando o overlay de Eventos. Para suspender processamento, pare o serviço do projeto `apogee-event-photos`. Conserve o volume até executar uma exclusão pelo procedimento aprovado. A API do worker é privada e o arquivo original de ambiente do site é separado do arquivo de Eventos.

### Teste com login do Google em produção

A conta Free da Comunidade entrou pelo botão **Entrar com Google**, abriu as 280 fotos em **Ver álbum completo** e baixou um JPEG válido de 21.864.075 bytes. O fluxo não usou selfie. A conta testada tem perfil administrativo e foi usada no modo Usuário. A validação com uma conta Premium ficou pendente.

## 26/11/2026 · Aceite e validação de selfie do Workshop

- Revisão publicada `318bd4ac1abaa46b1d1f4135de618a5118b7f9df` via SSH e lock de deploy. Site e serviço privado de fotos saudáveis, sem reinícios. Imagens `sha256:6ef654546e5f5fe49b77b03928311e69100a251fc4acd1302d8b7443891231c8` e `sha256:4dee1d62b68c644c65171ae30d5c7c9cc6ebb52db83e11e94406f349a81333fe`, respectivamente. Arquivos de ambiente, volume da galeria e containers vizinhos foram conferidos.
- TypeScript, ESLint, nove testes do worker e dois cenários de navegador local passaram. Os testes com dados fictícios confirmaram abertura dos termos, aceite, validação de selfie sem referências, pesquisa com referência autorizada, salvamento e download pela conta correta. Uma conta com verificação pendente recebeu a orientação e abriu a galeria manual sem selfie.
- Produção confirmou 280 fotos sem prazo de retirada, miniatura JPEG, zero referências autorizadas e bloqueio da validação sem aceite. A ficha do workshop redirecionou visitantes ao login, e as rotas de aceite e selfie retornaram 403 sem sessão. O teste autenticado com selfie foi feito no ambiente local.
- O SQLite recebeu a estrutura de regiões autorizadas e vínculos com fotos salvas. A tabela legada de vetores estava vazia e foi removida. Backup em `/opt/apogee-backups/event-photos-318bd4a.Ilvjveyl`, com `quick_check` e SHA-256 conferidos. O PostgreSQL não recebeu migração.
- Imagens de rollback retidas da revisão `bc4739161595d65b9087e283b69fd42c9cbfe94f`. Se precisar reativá-las, pause a busca nas duas configurações de serviço e preserve o SQLite atualizado para manter a galeria e os vínculos existentes.

## 26/11/2026 · Captura ao vivo no Workshop

- Publicado `c2fa91d02db977e7c7e5637e297c604e50f65b54`, com a captura de `ec1babf` integrada à navegação `6379181b71bf67c6b7c25a72848ce7c5cdaca579`. Imagem web `sha256:2ae1e6ca720308257f2d5489fd138f1bd5ebe4aaacd6b1bac98b27157a51dfe6`. Passaram TypeScript, ESLint, 19 testes de navegação e isolamento, o navegador local com câmera simulada e o build.
- Sob o lock de deploy, somente web e Caddy foram recriados. O Caddy manteve sua imagem, volumes de certificados, configuração persistente e rede. A configuração passou por `caddy adapt` e foi conferida no container recriado. Os arquivos de ambiente e os containers vizinhos foram preservados. O serviço privado de fotos permaneceu saudável. Rollback pelo SHA da navegação e pelo Caddyfile dessa revisão.
- No endereço de produção, o Chrome autenticado como membro temporário abriu **Buscar com meu Rosto** em viewport móvel. O teste usou câmera simulada com prévia de 640 × 480, uma trilha de vídeo e nenhuma de áudio. Confirmou cancelamento, captura JPEG, validação HTTP 200, desligamento da câmera e bloqueio de câmera na página Eventos. A conta, suas sessões e seu aceite sintético foram removidos e conferidos ao fim. Não houve migração nem teste com câmera física.

## 26/11/2026 · Marcações privadas no álbum do Workshop

- Publicada a revisão `7836691f51947c0604d8a9394b76a5b78b580087` no site e no worker de fotos. Imagens `sha256:e377c754d7d7fbd7597da869ebe05775cda9ffcc08ae59d0d93d7d0785727a4c` e `sha256:ec0b10449cfcbfa68fffc853fcd0f9a68bc995e439ecfc2931b89d4054fdd239`. Passaram TypeScript, ESLint, dez testes do worker, navegador local e build.
- A primeira ativação reverteu após o encerramento de um contêiner temporário do Radar durante a comparação de containers. A repetição sob o mesmo lock comparou serviços permanentes. Site e worker ficaram saudáveis no SHA aprovado. Caddy, volume de fotos e arquivos de ambiente foram preservados. O rollback mantém as imagens da revisão `c2fa91d02db977e7c7e5637e297c604e50f65b54`. Sem migração.
- No worker em produção, um álbum sintético isolado confirmou bloqueio sem aceite, marcação, correspondência positiva, descarte sem match, salvamento exclusivo na conta vinculada e remoção da marcação. Uma segunda conta com aceite ficou sem a foto e sem acesso ao resultado. O álbum de teste e suas mídias foram removidos. No navegador de produção, um membro temporário registrou aceite e teve acesso bloqueado ao painel e à miniatura administrativos. A conta, as sessões e o aceite sintéticos foram removidos.
- O Workshop manteve as 280 fotos. Nenhum recorte do álbum real foi cadastrado nem submetido a reconhecimento no teste de produção.

## 26/11/2026 · Revisão dos textos do site e da área de membros

- Publicado `9e538a9a6ec7fea185d1dcae88c90c538f1ec7af` na branch `feat/revisao-textos-apogee-20261126`. O primeiro preflight sob o lock abortou antes de trocar o checkout porque o álbum havia sido atualizado para `7836691f51947c0604d8a9394b76a5b78b580087`. A integração preservou a versão publicada do álbum e reaplicou os cortes aprovados em `5f552d8`. A comparação confirmou 75 arquivos iguais à revisão aprovada e somente duas frases cortadas no componente atualizado do álbum.
- O deploy usou SSH, fetch com refspec explícito, checkout destacado no SHA integrado e o lock `/opt/apogee-site/.deploy.lock`. O Compose do site e os overrides de GeoIP e Eventos passaram por `config -q`. Em seguida rodaram `docker compose build web` e `docker compose up -d --no-deps --no-build --force-recreate --wait web`.
- Web saudável com zero reinícios e imagem `sha256:9a33b082266db0bb626c459efd3a6811771fca9400ea4b036cc5e118a5dcd645`. O checkout ficou limpo. Os hashes dos arquivos de ambiente e do override GeoIP e os IDs dos demais containers foram conferidos antes e depois. O deploy consistiu somente na reconstrução e recriação de web.
- O build da VPS passou em TypeScript e na geração das páginas. A validação local da revisão original teve 903 de 904 testes aprovados. O teste de SEO que falhou ao carregar `./lib/eventos/catalogo` também falhou isoladamente no SHA de partida.
- No navegador interno, 60 telas públicas, de membros e administrativas foram comparadas antes e depois, com amostras para as páginas que variam por registro. A coleta inicial da Galeria ocorreu durante o carregamento. A conferência posterior confirmou o formulário de envio, o campo de arquivos e o consentimento, com a repetição removida. A Home manteve as seções, os links e o carrossel após o carregamento do Radar. Os títulos e controles dos filtros do Radar, os formulários da área logada e os painéis administrativos foram conferidos com a sessão existente. A verificação foi de leitura.
- Dez rotas públicas responderam HTTP 200. `/membros` e `/admin` responderam HTTP 307 para login com o destino preservado. Os redirecionamentos de `/makeitfly` e `/makeitfly/participar` para `/comunidade` foram confirmados.
- Rollback pelo SHA `7836691f51947c0604d8a9394b76a5b78b580087` e pela imagem existente `apogee-site:7836691f51947c0604d8a9394b76a5b78b580087`, usando os mesmos três arquivos Compose e o lock da publicação.

## 26/11/2026 · Busca automática com autorização específica do álbum

- Publicada a integração `7c1b0b88879a503de86943595fe24a056040d955` nos dois serviços. Ela contém o código de `89c00a1eac3ccf73c783793f3b4ea06f4cb5a495` e preserva os textos e testes de `2621cdbd01a8e5855cc51797199fb53907f27d32`. Imagens `sha256:ab644b2f6b7fee9fe556699ddff615f7b6e0c1fce1171ffd796ff2edd7b48630` (site) e `sha256:76d5a5ef216b26349dee4e900aa546b8cf7cfb7a324b794076bd888f0a572dc0` (fotos). Passaram 13 testes do worker, navegador local e build com TypeScript.
- Sob o lock, foram recriados site e worker. Caddy, serviços vizinhos, volume de fotos e arquivos de ambiente foram preservados. O worker criou duas tabelas de escopo facial no SQLite, inicialmente vazias. Não houve migração de PostgreSQL. Rollback pela imagem web de `2621cdbd01a8e5855cc51797199fb53907f27d32` e pela imagem do worker `sha256:ec0b10449cfcbfa68fffc853fcd0f9a68bc995e439ecfc2931b89d4054fdd239`.
- O serviço de produção encontrou o retrato e a foto de grupo esperados em um álbum sintético isolado, verificou exclusão de uma foto acrescentada após o escopo, bloqueio sem aceite e acesso privado aos resultados. O Chrome confirmou aceite e captura sintética no site. Álbum, imagens, conta, sessões e aceite de teste foram removidos.
- A busca automática do Workshop real continua inativa enquanto se aguarda o registro que cobre reconhecimento facial nas fotos. As 280 fotos do evento permaneceram disponíveis. Nenhum rosto de foto real foi comparado no teste.

## 26/11/2026 · Ativação da busca no Workshop

- O responsável pelo evento confirmou no chat o aceite para reconhecimento facial das pessoas fotografadas. A confirmação foi registrada como `workshop-codex:2026-11-26:aceite-confirmado-pelo-responsavel-no-chat` no escopo do álbum.
- Na revisão publicada `7c1b0b88879a503de86943595fe24a056040d955`, o comando `python cli.py authorize-album-search workshop-codex-community-florianopolis --authorization-reference` foi executado com essa referência no worker. A leitura posterior confirmou as 280 fotos no escopo ativo. A revisão e os containers permaneceram os mesmos.
- A consulta assinada ao serviço confirmou a busca disponível para a conta do solicitante com aceite ativo e indisponível sem aceite. A página redirecionou para login e a API de consentimento retornou HTTP 403 sem sessão. A verificação consultou o estado do recurso sem enviar selfie ou executar uma comparação no álbum real.
- Para desativar a busca automática, use `python cli.py disable-album-search workshop-codex-community-florianopolis` no worker. A galeria continua disponível aos membros.

## 26/11/2026 · Detecção de rostos distantes no Workshop

- Publicada a revisão aprovada `4ce0ce6e983d011ec9bda0bb9d54801f00493e84` no site e no worker de fotos. Imagens `sha256:fd3f25df904ffb72cc7c420a7973e6f06ab4dbda4d15791f632c9cf88f0ba19c` (site) e `sha256:eb5046fa2e806fdb3a41d374fdc4bcd831f0f9469a2e0b16265e3f4ef908d263` (fotos). Ambos ficaram saudáveis com zero reinícios.
- As imagens passaram por `docker compose config -q` e `docker compose build` em uma worktree de release. Sob o lock, a troca para o SHA exato usou `docker compose up -d --no-build --no-deps --force-recreate --wait` para cada serviço. Foram preservados os arquivos de ambiente, os serviços vizinhos, o volume e o escopo exato de 280 fotos autorizadas. A reversão usa o SHA anterior `7c1b0b88879a503de86943595fe24a056040d955` e a imagem anterior do worker, preservada com a tag `rollback-7c1b0b8`.
- O worker em produção encontrou o retrato e as duas fotos de grupo esperadas, incluindo um rosto distante, em um álbum fictício isolado. O teste confirmou o salvamento privado, a exigência de aceite, a exclusão de uma foto fora do escopo e a ausência de correspondência para outro rosto. O álbum fictício foi removido após o teste.
- No site em produção, o Chrome confirmou o aceite, o botão de busca, a prévia da câmera e o cancelamento com uma conta temporária, removida com as sessões e o aceite. A consulta ao serviço confirmou a busca disponível para a conta do solicitante. Nenhuma selfie foi submetida ao álbum real.

## 29/11/2026 · Validação em produção dos botões e links da área de membros

- Publicada a revisão aprovada `f3148f10979542acaf6abcdf98fa105ea68ee65e`, filha direta de `334338a48a16fb36d96e2cf06c54ad27d17a1136`. O deploy usou SSH, fetch de `release/ux-membros-p1-20261128` com refspec explícito e a worktree `/opt/apogee-site/releases/ux-membros-p1-f3148f1`. A imagem anterior `apogee-site:334338a48a16fb36d96e2cf06c54ad27d17a1136` ficou disponível para rollback com a worktree anterior e os mesmos arquivos Compose.
- Sob o lock `/opt/apogee-site/.deploy.lock`, foram usados o Compose do site e os overrides de GeoIP e Fotos de Eventos. Foram executados `docker compose config -q`, `docker compose build web` e `docker compose up -d --no-deps --no-build --force-recreate --wait --wait-timeout 150 web`. Uma leitura posterior do container confirmou a revisão exata com estado `healthy`.
- A interface foi validada exclusivamente no navegador interno, com sessão de membro existente, em 320 e 390 px (celular emulado) e 1280 px (desktop), nos temas claro e escuro. Foram conferidos o painel de membros, o Radar, Benefícios, Meu calendário e Suporte. Os botões medidos tiveram área mínima de 44 × 44 px e contraste de texto de pelo menos 10,15:1. A ação principal do painel mediu 10,15:1 no tema claro e 11,56:1 no escuro.
- Os links em linha verificados apareceram sublinhados em repouso, incluindo Ver meu acesso, o aviso sobre dados no calendário e o e-mail de Suporte. O link Ver meu acesso mediu 6,35:1 no claro e 9,50:1 no escuro. A navegação por teclado mostrou foco visível no botão principal e no link, e Enter abriu a assinatura. No Radar, o retorno sublinhado do detalhe abriu novamente Para você com a origem preservada. A validação usou ações de navegação.

## 30/11/2026 · Perfil obrigatório e aviso de teste do Radar

- Revisão publicada `7c9ad93bb6870cba06e78cecd8d9660904e2e2ae`, branch `feat/radar-onboarding-20261130`. Base e imagem de rollback `5a8d078379326ea8df2ecc64ad1f36aab83ebb3f`. Web saudável, zero reinícios, imagem `sha256:81e8a34b251274d62b256d41992f3c23e614e8c8f3851f1e012d3d19b8ffa1ce`.
- Deploy sob `/opt/apogee-site/.deploy.lock`, com refspec explícito, checkout destacado, `docker compose config -q`, `docker compose build web` e `docker compose up -d --no-deps --no-build --force-recreate --wait web`. O serviço web recebeu `APOGEE_RADAR_PROFILE_REQUIRED_FROM=2026-11-30T22:49:31Z`. Sem migração. Preserve o corte em publicações posteriores.
- Passaram 205 testes locais, typegen, TypeScript e o build na VPS. No navegador interno, contas sintéticas confirmaram o botão do pop-up, o salvamento das escolhas e o cadastro obrigatório com retorno ao link do Radar. Em produção, uma conta existente já preenchida abriu as preferências e a aba **Para você**.
- O worker foi executado em banco temporário com uma oportunidade fictícia, uma conta e um único destinatário autorizado. O provedor aceitou um envio quando as duas escolhas deram match. A ausência de oportunidade, o match só de perfil, o match só de interesse e a repetição geraram zero envios. O Gmail mostrou exatamente um resultado na caixa de entrada às 19h50, conferido no navegador interno. O disparo geral permaneceu desativado.

## 30/11/2026 · Ativação dos avisos personalizados do Radar

- Publicado apenas o web do Radar no SHA `45efefad8533ca9e0e7fb9de9a2f4e21934b3a80`, sobre `b82c3ef9b4bb7a127cf51a3718e78eaa02c898de`. O build e os 82 testes de integração passaram. O deploy usou o lock do Radar, a worktree da revisão e os dois arquivos Compose já em uso. Depois de `config -q` e `build web`, o serviço foi recriado com `--no-build --no-deps --force-recreate --wait`.
- O backup do Radar em `/opt/apogee-backups/radar-preference-mail-45efefa.mgLngF` passou no checksum e foi restaurado em container sem rede. A restauração contou 1.596 oportunidades, 995 com data de publicação e 139 fontes. O catálogo consumido pela Apogee retornou 990 de 990 fichas com a data original, das quais 44 haviam sido publicadas nos sete dias anteriores.
- O site foi recriado com sua imagem `7c9ad93bb6870cba06e78cecd8d9660904e2e2ae` sob seu lock, com o envio optativo habilitado, segredo próprio e limite padrão de 10 tentativas por dia. Backup da configuração em `/opt/apogee-backups/apogee-radar-preference-mail.VTTOLc`. A rota interna rejeitou POST sem credencial com HTTP 401. Os dois serviços web ficaram saudáveis com zero reinícios. Os demais contêineres de Apogee e Radar mantiveram seus IDs. Sem migração.
- `systemd-analyze verify` aprovou as unidades `apogee-radar-preference-mail.{service,timer}`. A primeira rodada do serviço retornou 0 contas examinadas, 0 envios aceitos e 0 falhas. A consulta agregada confirmou 0 inscritos e 0 tentativas. O timer ficou habilitado e ativo com verificação a cada 15 minutos. O navegador interno confirmou as opções de aviso por e-mail na área logada, com **Sem avisos por e-mail** selecionado na conta conferida.
- Para pausar, desabilite o timer e use `RADAR_PROFILE_MAIL_ENABLED=false` no site, recriando apenas web com a mesma imagem. As preferências e o histórico ficam no banco.

## 01/12/2026 · Rodada de menu, cards, voucher e Galeria

- A revisão `bff017fe275f83513a8d8184f336488193333120` foi publicada sobre `ac20b6e04c81bb2004b523ec9d9b8dfc546cd4e0`, que ficou disponível para rollback. A imagem nova foi `sha256:4cb4d9038cc35d334f402065a98bb0babf3b19bf67d05e94ae04068a6834b35a`. O serviço web ficou saudável, com zero reinícios, às 10h09 de Brasília. Os demais containers mantiveram seus IDs.
- O deploy usou o alias SSH `apogee-vps`, refspec explícito, checkout destacado, `docker compose config -q`, `docker compose build web` e `docker compose up -d --no-deps --no-build --force-recreate --wait web`.
- O candidato passou em 924 testes locais, lint com três avisos preexistentes, typecheck e build. O Impeccable apontou zero novos achados. Os sete jobs para o mesmo SHA passaram. [Segurança e integração](https://github.com/brigidovinicius/apogee/actions/runs/46650508265) · [Qualidade de design](https://github.com/brigidovinicius/apogee/actions/runs/46650513764)
- O navegador interno confirmou os quatro cenários de desktop e mobile nos temas claro e escuro em prévia com conta, voucher e fotos fictícios. Após a publicação, a Galeria abriu pelo menu do Blog. A checagem de publicação cobriu navegação pública.

## 04/12/2026 · Trilha de Aprendizagem para membros cadastrados

- A revisão aprovada `07cbe62f82f599eef1dba94d425c6ee724abc9dd` incluiu o guia e o cartão na área de membros a partir de `9d8ccd2e5a14dbe75c6740be15bae226d77d0b79`. O contêiner subiu saudável. O teste autenticado encontrou o aviso **Em breve** porque o registro editorial de produção usa um UUID e a consulta inicial só reconhecia o identificador do seed.
- A correção aprovada `ca280d68cb0c51523871d91dead1088b569fe840` aceita o registro editorial original e o seed local. Os registros de progresso usam o identificador da atividade encontrada. O typecheck, o lint e oito testes de regressão passaram. O teste HTTP com PostgreSQL local e contas fictícias passou com cada identificador e confirmou acesso gratuito, conclusão, reabertura e progresso separado por conta.
- A publicação usou `ssh apogee-vps`, os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, refspec explícito e checkout destacado da revisão aprovada. O Compose foi validado com `config -q`, usando `docker-compose.yml` e `event-photos.compose.yml`, que já compunham o serviço web. Uma tentativa inicial com um único arquivo foi interrompida antes de substituir o contêiner anterior.
- `docker compose build web` e `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` reconstruíram e recriaram somente `web`, sem migração. O checkout ficou limpo. O contêiner ficou saudável com zero reinícios e imagem `sha256:de8f553c88684abcbf764a1d634c1663e4d4d1234b6007d5e54a5a0c324eaaaa`. A imagem `apogee-site:07cbe62f82f599eef1dba94d425c6ee724abc9dd` ficou disponível para reversão da correção.
- Em produção, uma sessão autenticada abriu a Trilha pelo cartão de `/membros`, encontrou a atividade sem o aviso e abriu **Do primeiro prompt ao primeiro deploy**. O navegador confirmou as instruções e a cópia do prompt Stripe, Drizzle, os três percursos, o destino da Hostinger, a persistência do checklist após recarregar, o retorno à próxima pendência, a busca e a largura de 390 px sem rolagem horizontal. **Conversas da comunidade** apareceu em `/membros/forum` e saiu da home. O formulário gerou o Markdown com os quatro campos, e o navegador interno bloqueou a confirmação do download pelo endereço `data:`. Conclusão e reabertura foram testadas em contas fictícias locais.
- `/` e `/membros/entrar` retornaram HTTP 200. `/membros`, `/membros/trilha` e `/membros/trilha/primeiro-deploy` retornaram HTTP 307 para login sem sessão, preservando o destino.

## 05/12/2026 · Documento do SpaceSheep incorporado à Trilha

- Publicado `32e32ceee27bf78d314604ef7b891b7bd30c4773` a partir de `feat/trilha-membros-20261204`. A revisão inclui a incorporação do HTML exportado do SpaceSheep (`05c313fb2ff32762b5cb8c21cc3845af1d0cbbae`). O resumo e o checklist usam estado da página e são descartados ao recarregar ou sair. Ao abrir o guia, a chave de progresso da versão anterior é removida do armazenamento local. A conclusão usa o registro de atividade da conta da Apogee.
- Em `ssh apogee-vps`, sob os dois locks do site, o checkout limpo passou de `ca280d68cb0c51523871d91dead1088b569fe840` para o SHA aprovado. Foram usados os dois arquivos Compose em produção, `docker compose config -q` e `docker compose build web`. Uma execução isolada da imagem, sem rede e com sistema de arquivos somente para leitura, confirmou o HTML, as fontes, o logo e as rotas. `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` recriou apenas web. Imagem `sha256:a2255e5903a178f67b4f00d0eff456acc14932de91d69a354a31be5d9ef3dd07`, serviço saudável com zero reinícios. A imagem `apogee-site:ca280d68cb0c51523871d91dead1088b569fe840` ficou como rollback. Sem migração.
- Typegen, typecheck, lint dos arquivos modificados e 924 testes passaram. A prévia local confirmou conclusão e reabertura com conta gratuita fictícia. A revisão de design identificou dois avisos pelo uso da fonte Inter prevista no sistema visual e zero erros de tokens. O `npm ci` do build sinalizou 16 avisos de auditoria de dependências, referentes a um manifesto e lockfile iguais aos da revisão anterior.
- Em produção, uma sessão Apogee abriu o guia pelo cartão e pela atividade. Foram verificados Stripe, Drizzle, cópia do prompt, busca, download e conteúdo dos quatro campos em Markdown, os três percursos, retomada, largura de 390 px sem rolagem horizontal e limpeza dos campos e checklist ao recarregar. O Fórum abriu com as conversas fora da home. A validação de produção preservou o status de conclusão da conta usada.
- `/` e `/membros/entrar` retornaram HTTP 200. Sem sessão, a home de membros, a Trilha e o guia retornaram HTTP 307 preservando o destino. A rota do guia respondeu com `Cache-Control: private, no-store`.

## 05/12/2026 · Sincronização editorial do guia com o SpaceSheep

- Publicada a revisão aprovada `48feea396a9b3eb381a6f94494fbf1524fdeb8d1` da branch `feat/trilha-membros-20261204`. A revisão anterior `32e32ceee27bf78d314604ef7b891b7bd30c4773` é o ponto de reversão. A imagem ativa é `sha256:ebcb1e7aa736043d163e8e9b99e3994acd194d10f54cf0fd08ef82b95304adb7`. Checkout limpo e serviço web saudável, com zero reinícios.
- O deploy usou `ssh apogee-vps`, os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, refspec explícito e checkout destacado. Com `docker-compose.yml` e `event-photos.compose.yml`, executamos `docker compose config -q` e `docker compose build web`. O teste isolado da imagem verificou o HTML, as rotas e a ausência da chave na imagem. `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` recriou apenas o web. O deploy preservou o ambiente principal e dispensou migração.
- A chave de leitura está em `/opt/apogee-site/secrets/trilha-spacesheep.env`, com acesso `0600` e proprietário `root`. A abertura do guia autenticado aciona uma consulta quando o intervalo de cinco minutos permite. A Apogee importa 13 blocos editoriais de uma versão do documento, incluindo dois prompts, e mantém a última cópia válida no volume do cache do web. O cache editorial fica em `/app/.next/cache/apogee/first-deploy-editorial.json`, com modo `0600`. Para a próxima edição, preserve os blocos existentes no documento e salve uma nova versão no SpaceSheep.
- Passaram o typegen, o typecheck, o lint dos arquivos alterados e 926 testes. Os testes de sincronização simularam nova versão, concorrência, indisponibilidade e rejeição de conteúdo fora do formato. Em produção, o navegador, o cache privado e a API autenticada indicaram a mesma versão editorial `d6b5c5b8f80697345d1470688ca64c5b5bb0fc29f501393b18bc2decf29b7b14`. A validação de produção leu a versão existente no SpaceSheep.
- Em produção, uma sessão Apogee abriu o guia pelo cartão de `/membros` e pela atividade da Trilha, sem segundo login. Foram conferidos o passo a passo do Stripe, a cópia do prompt, o download em Markdown e a leitura a 390 px sem rolagem horizontal. O formulário e o checklist voltaram ao estado inicial ao recarregar. A conclusão continuou vinculada à conta Apogee e o teste preservou o status da atividade. **Conversas da comunidade** seguiu fora da home.
- `/` e `/membros/entrar` retornaram HTTP 200. Sem sessão, `/membros`, a Trilha e o guia retornaram HTTP 307 para o login, preservando o destino. A rota do guia respondeu com `Cache-Control: private, no-store`.

## 10/12/2026 · Avanço dos benefícios da home por gesto

- Publicamos `254e8fd9fb4c61215149141bd0a75a1daf7db24c` da branch `release/home-carrossel-beneficios-20261210` sobre `68c1e99bfd463382e0cea0ea4d10c7cb6fd28ae7`. A comparação de `make-it-fly-current/components/home` com a prévia aprovada `ba254711c185ea7034b3accf7b320ece5f65cf91` não mostrou diferenças. O diff da publicação ficou restrito aos quatro arquivos do carrossel.
- Passaram `git diff --check` e `python3 -B scripts/check-design.py`, com cinco achados conhecidos e zero novos. O build de produção concluiu a compilação, a checagem do TypeScript e a geração de 57 páginas. O npm reportou 13 vulnerabilidades moderadas e três altas nas dependências existentes. O manifesto e o lockfile são os mesmos da versão anterior.
- Em `ssh apogee-vps`, a tarefa `apogee-home-carrossel-254e8fd` adquiriu os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`. Conferimos a configuração do web ativo com `docker compose config --hash web`, os checkouts limpos, o SHA e seu pai. Usamos `git fetch` com refspec explícito e `git worktree add --detach` em `/opt/apogee-site/releases/home-carrossel-254e8fd`. A imagem e a configuração de `editorial-68c1e99` ficaram disponíveis para reversão.
- Com `docker-compose.yml` e `event-photos.compose.yml`, executamos `docker compose config -q` e `docker compose build web`. Um contêiner isolado confirmou o servidor, o código do carrossel e a imagem da Caixa de Ferramentas. O comando `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` substituiu somente o web. A imagem `sha256:38105ad65f9d3911b1cde6094ea4a49adc4f15b6514771f254aed1d3877e7c63` ficou saudável com zero reinícios. As quatro redes e os IDs dos demais contêineres do site foram preservados.
- As rotas `/`, `/comunidade`, `/membros/entrar`, `/evento-openai`, `/oportunidades` e `/beneficios` retornaram HTTP 200. No Chromium a 390 × 844, a roda e o toque simulado mantiveram a página em 870 px durante os quatro avanços. A posição horizontal passou de 0 para 283, 565, 847 e 1.050 px. O quinto gesto liberou a página. Também conferimos a rolagem a 768 px com movimento reduzido e os cinco cards visíveis a 1.440 px. Os testes usaram emulação de navegador.

## 11/12/2026 · Educação e cartão Radar na área de membros

- Publicada a revisão `c88bc6a3eb0451c9abb95bf582623bb1a17df47d` da branch `feat/educacao-duas-trilhas`. O checkout anterior `/opt/apogee-site/releases/sugestoes-7feaf4a` e a imagem `apogee-site:7feaf4a409cfca3c7bf72b50f722eb4e3ecf8a5b` ficaram disponíveis para reversão.
- Sob os locks do site e do Web, verificamos a saúde, os checkouts limpos e o hash do Compose ativo. O VPS executou fetch da branch, criou o checkout destacado em `/opt/apogee-site/releases/membros-educacao-c88bc6a` e usou os mesmos arquivos Compose e de ambiente. Passaram `docker compose config -q`, `docker compose build web`, TypeScript e a geração de 57 páginas. A troca com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait web` terminou com o Web saudável e zero reinícios. A publicação dispensou migração.
- No navegador autenticado, conferimos a nova descrição do Radar em `/membros`, abrimos “Ver trilhas” e verificamos os três capítulos, os dois links do primeiro capítulo e os três módulos numerados do segundo. O novo ícone da Implementação ficou em revisão no Figma.

## 11/12/2026 · Ícones das trilhas de membros

- Publicada a revisão `30e5ae99fa9688309013146ed9a8ba651bdee4c3` da branch `feat/educacao-duas-trilhas`. O checkout `/opt/apogee-site/releases/membros-educacao-c88bc6a` e a imagem `apogee-site:c88bc6a3eb0451c9abb95bf582623bb1a17df47d` preservam a versão anterior.
- Sob os dois locks, verificamos a saúde do Web, os checkouts limpos e o hash da configuração ativa. Após o fetch e a criação de `/opt/apogee-site/releases/membros-icones-30e5ae9`, executamos `docker compose config -q`, `docker compose build web` e `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait web` com os arquivos Compose e de ambiente vigentes. TypeScript e a geração das 57 páginas passaram. O Web ficou saudável com zero reinícios.
- Passaram 11 testes locais e a checagem de design. Na rota autenticada `/membros/trilha`, verificamos o livro em Aprendizagem e a chave com engrenagem em Implementação a 1280 e 390 px de largura, sem rolagem horizontal. Os ícones ocuparam 68 × 56 e 48 × 40 px, respectivamente para desktop e celular.

## 13/12/2026 • Perfis e atividade no Admin

- A branch `feat/admin-perfis-atividade-20261213` publicou o commit `0dce9d386326abe3597eebd99d6a3669473f393d` sobre `a76a075b6b41a989dfa332062a5818d208a1961c`. Em `ssh apogee-vps`, sob os dois locks do site, conferimos os checkouts limpos, a revisão ativa, as imagens e os hashes de configuração. Após `git fetch` com refspec explícito, usamos `git worktree add --detach` em `/opt/apogee-site/releases/admin-perfis-0dce9d3`.
- A validação local passou em `git diff --check`, `python3 -B scripts/check-design.py` (cinco achados conhecidos, zero novos), tipagem, lint e 942 testes. A visão geral e as quatro abas da ficha foram verificadas com dados fictícios em seis larguras entre 320 e 1360 px.
- Validamos os dois projetos com `docker compose config -q`. O comando `docker build --network=none --pull=false -f event-photos/Dockerfile.admin` usou `ALBUM_BASE=apogee-event-photos:rollback-e845813aea8e` e substituiu somente o código do serviço. Os 16 testes de `python -B -m unittest test_album -q` passaram em um contêiner sem rede nem volume de produção. O site usou `docker compose build web` com os arquivos de Compose do site e de Fotos de Eventos.
- A imagem gerou 58 páginas e retornou HTTP 307 para o login nas quatro rotas novas sem sessão, antes da troca. O SSH de compilação demorou a devolver o status ao cliente. A conferência independente do log, das imagens e do teste isolado confirmou a conclusão. A primeira execução da etapa de ativação foi encerrada pelo consumo da entrada do SSH pelo cliente Docker, antes de alterar o banco ou os serviços. Verificamos a revisão e a ausência das tabelas. A repetição isolou a entrada das consultas com `</dev/null`.
- Com autorização específica para o banco, aplicamos somente `make-it-fly-current/drizzle/0032_member_activity.sql` como `apogee_app` via `psql -X -v ON_ERROR_STOP=1 --single-transaction -f -`, com limite de espera por lock de quatro segundos. A mesma transação conferiu as três novas tabelas vazias e as consultas agregadas do painel. As tabelas `member_favorite`, `member_participation` e `member_profile_access` pertencem ao papel da aplicação.
- Após apontar a tag do projeto do álbum à imagem testada, executamos `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150` para `photos` e depois para `web`. Ambos ficaram saudáveis, com zero reinícios. Imagens de fotos `sha256:35096b4c849531b2eae06a3cf64722bd08030d28c49135203ffccbcf3293f475` e web `sha256:7ee160f06eecdc738acdd8cc2180c1d2d1dbe6a7398d8e2293958adea77b4ea8`. As redes, montagens, arquivos de ambiente e o contêiner do PostgreSQL foram preservados.
- Após o deploy, a home e o login responderam HTTP 200. As rotas protegidas retornaram 307 sem sessão. No navegador interno com sessão administrativa, verificamos o painel, a pesquisa de contas, a ficha e a restrição das quatro abas. Confirmamos registros de auditoria para as quatro seções e a presença dos novos controles de perfil e atividade. A validação não alterou preferências, favoritos nem presenças reais. Os testes de leitura autorizada, confirmação e revogação usaram dados sintéticos.
- A visão geral usa contagens agregadas. A consulta privada exige um administrador verificado com permissão de gestão, autorização por categoria do membro e registro de acesso. As imagens dependem de autorização adicional. A confirmação de presença exige conferência manual pela organização. Não houve preenchimento retroativo.
- Para reverter o código, use os mesmos locks e os mesmos argumentos de Compose com o checkout `/opt/apogee-site/releases/membros-trilhas-a76a075` e a imagem anterior do site. Restaure a tag `apogee-event-photos-photos:latest` a partir de `apogee-event-photos:rollback-e845813aea8e` e recrie apenas `photos` pelo Compose original em `/opt/apogee-site/repo/event-photos`. Preserve as três tabelas, os registros e os volumes.

## 13/12/2026 • Revisão de segurança da Caixa

A branch `release/seguranca-caixa-20261213` publicou `2ff393ab5ffd8c659dc640756a62e7f83848f28a` sobre `10e5c508a5de65e72b365c01a347cfc1318afcb7`. A imagem ativa ficou em `sha256:a26a17aa0344b734fbf9d30112a2228a13e2fd836a8de9c24395a7e6d025df1d`. O catálogo continua privado. O [procedimento de curadoria](toolbox-curation-runbook-20261115.md) descreve os pareceres, as verificações no GitHub e na OSV e a suspensão reversível.

- A verificação local passou em `git diff --check`, TypeScript, ESLint e 948 testes gerais. A primeira rodada detectou uma simulação de SQL sem o método de envio de listas. Ajustamos o teste e repetimos toda a suíte. Na rodada da Caixa com PostgreSQL descartável passaram 24 testes. Um teste opcional de aplicativos ficou sem manifesto. Os testes de segurança também fazem parte da suíte geral. A simulação privada separada confirmou as contagens, a retenção individual e a recusa dos dois lotes sem parecer.
- Na VPS, usamos os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`. Conferimos o SHA, o pai, a saúde, a imagem anterior, o hash da configuração ativa e os checkouts limpos. Aplicamos `git fetch` com refspec explícito e `git worktree add --detach` em `/opt/apogee-site/releases/seguranca-caixa-2ff393a`. Mantivemos o ambiente do site no checkout base, os arquivos de ativação do álbum e do guia e os dois arquivos Compose, `docker-compose.yml` e `event-photos.compose.yml`.
- `docker compose config -q` e `docker compose build web` passaram com 58 páginas. A imagem isolada com rede desativada e sistema de arquivos somente leitura recusou uma ficha sintética sem revisão via `--check-security`. A página inicial e o login responderam 200. A Caixa com e sem filtro, o painel de ferramentas e a trilha redirecionaram ao login.
- Revalidamos os pré-requisitos sob os locks e ativamos exclusivamente o Web com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O serviço permaneceu saudável, sem reinício, com os demais contêineres preservados. Não houve alteração de banco ou configuração de infraestrutura.
- A primeira passagem externa encontrou uma falha transitória de transporte HTTP/2. A repetição em HTTP/2 passou nas seis URLs, incluindo o destino de retorno. No navegador autenticado, confirmamos a remoção de exatamente um link, o funcionamento da busca e a preservação do registro administrativo. A aplicação não importou fichas novas.
- Para reverter o Web, sob os mesmos locks e mantendo os mesmos arquivos de ambiente e Compose, confira o hash, o checkout `/opt/apogee-site/releases/acesso-trilhas-10e5c50` e a imagem `apogee-site:10e5c508a5de65e72b365c01a347cfc1318afcb7`. Defina `APOGEE_RELEASE_SHA` para esse SHA e repita a ativação somente do Web. Revalide saúde e rotas. A reversão também remove a trava e torna a indicação retida novamente visível caso continue publicada no banco. Avalie esse risco antes do retorno.

## 13/12/2026 • Trilhas independentes e módulos em preparação

A branch `fix/trilhas-interface-20261213` preserva o Web `ea3927038e49a11bd261dea0695e71dd8c4a1dc8`, da atualização da Caixa. A versão `7f475035833e2a7e1f612a165a03feb48288276f` separou Aprendizagem de Implementação e permitiu abrir os quatro módulos ainda sem material. A nova tela informa a pendência e não salva progresso. O guia continua exclusivo para assinantes anuais e administradores. Não houve publicação de aulas, mudança de banco, DNS, proxy ou segredos.

- Em `ssh apogee-vps`, com os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, conferimos SHA, imagem, saúde, checkouts limpos e hash da configuração. Após `git fetch` com refspec explícito e `git worktree add --detach` em `/opt/apogee-site/releases/trilhas-membros-7f47503`, usamos os arquivos de ambiente existentes e ambos os arquivos Compose do site e de Fotos de Eventos.
- Após `docker compose config -q`, `docker compose build web` gerou 60 páginas. `docker run --network none --read-only` com dados sintéticos confirmou os redirecionamentos de acesso. A ativação usou `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. A imagem `sha256:5229f2347a44529b7c53ae786670983bbe2c2fe10478874d1d50b99ae09c3820` ficou saudável com zero reinícios. Os demais contêineres do site preservaram os IDs.
- O Python local falhou ao validar o emissor TLS. O curl nativo, com verificação TLS ativa, confirmou 200 na home, na Comunidade e no login e 307 com retorno correto nas nove URLs protegidas. A navegação autenticada passou pelos cartões e pelos quatro módulos em 390 px e 1280 px. Ao carregar um favorito já com fragmento, o roteador podia duplicar a âncora na volta. O ajuste usa links nativos de retorno.
- Para reverter a separação das trilhas, valide `/opt/apogee-site/releases/leitura-caixa-ea39270` e a imagem `apogee-site:ea3927038e49a11bd261dea0695e71dd8c4a1dc8`. Sob os mesmos locks, repita a ativação só do Web com a revisão anterior e os mesmos arquivos de ambiente, verificando o hash, a saúde e as rotas.

### Correção do retorno aos capítulos em 13/12/2026

- A mesma branch publicou `41442cab0e2cfbb14b7ac4b6e3db7c6a0ac13011` sobre `7f475035833e2a7e1f612a165a03feb48288276f`. Após o ajuste dos links de retorno, passaram os 969 testes sem exclusões, TypeScript, ESLint, `git diff --check` e `python3 -B scripts/check-design.py`, com cinco achados conhecidos e nenhum novo.
- Repetimos o procedimento acima em `/opt/apogee-site/releases/trilhas-membros-41442ca` sob os dois locks. Passaram `docker compose config -q`, `docker compose build web` com 60 páginas e 11 verificações da imagem isolada. Na ativação exclusiva do Web, a imagem `sha256:82b7d558f938481c0f95142c76a5d61ba8a8f61d8a80f1d3dfcdb8061990f4dc` ficou saudável e sem reinícios. Os IDs dos demais serviços do site permaneceram iguais.
- Após a troca, repetimos os 12 testes públicos com o curl do Mac. A navegação autenticada começou por um favorito com `#capitulo-2`. Abertura e retorno dos quatro módulos passaram em 1280 e 390 px, sempre com uma única âncora de destino. Conferimos também a volta do guia à atividade e a separação entre as trilhas. A revisão autenticada pública usou uma conta com papel administrativo em modo usuário. Contas anuais e gratuitas fictícias foram verificadas localmente. Nenhum progresso real foi alterado.
- Para reverter somente a correção de âncoras, valide `/opt/apogee-site/releases/trilhas-membros-7f47503` e a imagem `apogee-site:7f475035833e2a7e1f612a165a03feb48288276f` e siga a mesma ativação sob os locks. Essa reversão pode reintroduzir o fragmento duplicado.

### Atalho para a Trilha de Implementação em 14/12/2026

- A branch `fix/menu-implementacao-20261214` publicou o Web `d88f8465a19448cda83c5dcf2de7fd44aa55765c` sobre `51914f38e45b77d0985fd16cb95c649d57415672`. O novo atalho aparece em Recursos, logo após Educação. O menu destaca a trilha na página de implementação, nos módulos e no guia do primeiro deploy. As regras de acesso permaneceram iguais.
- Na fila local, `npm test` passou com 963 testes e `npm run test:member-deliverables` com 13 em PostgreSQL descartável. Nenhum teste foi pulado. Passaram `npm run typecheck`, `git diff --check` e `npm run lint`, com quatro avisos fora dos arquivos alterados. A verificação `python3 -B scripts/check-design.py` indicou cinco achados conhecidos, nenhum novo e nenhum erro de tokens. A navegação local com dados fictícios passou nos temas claro e escuro em 320, 390, 768 e 1280 px.
- Após `git push origin HEAD:refs/heads/fix/menu-implementacao-20261214`, usamos `ssh apogee-vps` e os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`. Conferimos o serviço ativo, a imagem de reversão, os checkouts limpos, a configuração e o pacote da aula. Usamos `git fetch` com refspec explícito e `git worktree add --detach` em `/opt/apogee-site/releases/menu-implementacao-d88f846`. Mantivemos os arquivos de ambiente do site, do guia e do álbum, com `docker-compose.yml` e `event-photos.compose.yml`. Validamos o SHA, o pai e os cinco arquivos alterados. O hash de configuração do checkout novo com o SHA anterior coincidiu com o do serviço ativo.
- Passaram `docker compose config -q` e `docker compose build web` com 61 páginas. Em `docker run --network none --read-only`, a imagem `sha256:550668999d1b0b1b4818cd6a066e2bece337920a2b1d57d6d9391967b3b64343` passou em 16 verificações HTTP sem acessar volumes privados. A ativação usou `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O Web ficou saudável com zero reinícios. Os demais contêineres preservaram os IDs. Os volumes e o SHA-256 da aula de nota fiscal permaneceram iguais. Não houve migração nem alteração de infraestrutura.
- Antes e depois da ativação, o curl confirmou 200 em quatro rotas públicas e 307 com retorno correto em doze rotas protegidas. Na sessão administrativa em modo usuário, validamos o acesso a partir de Conexões de IA em 1280 px e de Educação em 390 px. Verificamos a seleção no guia e em um módulo do capítulo 2, o retorno pelo atalho, o fechamento do menu e o retorno do foco com Escape. Não alteramos o progresso. Os demais perfis foram testados localmente.
- Para reverter apenas o atalho, confirme que a revisão do menu segue ativa e confira o checkout limpo `/opt/apogee-site/releases/trilhas-nf-51914f3` e a imagem `apogee-site:51914f38e45b77d0985fd16cb95c649d57415672` (`sha256:554929f11b61e15f58a33b0a672857b6de2044d3fa23b8ed089b12fc8a46680a`). Sob os mesmos locks e com os mesmos arquivos de ambiente, selecione o Compose anterior e o respectivo `APOGEE_RELEASE_SHA`. Confira o hash, repita a ativação exclusiva do Web e revalide a saúde, a aula e as rotas.

## 15/12/2026 · Sua equipe de funcionários IA

A [página do curso](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia) foi publicada com inscrições fechadas. O valor anunciado é R$ 137,00 em pagamento único. O botão “Quero ser avisado” leva à oferta, onde o visitante pode abrir um e-mail para contato@apogee.community. O site não salva o endereço do visitante nesse fluxo.

- A [PR #239](https://github.com/brigidovinicius/apogee/pull/239) estava em `ad16e333cf5de2d1f56c2bb9d2dac3a84e38e8ca`. A [execução do CI](https://github.com/brigidovinicius/apogee/actions/runs/49548632338) aprovou os seis jobs dessa revisão. A árvore de produção tinha 264 commits ausentes da base do PR. A revisão integrada `440f4f22690d462fa77fc0603bd6f6d85a4c4ff1` da branch local `release/curso-grok-20261215` tem como pai a revisão ativa `fe4e2ec52d7edc6d9667afa09b9a7bc8790d376b`. O commit integrado foi transferido por Git diretamente à VPS, sem merge ou push no GitHub.
- As rotas do produto e do curso, o conteúdo, os componentes do produto, os módulos de pagamento do curso e o webhook foram conferidos contra a revisão aprovada com `git diff --exit-code`. O cadastro, o login e a área de membros mantêm a implementação de produção. O formulário da integração de teste passou a preencher a confirmação de e-mail. O arquivo SQL do PR passou de `0023` para `0033_course_purchase.sql` com conteúdo idêntico. O número 0023 já pertence a benefícios e 0032 é um SQL avulso de atividade de membros. A nova migração está fora do journal e não foi aplicada. Antes de vender, validar a sequência de migrações, as aulas e a entrega em ambiente isolado.
- Na fila do Mac passaram `npm run typegen`, `npm run typecheck`, `npm test` (973 testes), `npm run test:billing` (27 testes com PostgreSQL local, Stripe simulada e envio de e-mail interceptado) e ESLint dos arquivos de aplicação e testes do curso. Passaram `git diff --check` e `python3 -B scripts/check-design.py` sem novos achados.
- O pacote citado no pedido não estava disponível. O script local equivalente usou este runbook e a configuração da versão ativa. Foram executados `bash Apogee-publicar-curso.sh` e `bash Apogee-publicar-curso.sh --publicar` com SSH, locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, referência Git dedicada e `git worktree add --detach` em `/opt/apogee-site/releases/curso-grok-440f4f2269`. A pasta principal `/opt/apogee-site/repo` e o diretório da versão anterior foram preservados. O Compose usou os arquivos do site e do álbum e os mesmos arquivos de ambiente de produção.
- Rodamos `docker compose config -q`, `docker compose build web` e o teste isolado por `docker run --network none`. O npm reportou 13 alertas moderados e três altos no conjunto completo. O comando `npm audit --omit=dev --package-lock-only --ignore-scripts` encontrou zero nas dependências de produção. O lockfile do site é idêntico ao anterior.
- O primeiro teste isolado usou uma origem HTTP recusada pelo login, mesmo com status 200. A repetição com a origem HTTPS, credenciais sintéticas e sem rede validou o HTML dos formulários e as oito rotas. Na VPS, `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` recriou apenas o web. A imagem `sha256:2c7e4c6da1b59ac0f9f9fe03ebd6c1a4cd36df26ee798d4f5958ca3449951160` ficou saudável, sem reinícios. Os hashes dos arquivos de ambiente, as quatro redes e os IDs e imagens dos outros 25 contêineres permaneceram iguais. Não houve migração, ativação de checkout, alteração na Stripe ou deploy do Radar.
- O curl sem cookies no Mac retornou 200 para a página do curso, a home, Out of Office, Comunidade, oportunidades, login, cadastro e consulta de sessão. A área de membros e o curso protegido responderam 307 para a entrada, mantendo o destino. No Chrome sem sessão, em 1440, 390 e 320 px, conferimos título, Grok Bot, referências à SpaceX, três conversas, prévia, teclado, conteúdo, dúvidas, preço, inscrições fechadas e o destino de e-mail. Sem rolagem horizontal, exceções de página ou erros HTTP do site nesses testes. O login validou campos obrigatórios e abriu o Google. Com sessão existente no navegador integrado, a rota de login redirecionou para Minha comunidade e a página também abriu. Não foram inseridas credenciais reais, enviadas mensagens nem realizadas compras.
- Para reversão, conferir o SHA ativo e a imagem anterior `sha256:d7c9739464ed1de55251eb9a2f0897ef8a37e2fa8b31cbefb94044ff5f44c308` de `/opt/apogee-site/releases/out-of-office-fe4e2ec`. Sob os mesmos dois locks, usar o Compose anterior com `APOGEE_RELEASE_SHA=fe4e2ec52d7edc6d9667afa09b9a7bc8790d376b` e o mesmo comando de ativação sem build acima. Revalidar saúde, revisão e rotas. O registro documental é posterior à publicação.

## 15/12/2026 · Atualização da oferta do curso da Rosa

A [página do curso](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia) passou a exibir três módulos, 19 aulas, exemplos de patrocínios, conteúdo e e-mail e a resposta sobre a assinatura do Grok. O curso continua com preço único de R$ 137,00 e inscrições fechadas.

- Publicamos `611cfae72e908606de05ed26a7a0d806e56b63dd` sobre `440f4f22690d462fa77fc0603bd6f6d85a4c4ff1`. O diff ficou limitado aos componentes e conteúdo do produto, ao teste e à documentação. Passaram 17 testes de produto e isolamento, ESLint, TypeScript e a verificação de design. O Git transferiu a revisão para uma referência própria da VPS, sem alterar o GitHub.
- A versão local de `Apogee-publicar-curso.sh` atualizada para este par de revisões passou em `bash Apogee-publicar-curso.sh` e `bash Apogee-publicar-curso.sh --publicar`. Sob os dois locks do site, o script conferiu checkouts, saúde, imagem anterior e checkout de pagamento inativo. Usou `/opt/apogee-site/releases/curso-grok-611cfae72e`, os mesmos arquivos Compose e de ambiente, `docker compose config -q`, `docker compose build web` e `docker run --rm --network none` com dados sintéticos. Passaram as oito rotas isoladas, incluindo o HTML dos formulários. Houve um aviso do provedor de autenticação no teste sem rede, ausente na verificação da versão ativa.
- A ativação com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` deixou a imagem `sha256:34eec5c27a1e22c240590add93041dce392afb743d918d7fc67f1305764beec6` saudável, sem reinícios. Os hashes dos arquivos de ambiente, redes do web e IDs e imagens dos outros 25 contêineres foram preservados. Nenhuma migração, mudança na Stripe, ativação de checkout ou publicação do Radar.
- No Mac, dez requisições sem cookies com curl retornaram oito respostas 200 e dois redirecionamentos 307 esperados para o login. Em sessões limpas do Chrome a 1440, 390 e 320 px, a página retornou 200. Conferimos título, Grok Bot, SpaceX, as três conversas, prévia, programa, oferta, FAQ, link dos planos, foco, toque e destino do botão de aviso. Sem erros de página, respostas de erro do site ou rolagem horizontal. O login validou os campos e abriu o Google. No navegador interno a sessão existente abriu Minha comunidade a partir da rota de entrada. Não inserimos credenciais, efetuamos compras ou enviamos e-mails.
- Para reversão, confirmar que o web ainda está em `611cfae`, validar `/opt/apogee-site/releases/curso-grok-440f4f2269` e a imagem `sha256:2c7e4c6da1b59ac0f9f9fe03ebd6c1a4cd36df26ee798d4f5958ca3449951160`. Sob os mesmos locks, reativar somente o web com o Compose anterior e `APOGEE_RELEASE_SHA=440f4f22690d462fa77fc0603bd6f6d85a4c4ff1`. Repetir as verificações de saúde, rotas e login.

## 15/12/2026 · Proteção e entrega de produtos avulsos

Publicamos o código de `36c04578182947f7e18ad81c80a384f4b80f12a6` sobre `611cfae72e908606de05ed26a7a0d806e56b63dd`. O web começou a executar a nova imagem às 14h11 de Brasília. A [oferta do curso](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia) manteve R$ 137,00 e inscrições fechadas. O identificador do Payment Link do curso permanece ausente. Nenhuma migração, operação na Stripe ou alteração de conta foi feita durante o deploy.

A revisão reforça a conferência de captura e a revogação após reembolso. Separa o acesso do comprador do preenchimento do perfil do Radar, mantém os dois atalhos de trilhas e protege a entrada da aula de Nota Fiscal e os arquivos privados. A imagem exclui os materiais fictícios.

| Etapa | Resultado |
| --- | --- |
| Código | A branch local `release/curso-grok-20261215` avançou com `git merge --ff-only` até a árvore testada `7c479c10bd011e87ddfdc1db5c63186dd2e04921`. Passaram `git diff --check`, a comparação dos 29 arquivos e os 55 testes focados em série no worktree de teste do mesmo SHA. |
| VPS | O script local `Apogee-publicar-avulsos.sh` rodou com `--verificar` e depois `--publicar` pela fila. O Git transferiu o commit para `refs/apogee-releases/curso-grok-36c04578182947f7e18ad81c80a384f4b80f12a6` diretamente na VPS, sem envio ao GitHub. |
| Preparação | Sob os locks `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, conferimos checkouts limpos, saúde, imagem anterior e configuração. Usamos `git worktree add --detach` em `/opt/apogee-site/releases/curso-grok-36c0457818`, os mesmos arquivos de ambiente e os arquivos `docker-compose.yml` e `event-photos.compose.yml`. O hash do Compose com o SHA anterior coincidiu com o do web ativo. |
| Imagem | Passaram `docker compose config -q`, `docker compose build web`, TypeScript e geração de 61 páginas estáticas. As 16 verificações em `docker run --rm --network none --read-only` passaram sem volumes privados. Houve um aviso do provedor de autenticação nesse teste isolado. Os formulários renderizaram e o aviso não apareceu nos registros do web ativo durante a verificação. |
| Ativação | `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` ativou a imagem `sha256:628480d9d7cadecdb24670a604ba0bf2b45c1256084bfd2861af505aa2e8f36d`. Serviço saudável e zero reinícios. Ficaram iguais os arquivos de ambiente, as montagens, as redes, o hash da aula de Nota Fiscal e os IDs e imagens dos outros 25 contêineres. |
| Domínio | Do Mac, 30 verificações antes e 40 após a troca, sem cookies. A oferta, a home, Out of Office, Comunidade, login, cadastro e consulta de sessão responderam 200. As páginas privadas responderam 307 para o login com retorno preservado, inclusive em navegação RSC. A barra final de Nota Fiscal recebeu 308 para a URL canônica. Vídeo, legendas e materiais da trilha exigiram login. As três URLs de arquivos do curso responderam 401, sem corpo e com `no-store` em GET, HEAD e Range. Um produto desconhecido retornou 404. |

As validações de compra, e-mail e permissões de alunos estão no [relatório isolado](curso-avulso-sandbox-20261215.md). Em produção verificamos acesso anônimo e disponibilidade. A abertura de vendas depende das aulas finais com armazenamento privado, da reconciliação e autorização da migração, da configuração autorizada do catálogo e do webhook e de nova validação dos materiais definitivos.

Para reverter, confirmar que o web ainda executa `36c0457` e conferir o checkout limpo `/opt/apogee-site/releases/curso-grok-611cfae72e` e a imagem `sha256:34eec5c27a1e22c240590add93041dce392afb743d918d7fc67f1305764beec6`. Sob os mesmos locks, selecionar o Compose anterior com `APOGEE_RELEASE_SHA=611cfae72e908606de05ed26a7a0d806e56b63dd`, os mesmos arquivos de ambiente e repetir a ativação exclusiva do web sem build. Revalidar saúde, oferta, sessões, trilhas e pacote de Nota Fiscal. O registro documental é posterior ao deploy.

## 15/12/2026 · Central de notificações, navegação e calendário

Às 14h24min53s de Brasília, entrou em produção o commit aprovado `cef32ccee0d444c9fe6c8a704f6e21f1f0a2d7db`, na branch `release/integracao-web-20261215`. O pai é a versão anterior `36c04578182947f7e18ad81c80a384f4b80f12a6`. A migração 0034 recebeu autorização própria, condicionada ao teste de restauração, à ausência de entregas pendentes e à preservação dos consentimentos.

A [home](https://www.apogee.community/) manteve os dois eventos e separou a criação de conta da adesão ao plano anual. Entraram os ajustes de benefícios, Radar, calendário, Google Agenda, recomendações por perfil e idioma e a [central de notificações](https://www.apogee.community/membros/notificacoes). O conector oferece leitura de interesses com autorização adicional. A revisão preservou os atalhos das duas trilhas, a aula de Nota Fiscal e os controles de compra avulsa. Também retirou a integração de hospedagem antiga do site e adotou a serialização segura dos dados estruturados em JSON-LD.

### Verificações antes da troca

- A fila local executou os testes em série. Passaram 1.033 testes unitários com `node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs`, 67 de integração com PostgreSQL 17 temporário e 27 de cobrança simulada com `node scripts/test-radar-billing.mjs`. As integrações cobriram preferências, leitura e descarte, concorrência, cancelamento, cotas e acesso a conteúdo pago.
- Passaram o ESLint dos 137 arquivos alterados desde `611cfae`, `next typegen --webpack`, `tsc --noEmit --incremental false` e `git diff --check`. O verificador `python3 -B scripts/check-design.py` apontou cinco ocorrências conhecidas, nenhuma nova.
- O relatório local de testes da central com contas fictícias registrou leitura, canais, idiomas, troca de sessão e limites de acesso de contas gratuita e anual. Os 800 arquivos comparados entre essa cópia de teste e o candidato eram idênticos.
- Usamos o script local `apogee-integracao-0034.sh` com `--verificar`, `--preparar` e `--publicar`. O Git enviou o commit à referência `refs/apogee-releases/integracao-cef32ccee0d444c9fe6c8a704f6e21f1f0a2d7db` em `apogee-vps:/opt/apogee-site/repo`. A principal do GitHub permaneceu em `69294c5`.
- Sob os locks do site e do web, conferimos os checkouts limpos, a árvore `1ae007b5fe599ba53ae67ceceb9d937f5cace329`, o ambiente e o Compose com `docker-compose.yml` e `event-photos.compose.yml`. O checkout é `/opt/apogee-site/releases/integracao-cef32ccee0`. Após `docker compose build web`, passaram 20 verificações em `docker run --rm --network none --read-only`. Houve um aviso do provedor de autenticação no teste sem rede. Login e cadastro renderizaram normalmente.

### Banco de membros e ativação

1. Criamos o backup de `apogee_membros` com `pg_dump -Fc` na VPS, em diretório privado sob `/opt/apogee-backups`. Conferimos SHA-256, listagem e restauração integral com `pg_restore --single-transaction --exit-on-error` em PostgreSQL 17 isolado, em memória e sem rede. Confirmamos as 88 tabelas públicas, as 21 de `blog_worker` e uma de `drizzle`. Ensaiamos a migração nessa cópia e encerramos a instância descartável.
2. Com o serviço de avisos ocioso, pausamos `apogee-radar-preference-mail.timer`. Aplicamos somente `0034_member_notifications.sql` como `apogee_app` com `psql -X -v ON_ERROR_STOP=1 --single-transaction -f -` e limite de quatro segundos para obter os locks. O SHA-256 do SQL é `a27709d0589402631d154ef7b86e339f7bdeca3d78ba113f58283e8a76b62fbf`. A transação voltou a verificar que não havia envios pendentes antes da instrução de invalidação.
3. Na cópia e em produção, comparamos todos os valores anteriores das 22 preferências. Permaneceram idênticos, todos com e-mail desativado. Confirmamos 22 tokens únicos e apenas Radar como escopo inicial de e-mail. Nenhum envio foi descartado. A tabela de notificações começou vazia.
4. Ativamos somente o web com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Imagem `sha256:1a0cbabc80c58b479f2e0e64810b27349d38583205f9a979ba0fa4d8e3b850d2`. As redes, montagens, arquivos de ambiente, pacote de Nota Fiscal e IDs e imagens dos outros 25 contêineres ficaram iguais. O timer voltou ao estado ativo e habilitado.

### Resultado observado

- As 12 rotas de referência repetiram os resultados anteriores. Oito rotas privadas voltaram ao login com o destino preservado. Os três materiais privados e o contador anônimo responderam 401 sem conteúdo. O link de cancelamento sem token retornou 400 sem cache e com política de referência restrita. Do Mac, as 14 verificações externas passaram com a validação TLS do sistema.
- No navegador, em 390 × 844 no tema escuro e 1.366 × 900 no tema claro, conferimos os dois botões e eventos da home, plano anual e valor mensal equivalente, benefícios, Radar, acesso à central e inscrições fechadas do curso. Os testes como visitante, repetidos mais de uma hora depois, registraram zero erros de JavaScript, respostas 5xx ou excesso horizontal nas páginas medidas.
- Às 15h32 de Brasília, o web ainda estava no SHA aprovado, saudável e sem reinício. Radar `c03066a` e álbum responderam 200 a partir do web. O banco estava saudável e o backup passou novamente na verificação de integridade. O agendador concluiu cinco rodadas entre 14h30 e 15h30. Havia três notificações internas, zero entregas de recomendações por e-mail desde o início da operação e zero pendências. As 22 preferências continuavam com e-mail desativado.

### Limites e reversão

Não fizemos compras nem enviamos mensagens de teste em produção. Os testes autenticados usaram contas fictícias em ambiente isolado. A entrega real pelo provedor de e-mail e a autorização de leitura de interesses em uma conta real ficaram fora da validação. O DNS, o Caddy em execução e o serviço de coleta do Radar foram preservados. Não houve abertura de vendas nem aplicação da migração 0033. A expansão de cursos do Radar depende da validação conjunta das fontes. O pacote de autenticação administrativa e monitoramento exige homologação própria.

Para reverter, confirmar o SHA ativo, o checkout anterior limpo em `/opt/apogee-site/releases/curso-grok-36c0457818` e a imagem `sha256:628480d9d7cadecdb24670a604ba0bf2b45c1256084bfd2861af505aa2e8f36d`. Usar os mesmos dois locks e os dois arquivos do Compose. Conferir novas inscrições, entregas e cancelamentos. O modo `--reverter` exige o agendador ocioso e nenhuma inscrição ativa. Caso existam novos consentimentos ou links de descadastro distribuídos, pausar avisos e priorizar uma correção compatível com esses links. Preservar os registros e campos da 0034. A reversão do web não inclui restaurar o banco.

## 15/12/2026 · Biblioteca privada de aulas do Grok Bot

A verificação da publicação terminou às 15h55min01s de Brasília. O web mudou de `cef32ccee0d444c9fe6c8a704f6e21f1f0a2d7db` para `d634dd30abf7a46af25af400ef4b8d3afce3f734`, árvore `2f0a1b2f2e82594d4f3bdd7f083a2cc4d3270dd0`, imagem `sha256:d83014ff372c862c365d0aeb081433eaafdfd2bf07033e9d4a79c50a5738bb15`. A autorização se limitou ao web e ao volume da biblioteca. Vendas fechadas, sem mudança na Stripe, migração de produção, publicação no GitHub ou envio de aulas. O [guia do curso](curso-avulso-operacao.md) detalha a operação e a futura migração 0033.

### Antes da troca

- Com a fila global do Mac, executamos a seleção de 37 testes, ESLint dos arquivos revisados, `next build --webpack`, `tsc --noEmit --incremental false` e `python3 -B scripts/check-design.py`. A auditoria registrou cinco achados conhecidos e nenhum novo. Em Chrome local, enviamos MP4 em duas partes, WebVTT e TXT, verificamos a reprodução, os bytes de um intervalo cruzando duas partes, a retirada de aula, o rascunho e o bloqueio por reembolso simulado. Corrigimos o redirecionamento de POST de um aluno e o contraste no painel. A API devolveu 401 a visitante e 403 a aluno na repetição.
- Sem a tabela de compras e sem identificadores do curso, um novo processo local recuperou a biblioteca de teste, permitiu editar e reproduzir como administrador e negou 24 pedidos de arquivo a três perfis sem compra. Em PostgreSQL temporário, `node --test --test-concurrency=1 tests/course-migration.integration.mjs` verificou a migração com 0034 já aplicada, idempotência, rejeição de divergências e restauração com pg_restore. Os dados de notificações permaneceram íntegros.
- `node scripts/test-radar-billing.mjs` aprovou 27 testes com cobrança simulada. A primeira suíte geral encontrou um teste que esperava 14 links no menu móvel. A correção local `dc73ae4` exige os 15 links, com uma única entrada de cursos. `node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs` aprovou 1.037 testes nessa repetição. A única diferença para a revisão autorizada era esse arquivo de teste. A aplicação e a imagem publicada correspondem ao SHA autorizado.

### Publicação e conferência

- O script local `Apogee-biblioteca-d634dd3.sh` executou `--verificar` e `--publicar`. Conferimos saúde, imagem anterior, checkouts limpos e ancestralidade. Enviamos apenas o SHA aprovado à referência `refs/apogee-releases/biblioteca-d634dd30abf7a46af25af400ef4b8d3afce3f734` em `apogee-vps:/opt/apogee-site/repo`. Sob os dois locks, preparamos `/opt/apogee-site/releases/biblioteca-d634dd30ab` e comparamos o Compose do web com os mesmos arquivos de ambiente e a sobreposição de fotos. A única mudança funcional foi a montagem da biblioteca.
- Após `docker compose build web`, a imagem passou por 18 verificações de rotas em contêiner isolado sem rede e com sistema de arquivos somente para leitura. O web foi ativado com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O volume `apogee_site_course_library` ficou em `/app/course-library` com dono 1001, modo 0700 e escrita pelo processo. Uma segunda montagem isolada e somente para leitura confirmou o mesmo diretório. Não gravamos conteúdo de teste na VPS.
- Web saudável e sem reinício. As redes, ambientes, demais montagens, hash do ZIP de Nota Fiscal e os IDs e imagens dos outros 25 contêineres ficaram preservados. Executamos 30 verificações HTTPS externas antes da troca e 48 depois, incluindo o painel, trilhas, arquivos, redirecionamentos e página do curso com R$ 137,00 e inscrições fechadas. Testes autenticados e restauração ocorreram localmente. A [rodada de Stripe e Gmail](curso-avulso-sandbox-20261215.md) antecede esta versão. Repetir com os arquivos definitivos e validar os backups antes de abrir as vendas.

### Reversão

Com autorização e sob os mesmos locks, confirmar que o web ainda executa `d634dd30abf7a46af25af400ef4b8d3afce3f734`. Conferir o checkout limpo `/opt/apogee-site/releases/integracao-cef32ccee0` e a imagem `sha256:1a0cbabc80c58b479f2e0e64810b27349d38583205f9a979ba0fa4d8e3b850d2`. Usar a revisão anterior com os mesmos arquivos de ambiente e de Compose e repetir a ativação somente do web, sem build. Preservar o volume mesmo sem montá-lo na versão anterior. Revalidar saúde, sessões, notificações, oferta fechada, trilhas e Nota Fiscal. A reversão remove o painel da navegação. Qualquer operação de dados exige avaliação separada.

## 15/12/2026 · Migração 0033 de compras com a biblioteca já publicada

Às 16h05 de Brasília, sob autorização específica e com os dois locks de publicação do site, aplicamos apenas a 0033 no banco de membros. O web estava em `d634dd30abf7a46af25af400ef4b8d3afce3f734`. Conferimos o checkout, imagem, verificador, saúde e identidades dos contêineres antes e após a operação. Nenhum serviço precisou ser recriado.

1. Conferimos os 32 registros do histórico, a 0032, os dados de notificações da 0034 e a ausência de compras. Para o verificador do web foi necessário declarar `DATABASE_SSL_MODE=require` somente nos processos de conferência e aplicação. A conexão do web ao PgBouncer confirmou certificado com a CA configurada e TLS 1.3. Essa verificação cobre esse trecho da conexão.
2. O novo backup privado em `/opt/apogee-backups/curso-0033-20261215T190428Z-iTixl0` passou pela validação de SHA-256 e restauração em PostgreSQL 17 temporário isolado, sem rede externa. No ensaio verificamos a estrutura, repetição sem alteração, preservação das notificações e histórico. Conferimos a soma do backup novamente antes da aplicação.
3. `node scripts/course-purchase-migrate.mjs --check` informou pendência antes da operação. Executamos `node scripts/course-purchase-migrate.mjs --apply --backup-verified` uma vez em produção. A nova conferência retornou `{"pending":false,"changed":false}`. Foram de 89 para 90 tabelas públicas. Permaneceram os 32 registros do histórico, as 22 preferências com e-mail desligado e as três notificações. A nova tabela estava vazia.
4. A página pública continuou com inscrições fechadas. A biblioteca ainda aguarda as aulas. O produto selecionado na Stripe estava inativo e nenhum dos dois links de pagamento ativos incluía esse produto. A consulta foi somente leitura. Não houve compra, mensagem de teste, mudança de oferta ou alteração de ambiente persistente.

Em caso de reversão do web, conservar a tabela e o índice da 0033, os dados da 0034 e o volume privado. O backup é anterior à migração. Antes de qualquer recuperação de banco, obter autorização específica e preservar alterações mais recentes. A [lista de verificação do curso](curso-avulso-operacao.md) continua válida antes de abrir vendas.

## 15/12/2026 · Cadastro e teste das chaves administrativas

O escopo autorizado permite cadastrar e testar chaves sem alterar o requisito atual de login. O teste de chave não emite sessão, não concede função administrativa e não habilita o pacote de monitoramento. A página é `/admin/confirmar` e a API é `/api/membros/seguranca`. As duas exigem sessão ativa de administrador elegível.

### Banco e chave de assinatura

- Sob os dois locks de publicação, verificamos a revisão `d634dd30abf7a46af25af400ef4b8d3afce3f734`, a saúde do web e PostgreSQL, o papel de aplicação, a ausência dos novos objetos e a existência de duas contas administrativas ativas e verificadas. O backup privado `/opt/apogee-backups/chaves-admin-20261215T200132Z-bGozQS` passou por `sha256sum -c SHA256SUMS`, conferência do índice e restauração com `pg_restore --single-transaction --exit-on-error` em um PostgreSQL 17 com armazenamento temporário e sem rede.
- Na restauração, aplicamos `make-it-fly-current/sql/admin-key-setup.sql`, ensaiamos a autorização do operador, a gravação e revogação de uma chave fictícia com a mudança de acesso e revertemos os dados de teste. A conferência de permissões e contagens e a segunda leitura da soma antecederam a instalação real às 17h02 de Brasília.
- A migração é de uso único. Criou um papel proprietário sem login, o esquema privado, quatro tabelas, permissões e um gatilho para mudanças relevantes em conta administrativa. Preservou os 32 registros de migração, as 90 tabelas públicas, os membros, compras, preferências e notificações. O usuário web não pode emitir aprovações no banco. O segredo HMAC de 32 bytes foi gerado na própria VPS por fonte criptográfica em arquivo novo com proprietário root e modo 0600, separado dos arquivos de ambiente já em uso. Nenhum valor deve ser exibido em logs.
- O backup anterior não contém chaves futuras. Confirmar que os backups posteriores incluem o esquema privado e que a recuperação recria o papel `apogee_key_owner` sem login antes de restaurar as permissões. Manter a chave de assinatura em cofre privado no plano de recuperação. Nunca restaurar uma cópia antiga por cima de inscrições, compras ou mudanças de acesso mais recentes.

### Ensaios locais

Pela fila global, o build Webpack, ESLint e a verificação visual passaram. O verificador registrou cinco achados existentes, nenhum novo. Com `PG_BIN`, `APOGEE_BROWSER_TEST_MODULE` e as dependências da revisão, `node --test --test-concurrency=1 tests/admin-key-setup.integration.mjs` validou as 35 migrações da aplicação, o cadastro com dois administradores e dois autenticadores virtuais distintos, código incorreto e já usado, a confirmação de cada chave, a revogação e a restauração. Conferimos em Chrome acesso a aulas e notificações antes e depois, teclado a 390 px e tela a 1440 px. Houve 32 aprovações adicionais na seleção de isolamento, autenticação, navegação, biblioteca e notificações. O teste não usou contas reais.

### Operação assistida

1. O responsável presente confere a identidade do titular e o identificador da conta na página. No Mac autorizado para SSH, executar `scripts/Apogee-autorizar-chave.command` no Terminal. O teste `--testar` é local. A compilação dos diálogos e a consulta das duas opções foram verificadas sem emissão real.
2. Selecionar a conta correta. A ferramenta gera um código aleatório para dez minutos e só envia o resumo criptográfico ao banco por SSH. A aprovação substitui uma autorização anterior dessa conta. O titular recebe o código em particular e usa **Cadastrar chave** e **Testar chave** no próprio dispositivo. Se a autorização for consumida e o cadastro for interrompido, repetir com nova autorização.
3. Repetir na segunda conta. Conferir as três contagens abaixo em transação de leitura. Uma mesma conta com várias chaves conta uma única vez.

```sql
begin read only;
select count(distinct u.id) as administradores,
       count(distinct k.member_id) as com_chave,
       count(distinct k.member_id) filter (where k.tested_at is not null) as com_teste
from public."user" u
left join apogee_security.admin_key k on k.member_id=u.id and k.revoked_at is null
where u.role='admin' and u.email_verified and not u.blocked;
commit;
```

4. Para exigir chaves, revisar o acesso de reserva e a recuperação de cada titular. Conciliar a propriedade do esquema privado, os gatilhos, as aprovações, o registro dos testes e os papéis antes da migração ampla. Não executar o pacote anterior inteiro sobre este esquema. Uma versão que exija WebAuthn deve requerer prova nova, individual e vinculada à sessão. A data de teste de uma chave não comprova a identidade na sessão atual.

### Publicação, conferência e reversão

Às 17h14min23s de Brasília, a etapa de publicação do web passou de `d634dd30abf7a46af25af400ef4b8d3afce3f734` para `32366a69bcf6968c5e7699117951548e6640e11b`, árvore `503961483c1e0ffe51dcca61a120f10ea8ea2e3c`, imagem `sha256:cb090e116506f9860e7244f417d4f0dc8789af325b9f2b0723ef5b480d73d496`. A autorização se limitou a essa revisão, ao cadastro de chaves no banco e à geração do segredo de assinatura. Não houve push para o GitHub, troca de DNS ou recarga do Caddy.

- Executamos `Apogee-chaves-32366a6.sh --verificar` e depois `--publicar`. O envio por Git à referência `refs/apogee-releases/chaves-32366a69bcf6968c5e7699117951548e6640e11b` na VPS preservou a revisão anterior. Com os dois locks, preparamos `/opt/apogee-site/releases/chaves-32366a69bc` e validamos os dois arquivos do Compose, inclusive a sobreposição de fotos. O único acréscimo na configuração efetiva do web foi a variável privada de assinatura.
- Após `docker compose build web`, 22 verificações em contêiner isolado sem rede precederam a ativação por `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. A instalação completa relatou 16 alertas de dependências, sendo 13 moderados e três altos. Na mesma revisão, a verificação local `npm audit --omit=dev --ignore-scripts --json` indicou zero alertas de produção. Manter os avisos das ferramentas de desenvolvimento para revisão própria.
- O web ficou saudável, com zero reinícios após a troca. As 24 sondagens de `/membros/entrar` entre 17h11 e 17h14 retornaram HTTP 200. Uma levou 6,71 s na troca. Isso não mede todas as requisições de usuários. A área de chaves redirecionou o visitante para a entrada com retorno preservado e a API recusou o POST anônimo com 403. Conferimos notificações, cursos, Radar de membros, trilhas e as inscrições fechadas. Permaneceram as montagens, redes, conteúdo verificado da aula de Nota Fiscal e as identidades e imagens dos outros 25 contêineres.
- Em consulta de leitura pelo próprio web, a conta da aplicação pôde consultar os dois administradores e tinha permissão de registrar chaves e eventos, sem permissão para emitir autorizações. Às 17h14min47s, nenhuma das duas contas possuía chave ou código ativo. Os testes reais de cadastro e uso dependem dos titulares. O acesso continua como antes.

Para uma reversão autorizada, confirmar se a revisão ativa ainda é `32366a6`. Conferir o checkout anterior limpo em `/opt/apogee-site/releases/biblioteca-d634dd30ab` e a imagem `sha256:d83014ff372c862c365d0aeb081433eaafdfd2bf07033e9d4a79c50a5738bb15`. Sob os dois locks e com o mesmo conjunto de arquivos de Compose, restaurar somente o web da revisão anterior, sem recompilar. Preservar o esquema privado com os registros de chaves, o arquivo de assinatura e os volumes. Suspender novas emissões enquanto a tela estiver indisponível. Conferir login, painel, notificações, cursos e saúde dos componentes.

## 15/12/2026 · Bot de configuração na sala do Grok Bot

Às 17h20min44s de Brasília, a conferência do web terminou com a revisão `e0f76af1a91440e20f023788563a04971d920828`, árvore `55ba0cadf62bd7e251ec2e3f72102647e266bc02`, imagem `sha256:27e2c4c29ce0dd9a57f46a954ac300621b098dd161691f36248fe12f8e4083e4`. O primeiro candidato, `401bc33`, chegou a uma referência de preparação da VPS. A publicação das chaves ocupou os locks e a tentativa parou antes da troca. Integramos o botão sobre `32366a69bcf6968c5e7699117951548e6640e11b` e confirmamos a nova autorização para o SHA integrado. Apenas a prévia do painel, a página do curso, seus estilos e o teste da oferta diferem da versão das chaves.

- A sala oferece **Abrir Big Boss** somente após a confirmação de acesso ou para a prévia administrativa, inclusive sem vídeos. O link externo abre em nova aba. Quem já conhece o endereço do bot depende das regras de acesso da xAI. A autorização na Apogee controla a apresentação do link.
- Em ambas as revisões locais, a fila do Mac executou 37 testes focados, ESLint dos arquivos revisados, `next build --webpack`, Chrome com PostgreSQL descartável e `node --test --test-concurrency=1 --test-reporter=spec tests/*.test.mjs`, com 1.037 testes aprovados. A auditoria `python3 -B scripts/check-design.py` não apontou achados novos. O endereço ficou ausente dos arquivos estáticos gerados.
- A conta local de administrador abriu a prévia com as vendas fechadas e sem aulas. Uma compra simulada liberou o botão junto a um vídeo de teste. O Chrome abriu a página real do Big Boss (Método Rosa) por teclado, sem referência à página de origem e sem acesso à aba da Apogee. Visitante, conta gratuita, assinante sem compra com vendas fechadas e comprador após reembolso simulado ficaram sem o link. Conferimos 320, 390 e 1.360 pixels. Nenhuma instalação ou permissão de conta na xAI fez parte do teste.
- Com `Apogee-bot.sh --verificar` e `--publicar`, conferimos revisão, imagem, checkout e ambiente, enviamos somente a referência `refs/apogee-releases/bot-rosa-e0f76af1a91440e20f023788563a04971d920828` à VPS e preparamos `/opt/apogee-site/releases/bot-rosa-e0f76af1a9`. Usamos os dois locks, o Compose do site e a sobreposição de fotos. Após `docker compose build web` e 19 testes em isolamento sem rede, ativamos somente o web com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`.
- O web ficou saudável e sem reinícios. Conferimos as mesmas 50 respostas HTTPS anônimas antes e depois da troca, incluindo páginas comerciais, retorno ao login, confirmação de chaves, cursos, trilhas e arquivos. As inscrições permanecem fechadas. Os volumes, redes, ambiente, pacote de Nota Fiscal e IDs e imagens dos outros 25 contêineres foram preservados. Na imagem em execução, comparamos o hash do endereço no código do servidor e verificamos sua ausência em `public` e `.next/static`. A publicação preservou o banco e a Stripe. Não houve envio ao GitHub. As verificações autenticadas ficaram em ambiente local.

Para reverter com autorização, confirmar a revisão ativa, o checkout limpo `/opt/apogee-site/releases/chaves-32366a69bc` e a imagem `sha256:cb090e116506f9860e7244f417d4f0dc8789af325b9f2b0723ef5b480d73d496`. Sob os mesmos locks, repetir a ativação exclusiva do web com o SHA anterior, os mesmos ambientes e arquivos do Compose. Preservar a biblioteca, as chaves e os dados. Conferir novamente saúde e acesso às rotas.

## 15/12/2026 · Recuperação das chaves administrativas

Preparação iniciada sobre o web `e0f76af1a91440e20f023788563a04971d920828`. A versão da recuperação é `766950498547dd3d2de4cc0c987200643f68c8e0`, árvore `f2ca3536ba378432d6429e5c9de9faa9ad722b88`. O escopo é a recuperação de uma chave após entrar na própria conta. A entrada por senha ou Google e a exigência de segundo fator não foram alteradas.

### Banco e acesso

- O operador conferiu os dois usuários ativos e seus e-mails verificados diretamente no banco. O responsável confirmou ambos antes da configuração. A validação no procedimento de aplicação interrompe a operação se os vínculos divergirem. Nenhum endereço, código ou identificador de sessão deve entrar neste registro.
- Sob os dois bloqueios de publicação, `recuperacao-banco.sh` executou `pg_dump -Fc`, conferiu o SHA-256 e o índice e restaurou a cópia com `pg_restore --single-transaction --exit-on-error` em PostgreSQL 17 sem rede, em memória. O backup privado está em `/opt/apogee-backups/recuperacao-admin-20261215T212822Z-44CM1H`. O ensaio com a conta da aplicação verificou isolamento por sessão e titular, rejeição de reuso, troca e bloqueio em transação revertida na cópia.
- Às 18h29 de Brasília, após o ensaio e a segunda conferência do backup, aplicamos `make-it-fly-current/sql/admin-key-recovery.sql` uma vez. Os totais de membros, histórico de migrações, compras, notificações, preferências, chaves e 19 registros de sessões administrativas foram preservados. O teste em leitura pelo web confirmou as duas contas preparadas, ainda sem chaves ou códigos. A tabela privada fica sob o proprietário sem login. O web recebe uma visão de estado e funções restritas. A perda de privilégio, bloqueio, alteração de e-mail ou perda de verificação invalida a preparação da conta. Uma nova habilitação exigirá nova conferência.
- Foram autorizados avisos para o endereço verificado do próprio titular apenas ao confirmar uma lista ou concluir a substituição. O envio usa o remetente já configurado e não contém códigos. A falha de envio aparece na interface e não desfaz a alteração já confirmada. Nenhum teste de entrega foi feito em contas reais.

### Testes e operação

- Na fila local, `next build --webpack`, ESLint dos arquivos alterados, `python3 -B ../scripts/check-design.py` e `node --test --test-concurrency=1` com os testes de cadastro de chave, isolamento de publicação, autenticação, navegação, biblioteca, notificações e senha passaram. Foram 44 testes, sem novos achados de design. No Chrome, com o servidor compilado, PostgreSQL descartável, duas contas e autenticadores virtuais, testamos os dois tamanhos de tela, confirmação de cópia, proibição de uso cruzado e de reuso, login antigo, expiração da troca, retomada e substituição. O provedor simulado registrou duas confirmações e uma substituição para os titulares certos. Conferimos a preservação de acesso da outra conta e o encerramento das demais sessões da conta recuperada apenas após a prova da nova chave.
- Cada titular entra em `/admin/confirmar`. O operador confere o usuário indicado e emite presencialmente a autorização de cadastro de dez minutos pelo utilitário local. O titular cadastra e testa a chave, escolhe **Gerar códigos de reserva**, confirma a chave novamente e salva a lista em local privado e independente do dispositivo. Em **Ocultar e conferir**, usa o primeiro código da cópia dentro do prazo de dez minutos. Os quatro restantes servem para trocas individuais. Uma nova lista só substitui a anterior após confirmação.
- Para perda do aparelho, entrar novamente e em até 15 minutos escolher **Perdi minha chave**. Um código aceito é consumido mesmo se houver desistência. A chave antiga continua válida até **Testar e substituir chave**. O teste pode ser retomado na mesma sessão durante a janela de dez minutos. Antes de qualquer exigência de segundo fator, conferir separadamente os testes e a reserva de ambos os titulares, a recuperação do primeiro fator e a compatibilidade da futura migração com o esquema em produção. Não substituir o esquema por uma versão de homologação sem reconciliar chaves e reservas.

A conferência com `Apogee-recuperacao-7669504.sh --verificar` às 18h30 validou a referência ativa, os arquivos de configuração, o volume de aulas, o pacote de Nota Fiscal, o remetente e as rotas públicas. Nesta etapa o web continuou em `e0f76af`. A troca do web depende de autorização para o commit exato.

### Publicação autorizada da recuperação

Em 15/12/2026, às 18h42min34s de Brasília, concluímos a publicação do commit autorizado `766950498547dd3d2de4cc0c987200643f68c8e0` pelo Git na VPS. A imagem ativa é `sha256:88cadef8ea01063bc99c942031e6e5dfda9c29ceb8589cc8da3379913d58ce0b`, no checkout limpo `/opt/apogee-site/releases/recuperacao-7669504985`. A exigência de segundo fator permanece desligada.

- Conferimos a árvore, os caminhos alterados, `git diff --check` e `Apogee-recuperacao-7669504.sh --verificar`. Na fila local repetimos os 44 testes, ESLint e a conferência visual automatizada. Não houve falhas, testes ignorados ou achados novos. O teste de recuperação usou contas fictícias no Chrome com o envio externo simulado.
- `Apogee-recuperacao-7669504.sh --publicar` enviou somente a referência `refs/apogee-releases/recuperacao-766950498547dd3d2de4cc0c987200643f68c8e0` para o repositório na VPS. Com os dois bloqueios adquiridos, validamos a equivalência das configurações e a imagem anterior, executamos `docker compose build web` e conferimos 23 respostas em contêiner sem rede antes da troca. Houve uma mensagem genérica do provedor de autenticação nesse teste isolado. Até 18h43min19s, o web em produção não apresentou essa mensagem nem os erros de execução ou de aviso de recuperação consultados.
- A troca usou `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O web e o banco ficaram saudáveis com zero reinícios. Os 25 demais contêineres mantiveram os mesmos IDs e imagens. Conferimos ambientes, redes, volumes, pacote de Nota Fiscal, bloqueio dos arquivos privados, inscrições fechadas, retorno das áreas restritas ao login e recusa de emissão de códigos sem sessão. Não houve nova migração ou mudança de DNS, Caddy ou segredos.
- Entre 18h36min22s e 18h42min38s as 44 consultas de `/membros/entrar` deram HTTP 200. A mais lenta levou 2,86 segundos. Essa amostra não cobre todas as requisições. Repetimos dez consultas pelo domínio público após a publicação. A conferência em leitura pelo web às 18h42min49s confirmou os dois titulares sem chaves, testes ou listas de reserva, zero eventos de recuperação e 19 registros de sessões administrativas. Não houve uso de contas reais para cadastrar ou recuperar chaves nem envio de teste. Cada titular deve realizar e conferir o próprio cadastro antes de decidir sobre a exigência do segundo fator.

Para uma reversão autorizada, conferir a revisão ativa e o checkout anterior limpo em `/opt/apogee-site/releases/bot-rosa-e0f76af1a9`, revisão `e0f76af1a91440e20f023788563a04971d920828`, imagem `sha256:27e2c4c29ce0dd9a57f46a954ac300621b098dd161691f36248fe12f8e4083e4`. Usar `Apogee-recuperacao-7669504.sh --reverter` sob os mesmos bloqueios, preservar o banco e reconferir a saúde, os acessos e os volumes. A revisão anterior mantém o login e não exibe a seção de recuperação.

## 16/12/2026 · Equipe IA na Trilha de Implementação

Às 13h52min41s de Brasília, a Apogee passou a servir a revisão aprovada `5fde6358139e59ac17fb097a74535c8771b5b6ac` no web. O checkout limpo é `/opt/apogee-site/releases/equipe-ia-5fde635813`, com imagem `sha256:2cd420b8deb885583d62f64e5e66d6d93f25ab3db6420b53540beaa4ad209368`. O [capítulo 2](https://www.apogee.community/membros/trilha/implementacao#capitulo-2) oferece três módulos escritos e uma simulação com seis agentes. Os vídeos são opcionais.

- Antes da troca, confirmamos que `7669504` era a revisão ativa e ancestral do candidato. A revisão do checkout principal da VPS era outra. Executamos `git diff --check`, conferimos a árvore e os arquivos permitidos. No Mac, a última rodada da fila concluiu 30 testes de membros, navegação, biblioteca e materiais de curso, lint e build com TypeScript. A verificação `python3 -B scripts/check-design.py` não apresentou achados novos. O aviso de dependências externas ao diretório no build local veio do link de node_modules. A VPS produziu uma imagem própria a partir do Git. A prévia autenticada local usou o perfil anual fictício sem privilégios de administrador.
- O script local `Apogee-equipe-ia-5fde635.sh` executou `--verificar` e `--publicar`, enviando por Git apenas `refs/apogee-releases/equipe-ia-5fde6358139e59ac17fb097a74535c8771b5b6ac` à VPS. Não houve push ao GitHub. Sob os dois bloqueios do site, conferimos a equivalência do Compose com o arquivo adicional de fotos e a imagem de reversão. Construímos apenas web, verificamos os marcadores da trilha no pacote e 27 respostas em contêiner sem rede. Uma mensagem do provedor de autenticação nesse teste isolado não apareceu na verificação do web ativo.
- A troca usou `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Os outros 25 contêineres mantiveram os IDs e imagens. Conferimos configurações, redes, montagens, volume privado das aulas e pacote de Nota Fiscal. Não houve migração, alteração de DNS, Caddy, segredos ou abertura da oferta avulsa.
- No domínio oficial, as três URLs de módulo retornaram 307 para o login com o destino de retorno correto sem sessão. Os arquivos privados, inclusive a rota de mídia com o parâmetro trilha, retornaram 401 sem conteúdo e com no-store. No navegador interno com sessão existente de uma conta administrativa em modo Usuário, percorremos o capítulo e as três aulas. Conferimos a simulação, o destino do Big Boss, as 40 práticas (17, 15 e 8) e os 27 agentes distribuídos nas seis áreas. Não acionamos o bot externo nem alteramos o progresso. Às 13h53min49s, web e banco estavam saudáveis, o web com zero reinícios e nenhuma ocorrência de erro nas categorias consultadas.
- Se for necessária uma reversão autorizada, reconfirmar a revisão ativa e usar `Apogee-equipe-ia-5fde635.sh --reverter` sob os mesmos bloqueios. Preservamos o checkout anterior `/opt/apogee-site/releases/recuperacao-7669504985`, revisão `766950498547dd3d2de4cc0c987200643f68c8e0`, imagem `sha256:88cadef8ea01063bc99c942031e6e5dfda9c29ceb8589cc8da3379913d58ce0b`. Revalidar a saúde, acessos e montagens após a reversão.

## 16/12/2026 · Índice de capítulos da Trilha de Implementação

Às 14h07min47s de Brasília, a publicação do web terminou na revisão `2abad36c7cf87a7daf50491c16b4236cc9da6b7a`, árvore `469c40678c6a05468d085b0fa3701d5ee8e9f50c`, imagem `sha256:288c3490eddead204108499fb7a2df91172e9241040761e7f7dc27fc2ef61bb6`, no checkout limpo `/opt/apogee-site/releases/capitulos-2abad36c7c`. A autorização incluiu a publicação após a aprovação dos testes. O commit parte da versão ativa da Equipe IA.

- A [Trilha de Implementação](https://www.apogee.community/membros/trilha/implementacao) lista só os três capítulos. Os endereços com `?capitulo=1`, `?capitulo=2` e `?capitulo=3` abrem as respectivas listas. A página reconhece os favoritos antigos com `#capitulo-N` e `#atividade-…` no navegador. Os endereços de módulos, o acesso anual ou administrativo e a conclusão da atividade foram preservados.
- No Mac, a fila executou `node --test --test-concurrency=1 --test-reporter=spec` em dois grupos, com 42 e 30 testes aprovados e nenhum ignorado. Os arquivos cobriram rotas, acesso, materiais, biblioteca, guia, venda e validação de retorno. O teste de Radar emitiu um aviso sobre prefetch na simulação de link. ESLint dos arquivos alterados, `next build --webpack` com TypeScript, `git diff --check` e `python3 -B scripts/check-design.py` passaram. O detector apontou cinco ocorrências conhecidas e nenhuma nova.
- No Chrome, `validar.mjs` iniciou `scripts/local-offer-review.mjs` com dados fictícios no PostgreSQL local. Verificamos a entrada pelos cartões de membros, teclado, foco, retornos, links salvos, conclusão do guia e ausência de rolagem horizontal a 320, 390, 768 e 1366 px, com os dois temas na amostra e movimento reduzido. Visitantes retornaram ao login. A conta gratuita continuou bloqueada. A anual e a administrativa acessaram os materiais. A base sintética sem o esquema de notificações retornou 503 para o contador. A aula de Nota Fiscal publicada foi coberta com teste simulado e conferida no domínio oficial.
- O script local `publicar-capitulos.sh --verificar` validou a revisão, árvore, configuração, pacote da aula, acessos e imagem de reversão. Com `--publicar`, o Git enviou somente `refs/apogee-releases/capitulos-2abad36c7cf87a7daf50491c16b4236cc9da6b7a` à VPS por SSH. Sob os dois bloqueios, validamos o pai e os 11 caminhos, comparamos as configurações efetivas e executamos `docker compose build web` com os arquivos do site e do álbum. As 30 requisições da imagem isolada sem rede passaram antes da troca. Houve uma mensagem genérica do provedor de autenticação nesse isolamento. A troca usou `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Os demais 25 contêineres mantiveram IDs e imagens. Preservamos ambientes, montagens, redes, volumes e o pacote da Nota Fiscal, sem migrações nem mudanças no Caddy ou DNS.
- No domínio oficial, sem sessão, o login preservou o destino dos capítulos e módulos. A mídia privada continuou protegida. Na sessão administrativa existente em modo Usuário, o navegador mostrou o índice sem módulos e as listas corretas com três, três e um módulo. Conferimos os sete destinos, o link da aula de Nota Fiscal e os três retornos por “Todos os capítulos”. O indicador de notificações exibiu a contagem de não lidas. O console não registrou erros. Não alteramos o progresso real. Às 14h08min26s, o web estava saudável com zero reinícios e sem as ocorrências de execução e autenticação pesquisadas.
- Para uma reversão autorizada, reconfirmar a revisão ativa e usar `publicar-capitulos.sh --reverter` sob os dois bloqueios, com o checkout `/opt/apogee-site/releases/equipe-ia-5fde635813`, revisão `5fde6358139e59ac17fb097a74535c8771b5b6ac` e imagem `sha256:2cd420b8deb885583d62f64e5e66d6d93f25ab3db6420b53540beaa4ad209368`. Revalidar saúde, login, acessos e montagens.

## 16/12/2026 · Acesso da comunidade à Trilha de Implementação

Às 14h32min07s de Brasília, a versão `941ebabd55611d1cd7f86e1f8c984aab4895d348` entrou no ar com a árvore `b516a5354f4c626e152879980caa620685d75cfe` e a imagem `sha256:f5e66feaf0bdd2904dd7f9c7ed312432123a6b615480b12bb5780bfae7ae052c` em `/opt/apogee-site/releases/disponibilidade-941ebabd55`.

- A assinatura anual vigente dá acesso aos três módulos de [Equipe IA](https://www.apogee.community/membros/trilha/implementacao?capitulo=2). Projeto e NF aparecem como “Em breve”. Somente administradores podem revisar os materiais. A regra de capítulos fica em `lib/deliverables/implementation-access.ts`. O pacote de NF e o progresso existente foram preservados. A página da comunidade e o atalho da área de membros apresentam o capítulo disponível.
- No Mac, a fila executou a suíte em série com 101 testes aprovados, incluindo o processamento de pagamentos com Stripe simulado, o acesso direto aos materiais, a recusa de formulários antigos e a preservação de progresso no PostgreSQL temporário. ESLint, build de produção, TypeScript e verificação do design passaram sem novos apontamentos.
- No Chrome, `validar-disponibilidade.mjs` validou o acesso da mesma conta gratuita antes e depois de uma fatura sintética paga e após reembolso, sem compra avulsa. As verificações também cobriram cancelamento com período pago ainda vigente, vencimento, Radar legado, acesso administrativo, teclado, links antigos e larguras de 320, 390, 768 e 1366 px. O banco de prévia não inclui o serviço de notificações. Nenhuma compra real foi feita.
- `publicar-disponibilidade.sh --verificar` conferiu a base ativa e a imagem de reversão. O modo `--publicar` enviou pelo Git a referência `refs/apogee-releases/disponibilidade-941ebabd55611d1cd7f86e1f8c984aab4895d348` para a VPS, validou a imagem isolada antes da troca e atualizou somente o web. Sem migrações, alterações de cobrança, segredos ou redes.
- As 32 rotas isoladas passaram. O domínio oficial exibiu o benefício do plano anual, redirecionou visitas anônimas para login e preservou a proteção da mídia. A sessão administrativa em modo Usuário confirmou os avisos de prévia, os três links do capítulo 2 e o atalho “Abrir Equipe IA” em “Seu próximo passo”. O serviço foi confirmado saudável com zero reinicializações. Os outros 25 contêineres mantiveram IDs e imagens.
- Para reverter com autorização, reconfirmar a revisão ativa e executar `publicar-disponibilidade.sh --reverter` com os bloqueios e a autorização por SHA. A revisão anterior `2abad36c7cf87a7daf50491c16b4236cc9da6b7a` usa o checkout `/opt/apogee-site/releases/capitulos-2abad36c7c` e a imagem `sha256:288c3490eddead204108499fb7a2df91172e9241040761e7f7dc27fc2ef61bb6`. Essa reversão reabriria os dois capítulos a assinantes.

## 16/12/2026 · Progresso por conta no capítulo 2 da Trilha de Implementação

A revisão `e90ab9e32d609d29f2d8a2e1da4e9580e2709d2b` combina o progresso de `eb823eb` com a revisão de acesso `941ebab`. A árvore aprovada é `9c737cf80ebd53116e1fd9b62629dc9e7193c613`. A tentativa de publicar a primeira versão parou no bloqueio de outra publicação, antes de alterar serviços ou banco. O Git transferiu as duas referências só para a VPS. A segunda inclui as permissões em vigor.

- No [capítulo 2](https://www.apogee.community/membros/trilha/implementacao?capitulo=2), o atalho [Continuar](https://www.apogee.community/membros/trilha/implementacao?modulo=equipe#modulo) usa o módulo de atividade mais recente. Os endereços individuais continuam abrindo o módulo escolhido. Cada módulo representa um terço do curso. Leitura e exercícios avançam até 95% de cada módulo e a confirmação de conclusão registra os 5% restantes. Reler altera a posição de retorno, preservando o maior avanço.
- A migração direcionada `drizzle/0035_member_team_progress.sql` cria somente `public.member_team_progress`, com chave por membro e módulo e exclusão em cascata da conta. A rota autenticada `POST /api/membros/trilha/equipe` confere sessão, origem, limites, bloqueio e acesso vigente. Salva marcadores e respostas predefinidas. O texto digitado na busca não é enviado. A indicação “Salvo na conta” depende da confirmação da gravação.
- A fila do Mac executou `node --test --test-concurrency=1 --test-reporter=spec` nos testes de experiência de membros, navegação, biblioteca, NF, comunidade, entregas e progresso, com PostgreSQL 17 temporário. Passaram 60 testes sem exclusões. Também passaram ESLint, `npm run build`, `git diff --check` e `python3 -B scripts/check-design.py`, com cinco ocorrências conhecidas e nenhuma nova. A prévia revelou um problema de serialização de JSON com Drizzle. A correção usa JSON serializado e o teste reproduz a configuração do aplicativo.
- Com uma conta anual fictícia no navegador interno, conferimos a leitura e os exercícios nos três módulos, desktop e largura de 390 px, navegação por teclado e retorno depois de reiniciar a prévia e fazer novo login. A conta manteve os 72% e o trecho “Seu primeiro teste”. A validação de navegador local precedeu a junção com a revisão de acesso. A versão integrada preservou as mesmas linhas de alteração do progresso e passou pelos 60 testes acima.
- Na VPS, o script local `Apogee-progresso-e90ab9e.sh` executou `--verificar` e `--publicar` com a revisão autorizada. O Git enviou `refs/apogee-releases/progresso-e90ab9e32d609d29f2d8a2e1da4e9580e2709d2b` diretamente à VPS, sem push ao GitHub. Sob ambos os bloqueios, conferimos a revisão ativa, volumes, configurações e pacote de NF. O comando `docker compose build web` gerou a imagem testada sem rede externa, inclusive com recusa da escrita sem origem e acesso anônimo aos arquivos.
- O backup privado `/opt/apogee-backups/equipe-0035-20261216T173800Z-ZhJrUs/membros.dump` passou pela verificação SHA-256 e restauração integral com PostgreSQL 17 em memória e sem rede. A cópia conferiu as 90 tabelas públicas, 21 de blog_worker e uma de drizzle. Após o ensaio, aplicamos somente a 0035 com SHA-256 `86e27e42ced355102e55406b451281f1e60138fc711daa89c0ebac0af82cab1a`, via `psql -X -v ON_ERROR_STOP=1 --single-transaction -f -`, papel local `apogee_app` e limite de quatro segundos para obter os bloqueios. Validamos as colunas, as chaves, as permissões e a tabela inicialmente vazia.
- A troca terminou às 14h39min05s de Brasília de 16/12/2026. Apenas `web` foi recriado com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O checkout é `/opt/apogee-site/releases/progresso-e90ab9e32d`. A imagem `sha256:c5981a5ef96d296fec24a1a519d24c43087a04fe725c860b0a72405d7af96057` ficou saudável e sem reinícios. Os outros 25 contêineres mantiveram IDs e imagens.
- No domínio oficial, a gravação sem sessão recebeu 401 sem conteúdo e sem cache. Os três módulos e o atalho de retomada conservaram o destino no login. Na sessão administrativa em modo Usuário, o navegador interno mostrou o título sem ponto, “Salvo na conta” e depois “Continuar no módulo 1”. O retorno abriu o mesmo módulo a 0%. A consulta de leitura confirmou a gravação inicial sem dados identificáveis. As interações e a mudança de largura ficaram na conta de teste.
- Para uma reversão autorizada, reconfirmar a revisão ativa e usar `Apogee-progresso-e90ab9e.sh --reverter`. O checkout anterior é `/opt/apogee-site/releases/disponibilidade-941ebabd55`, imagem `sha256:f5e66feaf0bdd2904dd7f9c7ed312432123a6b615480b12bb5780bfae7ae052c`. A versão anterior ignora a nova tabela, que deve ser preservada com o progresso dos membros.

## 16/12/2026 · Barras de progresso na Trilha de Implementação

Às 15h04min29s de Brasília, a publicação da revisão `f91575619e776ca513744e79f3d95173608dc061`, árvore `7e0e9c2cc2153a5b75d41759dde9d653b9f17d77`, terminou em `/opt/apogee-site/releases/barras-f91575619e` com a imagem `sha256:f16ec02abfb4bef753c702f1d0e4f36ebc46e8770dd71362656f77bc38c45169`.

- O [índice da trilha](https://www.apogee.community/membros/trilha/implementacao) mostra o percentual do curso disponível e a contagem de módulos concluídos. A lista do capítulo 2 detalha os três módulos. Na leitura, a barra fixa mostra o percentual daquele módulo e o total do curso. As barras usam os registros da conta já existentes. Projeto e NF continuam em prévia administrativa.
- Por meio da fila do Mac, `node --test --test-concurrency=1 --test-reporter=spec` aprovou os 106 testes de membros, navegação, acesso, cobrança simulada, aulas, progresso e isolamento, sem exclusões. A lista de rotas do teste passou a incluir o endpoint de progresso presente na base. ESLint, TypeScript, compilação Next.js com webpack e `git diff --check` passaram. `python3 -B scripts/check-design.py` manteve os cinco achados conhecidos.
- `validar-barras.mjs` usou contas fictícias e PostgreSQL temporário. Um módulo completo e outro a 76% resultaram em 59% do curso. O teste identificou uma falsa leitura provocada pela mudança da largura da janela. Após a correção, 320, 390, 768 e 1366 px preservaram o mesmo avanço. A conclusão dos três módulos marcou 100% e reabrir o terceiro marcou 98% no total. A conta gratuita permaneceu sem acesso e outra conta autorizada começou em 0%. A prévia local não inclui notificações. Após reiniciar a prévia, `contraste-barras.mjs` confirmou os 98% salvos e o contraste do título sobre o fundo da página carregada em 320 px nos temas claro e escuro.
- `publicar-barras.sh --verificar` conferiu a revisão anterior e as condições de reversão. `--publicar` enviou por Git a referência `refs/apogee-releases/barras-f91575619e776ca513744e79f3d95173608dc061` à VPS. Após `docker compose build web`, verificamos a imagem isolada e recriamos apenas o serviço web. Não houve migração ou ajuste nas regras de acesso, de cobrança ou na API. A imagem passou em 33 rotas isoladas e recusou com 403 uma gravação sem origem. A sessão administrativa no domínio oficial mostrou a barra do curso no índice, os três indicadores com a mesma largura no capítulo 2 e a barra fixa ao retomar o módulo 1, com “Salvo na conta”. Nenhum módulo foi marcado como concluído em produção. O web ficou saudável sem reinicializações. Os IDs e imagens dos outros 25 contêineres foram preservados.
- Para reverter com autorização, reconfirmar a revisão ativa e usar `publicar-barras.sh --reverter` sob os bloqueios da VPS. A revisão anterior é `e90ab9e32d609d29f2d8a2e1da4e9580e2709d2b`, checkout `/opt/apogee-site/releases/progresso-e90ab9e32d`, imagem `sha256:c5981a5ef96d296fec24a1a519d24c43087a04fe725c860b0a72405d7af96057`. Preservar a tabela de progresso.

## 16/12/2026 · Retomada direta na Trilha de Implementação

Às 15h58min07s de Brasília, a publicação da revisão `f135713e1836c23ccfe08a8deea327bb35a49ba4`, árvore `546f99abbd4dcbd2da55d7c17a2fc578fe79b37e`, terminou em `/opt/apogee-site/releases/retomada-f135713e18` com a imagem `sha256:ac82bfcab5efac8b488a85b402247ccea885fc995473966f7cf9a5c8eb97f47a`.

- O [índice da trilha](https://www.apogee.community/membros/trilha/implementacao) mostra “Continuar de onde parou” ao lado da barra de Equipe IA quando a conta tem acesso e já iniciou o curso. O título continua abrindo a lista. O servidor consulta a posição mais recente no momento do clique em `?modulo=equipe`, inclusive se outra sessão tiver mudado de módulo desde a abertura do índice. Removemos o fragmento `#modulo` dos links de retomada porque o navegador podia voltar ao título depois da restauração.
- Na fila do Mac passaram ESLint, 106 testes sem exclusões, TypeScript e a compilação do Next.js. A verificação de design manteve os cinco achados conhecidos. `git diff --check` passou.
- Com contas fictícias e PostgreSQL temporário, `validar-retomada.mjs` confirmou a volta a 47,4% da leitura no módulo 2 com 72% de avanço preservado em 320, 390, 768 e 1366 px. Confirmou também a mudança de sessão com o índice já aberto, a volta a 57,2% no módulo 1 e a 64,3% no módulo 3, a navegação por teclado, o isolamento entre contas e o bloqueio sem plano. A prévia local não inclui notificações.
- `publicar-retomada.sh --verificar` conferiu a revisão anterior e a reversão. A publicação por Git na referência `refs/apogee-releases/retomada-f135713e1836c23ccfe08a8deea327bb35a49ba4` da VPS atualizou apenas o serviço `web`, sem migração, alteração da API ou das regras de cobrança e acesso. A imagem passou nos testes de 33 rotas em isolamento e recusou a gravação sem origem. No domínio oficial, a sessão administrativa em modo usuário mostrou o botão separado do título e abriu diretamente o módulo 1, com a mesma posição inicial e “Salvo na conta”. Nenhum módulo foi marcado como concluído em produção. O serviço ficou saudável e sem reinicializações. Os IDs e as imagens dos outros 25 contêineres foram preservados.
- Para reverter com autorização, conferir a revisão ativa e usar `publicar-retomada.sh --reverter` sob os bloqueios da VPS. A revisão anterior é `f91575619e776ca513744e79f3d95173608dc061`, checkout `/opt/apogee-site/releases/barras-f91575619e`, imagem `sha256:f16ec02abfb4bef753c702f1d0e4f36ebc46e8770dd71362656f77bc38c45169`. Preservar os registros de progresso existentes.

## 16/12/2026 · Compra avulsa do Capítulo 2 por R$ 97

Revisão `d7325f09a4ba223b3e69f0df5e857a47650f27d5`, árvore `996f630663f61266f4ce0d571d6a548dade9fd68`, imagem `sha256:e849c58c484b6b4d7349c18017e58c0a310541a7db1862ab196a0d543f916b69`. O checkout da VPS fica em `/opt/apogee-site/releases/curso97-d7325f09a4`.

- A versão preserva o download do Grok Bot, o progresso por conta e a base de SEO. No Mac, 89 testes focados e 27 de cobrança passaram em série. ESLint, TypeScript, compilação do Next e a verificação de design passaram sem novos achados. Em modo de teste, cartão e Pix passaram pela compra, confirmação, vínculo, retomada em outra sessão e reembolso integral. Detalhes em [produtos avulsos](produtos-avulsos.md).
- Após a conferência dos checkouts limpos, SHA, saúde e imagem de reversão, `git push apogee-vps:/opt/apogee-site/repo HEAD:refs/apogee-releases/curso97-d7325f09a4ba223b3e69f0df5e857a47650f27d5` enviou somente a referência autorizada. Sob os bloqueios da VPS, `git worktree add --detach`, `docker compose config -q` e `docker compose build web` preservaram os dois arquivos de composição, inclusive o álbum de eventos. O teste em rede isolada respondeu 200 na oferta, cadastro, login e início, com 307 para autenticação na sala e na trilha. `docker compose up -d --no-build --no-deps --force-recreate web` trocou somente o site. Serviço saudável com zero reinícios. Sem migração, mudança de DNS ou Caddy.
- A primeira conferência do domínio oficial mostrou R$ 97,00 e nenhum link de checkout. A configuração de pagamento ficou desligada durante o ensaio de entrega. O produto da Apogee já existia e recebeu o preço padrão único de 9700 centavos em BRL, sem Stripe Tax. A chave do site permitiu consultar um link com produto expandido. O webhook da conta estava habilitado para pagamentos, estorno e disputas.
- Às 17h48 de Brasília, um ensaio do modelo de compra com conta nova, marcado como teste, utilizou a função de envio da revisão publicada com o provedor e o remetente oficiais. O Gmail confirmou a mensagem na caixa de entrada com SPF, DKIM e DMARC aprovados. Os dois links recebidos conservaram a sala como destino. A imagem em rede isolada também mostrou as instruções específicas de cadastro e login com a configuração do curso. O ensaio de entrega não criou compra, conta ou direito de acesso. O segundo e-mail, de confirmação do cadastro, foi validado apenas com captura local no teste anterior.
- A versão anterior é `8fae662a7179521f04197ece60a0b4392808b853` em `/opt/apogee-site/releases/download-8fae662a71`, imagem `sha256:d2855bad4310d424a888a1e8e4b11be44aa0c01e9c5248e95a412bc716d5e45c`. Antes de uma reversão, pausar novas vendas, conferir compras pendentes e proteger o acesso de quem já pagou. A versão anterior usa o preço antigo e não libera os três módulos para a compra avulsa. Para pausar só a venda, desligar a abertura, desativar o link e manter os identificadores e o webhook.

### Abertura e conferência complementar de 16/12/2026

Às 17h55 de Brasília, a oferta foi aberta a R$ 97,00 em pagamento único. A revisão ativa permaneceu `d7325f09a4ba223b3e69f0df5e857a47650f27d5`. A frente de oferta adotou a mesma grafia “Adquirir treinamento Grok Bot” e a mesma implementação de produção. A referência de preparação `54488ef` não foi ativada. O aplicativo do merge `5ca8c81` é idêntico à revisão ativa.

- A conferência adicional do e-mail foi realizada com uma compra da Stripe de teste, banco isolado e entrega real ao Gmail do responsável. O comprovante e a confirmação de cadastro chegaram à caixa de entrada. Comparamos os resumos SHA-256 dos três links com os exercitados no Chrome. O cadastro e a confirmação liberaram a sala, o link do comprovante retomou o módulo 2 e o reembolso integral revogou o acesso. O link da simulação foi desativado. A prova do domínio oficial também passou com os dois endereços de produção. Não fizemos uma compra real.
- As duas frentes criaram links em uma janela curta. Desativamos o duplicado antes de divulgá-lo e confirmamos no histórico daquele link que não houve sessão nem pagamento. Na API Stripe, a consulta de Payment Links e a leitura com `line_items.data.price.product` confirmaram um único link ativo para o produto. Conferimos um item de 9700 centavos, BRL, quantidade fixa, cartão e Pix, sem desconto nem Stripe Tax e com retorno à sala do aluno.
- A conferência de `docker inspect apogee-site-web-1` e das configurações em memória confirmou a revisão publicada, os três identificadores, vendas habilitadas, webhook, e-mail e origem oficial. Às 17h57, o contêiner estava saudável, sem reinícios e sem alertas específicos de checkout ou envio. `node scripts/course-purchase-migrate.mjs --check` retornou sem alteração ou pendência.
- Os 62 testes focados, o lint e a verificação de design passaram novamente. No Chrome, os três botões da [oferta pública](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia) apontaram ao mesmo [checkout publicado](https://buy.stripe.com/9B66oG4ShdGPdJubrpbQY02). Conferimos a oferta de 320 a 1440 px nos dois temas. Abrimos o pagamento sem inserir dados. O cadastro e a entrada mantiveram o destino da sala. Não há dados pessoais nem links de verificação neste registro.

## 16/12/2026 · Card de preço e rodapé do Grok Bot

Às 18h24 de Brasília, entrou em produção a revisão `738d563e957e46868fc19969781150fa07630595`, árvore `891aca14416d83c8736ef0898fdb192b15396037`, imagem `sha256:9d6005716f59bc015717cd44710ba618a0f64d46e86e3876baf1732354ad254b`. Diretório da versão em `/opt/apogee-site/releases/card-grok-738d563e95`. As alterações de aplicação se limitam a sete arquivos da oferta e de testes. O checkout, o catálogo, os e-mails, o banco e a configuração privada foram preservados.

- No Mac passaram os 62 testes focados, o lint e o build. O verificador de design não apontou novos problemas. A oferta foi exercitada no Chrome em oito larguras de 320 a 1440 px, em temas claro e escuro.
- O envio por Git à VPS usou `refs/apogee-releases/card-grok-738d563e957e46868fc19969781150fa07630595`. Sob os dois bloqueios de publicação, conferimos a revisão ativa, a imagem anterior, a árvore recebida, os diretórios limpos e a configuração do Compose com o complemento de fotos. Executamos `config -q` e `build web`. A imagem isolada sem rede externa passou a verificação de oito rotas com dados fictícios, incluindo os redirecionamentos das áreas restritas.
- O comando `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` atualizou somente o site. Confirmamos a saúde, o hash da configuração, a imagem e zero reinícios, com os outros 25 serviços preservados.
- Na [página pública](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia), o Chrome confirmou a retirada dos textos e da prévia, os quatro itens da oferta, o selo do rodapé e os três links de compra nas verificações de produção. As 16 combinações de tela e tema passaram, assim como a navegação por teclado. O contraste mínimo medido nos botões em repouso foi de 9,83 para 1. O botão do card abriu o pagamento de R$ 97,00 com Pix e cartão, sem envio de dados ou cobrança. Às 18h25, vendas, e-mail e webhook continuavam habilitados, sem alertas de checkout ou envio.
- Para reverter o visual, conferir sob os mesmos bloqueios a versão ativa e a configuração. Usar o mesmo comando de ativação apenas para web com a revisão anterior `d7325f09a4ba223b3e69f0df5e857a47650f27d5`, diretório `/opt/apogee-site/releases/curso97-d7325f09a4` e imagem `sha256:e849c58c484b6b4d7349c18017e58c0a310541a7db1862ab196a0d543f916b69`. Manter a configuração atual de venda e verificar novamente o checkout e a saúde.

## 16/12/2026 · Ativação da medição consentida do Grok Bot

Às 19h43 de Brasília, a revisão `ba30be229b928e1ba7e42d66a7bbe84626a8d217`, árvore `340667dc3de319c9eab02e136b6227b9442d2cab`, imagem `sha256:92505d1db623221b9bc51bd5a1f696120025afe5bdd7ca098df67a9db8d157d5` entrou em produção em `/opt/apogee-site/releases/medicao-grok-ba30be229b`. O responsável autorizou a migração de banco, publicação, ativação e testes. A configuração geral de medição já estava ativa.

- Envio por Git ao repositório da VPS pela referência `refs/apogee-releases/medicao-grok-ba30be229b928e1ba7e42d66a7bbe84626a8d217`. Confirmados diretórios limpos, revisão, imagem de reversão, relação de ancestralidade, árvore, saúde e hash do Compose com o complemento de fotos. Sob os dois bloqueios, `config -q`, `build web` e teste da imagem sem rede externa passaram nas oito rotas, incluindo a oferta e as áreas privadas.
- Conferidos o arquivo diário com `gzip -t`, o proprietário e as permissões da tabela e a cópia anterior à migração com `pg_dump --format=custom --table=public.apogee_behavior_daily`, `pg_restore` em leitura e `sha256sum -c`. A pasta privada de recuperação na VPS é `/opt/apogee-site/deploy-backups/medicao-grok-ba30be229b-uKDmoFfk`. Não exportar o conteúdo nem divulgar os arquivos de configuração.
- Apenas `make-it-fly-current/sql/behavior-grok-offer.sql` foi aplicada pelo psql com ON_ERROR_STOP no papel da aplicação. SHA-256 `1fa1d206a8ad9e4bbbfe4bcdb754ee215c5bbb1dd68f3c72b93dae679cd709b6`. Foram conferidas as restrições originais, as novas regras e a preservação da quantidade de linhas e da soma antes do commit. Sem mudanças de permissões ou inclusão de campos.
- O comparativo da configuração efetiva confirmou somente a adição de `APOGEE_GROK_BEHAVIOR_ENABLED=true`. O comando `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` recriou apenas o site. Os outros 25 serviços foram preservados. Às 19h50 o web estava saudável sem reinícios, com vendas e envios habilitados e zero avisos específicos de checkout ou e-mail.
- No domínio oficial, o Chrome confirmou o bloqueio antes da permissão, após recusa e revogação, com DNT e GPC. Os envios do coletor não continham Cookie ou Referer. Os três botões abriram o checkout de R$ 97 com cartão e Pix sem envio de dados ou cobrança. As [contagens técnicas e a conferência do painel](medicao-grok-bot.md) estão documentadas.
- Para uma pausa autorizada, desligar somente a medição da oferta e atualizar web. Se for necessário reverter a versão, validar a configuração e usar o mesmo procedimento sob bloqueios com a revisão `738d563e957e46868fc19969781150fa07630595` em `/opt/apogee-site/releases/card-grok-738d563e95`, imagem `sha256:9d6005716f59bc015717cd44710ba618a0f64d46e86e3876baf1732354ad254b`. Preservar os agregados e as restrições ampliadas. Evitar restaurar uma configuração antiga sobre alterações posteriores.

### 16/12/2026 às 20h18 de Brasília — retirada dos eventos de teste do Grok Bot

- Com os bloqueios de publicação ativos, foi criada e verificada a cópia privada de `apogee_behavior_daily` em `excluir-testes-20261216-1945` na pasta de recuperação da medição. Os arquivos de cópia e de registro passaram na verificação SHA-256 após a operação.
- O ajuste em uma transação se restringiu a `grok_offer` em 16/12/2026. Foram removidos 25 contadores exclusivos dos testes e descontada uma ocorrência de cada um dos 11 contadores compartilhados. A verificação por chave preservou os demais incrementos. O [painel conferido](medicao-grok-bot.md) refletiu a mudança sem nova publicação.
- O ajuste foi concluído. Não reaplicar a subtração nem restaurar a tabela inteira sobre tráfego posterior. A coleta permanece ativa.

### 16/12/2026 às 21h07 de Brasília — oferta final e escopo das métricas do Grok Bot

- Após revisão e autorização, a página passou a mostrar o preço e o único botão de compra no card depois das dúvidas. A área do curso e o total do site têm rótulos distintos. Os eventos do topo e da abertura permanecem no histórico. O arquivo local do mapa foi substituído por um atalho para o painel autenticado.
- Na fila local, passaram os 43 testes indicados em [medição](medicao-grok-bot.md), `npm run build`, ESLint dos oito arquivos, `python3 -B scripts/check-design.py` (cinco achados conhecidos, zero novos e zero erros de tokens) e `node scripts/test-grok-behavior-browser.mjs` no Chrome com PostgreSQL isolado. Verificados consentimento, telas de 320 a 1440 px, teclado, acesso de assinantes e contagens com checkout local.
- `git push apogee-vps:/opt/apogee-site/repo 866cc881b7437383608cf24df1a634ac3f32e0ff:refs/apogee-releases/grok-final-866cc881b7437383608cf24df1a634ac3f32e0ff`. Diretório `/opt/apogee-site/releases/grok-final-866cc881b7`, imagem `sha256:28fd72864b8c4efc9d2416b0402ad5e2493780acdbe63c68563c033d2919af6e`. Sob os bloqueios de publicação, conferidos diretórios limpos, SHA, árvore, ancestralidade, imagem, saúde, configuração, `config -q` e `build web` com o complemento de fotos. O primeiro teste de imagem parou por sintaxe no verificador antes da troca. Após corrigir o verificador, a imagem isolada passou nas oito rotas com catálogo local.
- `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` recriou apenas web. Saúde confirmada, zero reinícios e outros 25 serviços preservados. Sem migração, mudanças de configuração ou de preço. Para reversão autorizada usar a mesma rotina com `ba30be229b928e1ba7e42d66a7bbe84626a8d217` em `/opt/apogee-site/releases/medicao-grok-ba30be229b`, imagem `sha256:92505d1db623221b9bc51bd5a1f696120025afe5bdd7ca098df67a9db8d157d5`.
- Em produção, o curl do macOS validou HTTPS e HTTP 200 no domínio oficial com perfis de celular e computador. O HTML confirmou a ordem do preço, botão, destino do link, acesso do assinante e selo. Nenhum evento de teste enviado à produção nem cobrança iniciada. Às 21h08, a consulta somente leitura mostrou 8 visualizações do curso e 2.418 do site em 30 dias. O Chrome autenticado confirmou os rótulos e os dois totais. A data agrega ambas as versões da oferta. Um clique não prova pagamento.

### 18/12/2026 — Trilha de Implementação, capítulo 2

- Antes da mudança, a revisão `866cc881b7437383608cf24df1a634ac3f32e0ff` foi a origem do arquivo ZIP dos três módulos. O ZIP foi conferido contra o Git e o HTML offline foi testado no Chrome. O site mantém a versão anterior dos exercícios em **Materiais complementares**, com as permissões e o histórico anteriores.
- Às 07h19 de Brasília foi ativada a revisão `4c847ed3a84acc7606ae46a262f3fca755a26897`, em `/opt/apogee-site/releases/capitulo2-4c847ed3a8`, imagem `sha256:54324fc2fff5ed3c5d32a0372eb2d4a223b5198d5973cd486fd57fddad2cdc8e`. A primeira versão recebeu ajustes de animação e retomada. Um teste local de carregamento por partes não chegou à VPS.
- Às 08h57 de Brasília, a revisão `6430741ffe64d326bbe2b4fc561cdc5b1b90bfb2` ativou o arquivo 3 enviado depois pelo responsável. Diretório `/opt/apogee-site/releases/capitulo2-6430741ffe`, imagem `sha256:d39d18df7c8600511ac270cd2f56fdcbfa0c239210ae3b37e473b9b3c1dfa61e`. O arquivo de 8.770.579 bytes tem SHA-256 `2f309c99d6e2c2355d0a6171239351fddf75e925d74e6795be16911b4715509d`. A comparação binária e o teste HTTP autenticado conferiram a identidade com o original. O espaço em branco na linha 661 foi mantido como no arquivo enviado. A validação de espaços finais foi dispensada apenas para esse HTML. A configuração de enquadramento permite somente a própria origem com sandbox no caminho privado e parâmetro `exibir=1`.
- A versão 3 preserva as animações originais e abre na capa. Não há troca de posição de leitura entre o documento e o site. A conclusão manual e a retomada dos cadernos continuam disponíveis. Em 320 px, o conteúdo original excede a largura do leitor. O tamanho do arquivo pode aumentar a espera em redes lentas.
- Na fila local passaram `node --test --test-concurrency=1` nos grupos de experiência, progresso, apresentação, cursos e vendas (51 testes), `npm run lint` nos arquivos afetados, `APOGEE_LOCAL_PREVIEW=1 npm run build` e `python3 -B scripts/check-design.py` (5 achados conhecidos, nenhum novo). Em Chrome com banco isolado foram testados anônimo, membro gratuito, administrador, compra, estorno e assinatura. Conferidos tela cheia, conclusão, navegação e acesso ao acervo. As animações da capa, contador, linha do tempo, galeria e referências foram verificadas em 1440 e 390 px.
- Em cada entrega foram usados `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/capitulo2-$SHA` e `git worktree add --detach` na VPS. Sob os dois bloqueios, conferidos árvore, arquivos, configuração e volumes. Com os arquivos Compose de site e fotos, executados `build web`, teste descartável da imagem sem rede e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Sem migração, mudança de configuração externa ou alteração da oferta.
- Às 08h58 o web estava saudável, com zero reinícios e o SHA-256 do HTML conferido no contêiner em execução. Os demais 25 serviços permaneceram intactos. No domínio oficial, capítulo, URL antiga e materiais sem login retornaram 307 para a entrada, o HTML protegido retornou 401 com corpo vazio e o caminho público 404. Home e página do produto retornaram 200, com texto da oferta idêntico. A sessão autenticada exibiu a capa, o cronograma, os casos de uso, a implementação e as referências.
- Para uma reversão autorizada, conferir o SHA e a configuração ativa sob os mesmos bloqueios e repetir o comando de ativação apenas para web com o diretório e imagem de `4c847ed` indicados acima. Para voltar à versão anterior às duas publicações, a origem é `/opt/apogee-site/releases/grok-final-866cc881b7`, imagem `sha256:28fd72864b8c4efc9d2416b0402ad5e2493780acdbe63c68563c033d2919af6e`. Preservar banco, configuração da VPS e arquivos dos alunos.

### 18/12/2026 às 09h50 de Brasília — projeção do capítulo 2 e acesso durante o evento

- O capítulo ganhou leitura ampliada e 35 slides gerados sobre o arquivo 3, preservado byte a byte. O botão QR permite acompanhar a apresentação no celular de forma independente. O convite dá acesso à apresentação até o fim de 18/12/2026 no horário de Brasília. Consulte [os controles e limites do convite](trilha-equipe-ia.md#mesas-do-evento-de-1812).
- Passaram 52 testes locais, lint nos arquivos afetados e o build de produção. O verificador de design indicou os cinco achados conhecidos e nenhum novo. Com Chrome e banco isolado foram verificados acesso por perfil, conclusão e retomada dos materiais, animações, troca entre modos, tela cheia, QR, navegação e dimensões de celular e de projeção. O leitor de QR Code do macOS confirmou o mesmo endereço no telão simulado, no PNG e nos quatro cartões renderizados do PDF.
- `git push apogee-vps:/opt/apogee-site/repo 716f1f2cc0d55cf00acf0e8844205d674ac7a8a5:refs/apogee-releases/capitulo2-716f1f2cc0d55cf00acf0e8844205d674ac7a8a5`. Diretório `/opt/apogee-site/releases/capitulo2-716f1f2cc0`, imagem `sha256:2f61b9e18534caba55aff7b508a2e232bc7d6cbaf0990545b0b391a41339f203`. Sob os bloqueios do site, confirmadas revisão anterior, árvore, configuração e volumes. Com os arquivos Compose do site e de fotos, `build web`, verificação da imagem sem rede e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Sem migração. Outros 25 serviços preservados.
- Em produção, serviço saudável com zero reinícios e hashes do HTML original e do visor conferidos. O endereço de convidado retornou 200 sem sessão, sem armazenamento e com bloqueio de indexação. Convite inválido e caminhos públicos dos arquivos retornaram 404. Sem login, os endereços de membros encaminharam à entrada e a API respondeu 401 com corpo vazio. A página inicial e a oferta responderam 200, com o mesmo texto da oferta anterior. No Chrome sem sessão, a página de convidados mostrou 35 slides e carregou as 54 imagens em uma simulação de celular. A validação autenticada ocorreu no ambiente isolado para preservar a projeção em andamento.
- Para reverter com autorização, validar de novo o serviço ativo sob os mesmos bloqueios e usar o comando de ativação apenas do web com a revisão `6430741ffe64d326bbe2b4fc561cdc5b1b90bfb2` e o diretório `/opt/apogee-site/releases/capitulo2-6430741ffe` com a imagem identificada no registro das 08h57. Essa troca também retira o convite das mesas do ar.

### 18/12/2026 às 09h59 de Brasília — espaçamento da leitura contínua

- A revisão `f7bd16fcb90c47279da0101ee5a8e3b9e04e6132` reduz de 160 para 116 px o intervalo vertical entre blocos e de 68 para 50 px a margem superior das subseções. A comparação em Chrome a 1920 × 1024 mostrou redução total de 486 px, mesma largura útil, mesma fonte dos cartões de viagem e posição idêntica desses cartões no slide 21. Conferidos os 35 itens do seletor, abertura do QR, alternância de modos e larguras de 288 a 1920 px.
- `git push apogee-vps:/opt/apogee-site/repo f7bd16fcb90c47279da0101ee5a8e3b9e04e6132:refs/apogee-releases/capitulo2-f7bd16fcb90c47279da0101ee5a8e3b9e04e6132`. Diretório `/opt/apogee-site/releases/capitulo2-f7bd16fcb9`, imagem `sha256:016dd6f01615d570a7eb1c56e0802e17786422bdce1cc4e1614404ca648ccab7`. Sob os mesmos bloqueios, conferidos árvore, versão anterior, configuração e volumes. Executados `build web`, testes isolados de acesso e espaçamento e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Sem migrações. Demais 25 serviços preservados.
- Em produção, web saudável, zero reinícios e hashes do visor e do HTML original validados. O endereço das mesas retornou exatamente o conteúdo esperado, sem QR incorporado ao leitor de convidados. Confirmados os controles de acesso e o mesmo texto da oferta. Para reversão autorizada, reconferir o serviço ativo e usar a ativação do web com o diretório e a imagem da revisão `716f1f2cc0d55cf00acf0e8844205d674ac7a8a5` identificados no registro anterior.

### 18/12/2026 — capítulo 2 e acesso à apresentação do evento

- Às 10h10 de Brasília, a revisão `0da930d29f43925e2b054ab4b4ec2cfec37fffa7` identificou o capítulo como **Conteúdo Out of Office** no índice, na apresentação e no atalho da área de membros. Imagem `sha256:0c90d35ffe036bdb7da9edd48273ec65d00f946b44de8906722df2a068f38f07` no diretório `/opt/apogee-site/releases/capitulo2-0da930d29f`. O nome comercial e o conteúdo dos cadernos foram preservados. Verificados os 52 testes, o build, o lint, o design e a navegação por teclado no Chrome com banco local em 1920 e 390 px. O convite ainda funcionava sem sessão nessa revisão.
- Às 10h16, a revisão `4fafae9c942d13347191be0595c7bb2ec29070ee` passou a exigir uma conta Apogee para o mesmo convite e manteve a abertura do apresentador na capa, com o QR uma tela acima. Diretório `/opt/apogee-site/releases/capitulo2-4fafae9c94`, imagem `sha256:c007e6d53c4ac2c2cbee8a80eb687e2f166d819e9b3bc3d90e411b6d054998c6`. O leitor do Mac confirmou o mesmo endereço no QR projetado, no PNG e nos quatro cartões. A abertura na capa e o acesso ao QR foram validados em larguras de 1920, 1122 e 390 px.
- Em ambas, `git push apogee-vps:/opt/apogee-site/repo ${sha}:refs/apogee-releases/capitulo2-${sha}`. Sob os bloqueios do site, verificados revisão anterior, árvore, configuração, volumes e imagem. Executados `build web`, teste isolado da imagem e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Sem migrações. Os demais 25 serviços foram preservados.
- No ambiente isolado, passaram 19 testes de apresentação e experiência do membro, lint, build e a jornada de criar conta gratuita, sair, entrar de novo e voltar à apresentação. Verificados também os perfis de aluno, comprador, reembolsado e administrador, sem contas ou mensagens reais.
- No domínio oficial, o convite sem sessão retornou 307 com corpo vazio. Os formulários de entrada e cadastro preservaram o destino para a apresentação. Na mesma sessão anônima, 20 endereços de membros exigiram login, sete leituras privadas retornaram 401 sem conteúdo e os quatro caminhos de arquivos e um convite inválido responderam 404. Web saudável, sem reinícios. O HTML de origem permaneceu intacto.
- Para uma reversão autorizada, conferir novamente o serviço ativo e a configuração sob os mesmos bloqueios. Antes do vencimento, voltar à imagem das 10h10 reabre o convite sem login. Para preservar a exigência de conta, manter a verificação de sessão na revisão de correção a ser ativada.

### 18/12/2026 às 13h21 de Brasília — acesso ao Big Boss dentro da apresentação

- O passo 2 de Implementação prática, também no slide 32, agora abre o Big Boss em outra aba. O QR deixou de ocupar uma tela acima da capa e segue disponível sob demanda no visor do membro. As regras de conta e validade do evento permanecem as da revisão das 10h16.
- Em ambiente isolado passaram 19 testes, lint do teste alterado e o verificador de design (nenhum achado novo). No Chrome, testados criação de conta e login, direitos de acesso, abertura na capa, QR manual e botão de nova aba nos modos contínuo e slides. O destino do clique foi interceptado localmente e a resposta HTTPS do endereço externo foi verificada à parte, sem ativação do bot.
- `git push apogee-vps:/opt/apogee-site/repo e055be6deed33b3d29fd8a895ebbd65f98284851:refs/apogee-releases/capitulo2-e055be6deed33b3d29fd8a895ebbd65f98284851`. Diretório `/opt/apogee-site/releases/capitulo2-e055be6dee`, imagem `sha256:7f9c308cf941d2ae6818863fba20f866464dd453fdef7dd89d987487cbf06964`. Sob os bloqueios de publicação, validação da revisão ativa, árvore, configuração e volumes, `build web`, teste da imagem sem rede e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Web saudável, sem reinícios nem migração, demais 25 serviços preservados.
- No domínio oficial, verificados o redirecionamento do convite para login, o retorno indicado nos dois formulários e a proteção das páginas e arquivos privados. No contêiner ativo foram confirmados o endereço do botão, o QR manual e os hashes do visor e do HTML original. Para uma reversão autorizada, conferir a revisão em uso e repetir a ativação apenas do web com a revisão `4fafae9c942d13347191be0595c7bb2ec29070ee` e a imagem indicadas no registro das 10h16.

### 18/12/2026 às 13h42 de Brasília — curso guiado com trechos do evento

- A revisão `f8391ae3532cc3c945c987fe8a72a0ef212f3f0d` restaurou o título **Crie sua equipe de funcionários IA**. A primeira versão do curso guiado reuniu slides e práticas dos três módulos. Durante a construção da imagem, o responsável pediu para concentrar a sequência no setup. Essa revisão intermediária terminou a ativação em andamento.
- Validação antes da troca com `git diff --check`, verificador visual sem novos achados, lint, build e 52 testes aprovados. No Chrome com dados sintéticos, confirmados 16, 2 e 12 slides por módulo, 40 práticas, 27 agentes, retomada, apresentação completa, leitura, cadastro, login e restrições. Link do bot testado com navegação interceptada, sem ações externas.
- `git push apogee-vps:/opt/apogee-site/repo f8391ae3532cc3c945c987fe8a72a0ef212f3f0d:refs/apogee-releases/capitulo2-f8391ae3532cc3c945c987fe8a72a0ef212f3f0d`. Diretório `/opt/apogee-site/releases/capitulo2-f8391ae353`, imagem `sha256:c3bd2783dbed8f768c888bd1f2a49a706b04f2f6a13274c1399683d2031bf009`. Com os bloqueios de publicação, verificados revisão em uso, árvore, configuração e volumes. Executados `build web`, teste da imagem sem rede e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Web saudável e sem reinícios. Os outros 25 serviços foram preservados.
- No domínio oficial, o convite exigiu conta e preservou o destino nos dois formulários. As 21 páginas exigiram login, 7 rotas privadas negaram acesso e os 4 arquivos internos ficaram fora da área pública. Conferidos os hashes e o código compilado no contêiner ativo. Para reversão autorizada, conferir a revisão ativa e repetir a ativação só do web com a revisão e a imagem das 13h21.

### 18/12/2026 às 13h53 de Brasília — capítulo 2 focado na configuração do Grok Bot

- O curso agora mostra instalação, configuração e validação em nove passos. Leitura e slides usam o mesmo roteiro. Os casos de uso ficam fora dos três modos. Os cadernos seguem na área privada da compra avulsa. O evento permanece separado com os 35 slides e as regras do convite de 18/12. As marcações do setup são independentes dos cadernos e da apresentação anterior. Nenhuma migração foi necessária.
- Validação local com `git diff --check`, `python3 -B scripts/check-design.py` (cinco achados conhecidos, nenhum novo), `npm run lint` nos arquivos de código modificados, `npm run build` (69 páginas) e `node --test --test-concurrency=1` para experiência do membro, progresso, apresentação, cursos e vendas. Passaram os 53 testes. A fila do Mac serializou o trabalho.
- No Chrome com PostgreSQL isolado e contas sintéticas, conferidos os nove passos, URLs, cópia das instruções, progresso, retomada depois de concluir, telas de 320, 390, 1024 e 1440 px, teclado, tela cheia, leitura, slides e cadernos separados. Após corrigir a leitura do relógio interno, as 25 gravações retornaram 204. Validados cadastro e login no evento, restrições de conta gratuita, acesso anual, compra, estorno e administração. O teste interceptou a abertura do Big Boss e não alterou contas externas.
- `git push apogee-vps:/opt/apogee-site/repo 0f974893ab21b442fff436b7cf0c7b52f0361ad4:refs/apogee-releases/capitulo2-0f974893ab21b442fff436b7cf0c7b52f0361ad4`. Diretório `/opt/apogee-site/releases/capitulo2-0f974893ab` e imagem `sha256:557e9d29f655d11ddcc0fa77a88970439daeb56ebe0c8f68e21aed8178436f8f`. Sob os bloqueios do site e do serviço, verificados revisão e imagem anteriores, árvore, arquivos, configuração e volumes. Executados `build web`, verificação da imagem sem rede e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`.
- Após a troca, serviço saudável e sem reinícios. Os outros 25 serviços foram preservados. Confirmados os nove passos no código compilado do contêiner e os hashes do visor e da apresentação. No domínio oficial, 26 páginas exigiram login, 7 rotas privadas retornaram 401 e 4 arquivos internos e um convite inválido retornaram 404. O convite válido preservou o retorno à apresentação no login e no cadastro. A navegação autenticada foi testada no ambiente isolado.
- Para reversão autorizada, confirmar revisão ativa e configuração sob os mesmos bloqueios. Repetir a ativação do web com a revisão `f8391ae3532cc3c945c987fe8a72a0ef212f3f0d` e a imagem das 13h42. A versão anterior ignora a chave adicional de progresso do setup.

### 18/12/2026 às 15h26 de Brasília — fotos do Out of Office

- Revisão publicada `88b9ada8bcedcbf4edad012ed9361b149c890847`. Em `/membros/eventos`, o card do Out of Office abre `/membros/eventos/out-of-office` com **Abrir mídias do evento**. Às 22h o card passa para a seção de mídias. O álbum exige conta ativa Free ou Premium e permite salvar e baixar fotos sem prazo fixo. Não foi habilitada busca facial nesse evento.
- Antes de publicar, `git diff --check`, `python3 -B scripts/check-design.py` sem achados novos, lint e compilação de 69 páginas. Passaram 47 testes na integração inicial e 5 de regressão no ajuste final do botão. No Chrome local, conferidos quatro tamanhos, toque, teclado, login, bloqueio de conta, paginação, salvos por evento e por membro e integridade do download.
- Em `ssh apogee-vps`, conferidos saúde, imagem de retorno, revisões, checkouts limpos e configuração. `git push apogee-vps:/opt/apogee-site/repo 88b9ada8bcedcbf4edad012ed9361b149c890847:refs/apogee-releases/fotos-out-of-office-88b9ada8bcedcbf4edad012ed9361b149c890847`. Sob os bloqueios de publicação, `git worktree add --detach` em `/opt/apogee-site/releases/fotos-out-of-office-88b9ada8bc`. Mantidos os arquivos de ambiente e os dois arquivos Compose de site e eventos. Executados `config -q`, comparação do hash anterior, `build web` e 11 verificações em imagem isolada sem rede.
- O lote de 84 JPEGs (147.093.674 bytes) entrou via SSH em pasta temporária privada no volume de entrada somente leitura do worker. Conferência SHA-256 antes e depois, `python -B cli.py init out-of-office --no-expiry --authorization 20261218-ooo-membros-free-premium-download-sem-prazo-88b9ada` uma única vez e `python -B cli.py import out-of-office /input/<lote>`. Resultado de 84 originais e 84 miniaturas, zero erros, zero duplicatas, sem autorização de busca facial. O Codex manteve 280 fotos. A pasta de entrada temporária foi descartada pelo importador. As mídias ficam no serviço privado, fora do Git e da galeria pública.
- `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` ativou a imagem `sha256:c9f145c2ae5a715d813711d66e46a1b908a465232a8e1abc6c62c56be3a6263d`. Web e worker saudáveis, zero reinícios, outros 25 serviços preservados. O web conferiu as contagens, a expiração nula e pares de miniaturas e originais antes e depois. Sem migrações ou alterações de infraestrutura.
- O domínio redirecionou visitantes ao login preservando o álbum (307), bloqueou as rotas de fotos sem sessão (403) e manteve o consentimento facial indisponível para o evento (404). Na sessão autenticada do navegador interno, o botão abriu o álbum com 84 fotos, miniaturas carregadas, salvos e links de download. Não foi alterado nenhum salvo real.
- Para reversão autorizada, conferir a versão ativa e os bloqueios e reativar somente o web da revisão `0f974893ab21b442fff436b7cf0c7b52f0361ad4`, imagem `sha256:557e9d29f655d11ddcc0fa77a88970439daeb56ebe0c8f68e21aed8178436f8f`, em `/opt/apogee-site/releases/capitulo2-0f974893ab`. A versão anterior deixa de expor o novo álbum. Preservar o volume privado e os dados dos dois eventos.

### 19/12/2026 às 17h09 de Brasília — métricas agregadas de leitura e de botões

- Publicada a revisão `b1e820dbb5f0a3ae21f3045bf8f5380190d1f822`. O painel em `/admin/comportamento#acoes` compara seções, pausas, última seção observada e exibições e cliques de botões por período e dispositivo. As contagens representam eventos e leituras, sem identificar pessoas. A saída pode ficar sem registro se o envio for interrompido. Escopo e critérios em [Jornada de leitura e ações](jornada-20261219.md).
- Antes de publicar, passaram `git diff --check`, typecheck, lint, verificação de design, compilação de 70 páginas e ensaio em Chrome e PostgreSQL isolados. Passaram 125 de 126 testes selecionados. A falha de tipografia em `presentation-text` aponta traços longos preexistentes em dois arquivos intactos. O ensaio local registrou um aviso de autenticação sem falha das verificações de acesso. O instalador reportou 17 avisos no conjunto completo de dependências. Para o lockfile sem desenvolvimento, `npm audit --omit=dev --package-lock-only --ignore-scripts --audit-level=high` apontou um de severidade moderada. Dependências preservadas.
- Em `ssh apogee-vps`, conferidos os checkouts limpos, a revisão ativa, os hashes de configuração, a saúde e a imagem de retorno. Executado `git push apogee-vps:/opt/apogee-site/repo b1e820dbb5f0a3ae21f3045bf8f5380190d1f822:refs/apogee-releases/jornada-b1e820dbb5f0a3ae21f3045bf8f5380190d1f822`. Sob os bloqueios de publicação, `git worktree add --detach` em `/opt/apogee-site/releases/jornada-b1e820dbb5`, Compose de site e fotos, `config -q` e `build web`. Compilação confirmada pelo log da VPS e pela imagem. Passaram 11 verificações HTTP na imagem isolada.
- Com autorização específica para os totais, `pg_dump -Fc -t public.apogee_behavior_daily` em diretório privado `/opt/apogee-backups/jornada-agregada-20261219T200253Z-UERlMW`. Conferidos SHA-256, restauração e duas aplicações da migração em PostgreSQL 17 isolado. Na produção, executado somente `make-it-fly-current/sql/behavior-cta.sql` via `psql -X -v ON_ERROR_STOP=1` em transação com limite de espera de 5 s. Comparação integral com `EXCEPT ALL` preservou 2.800 linhas e 8.216 eventos. Uma variável ausente interrompeu o procedimento depois do commit do banco. Após nova conferência, a ativação prosseguiu sem repetir a migração.
- Preservada cópia privada da configuração anterior. Alterado apenas `APOGEE_CTA_ENABLED=true`. A coleta exige aceite no navegador. A jornada individual continua desligada e suas tabelas permanecem ausentes. Executado `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Imagem `sha256:54331f79f5b8a0983c038e15216270efefc6dfab3022d66b5114409ed5db3b19`, serviço saudável, zero reinícios. Conferidos os IDs e imagens dos outros 44 contêineres, volumes, certificados e redes.
- No domínio público, sete páginas responderam 200, cinco rotas protegidas redirecionaram ao login com 307 e os testes com DNT retornaram 204 para as duas rotas atuais e 410 para a antiga. No Chrome limpo, sem eventos antes do aceite ou após recusa. Após o aceite, conferidos home, comunidade e oferta em celular e desktop. Os 45 eventos do ensaio foram interceptados localmente. Nenhuma chamada de jornada individual. Consulta de leitura ao banco confirmou quatro eventos nas novas categorias até a conferência.
- Para reversão autorizada, conferir revisão e configuração sob os mesmos bloqueios. Repor apenas o estado anterior de `APOGEE_CTA_ENABLED` e reativar o web de `88b9ada8bcedcbf4edad012ed9361b149c890847` em `/opt/apogee-site/releases/fotos-out-of-office-88b9ada8bc`, imagem `sha256:c9f145c2ae5a715d813711d66e46a1b908a465232a8e1abc6c62c56be3a6263d`. Preservar as restrições ampliadas e os totais acumulados desde a migração.

## 21/12/2026 — Contraste e navegação da Apogee

- Site em `0d664fa7bc82394b4c786ee030add42ea23e7ac2` sobre `da285c347f3635c941179f2b275e4c4856d4cec7`. A revisão incorpora a nova home com aviso de medição discreto. A escolha geral de conta leva a `/comunidade#planos`. A entrada de quem já está conectado aponta para `/membros`. O cadastro preserva destinos específicos de compra e convite. Nenhuma alteração de preço, permissões, consentimento ou configuração de coleta.
- Painel do Radar em `e90ae8449ea55c523001f528ace8ad511d2f3205` sobre `02a588b29f2fec030f8ef44c673006a51651261a`. A alteração isolada mantém os serviços de descoberta e o agendamento nas versões ativas.
- Conferidos os 134 itens do inventário. `git diff --check` e `python3 -B scripts/check-design.py` sem novos achados. A checagem visual mantém cinco avisos anteriores. Testes locais em fila, 204 aprovados. Na revisão integrada, `node --test --test-concurrency=1` em 40 arquivos, 244 de 246 passaram na primeira execução. O ambiente sem o diretório irmão do Radar causou duas falhas por arquivo ausente. Repetido `tests/opportunities-access.test.mjs` com o Radar montado somente para leitura, 4 de 4 aprovados. Após o ajuste CSS final, 18 de 18 nas suítes de vendas, navegação, cabeçalho e acesso. Builds dos dois aplicativos passaram.
- Prévia privada em rede isolada com dados sintéticos e túnel SSH local. Apenas navegador interno, entre 320 e 1440 px ao longo da revisão. Testadas as opções de acesso, o cadastro, o retorno à comunidade, o perfil, as integrações, o Radar e a navegação administrativa. A cobertura visual é por fluxo e estado disponível. Não houve transação nem disparo de e-mail. Os materiais autenticados e os estados condicionais não foram percorridos integralmente.
- Inventário de imagens, revisões, volumes, ambiente e saúde. Antes da troca do painel, backup do Radar na VPS com `pg_dump -Fc` e `sha256sum -c`. A restauração inicial apontou ausência de papéis. Repetido `pg_restore --exit-on-error --no-owner --no-privileges` em PostgreSQL isolado e sem rede com perfis locais sem login, 28 tabelas. Banco ativo intacto.
- Via `ssh apogee-vps`, executados `git bundle verify`, `git fetch` do pacote, `git worktree add --detach` e `docker compose config -q`. Publicação com a mesma imagem validada por SHA, `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`, mantendo as sobreposições do álbum e do Firecrawl. Retorno pelas revisões anteriores acima com as mesmas sobreposições. Sem migração, alteração de DNS ou recriação dos demais serviços.
- Após a troca, os dois serviços ficaram saudáveis com as imagens conferidas por identificador, sem reinícios e sem troca dos demais contêineres. HTTP 200 em `/`, `/comunidade`, `/membros/entrar`, `/membros/cadastro?next=%2Fmembros`, `/oportunidades`, `/beneficios` e duas folhas de estilo. Conferidos o login e `/api/health` na rede interna do painel. No navegador interno, conferidos a home autenticada em 390 e 1366 px, o retorno por teclado a `/membros`, a ação do curso para conta com acesso e as opções da comunidade. Encerradas as quatro instâncias da prévia privada.

## 26/12/2026 — UX da Apogee e do Radar

- Revisão da prévia aprovada `00d9d4b87f80fcf3ddf7e28ec54808b5e53ad1fa`, sucessora de `b0ea5bf4c5d4a5ab64492cf0b03c9282828c0aa1`. Inclui a página inicial, o catálogo do Radar, as páginas públicas, o acesso, a área de membros e a administração. As artes e os componentes originais dos banners foram mantidos. A revisão inclui a validação de configuração de autenticação na partida do web. As mudanças de infraestrutura dos backups de membros estão fora desta ativação.
- Validação local em série descrita em [segunda etapa de UX](design/apogee-segunda-etapa-2026-12-26.md). Passaram 1.116 testes gerais e, após os últimos ajustes, 64 testes direcionados. ESLint sem erros e com quatro avisos anteriores. A comparação mediu 44 cenários em quatro larguras para cada versão. O build local com webpack gerou 70 páginas estáticas e o verificador examinou 3.712 arquivos de texto.
- Antes da publicação, `git status --short --branch`, `git diff --check b0ea5bf..HEAD`, `git merge-base --is-ancestor`, `git bundle create` e `git bundle verify`. Na VPS via `ssh apogee-vps`, conferimos a saúde, a imagem anterior disponível para reversão, os checkouts limpos, o modo dos arquivos privados e a correspondência de `docker compose config --hash web` com a configuração ativa. Transferência pelo pacote Git incremental com SHA-256 conferido, sem push. Sob bloqueios de publicação, usamos `git bundle verify`, `git fetch --no-tags` do pacote e `git worktree add --detach` em `/opt/apogee-site/releases/ux-apogee-00d9d4b87f`. O projeto `apogee-site` manteve `docker-compose.yml`, `event-photos.compose.yml` e os mesmos arquivos privados. Ambos os conjuntos passaram em `docker compose config -q`. O validador da nova versão aceitou a configuração ativa.
- `docker compose build web` gerou 70 de 70 páginas na VPS. O terminal SSH da compilação não devolveu o status final até a conferência. Em outra conexão, confirmamos a conclusão no log, o identificador gravado após o build, a revisão da imagem e o sucesso da execução. Imagem validada e ativada `sha256:2d4ca6bab7c7b175f7acf68c5b463e71fb5a0ab3d6d966ab815464e934795ea1`. O teste com `docker run --rm --network none --read-only` examinou 1.017 arquivos compilados em `.next/static` e `.next/server` sem encontrar os marcadores bloqueados. Na primeira passagem, faltou o endereço de banco para iniciar a autenticação. Repetimos com endereço local fictício e sem conexão externa. Home, login e cadastro retornaram 200 com as ações esperadas. O teste isolado registrou um aviso do provedor de autenticação. Três URLs de prévia retornaram 404.
- Às 09h52 de Brasília, ativação com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Conferimos imagem, revisão, configuração, variáveis da aplicação, quatro redes e quatro montagens. Os outros 20 contêineres monitorados da Apogee e do Radar mantiveram seus IDs. Sem migração, alteração do ambiente privado, Caddy, DNS, banco, backups ou serviço de coleta do Radar. O web permaneceu saudável, sem reinícios, exceções detectadas ou aviso do provedor na leitura inicial de produção.
- Antes e depois da ativação, GET anônimo com DNT. Retorno 200 em `/`, `/oportunidades`, `/comunidade`, `/beneficios`, `/blog`, `/membros/entrar`, `/membros/cadastro`, um JS e um CSS. Cinco destinos privados redirecionaram para o login com 307. As três rotas `/previa/membros`, `/previa/stripe` e `/previa/validacao` responderam 404. Confirmados os cinco atalhos e o retorno ao topo na home, os controles de visualização e busca do Radar e o botão de mostrar senha nos dois formulários. A home pública foi conferida no navegador interno em 390 e 1.280 px, sem excesso de largura do documento. Não testamos login real, gravação de dados ou pagamento em produção.
- Evidências na VPS em `/opt/apogee-site/release-evidence/ux-apogee-00d9d4b87f`. Para reversão autorizada, conferir novamente os bloqueios, a revisão em uso, as configurações e a imagem anterior `sha256:7487e684606713baef013d4e64c03f1c8165e9135e149e18a4e5e853db4a821d`. Reativar apenas o web de `/opt/apogee-site/releases/botao-email-b0ea5bf4c5` com o SHA anterior e os mesmos dois arquivos Compose. Repetir as verificações de saúde e os testes públicos.

## 26/12/2026 — Guias das skills na Caixa de ferramentas

- Após revisão e autorização, revisão web `27267ee1e053d72461c440d5360cec47aeb9814f` sobre a versão ativa `00d9d4b87f80fcf3ddf7e28ec54808b5e53ad1fa`. As fichas separam o exemplo do prompt e oferecem cópia direta com seleção manual de reserva. O guia permite escolher entre Codex e Claude Code e conferir a origem antes de instalar no projeto. A seleção por URL exata no servidor aponta para a pasta da revisão examinada. Novas URLs precisam de revisão antes de receber o guia. Sem alterações no banco, no controle de acesso ou no cadastro das fichas.
- No Mac, `git status --short --branch`, `git diff --check`, conferência de integridade das skills de UX, `python3 -B scripts/check-design.py` sem achados ou erros de tokens, ESLint nos arquivos alterados e TypeScript sem erros. A primeira execução de `npm test` encontrou uma ficha de recomendação sem descrição. Incluído o tratamento e repetida a suíte em série com 1.120 de 1.120 aprovados. Conferência privada das 12 fichas, dos diretórios nas revisões analisadas e dos 24 exemplos de uso. Os testes versionados só usam dados fictícios.
- Na prévia local com dados sintéticos, revisão do teclado, retorno do foco e cópia manual quando o navegador recusa a escrita. Em `skill-actions.tsx`, linhas 59 e 65, os dois controles de expansão herdavam uma cor de texto com pouco contraste. Corrigidos com a ação secundária do sistema visual. Link de origem sublinhado em `toolbox.module.css`. Conferência no navegador interno em 390 px e repetição do ensaio de 60 cópias simuladas em cada largura de 320 e 1.280 px, nos temas escuro e claro respectivamente, sem erros ou transbordamento horizontal. O navegador interno bloqueou abrir diretamente o arquivo HTML por protocolo local. Testes de interface feitos no endereço local de teste. Nenhuma instalação ou execução de skills de terceiros nos agentes.
- Pacote incremental por `git bundle create` e `git bundle verify`, sem push. Via `ssh apogee-vps`, conferência de SHA-256, `git bundle verify`, `git fetch --no-tags`, `git worktree add --detach`, `docker compose config -q` e comparação do hash de configuração com a versão ativa. Mantidos os dois locks de publicação nas operações de implantação, os arquivos privados e os arquivos `docker-compose.yml` e `event-photos.compose.yml`. Apenas `docker compose build web` na revisão da nova worktree.
- Imagem `sha256:2f982344da950a25538b446354ecc56fb26a63bb1f6a6a829b1961d4f33ae5f2`, com 70 páginas estáticas geradas. No teste isolado por `docker run --rm --network none --read-only`, o verificador inicialmente não reconheceu acentos escapados pelo webpack. Após ajustar a leitura dos arquivos compilados, conferidos 253 scripts, incluindo o guia na rota esperada. A origem HTTP local foi rejeitada no modo produção. Repetido com origem HTTPS, sem rede ou conexão real ao banco, com aviso do provedor de autenticação. Home e login retornaram 200, a página privada retornou 307 para o login e três rotas de prévia retornaram 404.
- Ativação por `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Imagem, revisão e hash conferidos. Mantidos ambiente da aplicação, quatro montagens, quatro redes e identificadores dos outros 20 contêineres monitorados. Sem modificação em Caddy, DNS, dados, permissões ou tarefas agendadas. Em produção, serviço saudável, sem reinícios, sem aviso do provedor ou erros identificados na leitura inicial. GET anônimo com DNT retornou 200 na home, login, comunidade, oportunidades e JS da rota, 307 na página de skills com e sem busca e 404 em `/previa/membros`.
- No navegador interno, com sessão de membro, confirmados os 12 botões de cópia e os 24 guias publicados, incluindo as exceções de ativação por contexto e de registro de metas. Sem excesso de largura no celular de 390 px. A leitura da prancheta pela automação voltou vazia. Em teste de colagem pelo teclado, os 181 caracteres de um prompt coincidiram com a ficha. Campo de busca limpo sem envio. O teste não usou integrações de terceiros.
- Evidências privadas em `/opt/apogee-site/release-evidence/skills-27267ee1e0`. Para reversão autorizada, validar a revisão em uso, a imagem anterior `sha256:2d4ca6bab7c7b175f7acf68c5b463e71fb5a0ab3d6d966ab815464e934795ea1`, os dois locks e a configuração. Reativar apenas o web de `/opt/apogee-site/releases/ux-apogee-00d9d4b87f` com a revisão anterior e os mesmos arquivos Compose e de ambiente. Repetir testes de saúde, acesso e rotas.

## 26/12/2026 — Busca por selfie no Out of Office

Às 19h55 de Brasília, o web passou de `fef063feaa7796fef1b8494805fa43486e2c96f5` para `36ba816795a360762046cd0a060787afeeb7b35d`. O responsável autorizou a publicação e confirmou a autorização para a busca nas 346 fotos do evento, sem data de expiração do lote. Cada membro ainda precisa optar pelo uso por 30 dias e pode revogar essa escolha.

- Entrega por SSH, com `git bundle verify`, `git fetch --no-tags` do pacote incremental e `git worktree add --detach` em `releases/selfie-ooo-36ba816795`. Compilação com `docker compose build web` usando os arquivos do site e do álbum. A sessão inicial de compilação ficou sem retorno no Mac. Outra conexão confirmou a imagem concluída, o SHA, o estado limpo, o hash do Compose e a política de câmera antes da troca.
- O serviço de fotos conferiu a lista exata de 346 originais e miniaturas e executou `authorize_album_search` para `out-of-office`. No ambiente privado do álbum, só foi acrescentado `APOGEE_OUT_OF_OFFICE_SELFIE_ENABLED=true`. Após `docker compose config -q`, executado `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Os demais contêineres mantiveram seus IDs. Sem migração, alteração de DNS ou Caddy.
- Web saudável, quatro redes e quatro montagens. A home e as telas de acesso responderam 200. O álbum retornou 307 para entrar com retorno ao evento. Galeria, consentimento, miniatura e download responderam 403 sem sessão, com cache privado desativado. A busca abrange 346 de 346 fotos, sem arquivos ausentes. As cinco exclusões foram mantidas e o retrato selecionado está em 13º. O Codex manteve 280 fotos. Testes locais com dados simulados, sem selfie ou conta real em produção.
- Para reversão da versão, conferir se o ambiente não mudou desde a troca. Restaurar a configuração anterior do web e o SHA anterior, recriar somente o web e usar `python -B cli.py disable-album-search out-of-office` no serviço privado para desabilitar o lote. Evidências protegidas em `release-evidence/selfie-ooo-36ba816795`.

## 26/12/2026 — Quatro vídeos e acesso ao álbum do Out of Office

Às 20h13 de Brasília, após a aprovação da prévia, o web passou de `36ba816795a360762046cd0a060787afeeb7b35d` para `eb1192c701f16e7fa83d725d8ca495e40d09aa52`. A imagem validada foi `sha256:d3a23040854eacb8d38a35ddbb3023dd80d3e8abb8cbbf8c10bd0b85672ad44a`.

- Cópia privada do Drive para a VPS, com tamanho e SHA-256 verificados nos quatro MP4 originais, total de 1.549.964.307 bytes. A pasta do evento foi montada em modo leitura no web. A busca continua restrita às 346 fotos autorizadas, com as cinco exclusões e o retrato na 13ª posição. O Codex manteve 280 fotos.
- Localmente, 1.126 testes do site passaram. TypeScript, ESLint, verificação de design e 48 combinações de telas, temas e ampliação na prévia isolada passaram. A interceptação de download no navegador cancelou o primeiro teste simulado. Com um servidor HTTP local e MP4 fictício, os quatro controles de reprodução e os quatro downloads passaram, com comparação byte a byte.
- Pacote incremental conferido por `git bundle verify`, `git fetch --no-tags`, `git diff --check` e `git worktree add --detach` em `releases/videos-ooo-eb1192c701`. Compilação por `docker compose build web` com os dois arquivos Compose. Houve perda da conexão após a geração da imagem. Uma nova sessão validou a imagem, o SHA e a base anterior. Com `docker run --rm --network none --read-only` e montagem somente leitura, o usuário do web leu o início e o fim dos quatro arquivos.
- Executados `docker compose config -q` e `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Serviço saudável com quatro redes e cinco montagens. Os demais contêineres mantiveram seus IDs. Sem alteração de ambiente, migração, DNS ou Caddy.
- Em produção, home, login e cadastro responderam 200. O álbum redirecionou visitantes ao login com retorno preservado. Sem sessão, a galeria, consentimento, miniatura, original e os oito links de reprodução e download retornaram 403 com cache privado desativado. Na sessão existente, a área exibiu as 346 fotos, o consentimento opcional por 30 dias e os quatro vídeos. O navegador leu as durações e a resolução 3840 × 2160, com reprodução observada na versão legendada. Sem criar conta, aceitar consentimento, tirar selfie ou baixar os MP4 completos em produção.
- Evidências privadas em `release-evidence/videos-ooo-eb1192c701`. Para reversão, conferir travas, revisão e configuração e reativar somente o web anterior em `releases/selfie-ooo-36ba816795`, preservando os MP4 e o escopo de fotos.

## 26/12/2026 — Botões globais da Apogee e do Radar

Publicação autorizada após a comparação visual dos sete tipos de ação em dois tamanhos e dois temas. Compra e assinatura em verde, avisos e escolhas de medição com destaque equivalente. A área de toque e o foco são definidos na folha compartilhada. Campos, miniaturas, controles de ilustrações e mídia mantêm a função e a geometria próprias. A folha e o verificador sincronizados com o Radar têm a mesma origem no site. O prebuild dos dois contextos exige ações classificadas.

| Serviço web | Revisão anterior | Revisão publicada | Imagem verificada |
| --- | --- | --- | --- |
| Apogee | `eb1192c701f16e7fa83d725d8ca495e40d09aa52` | `750a46299b4f713a3f150cf729433e524635d664` | `sha256:5083f2232500033e87bf68ba81a70d28de344b77097555f13526effa6144917a` |
| Radar | `861510df2084cbf7ac26ea3c2ab8daf69368fd67` | `3f12d048c1780c78e52853dd1ae560d174cd0d51` | `sha256:0b0b28b684130afaf372cff35e16b98fd02fa78a8de008938e79c8cda6e0f6cf` |

- Conferidos os checkouts e as imagens das revisões ativas, incluindo a busca opcional por selfie e os vídeos privados do álbum. Para cada serviço, `git push apogee-vps:/opt/$stack/repo $sha:refs/apogee-releases/botoes-$sha` e `git worktree add --detach /opt/$stack/releases/botoes-${sha:0:10} $sha`. Árvores, ancestralidade e hashes do Compose conferidos sob os bloqueios de publicação. Cópia da aplicação anterior do Radar com checksum e restauração isolada conferida.
- Preservados os arquivos de ambiente e os complementos `event-photos.compose.yml` e `firecrawl.compose.yml`. Executados `config -q`, comparação da configuração efetiva, `build web`, teste da imagem em rede isolada e `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O primeiro canal SSH do build do site não devolveu o encerramento. O registro de validação gravado ao fim do teste isolado e a imagem foram conferidos em outra conexão antes da ativação. Os processos auxiliares permaneceram com os mesmos IDs. Sem alterações em dados, migrações, DNS ou Caddy.
- Os dois serviços ficaram saudáveis, com zero reinícios. Confirmados revisão Git, rótulo OCI, imagem, redes, volumes e ambiente. O Radar respondeu 200 em `/api/health` e `/admin/login` e redirecionou a raiz. A folha do site em produção correspondeu ao SHA-256 `9646930ebe8dd18bf399e6a6057d8c83652139c527e6cffe75255aa30650e1ca`.
- No domínio oficial, HTTP 200 em `/`, `/comunidade`, `/blog`, `/oportunidades`, `/loja`, `/membros/entrar`, `/membros/cadastro`, `/beneficios` e `/evento-openai`. Chrome em 390 e 1280 px, claro e escuro, com filtros abertos. Sem rolagem horizontal ou botões nativos visíveis sem papel. A medição do fundo real do carrossel em celular confirmou contraste acima de 8 para 1. Nenhuma compra real ou envio de formulário. As áreas internas foram verificadas por prévias locais, testes e checagem do código.
- Verificações locais pela fila, em série. `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` sem novas ocorrências ou erros de tokens, sete testes do verificador, tipos, lint e prebuild. Quatro avisos de lint no site, sem erros. Páginas sintéticas em cada serviço comprovaram a rejeição de botão sem tipo global, tamanho inválido e sobrescrita de cor. A versão com ajuste de largura foi aceita. Prévia das 28 combinações com foco, teclado, 200% de zoom, movimento e transparência reduzidos, pagamento simulado incluindo falha e repetição.
- No site, a execução final de `npm test` passou nos 1.135 testes, sem falhas nem testes pulados. No Radar, 859 testes passaram, 44 foram pulados e três falharam. Repetidos os dois arquivos afetados na revisão anterior sem a mudança de botões, com as mesmas falhas. Duas em `cnpq-audited-calls.test.ts` sobre a situação da chamada CNPq MAI/DAI e uma em `location-contract.test.ts` sobre a expressão de desativação da cidade. Nenhuma regra de ingestão ou filtro foi modificada para contornar esses testes.
- Reversão com os mesmos bloqueios e arquivos de configuração da versão anterior. Conferir a revisão ativa e recriar apenas o respectivo web sem novo build com o SHA anterior em `/opt/apogee-site/releases/videos-ooo-eb1192c701` ou `/opt/radar-academico/releases/ux-861510df20`. Confirmar novamente a saúde, a imagem e as rotas. Evidências operacionais em `/opt/$stack/backups/botoes-${sha:0:10}`.

## 27/12/2026 — Espera durante a busca por selfie no Out of Office

Às 14h27 de Brasília, o web passou de `dc50ec1aa7c0c45b129cce0d376b52d91461a602` para `2484563c467121ac49bf5c8a465eb3891310ed9f`. A revisão integrada mantém a correção aprovada `c5f9fa10f7329c384bf977714eb9b0dbe468bd1d` e os ajustes de compra já publicados. Na integração, o único conflito foi neste registro. Os dois históricos foram preservados. A diferença da aplicação em relação ao web anterior conferiu com o ajuste aprovado, tanto localmente quanto na VPS. Os únicos arquivos de execução alterados foram `fotos-do-evento.tsx` e `eventos.module.css`.

- Verificações locais em série pela fila do Mac. Passaram os 1.138 testes de `node --test --test-concurrency=1 tests/*.test.mjs`, incluindo os 21 de ações e os seis de acesso ao álbum. No Chrome, 40 combinações de largura, tema, fonte e estado passaram com câmera e respostas simuladas. A espera aparece desde a captura até o resultado, a resposta vazia ou o erro.
- Entrega incremental por SSH com `git bundle create`, SHA-256, `git bundle verify`, `git fetch --no-tags`, `git diff --check` e `git worktree add --detach`. Sob as duas travas, conferidos revisão, checkouts limpos, imagem de retorno, saúde e configuração. Executados `docker compose config -q` e `docker compose build web` com o complemento do álbum. Imagem `sha256:2ad0a5eec0e0a89cd64b4d1ac04d07fb9ffa5d450ba94590f1f06b12ca2469d0` validada sem rede e em modo leitura, incluindo a mensagem de espera e a permissão de câmera nos dois álbuns.
- Ativação por `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Mantidos ambiente da aplicação, quatro redes, cinco montagens, portas, política de reinício e IDs dos outros serviços. Web e serviço de fotos saudáveis com zero reinícios após os testes. Sem migração, mudança no reconhecimento, DNS ou Caddy.
- Home, login e cadastro retornaram 200. O álbum redirecionou visitantes para entrar com retorno ao evento. Sem sessão, as rotas de fotos, autorização, miniatura, download e vídeos responderam 403 com cache privado desativado. O álbum manteve 346 fotos autorizadas, sem arquivos ausentes, retrato na 13ª posição, cinco exclusões e quatro vídeos privados. Na sessão de membro, **Encontrar minhas fotos** exibiu **Abrir câmera** sem caixa de autorização separada. Não houve captura real nem mudança de aceite na conta durante a verificação.
- Evidências em `/opt/apogee-site/release-evidence/busca-ooo-2484563c46`. Para reversão autorizada, conferir revisão ativa, configuração e imagem de retorno em `return.txt`. Sob as mesmas travas, reativar somente o web em `/opt/apogee-site/releases/botoes-dc50ec1aa7` com a revisão anterior e os mesmos arquivos de ambiente e Compose. Repetir as verificações de saúde e acesso.

## 28/12/2026 — Títulos dos vídeos do Out of Office

Publicação aprovada após a prévia de `2726b6fd7e3f98c2c61b6b2a72826152413480d0`. A versão ativa anterior era `2484563c467121ac49bf5c8a465eb3891310ed9f`. Os quatro títulos da lista também dão nome aos downloads. O atalho de solicitação de exclusão saiu do Out of Office e permanece no Workshop Codex. Os arquivos originais e as URLs continuam iguais.

- Na fila local, passaram os 1.138 testes de `node --test --test-concurrency=1 tests/*.test.mjs`, o ESLint nos três arquivos, o TypeScript e `npm run check:actions`. Também passaram `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py`. Prévia no Chrome em 20 combinações de largura, tema e tamanho de texto. Quatro reproduções e downloads com MP4 de teste, incluindo conferência de nomes e conteúdo.
- Por SSH, entrega incremental com `git bundle create`, SHA-256, `git bundle verify`, `git fetch --no-tags`, `git diff --check` e `git worktree add --detach`. Sob as travas de publicação, conferidos os checkouts limpos, a revisão anterior, a imagem de retorno, a configuração e a saúde dos serviços. Com o complemento do álbum, `docker compose config -q` e `docker compose build web` geraram a imagem `sha256:69d621a2dbcbe68da8b2353c281e0e51db2f3732ffd844f10f5fb1155d38bc7d`. A validação isolada, sem rede e em modo leitura, confirmou os títulos, o contato do Workshop, a mensagem de espera e as permissões de câmera.
- Às 12h37 UTC, `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` ativou a revisão aprovada. Git, imagem e rótulo OCI conferidos. Web e serviço de fotos saudáveis, com zero reinícios. Mantidos os demais serviços, as quatro redes, as cinco montagens, as portas e a configuração da aplicação. Os quatro MP4 estão legíveis, com os tamanhos esperados, em montagem somente leitura.
- No domínio oficial, a home, o login e o cadastro retornaram 200. O álbum redirecionou o visitante para entrar com retorno ao evento. As APIs de fotos e vídeos, inclusive os downloads, responderam 403 sem sessão e com `private, no-store`. Na sessão conectada, a página mostrou 346 fotos, busca habilitada e quatro títulos com ações de assistir e baixar. Confirmada a ausência do atalho de exclusão. Os MP4 completos não foram baixados em produção.
- Evidências em `/opt/apogee-site/release-evidence/titulos-ooo-2726b6fd7e`. Para reversão autorizada, conferir o serviço ativo, a imagem e a configuração em `return.txt`. Sob as mesmas travas, reativar apenas o web na revisão anterior em `/opt/apogee-site/releases/busca-ooo-2484563c46` com os mesmos arquivos de ambiente e Compose. Repetir a validação de saúde e acesso.

## 29/12/2026 — Minhas fotos no Out of Office

Às 15h44 de Brasília foi ativada a revisão aprovada `f8c6f9449a7fb3c24f289a42c14033f45f3735b2` no web e no serviço privado de fotos. A atualização incluiu o registro da última busca no SQLite do álbum. O site recebe a confirmação da selfie, acompanha o processamento e mostra o aviso pela conta na Apogee. A versão anterior não mantinha o histórico de tentativas.

- A entrega usou `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/minhas-fotos-$SHA` e `git worktree add --detach` em `/opt/apogee-site/releases/minhas-fotos-f8c6f9449a`. O checkout compartilhado permaneceu limpo em `b6da9960`. A revisão web em uso era o pai exato do commit aprovado. As verificações antes e durante a troca usaram as travas `/opt/apogee-site/.deploy.lock`, `/run/lock/apogee-site-web-release.lock` e `/opt/apogee-event-photos/.stage.lock`, os hashes de configuração do Compose, a saúde e as imagens anteriores.
- O serviço privado foi construído com `docker build --pull=false`, usando `event-photos/Dockerfile.admin` e a imagem anterior como base para preservar os modelos verificados. A primeira leitura dos testes falhou pela permissão do checkout privado. Somente os dois arquivos de teste sem dados reais passaram a 0644. Os 21 testes passaram no contêiner sem rede. A validação isolada cobriu carregamento dos modelos, aceite, registro de selfie sem rosto e revogação. O site passou por `docker compose build web` e teste isolado de acesso sem sessão.
- Sob as travas, cópia privada por SQLite Backup API, conferência de integridade e ensaio do esquema em memória. A inicialização criou a tabela `album_search` no volume existente. Primeiro foi ativado `photos` no projeto `apogee-event-photos` com `compose.yml` e `compose.production.yml`. Em seguida foi ativado `web` no projeto `apogee-site` com `docker-compose.yml` e `event-photos.compose.yml`. Ambos usaram `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150`, preservando arquivos de ambiente, Caddy, redes e volumes.
- Web `sha256:ed6781d666a366bceb04091fed3721d89343be78303cb4f85ebc5a44b4432d30`. Fotos `sha256:2bad28120e65a80c1ef9f6e046505c73b24dab6534c69e63bbd64a2e4140782c`. Ambos saudáveis e sem reinícios. O web alcançou a lista, os salvos e o estado da busca no serviço privado. Foram conferidos 345 originais e miniaturas do conjunto autorizado, integridade do SQLite e montagem dos oito MP4. O arquivo público do álbum coincidiu com o da imagem, SHA-256 `39d99878fb2c50f063a4486bc3ff7587220dcc5f52c481181f012826ade8d9b9`.
- HTTP público sem sessão retornou 200 para a home e o login, 307 para álbum e notificações, 403 para fotos, andamento, autorização e vídeo, e 404 para andamento sem o evento correto. A busca com a câmera física e a precisão nas fotos reais aguardam o teste do participante. O teste local de isolamento da landing apresentou divergência preexistente do CSS, sem alteração desse recurso. Restaram 3,8 GB livres em `/opt`, sem limpeza de disco.
- Evidências privadas em `/opt/apogee-site/release-evidence/minhas-fotos-f8c6f9449a`. A localização e o hash do backup ficam em `backup.path` e `backup.sha256`. Em reversão autorizada, reconferir travas, revisão ativa e configuração. Reativar primeiro o web em `releases/home-comunidade-ca218fbfee` com `ca218fbfeeb0b0087982bff0d24cabbc0c3745cd`, imagem `sha256:805c138fc7eaecc8cdeae0f6a469abef2cc89f2e731fe96135bedf53c669fcca`. Após conferir buscas em andamento, reatribuir a imagem `apogee-event-photos:retorno-35096b4c8495` de ID `sha256:35096b4c849531b2eae06a3cf64722bd08030d28c49135203ffccbcf3293f475` à tag `apogee-event-photos-photos` e reativar somente fotos em `releases/admin-perfis-0dce9d3/event-photos`. Manter o volume atualizado para preservar as gravações posteriores. Repetir as verificações dos serviços e das rotas.

## 29/12/2026 — Andamento e agrupamento de resultados do Out of Office

Às 17h34 de Brasília, ativada a revisão `1c6a94d0093d6ab0eb872a69dc5bd4ffa4650d17` no site e no serviço de fotos. A publicação e a criação da tabela privada `saved_search_result` foram autorizadas. O atalho em Eventos leva a Minhas fotos e andamento. A nova comparação tenta até 1.920 px quando a primeira leitura não encontrou correspondência em uma imagem de 1.280 px. Os salvos anteriores sem registro de origem permanecem na conta.

- Envio com `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/minhas-fotos-$SHA` e `git worktree add --detach` em `/opt/apogee-site/releases/minhas-fotos-1c6a94d009`. Checkout compartilhado limpo em `b6da9960`. A revisão anterior no web e no serviço de fotos era `f8c6f9449a7fb3c24f289a42c14033f45f3735b2`. As três travas do procedimento anterior protegeram o preparo e a troca. Foram reconferidas as imagens ativas, os IDs dos contêineres, os hashes do Compose e o diff da versão.
- Construção de fotos com `docker build --pull=false` usando `Dockerfile.admin`, a base anterior e os modelos já verificados. Os 29 testes do serviço passaram em contêiner sem rede, incluindo migração repetida e revogação. O diagnóstico com referências salvas ficou fora da imagem. O web passou por `docker compose build web`. Testes isolados verificaram carregamento dos modelos, autorização, rejeição de imagem sem rosto, estado da busca, proteção de rotas e controles da versão compilada.
- Fila vazia antes da troca. Backup pela SQLite Backup API com acesso restrito, verificação de integridade e ensaio do novo esquema em memória. A inicialização do serviço criou a tabela no volume existente. Primeiro `photos` e depois `web`, ambos com `up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150`, mesmos projetos e arquivos Compose da publicação anterior. Caddy preservado. Sem alteração de DNS, credenciais ou PostgreSQL.
- Web `sha256:5d92ac358b389b951739a4947f4e8946cf4f4bbbc1ed01b669b4edbccedbd6ec` e fotos `sha256:ee38594d91ae967dde8b3180fe19f8462e7b4d8e33e068abd88e49ffae30442a`, saudáveis, sem reinícios ou erros detectados nas verificações iniciais. Conferidos os vínculos de fotos salvas contra o backup, as chaves estrangeiras, 345 originais e miniaturas autorizados, oito MP4 e acesso web ao serviço de fotos, salvos e andamento. Domínio oficial com 200 na home e entrada, 307 no álbum e notificações sem sessão, 403 nas APIs restritas e 404 na consulta de busca sem o evento. O cliente do álbum entregue pelo site coincidiu com o compilado, SHA-256 `3e1082efbcd7b3bf9875d8e6df86e3d935c17ede9353cdcee36bf32e3ae0bda8`. Restavam 3,5 GB em `/opt`. A precisão com a câmera do participante depende de novo teste.
- Evidências e referências de backup em `/opt/apogee-site/release-evidence/minhas-fotos-1c6a94d009`. Na reversão autorizada, conferir travas, revisão e fila. Voltar primeiro o web para `releases/minhas-fotos-f8c6f9449a`, imagem `sha256:ed6781d666a366bceb04091fed3721d89343be78303cb4f85ebc5a44b4432d30`. Reatribuir a imagem `apogee-event-photos:retorno-2bad28120e65` de ID `sha256:2bad28120e65a80c1ef9f6e046505c73b24dab6534c69e63bbd64a2e4140782c` à tag `apogee-event-photos-photos` e reativar apenas fotos no mesmo checkout anterior. Preservar o volume e a tabela adicional para manter gravações recentes. Repetir os testes de integridade, saúde e acesso.

## 30/12/2026 · Contraste da Caixa e abertura do menu antes do JavaScript

O usuário autorizou corrigir, testar, validar e publicar os dois pontos. A revisão ativa mudou durante os testes. A entrega final partiu de `4676e22d29bb068d161dea14e6ef11217a551ef1` e alterou somente a navegação de membros, o contraste das categorias, os cantos dos títulos em telas estreitas e os testes. Commit `278ae84394244ef4b7ef8ac9bb56fbed104691a0`, árvore `8676e618e721c70cd99e2b1ccea159fcf0572ef9`. Nenhuma alteração de acesso, dados, cobrança, DNS, Caddy ou demais serviços.

### Validação

- Pela fila local, 24 testes de interface, navegação e segurança da Caixa, 21 em `npm run check:actions` e 12 no teste de integração da Caixa com PostgreSQL 17 descartável. Passaram `npm run check:navigation` com 119 páginas e 391 destinos, `npm run lint -- components/members/member-navigation.tsx tests/mockup-stage-3.test.mjs`, `npm run typegen`, `npm run typecheck`, `python3 -IB scripts/verify_ux.py`, `shasum -a 256 -c .agents/skills/ux.sha256`, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e as conferências de diff.
- Chrome em 320, 390, 768, 900, 901 e 1440 px, temas claro e escuro, fonte ampliada a 200% em 320 px, movimento reduzido, toque, Enter, Espaço, Escape e clique fora. Contraste mínimo amostrado de 6 para 1. Na aplicação isolada, as contas fictícias gratuita e anual sem administração tiveram a prévia e o catálogo esperados. Verificados os 1.050 itens nas 18 categorias. Celular emulado. Evidências locais em `outputs/apogee-caixa-menu-20261230/contraste-toque/Validacao.md`.

### Publicação

- Envio exclusivo ao Git da VPS com `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/caixa-toque-$SHA`. Via SSH, sob as travas `/opt/apogee-site/.deploy.lock` e `/run/lock/apogee-site-web-release.lock`, conferidos checkout limpo, revisão, serviço, espaço, hash da configuração e imagem anterior. `git worktree add --detach` em `/opt/apogee-site/releases/caixa-toque-278ae84394`. Mantidos os mesmos arquivos privados e Compose com o complemento de fotos.
- `docker compose config -q`, `docker compose config --hash web` e `docker compose build web`. A conexão inicial da construção não devolveu o encerramento na janela de acompanhamento. Confirmados o log de conclusão, a imagem e os metadados de candidatura em nova conexão. Imagem `sha256:58a0ca8f0f6141d10ef830dac8369f1cee7aef3a90ae0a3e873bd46741fbe224` validada com `docker run --rm --network none --read-only` usando configuração sintética. Conferidos home, entrada, CSS e redirecionamentos de membros e Caixa.
- `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` às 17h17 UTC. Home, entrada e CSS responderam 200. Membros e Caixa, inclusive Skills e Aplicativos, responderam 307 preservando o destino. Configuração, volumes, redes e identificadores dos demais serviços conferidos. Serviço saudável, zero reinícios às 17h19 UTC.
- Em produção com conta gratuita, 390 px com 16 scripts atrasados reproduziu o primeiro toque perdido antes da troca. Depois da troca, abriu no primeiro toque e preservou o estado após o carregamento. A barra lateral em 1440 px abriu o destino restrito. Conferidos os títulos nas 18 categorias da sessão administrativa em modo Usuário, separadamente do ensaio anual isolado.

### Reversão

Após autorização, conferir sob as duas travas a revisão ativa e `/opt/apogee-site/release-evidence/caixa-toque-278ae84394/return.txt`. Usar o checkout anterior `/opt/apogee-site/releases/medicao-4676e22d29`, revisão `4676e22d29bb068d161dea14e6ef11217a551ef1`, imagem `sha256:24b02415f0fc0aeaf86371fca252d0d4a106e4810120d1f56912f6006b72c1bf`. Validar o hash anterior, manter arquivos e configuração e recriar apenas web com os parâmetros de ativação. Repetir verificações de saúde, acesso e navegação.

## 30/12/2026 · Jornadas, agendas e classificação do tráfego

O usuário autorizou a publicação desta revisão e, separadamente, a evolução das restrições de calendário e de repetições, quatro tabelas, uma visão e a conferência dos totais agregados. A [especificação do P0](medicao/p0-trafego.md) descreve escopo, interpretação e limitações. Horários de Brasília.

### Revisão e testes

- Partida do web ativo `278ae84394244ef4b7ef8ac9bb56fbed104691a0`. A revisão do checkout principal era outra. A cadeia entregue inclui `6eda4eb7` para os calendários, `40fe19fd` para a classificação, `69f3e9e7` para o teste de integridade e `e150f46e7d23882eccff3e4b08d8c8d61a0799ee` para a ativação isolada. Árvore `f403d20fd1065758d160360c73ed9d9354f73bf0`.
- O CSS de Make It Fly corresponde aos bytes em produção. O teste preserva o hash anterior à expansão da grade e confere em separado os bytes das duas regras de `1b649830`. A rota arquivada redireciona para a Comunidade. O teste local da grade usou uma amostra HTML isolada em 320, 390, 768 e 1.440 px.
- Pela fila, `npm test` aprovou 1.227 de 1.227. Passaram `npm run build` com prévia local, `npm run typecheck`, ESLint de 28 arquivos alterados, `npm run check:actions` com 21 testes, `npm run check:navigation` com 119 páginas e 392 destinos e a contraprova de 32 testes de arquitetura, isolamento, tráfego e observador. Conferidos `python3 -IB scripts/verify_ux.py`, o manifesto de UX, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check`.
- Matriz de 3.660 cenários com cinco classes, 159 códigos públicos do Blog nos dois canais, 411 posições, 10.770 lotes aceitos e 7.320 recusas. Chrome com toque e teclado nos seis modelos da agenda. Aplicação compilada com PostgreSQL temporário, papéis fictícios, CSV, consentimento, cinco classes, quatro larguras e dois temas. Uma amostragem imediata em 320 px mediu excesso de 41 px durante a troca de largura. As duas repetições após as fontes e a atualização de layout passaram.

### Banco e publicação

- `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/trafego-$SHA` enviou apenas a revisão de produção ao Git da VPS. Sem envio ao GitHub. Sob as travas de publicação da Apogee, validamos saúde, configuração, imagem anterior e checkouts limpos. Usamos `git worktree add --detach` em `/opt/apogee-site/releases/trafego-e150f46e7d`, preservando o checkout principal.
- `docker compose config -q`, `config --hash web` e `build web` com os arquivos habituais do site e o complemento de fotos. Imagem `sha256:19af40586c7ab6f3c804a078d57d5ab96f786cb60c6e16a04b68c2cda938e099`. Em `docker run --rm --network none --read-only`, a primeira verificação de exportação encontrou o módulo de acesso sem URL de banco. Com endereço fictício sem rede, a requisição anônima recebeu o redirecionamento 307 esperado. A configuração real passou por `node scripts/validate-auth-env.mjs`. Diferenças de ambiente restritas à revisão, ativação do P0 e chave interna. O novo arquivo privado tem modo 600 e só é usado pelo web.
- Às 20h13min06s, `sql/behavior-interactions.sql` e `sql/behavior-traffic.sql` com hashes verificados foram aplicados em uma única transação. Conferidas as quatro restrições, as quatro tabelas com permissões e a visão inicialmente vazia. Totais históricos intactos nas versões 1 a 4, respectivamente 17.229, 65, 0 e 120 eventos. Nenhuma atribuição retroativa.
- Um erro de delimitação na leitura anterior à troca interrompeu a primeira execução antes de recriar o serviço. Corrigido o comando, repetimos as verificações sem repetir as migrações. `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` ativou a revisão às 20h13min39s. Saúde, versão da imagem e do processo, configuração, volumes, redes e identificadores dos demais serviços conferidos. Evidências privadas em `/opt/apogee-site/release-evidence/trafego-e150f46e7d`.

### Conferência em produção

- O web registrou 66 eventos marcados como teste interno nas quatro versões, incluindo os 50 modelos atuais e um exemplo anterior. Os totais originais foram conferidos antes e depois. As recusas DNT e GPC retornaram 204 e um alvo inválido retornou 400. Conferidos 159 códigos de post no registro. A prova da API por modelo não substitui percorrer todas as telas autenticadas.
- HTTPS em 12 endereços, incluindo home, comunidade, loja, Blog, calendários, oportunidades, acesso, CSS e redirecionamentos da campanha, de membros, do painel e da exportação. No Chrome em produção, o administrador abriu a comparação com 50 links. O detalhe P006 mostrou o primeiro acionamento, duas repetições e a resposta de salvamento marcada como teste. Só 16 aberturas de teste ficaram visíveis no quadro atual devido ao corte de baixo volume.
- Na simulação do navegador no domínio oficial em 390 e 1.440 px, conferimos a Loja, a home, o Blog, os calendários e a Comunidade. A interceptação de requisições capturou 170 eventos em memória. Os lotes finais de saída com `keepalive` escaparam da interceptação. A diferença coincidiu com dez sinais `last` e oito `quiet` nas cinco páginas, um conjunto por dispositivo. Não houve visualizações, navegações ou cliques nesses lotes. Para as próximas verificações com interação, usar somente ambiente isolado ou enviar todos os lotes por um executor confiável com marca de teste pré-validada. Nunca inserir a chave em um navegador. Conferir a diferença pelos agregados depois de fechar o navegador.
- Às 20h18 de Brasília, a imagem permanecia saudável, com zero reinícios. Além dos 66 eventos internos, só constavam os 18 eventos de saída da automação do ensaio, em P001, P003, P005, P010 e P018. Não havia visualizações externas classificadas. Os dados anteriores à ativação continuam nas séries originais. A precisão em tráfego orgânico permanece por avaliar.
- Em PostgreSQL descartável, ensaiamos a correção dos 18 contadores de saída e sua reversão, com bloqueio de reaplicação e de números divergentes. A interrupção da transação preservou a contagem original. Com autorização específica, às 20h19min25s o banco de produção reclassificou em transação serializável os 18 eventos como teste interno e descontou apenas essas unidades dos contadores gerais. Oito pertenciam à v2 e dez à v4. A transação exigiu valor unitário original e na classe de automação, ausência de teste interno nas mesmas células e validação das contagens finais. O arquivo privado `exit-adjusted.json` preserva as chaves agregadas e as contagens necessárias para reverter a correção. Para eventual reversão autorizada, conferir primeiro o estado de cada célula, restaurar a classe anterior e repor as respectivas unidades gerais na mesma transação. Interromper se o estado tiver mudado.
- Às 20h19min41s, os totais do dia em cada versão coincidiam exatamente com os da leitura anterior aos ensaios. Havia 84 eventos de teste interno, com 51 aberturas incluindo uma da série anterior. Nenhum evento de tráfego externo confirmado desde a ativação. Serviço saudável, revisão confirmada, zero reinícios. O dia 31/12/2026 será o primeiro dia completo se a coleta permanecer ativa.

### Reversão

Para suspender a classificação mantendo os eventos da agenda, desligar `APOGEE_TRAFFIC_ENABLED` na configuração privada e recriar apenas o web após autorização. Para retorno de código, conferir a revisão atual, a compatibilidade dos leitores com os novos eventos e o registro `return.txt`. A versão imediatamente anterior está em `/opt/apogee-site/releases/caixa-toque-278ae84394`, imagem `sha256:58a0ca8f0f6141d10ef830dac8369f1cee7aef3a90ae0a3e873bd46741fbe224`. Usar as duas travas, verificar o hash de configuração, aplicar a troca apenas no web e repetir a checagem pública. Preservar tabelas, restrições ampliadas e histórico.

## 31/12/2026 · Estudo 02 global da Apogee

Vinicius aprovou a implementação global, o teste, o commit e a publicação condicionada à validação. Horários de Brasília. O site e o painel do Radar usavam bases diferentes em produção. Foram preservadas as duas linhas de publicação.

### Escopo e verificações antes da troca

- Site `8b5f69529870a28cf93e8ba1de247d39d1c45934` sobre `fea3a358`. Entre a revisão ativa e essa base havia somente documentação. A fonte dos botões fica em `make-it-fly-current/public/design-system/apogee.css`. A revisão inclui cores, superfícies, foco, arquivos de ações sincronizados e a assinatura visual da Home, da Comunidade e do Radar. Na Home, os pixels usam o relógio das mãos e encontram a faixa e a seção de entregáveis no mesmo azul. Carrossel nos dois formatos com teclado, gesto, liberação nas extremidades e preferência de movimento reduzido. Preservados os textos, as mídias de conteúdo, os destinos, a ordem das seções e as regras de acesso.
- Painel do Radar `ea68dc2f3ab765fdee4b516f2e944fe631c9c98a` sobre `899f46c195`. Apenas `radar-academico/src/app/apogee-actions.css` e `radar-academico/src/app/globals.css`. Conferência byte a byte da folha gerada em ambas as revisões. Sem mudança editorial, de permissões, de dados ou de ingestão.
- Site na fila do Mac com `npm test` (1.227 aprovados). Depois da correção de tolerância na chegada pelo fragmento, repetidos build, tipos, lint dos arquivos ajustados, 33 testes dirigidos e os cenários de navegador. A suíte completa anterior não foi repetida após esse ajuste. Passaram `npm run check:actions` (21), `npm run check:navigation` (119 páginas e 392 destinos), `npm run build` com prévia local, `npm run typecheck`, ESLint nos arquivos de código alterados, `python3 -IB scripts/verify_ux.py`, o manifesto das skills, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e as conferências de diff.
- Chrome local isolado com PostgreSQL temporário, conteúdo de teste e mídias originais. Na simulação local, as imagens otimizadas usaram as fontes originais para evitar atrasos do otimizador. Conferidos 38 cenários nas larguras 320, 390, 430, 768, 1280 e 1440 px, incluindo tema escuro, movimento reduzido, álbum, diálogos, filtros, grade, lista e rodapé. Na primeira verificação de toque, o navegador podia parar alguns pixels após o centro do carrossel. A tolerância foi definida em 5 px no código e a verificação passou a exigir os quatro avanços individuais e a saída. A repetição final passou sem avisos. Na prévia offline do Radar, 24 cartões da primeira página e 150 controles comparados em seis larguras. Os prazos da amostra estão congelados.
- Painel com build, tipos e navegação (9 páginas e 5 destinos) aprovados. Vitest com 874 testes aprovados e 44 condicionais não executados, incluindo verificações de fontes, arquivos de amostra e pré-requisitos de banco. Tela de acesso em 320, 390 e 1440 px. Testes em celular emulado. Sem compras ou login real, sem disparo de comunicações e sem percorrer todas as telas autenticadas.

### Publicação na VPS

- `git push apogee-vps:/opt/<aplicação>/repo $SHA:refs/apogee-releases/estudo02-$SHA` para cada revisão. Sem envio ao GitHub. Sob as travas `/opt/apogee-site/.deploy.lock`, `/run/lock/apogee-site-web-release.lock`, `/opt/radar-academico/deploy.lock` e `/run/lock/apogee-build-v1.lock`, conferidos os checkouts, as revisões ativas, imagens, saúde, espaço, configuração e permissões dos arquivos privados.
- Inventário, `return.txt` e arquivo Git da aplicação anterior com gzip e SHA-256 verificados em `/opt/apogee-site/release-evidence/estudo02-8b5f695298` e `/opt/radar-academico/backups/estudo02-ea68dc2f3a`. Os arquivos de retorno são cópias do código das aplicações. Não houve migração de banco. `git worktree add --detach` em `/opt/apogee-site/releases/estudo02-8b5f695298` e `/opt/radar-academico/releases/estudo02-ea68dc2f3a`. Os checkouts principais foram preservados.
- `docker compose config -q`, `config --hash web` e comparação das configurações em memória. Somente contexto do build, imagem e revisão mudaram. Mantidos os projetos, complementos de fotos e Firecrawl, arquivos privados, volumes e redes. `docker compose build web` em sequência.
- Imagem do site `sha256:057885587e661c508c283c1d9498ba76a98c7cc1015ce1238e202eece13de91a` e do painel `sha256:e4157e4e5fdc11114abb55dafa9468f10c8b913a107a8c61d8911f6fcc8ff832`. Em `docker run --rm --network none --read-only` com configuração sintética, conferidos Home, Comunidade, cabeçalho do Radar sem catálogo remoto, entrada, CSS, grafismos e formulário do painel. Verificador `node scripts/validate-auth-env.mjs` aprovado com a configuração privada, sem exibir valores.
- Revalidados hashes, backups e serviços anteriores. `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` para o painel e depois para o site, com retorno automático se falhassem as verificações de ativação. Troca concluída às 14h38min33s. A saúde e o login do painel responderam 200 e a revisão anônima recebeu 307 para o login. Oito páginas do site e CSS responderam 200. Rodaram sem troca de identificadores os outros 11 contêineres observados nos dois projetos. Redes e montagens preservadas.
- Verificação externa por HTTPS com DNT e GPC. O Python local não encontrou sua cadeia de certificados no primeiro acesso. Com o repositório de certificados do macOS e a verificação TLS ativa, passaram as oito rotas públicas, os três redirecionamentos para login e a comparação byte a byte dos 11 arquivos públicos com o commit. Às 14h39min24s os dois serviços permaneciam saudáveis, sem reinícios. Conferidos os identificadores das imagens, as revisões dos processos e os hashes de configuração.
- Em uma origem de ensaio isolada, Chrome carregou por intermédio de um leitor restrito a GET o HTML e os recursos públicos do domínio oficial, com demais solicitações bloqueadas. Conferidos 80 recursos, sem erros no ensaio. Home, Comunidade e Radar em 390 e 1.440 px sem excesso de largura. A amostra da base dos pixels e a faixa coincidiram em `#2337ca`. Confirmados o carrossel com cinco itens nas duas larguras, o álbum com 12 itens e os 24 cartões da primeira página do Radar.

### Reversão

Conferir as revisões correntes sob as quatro travas e consultar os dois arquivos `return.txt`. Se uma nova versão já tiver sido publicada, reavaliar a base antes de qualquer troca. Para retorno autorizado, usar os mesmos projetos, arquivos de ambiente, complementos e parâmetros da ativação. Conferir as imagens e o hash do serviço web antes de recriar somente o web afetado, sem recompilar.

- Site anterior em `/opt/apogee-site/releases/trafego-e150f46e7d`, revisão `e150f46e7d23882eccff3e4b08d8c8d61a0799ee`, imagem `sha256:19af40586c7ab6f3c804a078d57d5ab96f786cb60c6e16a04b68c2cda938e099`.
- Painel anterior em `/opt/radar-academico/releases/grade-899f46c195`, revisão `899f46c195b6a940b11c2d3b3709ab44ae349a6f`, imagem `sha256:01071d97ee2a8064faf42318f23799af9ddafa180f61d6020c6c65c53be85742`.
- Repetir as verificações de saúde, versão, acesso anônimo, catálogo, recursos públicos, montagens e demais serviços. Não é necessário reverter dados.

## 31/12/2026 — Página de venda do treinamento Grok Bot

A revisão `30e87d69603c5cfd0752c15bc0ce931d38648871` atualiza a página `/produtos/sua-equipe-de-funcionarios-ia` na base do Estudo 02. Usa as fotos de Portugal e Inglaterra, a demonstração de agenda, reuniões e mensagens e a oferta avulsa. As confirmações de e-mail com nomes de terceiros não foram publicadas. O relato ampliado sobre universidades e professores foi confirmado pelo responsável editorial. A apresentação documenta a visita ao Técnico. A página não abre o painel de medição nem autoriza coleta automaticamente.

### Verificações antes da troca

- No Mac, as tarefas de projeto foram executadas uma a uma pela fila. `npm run typegen`, `npm run typecheck`, ESLint com `--max-warnings=0`, `npm run check:actions`, `npm run check:navigation` e `npm test` passaram. Foram 1.232 testes, sem falhas nem omissões na rodada final. Os testes de produto comparam os totais publicados à trilha e aos materiais do comprador. Passaram `git diff --check`, `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py`.
- A prévia local isolada usou o conteúdo e os componentes da oferta com pagamento simulado. No navegador interno, conferidas as larguras de 320, 360, 390, 430, 768, 1.024, 1.280 e 1.440 px sem excesso horizontal nem cortes nos botões. Conferidas quatro escolhas de aplicativo, pausas de 0, 15 e 30 minutos, acionamento por teclado, mensagem para Marina, fotos e simulação de compra.
- `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/grok-$SHA`, sem GitHub. Sob as travas de deploy do site, web e build, conferidos checkout limpo, serviço saudável, imagem, hash de configuração e escopo do diff. Inventário, instruções de retorno e arquivo Git da versão anterior em `/opt/apogee-site/release-evidence/grok-30e87d6960`. Verificados gzip e SHA-256. `git worktree add --detach` criou `/opt/apogee-site/releases/grok-30e87d6960`. O checkout principal ficou intacto.
- Mantidos projeto `apogee-site`, arquivos privados e complemento de fotos. Em `docker compose config -q`, `config --hash web` e comparação em memória mudaram apenas a revisão, a imagem e o contexto de compilação. `docker compose build web` concluiu a verificação de 119 páginas e 396 destinos.
- Imagem `sha256:795c5d18cb8e53d41e18d36d4356ed6842e796fdf89ed2f3706e36f5e5a196a0`. Verificado `scripts/validate-auth-env.mjs` sem exibir valores. No ensaio `docker run --rm --network none --read-only`, a origem HTTP e a ausência de configuração fictícia do banco e do provedor prejudicaram a entrada nos primeiros ensaios. Repetido com origem HTTPS e dados sintéticos. Conferidos o formulário com campos de e-mail e senha, a oferta com checkout indisponível, as fotos, seis arquivos CSS, a Home e a Comunidade sem erros na execução final.

### Ativação e retorno

Às 17h10min46s de Brasília, após nova verificação da base e sob as mesmas travas, concluído `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. O retorno automático não foi necessário. Os outros 21 contêineres observados mantiveram os mesmos identificadores. Sem mudança de banco, Caddy, DNS, credenciais ou configuração de pagamentos.

A URL de compra permaneceu idêntica à anterior. A oferta, a Home, a Comunidade e a entrada responderam HTTP 200. Os arquivos originais das fotos coincidiram com o Git. Pelo Mac, o HTML, os seis estilos e as duas fotos otimizadas foram confirmados por HTTPS. No navegador interno, as mesmas oito larguras passaram em produção. Conferidos o botão de preço e a simulação do Uber, sem erros no console. Às 17h12min02s a aplicação estava saudável, sem reinícios e com redes e volumes preservados. Não houve compra real, envio de e-mail, autorização de aplicativo nem teste em aparelho físico. A conversão depende do tráfego real.

Para uma reversão autorizada, conferir sob as três travas a revisão corrente e `return.txt`. Se a base tiver mudado, reavaliar antes de qualquer troca. Revisão anterior `8b5f69529870a28cf93e8ba1de247d39d1c45934` em `/opt/apogee-site/releases/estudo02-8b5f695298`, imagem `sha256:057885587e661c508c283c1d9498ba76a98c7cc1015ce1238e202eece13de91a`. Confirmar imagem e configuração, recriar somente `web` com os mesmos arquivos e opções da ativação e repetir as verificações públicas e de saúde.

## 31/12/2026 — Liquid Glass em toda a Apogee

O modelo aprovado em `34ffb6d67037fe9a55c3cef668bc120414e7bb9b` foi publicado em `ef5978ad702e2acd4f805a923d30221f17f11c11`. A base em produção era `30e87d69603c5cfd0752c15bc0ce931d38648871`. A comparação por `git diff` e `git patch-id --stable` confirmou que a diferença do aplicativo corresponde ao modelo aprovado e preserva a oferta do Grok Bot. A regra das janelas, dos menus e da validação automática está no [sistema visual](../make-it-fly-current/docs/sistema-visual.md#janelas-e-menus-flutuantes).

### Preparação e publicação

- Passaram `git diff --check`, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `npm test` na versão integrada. Pela fila do Mac, 1.233 testes passaram sem omissões. A análise de lint dos arquivos de interface manteve um aviso anterior de uso de `<img>` na administração da galeria.
- Enviada a revisão com `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/glass-$SHA`. Na VPS, conferidos o checkout limpo, a revisão ativa, a saúde do serviço e o inventário. O checkout principal foi preservado. Sob as travas de publicação, a cópia Git da aplicação anterior foi verificada com gzip e SHA-256 em `/opt/apogee-site/release-evidence/glass-ef5978ad70`.
- `git worktree add --detach` em `/opt/apogee-site/releases/glass-ef5978ad70`, `docker compose config -q`, comparação da configuração, `docker compose build web` e `node scripts/validate-auth-env.mjs`. A imagem `sha256:1a9f5068a7e11af474e5e4ee0a0ccaa5896c0edb232ced38ec882cb5f56a3f8b` passou no ensaio sem rede. Ajustada a expectativa do ensaio isolado para quatro entregáveis porque a Caixa de Ferramentas depende do catálogo publicado no banco. Em produção, a validação exigiu os cinco entregáveis e seus 25 controles.
- Às 17h48min49s de Brasília terminou a verificação de `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` com o projeto `apogee-site` e os mesmos arquivos Compose do site e das fotos. Serviço saudável, sem reinícios. Os outros 21 contêineres mantiveram seus identificadores. Redes e volumes preservados. Sem alteração de banco, credenciais, DNS ou Caddy.

### Verificação pública e retorno

Os cinco entregáveis da Comunidade abriram no Chrome nas larguras de 320, 390, 768 e 1.440 px, com temas claro e escuro em 390 e 1.440 px. As 44 verificações de janelas incluíram os cinco detalhes nas seis configurações, a loja e o link direto do Radar. Nos percursos completos de 390 e 1.440 px, verificados o menu da página inicial, a foto e o aviso da loja, as setas, o retorno ao botão de origem, o destino do plano e os controles de fechar, minimizar, restaurar e ampliar. A Trilha preservou os módulos expandidos. Toque emulado, sem aparelho físico. Usadas sessões públicas, sem autenticação, envio de formulários ou pagamentos.

Às 17h52, uma atualização da página do Grok Bot ativou `47a60f3415ad67658df575df757ef08f8f60a03b`, que tem a revisão do Liquid Glass como primeiro pai. Confirmados por HTTPS os cinco detalhes, os arquivos `apogee.css` e `interface.css` idênticos aos aprovados e HTTP 200 para a página inicial, a Comunidade, a loja, a entrada e a oferta. Em 320 px o gesto de rolagem alcançou o botão do plano, com cabeçalho e página de fundo estáveis. Conferidos o modo paisagem e o alto contraste. As 44 verificações foram repetidas na revisão final, com resultados idênticos e nenhuma exceção de página. Às 17h54min27s de Brasília, o serviço continuava saudável, sem reinícios.

A reversão automática não foi necessária. Para investigar regressão de acesso aos controles ou ao conteúdo, conferir primeiro a revisão vigente e o arquivo `return.txt` sob as travas. A base original está em `/opt/apogee-site/releases/grok-30e87d6960`, imagem `sha256:795c5d18cb8e53d41e18d36d4356ed6842e796fdf89ed2f3706e36f5e5a196a0`. Como a produção avançou, preservar os lançamentos posteriores ao preparar uma reversão autorizada. Recriar somente `web` e repetir os testes de saúde, rotas e navegação.

## 31/12/2026 — Confirmação da visita de Rosa Maria

O único novo arquivo público da oferta é `/images/produtos/confirmacao-visita-tecnico.jpg`. Recorte direto do print da apresentação do Out of Office, sem recriar texto. `jpegtran -copy none -crop 497x128+16+272` preservou as três linhas de confirmação da visita. A imagem foi conferida visualmente, com OCR e com ExifTool. Ficaram de fora os nomes, endereços de e-mail, a saudação, a assinatura e as orientações de encontro. A referência de 14.392 bytes tem SHA-256 `691f72060ab0ed4726c40da044ebd475787a14edabb96881bc4fcdeb4fe7da8b`. O teste de produto compara os bytes publicados pelo repositório com esse valor e verifica a presença da descrição acessível. A confirmação se refere a uma visita ao Técnico (Alameda).

No Mac, pela fila sequencial, passaram os 39 testes de produto, comportamento e jornadas, o ESLint com zero avisos, `npm run typecheck`, `npm run prebuild`, `python3 -B scripts/sync_actions.py`, `python3 -B scripts/check-design.py` e `git diff --check`. Na prévia isolada com as duas fotos, o recorte e o texto completo ficaram visíveis a 320, 360, 390, 430, 768, 1.024, 1.280 e 1.440 px sem rolagem horizontal. A verificação usou larguras simuladas.

### Publicação e retorno

A primeira candidata `35c23a1d` passou no teste isolado, sem ativação. A atualização visual da Apogee entrou em produção nesse intervalo. A revisão final `47a60f3415ad67658df575df757ef08f8f60a03b` integra o mesmo recorte sobre `ef5978ad702e2acd4f805a923d30221f17f11c11`. Foi conferido o escopo de seis arquivos na diferença entre essas revisões. A nova base passou novamente nas verificações locais.

Envio direto por `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/grok-$SHA`. Sob as três travas do site, foram verificados a revisão ativa, o checkout limpo, a configuração, o inventário e a cópia de retorno. Em `/opt/apogee-site/release-evidence/grok-47a60f3415`, `return.txt` e o arquivo Git da revisão anterior com gzip e SHA-256 verificados. Usados `git worktree add --detach` em `/opt/apogee-site/releases/grok-47a60f3415`, `docker compose config -q`, `config --hash web`, comparação em memória e `docker compose build web`. Passaram a verificação privada de autenticação e o ensaio sem rede da imagem `sha256:6db961e33bda21fd9f75a8cc95a4529c53ef8c8d807d8de395dcef2c498f4bd2`, incluindo o recorte com SHA-256 conferido.

Ativação concluída às 17h52min18s de Brasília. O comando `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` manteve os outros 21 contêineres e o mesmo checkout Stripe. A página, as duas fotos, o recorte e seis folhas de estilo responderam por HTTPS. O recorte coincidia byte a byte com a imagem revisada. No navegador interno as três imagens abriram nas oito larguras da prévia, sem excesso horizontal. Às 17h53min04s, serviço saudável sem reinícios, redes e volumes preservados. Sem transação de pagamento ou alteração de banco de dados.

Para retorno autorizado, confirmar sob as mesmas travas a revisão ativa e o conteúdo de `return.txt`. Reavaliar se já houver nova publicação. A revisão anterior está em `/opt/apogee-site/releases/glass-ef5978ad70`, imagem `sha256:1a9f5068a7e11af474e5e4ee0a0ccaa5896c0edb232ced38ec882cb5f56a3f8b`. Conferir a imagem e a configuração, recriar somente o serviço web com o mesmo projeto e complementos, sem recompilar, e repetir as verificações de saúde e da oferta.

## 31/12/2026 — Três etapas visíveis no curso Grok Bot

Revisão `e34aeb14ad67c143b6e08b37a1ad21c5e03446cc` na [seção de conteúdo do curso](https://www.apogee.community/produtos/sua-equipe-de-funcionarios-ia#conteudo). A lista ordenada traz Instalação, Configuração e Validação com ilustrações em SVG e exemplos ligados à mesma tarefa de agenda. A seção deixou de emitir aberturas de módulo. As perguntas frequentes mantêm seus controles e as demais ofertas mantêm a apresentação anterior.

- No Mac, em fila, passaram os 57 testes de `product-sales`, `behavior`, `pilot-journeys` e `member-experience`, o ESLint dos arquivos alterados com `--max-warnings=0`, `npm run typecheck` e `npm run prebuild` com 119 páginas e 396 destinos. Conferidos `git diff --check`, `python3 -B scripts/sync_actions.py` e `python3 -B scripts/check-design.py`. Na prévia isolada, a seção ficou legível de 320 a 1.440 px sem cortes nem excesso horizontal.
- Envio por `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/grok-$SHA`. Sob as travas do site, web e build, conferidas base ativa saudável, árvores limpas, escopo, imagem e configuração. Em `/opt/apogee-site/release-evidence/grok-e34aeb14ad`, inventário, instruções de retorno, arquivo Git da aplicação anterior verificado com gzip e SHA-256 e registros das validações.
- `git worktree add --detach` em `/opt/apogee-site/releases/grok-e34aeb14ad`. Conferidos `docker compose config -q`, `config --hash web` e comparação da configuração. Mantidos projeto, ambientes privados e complemento de fotos. `docker compose build web` e `scripts/validate-auth-env.mjs` passaram. Imagem `sha256:b44c1077e332138579742c28e6edf62c89692d40e2d5a69156822585fd563680`. No teste `docker run --rm --network none --read-only`, com credenciais sintéticas, conferidos os três exemplos, ilustrações, ausência de expansores na seção, perguntas frequentes, preço, checkout indisponível, fotos, recorte da visita, CSS, Home, Comunidade e formulário de entrada.
- Ativação às 18h09min42s de Brasília sob as mesmas travas com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Mantidos os outros 21 contêineres, o preço e a mesma URL do checkout. A oferta, Home, Comunidade e entrada responderam HTTP 200. Conferidos via HTTPS as folhas de estilo, as duas fotos e o recorte aprovado da visita. Em produção no navegador interno, as oito larguras de 320, 360, 390, 430, 768, 1.024, 1.280 e 1.440 px exibiram três etapas sem controles, textos cortados ou excesso horizontal. A primeira pergunta frequente abriu e fechou pelo teclado. Às 18h11min13s a aplicação estava saudável, sem reinícios e com redes e volumes preservados. Não houve compra real nem teste em aparelho físico.

Para retorno autorizado, verificar a revisão corrente e o arquivo `return.txt` sob as mesmas travas. Reavaliar se houver outra publicação. A versão anterior `47a60f3415ad67658df575df757ef08f8f60a03b` está em `/opt/apogee-site/releases/grok-47a60f3415`, imagem `sha256:6db961e33bda21fd9f75a8cc95a4529c53ef8c8d807d8de395dcef2c498f4bd2`. Conferir imagem e configuração, recriar apenas o serviço web com os mesmos arquivos, projeto e opções, sem recompilar, e repetir as verificações públicas e de saúde.

## 31/12/2026 — Pulsação nos controles dos entregáveis da Comunidade

A revisão `d786512ef537bb5e1af42bf07f510acabf484291` integra a pulsação de `849e442790157ab072f0639c9dadc20deb08303a` à versão publicada em `626569ced846ceb4fdc4006c13c13d0077e1b13f` e preserva as atualizações dos planos e da página inicial. O único arquivo alterado no aplicativo foi `components/community/community-editorial.module.css`. Os símbolos de abertura pulsam com um halo a cada 2,8 segundos. Ao abrir o detalhe, o movimento se limita ao controle de fechar da janela ativa. A preferência por movimento reduzido desliga os dois efeitos.

### Verificações e troca

A tentativa inicial em `849e442790` sobre `e34aeb14` falhou na verificação da Comunidade após a troca. O retorno automático restaurou a versão anterior saudável. A primeira asserção não identificou a causa. A validação passou a discriminar cada detalhe e a exigir três leituras completas seguidas. O bloqueio de versões impediu novas trocas sobre bases desatualizadas. Nas integrações seguintes, `git diff` e `git patch-id --stable` confirmaram que a diferença no aplicativo continuava idêntica à pulsação testada.

- Passaram `git diff --check`, `python3 -B scripts/check-design.py` e os 25 testes de `node --test tests/community-sales-design.test.mjs tests/community-navigation.test.mjs tests/action-contract.test.mjs`. A prévia local em loopback usou o catálogo simulado. Tarefas de projeto executadas pela fila do Mac.
- Envio por `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/pulso-$SHA`. Sob as travas da VPS, conferidos o estado limpo do Git, a revisão ativa, o hash da configuração e o escopo do aplicativo. Cópia Git da versão anterior conferida por gzip e SHA-256 em `/opt/apogee-site/release-evidence/pulso-d786512ef5`. Criado o diretório `/opt/apogee-site/releases/pulso-d786512ef5` com `git worktree add --detach`.
- `docker compose config -q`, comparação dos parâmetros, `docker compose build web`, `node scripts/validate-auth-env.mjs` e ensaio isolado sem rede. Confirmados o CSS da pulsação, os quatro detalhes independentes do banco e os controles da janela. A Caixa de Ferramentas foi exigida em produção, com o catálogo ativo.
- Às 18h53min20s de Brasília, concluída a validação de `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Imagem `sha256:cff1039f674a4f0a4b09a0ded274d780aca37c0295e3668cb808f0aec1bfaa04`. O site ficou saudável, sem reinícios. Os outros 21 contêineres mantiveram seus identificadores. Não houve mudanças em redes, volumes, credenciais, DNS, Caddy ou banco de dados.

### Resultado em produção e retorno

Na ativação final, a primeira resposta HTTP 200 veio sem a Caixa de Ferramentas. O item apareceu na segunda resposta e permaneceu nas seguintes. Os cinco detalhes e seus 25 controles passaram em três leituras internas seguidas e em outras três por HTTPS. O CSS público continha as duas animações e a consulta de movimento reduzido. A disponibilidade inicial do catálogo depende de uma consulta ao banco. A causa da ausência transitória não foi isolada.

Na prévia e em produção, os cinco entregáveis passaram em quatro configurações de Chrome, totalizando 20 percursos por ambiente. Testados 390 px em tema claro, 320 px em tema escuro e 1.440 px nos dois temas. Os símbolos variaram de tamanho sem alterar o alvo de 44 × 44 px. Ao abrir uma janela, os demais sinais de abertura pararam de pulsar. Verificados retorno de foco, teclado, movimento reduzido e ausência de excesso horizontal. Sem exceções registradas na página. No navegador interno, os cinco detalhes abriram e fecharam com retorno do foco ao respectivo cartão. No celular, o toque foi emulado. O Espelhamento do iPhone exigiu autenticação local via Touch ID. Nenhum envio de formulário ou pagamento.

A versão anterior está em `/opt/apogee-site/releases/home-626569ced8`, imagem `sha256:c26ccc73845844dabca5d366c54abd2e9aba79fc801128a7eed32f39f3113535`. Se os controles se tornarem inacessíveis, comparar a versão vigente com `return.txt` sob as travas antes de uma reversão autorizada. Preservar publicações posteriores, recriar apenas `web` e repetir os testes de navegação e saúde.

## 31/12/2026 · Botões globais e seletor do site

Publicação autorizada da revisão `45d0de57903abdeb2c38ec9870c88d99f42d240e` em 31/12 às 19h49min25s de Brasília. Os modelos, as cores por tipo de ação e a troca pelo painel estão no [guia dos botões](design/ctas-globais-c-2026-12-31.md). O modelo inicial é C. A configuração de produção permaneceu no padrão.

### Integração e verificações

- Aplicado o trabalho da prévia `7babf350` sobre a revisão da Caixa `32aec408`. Durante a validação, entrou a home `68197e06bbe4d736d9e61b379d69d0fe6b540166`. O merge preservou o movimento dos benefícios nos dois sentidos. A opção de preservar a peça visível ao redimensionar vale para a vitrine. Os arquivos da rolagem dos benefícios, de preços, de cobrança e da consulta de ferramentas permaneceram idênticos aos do site ativo.
- Executados em série na fila do Mac `npm run prebuild` (120 páginas, 397 destinos), `npm run typecheck`, `npm run check:actions`, `npm --prefix ../radar-academico run prebuild` (9 páginas, 4 destinos), `python3 -B scripts/check-design.py` (sem achados), `python3 -B scripts/sync_actions.py` e `git diff --check`. O ESLint da tela nova passou. O lint mais amplo indicou o aviso preexistente do link da folha global em `app/layout.tsx`. A folha foi preservada.
- A primeira rodada de integração revelou sete falhas. Registrada a página administrativa no inventário sem rastreamento público e ajustadas as verificações do layout, do menu, de leitura do material privado e do filtro de visibilidade da Caixa. A verificação da estrutura original do evento conserva o hash anterior. Passaram os 79 testes direcionados e a repetição completa de `npm test`, com 1.252 aprovados e nenhum ignorado.

### Publicação e retorno

- `git push apogee-vps:/opt/apogee-site/repo $SHA:refs/apogee-releases/cta-$SHA`. Sob as travas `/opt/apogee-site/.deploy.lock`, `/run/lock/apogee-site-web-release.lock` e `/run/lock/apogee-build-v1.lock`, verificados SHA, ancestralidade, saúde, checkouts limpos, lista de alterações, configuração, armazenamento, redes e imagem anterior. Cópia com `git archive`, `gzip -t` e `sha256sum -c`. Evidências em `/opt/apogee-site/release-evidence/cta-45d0de5790`.
- `git worktree add --detach` em `/opt/apogee-site/releases/cta-45d0de5790`. No projeto `apogee-site`, mantidos o ambiente existente e os arquivos `docker-compose.yml` e `event-photos.compose.yml`. `docker compose config -q`, `config --hash web`, comparação dos parâmetros, `docker compose build web` e `node scripts/validate-auth-env.mjs` passaram. A imagem `sha256:f46f8930327d121ac043bc1083d2375d797067121e86841e33b6e6b693d874e2` passou no ensaio sem rede com autenticação sintética, preços, destinos, Loja, home, sete folhas de estilo e proteção da administração.
- Após reconferir a base, ativado somente `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`, com proteção de retorno. A folha canônica coincidiu com a revisão. Mesmos volumes, redes e 21 demais contêineres. Às 19h53min22s a revisão continuava saudável com zero reinícios. Sem migração, mudança de DNS, Caddy ou alteração do serviço privado de ingestão do Radar.
- No navegador interno, conferidas a home e a integração de IA, a navegação dos benefícios, a vitrine com quatro fotos, a segunda peça ao redimensionar, seu link na Loja, a ampliação da foto e a abertura do aviso. Confirmados o destino `/comunidade#planos`, o anual de R$ 1.438,80, seu equivalente mensal de R$ 119,90, o botão verde de 54 px e os detalhes da Caixa. Com a sessão existente, conferidos painel de membros, Radar, calendário, coleções, benefícios, ferramentas, fórum, blog, assinatura, suporte, eventos e administração, inclusive as prévias e o indicador C. Também verificadas páginas públicas de blog, galeria, evento, privacidade e termos. Emulação de larguras de celular e desktop, por amostragem. Sem compra, disparo, cadastro real ou troca de modelo em produção.
- Para reversão autorizada, sob as mesmas travas, conferir a versão corrente e `return.txt`. Se houver publicação posterior, reavaliar a base. A revisão anterior está em `/opt/apogee-site/releases/home-68197e06bb`, imagem `sha256:0bade5e238ab156afe666d726c326b32cbaab704784c20b28da8edd70c318b51`. Conferir a imagem e o hash da configuração e recriar somente `web` usando o mesmo comando de ativação com a revisão anterior. Repetir os testes de saúde e navegação. Para mudar apenas o modelo, usar a tela administrativa sem trocar a revisão.

## 01/01/2027 · Página e medição do Grok Bot

O usuário autorizou publicar a página e a medição na VPS e manter os anúncios desligados. Base `6452e26a4bb555bf865255ffc143aecd9635a4c7`, página `c2aa5a0b`, medição `d99a8cb2`, `de44391b` e `97e11ad2`. A revisão integrada é `4b99e86c8ca59fbaad914c1774f41e0c6dde5b93`. Os 34 arquivos do escopo alteram a oferta, os exemplos, a FAQ, a medição com preferências, os relatórios e os testes. Não houve migração de banco, alteração de preço ou ativação de campanha.

### Validação local

- Na fila única do Mac, `node --test --test-concurrency=1 tests/product-sales.test.mjs tests/action-*.test.mjs tests/creation-actions.test.mjs tests/grok-pixel.test.mjs tests/pilot-observer.test.mjs` passou em 69 de 69 testes. `node scripts/action-contract.mjs web` e `node scripts/navigation-contract.mjs web` aprovaram as ações e 400 destinos em 120 páginas. ESLint dos componentes revisados e `python3 -B scripts/check-design.py` passaram.
- O primeiro teste do observador perdeu o toque no ícone decorativo do Uber. A correção em `97e11ad2` preserva as exclusões e identifica o botão. A equipe de medição confirmou no navegador interno em ambiente isolado um registro por toque, inclusive no Uber, na pergunta sobre custo e na compra simulada. Informou também que passaram os 28 testes de integração de SQL, pagamento e CSV.
- Na prévia de componentes no navegador interno, as larguras 320, 390, 768, 1280 e 1440 px ficaram sem rolagem horizontal. As sete perguntas abriram e fecharam no local com teclado e foco preservado. O teste não usou cartão, Pix nem uma conversão paga.
- A cópia limpa ainda não tinha declarações geradas para WebP. A geração padrão requer Webpack por causa de `cssChunking`. Com `node node_modules/next/dist/bin/next typegen --webpack` seguido de `node node_modules/typescript/bin/tsc --noEmit --incremental false`, a verificação passou sem alterar a home.

### Publicação

- Enviado o SHA por `git push --no-follow-tags apogee-vps:/opt/apogee-site/repo "$SHA:refs/apogee-releases/grok-pagina-$SHA"`. Na VPS, sob as travas de deploy, serviço web e compilação, confirmados o contêiner ativo saudável, os checkouts limpos e a configuração. O arquivo de retorno da revisão anterior foi gerado com `git archive` e verificado com `gzip -t` e `sha256sum -c`.
- Em `/opt/apogee-site/repo`, executado `git worktree add -q --detach /opt/apogee-site/releases/grok-pagina-4b99e86c8c "$SHA"`. Usados o projeto Compose `apogee-site`, os arquivos `docker-compose.yml` e `event-photos.compose.yml` da nova árvore e os arquivos de ambiente existentes. Mantida a configuração da versão anterior. Executados `docker compose build web`, validação de ambiente e teste da imagem sem rede antes da ativação com `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`.
- Ativada às 21h30min38s de Brasília, com imagem `sha256:fd1d39ecdc042293c4f2fbe823e53b94267ddb2e47155a116ba9828f77735533`. Em produção, HTTPS 200 para home, Comunidade, privacidade e curso. Validados o único link de compra, os seletores, as novas chamadas, o link para preferências e os três WebP pelos hashes. Conferidos no navegador interno a foto, a conversa de Rosa, o mapa, a oferta de R$ 97,00, o selo de compra segura e a expansão e o fechamento de uma resposta sem janela. Às 21h32min30s, web saudável e sem reinícios. Volumes, redes e os outros 21 contêineres preservados.
- Evidências e cópia da versão anterior em `/opt/apogee-site/release-evidence/grok-pagina-4b99e86c8c.IZljlQ`. Para uma reversão autorizada, comparar a versão ativa a este registro sob as mesmas travas, confirmar os dados de `return.txt` e a imagem anterior `sha256:9955d864ae9e9512ffd09a9650e46de03883328a8a15c6e02227e45710e4fc72` antes de reativar somente o web com a árvore `/opt/apogee-site/releases/grok-6452e26a4b`. Se houver publicação posterior, reavaliar a base.

## 01/01/2027 · Primeira pergunta do curso e demonstração de Reuniões

O usuário autorizou a nova publicação da FAQ e, no mesmo pedido em andamento, retirou a conversa de Reuniões e a chamada “Quero criar meus agentes”. A revisão `6416e3ef70f15b399d6d85611d55534d988c3215` inclui a FAQ `0d9341c1` sobre a base publicada da campanha `bec37f64d92bed444e2ec67d1f906e4643f0b603`. A base já continha a nova pergunta da equipe e a remoção do link “Testar uma conversa” (`2f9d5497`). O ajuste dos cinco arquivos preservou os aplicativos, a seleção de intervalo, o número de perguntas e seus identificadores, a medição e o checkout. Sem alteração do banco, da configuração ou dos anúncios neste ajuste.

### Verificação

- Na fila do Mac, `node --test --test-concurrency=1 tests/product-sales.test.mjs tests/action-*.test.mjs tests/creation-actions.test.mjs tests/pilot-observer.test.mjs` passou em 62 testes. `node scripts/navigation-contract.mjs web` conferiu 120 páginas e 398 destinos. `python3 -B scripts/check-design.py` e `git diff --check` não apontaram problemas.
- Na prévia no navegador interno, “Preciso saber programar?” apareceu em primeiro lugar e abriu a resposta na mesma seção. Em 390 e 1280 pixels, a opção sem pausa mostrou 9h30 e a pausa de 30 minutos mostrou 10h. O horário inicial foi 9h45, sem diálogo nem chamada de compra na demonstração.
- Executado `git push --no-follow-tags apogee-vps:/opt/apogee-site/repo "$SHA:refs/apogee-releases/grok-faq-$SHA"`. Sob as travas da VPS, verificados o SHA ativo, o checkout, o escopo dos cinco arquivos, o hash da configuração e o backup por `git archive`, `gzip -t` e `sha256sum -c`. Criada a árvore limpa com `git worktree add -q --detach /opt/apogee-site/releases/grok-faq-6416e3ef70 "$SHA"`.
- Na VPS, `docker build --target dependencies` forneceu as dependências do projeto. A suíte `node --test --test-concurrency=1 tests/product-sales.test.mjs` passou nos 17 testes em contêiner isolado com fontes somente para leitura e sem rede. ESLint também aprovou os componentes e testes alterados. Usados `docker compose build web`, a configuração vigente do projeto `apogee-site` e os arquivos `docker-compose.yml` e `event-photos.compose.yml` da nova revisão.
- Com a imagem `sha256:5ac99b060b91517484d0e1810e6ed879f2c67c7a8e5b2cc5e4c586b5eba92897` aprovada sem rede, ativado somente o serviço web por `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web` às 22h22min31s de Brasília. Os outros 21 contêineres, as redes e os volumes foram preservados. O serviço seguia saudável e sem reinícios às 22h23min09s. O disco da VPS indicava 5,9 GiB disponíveis. Conferir a disponibilidade antes da próxima compilação.
- HTTPS 200 no curso, na política de privacidade, na home e na Comunidade. Confirmados os três WebP pelos hashes e a presença de apenas um checkout. No navegador interno, a demonstração mostra o horário e a pausa, sem o diálogo de Reuniões e sem o botão anterior. A primeira pergunta abriu na página pública com a nova resposta. Não houve abertura de checkout, compra ou ativação de anúncio nesta rodada.
- Evidências, cópia e `return.txt` em `/opt/apogee-site/release-evidence/grok-faq-6416e3ef70.rk4Skc`. Para retorno autorizado, comparar a revisão ativa com este registro sob as mesmas travas e reavaliar a base se houver publicação posterior. A árvore anterior é `/opt/apogee-site/releases/grok-medicao-bec37f64d9`, imagem `sha256:7d481c1fccf7aee19dcf7de7502c793765c59c26a6aeed58ff4085d24b45e61b`.

## 01/01/2027 · Cartões, caso da Rosa e botões do Grok Bot

Publicação autorizada para retirar a seção com a imagem da equipe e os controles de intervalo e usar o selo original da Stripe. No mesmo pedido, o usuário solicitou movimento nos cartões e no caso da Rosa e novos textos nos dois botões. A revisão `6ca4efa137fcff19c9efc8a3bfba6984c654001c` inclui `0103fa07` sobre a versão ativa `6416e3ef70f15b399d6d85611d55534d988c3215` e o registro da publicação anterior. São 12 arquivos do site e um registro neste documento.

- A seção `#simular` saiu. Os quatro aplicativos funcionam em `#equipe`. A conversa e o mapa do Uber permanecem em `#sobre`. As animações acompanham a rolagem nos navegadores compatíveis e os elementos ficam estáticos com movimento reduzido. “Criar agora” em `#duvidas` aponta para `#oferta`, onde “Comprar agora” preserva o destino da compra. O SVG veio do [kit oficial da Stripe](https://stripe.com/br/newsroom/information), arquivo `Powered by Stripe - blurple.svg`, SHA-256 `73288dd8b1c08db71a1b7366d544e79a57d28fe78aa42b45206f51fc1c340621`.
- Na fila do Mac, `node --test --test-concurrency=1 tests/product-sales.test.mjs tests/action-*.test.mjs tests/creation-actions.test.mjs tests/grok-pixel.test.mjs tests/pilot-observer.test.mjs` passou em 70 testes. Ações, navegação (120 páginas e 398 destinos), ESLint no escopo alterado, `next typegen --webpack`, `tsc --noEmit`, `python3 -B scripts/check-design.py` e `git diff --check` passaram. Na prévia isolada no navegador interno em 390 e 1280 px, verificados os cartões, a rolagem com e sem movimento reduzido, a navegação por teclado e o toque em “Criar agora”. A prévia usou pagamento fictício. A suíte que abre navegador externo não foi executada.
- Executado `git push --no-follow-tags apogee-vps:/opt/apogee-site/repo "$SHA:refs/apogee-releases/grok-bots-$SHA"`. Com as travas da VPS, conferidos base, escopo, limpeza, configuração e backup por `git archive`, `gzip -t` e `sha256sum -c`. Criada a árvore `/opt/apogee-site/releases/grok-bots-6ca4efa137` com `git worktree add -q --detach`. Compilação com `docker compose build web` no projeto `apogee-site` com os arquivos `docker-compose.yml` e `event-photos.compose.yml`.
- Após verificação isolada sem rede da imagem `sha256:d8269421937f185da4aa0c3c42553b3ef2384e18460590349c67523cd1c7d000`, ativado apenas o web às 22h48min15s de Brasília por `docker compose up -d --no-deps --no-build --pull never --force-recreate --wait --wait-timeout 150 web`. Mesmas redes, volumes e 21 outros contêineres. Saudável, zero reinícios às 22h57min32s. Disco em 95% com 5,5 GiB disponíveis. Conferir a capacidade antes da próxima compilação.
- HTTPS 200 no curso, na privacidade, na home e na Comunidade. Confirmados os hashes do selo, mapa e motorista. O navegador interno confirmou as sete perguntas, os quatro aplicativos, a ausência da seção antiga, as imagens, os textos e os destinos dos dois botões, além da posição do selo sob a compra. Não houve abertura do checkout, pagamento, ativação de anúncio ou mudança nas configurações de medição nesta publicação.
- Evidências, cópia e `return.txt` em `/opt/apogee-site/release-evidence/grok-bots-6ca4efa137.7O4MIP`. Para retorno autorizado, conferir revisão e configuração sob as mesmas travas e reavaliar caso tenha ocorrido publicação posterior. Árvore anterior `/opt/apogee-site/releases/grok-faq-6416e3ef70`, imagem `sha256:5ac99b060b91517484d0e1810e6ed879f2c67c7a8e5b2cc5e4c586b5eba92897`.

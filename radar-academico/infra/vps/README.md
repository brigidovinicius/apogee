# Radar Acadêmico na VPS

O Radar é um serviço de coleta separado do site Apogee. Ele possui Postgres,
volume e rede internos próprios. A única ligação com a Apogee é a rede externa
`apogee_radar_bridge`, compartilhada exclusivamente pelo `web` do Radar e pelo
`web` da Apogee. Não há porta publicada no host, domínio público ou acesso ao
banco por essa ponte.

```text
fontes oficiais -> scheduler -> Radar web -> Radar Postgres
                                      |
                  apogee_radar_bridge (APIs privadas do Radar)
                                      |
                                Apogee web -> navegador
```

O scheduler aciona a ingestão. Descobertas e mudanças válidas entram
automaticamente no catálogo quando a fonte, as evidências, o estado das inscrições
e o prazo passam nas validações do servidor. A API que a Apogee consome fica
submetida a RLS e só retorna itens publicados e vigentes; o painel gerencia as
mesmas fichas ao vivo, sem fila de aprovação. A ativação de uma fonte continua
dependendo de auditoria separada.

## Primeiro deploy autorizado

**SEC-05:** antes de usar o runtime com pools separados, seguir
`docs/radar-security-sec05.md` na raiz do repositório. A migração `0038` cria
`radar_owner` (NOLOGIN), `radar_reader` e `radar_editor`, sem senhas no Git.
Provisione credenciais próprias fora do Git e preencha `DATABASE_READER_URL`,
`DATABASE_EDITOR_URL` e `DATABASE_MIGRATION_URL` no arquivo de operador protegido.
`DATABASE_URL` não é mais aceita pelo web. O Compose usa uma lista explícita de
variáveis: somente o perfil migrate recebe a credencial elevada; o scheduler não
recebe credenciais do banco. Se usar arquivo diferente de `.env`, passe
`docker compose --env-file /caminho/protegido ...` em cada comando.
Nada disso autoriza migração, troca de credenciais ou deploy automaticamente.

1. Crie `/opt/radar-academico`, coloque nele o checkout aprovado e copie
   `infra/vps/.env.example` para `infra/vps/.env` com modo `0600`.
2. Gere os segredos apenas no arquivo protegido. Não os envie em comandos,
   commits ou logs.
3. Crie uma vez a rede de ponte:

   ```sh
   docker network create apogee_radar_bridge
   ```

4. Execute a migração uma única vez e confira o resultado:

   ```sh
   cd /opt/radar-academico/repo/infra/vps
   APOGEE_RELEASE_SHA="$(git -C ../.. rev-parse HEAD)"
   export APOGEE_RELEASE_SHA
   docker compose config -q
   docker compose up -d postgres
   docker compose --profile migrate run --rm migrate
   docker compose up -d web scheduler
   docker compose ps
   ```

5. Só então conecte o `web` da Apogee à mesma rede e configure
   `RADAR_ACADEMICO_API_URL=http://radar-academico:3000/api/public/opportunities`,
   `RADAR_ACADEMICO_ADMIN_API_URL=http://radar-academico:3000/api/internal/editorial/sources`
   e um `RADAR_ACADEMICO_ADMIN_API_TOKEN` dedicado, igual nos dois serviços.
   Esse token serve apenas à ponte server-to-server de `/admin/radar` e não é
   encaminhado ao navegador. A mesma ponte alcança `/api/internal/editorial/opportunities`
   e `/api/internal/editorial/import` sem criar uma segunda credencial.

## Cursos e publicação automática

As migrações `0005_courses_national_scope.sql`, `0006_crawl_progress.sql`,
`0007_automatic_live_catalogue.sql` e `0008_opportunity_categories.sql` adicionam
cursos, execução da coleta, catálogo ao vivo e as sete categorias de navegação.
`0009_discovery_watchlist.sql` adiciona um banco privado de páginas observadas,
links candidatos e edições anuais. O scheduler existente na VPS os consulta
continuamente, com publicação automática dos candidatos depois da validação
da fonte, do prazo e das condições de inscrição. O painel `/admin/descoberta` permite cadastrar novas
páginas e acompanhar a agenda; novas páginas começam pausadas.
`0010_discovery_official_audit.sql` registra a conferência das páginas oficiais
da curadoria inicial e pausa qualquer alvo sem revisão. O banco rejeita ativar
uma página não verificada ou mudar sua URL mantendo a revisão antiga. No painel,
uma nova página só pode ser ativada após registrar a evidência de autoria oficial
e as condições de consulta. Sites de terceiros não são monitorados.
As novas fontes começam pendentes e inativas. Autorizar uma
fonte exige conferir domínio, localização e condições de consulta; fichas válidas
publicam automaticamente, sem revisão humana intermediária.

Os CSVs históricos não comprovam inscrições atuais. Reconsulte a fonte e o prazo
antes de importar ou cadastrar. Na Apogee, `/admin/radar` gerencia o mesmo catálogo
público com criar, editar e excluir; a configuração de fontes fica na vista
`?vista=fontes`. Veja `docs/radar-prd.md` na raiz do repositório.

Não execute comandos em `/opt/sistema-de-locacao`, não publique a porta 3000 e
não crie exceções no firewall. Antes da primeira migração, faça um backup do
volume `radar_academico_pgdata` assim que ele existir.

## Avisos optativos do Radar

A migração `0022_event_monitoring.sql` amplia somente a exceção de eventos sem prazo: inscrição aberta, evidências oficiais e início confirmado. A política pública retira o evento no início (ou no começo do dia em Brasília quando não houver hora confirmada), mantendo a ficha armazenada.

Inscrições de acompanhamento e mensagens ficam em tabelas privadas com RLS. A mesma rotina protegida de ingestão processa mudanças e envia até cinco mensagens por ciclo. A Apogee expõe somente um formulário com consentimento, confirmação e cancelamento; não encaminha chave, servidor interno, email de outro assinante ou callback arbitrário ao navegador.

Para ativar, confirmar a conta **Free** do Resend e o domínio remetente, manter overages desativados e registrar a chave de envio restrita a `apogee.community` somente no `.env` protegido da VPS. Preencher `RADAR_RESEND_API_KEY`, `RADAR_RESEND_FROM=contato@apogee.community`, `RADAR_RESEND_DOMAIN_VERIFIED=true` e `RADAR_ALERTS_ENABLED=true`. O servidor impõe no máximo 50 tentativas/dia; não elevar sem autorização. Não precisa de senha da caixa Hostinger. Preservar os MX de recebimento da Hostinger ao adicionar os registros de autenticação indicados pelo Resend.

Antes de cada implantação: backup com checksum e restauração isolada; deploy da Apogee compatível antes de liberar eventos sem prazo no Radar; migração aditiva e imagem no mesmo SHA. Validar o catálogo comum e o ciclo subscribe → confirmação → mudança → cancelamento. Se envio estiver desativado, a API rejeita novos cadastros e a UI informa que os avisos estão em preparação, sem prometer envio.

Rollback: desativar `RADAR_ALERTS_ENABLED`, pausar scheduler e voltar à imagem anterior. Preservar as novas tabelas/fila e a migração aditiva. A versão antiga da Apogee não aceita `not_informed`; desativar fontes novas com essa modalidade antes de reverter o consumidor. Não restaurar um dump sobre inscrições ou oportunidades novas sem reconciliação.

## Descoberta diária, reprocessamento e troca da API

O scheduler roda continuamente. Em três de cada quatro posições de um lote, links inéditos das últimas 72 horas têm prioridade. A posição restante permite reavaliar links já bloqueados. Mudanças nas páginas oficiais continuam acionando rechecagens. O processamento de uma ficha pode resultar em publicação, atualização, bloqueio ou nova tentativa.

Para reprocessar uma ficha de descoberta, chame a API interna com a credencial do cron e o identificador do link. A chamada usa o mesmo coletor e a mesma validação do scheduler.

```text
POST /api/cron/ingest-official-sources?leadsOnly=1&leadId=<UUID>
Authorization: Bearer <credencial do cron>
```

No CNPq, o Radar compara a página oficial com o edital PDF vinculado à mesma chamada. Para publicar, verifica o número do edital, o prazo de submissão, o horário de Brasília, a elegibilidade e as instruções da Plataforma Integrada Carlos Chagas.

A coleta consulta a fonte oficial diretamente. A sobreposição `firecrawl.compose.yml` usa a API local de renderização apenas para páginas autorizadas que dependem de JavaScript. Configure `RADAR_RENDER_API_URL` no arquivo de ambiente protegido para escolher entre a API local (`http://radar-firecrawl:3002/render`), a coleta direta (`off`) e um endpoint HTTPS compatível. Para um endpoint alternativo, defina o token separado `RADAR_RENDER_API_TOKEN`. O contrato recebe `{url, resources}` via POST e devolve `{url, engine: "local-browser", html}`. Recrie apenas o serviço `web` para aplicar a configuração. Se a API estiver indisponível ou devolver uma resposta inválida, o Radar conserva a resposta direta. A rotina de publicação exige evidência oficial para cada oportunidade.

Para conferir a rotina diária, compare os horários de criação, publicação e rechecagem no banco com o log do scheduler. O contador legado `published` também soma atualizações de fichas válidas.

## Publicações diárias às 10h de Brasília

A descoberta, a validação de fontes oficiais e a atualização de fichas publicadas continuam no agendador existente. Cada nova ficha validada automaticamente recebe o próximo horário de publicação das 10h em `America/Sao_Paulo`. Catálogo, detalhes e calendários só liberam a ficha a partir desse horário. Fichas encerradas antes da liberação seguem as verificações normais de prazo e estado. A edição editorial mantém sua operação habitual.

O Compose define `RADAR_DAILY_PUBLICATION_HOUR=10` por padrão. A mudança do relógio civil é calculada no PostgreSQL. A publicação usa as consultas do catálogo e o horário já armazenado, por isso independe de uma chamada à API ou de um ciclo exatamente às 10h.

A rotina padrão tem `RADAR_AUTOMATIC_DISCOVERY_AI=false` e valida fontes diretamente. Em produção, o controle `radar_ai.control.manual_paused` também deve permanecer ativo até uma autorização separada de uso de IA. O renderizador local e a API privada do Radar seguem com as credenciais restritas aos serviços de servidor.

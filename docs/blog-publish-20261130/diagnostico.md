# Blog Apogee: diagnóstico de 30/11/2026

Coleta feita em 30/11/2026, entre 21h44 e 22h05 (BRT). Na VPS fiz apenas leituras: `docker ps/inspect/logs`, `systemctl`, `cat` de configuração não secreta e SELECTs em transação `default_transaction_read_only=on`. Não houve escrita, restart nem deploy.

## 1. Resumo

O worker está no ar e saudável, mas **não tem pauta que passe no portão factual**. Desde 25/11, o catálogo curado de explicativos (90 pautas) está **100% consumido**. O que restou foi:

- notícias de RSS, que não encontram fonte primária ou independente;
- explicativos "renováveis" gerados automaticamente (`auto-*`), cujas duplas de fontes não convergem nos fatos críticos.

Resultado: 1 matéria em 30/11 e 0 em 26, 28 e 29/11. Não é queda de serviço, chave expirada nem cota estourada.

## 2. Evidências

### 2.1 Publicações por dia (blog_post, data visível em BRT)

| dia | matérias |
|---|---|
| 25/11 | 10 (catch-up, catálogo curado) |
| 26/11 | 0 |
| 27/11 | 1 (#102) |
| 28/11 | 0 |
| 29/11 | 0 |
| 30/11 | 1 (#103, Cloud Shell, `scheduled_at` 16h45) |

As matérias automáticas ficam com `status='scheduled'` e `published_at` nulo. O site considera públicas as linhas `scheduled` com `scheduled_at <= now()` (`lib/blog/data.ts`, `publicCondition`).

### 2.2 Infra e configuração: tudo ok

- `apogee-site-blog-worker-1`: Up, healthy. Imagem `apogee-blog-worker:eee6bf8`, iniciada às 16h25 (BRT) de 30/11.
- `blog_worker.control`: `paused=false`, heartbeat atual.
- `publication_policy`: `enabled=t`, janela 10h–19h, `catch_up_enabled=t`.
- `/opt/apogee-blog/config/policy.json`: `generation_enabled=true`, `operator_commands_only=false`, `automatic_explainers_enabled=true`, `new_drafts_per_day_cap=10`, `google_daily_calls_cap=40`.
- Acesso Google: `status: valid` em todos os ticks.
- `openai_circuit`: `blocked=f`.
- Consumo de 30/11: 13 comparações Google, 1 imagem e 1 texto OpenAI. Está longe dos tetos.

### 2.3 Funil travado (logs das últimas 5h e banco)

Os logs do container só cobrem o período desde o restart, às 16h25 BRT: 113 ticks. O container anterior foi substituído, então não há log de 48h no `docker logs`.

| research.reason | ticks |
|---|---|
| reference_captured (descoberta de referência, sem pauta) | 50 |
| research_primary_missing | 40 |
| research_independent_missing | 10 |
| research_source_unavailable | 5 |
| research_reference_unregistered | 3 |

Em 110 dos 113 ticks, `generation` ficou em `idle / waiting_for_evidence` e `publication` em `waiting_for_eligible_article`. Só um tick gerou matéria (post 103, 16h31) e ela foi agendada para 16h45 (`catch_up_15m`).

Estágio de pesquisa por dia (`candidate.artifact.research`):

| dia | primary_missing | article_missing | independent_missing | research_prepared |
|---|---|---|---|---|
| 26/11 | 131 | 20 | 8 | 0 |
| 27/11 | 103 | 23 | 6 | 1 |
| 28/11 | 44 | 19 | 1 | 0 |
| 29/11 | 61 | 22 | 5 | 0 |
| 30/11 | 153 | 33 | 28 | 1 |

O catálogo curado (`make-it-fly-current/lib/blog/explainer-catalog.json`) tem 90 pautas e **0 sem uso**. Situação das pautas usadas:

- 18 agendadas;
- 31 viraram rascunho ou publicação;
- 19 retidas por `critical_fact_unresolved`;
- 12 retidas por `compatibility_below_90`;
- 4 retidas por `independence_unverified`;
- as demais retidas por outros motivos.

Comparações de 30/11: 13 no total, 12 retidas (`critical_fact_unresolved`, `independence_unverified`, `compatibility_below_90`) e 1 publicada (#103).

Notícias: há 7.419 candidatas `ready`, mas nenhuma chega a dossiê. Outras 188 estão em `held / source_changed_after_reservation` (o RSS mudou depois da reserva e a candidata fica retida de forma permanente). Os feeds trazem muita oferta de varejo (Black Friday, descontos), que não tem fonte primária.

### 2.4 Matéria do HUMAN.md

Em `public.blog_post` **não existe rascunho** sobre o HUMAN.md: a busca por human/HUMAN.md/manifesto em título, corpo e slug retornou 0 linhas.

Existe uma pauta no worker:

- candidate `57c6366b2878c97400909c4aaf8489d4b2a9db9d25dc8ae8a6fdbf76bcec1e15`;
- key `human-md-decisoes-da-equipe-com-ia`;
- adicionada no commit `21ef876` e na migração `020-human-md-references.sql`;
- está em `held / independence_unverified`.

O dossiê compara human-md.ai com o post da Microsoft Research. Resultado: 0 de 5 fatos convergentes, com bloqueios `independence_unverified`, `critical_fact_unresolved` e `compatibility_below_90`. É o motivo estrutural: as teses de um manifesto só existem na fonte primária, e uma pesquisa independente nunca vai "confirmar" a opinião da autora.

Não há texto gerado para reaproveitar. Escrevi a matéria do zero (arquivo 01).

### 2.5 Deploy

- `/human` e `/HUMAN.md` respondem **404** às 22h00 (BRT).
- O web foi reconstruído às 21h42 (BRT) a partir de `7bbf6b9` ("feat(members): surface profile editing and Radar personalization"). Esse commit **não contém df86f16**; o df86f16 nem existe no clone `/opt/apogee-site/repo`.
- O worker de produção roda `eee6bf8`, da branch `fix/blog-automatic-replenishment-20261130`. Essa branch **não tem PR e não está na main**: são 42 commits à frente, 34 arquivos em blog-worker. A main está atrás do código que roda em produção.
- Durante a coleta, o PR #226 apareceu mergeado na main (`b40a676`, 21h45 BRT).

## 3. Causa raiz

1. **Estoque esgotado.** O catálogo curado de 90 explicativos era o que sustentava as 10 por dia. Ele acabou em 25/11.
2. **As fontes de reposição não passam no portão.** O portão exige, para cada fato crítico, convergência entre publishers independentes (`facts-v1-90-critical-independent`, ≥90% de compatibilidade).
   - As notícias de RSS (muito varejo) não acham fonte primária ou independente.
   - Os explicativos `auto-*` e a pauta do HUMAN.md juntam fontes que falam de coisas complementares, não dos mesmos fatos.
3. **Ninguém foi avisado.** O worker reporta `alive/healthy` enquanto a produção cai para 0–1 por dia. O próprio README diz que "saúde do processo não equivale a dez matérias prontas", mas não existe sinal de esgotamento no snapshot.

Agravante operacional: produção roda código fora da main. Por isso, o CI da main (com o teste `postgres-integration.mjs` já quebrado) não valida o que está no ar.

## 4. Correção proposta (código)

A correção foi enviada no PR #228 (`cursor/blog-supply-visibility-20261130`), sobre a base `fix/blog-automatic-replenishment-20261130` (eee6bf8).

- `blog-worker/src/explainers.mjs`: nova `explainerSupply(plans, existing)` que devolve `{catalog, untried, published, held, recoverable, exhausted}`.
- `blog-worker/src/store.mjs`: `recordAutomaticOutcome` grava `snapshot.operation.supply` em `blog_worker.control`, para o painel `/admin/posts/pipeline` e para alertas. A query de supply está protegida com try/catch para não derrubar o heartbeat.
- `blog-worker/test/explainers.test.mjs`: teste novo cobrindo catálogo novo, parcial e esgotado. Teste adicional para try/catch de supply.
- `npm test` (unit): 194/194 passando.

Com os dados de hoje, o snapshot mostraria `untried=0`. O catálogo esgotado ficaria visível e não passaria em silêncio.

Correções estruturais (a decidir com o Vinicius e o CTO, sem código ainda):

- **Repor o catálogo curado** com pares de fontes oficiais que tratem do MESMO conceito, para os fatos convergirem. As 8 matérias não-HUMAN.md deste pacote já são 8 pares candidatos. Cada URL nova exige o registro em `research_reference` (migração SQL, como a 020), ou seja, escrita em produção com ok.
- **Pautas de opinião/manifesto:** criar um tipo "opinião atribuída", em que os fatos críticos da forma "X defende Y" só precisem da fonte primária. Sem isso, a pauta do HUMAN.md nunca passa.
- **Fontes de RSS:** desligar ou rebaixar os feeds de ofertas (Black Friday etc.) que só consomem o orçamento de pesquisa.
- **Alinhar main e produção:** abrir PR da branch `fix/blog-automatic-replenishment-20261130` (eee6bf8) para a main, ou redeployar a partir da main. Senão o CI não protege o que está no ar.

## 5. O que o Vinicius precisa fazer

1. Revisar e aprovar as 9 matérias (`docs/blog-publish-20261130/*.md`).
2. Escolher o caminho de publicação:
   - **A) SQL** (`publicar-30-11-2026.sql`). Escreve em `public.blog_post` de produção, com `published_at` em 30/11 BRT. Exige ok explícito para escrita no banco de produção. Testei em Postgres local com o schema real (dump `--schema-only`): insere 9 linhas e 9 eventos, e a segunda execução não altera nada.
   - **B) Editor `/admin/posts`** (logado como admin). Colar título, resumo, corpo, categoria e SEO de cada `.md` e clicar em publicar. Não precisa de acesso ao banco, mas `savePost` grava `published_at = now()`: se for feito depois da meia-noite, a data sai 01/12, não 30/11. Também dá para enviar capas por ali.
3. Opcional: revisar os 10 rascunhos do worker parados desde 15–16/11 (posts 51–60, `human_review_required`). É estoque pronto para os próximos dias.
4. Deploy do df86f16 (`/human`) seguindo `docs/apogee-routine-vps-deploy.md`. Depois do deploy, a fonte [2] da matéria do HUMAN.md pode passar a ser `https://www.apogee.community/human`.
5. Decidir as correções estruturais da seção 4.

## 6. URLs

Formato da URL pública: `https://www.apogee.community/blog/<slug>` (rota `app/blog/[slug]/page.tsx`, canonical `/blog/${slug}`). A listagem `/blog` mostra 12 por página, ordenadas por data, então as 10 de 30/11 cabem na primeira página.

## 7. Observações para o QA

- Todas as 21 URLs de fontes responderam 200 com User-Agent de navegador. A Microsoft Research devolve 403 para curl sem UA de navegador.
- A página `cisa.gov/MFA` está marcada como arquivo pela CISA. Isso está dito no texto.
- O arXiv foi conferido pelas meta tags: primeiro autor Patrick Lewis.
- Não há números ou citações fora das fontes. As datas entre parênteses só aparecem quando a fonte informa a data de publicação.

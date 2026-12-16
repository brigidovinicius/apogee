# Conteúdo, calendário e busca • 16/12/2026

Revisão local da aplicação web sobre `f135713`. O Radar tem base e revisão independentes, `c03066a` e `02a588b`, respectivamente. Nenhuma publicação está implícita neste registro.

## Escopo

- Preservar canonical, H1 da home, fichas e regras de acesso. A primeira inscrição aberta com prazo futuro informa o ano do título de olimpíadas até o ano seguinte. Quando faltam evidências, o ano sai. Os destaques usam os filtros, a data do Brasil e o mesmo contexto de salvamento da lista. Preço e fim da inscrição têm rótulos diferentes.
- WOA, OBMF e OBLI recebem o novo texto quando as datas e edições coincidem. O IA Brasil conserva a verificação administrativa e o acesso autenticado à íntegra. Fonte de referência em [IA Brasil](https://iabrasil.com/regulamento.html). Revalidar antes da ativação. Conferir [Cosmo Hacks](https://www.cosmohacks.com/builder-guide.html) antes de destacar a edição. Inscrições de eventos continuam separadas da conta e da assinatura.
- O blog mantém os artigos, autores, URLs e datas do CMS. Os exemplos são renderizados a partir de slug e título, e as revisões de metadados dependem também do título e da descrição anteriores. Ao editar o título no painel, conferir se ainda cabe manter ou migrar o exemplo. As duas rotas `/guias` são editoriais, públicas, ligadas no blog e incluídas no sitemap. Preservados o título ASD-STE100 e o artigo sobre dendritos.
- A prévia da trilha usa um exercício fictício. O acesso aos módulos continua restrito. A demonstração de protótipo funciona sem API ou dados de terceiros. Para Grok Build, conferência do [anúncio](https://forum.cursor.com/t/cursor-is-now-grok-build/179623) e execução local de `grok --version` e `grok --help`, versão 2.0.15. Não foi testada a interface gráfica do editor.

## Medição e implantação

1. Recertificar SHA ativo, versão do agendador, saúde, árvore limpa da versão de origem e backups. Seguir os procedimentos de Git na VPS. Sem autorização de publicação, manter local. A mudança do Radar só afeta a aplicação web que recebe a chamada agendada. Aguardar a reconfirmação dos três IDs antes de anunciar a correção das datas.
2. Com autorização própria para o banco, verificar o esquema e o backup antes de aplicar `make-it-fly-current/sql/behavior-calendar.sql`. O script amplia apenas a restrição de combinações de eventos e conserva a expressão anterior. Aplicar antes do site para evitar que o banco rejeite lotes mistos. Não habilitar a coleta como parte da entrega. Em reversão, restaurar a imagem anterior e preservar as contagens e a restrição ampliada até revisão específica.
3. Com autorização para a revisão exata, publicar somente o serviço web do site. Conferir o HTML renderizado, status, canonical, ausência de noindex, disponibilidade do Radar, links e estados anônimo e autenticado. Confirmar no Search Console a URL pública do Desafio WOA, o sitemap e as páginas alteradas. Registrar a data de reindexação observada por URL.
4. A medição depende da configuração global existente, da escolha do visitante e de DNT/GPC. Início e criação com sessão são do fluxo por e-mail. Não inferir cadastro por OAuth, e-mail validado, inscrição externa ou venda a partir de cliques. `save_confirmed` depende do retorno positivo da ação de salvar. O painel agrega por dia, contexto de página e aparelho. O modelo não permite atribuição por sessão orgânica nem identificação de visitantes únicos.

Consulta de conferência após liberação da coleta, apenas para contagens existentes.

```sql
select day, page, device, event, target, sum(count) as total
from public.apogee_behavior_daily
where day >= (now() at time zone 'America/Sao_Paulo')::date - 28
  and day < (now() at time zone 'America/Sao_Paulo')::date
  and page in ('calendar_detail','radar_calendar','radar_detail','signup','annual_offer','annual_summary','blog_article')
  and target in ('view','signup_started','signup_confirmed','save','save_confirmed','guide_sample','plans_view','annual_choose','checkout_start')
group by day, page, device, event, target
order by day, page, device, event, target
```

Comparar os 28 dias completos após reindexação com os 28 anteriores à alteração. Avaliar cliques, impressões, CTR e posição por página e dispositivo. Acompanhar sazonalidade, quantidade de oportunidades e prazo de inscrição. Para assinaturas, conferir o registro de cobrança confirmada separadamente. Não dividir contagens de usuários consentidos por cliques do Google para estimar conversão.

## Validação local

A fila global do Mac executou os projetos em sequência. Usar `npm run build`, `npm run typecheck`, `npm run lint -- <arquivos alterados>`, `node --test --test-concurrency=1` nos testes de SEO, calendário, comportamento, blog, comunidade, oportunidades, membros e isolamento de implantação, e `node scripts/test-behavior-postgres.mjs` com PostgreSQL 17 no PATH. Na raiz usar `python3 -B scripts/check-design.py` e `git diff --check`.

Teste local da API fictícia com oito chamadas, PostgreSQL isolado, dados sintéticos para o catálogo e metadados públicos de referência no blog. Os testes de interface isolam o provedor de autenticação e as gravações. As páginas compiladas são servidas localmente com Next, sem executar a imagem Docker da VPS. A validação em produção e a mensuração posterior seguem separadas.

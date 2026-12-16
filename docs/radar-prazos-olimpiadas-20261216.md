# Prazos de olimpíadas no Radar

Correção local de 16/12/2026 sobre a versão web `c03066a`. O agendador apenas chama a rota de ingestão do serviço web. A correção não exige trocar sua imagem, a configuração, os demais trabalhadores ou o banco.

## Evidência e comportamento

- [Olimpíada do Oceano](https://olimpiada.maredeciencia.eco.br/) mantém a edição de 2026 e recebe a inscrição com material do Desafio WOA até 19/02/2027. A retirada do formulário de educadores já encerrado não deve ocultar o desafio. A ausência de evidência ou do formulário vigente interrompe a coleta.
- [OBMF](https://www.seletaeducacao.com.br/obmf.html) e [OBLI](https://www.seletaeducacao.com.br/obli.html) têm inscrições de aluno ou responsável com faixas até 24/01 e 24/02. O último período e a inscrição escolar terminam em 31/03 e 12/05/2027, respectivamente. A coleta confere as três faixas na ordem, sua continuidade, o período escolar, o título e a edição. Um layout incompleto não volta ao extrator genérico.
- O primeiro redirecionamento de cada página da Seleta aceita só a extensão `.html` do próprio endereço. A identidade da fonte e as páginas primárias são preservadas. As verificações de origem, robots e limites de coleta continuam ativas. As fichas continuam sujeitas às regras existentes de publicação e às intervenções administrativas.
- Nenhuma atualização SQL, nova ficha ou alteração manual do IA Brasil. Não inferir horários ausentes.

## Testes

Via fila do Mac, `npm run typecheck`, ESLint nos TypeScript alterados e `npm test -- src/__tests__/olympiad-dates.test.ts src/__tests__/expansion.test.ts src/__tests__/security-ingestion.test.ts src/__tests__/live-catalogue.integration.test.ts`. As quatro suítes passaram com 139 testes, usando `APOGEE_OLYMPIAD_FIXTURES` para apontar a um diretório local contendo `oceano.html`, `obmf.html` e `obli.html` obtidos dos organizadores. As cópias completas não integram o repositório. Os testes com trechos sintéticos continuam disponíveis sem a variável.

## Após autorização para publicar

1. Revalidar as fontes, o SHA em uso, saúde, inventário e backup. Se houver mudança de versão, incorporar primeiro as atualizações concorrentes e testar a nova revisão.
2. Publicar apenas o web do Radar usando Git e o procedimento da VPS. Deixar a ingestão normal revalidar as três fontes. Conferir prazos, evidências, estágios, estado aberto e manutenção dos IDs originais na API de calendário. Não confirmar correção em produção antes desse retorno.
3. Conferir os sufixos das fichas de WOA `df3252c8-33e8-42cf-a054-a4319d920eb4`, OBMF `a3471bae-2644-4930-8a2a-cbb85d2019b6` e OBLI `e7b695a0-9cef-4266-9670-80734c33cda7`. Conferir também as datas no calendário e no sitemap do site. A reversão de imagem não desfaz atualizações de catálogo. Verificar os dados antes de qualquer intervenção.

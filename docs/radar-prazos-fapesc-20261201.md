# Prazos de submissão da FAPESC no Radar

## Diagnóstico em produção

Em 1º de dezembro de 2026, até o ciclo iniciado às 10h26 BRT, o agendador registrou 85 ciclos com avisos, quatro pistas novas e zero criações ou atualizações. O histórico de ingestão confirmou os mesmos zeros em leitura. O dia 30/11 teve quatro criações e 16 atualizações. O contêiner do agendador roda `6a12ac9` e chama a rota do serviço Radar, cuja imagem é `45efefa`. Os registros de descoberta identificaram a versão de expansão 10.

Dos 778 processamentos de descoberta concluídos antes das 10h30, 774 usaram pistas vistas antes de 1º de dezembro. Houve 758 IDs distintos, correspondentes a 723 URLs distintas. Um mesmo endereço pode ser reencontrado por vários alvos, por isso as contagens por motivo não devem ser somadas como itens únicos globais.

| Alvo | Motivo | Processamentos bloqueados | URLs únicas |
| --- | --- | ---: | ---: |
| Todos | Prazo inválido ou não confirmado | 275 | 273 |
| FAPESC | Prazo inválido ou não confirmado | 94 | 94 |
| Olimpíada Brasileira de Matemática | Prazo inválido ou não confirmado | 69 | 69 |
| Olimpíada Sertaneja de Matemática | Prazo inválido ou não confirmado | 29 | 29 |
| AEB Notícias | Prazo inválido ou não confirmado | 10 | 10 |
| Todos | Formato não reconhecido | 104 | 102 |
| Olimpíada Brasileira de Neurociência | Formato não reconhecido | 21 | 21 |
| Olimpíada Brasileira de Matemática | Formato não reconhecido | 13 | 13 |
| Todos | Autoridade da fonte não verificada | 100 | 69 |
| Olimpíada Brasileira de Língua Inglesa | Autoridade da fonte não verificada | 28 | 28 |
| Olimpíada Brasileira de Geopolítica | Autoridade da fonte não verificada | 25 | 25 |

A amostra inclui notícias de premiação, resultados e páginas institucionais que não anunciam novas inscrições. O edital FAPESC 04/2026 remete ao documento oficial sem informar a data limite no corpo HTML. A UFMS informa o dia 30 no texto de divulgação da bolsa, sem explicitar mês e ano na mesma frase. A extração mantém essas páginas bloqueadas até aparecer prazo verificável no material autorizado. A investigação do restante dos bloqueios de formato e procedência fica aberta. [Edital FAPESC 04/2026](https://fapesc.sc.gov.br/edital-de-chamada-publica-fapesc-n-o-004-2026-programa-de-incentivo-a-propriedade-intelectual-4a-edicao/) · [Bolsa Progeli da UFMS](https://www.ufms.br/programa-de-ensino-de-linguas-oferece-28-bolsas-de-r-850-com-inscricoes-ate-o-dia-30/)

## Ajuste e simulação

O parser reconhece a formulação explícita de encerramento via SIGFAPESC quando a cláusula contém hora e data completas. Mantém a hora em Brasília e usa a evidência da página. As regras de procedência, vigência, estado e via de inscrição continuam necessárias. O formato foi confirmado em anúncios de primeira mão da FAPESC. [Prêmio Caspar Erich Stemmer](https://fapesc.sc.gov.br/premio-caspar-erich-stemmer-fapesc-lanca-edital-para-impulsionar-projetos-vencedores-da-inovacao-catarinense/) · [Credenciamento de Núcleos de Inovação](https://fapesc.sc.gov.br/fapesc-lanca-edital-para-credenciar-nucleos-de-inovacao-tecnologica-em-sc/)

Uma reprodução sem banco aplicou somente os dois arquivos do parser à árvore do Radar implantado em `45efefa`. Usou o HTML público do Prêmio Caspar e do edital 04/2026 e casos sintéticos para prazo futuro e variações da página.

`npm test` concluiu com 802 testes aprovados e 38 pulados. A reprodução também conferiu o instante exato de encerramento em Brasília, a exclusão no segundo seguinte e a recusa de fonte inativa.

| Caso | Antes | Depois |
| --- | --- | --- |
| Prêmio Caspar, página oficial | Prazo inválido | Prazo extraído como 27/02/2026 às 18h BRT. Vencido e fora da publicação. |
| Edital 04/2026, página oficial | Prazo inválido | Bloqueado. A página não explicita o prazo de submissão. |
| Prazo futuro sintético, corpo semântico | Prazo inválido | Processável, com data de 07/12/2026 às 18h BRT e via de inscrição atestada na fixture. |
| Mesmo prazo no detalhe com cabeçalho separado | Prazo inválido | Processável, com a mesma evidência e data. |
| Duas datas alternativas ou ano ausente | Prazo inválido | Bloqueado. |
| Listagem nova com mais de um detalhe | Formato não reconhecido | Bloqueado. |
| Local do prazo explícito diferente de Brasília ou hora inválida | Prazo sem confirmação | Bloqueado. |

## Validação após aprovação e reversão

Preparar a revisão candidata do Radar sobre a base implantada, preservando os filtros e as correções de descoberta que já rodam em produção. Aplicar apenas o commit desta frente. Nenhuma migração é necessária. O ajuste roda nas avaliações normais, sem alterar a política de rechecagem nem reabrir o estoque de bloqueados.

Depois do deploy aprovado, acompanhar a primeira descoberta `published` ou `updated` com ID de oportunidade. Para ingestões de fontes registradas, cruzar o ciclo com o evento `create` ou `update` em `opportunity_management_events`, ator `radar:automatic` e `publicationIssue` nulo. Conferir a ficha pública, a URL oficial, o trecho de evidência, o prazo e o estado. Para registrar atualização, comparar a mesma ficha antes e depois e contar um ID, mesmo que apareça em mais de um ciclo. Se o próximo ciclo só produzir novas pistas ou avisos, continuar acompanhando. A simulação atual não encontrou uma página real da amostra apta a ser publicada.

Em caso de regressão, reverter o serviço Radar para a imagem anterior aprovada. A reversão de código não desfaz fichas que tenham sido publicadas ou atualizadas durante a janela. Identificar essas fichas pelo histórico e submeter qualquer alteração de dados a aprovação separada.

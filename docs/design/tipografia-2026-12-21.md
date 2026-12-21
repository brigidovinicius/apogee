# Tipografia da Apogee · 21 de dezembro de 2026

A base `46ea914` tinha cinco avisos do Impeccable 0.1.32. Três eram de texto em degradê. Dois vinham das fontes embutidas no guia de primeiro deploy. O verificador confirmou cinco remoções antes da retirada dessas entradas de `.impeccable/ci-baseline.json`. A nova lista está vazia, com o mesmo motor e o mesmo escopo de verificação.

## Decisões de design

| Elemento | Tratamento | Contraste calculado |
| --- | --- | --- |
| Assinatura da home | GFS Didot em azul-claro sólido sobre marinho. A cena mantém o deslocamento, a estrela e as mãos. | 11,56∶1 no repouso com opacidade plena. Na entrada, o mínimo previsto com opacidade 0,58 é 4,63∶1. |
| Guia de primeiro deploy | Título em bege sobre marinho. Public Sans a 17 px no texto corrido. | Título de 16,11∶1. Texto de 15,47∶1 no tema claro e 14,49∶1 no escuro. |
| Abertura comercial | Cobalto e marinho sobre o painel claro original. | 10,44∶1 e 13,46∶1. |
| Cartão lunar | Bege e azul-claro sobre a área escura. O tamanho do título acompanha a largura da coluna de texto. | 18,97∶1 e 13,62∶1 sobre a base preta. A imagem 3D dinâmica não entra nesse cálculo. |

O documento isolado do guia inclui Public Sans variável e Apogee Editorial, recorte latino da fonte da assinatura. As regras locais de tipografia vêm depois do CSS sincronizado. O documento continua usando fontes embutidas com a política `font-src data:`. Os dois arquivos WOFF2 somam 55.644 bytes, ante 63.472 na base. O HTML de referência passou de 160.888 para 150.490 bytes antes da compressão de transporte. A redução de tamanho foi medida localmente e não estima a duração de uma navegação real.

## Verificação visual

A prévia local usou o navegador interno em 320, 390, 768 e 1.366 px. A assinatura manteve o desenho da marca nos dois temas. A estrela permaneceu sem círculo. A ação “Criar conta” abriu `/comunidade#planos`. Os dois planos mantiveram botões de 54 px de altura em celular e desktop.

O guia foi aberto em `/admin/trilha/primeiro-deploy` e `/membros/trilha/primeiro-deploy` com perfil administrativo fictício, preservando a restrição do capítulo 1. O título coube em três linhas no quadro de 270 px e em duas no de 337 px. Tab mostrou o foco e Enter levou ao módulo de infraestrutura. Os dois manifestos do Next incluíram as fontes e o HTML. A versão sincronizada foi testada com uma amostra local, sem consultar o serviço editorial.

A abertura comercial e o cartão lunar são componentes sem rota ativa no aplicativo publicado. A prévia renderizou os títulos dos componentes isoladamente. Não houve alteração da cena 3D, do conteúdo dos cursos, dos destinos, das permissões, da cobrança ou do Radar.
